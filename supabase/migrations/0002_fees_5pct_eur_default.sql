-- Commission 5% client + 5% freelancer, and EUR as the default currency for balances and payouts.
-- (0001 already contains these values for new installs; this brings an existing install in line.)
update platform_settings set value = '{"client_fee_bps":500,"freelancer_fee_bps":500}', updated_at = now() where key = 'fees';

create or replace function my_available_balance(p_currency text default 'EUR') returns bigint
language sql stable security definer set search_path = public as $$ select _available_balance(auth.uid(), p_currency) $$;

create or replace function request_payout(p_amount bigint, p_currency text default 'EUR') returns uuid
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if auth.uid() is null or not is_active() then raise exception 'not_allowed'; end if;
  perform 1 from profiles where id = auth.uid() for update;   -- serialise concurrent requests
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;
  if p_amount > _available_balance(auth.uid(), p_currency) then raise exception 'insufficient_balance'; end if;
  insert into payouts (user_id, amount_minor, currency) values (auth.uid(), p_amount, p_currency) returning id into pid;
  return pid;
end $$;
