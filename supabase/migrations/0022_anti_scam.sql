-- Mylance: protection against scams between people on the site, and against fraud on the site itself.
-- 1. A scam filter for messages and public texts.      5. Proof of what was agreed on each order.
-- 2. Nobody can pose as Mylance staff.                 6. Suspended people are out everywhere, and stay out.
-- 3. Block and report a person.                        7. Limits on trying cards, and on dangerous files.
-- 4. A list of warning signs for admins.               8. Payouts wait after the bank details change.
-- Needs 0021 (_alert_admin, admin_alerts).

-- ---------- 1. the filter ----------
-- Same patterns as src/lib/domain/safety.ts (a test compares them; \y here is \b there).
create function scam_plain(p_text text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(normalize(coalesce(p_text, ''), nfkc), '[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]', '', 'g')
$$;
create function scam_kinds(p_text text) returns text[] language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct kind order by kind), '{}') from (values
    ('contact', '\y(?!git@)[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}', false),
    ('contact', '[a-z0-9._%+-]{2,}\s*[([{]\s*at\s*[)\]}]\s*[a-z0-9-]{2,}', false),
    ('contact', '[a-z0-9._%+-]{2,}\s+at\s+(gmail|hotmail|outlook|yahoo|icloud|proton|protonmail)\s*(\.|dot|[([]dot[)\]])\s*[a-z]{2,}', false),
    ('contact', '\+\s?\d[\d\s().-]{7,16}\d', false),
    ('contact', '\y(phone|mobile|whats\s?app|telegram|call me|text me|my number|tel|signal|viber)\y[^\n\d]{0,25}(?!20\d\d[-./])\d[\d\s().-]{7,14}\d', false),
    ('contact', '(?<!\d)0[1-9](\d{8}|(\s\d\d){4}|(\.\d\d){4}|(-\d\d){4})(?!\d)', false),
    ('contact', '(?<![\d.,])[6-9]\d{4}\s?\d{5}(?![\d.,]?\d)', false),
    ('contact', '\y(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|t\.me|telegram\.me|discord\.gg|signal\.me|m\.me|line\.me|join\.skype\.com)/', false),
    ('contact', '\y(whats\s?app|telegram|signal|discord|skype|wechat|viber)\y\s*(id|user(name)?|handle)?\s*(:|is|=|-)?\s*@[a-z0-9_.]{4,}', false),
    ('payment_details', '\y(paypal\.me|revolut\.me|cash\.app|venmo\.com|buymeacoffee\.com|ko-fi\.com|wise\.com/pay)/', false),
    ('payment_details', '\y[a-z0-9._-]{2,}@(upi|ybl|okaxis|oksbi|okhdfcbank|okicici|paytm|apl|ibl|axl)\y', false),
    ('payment_details', '\y[A-Z]{2}\d{2}\s?[A-Z0-9]{4}\s?\d{4}\s?[A-Z0-9]{4}(\s?[A-Z0-9]{1,4}){0,6}\y', true),
    ('payment_details', '\y(0x[a-fA-F0-9]{40}|bc1[a-z0-9]{25,60}|T[1-9A-HJ-NP-Za-km-z]{33})\y', true),
    ('card', '(?<![\d.])(?!4242)(4\d{3}|5[1-5]\d{2}|2[2-7]\d{2}|6011|65\d{2})[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)', false),
    ('phishing', 'my-?lance[a-z0-9-]+\.[a-z]{2,}', false),
    ('phishing', 'mylance\.(com|net|org|co|io|app|shop|site|online|info|support|help|fr|xyz|top|live|click|link|me|pro|dev|us|uk)\y', false),
    ('phishing', 'mylance\.in\.([a-z0-9-]+\.)*(com|net|org|co|io|app|shop|site|online|info|support|help|fr|xyz|top|live|click|link|me|pro|dev|us|uk)\y', false),
    ('fake_staff', '\y(i am|i''m|im|we are|this is|here is)\s+(from\s+)?(the\s+)?(official\s+)?mylance\s+(support|team|staff|admin|security|billing|payments?|help)\y', false),
    ('fake_staff', '\y(official|verified|certified|approved)\s+(by\s+)?mylance\y', false),
    ('pay_outside', '\y(pay|paid|payment|send|transfer|settle|work|deal|order|continue)\y[^.\n]{0,40}\y(outside|off)\y[^.\n]{0,15}\y(mylance|platform|site|website|app)\y', false),
    ('pay_outside', '\y(avoid|skip|save|without|bypass)\y[^.\n]{0,20}\y(mylance|platform|service|site)\y[^.\n]{0,12}\y(fees?|commission)\y', false),
    ('pay_outside', '\y(pay|send|transfer)\y[^.\n]{0,15}\y(me|us|you|directly|direct|money|deposit|half|advance)\y[^.\n]{0,25}\y(paypal|western union|moneygram|crypto|bitcoin|usdt|upi|gpay|google pay|phonepe|paytm|revolut|wise|cash ?app|zelle|gift ?cards?|bank transfer)\y', false),
    ('pay_outside', '\y(hors|en dehors)\s+(de\s+)?(la\s+|du\s+)?(plateforme|mylance|site)\y', false),
    ('move_chat', '\y(contact|message|text|reach|add|write|ping|call|talk to|chat with)\s+(me|us)\y[^.\n]{0,20}\y(on|via|by|in|over|through|using)\s+(my\s+)?((whats\s?app|telegram|signal|discord|skype|wechat|viber)|gmail|e-?mail)\y', false),
    ('move_chat', '\y(let''?s|can we|we can|shall we|prefer to|better to)\y[^.\n]{0,30}\y(on|via|to|over)\s+(whats\s?app|telegram|signal|discord|skype|wechat|viber)\y', false),
    ('code_request', '\y(send|share|give|tell|forward)\y[^.\n]{0,40}\y(verification code|otp|one[- ]time (code|password)|(6|six)[- ]digit code|login code|security code|recovery codes?|cvv|card (number|details)|mylance password)\y', false),
    ('code_request', '\y(envoie|envoyez|donne|donnez|partage)\y[^.\n]{0,40}\y(code de (v[ée]rification|s[ée]curit[ée])|code re[çc]u|num[ée]ro de carte)', false),
    ('advance_fee', '\y(registration|security|refundable|activation|processing|verification|onboarding|training)\s+(fee|deposit|charge)s?\y', false),
    ('advance_fee', '\y(over-?paid|over-?payment|cashier''?s che(ck|que))\y', false)
  ) v(kind, pattern, exact)
  where case when exact then scam_plain(p_text) ~ pattern else scam_plain(p_text) ~* pattern end
