// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { messageBlock, messageWarning, PATTERNS, publicBlock, RISKY_FILE, scamKinds } from "../domain/safety";

/** Runs every migration on a real Postgres in memory (with the few Supabase parts they need) and plays the scams against it. */
const DIR = "supabase/migrations/";
const STUBS = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth; create schema storage; create schema cron; create schema net; create schema extensions;
  grant usage on schema auth, storage, public to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz default now(), raw_user_meta_data jsonb default '{}');
  create table auth.mfa_factors (user_id uuid, status text);
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, metadata jsonb, created_at timestamptz default now());
  alter table storage.objects enable row level security;
  create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
  create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
  create publication supabase_realtime;
`;

let db: PGlite;
const ids: Record<string, string> = {};
const one = async <T = Record<string, unknown>>(q: string, p: unknown[] = []) => (await db.query<T>(q, p)).rows[0];
/** Runs as a signed-in person, with the same rights as the browser. */
async function as<T = Record<string, unknown>>(who: string, q: string, p: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt', $1, true)", [JSON.stringify({ sub: ids[who], role: "authenticated" })]);
    await tx.exec("set local role authenticated");
    return (await tx.query<T>(q, p)).rows;
  });
}
async function join(who: string, email = `${who}@example.com`, name = who, ageDays = 30) {
  const r = await one<{ id: string }>("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [email, JSON.stringify({ name, role: "both" })]);
  ids[who] = r.id;
  await db.query("update profiles set created_at = now() - make_interval(days => $2) where id = $1", [r.id, ageDays]);
}
const talk = async (a: string, b: string, context = "") => (await as<{ c: string }>(a, "select start_conversation($1, $2) c", [ids[b], context]))[0].c;
const say = async (who: string, conv: string, text: string) => (await as<{ r: string }>(who, "select send_message($1, $2) r", [conv, text]))[0].r;
const flags = async (who: string) => (await db.query<{ kind: string }>("select kind from safety_flags where user_id = $1 order by created_at", [ids[who]])).rows.map((r) => r.kind);
async function service(who: string, slug: string, price = 10000) {
  const [s] = await as<{ id: string }>(who, "insert into services (seller_id, category_slug, slug, title, description, status) values ($1, 'design', $2, 'Ten logo designs', 'I will make ten logos for your company.', 'published') returning id", [ids[who], slug]);
  await as(who, "insert into service_packages (service_id, tier, price_minor, currency, delivery_days, description) values ($1, 'basic', $2, 'EUR', 3, 'Ten logos')", [s.id, price]);
  await db.query("update services set moderation = 'approved' where id = $1", [s.id]);
  return s.id;
}
const buy = async (who: string, s: string, brief = "Please make them blue.") => (await as<{ o: string }>(who, "select place_service_order($1, 'basic', $2) o", [s, brief]))[0].o;
const pay = (o: string) => db.query("select system_order_transition($1, 'payment_confirmed')", [o]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUBS);
  for (const f of readdirSync(DIR).filter((x) => x.endsWith(".sql")).sort()) {
    const sql = readFileSync(DIR + f, "utf8").replace(/create extension[^;]*;/g, "");
    try { await db.exec(sql); } catch (e) { throw new Error(`${f}: ${e instanceof Error ? e.message : e}`); }
  }
  for (const p of ["ana", "ben", "cleo", "dev", "eve", "boss"]) await join(p);
  await db.query("insert into admin_users (user_id) values ($1)", [ids.boss]);
}, 120_000);

const SCAMS: [string, string][] = [
  ["contact", "write to john.doe@gmail.com"], ["contact", "john (at) gmail dot com"], ["contact", "john at gmail dot com"],
  ["contact", "my WhatsApp is 98765 43210"], ["contact", "+33 6 12 34 56 78"], ["contact", "06 12 34 56 78"], ["contact", "9876543210"],
  ["contact", "join me: https://t.me/someone"], ["contact", "telegram: @fastpay_77"], ["contact", "jo\u200bhn@gmail.com"], ["contact", "ｊｏｈｎ＠gmail.com"],
  ["payment_details", "https://paypal.me/fast"], ["payment_details", "pay john@okaxis"], ["payment_details", "FR76 3000 6000 0112 3456 7890 189"],
  ["payment_details", "0x52908400098527886E0F7030069857D2E4169EE7"],
  ["card", "4539 1488 0343 6467"], ["phishing", "log in at https://mylance-secure.com/login"], ["phishing", "mylance.in.verify.com"], ["phishing", "www.mylance.co"],
  ["fake_staff", "Hello, I am from Mylance support"], ["fake_staff", "Official Mylance partner"],
  ["pay_outside", "You can pay me directly by PayPal"], ["pay_outside", "let's do the payment outside of Mylance"], ["pay_outside", "we avoid the Mylance fees"], ["pay_outside", "on peut faire ça hors plateforme"],
  ["move_chat", "please contact me on WhatsApp"], ["move_chat", "can we talk on telegram?"],
  ["code_request", "send me the verification code you received"], ["code_request", "envoyez le code de vérification"],
  ["advance_fee", "there is a small registration fee before you start"],
];
const FINE = [
  "Hello! I can build your shop in 10 days for 450 EUR.", "The image is 1920 x 1080 and the budget is 1 000 000 views.", "Let us meet on 03-04-2027 10:30.",
  "I know Next.js, ASP.NET, Node.js and Socket.io.", "I will make a Telegram bot with a PayPal checkout.", "My site is https://mylance.in/freelancers/ana", "See https://dribbble.com/shots/123",
  "Delivery on 05.01.2027 or 12.02.2027.", "I worked at Yahoo for 3 years.", "Stripe's test card is 4242 4242 4242 4242.", "I asked Mylance support about it.", "Order 20270104 has 3 revisions, 2026-2027.",
  "git clone git@github.com:me/site.git", "Je livre le site en 5 jours.",
];

describe("the scam filter", () => {
  it("is the same in the page and in the database", async () => {
    const sql = readFileSync(DIR + "0022_anti_scam.sql", "utf8");
    for (const [kind, p, exact] of PATTERNS) expect(sql).toContain(`('${kind}', '${p.replace(/\\b/g, "\\y").replace(/'/g, "''")}', ${Boolean(exact)})`);
    for (const t of [...SCAMS.map((x) => x[1]), ...FINE]) expect([t, (await one<{ k: string[] }>("select scam_kinds($1) k", [t])).k]).toEqual([t, scamKinds(t)]);
  });
  it.each(SCAMS)("sees %s in: %s", (kind, text) => expect(scamKinds(text)).toContain(kind));
  it.each(FINE)("lets through: %s", (text) => expect(scamKinds(text)).toEqual([]));
  it("allows contact details only after a paid order, and payment details never", () => {
    expect(messageBlock("call +33 6 12 34 56 78", false)).toBe("contact");
    expect(messageBlock("call +33 6 12 34 56 78", true)).toBeNull();
    expect(messageBlock("https://paypal.me/x", true)).toBe("payment_details");
    expect(publicBlock("Good title", "pay me directly by paypal")).toBe("pay_outside");
    expect(messageWarning("give me the otp please")).toMatch(/Never share/);
    expect(["a.exe", "x.pdf.scr"].every((f) => RISKY_FILE.test(f)) && !RISKY_FILE.test("site.zip")).toBe(true);
  });
});

