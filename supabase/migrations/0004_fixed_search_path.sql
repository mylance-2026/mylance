-- Fixed search path on the two trigger helpers (Supabase security advisor).
alter function set_updated_at() set search_path = public;
alter function ledger_immutable() set search_path = public;
