-- UpwardRole Migration 0006: Full Platform Expansion
-- Extends existing 0001-0005 schema cleanly (NO duplicate tables).
-- Safe to run multiple times (idempotent IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / ON CONFLICT).

-- =============================================================================
-- 1. PROFILE, PRIVACY, LANGUAGE & TRIAL EXTENSIONS
-- =============================================================================

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists headline text,
  add column if not exists bio text,
  add column if not exists portfolio_url text,
  add column if not exists github_url text,
  add column if not exists linkedin_url text,
  add column if not exists preferred_language text not null default 'en-GB',
  add column if not exists profile_visibility text not null default 'public'
    check (profile_visibility in ('public', 'connections', 'private')),
  add column if not exists show_online_status boolean not null default true,
  add column if not exists last_seen_at timestamptz,
  add column if not exists privacy_settings jsonb not null default '{"who_can_comment":"everyone","who_can_reshare":"everyone","who_can_follow":"everyone","allow_profile_views":true}'::jsonb;

alter table public.subscriptions
  add column if not exists trial_started_at timestamptz,
  add column if not exists trial_ends_at timestamptz,
  add column if not exists has_used_trial boolean not null default false;

-- Unique case-insensitive email enforcement on profiles
create unique index if not exists idx_profiles_email_lower_unique
  on public.profiles (lower(email))
  where email is not null;

-- =============================================================================
-- 2. EXPANDED CONFIGURABLE ENTITLEMENTS
-- =============================================================================

insert into public.plan_entitlements (plan_id, feature_key, label, enabled, limit_value, reset_period)
values
  -- FREE
  ('free', 'interview_max_duration_min', 'Max mock interview duration (minutes)', true, 10, 'none'),
  ('free', 'interview_monthly_minutes', 'Monthly interview minutes allowance', true, 30, 'monthly'),
  ('free', 'group_interview_max_participants', 'Max participants per video interview', true, 2, 'none'),
  ('free', 'profile_viewers_limit', 'Distinct profile viewers visible', true, 4, 'monthly'),
  ('free', 'sponsored_ads_limit', 'Active sponsored advertisements', true, 2, 'none'),
  -- PRO
  ('pro', 'interview_max_duration_min', 'Max mock interview duration (minutes)', true, 60, 'none'),
  ('pro', 'interview_monthly_minutes', 'Monthly interview minutes allowance', true, 300, 'monthly'),
  ('pro', 'group_interview_max_participants', 'Max participants per video interview', true, 6, 'none'),
  ('pro', 'profile_viewers_limit', 'Distinct profile viewers visible', true, 25, 'monthly'),
  ('pro', 'sponsored_ads_limit', 'Active sponsored advertisements', true, 10, 'none'),
  -- PREMIUM
  ('premium', 'interview_max_duration_min', 'Max mock interview duration (minutes)', true, 120, 'none'),
  ('premium', 'interview_monthly_minutes', 'Monthly interview minutes allowance', true, 900, 'monthly'),
  ('premium', 'group_interview_max_participants', 'Max participants per video interview', true, 15, 'none'),
  ('premium', 'profile_viewers_limit', 'Distinct profile viewers visible', true, null, 'monthly'),
  ('premium', 'sponsored_ads_limit', 'Active sponsored advertisements', true, 50, 'none')
on conflict (plan_id, feature_key) do update set
  label = excluded.label,
  enabled = excluded.enabled,
  limit_value = excluded.limit_value,
  reset_period = excluded.reset_period;

-- =============================================================================
-- 3. PROFILE VIEWS & NOTIFICATIONS
-- =============================================================================

create table if not exists public.profile_views (
  id uuid primary key default gen_random_uuid(),
  profile_user_id uuid not null references auth.users(id) on delete cascade,
  viewer_user_id uuid references auth.users(id) on delete set null,
  is_anonymous boolean not null default false,
  source text not null default 'marketplace',
  viewed_at timestamptz not null default now()
);

create index if not exists idx_profile_views_owner_time
  on public.profile_views (profile_user_id, viewed_at desc);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('employment', 'profile', 'networking', 'content', 'subscription', 'platform')),
  title text not null,
  body text not null,
  href text,
  is_read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_notifications_user_unread
  on public.user_notifications (user_id, is_read, created_at desc);