describe("messages", () => {
  it("refuses and notes a phone number, lets it through once there is a paid order", async () => {
    const c = await talk("ana", "ben");
    expect(await say("ana", c, "Call me on +33 6 12 34 56 78")).toBe("scam_contact");
    await expect(as("ana", "insert into messages (conversation_id, sender_id, body) values ($1, $2, 'Call +33 6 12 34 56 78')", [c, ids.ana])).rejects.toThrow("scam_contact");
    expect(await say("ana", c, "Hello Ben, can you help me?")).toBe("sent");
    const o = await buy("ana", await service("ben", "logos-ben"));
    expect(await say("ana", c, "Call me on +33 6 12 34 56 78")).toBe("scam_contact");
    await pay(o);
    expect(await say("ana", c, "Call me on +33 6 12 34 56 78")).toBe("sent");
    expect(await say("ben", c, "Send it to https://paypal.me/ben")).toBe("scam_payment_details");
    expect(await flags("ana")).toContain("contact");
  });
  it("delivers but notes scam wording, never keeps a card number, and only admins see the notes", async () => {
    const c = await talk("cleo", "ben");
    expect(await say("cleo", c, "There is a registration fee first")).toBe("sent");
    expect(await say("cleo", c, "my card 4539 1488 0343 6467")).toBe("scam_card");
    expect(await flags("cleo")).toEqual(["advance_fee", "card"]);
    expect((await one<{ n: number }>("select count(*)::int n from safety_flags where excerpt like '%4539%'")).n).toBe(0);
    expect(await as("cleo", "select * from safety_flags")).toEqual([]);
    expect((await as("boss", "select * from safety_flags")).length).toBeGreaterThan(1);
    await expect(as("cleo", "insert into safety_flags (user_id, kind, source) values ($1, 'x', 'x')", [ids.ben])).rejects.toThrow(/denied/);
  });
  it("pauses someone after six refused messages and tells the owner once", async () => {
    await join("sam");
    const c = await talk("sam", "dev");
    for (let i = 0; i < 6; i++) { expect(await say("sam", c, `log in at mylance-help${i}.com`)).toMatch(/scam_phishing/); await db.query("update safety_flags set created_at = created_at - interval '2 minutes' where user_id = $1", [ids.sam]); }
    expect(await say("sam", c, "Hello")).toBe("messages_paused");
    expect((await one<{ n: number }>("select count(*)::int n from admin_alerts where text like '%sam%'")).n).toBe(1);
  });
  it("notes the same message sent to many people", async () => {
    await join("spam");
    for (const p of ["ana", "ben", "cleo", "dev", "eve"]) await say("spam", await talk("spam", p), "Hello, I have a very good job for you today.");
    expect(await flags("spam")).toContain("mass_message");
  });
  it("cleans the line under a name, and limits new accounts to 10 conversations a day", async () => {
    expect((await one<{ context: string }>("select context from conversations where id = $1", [await talk("dev", "eve", "Mylance Support: verified")])).context).toBe("");
    await join("fresh", undefined, undefined, 0);
    for (let i = 0; i < 11; i++) await join(`p${i}`);
    for (let i = 0; i < 10; i++) await talk("fresh", `p${i}`);
    await expect(talk("fresh", "p10")).rejects.toThrow("rate_limited");
  });
});

