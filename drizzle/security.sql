-- Apply after 0000_init.sql.
-- The browser never holds a Supabase key; the app connects server-side as the
-- postgres role (which bypasses RLS). Everything else is denied by default.

alter table prayer_requests     enable row level security;
alter table members             enable row level security;
alter table rotation_slots      enable row level security;
alter table prayed_taps         enable row level security;
alter table push_subscriptions  enable row level security;
alter table rate_limit_hits     enable row level security;
alter table settings            enable row level security;
alter table audit_log           enable row level security;

-- No policies are created, so anon/authenticated get nothing even via the REST API.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- Data invariants the PRD relies on
alter table prayer_requests
  add constraint prayer_requests_anon_no_name check (not is_anonymous or submitter_name is null);
alter table prayer_requests
  add constraint prayer_requests_body_len check (char_length(body_text) <= 500);
alter table settings
  add constraint settings_single_row check (id = 1);
