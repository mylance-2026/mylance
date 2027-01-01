-- Mylance: recovery codes for two-step login.
-- Supabase has no recovery codes that a hosted project can switch on, so the site keeps its own.
-- Only scrambled copies (SHA-256) are stored, and only the server can read or use them.

create table recovery_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  hashes text[] not null check (cardinality(hashes) between 1 and 20),
  created_at timestamptz not null default now(),
  saved_at timestamptz,             -- when the person downloaded them
  fails int not null default 0,
  locked_until timestamptz
);
alter table recovery_codes enable row level security;
revoke all on recovery_codes from public, anon, authenticated;
grant select, insert, update, delete on recovery_codes to service_role;

-- Answers 'ok', 'wrong', 'locked' or 'none'. Five wrong tries lock the codes for 15 minutes.
-- The row is locked while checking, so parallel guesses are counted one by one.
create function check_recovery_code(p_user uuid, p_hash text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.recovery_codes;
begin
  select * into r from public.recovery_codes where user_id = p_user for update;
  if not found then return 'none'; end if;
  if r.locked_until > now() then return 'locked'; end if;
  if p_hash = any (r.hashes) then
    update public.recovery_codes set fails = 0, locked_until = null where user_id = p_user;
    return 'ok';
  end if;
  update public.recovery_codes
     set fails = case when r.fails >= 4 then 0 else r.fails + 1 end,
         locked_until = case when r.fails >= 4 then now() + interval '15 minutes' end
   where user_id = p_user;
  return case when r.fails >= 4 then 'locked' else 'wrong' end;
end $$;
revoke execute on function check_recovery_code(uuid, text) from public, anon, authenticated;
grant execute on function check_recovery_code(uuid, text) to service_role;