$$;
revoke execute on function scam_plain(text), scam_kinds(text) from public, anon, authenticated;

-- ---------- 4. warning signs (first, because the rest writes to it) ----------
create table safety_flags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  other_id uuid references profiles(id) on delete set null,
  kind text not null,
  source text not null,
  blocked boolean not null default false,            -- true: it was refused and nobody else saw it
  excerpt text not null default '' check (char_length(excerpt) <= 300),
  href text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);
create index safety_flags_user_idx on safety_flags (user_id, created_at desc);
create index safety_flags_open_idx on safety_flags (created_at desc) where status = 'open';
alter table safety_flags enable row level security;
revoke all on safety_flags from public, anon, authenticated;
grant select on safety_flags to authenticated;
create policy safety_flags_admin on safety_flags for select using (is_admin());

-- The same sign about the same people is noted once an hour. The serious ones are emailed to the owner, once a day per person.
create function _flag(p_user uuid, p_other uuid, p_kind text, p_source text, p_blocked boolean, p_excerpt text, p_href text default '') returns void
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if p_user is null or exists (select 1 from safety_flags f where f.user_id = p_user and f.kind = p_kind and f.source = p_source
      and f.other_id is not distinct from p_other and f.blocked and p_blocked and f.created_at > now() - interval '1 minute') then return; end if;
  if not p_blocked and exists (select 1 from safety_flags f where f.user_id = p_user and f.kind = p_kind and f.source = p_source
      and f.other_id is not distinct from p_other and not f.blocked and f.created_at > now() - interval '1 hour') then return; end if;
  if p_kind in ('phishing', 'fake_staff', 'card_testing', 'paused', 'banned_return', 'mass_message')
     and not exists (select 1 from safety_flags f where f.user_id = p_user and f.created_at > now() - interval '1 day'
                      and f.kind in ('phishing', 'fake_staff', 'card_testing', 'paused', 'banned_return', 'mass_message')) then
    select display_name into nm from profiles where id = p_user;
    perform _alert_admin('Possible scammer: ' || coalesce(nm, 'someone'), 'Reason: ' || replace(p_kind, '_', ' ') || '. Open the Safety page to see it and suspend the account if needed.', '/admin/safety', null);
  end if;
  insert into safety_flags (user_id, other_id, kind, source, blocked, excerpt, href)
  values (p_user, p_other, p_kind, p_source, p_blocked, left(coalesce(p_excerpt, ''), 300), coalesce(p_href, ''));
end $$;
create function admin_resolve_flag(p_flag uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require_admin();
  update safety_flags set status = 'resolved' where id = p_flag and status = 'open';
  if not found then raise exception 'not_found'; end if;
  perform _audit('safety.resolve', 'safety_flag', p_flag::text);
end $$;
revoke execute on function _flag(uuid, uuid, text, text, boolean, text, text) from public, anon, authenticated;
revoke execute on function admin_resolve_flag(uuid) from public, anon;
grant execute on function admin_resolve_flag(uuid) to authenticated;
-- Kept for a year, as the privacy policy says.
select cron.schedule('mylance-safety-cleanup', '50 3 * * *', $$delete from public.safety_flags where created_at < now() - interval '1 year'$$);

-- ---------- 3. blocking a person ----------
create table user_blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id)
);
alter table user_blocks enable row level security;
revoke all on user_blocks from public, anon, authenticated;
grant select on user_blocks to authenticated;
-- Only your own list: nobody is told that they were blocked.
create policy user_blocks_read on user_blocks for select using (blocker_id = auth.uid());

