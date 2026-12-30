-- Mylance: freelancers are told when a client publishes a project in their kind of work.
-- (0012 belongs to the early sign-up branch.)

-- null = never chosen: the categories of the person's published services are used instead.
-- An empty list = chosen on purpose: no alerts.
alter table profiles add column work_categories text[]
  constraint profiles_work_categories check (work_categories <@ array['development','design','writing','marketing','video','audio','business','data','translation','mobile']
    and cardinality(work_categories) <= 10 and array_position(work_categories, null) is null);
grant update (work_categories) on profiles to authenticated;

-- When the alerts for a project went out. Nobody can write it, so each project is announced once,
-- however often it is edited, hidden or shown again.
alter table projects add column announced_at timestamptz;
update projects set announced_at = created_at where status <> 'draft' and visibility = 'public';

create function mark_project_announced() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.announced_at is null and new.status = 'published' and new.visibility = 'public' and new.category_slug is not null then
    new.announced_at := now();
  end if;
  return new;
end $$;
create trigger projects_mark_announced before insert or update on projects for each row execute function mark_project_announced();

-- On the site only: email_skipped keeps these out of the email queue, so one project never turns into
-- hundreds of emails that hold up the ones about orders and messages.
create function notify_matching_freelancers() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.announced_at is null or (tg_op = 'UPDATE' and old.announced_at is not null) then return null; end if;
  insert into notifications (user_id, text, href, email_skipped)
  select p.id, 'New project in ' || c.name || ': "' || new.title || '"', '/projects/' || new.id, true
    from profiles p join categories c on c.slug = new.category_slug
   where p.is_freelancer and p.available and not p.suspended and p.id <> new.owner_id
     and case when p.work_categories is not null then new.category_slug = any (p.work_categories)
         else exists (select 1 from services s where s.seller_id = p.id and s.category_slug = new.category_slug
                       and s.status = 'published' and s.moderation = 'approved') end;
  return null;
end $$;
create trigger projects_notify_freelancers after insert or update on projects for each row execute function notify_matching_freelancers();

revoke execute on function mark_project_announced(), notify_matching_freelancers() from public, anon, authenticated;
