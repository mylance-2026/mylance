import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { canTransition, ORDER_STATUSES, type Actor } from "../src/lib/domain/order-state";

/**
 * Runs every migration in order in an in-process Postgres, with the Supabase parts stubbed
 * (auth, storage, cron, net), and attacks the result the way a hostile user of the API could.
 */
let db: PGlite;
const dir = new URL("./migrations/", import.meta.url);

const SHIM = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage; create schema cron; create schema net;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz default now(), raw_user_meta_data jsonb not null default '{}');
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid not null, status text not null);
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb, created_at timestamptz not null default now(), unique (bucket_id, name));
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
create function cron.schedule(text, text, text) returns bigint language sql as $$ select 1::bigint $$;
create publication supabase_realtime;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant select, insert, update, delete on storage.objects to authenticated;
`;

const U: Record<string, string> = {};
async function as(who: string | null, aal = "aal1") {
  await db.exec("reset role");
  const claims = who ? { sub: U[who], role: "authenticated", aal } : { role: "anon" };
  await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
  await db.exec(`set role ${who ? "authenticated" : "anon"}`);
}
async function root() {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claims', '', false)");
}
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
async function fails(p: Promise<unknown>, match: RegExp) {
  let err: unknown;
  try { await p; } catch (e) { err = e; }
  expect(String((err as Error | undefined)?.message ?? "nothing was rejected")).toMatch(match);
}
async function addUser(key: string, name = key) {
  await root();
  const [r] = await q<{ id: string }>("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [`${key}@t.dev`, JSON.stringify({ name, role: "both" })]);
  U[key] = r.id;
}
const IMG = "https://ewerltwooqkqddhxidsy.supabase.co/storage/v1/object/public/public-images/";
async function service(seller: string) {
  await as(seller);
  const [s] = await q<{ id: string }>("insert into services (seller_id, category_slug, slug, title, description, status) values ($1,'development',$2,'A good service','A long enough description.','published') returning id", [U[seller], "s-" + Math.random().toString(36).slice(2)]);
  await q("insert into service_packages (service_id, tier, price_minor, currency, delivery_days, revisions) values ($1,'basic',10000,'EUR',3,1)", [s.id]);
  return s.id;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SHIM);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    // Extensions are part of Supabase and do not exist here.
    await db.exec(readFileSync(new URL(f, dir), "utf8").replace(/^create extension .*$/gm, ""));
  }
  for (const n of ["fay", "carl", "eve", "boss"]) await addUser(n);
  await q("insert into admin_users (user_id) values ($1)", [U.boss]);
  // Approval of new services is on by default; most tests here are not about it.
  await q("update platform_settings set value = '{\"require\":false}' where key = 'moderation'");
}, 60_000);

describe("two-step login", () => {
  it("keeps a password-only session out of everything private once it is on", async () => {
    await addUser("mia");
    const s = await service("fay");
    await as("mia");
    await q("select place_service_order($1,'basic','Please build me something')", [s]);
    const [{ c }] = await q<{ c: string }>("select start_conversation($1,'Hi') c", [U.fay]);
    await q("insert into messages (conversation_id, sender_id, body) values ($1,$2,'private words')", [c, U.mia]);
    await root();
    await q("insert into auth.mfa_factors (user_id, status) values ($1,'unverified')", [U.mia]);
    await as("mia");
    expect(await q("select id from orders")).toHaveLength(1);           // half-finished setup never locks anyone out
    await root();
    await q("update auth.mfa_factors set status='verified' where user_id=$1", [U.mia]);
    await as("mia");
    for (const t of ["orders", "order_events", "conversations", "messages", "notifications"]) expect(await q(`select * from ${t}`), t).toHaveLength(0);
    expect((await db.query("update profiles set headline='x' where id=$1 returning id", [U.mia])).rows).toHaveLength(0);
    await fails(q("select place_service_order($1,'basic','Please build me something')", [s]), /not_allowed/);
    await as("mia", "aal2");
    expect(await q("select id from orders")).toHaveLength(1);
    expect(await q("select id from messages")).toHaveLength(1);
  });
  it("applies to admin rights too", async () => {
    await as("boss");
    expect((await q<{ a: boolean }>("select is_admin() a"))[0].a).toBe(true);
    await root();
    await q("insert into auth.mfa_factors (user_id, status) values ($1,'verified')", [U.boss]);
    await as("boss");
    expect((await q<{ a: boolean }>("select is_admin() a"))[0].a).toBe(false);
    await fails(q("select admin_set_suspended($1,true)", [U.carl]), /forbidden/);
    await as("boss", "aal2");
    expect((await q<{ a: boolean }>("select is_admin() a"))[0].a).toBe(true);
  });
  it("leaves public pages readable for visitors", async () => {
    await as(null);
    expect((await q("select id from services")).length).toBeGreaterThan(0);
    expect((await q("select id from profiles")).length).toBeGreaterThan(0);
  });
});

describe("impersonation", () => {
  it("never lets a member look like Mylance staff", async () => {
    await addUser("fake", "Mylance Support");
    const [p] = await q<{ username: string; display_name: string }>("select username, display_name from profiles where id=$1", [U.fake]);
    expect(p.display_name).toBe("New member");
    expect(p.username).toMatch(/^member_/);
    await as("fake");
    await fails(q("update profiles set display_name='My Lance team' where id=$1", [U.fake]), /reserved_name/);
    await fails(q("update profiles set username='support_1' where id=$1", [U.fake]), /reserved_name/);
    await q("update profiles set display_name='Lance Adminson', username='lance_a' where id=$1", [U.fake]);
    await as("boss", "aal2");
    await q("update profiles set display_name='Mylance' where id=$1", [U.boss]);
  });
});

describe("limits", () => {
  it("stops order and conversation floods", async () => {
    const s = await service("fay");
    await as("eve");
    for (let i = 0; i < 10; i++) await q("select place_service_order($1,'basic','Please build me something')", [s]);
    await fails(q("select place_service_order($1,'basic','Please build me something')", [s]), /rate_limited/);
    await fails(q("insert into conversations (user_a, user_b, context) values ($1,$2,'x')", [U.eve, U.carl]), /permission denied/);
    await fails(q("insert into conversations (user_a, user_b, context) values ($1,$2,'x')", [U.carl, U.eve]), /permission denied/);
  });
  it("allows one cancellation request per side per day", async () => {
    const s = await service("fay");
    await as("carl");
    const [{ id }] = await q<{ id: string }>("select place_service_order($1,'basic','Please build me something') id", [s]);
    await root();
    await q("select system_order_transition($1,'payment_confirmed')", [id]);
    await as("carl");
    await q("select request_cancellation($1,'I changed my mind')", [id]);
    await fails(q("select request_cancellation($1,'I changed my mind')", [id]), /rate_limited/);
    await as("fay");
    await q("select request_cancellation($1,'I am too busy now')", [id]);
  });
  it("caps public images per person and keeps people in their own folder", async () => {
    await as("eve");
    await fails(q("insert into storage.objects (bucket_id, name) values ('public-images', $1)", [`${U.carl}/a.png`]), /row-level security/);
    for (let i = 0; i < 100; i++) await q("insert into storage.objects (bucket_id, name) values ('public-images', $1)", [`${U.eve}/${i}.png`]);
    await fails(q("insert into storage.objects (bucket_id, name) values ('public-images', $1)", [`${U.eve}/100.png`]), /row-level security/);
  });
});

describe("order files", () => {
  it("are open to the two sides only, and only after the second login step", async () => {
    await addUser("nora");
    const s = await service("fay");
    await as("nora");
    const [{ id }] = await q<{ id: string }>("select place_service_order($1,'basic','Please build me something') id", [s]);
    await root();
    await q("select system_order_transition($1,'payment_confirmed')", [id]);
    const upload = (name: string) => q("insert into storage.objects (bucket_id, name) values ('order-files', $1)", [`${id}/${name}`]);
    await as("nora");
    await upload("brief.pdf");
    await as("fay");
    expect(await q("select name from storage.objects where bucket_id='order-files'")).toHaveLength(1);
    await as("eve");
    expect(await q("select name from storage.objects where bucket_id='order-files'")).toHaveLength(0);
    await fails(upload("virus.exe"), /row-level security/);
    await root();
    await q("insert into auth.mfa_factors (user_id, status) values ($1,'verified')", [U.nora]);
    await as("nora");
    expect(await q("select name from storage.objects where bucket_id='order-files'")).toHaveLength(0);
    await fails(upload("more.pdf"), /row-level security/);
    await as("nora", "aal2");
    await upload("more.pdf");
  });
});

describe("content", () => {
  it("accepts only images uploaded to Mylance", async () => {
    await as("carl");
    await q("update profiles set avatar_url=$1 where id=$2", [`${IMG}${U.carl}/avatar-1.png`, U.carl]);
    await fails(q("update profiles set avatar_url='https://tracker.example/p.png' where id=$1", [U.carl]), /check constraint/);
    await fails(q("update profiles set avatar_url=$1 where id=$2", [`https://ewerltwooqkqddhxidsy.supabase.co.evil.example/x.png`, U.carl]), /check constraint/);
  });
  it("accepts only EUR and sane amounts", async () => {
    const s = await service("fay");
    await fails(q("insert into service_packages (service_id, tier, price_minor, currency, delivery_days) values ($1,'premium',100,'JPY',3)", [s]), /check constraint/);
    await fails(q("insert into service_packages (service_id, tier, price_minor, currency, delivery_days) values ($1,'premium',999999999,'EUR',3)", [s]), /check constraint/);
  });
  it("sends edited services back to review when moderation is on", async () => {
    const s = await service("fay");
    await root();
    await q(`update platform_settings set value='{"require":true}' where key='moderation'`);
    await as("fay");
    await q("update services set status='paused' where id=$1", [s]);
    expect((await q<{ m: string }>("select moderation m from services where id=$1", [s]))[0].m).toBe("approved");
    await q("update services set title='Something else entirely', status='published' where id=$1", [s]);
    expect((await q<{ m: string }>("select moderation m from services where id=$1", [s]))[0].m).toBe("pending");
    await root();
    await q(`update platform_settings set value='{"require":false}' where key='moderation'`);
  });
  it("gives no table to signed-in or anonymous people without row level security", async () => {
    await root();
    expect(await q("select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity")).toHaveLength(0);
  });
});