create function _blocked_between(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from user_blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)) $$;
create function _have_open_order(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from orders where ((client_id = a and freelancer_id = b) or (client_id = b and freelancer_id = a))
    and status in ('payment_confirmed', 'in_progress', 'delivered', 'revision_requested', 'disputed'))
$$;
-- Paid at some point, and not handed back.
create function _paid_together(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select _have_open_order(a, b) or exists (select 1 from orders where ((client_id = a and freelancer_id = b) or (client_id = b and freelancer_id = a)) and status = 'completed')
$$;
create function set_user_blocked(p_user uuid, p_blocked boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not is_active() then raise exception 'not_allowed'; end if;
  if not p_blocked then delete from user_blocks where blocker_id = auth.uid() and blocked_id = p_user; return; end if;
  if p_user = auth.uid() or not exists (select 1 from profiles where id = p_user) then raise exception 'not_found'; end if;
  if _have_open_order(auth.uid(), p_user) then raise exception 'open_order_together'; end if;
  insert into user_blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
end $$;
revoke execute on function _blocked_between(uuid, uuid), _have_open_order(uuid, uuid), _paid_together(uuid, uuid) from public, anon, authenticated;
revoke execute on function set_user_blocked(uuid, boolean) from public, anon;
grant execute on function set_user_blocked(uuid, boolean) to authenticated;

-- ---------- 1b. messages ----------
-- The reason a message may not be sent, or null.
create function _message_problem(p_conversation uuid, p_sender uuid, p_body text) returns text
language plpgsql stable security definer set search_path = public as $$
declare c conversations; other uuid; k text[];
begin
  select * into c from conversations where id = p_conversation;
  other := case when c.user_a = p_sender then c.user_b else c.user_a end;
  if _blocked_between(p_sender, other) and not _have_open_order(p_sender, other) then return 'blocked_person'; end if;
  -- After six refused texts in a day the person cannot write until the next day.
  if (select count(*) from safety_flags f where f.user_id = p_sender and f.blocked and f.created_at > now() - interval '1 day') >= 6 then return 'messages_paused'; end if;
  k := scam_kinds(p_body);
  return case when 'payment_details' = any (k) then 'scam_payment_details' when 'card' = any (k) then 'scam_card'
              when 'phishing' = any (k) then 'scam_phishing' when 'fake_staff' = any (k) then 'scam_fake_staff'
              when 'contact' = any (k) and not _paid_together(p_sender, other) then 'scam_contact' end;
end $$;

create function guard_message() returns trigger language plpgsql security definer set search_path = public as $$
declare problem text;
begin
  if coalesce(auth.role(), '') = 'service_role' or is_admin() then return new; end if;
  problem := _message_problem(new.conversation_id, new.sender_id, new.body);
  if problem is not null then raise exception '%', problem; end if;
  return new;
end $$;
create trigger messages_guard before insert on messages for each row execute function guard_message();

-- Wording that is often a scam arrives (with a warning on the page) and is noted. So is the same text sent to many people.
create function note_message() returns trigger language plpgsql security definer set search_path = public as $$
declare k text; other uuid;
begin
  if coalesce(auth.role(), '') = 'service_role' or is_admin() then return null; end if;
  select case when user_a = new.sender_id then user_b else user_a end into other from conversations where id = new.conversation_id;
  foreach k in array scam_kinds(new.body) loop
    if k in ('pay_outside', 'code_request', 'advance_fee', 'move_chat') then perform _flag(new.sender_id, other, k, 'message', false, new.body); end if;
  end loop;
  if char_length(new.body) > 30 and (select count(distinct m.conversation_id) from messages m
       where m.sender_id = new.sender_id and m.created_at > now() - interval '1 day' and m.body = new.body) >= 5 then
    perform _flag(new.sender_id, null, 'mass_message', 'message', false, new.body);
  end if;
  return null;
end $$;
create trigger messages_note after insert on messages for each row execute function note_message();

-- The page sends messages through this function: a refused message is noted, which an error would undo.
-- Returns 'sent', or the reason it was refused.
create function send_message(p_conversation uuid, p_body text) returns text language plpgsql security definer set search_path = public as $$
declare c conversations; other uuid; problem text; t text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null or not is_active() then raise exception 'not_allowed'; end if;
  select * into c from conversations where id = p_conversation and auth.uid() in (user_a, user_b);
  if not found then raise exception 'not_found'; end if;
  other := case when c.user_a = auth.uid() then c.user_b else c.user_a end;
  if not is_admin() then
    problem := _message_problem(c.id, auth.uid(), t);
    if problem is not null then
      if problem like 'scam\_%' then
        perform _flag(auth.uid(), other, substr(problem, 6), 'message', true, case when problem = 'scam_card' then '(card number, not kept)' else t end);
        if (select count(*) from safety_flags f where f.user_id = auth.uid() and f.blocked and f.created_at > now() - interval '1 day') = 6 then
          perform _flag(auth.uid(), null, 'paused', 'message', false, 'Messages paused for a day after six refused texts.');
        end if;
      end if;
      return problem;
    end if;
  end if;
  insert into messages (conversation_id, sender_id, body) values (c.id, auth.uid(), t);
  return 'sent';
end $$;
revoke execute on function _message_problem(uuid, uuid, text), guard_message(), note_message() from public, anon, authenticated;
revoke execute on function send_message(uuid, text) from public, anon;
grant execute on function send_message(uuid, text) to authenticated;

-- ---------- 1c. texts that everyone can read ----------
-- Arguments: the columns to check. Only what changed is checked, so an older text never blocks another edit.
create function guard_public_text() returns trigger language plpgsql security definer set search_path = public as $$
declare col text; v text; k text[]; bad text;
begin
  if coalesce(auth.role(), '') = 'service_role' or is_admin() then return new; end if;
  foreach col in array tg_argv loop
    v := to_jsonb(new) ->> col;
    if v is null or v = '' or (tg_op = 'UPDATE' and v is not distinct from to_jsonb(old) ->> col) then continue; end if;
    k := scam_kinds(v);
    foreach bad in array array['payment_details', 'card', 'phishing', 'fake_staff', 'contact', 'pay_outside'] loop
      if bad = any (k) then raise exception 'scam_%', bad; end if;
    end loop;
    -- Titles are repeated in our emails: a web address there would look like ours.
    if col = 'title' and v ~* '(https?:|www\.|\y[a-z0-9-]+\.[a-z]{2,}/)' then raise exception 'link_in_title'; end if;
  end loop;
  return new;
end $$;
revoke execute on function guard_public_text() from public, anon, authenticated;
-- Profiles: on update only, because signing up must never fail on a text.
create trigger profiles_guard_text before update on profiles for each row execute function guard_public_text('headline', 'bio', 'skills', 'languages', 'timezone');
create trigger services_guard_text before insert or update on services for each row execute function guard_public_text('title', 'description', 'requirements', 'tags');
create trigger packages_guard_text before insert or update on service_packages for each row execute function guard_public_text('description', 'features');
create trigger portfolio_guard_text before insert or update on portfolio_items for each row execute function guard_public_text('title', 'url', 'description');
create trigger projects_guard_text before insert or update on projects for each row execute function guard_public_text('title', 'description', 'skills');
create trigger proposals_guard_text before insert on proposals for each row execute function guard_public_text('cover_letter');
create trigger reviews_guard_text before insert on reviews for each row execute function guard_public_text('text');

-- Texts on orders are never refused (a client's brief may well hold a phone number), only noted.
create function note_order_text() returns trigger language plpgsql security definer set search_path = public as $$
declare k text; o orders;
begin
  if auth.uid() is null or is_admin() then return null; end if;
  select * into o from orders where id = (case when tg_table_name = 'orders' then to_jsonb(new) ->> 'id' else to_jsonb(new) ->> 'order_id' end)::uuid;
  foreach k in array scam_kinds(case when tg_table_name = 'orders' then to_jsonb(new) ->> 'requirements' else to_jsonb(new) ->> 'text' end) loop
    if k in ('payment_details', 'phishing', 'fake_staff', 'pay_outside', 'code_request', 'advance_fee') then
      perform _flag(auth.uid(), case when auth.uid() = o.client_id then o.freelancer_id else o.client_id end, k, 'order', false,
                    case when tg_table_name = 'orders' then to_jsonb(new) ->> 'requirements' else to_jsonb(new) ->> 'text' end, '/dashboard/orders/' || o.id);
    end if;
  end loop;
  return null;
end $$;
revoke execute on function note_order_text() from public, anon, authenticated;
create trigger orders_note_text after insert on orders for each row when (new.service_id is not null) execute function note_order_text();
create trigger order_events_note_text after insert on order_events for each row execute function note_order_text();

-- ---------- 2. nobody can pose as Mylance ----------
-- A name with look-alike letters made plain: "Му1аnсе" (Cyrillic and a 1) reads as "mylance".
create function name_plain(p_name text) returns text language sql immutable set search_path = public as $$
  select translate(lower(scam_plain(p_name)), 'аеосрхуімкнтвѕјԁαειοκνρτυχηп0134578@$|!', 'aeocpxyimkhtbsjdaeiokvptyxnnoleastbasll')
$$;
create function claims_staff(p_name text) returns boolean language sql immutable set search_path = public as $$
  select name_plain(p_name) ~ '(^|[^a-z])m[^a-z]*y[^a-z]*[li1][^a-z]*a[^a-z]*n[^a-z]*c[^a-z]*e'
      or (name_plain(p_name) ~ 'mylance' and name_plain(p_name) !~ '(a|m)mylance|^amylance')
      -- Once with look-alike digits read as letters ("supp0rt"), once without the digits ("support_1").
      or regexp_replace(name_plain(p_name), '[^a-z]', '', 'g') ~ staff.words or regexp_replace(lower(scam_plain(p_name)), '[^a-z]', '', 'g') ~ staff.words
    from (values ('^(the)?(official|customer|client|site|platform|help|tech|technical|trust|safety|trustandsafety|fraud|legal|finance|account|accounts)*(admin|administrator|support|help|helpdesk|helpcenter|helpcentre|care|moderator|moderation|staff|official|security|billing|payments?|payouts?|refunds?|verification|safety|escrow|system|root)(team|department|dept|desk|service|services|agent|staff|center|centre|support|admin)*$')) staff(words)
$$;
create or replace function guard_profile_names() returns trigger language plpgsql security definer set search_path = public as $$
declare
  bad_user boolean := claims_staff(new.username);
  bad_name boolean := claims_staff(new.display_name)
    or new.display_name ~ '[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff[:cntrl:]]'
    -- Names are repeated in our emails: no web address, email or phone number.
    or new.display_name ~* '(https?:|www\.|/|@|\y[a-z0-9-]{2,}\.(com|net|org|io|in|co|fr|me|xyz|info|shop|site|online|link|click|top|live|app)\y)'
    or scam_kinds(new.display_name) <> '{}';
begin
  if exists (select 1 from admin_users where user_id = new.id) then return new; end if;
  if tg_op = 'INSERT' then
    -- Sign-up must not fail: give a neutral name that the person can change.
    if bad_user then new.username := 'member_' || left(replace(new.id::text, '-', ''), 12); end if;
    if bad_name then new.display_name := 'New member'; end if;
    return new;
  end if;
  if (bad_user and new.username is distinct from old.username) or (bad_name and new.display_name is distinct from old.display_name) then
    raise exception 'reserved_name';
  end if;
  return new;
end $$;
-- The line under a name in the chat comes from whoever starts it.
create function guard_conversation() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or is_admin() then return new; end if;
  if _blocked_between(new.user_a, new.user_b) then raise exception 'blocked_person'; end if;
  if claims_staff(new.context) or scam_kinds(new.context) <> '{}' or new.context ~* '(https?:|www\.|mylance)' then new.context := ''; end if;
  -- New accounts start at most 10 conversations a day (30 after three days).
  if exists (select 1 from profiles where id = new.user_a and created_at > now() - interval '3 days')
     and (select count(*) from conversations where user_a = new.user_a and created_at > now() - interval '1 day') >= 10 then raise exception 'rate_limited'; end if;
  return new;
end $$;
revoke execute on function name_plain(text), claims_staff(text), guard_conversation() from public, anon, authenticated;
create trigger conversations_guard before insert on conversations for each row execute function guard_conversation();

-- ---------- 3b. reporting a person, a project or a conversation ----------
alter table reports alter column service_id drop not null;
alter table reports
  add column user_id uuid references profiles(id) on delete cascade,
  add column project_id uuid references projects(id) on delete set null,
  add column evidence jsonb,           -- the last messages, as they were: admins cannot open private conversations
  add constraint reports_target check (service_id is not null or user_id is not null);

create function report_person(p_user uuid, p_reason text, p_conversation uuid default null, p_project uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare proof jsonb;
begin
  if auth.uid() is null or not is_active() then raise exception 'not_allowed'; end if;
  if p_user is null or p_user = auth.uid() or not exists (select 1 from profiles where id = p_user) then raise exception 'not_found'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'reason_too_short'; end if;
  if p_project is not null and not exists (select 1 from projects where id = p_project and owner_id = p_user) then raise exception 'not_found'; end if;
  if p_conversation is not null then
    if not exists (select 1 from conversations where id = p_conversation and auth.uid() in (user_a, user_b) and p_user in (user_a, user_b)) then raise exception 'not_found'; end if;
    select jsonb_agg(jsonb_build_object('mine', m.sender_id = auth.uid(), 'text', m.body, 'at', m.created_at) order by m.created_at) into proof
      from (select * from messages where conversation_id = p_conversation order by created_at desc limit 30) m;
  end if;
  insert into reports (reporter_id, user_id, project_id, reason, evidence) values (auth.uid(), p_user, p_project, left(btrim(p_reason), 1000), proof);
end $$;
revoke execute on function report_person(uuid, text, uuid, uuid) from public, anon;
grant execute on function report_person(uuid, text, uuid, uuid) to authenticated;

-- ---------- 5. what was agreed ----------
-- A service can be edited after it is bought. The order keeps its own copy, which nobody can change, for disputes.
alter table orders add column terms jsonb not null default '{}';
create function guard_order() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Nobody can buy from, or hire, a suspended person or someone who blocked them.
  if exists (select 1 from profiles where id in (new.client_id, new.freelancer_id) and suspended) or _blocked_between(new.client_id, new.freelancer_id) then
    raise exception 'service_unavailable';
  end if;
  if new.service_id is not null then
    select jsonb_build_object('title', s.title, 'description', s.description, 'package', p.description, 'features', p.features, 'delivery_days', p.delivery_days)
      into new.terms from services s join service_packages p on p.service_id = s.id and p.tier = new.tier where s.id = new.service_id;
  else
    select jsonb_build_object('title', j.title, 'description', r.cover_letter, 'delivery_days', r.delivery_days)
      into new.terms from proposals r join projects j on j.id = r.project_id where r.id = new.proposal_id;
  end if;
  new.terms := coalesce(new.terms, '{}');
  return new;
end $$;
create trigger orders_guard before insert on orders for each row execute function guard_order();

-- Signs of a stolen card (a big first order) and of bought reviews (many small orders between the same two people).
create function note_order() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.base_minor >= 50000 and exists (select 1 from profiles where id = new.client_id and created_at > now() - interval '7 days') then
    perform _flag(new.client_id, new.freelancer_id, 'large_first_order', 'order', false, new.title, '/dashboard/orders/' || new.id);
  end if;
  return null;
end $$;
create trigger orders_note after insert on orders for each row execute function note_order();
create function note_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.for_freelancer and new.rating = 5 and (select count(*) from reviews r
       where r.from_id = new.from_id and r.to_id = new.to_id and r.for_freelancer and r.created_at > now() - interval '30 days') >= 3 then
    perform _flag(new.to_id, new.from_id, 'repeat_reviews', 'review', false, 'Three or more 5-star reviews from the same client in 30 days.', '/dashboard/orders/' || new.order_id);
  end if;
  return null;
end $$;
create trigger reviews_note after insert on reviews for each row execute function note_review();
revoke execute on function guard_order(), note_order(), note_review() from public, anon, authenticated;

-- ---------- 6. suspended people ----------
-- Writing anything needs an account whose email address was confirmed.
create or replace function is_active() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and not suspended)
     and exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) and mfa_ok()
$$;
create function is_suspended(p_user uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = p_user and suspended) $$;
revoke execute on function is_suspended(uuid) from public;
grant execute on function is_suspended(uuid) to anon, authenticated;
drop policy services_read on services;
create policy services_read on services for select using (
  (status = 'published' and moderation = 'approved' and not is_suspended(seller_id)) or seller_id = auth.uid() or is_admin());
drop policy projects_read on projects;
create policy projects_read on projects for select using (
  (status = 'published' and visibility = 'public' and not is_suspended(owner_id)) or owner_id = auth.uid() or is_project_freelancer(id) or is_admin());
drop policy portfolio_read on portfolio_items;
create policy portfolio_read on portfolio_items for select using (not is_suspended(profile_id) or profile_id = auth.uid() or is_admin());

-- No money leaves for a suspended person.
create function guard_payout_paid() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paid' and old.status <> 'paid' and is_suspended(new.user_id) then raise exception 'payout_to_suspended'; end if;
  return new;
end $$;
create trigger payouts_guard_paid before update of status on payouts for each row execute function guard_payout_paid();

-- The mailbox of a suspended person is remembered (as a fingerprint), so deleting the account and signing up again does not help.
-- "a.b+x@gmail.com" and "ab@gmail.com" are the same mailbox.
create table banned_mailboxes (hash text primary key, created_at timestamptz not null default now());
alter table banned_mailboxes enable row level security;
revoke all on banned_mailboxes from public, anon, authenticated;
create function _mailbox(p_email text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(case when d in ('gmail.com', 'googlemail.com') then replace(split_part(l, '+', 1), '.', '') || '@gmail.com' else split_part(l, '+', 1) || '@' || d end, 'UTF8')), 'hex')
    from (select split_part(lower(btrim(p_email)), '@', 1) l, split_part(lower(btrim(p_email)), '@', 2) d) x
$$;
create function remember_suspended() returns trigger language plpgsql security definer set search_path = public as $$
declare h text;
begin
  select _mailbox(email) into h from auth.users where id = new.id and email is not null;
  if h is null then return null; end if;
  if new.suspended then insert into banned_mailboxes (hash) values (h) on conflict do nothing;
  else delete from banned_mailboxes where hash = h; end if;
  return null;
end $$;
create trigger profiles_remember_suspended after update of suspended on profiles for each row
  when (new.suspended is distinct from old.suspended) execute function remember_suspended();

-- Runs after the profile is made. It never stops a sign-up.
create function check_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from banned_mailboxes where hash = _mailbox(new.email)) then
    update profiles set suspended = true where id = new.id;
    perform _flag(new.id, null, 'banned_return', 'sign-up', false, 'Signed up again with the mailbox of a suspended account. Suspended automatically.');
  elsif split_part(lower(new.email), '@', 2) in ('mailinator.com', 'guerrillamail.com', 'guerrillamail.info', 'sharklasers.com', '10minutemail.com', 'temp-mail.org', 'tempmail.com', 'tempmail.net', 'yopmail.com', 'yopmail.fr', 'trashmail.com', 'getnada.com', 'dispostable.com', 'maildrop.cc', 'throwawaymail.com', 'fakeinbox.com', 'mohmal.com', 'emailondeck.com', 'mintemail.com', 'mytemp.email', 'moakt.com', 'tempail.com', 'mail-temp.com', 'jetable.org', 'grr.la') then
    perform _flag(new.id, null, 'throwaway_email', 'sign-up', false, 'Signed up with a throwaway email address.');
  end if;
  return null;
