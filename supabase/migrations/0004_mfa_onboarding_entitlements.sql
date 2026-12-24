-- UpwardRole Migration 0004: MFA & Security, Guided Onboarding, Configurable Entitlements & Usage Counters
-- Safe to run multiple times (idempotent IF NOT EXISTS / ON CONFLICT).

-- =============================================================================
-- 1. OPTIONAL MULTI-FACTOR AUTHENTICATION (MFA) & SECURITY AUDIT
-- =============================================================================

create table if not exists public.user_security_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mfa_enabled boolean not null default false,
  preferred_mfa_method text check (preferred_mfa_method in ('totp', 'sms', 'email')),
  totp_enabled boolean not null default false,
  sms_enabled boolean not null default false,
  email_otp_enabled boolean not null default false,
  phone_e164 text,
  phone_verified_at timestamptz,
  mfa_invite_dismissed_at timestamptz,
  mfa_invite_completed_at timestamptz,
  security_notifications_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mfa_otp_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('sms', 'email')),
  purpose text not null check (purpose in ('login', 'setup', 'disable', 'regenerate_codes', 'change_method')),
  destination_masked text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_mfa_otp_challenges_user_created
  on public.mfa_otp_challenges (user_id, created_at desc);

create table if not exists public.mfa_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_mfa_recovery_codes_user
  on public.mfa_recovery_codes (user_id);

create table if not exists public.security_audit_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  channel text,
  ip_hint text,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_security_audit_events_user_created
  on public.security_audit_events (user_id, created_at desc);

-- updated_at trigger on user_security_settings
drop trigger if exists set_updated_at_user_security_settings on public.user_security_settings;
create trigger set_updated_at_user_security_settings
  before update on public.user_security_settings
  for each row execute function public.handle_updated_at();

-- Enable RLS
alter table public.user_security_settings enable row level security;
alter table public.mfa_otp_challenges enable row level security;
alter table public.mfa_recovery_codes enable row level security;
alter table public.security_audit_events enable row level security;

-- Policies (least privilege: users read only their own settings & audit log; server writes sensitive tables)
drop policy if exists "Users can view own security settings" on public.user_security_settings;
create policy "Users can view own security settings"
  on public.user_security_settings for select
  using (auth.uid() = user_id);

drop policy if exists "Users can view own security audit events" on public.security_audit_events;
create policy "Users can view own security audit events"
  on public.security_audit_events for select
  using (auth.uid() = user_id);

-- No client SELECT/INSERT/UPDATE/DELETE policies on mfa_otp_challenges or mfa_recovery_codes (service_role only).

-- =============================================================================
-- 2. OPTIONAL WELCOME & GUIDED ONBOARDING PREFERENCES ON PROFILES
-- =============================================================================

alter table public.profiles
  add column if not exists welcome_seen_at timestamptz,
  add column if not exists tour_completed_at timestamptz,
  add column if not exists tour_dismissed_at timestamptz,
  add column if not exists tour_current_step integer not null default 0,
  add column if not exists tour_paused boolean not null default false;

-- =============================================================================
-- 3. CONFIGURABLE SUBSCRIPTION PLANS, ENTITLEMENTS & USAGE COUNTERS
-- =============================================================================

create table if not exists public.subscription_plans (
  id text primary key,
  name text not null,
  tagline text not null,
  monthly_gbp_pence integer not null default 0,
  annual_gbp_pence integer not null default 0,
  highlight boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.plan_entitlements (
  id uuid primary key default gen_random_uuid(),
  plan_id text not null references public.subscription_plans(id) on delete cascade,
  feature_key text not null,
  label text not null,
  description text,
  enabled boolean not null default true,
  limit_value integer, -- NULL means unlimited when enabled = true
  reset_period text not null default 'none' check (reset_period in ('none', 'daily', 'monthly')),
  unique (plan_id, feature_key)
);

create index if not exists idx_plan_entitlements_plan
  on public.plan_entitlements (plan_id);

create table if not exists public.usage_counters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature_key text not null,
  period_key text not null,
  count integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, feature_key, period_key)
);

