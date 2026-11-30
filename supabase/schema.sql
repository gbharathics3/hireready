-- HireReady Supabase Schema
-- Run this in your Supabase SQL Editor to set up authentication profiles and session history.

create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Practice Sessions (Resume Analysis + 5-Question Mock Interview + Readiness Scorecard)
create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_role text not null,
  job_description text not null,
  resume_snippet text not null,
  ats_score integer not null check (ats_score >= 0 and ats_score <= 100),
  analysis_summary text not null default '',
  matched_skills jsonb not null default '[]'::jsonb,
  missing_keywords jsonb not null default '[]'::jsonb,
  bullet_improvements jsonb not null default '[]'::jsonb,
  questions jsonb not null default '[]'::jsonb,
  answers jsonb not null default '[]'::jsonb,
  readiness_score integer check (readiness_score is null or (readiness_score >= 0 and readiness_score <= 100)),
  readiness_level text,
  readiness_summary text,
  question_evaluations jsonb not null default '[]'::jsonb,
  ai_source text not null default 'gemini',
  status text not null default 'analyzed' check (status in ('analyzed', 'interviewed', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_practice_sessions_user_created
  on public.practice_sessions (user_id, created_at desc);

alter table public.practice_sessions enable row level security;

create policy "Users can read own practice sessions"
  on public.practice_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert own practice sessions"
  on public.practice_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own practice sessions"
  on public.practice_sessions for update
  using (auth.uid() = user_id);

create policy "Users can delete own practice sessions"
  on public.practice_sessions for delete
  using (auth.uid() = user_id);

-- Keep updated_at current on row modification
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists practice_sessions_updated_at on public.practice_sessions;
create trigger practice_sessions_updated_at
  before update on public.practice_sessions
  for each row execute procedure public.set_updated_at();
