-- UpwardRole Migration 0009: v2.2 Career Profile Delete Audit, Feature Feedback Intelligence,
-- Seasonal Christmas Campaign, GIF/Meme Metadata & Per-User Unread Message Cursors.
-- Safe to run multiple times (idempotent).

-- =============================================================================
-- 1. FEEDBACK SUBMISSIONS: Feature-level rating metadata & review workflow
-- =============================================================================
alter table public.feedback_submissions
  add column if not exists interaction_event text,
  add column if not exists app_version text default '2.2.0',
  add column if not exists platform text default 'web',
  add column if not exists status text not null default 'new'
    check (status in ('new', 'reviewed', 'actioned')),
  add column if not exists admin_note text,
  add column if not exists reviewed_by_user_id uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

create index if not exists idx_feedback_feature_created
  on public.feedback_submissions (feature_area, created_at desc);

create index if not exists idx_feedback_rating_created
  on public.feedback_submissions (rating, created_at desc);

-- Allow 1–5 star ratings without requiring a long written comment
alter table public.feedback_submissions
  alter column comment set default '';

-- =============================================================================
-- 2. FEEDBACK PROMPT COOLDOWNS, INTELLIGENCE REPORTS & EXPORT AUDIT LOG
-- =============================================================================
create table if not exists public.feedback_prompt_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature_key text not null,
  outcome text not null check (outcome in ('shown', 'dismissed', 'submitted')),
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_prompt_user_feature
  on public.feedback_prompt_events (user_id, feature_key, created_at desc);

create table if not exists public.feedback_reports (
  id uuid primary key default gen_random_uuid(),
  period_type text not null check (period_type in ('weekly', 'monthly', 'custom')),
  period_start date not null,
  period_end date not null,
  metrics jsonb not null default '{}'::jsonb,
  summary text not null,
  themes jsonb not null default '[]'::jsonb,
  recommendations jsonb not null default '[]'::jsonb,
  sample_size integer not null default 0,
  generation_status text not null default 'completed'
    check (generation_status in ('completed', 'insufficient_data', 'failed')),
  created_by_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback_exports (
  id uuid primary key default gen_random_uuid(),
  requested_by_user_id uuid not null references auth.users(id) on delete cascade,
  format text not null check (format in ('csv', 'xlsx')),
  period_label text not null,
  filters jsonb not null default '{}'::jsonb,
  row_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.feedback_prompt_events enable row level security;
alter table public.feedback_reports enable row level security;
alter table public.feedback_exports enable row level security;

revoke all on public.feedback_prompt_events from anon, authenticated;
revoke all on public.feedback_reports from anon, authenticated;
revoke all on public.feedback_exports from anon, authenticated;

-- =============================================================================
-- 3. MESSAGES: GIF / Meme Metadata & Per-User Unread Cursor
-- =============================================================================
alter table public.messages
  add column if not exists media_source text not null default 'upload'
    check (media_source in ('upload', 'giphy', 'tenor', 'external')),
  add column if not exists is_gif boolean not null default false,
  add column if not exists media_alt text;

alter table public.conversation_members
  add column if not exists last_read_message_id uuid,
  add column if not exists marked_unread_at timestamptz;

-- =============================================================================
-- 4. SEASONAL CHRISTMAS CAMPAIGN CONFIG (Admin-Controlled, Auto-Expiring)
-- =============================================================================
insert into public.platform_settings (key, value, description) values
  (
    'christmas_campaign',
    '{"enabled": true, "showHat": true, "showSnowfall": true, "startDate": "2026-12-01", "endDate": "2027-01-06", "label": "Season''s Greetings"}'::jsonb,
    'Temporary Christmas hat logo & subtle snowfall campaign schedule'
  )
on conflict (key) do nothing;
