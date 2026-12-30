-- Mylance: ratings that everyone can see.
-- Orders are private, so a visitor could read a review but not tell whether it was about someone's work as a
-- freelancer, or about which service. The review now carries both facts itself. They are filled in from
-- the order here; people cannot send them (no insert privilege on these columns).

alter table reviews add column for_freelancer boolean not null default false;
alter table reviews add column service_id uuid references services(id) on delete set null;
update reviews r set for_freelancer = (r.to_id = o.freelancer_id), service_id = o.service_id from orders o where o.id = r.order_id;
create index reviews_to_idx on reviews (to_id) where for_freelancer;

create function review_facts() returns trigger language plpgsql security definer set search_path = public as $$
begin
  select o.freelancer_id = new.to_id, o.service_id into new.for_freelancer, new.service_id from orders o where o.id = new.order_id;
  new.for_freelancer := coalesce(new.for_freelancer, false);
  return new;
end $$;
create trigger reviews_facts before insert on reviews for each row execute function review_facts();

-- The person who was rated is told.
create function notify_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, text, href)
  values (new.to_id, 'You received a ' || new.rating || '-star review.', '/dashboard/reviews');
  return new;
end $$;
create trigger reviews_notify after insert on reviews for each row execute function notify_review();

-- When an order is completed, by hand or automatically, the client is asked once to rate the freelancer.
create function ask_for_rating() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    insert into notifications (user_id, text, href)
    values (new.client_id, 'How was "' || new.title || '"? Rate your freelancer to help the next client.', '/dashboard/orders/' || new.id);
  end if;
  return new;
end $$;
create trigger orders_ask_rating after update of status on orders for each row execute function ask_for_rating();

revoke execute on function review_facts(), notify_review(), ask_for_rating() from public, anon, authenticated;