-- =============================================================================
-- 4. GITHUB & LINKEDIN INTEGRATIONS
-- =============================================================================

create table if not exists public.github_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  github_user_id text not null,
  github_username text not null,
  avatar_url text,
  access_token_enc text not null,
  scope text,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.linkedin_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  linkedin_sub text,
  display_name text,
  email text,
  access_token_enc text,
  import_mode text not null default 'pdf_or_export' check (import_mode in ('oauth', 'pdf_or_export')),
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.imported_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('github', 'linkedin', 'manual')),
  external_id text,
  name text not null,
  raw_description text not null default '',
  ai_cv_description text,
  url text,
  languages text[] not null default '{}',
  topics text[] not null default '{}',
  stars integer not null default 0,
  include_in_cv boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_imported_projects_user
  on public.imported_projects (user_id, sort_order);

-- =============================================================================
-- 5. INTERVIEW CENTRE (EXTENDS EXISTING interview_sessions)
-- =============================================================================

create table if not exists public.interview_rooms (
  id uuid primary key default gen_random_uuid(),
  host_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  format text not null check (format in ('ai_mock', 'one_to_one', 'group')),
  job_title text,
  job_description text,
  instructions text,
  scheduled_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes >= 5 and duration_minutes <= 240),
  max_participants integer not null default 2 check (max_participants >= 2 and max_participants <= 50),
  save_session_opt_in boolean not null default false,
  recording_enabled boolean not null default false,
  waiting_room_enabled boolean not null default true,
  status text not null default 'scheduled' check (status in ('scheduled', 'waiting', 'live', 'ended', 'canceled')),
  room_code text not null unique,
  external_room_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_interview_rooms_host_time
  on public.interview_rooms (host_user_id, scheduled_at desc);

create table if not exists public.interview_participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.interview_rooms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  partner_name text,
  partner_email text,
  role text not null default 'participant' check (role in ('host', 'interviewer', 'participant')),
  rsvp_status text not null default 'pending' check (rsvp_status in ('pending', 'accepted', 'declined')),
  recording_consent boolean not null default false,
  joined_at timestamptz,
  left_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_interview_participants_room
  on public.interview_participants (room_id);

create table if not exists public.interview_invitations (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.interview_rooms(id) on delete cascade,
  invited_by_user_id uuid not null references auth.users(id) on delete cascade,
  invitee_user_id uuid references auth.users(id) on delete set null,
  invitee_name text not null,
  invitee_email text not null,
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'expired')),
  contact_consent_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.interview_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.interview_rooms(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  message_type text not null default 'chat' check (message_type in ('chat', 'reschedule', 'cancel', 'system')),
  created_at timestamptz not null default now()
);

create index if not exists idx_interview_messages_room_time
  on public.interview_messages (room_id, created_at asc);

create table if not exists public.interview_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  room_id uuid references public.interview_rooms(id) on delete set null,
  period_key text not null,
  minutes_reserved integer not null default 0,
  minutes_used integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_interview_usage_user_period
  on public.interview_usage (user_id, period_key);

-- =============================================================================
-- 6. MESSAGING, NETWORKING & COMMUNITY
-- =============================================================================

create table if not exists public.blocked_users (
  blocker_user_id uuid not null references auth.users(id) on delete cascade,
  blocked_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_user_id, blocked_user_id)
);

create table if not exists public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  receiver_user_id uuid not null references auth.users(id) on delete cascade,
  note text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'ignored', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sender_user_id, receiver_user_id)
);

create table if not exists public.user_connections (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references auth.users(id) on delete cascade,
  user_b_id uuid not null references auth.users(id) on delete cascade,
  connected_at timestamptz not null default now(),
  check (user_a_id < user_b_id),
  unique (user_a_id, user_b_id)
);

