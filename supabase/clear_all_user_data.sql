-- Run in the Supabase SQL Editor to remove all app data for every user.
-- This preserves auth.users and Supabase project configuration.
begin;

truncate table
  public.daily_logs,
  public.saved_meals,
  public.user_settings,
  public.weight_entries,
  public.weight_settings;

-- Older installations may still have the pre-migration JSON table.
do $$
begin
  if to_regclass('public.user_data') is not null then
    execute 'truncate table public.user_data';
  end if;
end;
$$;

commit;
