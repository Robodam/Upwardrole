-- UpwardRole Migration 0010: v2.3 Presence, Manual Availability Status & Help Helpfulness
-- Safe to run multiple times (idempotent).

alter table public.profiles
  add column if not exists availability_status text not null default 'active'
    check (availability_status in ('active', 'busy', 'out_of_office', 'offline')),
  add column if not exists availability_until timestamptz,
  add column if not exists last_seen_at timestamptz default now(),
  add column if not exists show_presence boolean not null default true;

create index if not exists idx_profiles_last_seen
  on public.profiles (last_seen_at desc);

create table if not exists public.help_article_votes (
  id uuid primary key default gen_random_uuid(),
  article_slug text not null,
  user_id uuid references auth.users(id) on delete set null,
  helpful boolean not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_help_votes_slug
  on public.help_article_votes (article_slug, helpful);

alter table public.help_article_votes enable row level security;
revoke all on public.help_article_votes from anon, authenticated;
