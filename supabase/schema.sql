-- Run this in the Supabase SQL Editor to create the per-user nutrition tables.

create table if not exists public.daily_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  meals jsonb not null default '[]'::jsonb check (jsonb_typeof(meals) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (user_id, log_date)
);

create table if not exists public.saved_meals (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  daily_calories numeric not null default 1800,
  carbs_percent numeric not null default 45,
  protein_percent numeric not null default 30,
  fat_percent numeric not null default 25,
  updated_at timestamptz not null default now()
);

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

alter table public.daily_logs enable row level security;
alter table public.saved_meals enable row level security;
alter table public.user_settings enable row level security;
alter table public.weight_entries enable row level security;
alter table public.weight_settings enable row level security;

drop policy if exists "Users manage their own daily logs" on public.daily_logs;
create policy "Users manage their own daily logs"
  on public.daily_logs for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own saved meals" on public.saved_meals;
create policy "Users manage their own saved meals"
  on public.saved_meals for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage their own settings" on public.user_settings;
create policy "Users manage their own settings"
  on public.user_settings for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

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
grant select, insert, update on table public.daily_logs to authenticated;
grant select, insert, update, delete on table public.saved_meals to authenticated;
grant select, insert, update on table public.user_settings to authenticated;
grant select, insert, update, delete on table public.weight_entries to authenticated;
grant select, insert, update, delete on table public.weight_settings to authenticated;