describe("visitor statistics", () => {
  const count = (kind: string, visit: boolean, source = "google.com") => q("select count_view('/', $1, 'phone', $2, $3)", [source, kind, visit]);
  it("adds views up into daily totals that only an admin can read", async () => {
    await root();
    await count("person", true); await count("person", false); await count("unsure", true); await count("bot", false, "googlebot");
    expect(await q("select * from site_stats")).toHaveLength(3);
    // boss switched on two-step login above, so needs a passed second step
    await as("boss", "aal2");
    const [{ r }] = await q<{ r: { days: Record<string, number>[]; pages: unknown[]; sources: unknown[]; bots: unknown[] } }>("select visitor_report(7) r");
    expect(r.days).toHaveLength(7);
    expect(r.days[6]).toMatchObject({ visits: 1, views: 2, unsure: 1, bots: 1 });
    expect(r.pages).toEqual([{ name: "/", count: 2 }]);
    expect(r.sources).toEqual([{ name: "google.com", count: 1 }]);
    expect(r.bots).toEqual([{ name: "googlebot", count: 1 }]);
  });
  it("is closed to everyone else", async () => {
    for (const who of [null, "eve"]) {
      await as(who);
      await fails(q("select * from site_stats"), /permission denied/);
      await fails(count("person", true), /permission denied/);
      await as(who);
      await fails(q("select visitor_report(7)"), /permission denied|forbidden/);
    }
  });
  it("stops storing new sources after 300 in a day", async () => {
    await root();
    for (let i = 0; i < 310; i++) await count("person", true, `s${i}.example`);
    expect(Number((await q<{ n: string }>("select count(distinct source) n from site_stats"))[0].n)).toBeLessThanOrEqual(301);
  });
});

