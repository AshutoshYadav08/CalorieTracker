import AsyncStorage from '@react-native-async-storage/async-storage';

import { enqueueCloudSync, flushCloudSync, hasPendingCloudSync } from '@/services/cloudSync';
import { supabase } from '@/services/supabase';
import type { DailyGoals, FoodItem, MealAnalysis, MealEntry, MealStatus, SavedMeal } from '@/types/nutrition';
import { getMealSignature, sumFoodItems } from '@/utils/nutrition';

const STORAGE_KEYS = {
  MEALS: 'calorie_tracker:v1:meals',
  SAVED_MEALS: 'calorie_tracker:v1:saved_meals',
  GOALS: 'calorie_tracker:v1:goals',
  SEEDED: 'calorie_tracker:v1:seeded',
  SYNCED: 'calorie_tracker:v1:cloud_initialized',
} as const;

const SEED_VERSION = '2';
const DEFAULT_MEAL_IDS = new Set([
  'meal_today_consumed_1',
  'meal_today_consumed_2',
  'meal_today_consumed_3',
  'meal_today_planned_1',
  'meal_today_planned_2',
  'meal_yesterday_1',
  'meal_earlier_dal',
  'meal_earlier_soy',
]);

function withoutDefaultMeals(meals: MealEntry[]): MealEntry[] {
  return meals.filter((meal) => !DEFAULT_MEAL_IDS.has(meal.id));
}

const DEFAULT_GOALS: DailyGoals = {
  calories: 1800,
  carbsPercent: 45,
  proteinPercent: 30,
  fatPercent: 25,
};

let activeUserId: string | null = null;
let activation: Promise<void> | null = null;

function storageKey(key: string): string {
  return activeUserId ? `calorie_tracker:user:${activeUserId}:${key}` : key;
}

interface NutritionSnapshot {
  meals: MealEntry[];
  savedMeals: SavedMeal[];
  goals: DailyGoals;
}

