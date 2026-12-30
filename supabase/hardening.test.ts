import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * Runs every migration in order in an in-process Postgres, with the Supabase parts stubbed
 * (auth, storage, cron, net), and attacks the result the way a hostile user of the API could.
 */
let db: PGlite;
const dir = new URL("./migrations/", import.meta.url);

const SHIM = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage; create schema cron; create schema net;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb not null default '{}', email_confirmed_at timestamptz);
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
  // The rest of this file attacks the open marketplace; "before the opening" below covers the closed one.
  await db.exec(`update platform_settings set value = '{"on":false}' where key = 'opening_soon'`);
  for (const n of ["fay", "carl", "eve", "boss"]) await addUser(n);
  await q("insert into admin_users (user_id) values ($1)", [U.boss]);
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

describe("before the opening", () => {
  const opening = async (on: boolean) => { await root(); await q("update platform_settings set value=$1 where key='opening_soon'", [JSON.stringify({ on })]); };
  it("starts closed", async () => {
    expect(readFileSync(new URL("0015_early_signup.sql", dir), "utf8")).toContain(`('opening_soon', '{"on":true}')`);
  });
  it("gives early accounts nothing but themselves, even through the API directly", async () => {
    const s = await service("fay");
    await addUser("early");
    await opening(true);
    try {
      await as("early");
      expect(await q("select id from profiles")).toEqual([{ id: U.early }]);
      await fails(service("early"), /row-level security/);
      await as("early");
      await fails(q("select place_service_order($1,'basic','Please build me something')", [s]), /not_allowed/);
      await fails(q("select start_conversation($1,'Hi')", [U.fay]), /not_allowed|not_found/);
      await fails(q("insert into projects (owner_id, category_slug, title, description, budget_min_minor, budget_max_minor, currency, status) values ($1,'design','A new project','A long enough description.',100,200,'EUR','published')", [U.early]), /row-level security/);
      await fails(q("insert into storage.objects (bucket_id, name) values ('public-images', $1)", [`${U.early}/a.png`]), /row-level security/);
      await as("early");
      expect((await q("update platform_settings set value='{\"on\":false}' where key='opening_soon' returning key").catch(() => []))).toHaveLength(0);
      await as(null);
      expect(await q("select id from profiles")).toHaveLength(0);
      await as("boss", "aal2");
      expect((await q("select id from profiles")).length).toBeGreaterThan(1);
      expect((await q<{ a: boolean }>("select is_active() a"))[0].a).toBe(true);
    } finally { await opening(false); }
    await as("early");
    expect((await q<{ a: boolean }>("select is_active() a"))[0].a).toBe(true);
  });
});

describe("news by email", () => {
  const join = async (key: string, news: unknown, confirmed = true) => {
    await root();
    const [r] = await q<{ id: string }>("insert into auth.users (email, raw_user_meta_data, email_confirmed_at) values ($1,$2,$3) returning id",
      [`${key}@t.dev`, JSON.stringify({ name: key, role: "client", ...(news === undefined ? {} : { news }) }), confirmed ? new Date().toISOString() : null]);
    U[key] = r.id;
  };
  const list = async () => { await as("boss", "aal2"); return (await q<{ email: string }>("select email from news_list()")).map((r) => r.email).sort(); };
  it("lists only people who said yes and confirmed their address", async () => {
    await join("yes", true); await join("no", false); await join("silent", undefined); await join("odd", "maybe"); await join("unconfirmed", true, false);
    expect(await list()).toEqual(["yes@t.dev"]);
  });
  it("lets people change their mind", async () => {
    await as("yes"); await q("select set_news(false)");
    await as("no"); await q("select set_news(true)");
    expect(await list()).toEqual(["no@t.dev"]);
  });
  it("keeps each choice private and out of other people's hands", async () => {
    await as("yes");
    expect(await q("select user_id, agreed from news_consent")).toEqual([{ user_id: U.yes, agreed: false }]);
    await fails(q("insert into news_consent (user_id, agreed, given_at, wording) values ($1,true,'account','x')", [U.silent]), /permission denied/);
    await fails(q("select * from news_list()"), /forbidden/);
    await as(null);
    await fails(q("select * from news_consent"), /permission denied/);
    await fails(q("select * from news_list()"), /permission denied/);
    await fails(q("select set_news(true)"), /permission denied/);
  });
  it("shows people the sentence that is stored as their consent", async () => {
    await root();
    const [{ w }] = await q<{ w: string }>("select news_wording() w");
    const form = readFileSync(new URL("../src/components/auth-form.tsx", import.meta.url), "utf8").replace(/<[^>]+>/g, "");
    expect(form).toContain(w);
    expect(readFileSync(new URL("../src/components/early.tsx", import.meta.url), "utf8")).toContain("Send me Mylance news by email");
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
