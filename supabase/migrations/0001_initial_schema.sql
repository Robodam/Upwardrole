-- UpwardRole Initial Schema Migration (0001_initial_schema.sql)
-- Implements the full domain data model, provenance tracking, versioning,
-- flat user_id Row Level Security (RLS), and private Storage bucket policies.

create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. ENUM TYPES
-- =============================================================================

create type experience_level as enum (
  'student_graduate',
  'entry',
  'mid',
  'senior',
  'lead_manager',
  'executive',
  'career_changer'
);

create type provenance_origin as enum (
  'user_entered',
  'uploaded_parsed',
  'ai_suggested',
  'ai_rewritten'
);

create type review_status as enum (
  'confirmed',
  'pending_review',
  'rejected'
);

create type application_status as enum (
  'draft',
  'resume_in_progress',
  'ready_to_apply',
  'applied',
  'interview_preparation',
  'interview_completed',
  'archived'
);

create type requirement_priority as enum ('essential', 'desirable');

create type requirement_category as enum (
  'technical_skill',
  'soft_skill',
  'responsibility',
  'qualification',
  'certification',
  'experience',
  'keyword'
);

create type match_classification as enum (
  'demonstrated',
  'transferable',
  'additional_evidence_needed',
  'no_evidence_found'
);

create type trustcheck_severity as enum ('high', 'medium', 'low');

create type trustcheck_issue_type as enum (
  'unsupported_claim',
  'contradictory_dates',
  'duplicate_responsibility',
  'vague_claim',
  'repeated_wording',
  'unverified_credential',
  'metric_mismatch'
);

create type issue_resolution as enum ('open', 'accepted', 'rejected', 'resolved_manual');

create type question_category as enum (
  'general',
  'behavioural',
  'technical',
  'situational',
  'competency',
  'experience_specific'
);

create type plan_tier as enum ('free', 'pro', 'premium');

create type region_code as enum ('GB', 'US', 'CA', 'AU', 'IE', 'NG', 'DE', 'FR', 'NL');

-- =============================================================================
-- 2. HELPER FUNCTIONS
-- =============================================================================

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Provision profile, career_profile, and default free subscription on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', '')
  )
  on conflict (id) do nothing;

  insert into public.career_profiles (user_id, contact_email)
  values (new.id, coalesce(new.email, ''))
  on conflict (user_id) do nothing;

  insert into public.subscriptions (user_id, plan_tier, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- =============================================================================
-- 3. IDENTITY, PREFERENCES & BILLING HOOKS
-- =============================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  current_country region_code,
  default_target_region region_code not null default 'GB',
  industry text,
  experience_level experience_level,
  employment_preferences jsonb not null default '{}'::jsonb,
  onboarding_completed boolean not null default false,
  onboarding_step int not null default 0,
  ai_processing_consent_at timestamptz,
  marketing_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  plan_tier plan_tier not null default 'free',
  status text not null default 'active',
  period_start timestamptz,
  period_end timestamptz,
  external_customer_id text,
  external_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.uploaded_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null check (bucket in ('cv-uploads', 'resume-exports')),
  storage_path text not null unique,
  original_filename text not null,
  mime_type text not null,
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 5242880),
  purpose text not null check (purpose in ('cv_import', 'export_pdf', 'export_docx')),
  extracted_text text,
  parse_status text not null default 'pending' check (parse_status in ('pending', 'parsed', 'failed')),
  parse_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_uploaded_files_user_created on public.uploaded_files (user_id, created_at desc);

-- =============================================================================
-- 4. CAREER PROFILE (REUSABLE SOURCE OF TRUTH WITH PROVENANCE)
-- =============================================================================

