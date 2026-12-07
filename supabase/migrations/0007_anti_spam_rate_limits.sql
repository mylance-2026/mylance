-- Anti-spam: per-account (and, for the public contact form, per-email and global) insert limits,
-- enforced in the database so they also hold for anyone calling the API directly.
-- Admins and server-side code (service role) are not limited.

create or replace function public._rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  col text := tg_argv[0];          -- column identifying the author, or '*' for a table-wide limit
  lim int := tg_argv[1]::int;      -- maximum rows in the window
  win interval := tg_argv[2]::interval;
  n int;
begin
  if coalesce(auth.role(), '') = 'service_role' or is_admin() then
    return new;
  end if;
  if col = '*' then
    execute format('select count(*) from %I.%I where created_at > now() - $1', tg_table_schema, tg_table_name)
      using win into n;
  else
    execute format('select count(*) from %I.%I t where t.%I = ($1).%I and t.created_at > now() - $2',
                   tg_table_schema, tg_table_name, col, col)
      using new, win into n;
  end if;
  if n >= lim then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public._rate_limit() from public, anon, authenticated;

-- Indexes so the counts stay cheap.
create index if not exists messages_sender_created_idx on public.messages (sender_id, created_at desc);
create index if not exists services_seller_created_idx on public.services (seller_id, created_at desc);
create index if not exists projects_owner_created_idx on public.projects (owner_id, created_at desc);
create index if not exists proposals_freelancer_created_idx on public.proposals (freelancer_id, created_at desc);
create index if not exists reports_reporter_created_idx on public.reports (reporter_id, created_at desc);
create index if not exists contact_messages_email_created_idx on public.contact_messages (email, created_at desc);
create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);

-- Messages: 20 a minute, 300 a day.
drop trigger if exists rl_messages_minute on public.messages;
create trigger rl_messages_minute before insert on public.messages
  for each row execute function public._rate_limit('sender_id', '20', '1 minute');
drop trigger if exists rl_messages_day on public.messages;
create trigger rl_messages_day before insert on public.messages
  for each row execute function public._rate_limit('sender_id', '300', '1 day');

-- New services: 10 a day.
drop trigger if exists rl_services_day on public.services;
create trigger rl_services_day before insert on public.services
  for each row execute function public._rate_limit('seller_id', '10', '1 day');

-- New projects: 10 a day.
drop trigger if exists rl_projects_day on public.projects;
create trigger rl_projects_day before insert on public.projects
  for each row execute function public._rate_limit('owner_id', '10', '1 day');

-- Proposals: 5 a minute, 40 a day.
drop trigger if exists rl_proposals_minute on public.proposals;
create trigger rl_proposals_minute before insert on public.proposals
  for each row execute function public._rate_limit('freelancer_id', '5', '1 minute');
drop trigger if exists rl_proposals_day on public.proposals;
create trigger rl_proposals_day before insert on public.proposals
  for each row execute function public._rate_limit('freelancer_id', '40', '1 day');

-- Reports: 10 a day.
drop trigger if exists rl_reports_day on public.reports;
create trigger rl_reports_day before insert on public.reports
  for each row execute function public._rate_limit('reporter_id', '10', '1 day');

-- Public contact form: 3 an hour per email, 60 an hour for the whole site.
drop trigger if exists rl_contact_email on public.contact_messages;
create trigger rl_contact_email before insert on public.contact_messages
  for each row execute function public._rate_limit('email', '3', '1 hour');
drop trigger if exists rl_contact_global on public.contact_messages;
create trigger rl_contact_global before insert on public.contact_messages
  for each row execute function public._rate_limit('*', '60', '1 hour');
