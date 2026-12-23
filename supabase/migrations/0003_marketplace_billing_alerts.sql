-- UpwardRole Ecosystem Expansion Migration (0003_marketplace_billing_alerts.sql)
-- Adds: Job Marketplace, Employers, Sponsorship Verifications, Saved Jobs,
-- AI Job Recommendations, Direct Job Applications, Job Alerts & Delivery Logs,
-- Notification Preferences, Billing Events, Payment Records, and AI Credit Ledger.
-- Preserves all existing 0001/0002 tables and flat auth.uid() RLS conventions.

-- =============================================================================
-- 1. NEW ENUMS
-- =============================================================================

create type sponsorship_declared as enum ('yes', 'no', 'not_verified', 'unknown');
create type sponsorship_verification_status as enum (
  'verified_sponsor', 'employer_reported', 'not_verified', 'not_listed'
);
create type work_mode as enum ('onsite', 'hybrid', 'remote');
create type employment_type_enum as enum (
  'full_time', 'part_time', 'contract', 'temporary', 'internship', 'apprenticeship'
);
create type alert_frequency as enum ('instant', 'daily', 'weekly');
create type payment_provider as enum ('stripe', 'paypal');
create type payment_status as enum ('pending', 'succeeded', 'failed', 'refunded', 'canceled');

-- =============================================================================
-- 2. EMPLOYERS & JOB MARKETPLACE
-- =============================================================================

create table if not exists public.employers (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  company_name text not null,
  slug text not null unique,
  description text not null default '',
  website_url text,
  logo_url text,
  industry text,
  location text,
  sponsorship_declared sponsorship_declared not null default 'unknown',
  sponsorship_status sponsorship_verification_status not null default 'not_verified',
  sponsor_licence_number text,
  verified_at timestamptz,
  verification_source text,
  is_featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_employers_owner on public.employers (owner_user_id);

create table if not exists public.employer_members (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.employers (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'recruiter', 'member')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employer_id, user_id)
);

create index if not exists idx_employer_members_user on public.employer_members (user_id);

create table if not exists public.job_vacancies (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid references public.employers (id) on delete set null,
  posted_by_user_id uuid not null references auth.users (id) on delete cascade,
  job_title text not null,
  company_name text not null,
  company_description text not null default '',
  company_logo_url text,
  company_website text,
  industry text not null default 'General',
  job_description text not null,
  responsibilities text[] not null default '{}',
  required_qualifications text[] not null default '{}',
  required_experience text,
  required_skills text[] not null default '{}',
  experience_level experience_level,
  employment_type employment_type_enum not null default 'full_time',
  salary_min int,
  salary_max int,
  salary_currency text not null default 'GBP',
  location text not null,
  region region_code not null default 'GB',
  work_mode work_mode not null default 'hybrid',
  deadline date,
  application_method text not null default 'direct' check (application_method in ('direct', 'external', 'linkedin')),
  external_apply_url text,
  sponsorship_declared sponsorship_declared not null default 'unknown',
  sponsorship_status sponsorship_verification_status not null default 'not_verified',
  sponsorship_note text,
  is_sponsored_listing boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published', 'paused', 'closed', 'flagged')),
  reports_count int not null default 0,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_job_vacancies_status_region on public.job_vacancies (status, region, published_at desc);
create index if not exists idx_job_vacancies_sponsorship on public.job_vacancies (sponsorship_status, work_mode);

create table if not exists public.job_sponsorship_verifications (
  id uuid primary key default gen_random_uuid(),
  vacancy_id uuid references public.job_vacancies (id) on delete cascade,
  employer_id uuid references public.employers (id) on delete cascade,
  company_name text not null,
  status sponsorship_verification_status not null,
  source_name text not null,
  source_url text,
  licence_route text,
  checked_at timestamptz not null default now(),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  vacancy_id uuid not null references public.job_vacancies (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, vacancy_id)
);

create table if not exists public.job_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  vacancy_id uuid not null references public.job_vacancies (id) on delete cascade,
  match_score int not null check (match_score >= 0 and match_score <= 100),
  skills_score int not null check (skills_score >= 0 and skills_score <= 100),
  experience_score int not null check (experience_score >= 0 and experience_score <= 100),
  qualification_score int not null check (qualification_score >= 0 and qualification_score <= 100),
  direction_score int not null check (direction_score >= 0 and direction_score <= 100),
  verdict text not null check (verdict in ('strong_match', 'potential_match', 'weak_match')),
  advice text not null,
  matched_skills text[] not null default '{}',
  missing_skills text[] not null default '{}',
  sponsorship_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, vacancy_id)
);

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  vacancy_id uuid references public.job_vacancies (id) on delete set null,
  opportunity_application_id uuid references public.applications (id) on delete set null,
  resume_id uuid references public.resumes (id) on delete set null,
  job_title text not null,
  company_name text not null,
  application_method text not null default 'direct' check (application_method in ('direct', 'external', 'linkedin')),
  cover_letter text not null default '',
  applicant_snapshot jsonb not null default '{}'::jsonb,
  status text not null default 'applied' check (status in (
    'saved', 'ready_to_apply', 'applied', 'under_review',
    'interview', 'assessment', 'offer', 'rejected', 'withdrawn'
  )),
  interview_date timestamptz,
  notes text not null default '',
  applied_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_job_applications_user on public.job_applications (user_id, applied_at desc);