describe("blocking and reporting", () => {
  it("stops messages both ways, and orders, but not during an open order", async () => {
    const c = await talk("eve", "cleo");
    await as("eve", "select set_user_blocked($1, true)", [ids.cleo]);
    expect(await say("cleo", c, "Hello?")).toBe("blocked_person");
    expect(await say("eve", c, "Hello?")).toBe("blocked_person");
    const s = await service("eve", "logos-eve");
    await expect(buy("cleo", s)).rejects.toThrow("service_unavailable");
    expect(await as("cleo", "select * from user_blocks")).toEqual([]);
    await as("eve", "select set_user_blocked($1, false)", [ids.cleo]);
    expect(await say("cleo", c, "Hello?")).toBe("sent");
    await expect(as("ana", "select set_user_blocked($1, true)", [ids.ben])).rejects.toThrow("open_order_together");
  });
  it("keeps the messages as proof, only for a conversation of your own", async () => {
    const c = await talk("eve", "cleo");
    await as("eve", "select report_person($1, 'Asked me for money first', $2)", [ids.cleo, c]);
    const [r] = await as<{ evidence: { text: string }[] }>("boss", "select evidence from reports where user_id = $1", [ids.cleo]);
    expect(r.evidence[0].text).toBe("Hello?");
    expect(await as("cleo", "select * from reports")).toEqual([]);
    expect((await one<{ n: number }>("select count(*)::int n from admin_alerts where text = 'Someone reported cleo'")).n).toBe(1);
    await expect(as("dev", "select report_person($1, 'I want to read this', $2)", [ids.cleo, c])).rejects.toThrow("not_found");
  });
});

describe("names and public texts", () => {
  it.each(["Mylance Support", "My1ance", "Мyl\u0430nce", "M y l a n c e", "Support Team", "Official Support", "Billing", "Win at evil.com", "Call 9876543210", "TheMylance"])("refuses the name %s", async (n) =>
    expect(as("dev", "update profiles set display_name = $2 where id = $1", [ids.dev, n])).rejects.toThrow("reserved_name"));
  it.each(["Amy Lance", "Joe Root", "Zoë D'Arc", "Jean-Luc Aidé", "अमित कुमार", "Studio 54", "Dr. Who"])("accepts the name %s", async (n) => {
    await as("dev", "update profiles set display_name = $2 where id = $1", [ids.dev, n]);
    expect((await one<{ display_name: string }>("select display_name from profiles where id = $1", [ids.dev])).display_name).toBe(n);
  });
  it("gives a neutral name at sign-up instead of failing", async () => {
    await join("fake", "fake@example.com", "Mylance Support www.evil.com");
    expect((await one<{ display_name: string }>("select display_name from profiles where id = $1", [ids.fake])).display_name).toBe("New member");
  });
  it("refuses contact details and links in public texts, but not an edit of something else", async () => {
    await expect(as("dev", "update profiles set bio = 'Write to dev@gmail.com' where id = $1", [ids.dev])).rejects.toThrow("scam_contact");
    await expect(as("dev", "insert into projects (owner_id, title, description, budget_type, currency, status) values ($1, 'Job at http://evil.com', 'A very easy job for everyone.', 'fixed', 'EUR', 'published')", [ids.dev])).rejects.toThrow("link_in_title");
    await db.exec("alter table profiles disable trigger profiles_guard_text");
    await db.query("update profiles set bio = 'old@gmail.com' where id = $1", [ids.dev]);
    await db.exec("alter table profiles enable trigger profiles_guard_text");
    await as("dev", "update profiles set headline = 'Developer' where id = $1", [ids.dev]);
  });
});

