-- Mylance: visitor statistics without cookies or personal data.
-- Only daily totals are stored: no IP address, no visitor id, no browser string, so nobody can be recognised.

create table site_stats (
  day date not null,
  page text not null check (char_length(page) between 1 and 80),
  source text not null check (char_length(source) between 1 and 60),
  device text not null check (device in ('phone', 'computer')),
  -- person: moved, tapped or typed. unsure: opened a page and did nothing. bot: says so itself, or is automated.
  kind text not null check (kind in ('person', 'unsure', 'bot')),
  views int not null default 0,
  visits int not null default 0,
  primary key (day, page, source, device, kind)
);
-- No policies: read only through visitor_report(), written only through count_view().
alter table site_stats enable row level security;
revoke all on site_stats from anon, authenticated;

-- Called by the site's server only. At most 300 different sources a day, so junk cannot fill the table.
create function count_view(p_page text, p_source text, p_device text, p_kind text, p_visit boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'Europe/Paris')::date;
  s text := left(coalesce(nullif(p_source, ''), 'Direct'), 60);
begin
  if not exists (select 1 from site_stats where day = d and source = s)
     and (select count(distinct source) from site_stats where day = d) >= 300 then
    s := 'Other';
  end if;
  insert into site_stats as t (day, page, source, device, kind, views, visits)
  values (d, left(p_page, 80), s, p_device, p_kind, 1, case when p_visit then 1 else 0 end)
  on conflict (day, page, source, device, kind)
  do update set views = t.views + 1, visits = t.visits + excluded.visits;
end $$;
revoke execute on function count_view(text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function count_view(text, text, text, text, boolean) to service_role;

-- Everything the admin page shows for the last p_days days, today included.
create function visitor_report(p_days int) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Europe/Paris')::date;
  n int := least(greatest(coalesce(p_days, 30), 1), 365);
begin
  if not is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (
    with r as (select * from site_stats where day > today - n and day <= today)
    select jsonb_build_object(
      'days', (select jsonb_agg(jsonb_build_object('day', x.day, 'visits', x.visits, 'views', x.views, 'unsure', x.unsure, 'bots', x.bots) order by x.day)
        from (select g::date as day,
                coalesce(sum(r.visits) filter (where kind = 'person'), 0) visits,
                coalesce(sum(r.views) filter (where kind = 'person'), 0) views,
                coalesce(sum(r.visits) filter (where kind = 'unsure'), 0) unsure,
                coalesce(sum(r.views) filter (where kind = 'bot'), 0) bots
              from generate_series(today - n + 1, today, interval '1 day') g left join r on r.day = g::date group by g) x),
      'pages', (select coalesce(jsonb_agg(jsonb_build_object('name', page, 'count', c) order by c desc, page), '[]')
        from (select page, sum(views) c from r where kind = 'person' group by page order by c desc, page limit 10) x),
      'sources', (select coalesce(jsonb_agg(jsonb_build_object('name', source, 'count', c) order by c desc, source), '[]')
        from (select source, sum(visits) c from r where kind = 'person' group by source having sum(visits) > 0 order by c desc, source limit 10) x),
      'devices', (select coalesce(jsonb_agg(jsonb_build_object('name', device, 'count', c) order by c desc, device), '[]')
        from (select device, sum(visits) c from r where kind = 'person' group by device having sum(visits) > 0) x),
      'bots', (select coalesce(jsonb_agg(jsonb_build_object('name', source, 'count', c) order by c desc, source), '[]')
        from (select source, sum(views) c from r where kind = 'bot' group by source order by c desc, source limit 10) x)
    )
  );
end $$;
revoke execute on function visitor_report(int) from public, anon;
grant execute on function visitor_report(int) to authenticated;

-- Totals are kept for 25 months, the limit the French data protection authority (CNIL) recommends.
select cron.schedule('mylance-stats-cleanup', '40 3 * * *',
  $$delete from public.site_stats where day < current_date - interval '25 months'$$);