create index if not exists idx_usage_counters_user_feature
  on public.usage_counters (user_id, feature_key, period_key);

create table if not exists public.subscription_change_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  from_plan text,
  to_plan text,
  provider text,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_subscription_change_logs_user_created
  on public.subscription_change_logs (user_id, created_at desc);

alter table public.subscription_plans enable row level security;
alter table public.plan_entitlements enable row level security;
alter table public.usage_counters enable row level security;
alter table public.subscription_change_logs enable row level security;

drop policy if exists "Anyone can read active subscription plans" on public.subscription_plans;
create policy "Anyone can read active subscription plans"
  on public.subscription_plans for select
  using (is_active = true);

drop policy if exists "Anyone can read plan entitlements" on public.plan_entitlements;
create policy "Anyone can read plan entitlements"
  on public.plan_entitlements for select
  using (true);

drop policy if exists "Users can view own usage counters" on public.usage_counters;
create policy "Users can view own usage counters"
  on public.usage_counters for select
  using (auth.uid() = user_id);

drop policy if exists "Users can view own subscription history" on public.subscription_change_logs;
create policy "Users can view own subscription history"
  on public.subscription_change_logs for select
  using (auth.uid() = user_id);

-- Seed configurable plans matching existing catalog prices
insert into public.subscription_plans (id, name, tagline, monthly_gbp_pence, annual_gbp_pence, highlight, sort_order)
values
  ('free', 'Free', 'For building your first tailored application.', 0, 0, false, 1),
  ('pro', 'Pro', 'For active job seekers applying across multiple roles.', 999, 9588, true, 2),
  ('premium', 'Premium', 'For intensive or international career moves.', 1999, 19188, false, 3)
on conflict (id) do update set
  name = excluded.name,
  tagline = excluded.tagline,
  monthly_gbp_pence = excluded.monthly_gbp_pence,
  annual_gbp_pence = excluded.annual_gbp_pence,
  highlight = excluded.highlight,
  sort_order = excluded.sort_order,
  updated_at = now();