exception when others then
  raise warning 'check_new_user: %', sqlerrm;
  return null;
end $$;
create trigger on_auth_user_created_check after insert on auth.users for each row execute function check_new_user();
revoke execute on function _mailbox(text), remember_suspended(), check_new_user(), guard_payout_paid() from public, anon, authenticated;

-- ---------- 7. cards and files ----------
-- Thieves try stolen card numbers on small orders. Each account gets 8 tries an hour and 15 a day.
create table card_attempts (id bigint generated always as identity primary key, user_id uuid not null references profiles(id) on delete cascade, created_at timestamptz not null default now());
create index card_attempts_user_idx on card_attempts (user_id, created_at desc);
alter table card_attempts enable row level security;
revoke all on card_attempts from public, anon, authenticated;
create function try_card(p_user uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare hour int; day int;
begin
  perform pg_advisory_xact_lock(hashtextextended('card:' || p_user, 0));
  select count(*) filter (where created_at > now() - interval '1 hour'), count(*) into hour, day
    from card_attempts where user_id = p_user and created_at > now() - interval '1 day';
  if hour >= 8 or day >= 15 then
    perform _flag(p_user, null, 'card_testing', 'payment', false, 'Too many card tries: ' || day || ' in a day.');
    return false;
  end if;
  insert into card_attempts (user_id) values (p_user);
  return true;
end $$;
revoke execute on function try_card(uuid) from public, anon, authenticated;
grant execute on function try_card(uuid) to service_role;

-- Files that run a program when opened. Same list as RISKY_FILE in src/lib/domain/safety.ts.
create function guard_order_file() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.name || E'\n' || new.path) ~* '\.(exe|scr|bat|cmd|com|pif|msi|lnk|vbs|vbe|jse|wsf|hta|cpl|reg|ps1|iso|img)[. ]*(\n|$)' then raise exception 'risky_file'; end if;
  return new;