async function readCloudSnapshot(userId: string): Promise<NutritionSnapshot | null> {
  const client = supabase;
  if (!client) return null;
  const [logsResult, savedResult, settingsResult] = await Promise.all([
    client.from('daily_logs').select('log_date, meals').eq('user_id', userId),
    client.from('saved_meals').select('id, items, created_at').eq('user_id', userId),
    client
      .from('user_settings')
      .select('daily_calories, carbs_percent, protein_percent, fat_percent')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);
  if (logsResult.error) throw logsResult.error;
  if (savedResult.error) throw savedResult.error;
  if (settingsResult.error) throw settingsResult.error;

  const hasRemoteData =
    (logsResult.data?.length ?? 0) > 0 ||
    (savedResult.data?.length ?? 0) > 0 ||
    settingsResult.data !== null;
  if (!hasRemoteData) return null;

  const cleanedRows = (logsResult.data ?? []).map((row) => ({
    ...row,
    meals: withoutDefaultMeals(row.meals as MealEntry[]),
  }));
  const changedRows = cleanedRows.filter(
    (row, index) => row.meals.length !== (logsResult.data?.[index].meals as MealEntry[]).length
  );
  if (changedRows.length > 0) {
    const cleanupResults = await Promise.all(
      changedRows.map((row) =>
        row.meals.length > 0
          ? client
              .from('daily_logs')
              .update({ meals: row.meals, updated_at: new Date().toISOString() })
              .eq('user_id', userId)
              .eq('log_date', row.log_date)
          : client
              .from('daily_logs')
              .delete()
              .eq('user_id', userId)
              .eq('log_date', row.log_date)
      )
    );
    const cleanupError = cleanupResults.find((result) => result.error)?.error;
    if (cleanupError) throw cleanupError;
  }
  const meals = cleanedRows.flatMap((row) =>
    row.meals.map((meal) => ({ ...meal, dateKey: row.log_date }))
  );
  const savedMeals = (savedResult.data ?? []).map((row) => ({
    id: row.id,
    items: row.items as FoodItem[],
    createdAt: row.created_at,
  }));
  const settings = settingsResult.data;
  const goals: DailyGoals = settings
    ? {
        calories: Number(settings.daily_calories),
        carbsPercent: Number(settings.carbs_percent),
        proteinPercent: Number(settings.protein_percent),
        fatPercent: Number(settings.fat_percent),
      }
    : DEFAULT_GOALS;

  return { meals, savedMeals, goals };
}

async function getLocalSnapshot(userId = activeUserId): Promise<NutritionSnapshot> {
  const keyForUser = (key: string) => (userId ? `calorie_tracker:user:${userId}:${key}` : key);
  const [meals, savedMeals, goals] = await Promise.all([
    AsyncStorage.getItem(keyForUser(STORAGE_KEYS.MEALS)),
    AsyncStorage.getItem(keyForUser(STORAGE_KEYS.SAVED_MEALS)),
    AsyncStorage.getItem(keyForUser(STORAGE_KEYS.GOALS)),
  ]);
  return {
    meals: meals ? withoutDefaultMeals(JSON.parse(meals) as MealEntry[]) : [],
    savedMeals: savedMeals ? JSON.parse(savedMeals) : buildDefaultSavedMeals(),
    goals: goals ? JSON.parse(goals) : DEFAULT_GOALS,
  };
}

async function persistAllCloudData(userId: string, snapshot: NutritionSnapshot): Promise<void> {
  if (!supabase) return;
  const groupedMeals = new Map<string, MealEntry[]>();
  for (const meal of snapshot.meals) {
    groupedMeals.set(meal.dateKey, [...(groupedMeals.get(meal.dateKey) ?? []), meal]);
  }
  await Promise.all([
    ...[...groupedMeals.entries()].map(([dateKey, meals]) =>
      enqueueCloudSync({ userId, type: 'nutrition-day', dateKey, meals })
    ),
    ...snapshot.savedMeals.map((meal) =>
      enqueueCloudSync({ userId, type: 'saved-meal-upsert', meal })
    ),
    enqueueCloudSync({ userId, type: 'nutrition-goals', goals: snapshot.goals }),
  ]);
}

async function persistCloudDay(dateKey: string, meals: MealEntry[]): Promise<void> {
  if (!supabase || !activeUserId) return;
  await enqueueCloudSync({ userId: activeUserId, type: 'nutrition-day', dateKey, meals });
}

async function persistCloudGoals(goals: DailyGoals): Promise<void> {
  if (!supabase || !activeUserId) return;
  await enqueueCloudSync({ userId: activeUserId, type: 'nutrition-goals', goals });
}

async function persistCloudSavedMeal(meal: SavedMeal): Promise<void> {
  if (!supabase || !activeUserId) return;
  await enqueueCloudSync({ userId: activeUserId, type: 'saved-meal-upsert', meal });
}

async function deleteCloudSavedMeals(savedIds: string[]): Promise<void> {
  if (!supabase || !activeUserId || savedIds.length === 0) return;
  await enqueueCloudSync({ userId: activeUserId, type: 'saved-meal-delete', savedIds });
}

async function importSnapshot(snapshot: NutritionSnapshot, userId = activeUserId): Promise<void> {
  const importKey = (key: string) => userId ? `calorie_tracker:user:${userId}:${key}` : key;
  const entries: [string, unknown][] = [
    [STORAGE_KEYS.MEALS, snapshot.meals],
    [STORAGE_KEYS.SAVED_MEALS, snapshot.savedMeals],
    [STORAGE_KEYS.GOALS, snapshot.goals],
  ];
  await Promise.all(
    entries.map(([key, value]) => AsyncStorage.setItem(importKey(key), JSON.stringify(value)))
  );
  await AsyncStorage.setItem(importKey(STORAGE_KEYS.SEEDED), SEED_VERSION);
}

function mergeSnapshots(local: NutritionSnapshot, remote: NutritionSnapshot): NutritionSnapshot {
  const mealsById = new Map<string, MealEntry>();
  remote.meals.forEach((meal) => mealsById.set(meal.id, meal));
  local.meals.forEach((meal) => mealsById.set(meal.id, meal));

  const savedById = new Map<string, SavedMeal>();
  remote.savedMeals.forEach((meal) => savedById.set(meal.id, meal));
  local.savedMeals.forEach((meal) => savedById.set(meal.id, meal));

  const localHasCustomGoals = JSON.stringify(local.goals) !== JSON.stringify(DEFAULT_GOALS);
  return {
    meals: [...mealsById.values()],
    savedMeals: [...savedById.values()],
    goals: localHasCustomGoals ? local.goals : remote.goals,
  };
}

let accountSync: Promise<void> | null = null;

async function synchronizeAccount(userId: string): Promise<void> {
  if (!supabase) return;
  if (accountSync) await accountSync;
  accountSync = (async () => {
    await flushCloudSync(userId);
    if (await hasPendingCloudSync(userId)) return;

    let remote: NutritionSnapshot | null;
    try {
      remote = await readCloudSnapshot(userId);
    } catch (error) {
      console.warn('Nutrition sync will retry when the app is online:', error);
      return;
    }

    const local = await getLocalSnapshot(userId);
    const syncedKey = `calorie_tracker:user:${userId}:${STORAGE_KEYS.SYNCED}`;
    const alreadySynced = await AsyncStorage.getItem(syncedKey);

    if (remote && alreadySynced === '1') {
      await importSnapshot(remote, userId);
      return;
    }

    const snapshot = remote ? mergeSnapshots(local, remote) : local;
    await importSnapshot(snapshot, userId);
    await persistAllCloudData(userId, snapshot);
    await flushCloudSync(userId);
    if (!(await hasPendingCloudSync(userId))) {
      await AsyncStorage.setItem(syncedKey, '1');
    }
  })();
  try {
    await accountSync;
  } catch (error) {
    console.warn('Nutrition sync will retry when the app is online:', error);
  } finally {
    accountSync = null;
  }
}

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildDefaultSavedMeals(): SavedMeal[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'saved_paneer_roti',
      createdAt: now,
      items: [
        {
          id: 'item_paneer_1',
          name: 'Paneer (200 g)',
          calories: 520,
          carbs: 8,
          protein: 37,
          fat: 40,
        },
        {
          id: 'item_roti_1',
          name: 'Roti (2 rotis)',
          calories: 240,
          carbs: 40,
          protein: 6,
          fat: 6,
        },
      ],
    },
    {
      id: 'saved_soy_protein',
      createdAt: now,
      items: [
        {
          id: 'item_soy_1',
          name: 'Nutrabox Soy Protein Chocolate (1 scoop)',
          calories: 133,
          carbs: 2.8,
          protein: 30,
          fat: 0.2,
        },
      ],
    },
    {
      id: 'saved_dal_bowl',
      createdAt: now,
      items: [
        {
          id: 'item_dal_1',
          name: 'Dal (1 bowl)',
          calories: 180,
          carbs: 25,
          protein: 10,
          fat: 3,
        },
      ],
    },
  ];
}