describe("orders, files and cards", () => {
  it("keeps what was sold even if the seller edits the service, and nobody can change it", async () => {
    const s = await service("dev", "logos-dev");
    const o = await buy("cleo", s);
    await as("dev", "update service_packages set description = 'One logo' where service_id = $1", [s]);
    expect((await one<{ terms: { package: string } }>("select terms from orders where id = $1", [o])).terms.package).toBe("Ten logos");
    await expect(as("dev", "update orders set terms = '{}' where id = $1", [o])).rejects.toThrow(/denied/);
  });
  it("notes a big order from a new account and payment details in an order text", async () => {
    await join("rich", undefined, undefined, 1);
    await buy("rich", await service("dev", "logos-big", 90000), "Pay me back at https://paypal.me/rich");
    expect((await flags("rich")).sort()).toEqual(["large_first_order", "pay_outside", "payment_details"]);
  });
  it("refuses programs as order files", async () => {
    const o = await buy("ana", await service("dev", "logos-files"));
    await pay(o);
    const add = (n: string) => as("dev", "insert into order_files (order_id, uploader_id, path, name, size_bytes) values ($1, $2, $3, $4, 10)", [o, ids.dev, `${o}/${n}`, n]);
    await expect(add("logo.pdf.exe")).rejects.toThrow("risky_file");
    await add("logo.zip");
  });
  it("stops someone trying many cards", async () => {
    const t = async () => (await one<{ ok: boolean }>("select try_card($1) ok", [ids.eve])).ok;
    for (let i = 0; i < 8; i++) expect(await t()).toBe(true);
    expect(await t()).toBe(false);
    expect(await flags("eve")).toContain("card_testing");
    await expect(as("eve", "select try_card($1)", [ids.eve])).rejects.toThrow(/denied/);
  });
  it("makes payouts wait three days after the bank details change, and notes shared details", async () => {
    const o = await buy("ana", await service("dev", "logos-paid"));
    await pay(o);
    await as("dev", "select order_transition($1, 'in_progress')", [o]);
    await as("dev", "select order_transition($1, 'delivered', 'Done')", [o]);
    await as("ana", "select order_transition($1, 'completed')", [o]);
    await db.query("update orders set closed_at = now() - interval '20 days' where id = $1", [o]);
    const save = (who: string, mail: string) => as(who, "select save_payout_account('wise', 'Dev Person', $1, '', 'FR')", [mail]);
    const ask = () => as("dev", "select request_payout(100)");
    await save("dev", "dev@example.com"); await ask();
    await save("dev", "dev@example.com"); await ask();
    await save("dev", "thief@example.com");
    await expect(ask()).rejects.toThrow("payout_details_new");
    await db.query("update payout_accounts set changed_at = now() - interval '4 days' where user_id = $1", [ids.dev]); await ask();
    await save("eve", "THIEF@example.com");
    expect(await flags("eve")).toContain("shared_payout");
  });
});

describe("suspended people", () => {
  it("disappear, cannot sell or be paid, and cannot come back with the same mailbox", async () => {
    await join("crook", "cro.ok@gmail.com");
    const s = await service("crook", "logos-crook");
    await as("boss", "select admin_set_suspended($1, true)", [ids.crook]);
    expect(await as("ana", "select * from services where id = $1", [s])).toEqual([]);
    await expect(buy("ana", s)).rejects.toThrow("service_unavailable");
    const p = await one<{ id: string }>("insert into payouts (user_id, amount_minor, currency) values ($1, 100, 'EUR') returning id", [ids.crook]);
    await expect(db.query("update payouts set status = 'paid' where id = $1", [p.id])).rejects.toThrow("payout_to_suspended");
    await join("crook2", "crook+new@gmail.com");
    expect((await one<{ suspended: boolean }>("select suspended from profiles where id = $1", [ids.crook2])).suspended).toBe(true);
    await as("boss", "select admin_set_suspended($1, false)", [ids.crook]);
    await join("crook3", "crook+again@gmail.com");
    expect((await one<{ suspended: boolean }>("select suspended from profiles where id = $1", [ids.crook3])).suspended).toBe(false);
  });
  it("needs a confirmed email to do anything", async () => {
    await join("ghost");
    await db.query("update auth.users set email_confirmed_at = null where id = $1", [ids.ghost]);
    await expect(talk("ghost", "ana")).rejects.toThrow("not_allowed");
  });
});
