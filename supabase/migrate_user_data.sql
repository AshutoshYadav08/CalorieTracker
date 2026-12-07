-- Run after schema.sql when upgrading from the previous public.user_data JSON table.
-- This copies legacy rows into the new tables and leaves user_data untouched as a backup.
do $migration$
begin
  if to_regclass('public.user_data') is not null then
    execute $sql$
      insert into public.daily_logs (user_id, log_date, meals, updated_at)
      select
        legacy.user_id,
        (meal.value ->> 'dateKey')::date,
        jsonb_agg(meal.value order by meal.value ->> 'loggedAt'),
        max(legacy.updated_at)
      from public.user_data as legacy
      cross join lateral jsonb_array_elements(
        case
          when jsonb_typeof(legacy.data -> 'meals') = 'array' then legacy.data -> 'meals'
          else '[]'::jsonb
        end
      ) as meal(value)
      where meal.value ? 'dateKey'
      group by legacy.user_id, (meal.value ->> 'dateKey')::date
      on conflict (user_id, log_date) do nothing
    $sql$;

    execute $sql$
      insert into public.saved_meals (user_id, id, items, created_at)
      select
        legacy.user_id,
        saved.value ->> 'id',
        coalesce(saved.value -> 'items', '[]'::jsonb),
        coalesce(nullif(saved.value ->> 'createdAt', '')::timestamptz, now())
      from public.user_data as legacy
      cross join lateral jsonb_array_elements(
        case
          when jsonb_typeof(legacy.data -> 'savedMeals') = 'array' then legacy.data -> 'savedMeals'
          else '[]'::jsonb
        end
      ) as saved(value)
      where saved.value ? 'id'
      on conflict (user_id, id) do nothing
    $sql$;

    execute $sql$
      insert into public.user_settings (
        user_id, daily_calories, carbs_percent, protein_percent, fat_percent
      )
      select
        legacy.user_id,
        coalesce(nullif(legacy.data #>> '{goals,calories}', '')::numeric, 1800),
        coalesce(nullif(legacy.data #>> '{goals,carbsPercent}', '')::numeric, 45),
        coalesce(nullif(legacy.data #>> '{goals,proteinPercent}', '')::numeric, 30),
        coalesce(nullif(legacy.data #>> '{goals,fatPercent}', '')::numeric, 25)
      from public.user_data as legacy
      on conflict (user_id) do nothing
    $sql$;
  end if;
end
$migration$;