const PROTOTYPE_FOOD_CATALOG: (Omit<FoodItem, 'id'> & { keywords: string[] })[] = [
  {
    keywords: ['paneer'],
    name: 'Paneer (200 g)',
    calories: 520,
    carbs: 8,
    protein: 37,
    fat: 40,
  },
  {
    keywords: ['roti', 'chapati'],
    name: 'Roti (2 rotis)',
    calories: 240,
    carbs: 40,
    protein: 6,
    fat: 6,
  },
  {
    keywords: ['soy', 'protein', 'shake', 'nutrabox'],
    name: 'Nutrabox Soy Protein Chocolate (1 scoop)',
    calories: 133,
    carbs: 2.8,
    protein: 30,
    fat: 0.2,
  },
  {
    keywords: ['dal', 'lentil'],
    name: 'Dal (1 bowl)',
    calories: 180,
    carbs: 25,
    protein: 10,
    fat: 3,
  },
  {
    keywords: ['egg', 'eggs'],
    name: 'Boiled Eggs (2 eggs)',
    calories: 155,
    carbs: 1.1,
    protein: 13,
    fat: 11,
  },
  {
    keywords: ['banana'],
    name: 'Banana (1 medium)',
    calories: 105,
    carbs: 27,
    protein: 1.3,
    fat: 0.4,
  },
  {
    keywords: ['rice'],
    name: 'Steamed Rice (1 cup)',
    calories: 205,
    carbs: 45,
    protein: 4.3,
    fat: 0.4,
  },
  {
    keywords: ['oats', 'oatmeal'],
    name: 'Oats & Milk (1 bowl)',
    calories: 260,
    carbs: 42,
    protein: 11,
    fat: 5,
  },
  {
    keywords: ['chicken'],
    name: 'Grilled Chicken Breast (150 g)',
    calories: 248,
    carbs: 0,
    protein: 46,
    fat: 5.4,
  },
];

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(key));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(storageKey(key), JSON.stringify(value));
}