end $$;
revoke execute on function guard_order_file() from public, anon, authenticated;
create trigger order_files_guard before insert on order_files for each row execute function guard_order_file();

-- ---------- 8. payouts ----------
-- Someone who steals an account changes where the money goes, then asks for it. After a change, payouts wait three days,
-- so the owner (who gets an email about the change, see 0021) has time to react.
alter table payout_accounts add column changed_at timestamptz;
create function guard_payout_account() returns trigger language plpgsql security definer set search_path = public as $$
declare twin uuid;
begin
  if tg_op = 'UPDATE' then
    if (new.method, new.account, new.bank_code) is not distinct from (old.method, old.account, old.bank_code) then return new; end if;
    new.changed_at := now();
  end if;
  -- One bank account behind two people: often one person buying from, and rating, themselves.
  select user_id into twin from payout_accounts where user_id <> new.user_id and method = new.method and lower(account) = lower(new.account) limit 1;
  if twin is not null then
    perform _flag(new.user_id, twin, case when is_suspended(twin) then 'banned_return' else 'shared_payout' end, 'payout', false, 'Same payout details as another account.', '/admin/payouts');
  end if;
  return new;
end $$;
create trigger payout_accounts_guard before insert or update on payout_accounts for each row execute function guard_payout_account();
create function guard_payout_request() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from payout_accounts where user_id = new.user_id and changed_at > now() - interval '3 days') then raise exception 'payout_details_new'; end if;
  return new;