describe("freelancer ratings", () => {
  it("show visitors whose work was rated and for which service, without opening the order", async () => {
    const s = await service("fay");
    await as("carl");
    const [{ id }] = await q<{ id: string }>("select place_service_order($1,'basic','Please build my landing page') id", [s]);
    await root(); await q("select system_order_transition($1,'payment_confirmed')", [id]);
    await as("fay"); await q("select order_transition($1,'in_progress')", [id]); await q("select order_transition($1,'delivered','done')", [id]);
    await as("carl"); await q("select order_transition($1,'completed')", [id]);
    expect(await q("select id from notifications where text like 'How was %'")).toHaveLength(1);
    const add = "insert into reviews (order_id, from_id, to_id, rating, text) values ($1,$2,$3,$4,'Clear and quick')";
    // nobody can claim the public facts themselves
    await fails(q("insert into reviews (order_id, from_id, to_id, rating, for_freelancer) values ($1,$2,$3,5,true)", [id, U.carl, U.fay]), /permission denied/);
    await q(add, [id, U.carl, U.fay, 4]);
    await as("fay");
    await q(add, [id, U.fay, U.carl, 5]);
    expect(await q("select id from notifications where text = 'You received a 4-star review.'")).toHaveLength(1);
    for (const who of [null, "eve"]) {
      await as(who);
      expect(await q("select to_id, rating, for_freelancer, service_id from reviews order by rating")).toEqual([
        { to_id: U.fay, rating: 4, for_freelancer: true, service_id: s },
        { to_id: U.carl, rating: 5, for_freelancer: false, service_id: s },
      ]);
      if (who) expect(await q("select id from orders where id=$1", [id])).toHaveLength(0);
    }
    await as("carl");
    await fails(q("update reviews set rating=1"), /permission denied/);
    await fails(q("delete from reviews"), /permission denied/);
  });
});