-- =============================================================================
-- 3. JOB ALERTS & NOTIFICATION PREFERENCES
-- =============================================================================

create table if not exists public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  job_alerts_enabled boolean not null default false,
  email_notifications boolean not null default true,
  product_updates boolean not null default false,
  account_security_alerts boolean not null default true,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.job_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  desired_title text not null,
  alternative_titles text[] not null default '{}',
  industry text,
  location text,
  work_modes text[] not null default '{}',
  min_salary int,
  employment_types text[] not null default '{}',
  experience_level experience_level,
  sponsorship_only boolean not null default false,
  max_age_days int not null default 14 check (max_age_days >= 1 and max_age_days <= 90),
  frequency alert_frequency not null default 'daily',
  is_active boolean not null default true,
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_job_alerts_user_active on public.job_alerts (user_id, is_active);

create table if not exists public.job_alert_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  alert_id uuid not null references public.job_alerts (id) on delete cascade,
  vacancy_id uuid not null references public.job_vacancies (id) on delete cascade,
  provider text not null default 'resend',
  delivery_status text not null default 'sent' check (delivery_status in ('queued', 'sent', 'failed', 'skipped')),
  external_message_id text,
  error_message text,
  sent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (alert_id, vacancy_id)
);

-- =============================================================================
-- 4. BILLING, PAYMENTS, WEBHOOK EVENTS & AI CREDITS
-- =============================================================================

alter table public.subscriptions
  add column if not exists billing_interval text not null default 'monthly' check (billing_interval in ('monthly', 'annual')),
  add column if not exists provider payment_provider,
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists currency text not null default 'GBP',
  add column if not exists ai_credits_balance int not null default 0;

create table if not exists public.payment_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider payment_provider not null,
  external_payment_id text not null unique,
  product_code text not null,
  product_type text not null check (product_type in ('subscription', 'ai_credits', 'one_time_service', 'employer_listing')),
  amount_minor int not null check (amount_minor >= 0),
  currency text not null default 'GBP',
  status payment_status not null default 'pending',
  receipt_url text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payment_records_user on public.payment_records (user_id, created_at desc);

