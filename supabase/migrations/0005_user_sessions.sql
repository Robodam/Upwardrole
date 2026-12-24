-- UpwardRole Migration 0005: Secure Server-Managed User Sessions & 10-Minute Inactivity Timeout
-- Stores SHA-256 hashes of opaque session tokens — NEVER raw session tokens.

create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_token_hash text not null unique,
  mfa_verified boolean not null default false,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  ip_hint text,
  user_agent text
);

create index if not exists idx_user_sessions_user_id
  on public.user_sessions (user_id);

create index if not exists idx_user_sessions_expires_at
  on public.user_sessions (expires_at);

create index if not exists idx_user_sessions_active_lookup
  on public.user_sessions (session_token_hash, expires_at)
  where revoked_at is null;

alter table public.user_sessions enable row level security;

-- Least privilege: NO direct client read/write policies on user_sessions.
-- Managed strictly server-side via service_role.
revoke all on public.user_sessions from anon, authenticated;
grant all on public.user_sessions to service_role;
