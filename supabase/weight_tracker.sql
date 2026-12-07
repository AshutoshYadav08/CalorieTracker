-- Run this once in the Supabase SQL Editor to enable weight tracking.

create table if not exists public.weight_entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  weight_kg numeric(6, 2) not null check (weight_kg > 0 and weight_kg <= 500),
  logged_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists weight_entries_user_logged_at_idx
  on public.weight_entries (user_id, logged_at desc);

create table if not exists public.weight_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  target_weight_kg numeric(6, 2) check (
    target_weight_kg is null or (target_weight_kg > 0 and target_weight_kg <= 500)
  ),
  updated_at timestamptz not null default now()
);

alter table public.weight_entries enable row level security;
alter table public.weight_settings enable row level security;

drop policy if exists "Users manage their own weight entries" on public.weight_entries;
create policy "Users manage their own weight entries"
  on public.weight_entries for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own weight settings" on public.weight_settings;
create policy "Users manage their own weight settings"
  on public.weight_settings for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.weight_entries to authenticated;
grant select, insert, update, delete on table public.weight_settings to authenticated;