end $$;
create trigger payouts_guard_request before insert on payouts for each row execute function guard_payout_request();
revoke execute on function guard_payout_account(), guard_payout_request() from public, anon, authenticated;

-- The owner's alert (0021) also covers reports about a person or a project.
create or replace function alert_admin_new() returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if tg_table_name = 'disputes' then
    select title into t from orders where id = new.order_id;
    perform _alert_admin('New dispute on "' || t || '"', new.reason, '/admin/disputes');
  elsif tg_table_name = 'reports' then
    if new.service_id is not null then
      select title into t from services where id = new.service_id;
      perform _alert_admin('Someone reported the service "' || t || '"', new.reason, '/admin/reports');
    else
      select display_name into t from profiles where id = new.user_id;
      perform _alert_admin('Someone reported ' || t, new.reason, '/admin/safety');
    end if;
  elsif tg_table_name = 'contact_messages' then
    perform _alert_admin('New message from ' || new.name, new.message, '/admin/settings', new.email);
  elsif tg_table_name = 'payouts' then
    select display_name into t from profiles where id = new.user_id;
    perform _alert_admin(t || ' asks for a payout of ' || new.currency || ' ' || to_char(new.amount_minor / 100.0, 'FM999999990.00'), '', '/admin/payouts');
  end if;
  return null;
