-- The client fee is announced in full, with a discount for paying by European card or bank transfer.
-- A minimum client fee can also be set, for small orders where a percentage does not cover the card costs.
-- Safe to apply before the new code: the discount and the minimum stay 0 (off) until an admin sets them.
alter table orders
  add column client_discount_bps int not null default 0 check (client_discount_bps between 0 and 10000),
  add column client_discount_minor bigint not null default 0 check (client_discount_minor >= 0),
  -- Set by the server once the client has paid with a card or transfer that earns the discount.
  add column discount_applied boolean not null default false,
  add constraint orders_discount_within_fee check (client_discount_minor <= client_fee_minor);

-- Frozen with the other fees when the order is created, whichever function creates it.
create function _freeze_client_fee() returns trigger
language plpgsql security definer set search_path = public as $$
declare d int; m bigint;
begin
  select coalesce((value->>'client_discount_bps')::int, 0), coalesce((value->>'client_min_fee_minor')::bigint, 0) into d, m from platform_settings where key = 'fees';
  d := least(coalesce(d, 0), new.client_fee_bps); m := coalesce(m, 0);
  new.client_fee_minor := greatest(new.client_fee_minor, m);
  new.client_discount_bps := d;
  new.client_discount_minor := new.client_fee_minor - greatest((new.base_minor * (new.client_fee_bps - d) + 5000) / 10000, m);
  new.discount_applied := false;
  return new;
end $$;
revoke all on function _freeze_client_fee() from public, anon, authenticated;
create trigger orders_freeze_client_fee before insert on orders for each row execute function _freeze_client_fee();

-- Same call as before with three values (the discount and the minimum are then left as they are), or with them added.
drop function admin_update_settings(int, int, boolean);
create function admin_update_settings(p_client_bps int, p_freelancer_bps int, p_require_moderation boolean, p_client_discount_bps int default null, p_client_min_fee_minor int default null) returns void
language plpgsql security definer set search_path = public as $$
declare d int; m int;
begin
  perform _require_admin();
  if p_client_bps not between 0 and 10000 or p_freelancer_bps not between 0 and 10000 then raise exception 'bad_fee'; end if;
  select coalesce(p_client_discount_bps, (value->>'client_discount_bps')::int, 0), coalesce(p_client_min_fee_minor, (value->>'client_min_fee_minor')::int, 0)
    into d, m from platform_settings where key = 'fees';
  if d not between 0 and p_client_bps or m not between 0 and 100000 then raise exception 'bad_fee'; end if;
  update platform_settings set value = jsonb_build_object('client_fee_bps', p_client_bps, 'freelancer_fee_bps', p_freelancer_bps, 'client_discount_bps', d, 'client_min_fee_minor', m), updated_at = now() where key = 'fees';
  update platform_settings set value = jsonb_build_object('require', p_require_moderation), updated_at = now() where key = 'moderation';
  perform _audit('settings.update', 'settings', 'fees',
                 jsonb_build_object('client_fee_bps', p_client_bps, 'freelancer_fee_bps', p_freelancer_bps, 'client_discount_bps', d, 'client_min_fee_minor', m, 'require_moderation', p_require_moderation));
end $$;
revoke all on function admin_update_settings(int, int, boolean, int, int) from public, anon;
grant execute on function admin_update_settings(int, int, boolean, int, int) to authenticated;
