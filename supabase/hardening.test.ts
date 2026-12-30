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
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb not null default '{}');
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
  });
  it("does not let a client give themselves the discount or change the settings", async () => {
    await as("feebuyer");
    await fails(q("update orders set discount_applied = true"), /permission denied/);
    await fails(q("select admin_update_settings(0, 0, false, 0, 0)"), /./);
  });
});

describe("progress updates", () => {
  let id: string;
  const post = (percent = 50, done = "Homepage is designed", next = "") => q("select post_order_update($1,$2,$3,$4)", [id, percent, done, next]);
  const remind = async () => { await root(); return (await q<{ n: number }>("select remind_order_updates() n"))[0].n; };
  beforeAll(async () => {
    for (const n of ["pfree", "pclient", "pother"]) await addUser(n);
    const s = await service("pfree");
    await as("pclient");
    id = (await q<{ id: string }>("select place_service_order($1,'basic','please build this for me') as id", [s]))[0].id;
  });
  it("start only once the freelancer is working", async () => {
    await as("pfree"); await fails(post(), /not_in_progress/);
    await root(); await q("select system_order_transition($1,'payment_confirmed')", [id]);
    await as("pfree"); await fails(post(), /not_in_progress/);
    await q("select order_transition($1,'in_progress')", [id]);
    await post(50, "Homepage is designed", "The contact page");
    expect(await q("select percent, done, next from order_updates where order_id=$1", [id])).toEqual([{ percent: 50, done: "Homepage is designed", next: "The contact page" }]);
  });
  it("tell the client, and stay private to the order", async () => {
    await as("pclient");
    expect(await q("select done from order_updates")).toHaveLength(1);
    expect(await q("select 1 from notifications where text like 'Progress on %50\% done' and href=$1", ["/dashboard/orders/" + id])).toHaveLength(1);
    await as("pother"); expect(await q("select 1 from order_updates")).toHaveLength(0); await fails(post(), /not_found/);
    await as(null); await fails(q("select 1 from order_updates"), /permission denied/); await fails(post(), /permission denied/);
  });
  it("cannot be written by the client, forged, edited or left empty", async () => {
    await as("pclient"); await fails(post(), /forbidden/);
    await as("pfree");
    await fails(post(50, "  ok  "), /update_too_short/);
    await fails(post(100), /check constraint/);
    await fails(q("insert into order_updates (order_id,percent,done) values ($1,50,'By the back door')", [id]), /permission denied/);
    await fails(q("update order_updates set percent=90"), /permission denied/);
    await fails(q("delete from order_updates"), /permission denied/);
    await fails(q("select remind_order_updates()"), /permission denied/);
  });
  it("remind a silent freelancer once every two days", async () => {
    expect(await remind()).toBe(0);
    await q("update order_events set created_at = now() - interval '3 days' where order_id=$1", [id]);
    expect(await remind()).toBe(0); // the update is recent
    await q("update order_updates set created_at = now() - interval '3 days' where order_id=$1", [id]);
    expect(await remind()).toBe(1);
    expect(await remind()).toBe(0);
    expect(await q("select 1 from notifications where user_id=$1 and text like 'Your client is waiting%'", [U.pfree])).toHaveLength(1);
  });
  it("are limited per day and stop at the delivery, without changing how the freelancer is paid", async () => {
    await as("pfree");
    for (let i = 0; i < 10; i++) await post();
    await fails(post(), /rate_limited/);
    await fails(q("select order_transition($1,'completed')", [id]), /illegal_transition/);
    await q("select order_transition($1,'delivered','All done')", [id]);
    await fails(post(), /not_in_progress/);
    expect(await remind()).toBe(0);
    await as("pclient"); await q("select order_transition($1,'completed')", [id]);
  });
});