create table if not exists public.followers (
  follower_user_id uuid not null references auth.users(id) on delete cascade,
  following_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_user_id, following_user_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  title text,
  created_by_user_id uuid not null references auth.users(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  is_archived boolean not null default false,
  is_request boolean not null default false,
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  reply_to_id uuid references public.messages(id) on delete set null,
  body text not null,
  edited_at timestamptz,
  edit_history jsonb not null default '[]'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation_time
  on public.messages (conversation_id, created_at desc);

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_user_id uuid not null references auth.users(id) on delete cascade,
  post_type text not null default 'update' check (post_type in ('update', 'article', 'achievement', 'job_share', 'cv_tip', 'sponsored')),
  title text,
  body text not null,
  media_url text,
  visibility text not null default 'public' check (visibility in ('public', 'connections', 'private')),
  status text not null default 'published' check (status in ('draft', 'published', 'removed')),
  reshare_of_id uuid references public.community_posts(id) on delete set null,
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  reshares_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_community_posts_feed
  on public.community_posts (status, visibility, created_at desc);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  parent_comment_id uuid references public.post_comments(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- =============================================================================
-- 7. ADVERTISING MANAGER & COMPANY REVIEWS
-- =============================================================================

create table if not exists public.advertising_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  title text not null,
  description text not null,
  media_url text,
  destination_url text not null,
  cta_label text not null default 'Learn more',
  target_location text,
  target_industry text,
  budget_gbp_pence integer not null default 0,
  spent_gbp_pence integer not null default 0,
  impressions integer not null default 0,
  clicks integer not null default 0,
  start_date date not null default current_date,
  end_date date,
  status text not null default 'active' check (status in ('draft', 'pending_review', 'active', 'paused', 'rejected', 'ended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ad_campaigns_owner_status
  on public.advertising_campaigns (owner_user_id, status);

create table if not exists public.company_profiles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  industry text,
  website_url text,
  location text,
  company_size text,
  overview text not null default '',
  external_rating numeric(3,2),
  external_source text,
  external_source_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.company_reviews (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.company_profiles(id) on delete cascade,
  company_name text not null,
  author_user_id uuid not null references auth.users(id) on delete cascade,
  rating integer not null check (rating >= 1 and rating <= 5),
  title text not null,
  body text not null,
  source_type text not null default 'user_submitted' check (source_type in ('user_submitted', 'verified_external')),
  status text not null default 'pending_review' check (status in ('pending_review', 'published', 'removed')),
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 8. CAREER GROWTH REPORTS, GDPR, SUPPORT, MODERATION, ADMIN & SEASONAL
-- =============================================================================

create table if not exists public.career_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_key text not null,
  metrics jsonb not null default '{}'::jsonb,
  ai_summary text not null,
  observations text[] not null default '{}',
  improvements text[] not null default '{}',
  next_steps text[] not null default '{}',
  suggested_skills text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, period_key)
);

create table if not exists public.cookie_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  anonymous_id text,
  essential boolean not null default true,
  analytics boolean not null default false,
  advertising boolean not null default false,
  policy_version text not null default '2026-12',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('access', 'export', 'correction', 'erasure', 'withdraw_consent')),
  details text,
  status text not null default 'open' check (status in ('open', 'in_progress', 'completed', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  email text not null,
  category text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.feedback_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  feature_area text not null,
  rating integer check (rating >= 1 and rating <= 5),
  comment text not null,
  ai_category text not null default 'general',
  created_at timestamptz not null default now()
);

create table if not exists public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'message', 'profile', 'ad', 'job', 'group')),
  target_id text not null,
  reason text not null check (reason in ('harassment', 'spam', 'fraud', 'impersonation', 'discrimination', 'inappropriate', 'misleading', 'copyright', 'other')),
  details text,
  status text not null default 'open' check (status in ('open', 'under_review', 'actioned', 'dismissed', 'appealed')),
  resolution_note text,
  resolved_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Strictly RBAC-managed admin roles (NEVER granted by email match alone!)
create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('super_admin', 'moderator', 'support')),
  granted_by_user_id uuid references auth.users(id) on delete set null,
  verified_email text not null,
  granted_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null,
  target_type text not null,
  target_id text,
  previous_state jsonb,
  new_state jsonb,
  reversible boolean not null default false,
  reverted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.platform_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  category text not null default 'feature',
  published boolean not null default true,
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.seasonal_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  headline text not null,
  message text not null,
  accent_color text not null default '#2F8F6B',
  region text not null default 'ALL',
  start_date date not null,
  end_date date not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- 9. ENABLE RLS & LEAST-PRIVILEGE GRANTS (service_role manages sensitive writes)
-- =============================================================================

alter table public.profile_views enable row level security;
alter table public.user_notifications enable row level security;
alter table public.github_connections enable row level security;
alter table public.linkedin_connections enable row level security;
alter table public.imported_projects enable row level security;
alter table public.interview_rooms enable row level security;
alter table public.interview_participants enable row level security;
alter table public.interview_invitations enable row level security;
alter table public.interview_messages enable row level security;
alter table public.interview_usage enable row level security;
alter table public.blocked_users enable row level security;
alter table public.connection_requests enable row level security;
alter table public.user_connections enable row level security;
alter table public.followers enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.community_posts enable row level security;
alter table public.post_comments enable row level security;
alter table public.post_likes enable row level security;
alter table public.advertising_campaigns enable row level security;
alter table public.company_profiles enable row level security;
alter table public.company_reviews enable row level security;
alter table public.career_reports enable row level security;
alter table public.cookie_consents enable row level security;
alter table public.privacy_requests enable row level security;
alter table public.support_tickets enable row level security;
alter table public.feedback_submissions enable row level security;
alter table public.moderation_reports enable row level security;
alter table public.admin_roles enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.platform_announcements enable row level security;
alter table public.seasonal_campaigns enable row level security;

-- Public read where intentionally public
drop policy if exists "announcements_public_read" on public.platform_announcements;
create policy "announcements_public_read" on public.platform_announcements
  for select to anon, authenticated using (published = true);

drop policy if exists "seasonal_public_read" on public.seasonal_campaigns;
create policy "seasonal_public_read" on public.seasonal_campaigns
  for select to anon, authenticated using (is_active = true);

drop policy if exists "company_profiles_public_read" on public.company_profiles;
create policy "company_profiles_public_read" on public.company_profiles
  for select to anon, authenticated using (true);

drop policy if exists "company_reviews_public_read" on public.company_reviews;
create policy "company_reviews_public_read" on public.company_reviews
  for select to anon, authenticated using (status = 'published');

drop policy if exists "community_posts_public_read" on public.community_posts;
create policy "community_posts_public_read" on public.community_posts
  for select to anon, authenticated using (status = 'published' and visibility = 'public');

drop policy if exists "user_notifications_owner_read" on public.user_notifications;
create policy "user_notifications_owner_read" on public.user_notifications
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "imported_projects_owner_all" on public.imported_projects;
create policy "imported_projects_owner_all" on public.imported_projects
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "career_reports_owner_read" on public.career_reports;
create policy "career_reports_owner_read" on public.career_reports
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "privacy_requests_owner_read" on public.privacy_requests;
create policy "privacy_requests_owner_read" on public.privacy_requests
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "advertising_owner_read" on public.advertising_campaigns;
create policy "advertising_owner_read" on public.advertising_campaigns
  for select to authenticated using (auth.uid() = owner_user_id or status = 'active');

-- Explicit grants: keep all sensitive/token/admin/moderation tables strictly service_role managed via API routes
revoke all on public.github_connections from anon, authenticated;
revoke all on public.linkedin_connections from anon, authenticated;
revoke all on public.admin_roles from anon, authenticated;
revoke all on public.admin_audit_logs from anon, authenticated;
revoke all on public.interview_invitations from anon, authenticated;

grant select on public.platform_announcements, public.seasonal_campaigns, public.company_profiles, public.company_reviews, public.community_posts to anon, authenticated;
grant select on public.user_notifications, public.career_reports, public.privacy_requests, public.advertising_campaigns to authenticated;
grant select, insert, update, delete on public.imported_projects to authenticated;

grant all on public.profile_views, public.user_notifications, public.github_connections, public.linkedin_connections,
  public.imported_projects, public.interview_rooms, public.interview_participants, public.interview_invitations,
  public.interview_messages, public.interview_usage, public.blocked_users, public.connection_requests,
  public.user_connections, public.followers, public.conversations, public.conversation_members,
  public.messages, public.message_reactions, public.community_posts, public.post_comments, public.post_likes,
  public.advertising_campaigns, public.company_profiles, public.company_reviews, public.career_reports,
  public.cookie_consents, public.privacy_requests, public.support_tickets, public.feedback_submissions,
  public.moderation_reports, public.admin_roles, public.admin_audit_logs, public.platform_announcements,
  public.seasonal_campaigns to service_role;