describe("project alerts", () => {
  const post = async (owner: string, category: string, status = "published", visibility = "public") => {
    await as(owner);
    const [p] = await q<{ id: string }>("insert into projects (owner_id, category_slug, title, description, budget_type, currency, status, visibility) values ($1,$2,'Brand for a bakery','A long enough description.','fixed','EUR',$3,$4) returning id", [U[owner], category, status, visibility]);
    return p.id;
  };
  const told = async (project: string) => {
    await root();
    return (await q<{ user_id: string }>("select user_id from notifications where href=$1", ["/projects/" + project])).map((r) => Object.keys(U).find((k) => U[k] === r.user_id)).sort();
  };
  beforeAll(async () => {
    for (const n of ["dina", "dora", "seth", "wes", "ann", "cleo", "zed"]) await addUser(n);
    for (const n of ["dina", "ann", "cleo", "zed"]) { await as(n); await q("update profiles set work_categories='{design,video}' where id=$1", [U[n]]); }
    await as("ann"); await q("update profiles set available=false where id=$1", [U.ann]);
    await as("cleo"); await q("update profiles set is_freelancer=false where id=$1", [U.cleo]);
    await as("wes"); await q("update profiles set work_categories='{writing}' where id=$1", [U.wes]);
    await service("seth");                                          // development, categories never chosen
    await service("dora"); await as("dora"); await q("update profiles set work_categories='{}' where id=$1", [U.dora]);
    await root(); await q("update profiles set suspended=true where id=$1", [U.zed]);
  });
  it("reach available freelancers in that category, never the owner, and stay out of the email queue", async () => {
    const id = await post("carl", "design");
    expect(await told(id)).toEqual(["dina"]);
    await as("dina");
    expect(await q("select text, email_skipped, read from notifications where href=$1", ["/projects/" + id])).toEqual([{ text: 'New project in Design & Creative: "Brand for a bakery"', email_skipped: true, read: false }]);
    expect(await q("select id from projects where id=$1", [id])).toHaveLength(1);
    expect(await told(await post("dina", "design"))).toEqual([]);
  });
  it("use the person's services until they choose, and respect choosing nothing", async () => {
    const names = await told(await post("carl", "development"));
    expect(names).toContain("seth");
    expect(names).not.toContain("dora");
  });
  it("wait for a draft or private project to be published, then go out once", async () => {
    const id = await post("carl", "design", "draft");
    expect(await told(id)).toEqual([]);
    await as("carl"); await q("update projects set status='published' where id=$1", [id]);
    expect(await told(id)).toEqual(["dina"]);
    await as("carl");
    await q("update projects set status='draft' where id=$1", [id]);
    await q("update projects set status='published', title='Brand for a bakery, again' where id=$1", [id]);
    expect(await told(id)).toEqual(["dina"]);
    expect(await told(await post("carl", "design", "published", "private"))).toEqual([]);
  });
  it("cannot be forged or repeated through the API", async () => {
    const id = await post("carl", "design");
    await as("carl");
    await fails(q("update projects set announced_at=null where id=$1", [id]), /permission denied/);
    await fails(q("update profiles set work_categories='{nonsense}' where id=$1", [U.carl]), /check constraint/);
    await fails(q("update profiles set work_categories=array[null]::text[] where id=$1", [U.carl]), /check constraint/);
  });
});