end $$;

-- ---------- 9. an order is not a payment ----------
-- Same functions as in 0001; only the message to the freelancer changes, so nobody starts working unpaid.
create or replace function place_service_order(p_service uuid, p_tier text, p_requirements text) returns uuid
language plpgsql security definer set search_path = public as $$
declare s services; pk service_packages; ft record; oid uuid;
begin
  if auth.uid() is null or not is_active() then raise exception 'not_allowed'; end if;
  select * into s from services where id = p_service;
  if not found or s.status <> 'published' or s.moderation <> 'approved' then raise exception 'service_unavailable'; end if;
  if s.seller_id = auth.uid() then raise exception 'own_service'; end if;
  select * into pk from service_packages where service_id = s.id and tier = p_tier;
  if not found then raise exception 'package_not_found'; end if;
  if char_length(btrim(coalesce(p_requirements, ''))) < 10 then raise exception 'requirements_too_short'; end if;
  select * into ft from _frozen_fees(pk.price_minor);
  insert into orders (client_id, freelancer_id, service_id, tier, title, requirements, currency, base_minor,
                      client_fee_bps, freelancer_fee_bps, client_fee_minor, freelancer_fee_minor, deadline, revisions_allowed)
  values (auth.uid(), s.seller_id, s.id, pk.tier, s.title || ' (' || pk.tier || ')', btrim(p_requirements), pk.currency, pk.price_minor,
          ft.client_bps, ft.freelancer_bps, ft.client_fee, ft.freelancer_fee, current_date + pk.delivery_days, pk.revisions)
  returning id into oid;
  insert into order_events (order_id, text) values (oid, 'order placed');
  insert into notifications (user_id, text, href) values (s.seller_id, 'New order: ' || s.title || '. Wait for the payment before you start.', '/dashboard/orders/' || oid);
  update profiles set is_client = true where id = auth.uid();
  return oid;