async function ensureSeeded(): Promise<void> {
  const seeded = await AsyncStorage.getItem(storageKey(STORAGE_KEYS.SEEDED));
  if (seeded === SEED_VERSION) return;

  if (seeded === '1') {
    const currentMeals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    await writeJson(STORAGE_KEYS.MEALS, withoutDefaultMeals(currentMeals));
    await AsyncStorage.setItem(storageKey(STORAGE_KEYS.SEEDED), SEED_VERSION);
    return;
  }

  await Promise.all([
    writeJson(STORAGE_KEYS.GOALS, DEFAULT_GOALS),
    writeJson(STORAGE_KEYS.SAVED_MEALS, buildDefaultSavedMeals()),
    writeJson(STORAGE_KEYS.MEALS, []),
    AsyncStorage.setItem(storageKey(STORAGE_KEYS.SEEDED), SEED_VERSION),
  ]);
}

function buildFoodItemFromQuery(query: string): FoodItem {
  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();

  const matched = PROTOTYPE_FOOD_CATALOG.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw))
  );
  if (matched) {
    return {
      id: createId('food'),
      name: trimmed.length > 0 ? matched.name : matched.name,
      calories: matched.calories,
      carbs: matched.carbs,
      protein: matched.protein,
      fat: matched.fat,
    };
  }

  const calorieMatch = trimmed.match(/(\d{2,4})\s*(?:kcal|cal|calories)?$/i);
  const calories = calorieMatch ? Math.min(3000, Math.max(10, Number(calorieMatch[1]))) : 200;
  const cleanName = calorieMatch
    ? trimmed.slice(0, calorieMatch.index).trim() || trimmed
    : trimmed;

  return {
    id: createId('food'),
    name: cleanName,
    calories,
    carbs: Math.round((calories * 0.45) / 4),
    protein: Math.round((calories * 0.3) / 4),
    fat: Math.round((calories * 0.25) / 9),
  };
}

function buildFoodItemsFromQuery(query: string): FoodItem[] {
  const parts = query
    .split(/,|\+|\band\b/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    return [buildFoodItemFromQuery(query)];
  }
  return parts.map(buildFoodItemFromQuery);
}