create table public.career_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  headline text not null default '',
  professional_summary text not null default '',
  summary_origin provenance_origin not null default 'user_entered',
  summary_status review_status not null default 'confirmed',
  contact_email text,
  phone text,
  location_display text,
  portfolio_url text,
  linkedin_url text,
  completeness_score int not null default 0 check (completeness_score >= 0 and completeness_score <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  career_profile_id uuid not null references public.career_profiles (id) on delete cascade,
  job_title text not null,
  employer text not null,
  location text,
  employment_type text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  responsibilities text[] not null default '{}',
  sort_order int not null default 0,
  origin provenance_origin not null default 'user_entered',
  review_status review_status not null default 'confirmed',
  source_file_id uuid references public.uploaded_files (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_experiences_user_profile on public.experiences (user_id, career_profile_id, sort_order);

create table public.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  career_profile_id uuid not null references public.career_profiles (id) on delete cascade,
  experience_id uuid references public.experiences (id) on delete set null,
  statement text not null,
  metric_value text,
  evidence_note text,
  origin provenance_origin not null default 'user_entered',
  review_status review_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_achievements_user_profile on public.achievements (user_id, career_profile_id);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  career_profile_id uuid not null references public.career_profiles (id) on delete cascade,
  name text not null,
  normalized_name text not null,
  category text not null default 'technical' check (category in ('technical', 'transferable', 'tool', 'language', 'soft')),
  proficiency text,
  evidence_summary text,
  origin provenance_origin not null default 'user_entered',
  review_status review_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (career_profile_id, normalized_name)
);

create index idx_skills_user_profile on public.skills (user_id, career_profile_id);

create table public.education (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  career_profile_id uuid not null references public.career_profiles (id) on delete cascade,
  institution text not null,
  qualification text not null,
  field_of_study text,
  location text,
  start_date date,
  end_date date,
  grade text,
  highlights text[] not null default '{}',
  origin provenance_origin not null default 'user_entered',
  review_status review_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_education_user_profile on public.education (user_id, career_profile_id);

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  career_profile_id uuid not null references public.career_profiles (id) on delete cascade,
  name text not null,
  issuer text,
  issue_date date,
  expiry_date date,
  credential_id text,
  verification_status text not null default 'unverified' check (verification_status in ('unverified', 'user_attested', 'verified')),
  origin provenance_origin not null default 'user_entered',
  review_status review_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_certifications_user_profile on public.certifications (user_id, career_profile_id);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  career_profile_id uuid not null references public.career_profiles (id) on delete cascade,
  name text not null,
  role text,
  summary text,
  url text,
  technologies text[] not null default '{}',
  highlights text[] not null default '{}',
  start_date date,
  end_date date,
  origin provenance_origin not null default 'user_entered',
  review_status review_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_projects_user_profile on public.projects (user_id, career_profile_id);

create table public.volunteering (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  career_profile_id uuid not null references public.career_profiles (id) on delete cascade,
  role text not null,
  organisation text not null,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  highlights text[] not null default '{}',
  origin provenance_origin not null default 'user_entered',
  review_status review_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_volunteering_user_profile on public.volunteering (user_id, career_profile_id);

-- =============================================================================
-- 5. OPPORTUNITY HUB, JOB INTELLIGENCE & EVIDENCE MATCHER
-- =============================================================================

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_title text not null,
  company_name text,
  job_description text not null default '',
  job_url text,
  target_region region_code not null default 'GB',
  region_overrides jsonb not null default '{}'::jsonb,
  experience_level experience_level,
  status application_status not null default 'draft',
  jd_hash text,
  applied_at timestamptz,
  archived_at timestamptz,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_applications_user_status on public.applications (user_id, status, last_activity_at desc);

create table public.job_requirements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  application_id uuid not null references public.applications (id) on delete cascade,
  title text not null,
  description text,
  priority requirement_priority not null default 'essential',
  category requirement_category not null default 'technical_skill',
  keywords text[] not null default '{}',
  is_user_edited boolean not null default false,
  origin provenance_origin not null default 'ai_suggested',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_job_requirements_app on public.job_requirements (application_id, priority, sort_order);

create table public.evidence_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  application_id uuid not null references public.applications (id) on delete cascade,
  requirement_id uuid not null unique references public.job_requirements (id) on delete cascade,
  classification match_classification not null,
  rationale text not null default '',
  source_refs jsonb not null default '[]'::jsonb,
  follow_up_question text,
  user_note text,
  review_status review_status not null default 'pending_review',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_evidence_matches_app on public.evidence_matches (application_id, classification);

-- =============================================================================
-- 6. RESUME STUDIO, VERSIONING, ATS & TRUSTCHECK
-- =============================================================================

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  application_id uuid not null references public.applications (id) on delete cascade,
  parent_resume_id uuid references public.resumes (id) on delete set null,
  version_number int not null default 1,
  title text not null,
  template_id text not null default 'corporate_ats',
  target_region region_code not null default 'GB',
  region_snapshot jsonb not null default '{}'::jsonb,
  style_options jsonb not null default '{}'::jsonb,
  is_locked boolean not null default false,
  is_primary boolean not null default false,
  revision int not null default 1,
  last_exported_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (application_id, version_number)
);

create index idx_resumes_user_app on public.resumes (user_id, application_id, version_number desc);

create table public.resume_sections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  resume_id uuid not null references public.resumes (id) on delete cascade,
  section_type text not null check (section_type in (
    'contact', 'summary', 'experience', 'skills', 'education',
    'certifications', 'projects', 'volunteering', 'custom'
  )),
  heading text not null,
  content jsonb not null default '{}'::jsonb,
  source_refs jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  origin provenance_origin not null default 'user_entered',
  review_status review_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_resume_sections_resume on public.resume_sections (resume_id, sort_order);

create table public.resume_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  resume_id uuid not null references public.resumes (id) on delete cascade,
  format text not null check (format in ('pdf', 'docx')),
  file_id uuid references public.uploaded_files (id) on delete set null,
  version_number int not null,
  resume_revision int not null,
  exported_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ats_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  resume_id uuid not null references public.resumes (id) on delete cascade,
  resume_revision int not null,
  jd_hash text,
  overall_estimate int check (overall_estimate >= 0 and overall_estimate <= 100),
  formatting_score int not null check (formatting_score >= 0 and formatting_score <= 100),
  keyword_score int not null check (keyword_score >= 0 and keyword_score <= 100),
  requirement_score int check (requirement_score >= 0 and requirement_score <= 100),
  content_quality_score int not null check (content_quality_score >= 0 and content_quality_score <= 100),
  matched_keywords jsonb not null default '[]'::jsonb,
  missing_keywords jsonb not null default '[]'::jsonb,
  formatting_findings jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  scoring_mode text not null default 'deterministic' check (scoring_mode in ('deterministic', 'hybrid')),
  methodology_version text not null default 'v1.0',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_ats_reports_resume on public.ats_reports (resume_id, created_at desc);

create table public.trustcheck_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  resume_id uuid not null references public.resumes (id) on delete cascade,
  resume_revision int not null,
  summary jsonb not null default '{}'::jsonb,
  open_high_count int not null default 0,
  status text not null default 'passed' check (status in ('passed', 'warnings', 'needs_review')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_trustcheck_reports_resume on public.trustcheck_reports (resume_id, created_at desc);

create table public.trustcheck_issues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  report_id uuid not null references public.trustcheck_reports (id) on delete cascade,
  resume_section_id uuid references public.resume_sections (id) on delete set null,
  issue_type trustcheck_issue_type not null,
  severity trustcheck_severity not null,
  title text not null,
  explanation text not null,
  flagged_text text,
  evidence_comparison jsonb,
  suggested_correction text,
  resolution issue_resolution not null default 'open',
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_trustcheck_issues_report on public.trustcheck_issues (report_id, severity, resolution);

-- =============================================================================
-- 7. INTERVIEW COACH, AI ASSISTANT & USAGE LOGS
-- =============================================================================

create table public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  application_id uuid references public.applications (id) on delete set null,
  resume_id uuid references public.resumes (id) on delete set null,
  job_title text not null,
  job_description_snapshot text not null default '',
  target_region region_code not null default 'GB',
  status text not null default 'in_progress' check (status in ('draft', 'in_progress', 'completed')),
  current_question_index int not null default 0,
  final_report jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_interview_sessions_user on public.interview_sessions (user_id, created_at desc);

create table public.interview_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  session_id uuid not null references public.interview_sessions (id) on delete cascade,
  sort_order int not null default 0,
  category question_category not null,
  question_text text not null,
  intent_explanation text,
  star_hints jsonb,
  grounded_refs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_interview_questions_session on public.interview_questions (session_id, sort_order);

create table public.interview_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  question_id uuid not null unique references public.interview_questions (id) on delete cascade,
  answer_text text not null,
  word_count int not null default 0,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.interview_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  answer_id uuid not null unique references public.interview_answers (id) on delete cascade,
  relevance_score int check (relevance_score >= 1 and relevance_score <= 5),
  clarity_score int check (clarity_score >= 1 and clarity_score <= 5),
  specificity_score int check (specificity_score >= 1 and specificity_score <= 5),
  structure_score int check (structure_score >= 1 and structure_score <= 5),
  evidence_score int check (evidence_score >= 1 and evidence_score <= 5),
  star_breakdown jsonb not null default '{}'::jsonb,
  strengths text[] not null default '{}',
  improvements text[] not null default '{}',
  suggested_rewrite_outline text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  application_id uuid references public.applications (id) on delete set null,
  resume_id uuid references public.resumes (id) on delete set null,
  interview_session_id uuid references public.interview_sessions (id) on delete set null,
  title text not null default 'New conversation',
  context_scope text not null default 'global' check (context_scope in (
    'global', 'career_profile', 'job_match', 'resume_studio', 'interview_coach'
  )),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_assistant_conversations_user on public.assistant_conversations (user_id, last_message_at desc);

create table public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null references public.assistant_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system_notice')),
  content text not null,
  context_snapshot jsonb,
  proposals jsonb not null default '[]'::jsonb,
  proposal_states jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_assistant_messages_conv on public.assistant_messages (conversation_id, created_at asc);

create table public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workflow text not null,
  model text not null,
  prompt_tokens int not null default 0,
  completion_tokens int not null default 0,
  latency_ms int not null default 0,
  status text not null check (status in ('ok', 'schema_error', 'rate_limited', 'timeout', 'provider_error')),
  estimated_cost_usd numeric(10, 6),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_ai_usage_logs_user_created on public.ai_usage_logs (user_id, created_at desc);

-- =============================================================================
-- 8. TRIGGERS (UPDATED_AT + AUTH USER PROVISIONING)
-- =============================================================================

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'profiles', 'subscriptions', 'uploaded_files', 'career_profiles',
    'experiences', 'achievements', 'skills', 'education', 'certifications',
    'projects', 'volunteering', 'applications', 'job_requirements',
    'evidence_matches', 'resumes', 'resume_sections', 'resume_exports',
    'ats_reports', 'trustcheck_reports', 'trustcheck_issues',
    'interview_sessions', 'interview_questions', 'interview_answers',
    'interview_feedback', 'assistant_conversations', 'assistant_messages',
    'ai_usage_logs'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.handle_updated_at()',
      tbl
    );
  end loop;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

alter table public.profiles enable row level security;
create policy "profiles_own_all" on public.profiles
  for all to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Subscriptions: read-only for owner; service role manages mutations
alter table public.subscriptions enable row level security;
create policy "subscriptions_own_select" on public.subscriptions
  for select to authenticated
  using (auth.uid() = user_id);

-- AI usage logs: read-only for owner; service role inserts
alter table public.ai_usage_logs enable row level security;
create policy "ai_usage_logs_own_select" on public.ai_usage_logs
  for select to authenticated
  using (auth.uid() = user_id);

-- All user-owned CRUD tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'uploaded_files', 'career_profiles', 'experiences', 'achievements',
    'skills', 'education', 'certifications', 'projects', 'volunteering',
    'applications', 'job_requirements', 'evidence_matches', 'resumes',
    'resume_sections', 'resume_exports', 'ats_reports', 'trustcheck_reports',
    'trustcheck_issues', 'interview_sessions', 'interview_questions',
    'interview_answers', 'interview_feedback', 'assistant_conversations',
    'assistant_messages'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl || '_own_all',
      tbl
    );
  end loop;
end;
$$;

-- =============================================================================
-- 10. PRIVATE STORAGE BUCKETS & POLICIES
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'cv-uploads',
    'cv-uploads',
    false,
    5242880,
    array[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  ),
  (
    'resume-exports',
    'resume-exports',
    false,
    5242880,
    array[
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  )
on conflict (id) do nothing;

create policy "cv_uploads_owner_access" on storage.objects
  for all to authenticated
  using (bucket_id = 'cv-uploads' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'cv-uploads' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "resume_exports_owner_access" on storage.objects
  for all to authenticated
  using (bucket_id = 'resume-exports' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'resume-exports' and (storage.foldername(name))[1] = auth.uid()::text);
