-- UpwardRole Migration 0008: v2.1 Admin Governance, Veto Queue, Account Status,
-- Content Controls, Regional Preferences, Stickers & In-Chat Audio/Video Calls.
-- Safe to run multiple times (idempotent).

-- =============================================================================
-- 1. PROFILES: Account Status, Content Controls & Regional Preferences
-- =============================================================================
alter table public.profiles
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active', 'suspended', 'blocked', 'banned')),
  add column if not exists status_reason text,
  add column if not exists status_expires_at timestamptz,
  add column if not exists allow_likes text not null default 'everyone'
    check (allow_likes in ('everyone', 'connections', 'nobody')),
  add column if not exists allow_comments text not null default 'everyone'
    check (allow_comments in ('everyone', 'connections', 'nobody')),
  add column if not exists allow_reshares text not null default 'everyone'
    check (allow_reshares in ('everyone', 'connections', 'nobody')),
  add column if not exists allow_messages_from text not null default 'everyone'
    check (allow_messages_from in ('everyone', 'connections')),
  add column if not exists allow_calls_from text not null default 'everyone'
    check (allow_calls_from in ('everyone', 'connections', 'nobody')),
  add column if not exists preferred_currency text not null default 'GBP',
  add column if not exists preferred_timezone text not null default 'Europe/London',
  add column if not exists date_format text not null default 'DD/MM/YYYY',
  add column if not exists time_format text not null default '24h'
    check (time_format in ('12h', '24h')),
  add column if not exists measurement_unit text not null default 'metric'
    check (measurement_unit in ('metric', 'imperial')),
  add column if not exists preferred_job_locations text[] not null default '{}',
  add column if not exists remote_preference text not null default 'any'
    check (remote_preference in ('any', 'remote', 'hybrid', 'onsite'));

-- =============================================================================
-- 2. ADMIN ROLES: Full 6-Role Hierarchy
-- =============================================================================
alter table public.admin_roles drop constraint if exists admin_roles_role_check;
alter table public.admin_roles
  add constraint admin_roles_role_check
  check (role in (
    'super_admin',
    'admin',
    'moderator',
    'support',
    'content_manager',
    'marketing_manager'
  ));

alter table public.admin_roles
  add column if not exists reason text;

-- =============================================================================
-- 3. ADMIN AUDIT LOGS: Reason Column & Append-Only Protection
-- =============================================================================
alter table public.admin_audit_logs
  add column if not exists reason text,
  add column if not exists request_id text;

create or replace function public.protect_admin_audit_logs()
returns trigger
language plpgsql
as $$
begin
  if TG_OP = 'DELETE' then
    raise exception 'admin_audit_logs is append-only and cannot be deleted';
  end if;
  if TG_OP = 'UPDATE' then
    -- Only allow setting reverted_at once on a reversible action
    if (NEW.reverted_at is distinct from OLD.reverted_at)
       and OLD.reverted_at is null
       and OLD.reversible = true
       and NEW.actor_user_id = OLD.actor_user_id
       and NEW.action_type = OLD.action_type
       and NEW.target_type = OLD.target_type then
      return NEW;
    end if;
    raise exception 'admin_audit_logs is append-only and cannot be modified';
  end if;
  return NEW;
end;
$$;

drop trigger if exists trg_protect_admin_audit_logs on public.admin_audit_logs;
create trigger trg_protect_admin_audit_logs
  before update or delete on public.admin_audit_logs
  for each row execute function public.protect_admin_audit_logs();

-- =============================================================================
-- 4. SUPER ADMIN VETO / APPROVAL GATE QUEUE
-- =============================================================================
create table if not exists public.admin_pending_actions (
  id uuid primary key default gen_random_uuid(),
  requested_by_user_id uuid not null references auth.users(id) on delete cascade,
  requested_by_role text not null,
  action_type text not null,
  target_type text not null,
  target_id text,
  proposed_payload jsonb not null default '{}'::jsonb,
  reason text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'vetoed', 'executed')),
  decided_by_user_id uuid references auth.users(id) on delete set null,
  decision_reason text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_pending_actions_status
  on public.admin_pending_actions (status, created_at desc);

alter table public.admin_pending_actions enable row level security;

-- =============================================================================
-- 5. PLATFORM SETTINGS / FEATURE FLAGS
-- =============================================================================
create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  description text,
  updated_by_user_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

insert into public.platform_settings (key, value, description) values
  ('feature_flags', '{"communityEnabled": true, "callsEnabled": true, "stickersEnabled": true, "adsEnabled": true, "maintenanceMode": false}'::jsonb, 'Global platform feature toggles'),
  ('moderation_policy', '{"requireVetoForRoleChanges": true, "requireVetoForBans": true, "maxFreeAds": 2}'::jsonb, 'Moderation & governance policy configuration')
on conflict (key) do nothing;

-- =============================================================================
-- 6. COMMUNITY POSTS: Soft-Delete, Hide & Admin Edit Metadata
-- =============================================================================
alter table public.community_posts
  add column if not exists is_hidden boolean not null default false,
  add column if not exists deleted_at timestamptz,
  add column if not exists edited_by_admin boolean not null default false;

-- =============================================================================
-- 7. MESSAGES: Stickers & Call Event Entries
-- =============================================================================
alter table public.messages
  add column if not exists sticker_id text,
  add column if not exists message_type text not null default 'text'
    check (message_type in ('text', 'sticker', 'call_event'));

-- =============================================================================
-- 8. IN-CHAT AUDIO & VIDEO CALLS (1:1 & GROUP)
-- =============================================================================
create table if not exists public.chat_calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_user_id uuid not null references auth.users(id) on delete cascade,
  call_type text not null check (call_type in ('audio', 'video')),
  status text not null default 'ringing'
    check (status in ('ringing', 'active', 'declined', 'missed', 'ended')),
  max_participants integer not null default 2 check (max_participants >= 2 and max_participants <= 25),
  provider text not null default 'webrtc',
  room_url text,
  recording_enabled boolean not null default false,
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_calls_conv_created
  on public.chat_calls (conversation_id, created_at desc);

create table if not exists public.chat_call_participants (
  call_id uuid not null references public.chat_calls(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'invited'
    check (status in ('invited', 'accepted', 'declined', 'left')),
  recording_consent boolean not null default false,
  joined_at timestamptz,
  left_at timestamptz,
  primary key (call_id, user_id)
);

alter table public.chat_calls enable row level security;
alter table public.chat_call_participants enable row level security;

-- Lock sensitive admin tables strictly to service_role (never expose to anon/authenticated)
revoke all on public.admin_pending_actions from anon, authenticated;
revoke all on public.platform_settings from anon, authenticated;
revoke all on public.chat_calls from anon, authenticated;
revoke all on public.chat_call_participants from anon, authenticated;