export const nutritionApi = {
  async activateAccount(userId: string | null): Promise<void> {
    if (activation) await activation;
    if (userId === activeUserId) return;
    activation = (async () => {
      activeUserId = userId;
      if (!userId || !supabase) {
        await ensureSeeded();
        return;
      }

      const accountSeeded = await AsyncStorage.getItem(storageKey(STORAGE_KEYS.SEEDED));
      if (!accountSeeded) {
        activeUserId = null;
        const guestSeeded = await AsyncStorage.getItem(storageKey(STORAGE_KEYS.SEEDED));
        const guestSnapshot = guestSeeded ? await getLocalSnapshot(null) : null;
        activeUserId = userId;
        if (guestSnapshot) await importSnapshot(guestSnapshot);
        else await ensureSeeded();
      }
    })();
    try {
      await activation;
    } finally {
      activation = null;
    }
  },

  async syncAccount(): Promise<void> {
    if (activeUserId) await synchronizeAccount(activeUserId);
  },

  async getDailyGoals(): Promise<DailyGoals> {
    await ensureSeeded();
    return readJson<DailyGoals>(STORAGE_KEYS.GOALS, DEFAULT_GOALS);
  },

  async updateDailyGoals(goals: DailyGoals): Promise<DailyGoals> {
    await ensureSeeded();
    await writeJson(STORAGE_KEYS.GOALS, goals);
    await persistCloudGoals(goals);
    return goals;
  },

  async getMealsByDate(dateKey: string): Promise<MealEntry[]> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    return meals
      .filter((meal) => meal.dateKey === dateKey)
      .sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());
  },

  async getMealsByDateRange(startDate: string, endDate: string): Promise<MealEntry[]> {
    await ensureSeeded();
    const meals = withoutDefaultMeals(await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []));
    return meals
      .filter((meal) => meal.dateKey >= startDate && meal.dateKey <= endDate)
      .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  },

  async getConsumedCaloriesByDateRange(
    startDate: string,
    endDate: string
  ): Promise<Record<string, number | null>> {
    await ensureSeeded();
    const totals: Record<string, number | null> = {};
    const start = new Date(`${startDate}T12:00:00`);
    const end = new Date(`${endDate}T12:00:00`);
    for (const date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
      const dateKey = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
      ].join('-');
      totals[dateKey] = null;
    }

    const entries = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);

    for (const entry of entries) {
      if (!(entry.dateKey in totals)) continue;
      if (totals[entry.dateKey] === null) totals[entry.dateKey] = 0;
      if (entry.status === 'consumed') {
        const portion = Math.min(100, Math.max(1, entry.portionPercent ?? 100)) / 100;
        totals[entry.dateKey] = (totals[entry.dateKey] ?? 0) + sumFoodItems(entry.items).calories * portion;
      }
    }
    return totals;
  },

  async getSavedMeals(): Promise<SavedMeal[]> {
    await ensureSeeded();
    return readJson<SavedMeal[]>(STORAGE_KEYS.SAVED_MEALS, []);
  },

  async getEarlierMeals(excludeDateKey?: string): Promise<MealEntry[]> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    const filtered = meals.filter(
      (meal) => meal.status === 'consumed' && (!excludeDateKey || meal.dateKey !== excludeDateKey)
    );
    return filtered.sort(
      (a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime()
    );
  },

  async addMealEntry(params: {
    dateKey: string;
    status: MealStatus;
    items: FoodItem[];
  }): Promise<MealEntry> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    const clonedItems: FoodItem[] = params.items.map((item) => ({
      ...item,
      id: createId('food'),
    }));

    const newEntry: MealEntry = {
      id: createId('meal'),
      dateKey: params.dateKey,
      status: params.status,
      items: clonedItems,
      loggedAt: new Date().toISOString(),
    };

    const nextMeals = [newEntry, ...meals];
    await writeJson(STORAGE_KEYS.MEALS, nextMeals);
    await persistCloudDay(
      params.dateKey,
      nextMeals.filter((meal) => meal.dateKey === params.dateKey)
    );
    return newEntry;
  },

  async addQuickMealByQuery(params: {
    query: string;
    dateKey: string;
    status: MealStatus;
  }): Promise<MealEntry> {
    const items = buildFoodItemsFromQuery(params.query);
    return this.addMealEntry({
      dateKey: params.dateKey,
      status: params.status,
      items,
    });
  },

  async analyzeMealQuery(query: string): Promise<MealAnalysis> {
    if (!supabase) {
      throw new Error('Supabase is not configured. Add the Supabase URL and anon key first.');
    }
    const { data, error } = await supabase.functions.invoke('analyze-meal', {
      body: { query },
    });
    if (error) throw new Error(error.message || 'Could not analyze this meal.');
    if (!data || !Array.isArray(data.foods)) {
      throw new Error('The meal analysis returned an invalid response. Please try again.');
    }
    const items = data.foods.map((food: Omit<FoodItem, 'id'>) => ({
      ...food,
      id: createId('food'),
    })) as FoodItem[];
    return { items, error: typeof data.error === 'string' ? data.error : null };
  },

  async getMealById(entryId: string): Promise<MealEntry | null> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    return meals.find((meal) => meal.id === entryId) ?? null;
  },

  async updateMealItems(entryId: string, items: FoodItem[]): Promise<MealEntry | null> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    const nextMeals = meals.map((meal) =>
      meal.id === entryId
        ? { ...meal, items: items.map((item) => ({ ...item })) }
        : meal
    );

    await writeJson(STORAGE_KEYS.MEALS, nextMeals);
    const updatedMeal = nextMeals.find((meal) => meal.id === entryId) ?? null;
    if (updatedMeal) {
      await persistCloudDay(
        updatedMeal.dateKey,
        nextMeals.filter((meal) => meal.dateKey === updatedMeal.dateKey)
      );
    }
    return updatedMeal;
  },

  async updateMealFromQuery(entryId: string, query: string): Promise<MealEntry | null> {
    const items = buildFoodItemsFromQuery(query);
    return this.updateMealItems(entryId, items);
  },

  async updateMealName(entryId: string, name: string): Promise<MealEntry | null> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    const nextMeals = meals.map((meal) =>
      meal.id === entryId ? { ...meal, name: name.trim() } : meal
    );
    await writeJson(STORAGE_KEYS.MEALS, nextMeals);
    const updatedMeal = nextMeals.find((meal) => meal.id === entryId) ?? null;
    if (updatedMeal) {
      await persistCloudDay(
        updatedMeal.dateKey,
        nextMeals.filter((meal) => meal.dateKey === updatedMeal.dateKey)
      );
    }
    return updatedMeal;
  },

  async updateMealTime(entryId: string, time: Date): Promise<MealEntry | null> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    const nextMeals = meals.map((meal) => {
      if (meal.id !== entryId) return meal;
      const loggedAt = new Date(meal.loggedAt);
      loggedAt.setHours(time.getHours(), time.getMinutes(), 0, 0);
      return { ...meal, loggedAt: loggedAt.toISOString() };
    });
    await writeJson(STORAGE_KEYS.MEALS, nextMeals);
    const updatedMeal = nextMeals.find((meal) => meal.id === entryId) ?? null;
    if (updatedMeal) {
      await persistCloudDay(
        updatedMeal.dateKey,
        nextMeals.filter((meal) => meal.dateKey === updatedMeal.dateKey)
      );
    }
    return updatedMeal;
  },

  async updateMealPortion(entryId: string, portionPercent: number): Promise<MealEntry | null> {
    await ensureSeeded();
    const safePortion = Math.min(100, Math.max(1, Math.round(portionPercent)));
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    const nextMeals = meals.map((meal) =>
      meal.id === entryId ? { ...meal, portionPercent: safePortion } : meal
    );
    await writeJson(STORAGE_KEYS.MEALS, nextMeals);
    const updatedMeal = nextMeals.find((meal) => meal.id === entryId) ?? null;
    if (updatedMeal) {
      await persistCloudDay(
        updatedMeal.dateKey,
        nextMeals.filter((meal) => meal.dateKey === updatedMeal.dateKey)
      );
    }
    return updatedMeal;
  },

  async saveMealTemplate(items: FoodItem[]): Promise<SavedMeal> {
    await ensureSeeded();
    const saved = await readJson<SavedMeal[]>(STORAGE_KEYS.SAVED_MEALS, []);
    const targetSig = getMealSignature(items);
    const existing = saved.find((s) => getMealSignature(s.items) === targetSig);
    if (existing) return existing;

    const created: SavedMeal = {
      id: createId('saved'),
      createdAt: new Date().toISOString(),
      items: items.map((item) => ({ ...item, id: createId('food') })),
    };

    await writeJson(STORAGE_KEYS.SAVED_MEALS, [created, ...saved]);
    await persistCloudSavedMeal(created);
    return created;
  },

  async removeSavedMealById(savedId: string): Promise<void> {
    await ensureSeeded();
    const saved = await readJson<SavedMeal[]>(STORAGE_KEYS.SAVED_MEALS, []);
    const nextSaved = saved.filter((s) => s.id !== savedId);
    await writeJson(STORAGE_KEYS.SAVED_MEALS, nextSaved);
    if (saved.length !== nextSaved.length) await deleteCloudSavedMeals([savedId]);
  },

  async removeSavedMealByItems(items: FoodItem[]): Promise<void> {
    await ensureSeeded();
    const saved = await readJson<SavedMeal[]>(STORAGE_KEYS.SAVED_MEALS, []);
    const targetSig = getMealSignature(items);
    const removed = saved.filter((s) => getMealSignature(s.items) === targetSig);
    const nextSaved = saved.filter((s) => getMealSignature(s.items) !== targetSig);
    await writeJson(STORAGE_KEYS.SAVED_MEALS, nextSaved);
    await deleteCloudSavedMeals(removed.map((meal) => meal.id));
  },

  async toggleMealStatus(entryId: string): Promise<MealEntry | null> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    const nextMeals = meals.map((meal) => {
      if (meal.id !== entryId) return meal;
      const nextStatus: MealStatus = meal.status === 'planned' ? 'consumed' : 'planned';
      return {
        ...meal,
        status: nextStatus,
        loggedAt: nextStatus === 'consumed' ? new Date().toISOString() : meal.loggedAt,
      };
    });

    await writeJson(STORAGE_KEYS.MEALS, nextMeals);
    const updatedMeal = nextMeals.find((meal) => meal.id === entryId) ?? null;
    if (updatedMeal) {
      await persistCloudDay(
        updatedMeal.dateKey,
        nextMeals.filter((meal) => meal.dateKey === updatedMeal.dateKey)
      );
    }
    return updatedMeal;
  },

  async deleteMealEntry(entryId: string): Promise<void> {
    await ensureSeeded();
    const meals = await readJson<MealEntry[]>(STORAGE_KEYS.MEALS, []);
    const nextMeals = meals.filter((meal) => meal.id !== entryId);
    await writeJson(STORAGE_KEYS.MEALS, nextMeals);
    const removed = meals.find((meal) => meal.id === entryId);
    if (removed) {
      await persistCloudDay(
        removed.dateKey,
        nextMeals.filter((meal) => meal.dateKey === removed.dateKey)
      );
    }
  },
};
