-- UpwardRole Role Privileges Migration (0002_grant_roles.sql)
-- Required when Supabase tables are created in environments without default
-- schema/table grants for authenticated and service_role.
-- RLS policies from 0001_initial_schema.sql continue to enforce strict per-user isolation.

grant usage on schema public to authenticated, service_role;

-- Service role: full access for server-only tasks (usage logging, subscriptions, erasure)
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- Authenticated role: CRUD on user-owned tables (RLS restricts every row to auth.uid())
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Least-privilege override: prevent authenticated clients from mutating subscriptions or usage logs
revoke insert, update, delete on public.subscriptions from authenticated;
revoke insert, update, delete on public.ai_usage_logs from authenticated;

-- Ensure future tables inherit appropriate defaults
alter default privileges in schema public
  grant all privileges on tables to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