describe("client fee discount and minimum", () => {
  const set = async (v: object) => { await root(); await q("update platform_settings set value = $1 where key = 'fees'", [JSON.stringify(v)]); };
  const order = async (id: string) => {
    await as("feebuyer");
    const [o] = await q<{ id: string }>("select place_service_order($1,'basic','please build this for me') as id", [id]);
    return (await q("select client_fee_minor::int f, client_discount_minor::int d, freelancer_fee_minor::int fr, discount_applied a from orders where id = $1", [o.id]))[0];
  };
  it("freezes both when the order is placed, and is off by default", async () => {
    await addUser("feeseller"); await addUser("feebuyer");
    const s = await service("feeseller");
    expect(await order(s)).toEqual({ f: 500, d: 0, fr: 500, a: false });
    await set({ client_fee_bps: 800, freelancer_fee_bps: 500, client_discount_bps: 300 });
    expect(await order(s)).toEqual({ f: 800, d: 300, fr: 500, a: false });
    await set({ client_fee_bps: 800, freelancer_fee_bps: 500, client_discount_bps: 300, client_min_fee_minor: 600 });
    expect(await order(s)).toEqual({ f: 800, d: 200, fr: 500, a: false });
    await set({ client_fee_bps: 800, freelancer_fee_bps: 500, client_discount_bps: 300, client_min_fee_minor: 900 });
    expect(await order(s)).toEqual({ f: 900, d: 0, fr: 500, a: false });
    // The extra counts only under the limit (this order is 100 euros).
    await set({ client_fee_bps: 800, freelancer_fee_bps: 500, client_discount_bps: 300, client_min_fee_minor: 900, client_small_below_minor: 10000, client_small_extra_minor: 100 });
    expect(await order(s)).toEqual({ f: 900, d: 0, fr: 500, a: false });
    await set({ client_fee_bps: 800, freelancer_fee_bps: 500, client_discount_bps: 300, client_min_fee_minor: 900, client_small_below_minor: 10001, client_small_extra_minor: 100 });
    expect(await order(s)).toEqual({ f: 1000, d: 0, fr: 500, a: false });
    await set({ client_fee_bps: 800, freelancer_fee_bps: 500, client_discount_bps: 300, client_discount_from_minor: 10000 });
    expect(await order(s)).toEqual({ f: 800, d: 300, fr: 500, a: false });
    await set({ client_fee_bps: 800, freelancer_fee_bps: 500, client_discount_bps: 300, client_discount_from_minor: 10001 });
    expect(await order(s)).toEqual({ f: 800, d: 0, fr: 500, a: false });
  });
  it("does not let a client give themselves the discount or change the settings", async () => {
    await as("feebuyer");
    await fails(q("update orders set discount_applied = true"), /permission denied/);
    await fails(q("select admin_update_settings(0, 0, false, 0, 0, 0, 0, 0)"), /./);
  });
});

describe("recovery codes for two-step login", () => {
  const check = async (who: string, hash: string) => (await q<{ r: string }>("select check_recovery_code($1, $2) r", [U[who], hash]))[0].r;
  it("lock after five wrong tries, even for the right code", async () => {
    await addUser("codes"); await addUser("nocodes");
    await q("insert into recovery_codes (user_id, hashes) values ($1, '{aa,bb}')", [U.codes]);
    expect(await check("nocodes", "aa")).toBe("none");
    expect([await check("codes", "x"), await check("codes", "x"), await check("codes", "bb")]).toEqual(["wrong", "wrong", "ok"]);
    const tries = []; for (let i = 0; i < 5; i++) tries.push(await check("codes", "x"));
    expect(tries).toEqual(["wrong", "wrong", "wrong", "wrong", "locked"]);
    expect(await check("codes", "aa")).toBe("locked");
    await q("update recovery_codes set locked_until = now() - interval '1 second'");
    expect(await check("codes", "aa")).toBe("ok");
  });
  it("cannot be read, changed or guessed from a browser, not even one's own", async () => {
    for (const who of ["codes", null]) {
      await as(who);
      await fails(q("select * from recovery_codes"), /permission denied/);
      await fails(q("insert into recovery_codes (user_id, hashes) values ($1, '{zz}')", [U.nocodes]), /permission denied/);
      await fails(q("select check_recovery_code($1, 'aa')", [U.codes]), /permission denied/);
    }
    await root();
  });
});