create table if not exists public.billing_events (
  id uuid primary key default gen_random_uuid(),
  provider payment_provider not null,
  external_event_id text not null unique,
  event_type text not null,
  processed boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_payment_methods_meta (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider payment_provider not null,
  external_method_id text not null unique,
  brand text,
  last4 text,
  exp_month int,
  exp_year int,
  is_default boolean not null default false,
  consent_given_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_saved_pm_user on public.saved_payment_methods_meta (user_id);

-- =============================================================================
-- 5. UPDATED_AT TRIGGERS
-- =============================================================================

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'employers', 'employer_members', 'job_vacancies', 'job_sponsorship_verifications',
    'saved_jobs', 'job_recommendations', 'job_applications', 'notification_preferences',
    'job_alerts', 'job_alert_delivery_logs', 'payment_records', 'billing_events',
    'saved_payment_methods_meta'
  ] loop
    execute format(
      'drop trigger if exists set_updated_at on public.%I; create trigger set_updated_at before update on public.%I for each row execute function public.handle_updated_at()',
      tbl, tbl
    );
  end loop;
end;
$$;

-- =============================================================================
-- 6. ROW LEVEL SECURITY (RLS) & GRANTS
-- =============================================================================

-- Public read of published job vacancies (never exposes private user data)
alter table public.job_vacancies enable row level security;
drop policy if exists "vacancies_public_read" on public.job_vacancies;
create policy "vacancies_public_read" on public.job_vacancies
  for select to anon, authenticated
  using (status = 'published' or posted_by_user_id = auth.uid());

drop policy if exists "vacancies_owner_insert" on public.job_vacancies;
create policy "vacancies_owner_insert" on public.job_vacancies
  for insert to authenticated
  with check (posted_by_user_id = auth.uid());

drop policy if exists "vacancies_owner_update" on public.job_vacancies;
create policy "vacancies_owner_update" on public.job_vacancies
  for update to authenticated
  using (posted_by_user_id = auth.uid())
  with check (posted_by_user_id = auth.uid());

drop policy if exists "vacancies_owner_delete" on public.job_vacancies;
create policy "vacancies_owner_delete" on public.job_vacancies
  for delete to authenticated
  using (posted_by_user_id = auth.uid());

-- Employers & sponsorship verification read/write
alter table public.employers enable row level security;
drop policy if exists "employers_public_read" on public.employers;
create policy "employers_public_read" on public.employers
  for select to anon, authenticated using (true);
drop policy if exists "employers_owner_write" on public.employers;
create policy "employers_owner_write" on public.employers
  for all to authenticated
  using (owner_user_id = auth.uid())
  with check (owner_user_id = auth.uid());

alter table public.employer_members enable row level security;
drop policy if exists "employer_members_own_select" on public.employer_members;
create policy "employer_members_own_select" on public.employer_members
  for select to authenticated using (user_id = auth.uid());

alter table public.job_sponsorship_verifications enable row level security;
drop policy if exists "sponsorship_verifications_public_read" on public.job_sponsorship_verifications;
create policy "sponsorship_verifications_public_read" on public.job_sponsorship_verifications
  for select to anon, authenticated using (true);

-- User-owned CRUD tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'saved_jobs', 'job_recommendations', 'job_applications',
    'notification_preferences', 'job_alerts', 'saved_payment_methods_meta'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_own_all', tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl || '_own_all',
      tbl
    );
  end loop;
end;
$$;

-- Read-only for user, server-role writes for billing/audit logs
alter table public.job_alert_delivery_logs enable row level security;
drop policy if exists "alert_logs_own_select" on public.job_alert_delivery_logs;
create policy "alert_logs_own_select" on public.job_alert_delivery_logs
  for select to authenticated using (auth.uid() = user_id);

alter table public.payment_records enable row level security;
drop policy if exists "payment_records_own_select" on public.payment_records;
create policy "payment_records_own_select" on public.payment_records
  for select to authenticated using (auth.uid() = user_id);

alter table public.billing_events enable row level security;
-- No client policy on billing_events: service_role only

-- Privileges
grant select on public.job_vacancies, public.employers, public.job_sponsorship_verifications to anon;
grant select, insert, update, delete on
  public.employers, public.employer_members, public.job_vacancies,
  public.saved_jobs, public.job_recommendations, public.job_applications,
  public.notification_preferences, public.job_alerts, public.saved_payment_methods_meta
  to authenticated;
grant select on
  public.job_sponsorship_verifications, public.job_alert_delivery_logs, public.payment_records
  to authenticated;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