-- Seed configurable feature entitlements & usage allowances
insert into public.plan_entitlements (plan_id, feature_key, label, enabled, limit_value, reset_period)
values
  -- FREE
  ('free', 'active_applications', 'Active job applications', true, 1, 'none'),
  ('free', 'resume_versions_per_app', 'CV versions per application', true, 1, 'none'),
  ('free', 'resume_generations', 'AI CV generations per month', true, 2, 'monthly'),
  ('free', 'ai_assistant_messages', 'AI Coach messages per day', true, 15, 'daily'),
  ('free', 'ai_section_actions', 'AI CV section rewrites per day', true, 10, 'daily'),
  ('free', 'ats_semantic_checks', 'Semantic ATS deep checks per day', true, 5, 'daily'),
  ('free', 'trustcheck_runs', 'TrustCheck audits per day', true, 3, 'daily'),
  ('free', 'interview_sessions', 'Mock interview sessions per month', true, 1, 'monthly'),
  ('free', 'interview_questions_max', 'Max questions per interview', true, 5, 'none'),
  ('free', 'saved_jobs', 'Saved marketplace jobs', true, 5, 'none'),
  ('free', 'job_alerts', 'Job alert profiles', true, 1, 'none'),
  ('free', 'docx_export', 'Semantic DOCX export', false, 0, 'none'),
  ('free', 'premium_templates', 'All 5 ATS-conscious templates', false, 0, 'none'),
  ('free', 'instant_job_alerts', 'Instant email job alerts', false, 0, 'none'),
  -- PRO
  ('pro', 'active_applications', 'Active job applications', true, 100, 'none'),
  ('pro', 'resume_versions_per_app', 'CV versions per application', true, null, 'none'),
  ('pro', 'resume_generations', 'AI CV generations per month', true, 25, 'monthly'),
  ('pro', 'ai_assistant_messages', 'AI Coach messages per day', true, 150, 'daily'),
  ('pro', 'ai_section_actions', 'AI CV section rewrites per day', true, 100, 'daily'),
  ('pro', 'ats_semantic_checks', 'Semantic ATS deep checks per day', true, 50, 'daily'),
  ('pro', 'trustcheck_runs', 'TrustCheck audits per day', true, 30, 'daily'),
  ('pro', 'interview_sessions', 'Mock interview sessions per month', true, 15, 'monthly'),
  ('pro', 'interview_questions_max', 'Max questions per interview', true, 12, 'none'),
  ('pro', 'saved_jobs', 'Saved marketplace jobs', true, 100, 'none'),
  ('pro', 'job_alerts', 'Job alert profiles', true, 10, 'none'),
  ('pro', 'docx_export', 'Semantic DOCX export', true, null, 'none'),
  ('pro', 'premium_templates', 'All 5 ATS-conscious templates', true, null, 'none'),
  ('pro', 'instant_job_alerts', 'Instant email job alerts', false, 0, 'none'),
  -- PREMIUM
  ('premium', 'active_applications', 'Active job applications', true, null, 'none'),
  ('premium', 'resume_versions_per_app', 'CV versions per application', true, null, 'none'),
  ('premium', 'resume_generations', 'AI CV generations per month', true, 75, 'monthly'),
  ('premium', 'ai_assistant_messages', 'AI Coach messages per day', true, 500, 'daily'),
  ('premium', 'ai_section_actions', 'AI CV section rewrites per day', true, 300, 'daily'),
  ('premium', 'ats_semantic_checks', 'Semantic ATS deep checks per day', true, 150, 'daily'),
  ('premium', 'trustcheck_runs', 'TrustCheck audits per day', true, 100, 'daily'),
  ('premium', 'interview_sessions', 'Mock interview sessions per month', true, 50, 'monthly'),
  ('premium', 'interview_questions_max', 'Max questions per interview', true, 15, 'none'),
  ('premium', 'saved_jobs', 'Saved marketplace jobs', true, null, 'none'),
  ('premium', 'job_alerts', 'Job alert profiles', true, null, 'none'),
  ('premium', 'docx_export', 'Semantic DOCX export', true, null, 'none'),
  ('premium', 'premium_templates', 'All 5 ATS-conscious templates', true, null, 'none'),
  ('premium', 'instant_job_alerts', 'Instant email job alerts', true, null, 'none')
on conflict (plan_id, feature_key) do update set
  label = excluded.label,
  enabled = excluded.enabled,
  limit_value = excluded.limit_value,
  reset_period = excluded.reset_period;

-- =============================================================================
-- 4. EXPLICIT LEAST-PRIVILEGE GRANTS (following 0002_grant_roles.sql precedent)
-- =============================================================================

grant select on public.subscription_plans to anon, authenticated;
grant select on public.plan_entitlements to anon, authenticated;

grant select on public.user_security_settings to authenticated;
grant select on public.security_audit_events to authenticated;
grant select on public.usage_counters to authenticated;
grant select on public.subscription_change_logs to authenticated;

revoke all on public.mfa_otp_challenges from anon, authenticated;
revoke all on public.mfa_recovery_codes from anon, authenticated;
revoke insert, update, delete on public.user_security_settings from anon, authenticated;
revoke insert, update, delete on public.security_audit_events from anon, authenticated;
revoke insert, update, delete on public.usage_counters from anon, authenticated;
revoke insert, update, delete on public.subscription_change_logs from anon, authenticated;
revoke insert, update, delete on public.subscription_plans from anon, authenticated;
revoke insert, update, delete on public.plan_entitlements from anon, authenticated;

grant all on public.user_security_settings to service_role;
grant all on public.mfa_otp_challenges to service_role;
grant all on public.mfa_recovery_codes to service_role;
grant all on public.security_audit_events to service_role;
grant all on public.subscription_plans to service_role;
grant all on public.plan_entitlements to service_role;
grant all on public.usage_counters to service_role;
grant all on public.subscription_change_logs to service_role;