end $$;
create or replace function accept_proposal(p_proposal uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare pr proposals; pj projects; oid uuid; ft record;
begin
  select * into pr from proposals where id = p_proposal for update;
  if not found then raise exception 'not_found'; end if;
  select * into pj from projects where id = pr.project_id for update;
  if pj.owner_id is distinct from auth.uid() or not is_active() then raise exception 'forbidden'; end if;
  if pj.status <> 'published' or pr.status not in ('submitted','viewed','shortlisted') then raise exception 'not_acceptable'; end if;
  select * into ft from _frozen_fees(pr.price_minor);
  update proposals set status = 'accepted' where id = pr.id;
  update proposals set status = 'rejected' where project_id = pj.id and id <> pr.id and status in ('submitted','viewed','shortlisted');
  update projects set status = 'in_progress' where id = pj.id;
  insert into orders (client_id, freelancer_id, proposal_id, title, requirements, currency, base_minor,
                      client_fee_bps, freelancer_fee_bps, client_fee_minor, freelancer_fee_minor, deadline)
  values (pj.owner_id, pr.freelancer_id, pr.id, pj.title, pj.description, pr.currency, pr.price_minor,
          ft.client_bps, ft.freelancer_bps, ft.client_fee, ft.freelancer_fee, current_date + pr.delivery_days)
  returning id into oid;
  insert into order_events (order_id, text) values (oid, 'order created from accepted proposal');
  insert into notifications (user_id, text, href) values (pr.freelancer_id, 'Your proposal for "' || pj.title || '" was accepted. Wait for the payment before you start.', '/dashboard/orders/' || oid);
  insert into audit_logs (actor_id, action, entity, entity_id) values (auth.uid(), 'proposal.accept', 'proposal', pr.id::text);
  return oid;
end $$;
