-- Small orders always pay the standard client fee: the discount for European cards and bank transfers starts
-- at a price. Replaces the separate minimum from 0019. Safe to apply before the new code: 0 or missing = no limit.
create or replace function _freeze_client_fee() returns trigger
language plpgsql security definer set search_path = public as $$
declare f jsonb; d int; m bigint; low bigint;
begin
  select value into f from platform_settings where key = 'fees';
  d := least(coalesce((f->>'client_discount_bps')::int, 0), new.client_fee_bps);
  if new.base_minor < coalesce((f->>'client_discount_from_minor')::bigint, 0) then d := 0; end if;
  m := coalesce((f->>'client_min_fee_minor')::bigint, 0);
  if new.base_minor < coalesce((f->>'client_small_below_minor')::bigint, 0) then m := m + coalesce((f->>'client_small_extra_minor')::bigint, 0); end if;
  low := greatest((new.base_minor * (new.client_fee_bps - d) + 5000) / 10000, m);
  new.client_fee_minor := greatest(new.client_fee_minor, low);
  new.client_discount_bps := d;
  new.client_discount_minor := new.client_fee_minor - low;
  new.discount_applied := false;
  return new;
end $$;

-- Values that are not given stay as they are.
drop function admin_update_settings(int, int, boolean, int, int, int, int, int);
create function admin_update_settings(p_client_bps int, p_freelancer_bps int, p_require_moderation boolean, p_client_discount_bps int default null,
  p_client_min_fee_minor int default null, p_client_small_below_minor int default null, p_client_small_extra_minor int default null,
  p_client_discount_from_minor int default null) returns void
language plpgsql security definer set search_path = public as $$
declare f jsonb;
begin
  perform _require_admin();
  if p_client_bps not between 0 and 10000 or p_freelancer_bps not between 0 and 10000 then raise exception 'bad_fee'; end if;
  select (value - 'client_full_min_fee_minor') || jsonb_build_object(
    'client_fee_bps', p_client_bps, 'freelancer_fee_bps', p_freelancer_bps,
    'client_discount_bps', coalesce(p_client_discount_bps, (value->>'client_discount_bps')::int, 0),
    'client_min_fee_minor', coalesce(p_client_min_fee_minor, (value->>'client_min_fee_minor')::int, 0),
    'client_small_below_minor', coalesce(p_client_small_below_minor, (value->>'client_small_below_minor')::int, 0),
    'client_small_extra_minor', coalesce(p_client_small_extra_minor, (value->>'client_small_extra_minor')::int, 0),
    'client_discount_from_minor', coalesce(p_client_discount_from_minor, (value->>'client_discount_from_minor')::int, 0))
    into f from platform_settings where key = 'fees';
  if (f->>'client_discount_bps')::int not between 0 and p_client_bps or (f->>'client_min_fee_minor')::int not between 0 and 100000
    or (f->>'client_small_below_minor')::int not between 0 and 100000 or (f->>'client_small_extra_minor')::int not between 0 and 100000
    or (f->>'client_discount_from_minor')::int not between 0 and 100000 then raise exception 'bad_fee'; end if;
  update platform_settings set value = f, updated_at = now() where key = 'fees';
  update platform_settings set value = jsonb_build_object('require', p_require_moderation), updated_at = now() where key = 'moderation';
  perform _audit('settings.update', 'settings', 'fees', f || jsonb_build_object('require_moderation', p_require_moderation));
end $$;
revoke all on function admin_update_settings(int, int, boolean, int, int, int, int, int) from public, anon;
grant execute on function admin_update_settings(int, int, boolean, int, int, int, int, int) to authenticated;