describe("before the opening", () => {
  const packages = JSON.stringify([{ tier: "basic", price_minor: 10000, delivery_days: 3, revisions: 1, description: "", features: ["One"] }]);
  const save = (id: string | null, status: string | null, pk = packages, title = "A good service") =>
    q<{ slug: string }>("select save_service($1,'a-good-service','development',$2,'A long enough description.','{}','','',$3,$4) slug", [id, title, status, pk]);
  const svc = async (slug: string) => { await root(); return (await q<{ id: string; status: string; moderation: string; n: number }>("select id, status, moderation, (select count(*)::int from service_packages p where p.service_id = s.id) n from services s where slug = $1", [slug]))[0]; };
  async function paidOrder(client: string, freelancer = "fay") {
    const s = await service(freelancer);
    await as(client);
    const [{ id }] = await q<{ id: string }>("select place_service_order($1,'basic','Please build me something') id", [s]);
    await root();
    // So that the daily limits do not get in the way of the tests.
    await q("update services set created_at = created_at - interval '2 days' where id = $1", [s]);
    await q("update orders set created_at = created_at - interval '2 days' where id = $1", [id]);
    await q("insert into payments (order_id, provider, provider_ref, status, amount_minor, currency) values ($1::uuid,'stripe','pi_' || $1::text,'succeeded',10500,'EUR')", [id]);
    await q("select system_order_transition($1,'payment_confirmed')", [id]);
    return id;
  }
  async function completed(client: string, freelancer: string) {
    const id = await paidOrder(client, freelancer);
    await as(freelancer); await q("select order_transition($1,'in_progress')", [id]); await q("select order_transition($1,'delivered','done')", [id]);
    await as(client); await q("select order_transition($1,'completed')", [id]);
    return id;
  }
  const state = async (id: string) => {
    await root();
    const [r] = await q<{ status: string; pay: string; contested: boolean }>("select o.status, p.status pay, o.payment_contested contested from orders o join payments p on p.order_id = o.id where o.id = $1", [id]);
    return `${r.status}/${r.pay}${r.contested ? "/contested" : ""}`;
  };
  const alerts = async (like: string) => { await root(); return (await q("select * from admin_alerts where text like $1", [like])).length; };
  beforeAll(async () => { for (const n of ["cleo", "fred", "ivy", "gus", "chief"]) await addUser(n); await root(); await q("insert into admin_users (user_id) values ($1)", [U.chief]); });

  it("matches the TypeScript order state machine exactly", async () => {
    await root();
    const rows = await q<{ from_status: string; to_status: string; actor: string }>("select * from order_transitions");
    const ts: string[] = [];
    for (const f of ORDER_STATUSES) for (const t of ORDER_STATUSES) for (const a of ["client", "freelancer", "system", "admin"] as Actor[]) if (canTransition(f, t, a)) ts.push(`${f}>${t}>${a}`);
    expect(rows.map((r) => `${r.from_status}>${r.to_status}>${r.actor}`).sort()).toEqual(ts.sort());
  });
  it("saves a service and its packages together or not at all", async () => {
    await as("fred");
    const [{ slug }] = await save(null, "published");
    expect(await svc(slug)).toMatchObject({ status: "published", n: 1 });
    const { id } = await svc(slug);
    await as("fred");
    await fails(save(id, null, "[]"), /packages_required/);
    await fails(save(id, null, packages.replace("10000", "99999999")), /packages_sizes/);
    await fails(save(id, null, packages.replace('"revisions":1', '"revisions":999')), /packages_sizes/);
    expect(await svc(slug)).toMatchObject({ status: "published", n: 1 });
    await as("fred");
    await save(id, null, packages, "A better title");
    expect(await svc(slug)).toMatchObject({ status: "published", n: 1 });
    await as("fred");
    expect((await save(null, "draft"))[0].slug).not.toBe(slug);
    await as("eve");
    await fails(save(id, "published"), /not_found/);
    await as(null);
    await fails(save(null, "published"), /permission denied/);
  });
  it("asks the admin to approve a new service, and again after a rejected one is changed", async () => {
    await root();
    await q("update platform_settings set value = '{\"require\":true}' where key = 'moderation'");
    await as("fred");
    const [{ slug }] = await save(null, "published", packages, "Waiting for approval");
    expect((await svc(slug)).moderation).toBe("pending");
    expect(await alerts("%Waiting for approval%")).toBe(1);
    const { id } = await svc(slug);
    await as("chief"); await q("select admin_moderate_service($1,'rejected')", [id]);
    await as("fred"); await save(id, "published", packages, "Changed after rejection");
    expect(await svc(slug)).toMatchObject({ status: "published", moderation: "pending" });
    await as("eve");
    expect(await q("select id from services where id = $1", [id])).toHaveLength(0);
    await as("chief"); await q("select admin_moderate_service($1,'approved')", [id]);
    await as("fred"); await save(id, null, packages, "Changed after rejection");
    expect((await svc(slug)).moderation).toBe("approved");
    for (let i = 0; i < 5; i++) { await as("fred"); await save(id, "paused", packages, `Changed ${i} times now`); await as("fred"); await save(id, "published", packages, `Changed ${i} times now`); }
    await root();
    expect(await q("select 1 from admin_alerts where body = 'Service ' || $1", [id])).toHaveLength(3);
    await root();
    await q("update platform_settings set value = '{\"require\":false}' where key = 'moderation'");
  });
  it("lets the freelancer decline, which sends the money back", async () => {
    const id = await paidOrder("cleo");
    await as("cleo"); await fails(q("select decline_order($1,'I do not want it')", [id]), /not_found/);
    await as("fay");
    await fails(q("select decline_order($1,'no')", [id]), /reason_too_short/);
    await fails(q("select order_transition($1,'refunded')", [id]), /use_refund/);
    await fails(q("select order_transition($1,'cancelled')", [id]), /illegal_transition/);
    await q("select decline_order($1,'I am fully booked this month')", [id]);
    expect(await state(id)).toBe("refunded/refund_pending");
    const [{ p }] = await q<{ p: string }>("select id p from payments where order_id = $1", [id]);
    await as("cleo"); await fails(q("select finish_refund($1,true)", [p]), /permission denied/);
    await root();
    await q("select finish_refund($1,false,'no money')", [p]); await q("select finish_refund($1,false,'no money')", [p]);
    expect(await alerts("A refund did not go through%")).toBe(1);
    await q("select finish_refund($1,true)", [p]); await q("select finish_refund($1,true)", [p]);
    expect(await state(id)).toBe("refunded/refunded");
    expect(await q("select 1 from notifications where user_id = $1 and text like 'Your refund of EUR 105.00%'", [U.cleo])).toHaveLength(1);
  });
  it("cancels by agreement, and pauses automatic approval while a request waits", async () => {
    const id = await paidOrder("cleo");
    await as("fay"); await q("select order_transition($1,'in_progress')", [id]); await q("select order_transition($1,'delivered','done')", [id]);
    await root(); await q("update order_deliveries set created_at = now() - interval '8 days' where order_id = $1", [id]);
    await as("cleo"); await q("select request_cancellation($1,'I changed my mind')", [id]);
    await fails(q("select answer_cancellation($1,true)", [id]), /own_cancellation/);
    await as("eve"); await fails(q("select answer_cancellation($1,true)", [id]), /not_found/);
    expect(await q("select * from cancellations where order_id = $1", [id])).toHaveLength(0);
    await root(); await q("select auto_complete_orders()");
    expect(await state(id)).toBe("delivered/succeeded");
    await as("fay"); await q("select answer_cancellation($1,false)", [id]);
    await root(); await q("select auto_complete_orders()");
    expect(await state(id)).toBe("delivered/succeeded"); // the seven days start again after the answer
    await q("update cancellations set created_at = created_at - interval '2 days', answered_at = answered_at - interval '6 days' where order_id = $1", [id]);
    await q("select chase_orders()"); await q("select chase_orders()");
    expect(await q("select 1 from notifications where user_id = $1 and text like 'Please review the delivery%'", [U.cleo])).toHaveLength(1);
    await as("cleo"); await q("select request_cancellation($1,'I really changed my mind')", [id]);
    await as("fay"); await q("select answer_cancellation($1,true)", [id]);
    expect(await state(id)).toBe("refunded/refund_pending");
  });
  it("refunds a paid order that is never started, after a reminder", async () => {
    const id = await paidOrder("cleo");
    await q("select chase_orders()");
    expect(await state(id)).toBe("payment_confirmed/succeeded");
    await q("update orders set paid_at = now() - interval '4 days' where id = $1", [id]);
    await q("select chase_orders()"); await q("select chase_orders()");
    expect(await q("select 1 from notifications where user_id = $1 and text like 'Start the work%' and href like '%' || $2", [U.fay, id])).toHaveLength(1);
    await q("update orders set paid_at = now() - interval '6 days' where id = $1", [id]);
    await q("select chase_orders()");
    expect(await state(id)).toBe("refunded/refund_pending");
  });
  it("opens a dispute before the work starts, alerts the admin, and never closes one without deciding the money", async () => {
    const id = await paidOrder("cleo");
    await as("fay"); await fails(q("select open_dispute($1,'I want my money now')", [id]), /illegal_transition/);
    await as("cleo"); const [{ d }] = await q<{ d: string }>("select open_dispute($1,'Nobody answers my messages') d", [id]);
    expect(await alerts("New dispute on%")).toBeGreaterThan(0);
    await as("chief");
    await fails(q("select resolve_dispute($1,'cancelled')", [d]), /bad_outcome/);
    await q("select resolve_dispute($1,'refunded')", [d]);
    expect(await state(id)).toBe("refunded/refund_pending");
  });
  it("lets only the admin refund any active order", async () => {
    const id = await paidOrder("cleo");
    await as("fay"); await q("select order_transition($1,'in_progress')", [id]);
    await fails(q("select admin_refund_order($1)", [id]), /forbidden/);
    await as("chief"); await q("select admin_refund_order($1,'the freelancer disappeared')", [id]);
    expect(await state(id)).toBe("refunded/refund_pending");
  });
  it("holds new earnings, asks for payout details and sends them with the request", async () => {
    const id = await completed("cleo", "gus");
    const balance = async () => { await as("gus"); return Number((await q<{ b: string }>("select my_available_balance('EUR') b"))[0].b); };
    expect(await balance()).toBe(0);
    await root(); await q("update orders set closed_at = now() - interval '15 days' where id = $1", [id]);
    expect(await balance()).toBe(9500);
    await fails(q("select request_payout(5000,'EUR')"), /payout_details_required/);
    const details = (m: string, a: string, c: string) => q("select save_payout_account($1,'Gus Example',$2,$3,'IN')", [m, a, c]);
    await fails(details("bank", "12", "HDFC0001234"), /bad_account/);
    await fails(details("wise", "not an email", ""), /bad_account_email/);
    await details("bank", "5010 0012 3456 78", "hdfc0001234");
    await q("select request_payout(5000,'EUR')");
    const [p] = await q<{ destination: Record<string, string> }>("select destination from payouts");
    expect(p.destination).toMatchObject({ method: "bank", account: "50100012345678", bank_code: "HDFC0001234", holder: "Gus Example" });
    await details("wise", "gus@t.dev", "");
    expect(await q("select 1 from notifications where text like 'Your payout details were changed%'")).toHaveLength(1);
    await fails(q("update payout_accounts set account = 'x'"), /permission denied/);
    await as("cleo"); expect(await q("select * from payout_accounts")).toHaveLength(0);
    await as("chief"); expect(await q("select * from payout_accounts")).toHaveLength(0);
    expect((await q<{ destination: unknown }>("select destination from payouts where user_id = $1", [U.gus]))[0].destination).toBeTruthy();
    expect(await alerts("gus asks for a payout of EUR 50.00")).toBe(1);
  });
  it("keeps back the earnings when the bank takes the payment back", async () => {
    const id = await completed("cleo", "ivy");
    await root(); await q("update orders set closed_at = now() - interval '15 days' where id = $1", [id]);
    const balance = async () => { await as("ivy"); return Number((await q<{ b: string }>("select my_available_balance('EUR') b"))[0].b); };
    expect(await balance()).toBe(9500);
    await fails(q("select record_chargeback($1,'won')", [`pi_${id}`]), /permission denied/);
    await root(); await q("select record_chargeback($1,'opened')", [`pi_${id}`]);
    expect(await balance()).toBe(0);
    await root(); await q("select record_chargeback($1,'won')", [`pi_${id}`]);
    expect(await balance()).toBe(9500);
    await root(); await q("select record_chargeback($1,'lost')", [`pi_${id}`]);
    expect(await state(id)).toBe("completed/refunded/contested");
    expect(await balance()).toBe(0);
    await fails(q("select admin_release_earnings($1)", [id]), /forbidden/);
    await as("chief"); await q("select admin_release_earnings($1)", [id]);
    expect(await balance()).toBe(9500);
    await root(); await q("select record_chargeback('pi_unknown','opened')");
    expect(await alerts("A client's bank wants%")).toBe(2);
  });
  it("does not refund twice while the bank holds the money", async () => {
    const id = await paidOrder("cleo");
    await q("select record_chargeback($1,'opened')", [`pi_${id}`]);
    await as("fay"); await fails(q("select decline_order($1,'I am fully booked this month')", [id]), /payment_contested/);
    await root(); await q("select record_chargeback($1,'lost')", [`pi_${id}`]);
    await as("chief"); await q("select admin_refund_order($1)", [id]);
    expect(await state(id)).toBe("refunded/refunded/contested");
  });
  it("tells the admin about contact messages and keeps alerts private", async () => {
    await as(null);
    await q("insert into contact_messages (name, email, message) values ('Nina','nina@t.dev','Hello, I have a question')");
    await root();
    expect(await q("select * from admin_alerts where reply_to = 'nina@t.dev' and body like 'Hello%'")).toHaveLength(1);
    await as("chief"); await fails(q("select * from admin_alerts"), /permission denied/);
    expect((await q("select 1 from notifications where text = 'New message from Nina'")).length).toBe(1);
  });
});
