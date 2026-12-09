import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { nutritionApi } from '@/services/nutritionApi';
import { useAuth } from '@/context/AuthContext';
import type {
  DailyGoals,
  FoodItem,
  MacroTargets,
  MacroTotals,
  MealAnalysis,
  MealEntry,
  MealStatus,
  SavedMeal,
} from '@/types/nutrition';
import { getTodayDateKey, getWeekDays } from '@/utils/date';
import { computeMacroTargets, getMealSignature, sumMealEntries } from '@/utils/nutrition';

interface NutritionContextValue {
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  activeStatus: MealStatus;
  setActiveStatus: (status: MealStatus) => void;
  meals: MealEntry[];
  consumedMeals: MealEntry[];
  plannedMeals: MealEntry[];
  consumedTotals: MacroTotals;
  plannedTotals: MacroTotals;
  goals: DailyGoals;
  macroTargets: MacroTargets;
  savedMeals: SavedMeal[];
  earlierMeals: MealEntry[];
  isLoading: boolean;
  dataRevision: number;
  weeklyConsumedCalories: Record<string, number | null>;
  addMeal: (items: FoodItem[], statusOverride?: MealStatus, name?: string) => Promise<void>;
  analyzeMealQuery: (query: string) => Promise<MealAnalysis>;
  updateMealItems: (entryId: string, items: FoodItem[]) => Promise<void>;
  updateMealName: (entryId: string, name?: string, emoji?: string) => Promise<void>;
  updateMealTime: (entryId: string, time: Date) => Promise<void>;
  updateMealPortion: (entryId: string, portionPercent: number) => Promise<void>;
  updateMealQuantity: (entryId: string, quantityMultiplier: number) => Promise<void>;
  updateMealItemAmount: (entryId: string, itemId: string, mode: 'serving' | 'quantity', value: number) => Promise<void>;
  isMealSaved: (items: FoodItem[]) => boolean;
  toggleSavedMeal: (items: FoodItem[]) => Promise<boolean>;
  removeSavedMeal: (savedId: string) => Promise<void>;
  togglePlannedEntry: (entryId: string) => Promise<void>;
  deleteMeal: (entryId: string) => Promise<void>;
  updateGoals: (goals: DailyGoals) => Promise<void>;
  refreshData: () => Promise<void>;
  getMealsByDateRange: (startDate: string, endDate: string) => Promise<MealEntry[]>;
}

const DEFAULT_GOALS: DailyGoals = {
  calories: 1800,
  carbsPercent: 45,
  proteinPercent: 30,
  fatPercent: 25,
};

const NutritionContext = createContext<NutritionContextValue | null>(null);

export function NutritionProvider({ children }: { children: React.ReactNode }) {
  const { isReady: isAuthReady, user } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayDateKey());
  const [activeStatus, setActiveStatus] = useState<MealStatus>('consumed');
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [goals, setGoals] = useState<DailyGoals>(DEFAULT_GOALS);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [earlierMeals, setEarlierMeals] = useState<MealEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [syncRevision, setSyncRevision] = useState(0);
  const [weeklyConsumedCalories, setWeeklyConsumedCalories] = useState<
    Record<string, number | null>
  >({});
  const latestSelectedDate = useRef(selectedDate);
  const syncedUserId = useRef<string | null>(null);

  useEffect(() => {
    latestSelectedDate.current = selectedDate;
  }, [selectedDate]);

  const loadForDate = useCallback(async (dateKey: string) => {
    const week = getWeekDays(dateKey);
    const [dateMeals, loadedGoals, loadedSaved, loadedEarlier, weeklyCalories] = await Promise.all([
      nutritionApi.getMealsByDate(dateKey),
      nutritionApi.getDailyGoals(),
      nutritionApi.getSavedMeals(),
      nutritionApi.getEarlierMeals(),
      nutritionApi.getConsumedCaloriesByDateRange(week[0].dateKey, week[week.length - 1].dateKey),
    ]);
    setMeals(dateMeals);
    setGoals(loadedGoals);
    setSavedMeals(loadedSaved);
    setEarlierMeals(loadedEarlier);
    setWeeklyConsumedCalories(weeklyCalories);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (!isAuthReady) return;
    let active = true;
    void nutritionApi
      .activateAccount(user?.id ?? null)
      .then(async () => {
        if (!active) return;
        await loadForDate(selectedDate);
        if (!user?.id) syncedUserId.current = null;
        else if (syncedUserId.current !== user.id) {
          syncedUserId.current = user.id;
          void nutritionApi.syncAccount()
            .then(async () => {
              setSyncRevision((revision) => revision + 1);
              await loadForDate(latestSelectedDate.current);
            })
            .catch((error: unknown) => console.warn('Could not sync nutrition data:', error));
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.warn('Could not load account nutrition data:', error);
        return loadForDate(selectedDate);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthReady, user?.id, selectedDate, loadForDate]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !isAuthReady) return;
      void nutritionApi.syncAccount()
        .then(async () => {
          setSyncRevision((revision) => revision + 1);
          await loadForDate(selectedDate);
        })
        .catch((error: unknown) => console.warn('Could not sync nutrition data:', error));
    });
    return () => subscription.remove();
  }, [isAuthReady, loadForDate, selectedDate]);

  const refreshData = useCallback(async () => {
    await loadForDate(selectedDate);
  }, [loadForDate, selectedDate]);

  const getMealsByDateRange = useCallback(
    async (startDate: string, endDate: string) => {
      if (!isAuthReady) return [];
      await nutritionApi.activateAccount(user?.id ?? null);
      return nutritionApi.getMealsByDateRange(startDate, endDate);
    },
    [isAuthReady, user?.id]
  );

  const addMeal = useCallback(
    async (items: FoodItem[], statusOverride?: MealStatus, name?: string) => {
      const status = statusOverride ?? activeStatus;
      const created = await nutritionApi.addMealEntry({
        dateKey: selectedDate,
        status,
        items,
        name,
      });
      setMeals((prev) => [created, ...prev]);
      setEarlierMeals((prev) => [created, ...prev.filter((meal) => meal.id !== created.id)]);
      await loadForDate(selectedDate);
    },
    [activeStatus, selectedDate, loadForDate]
  );

  const analyzeMealQuery = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (!trimmed) throw new Error('Enter a food or meal first.');
      return nutritionApi.analyzeMealQuery(trimmed);
    },
    []
  );

  const updateMealItems = useCallback(
    async (entryId: string, items: FoodItem[]) => {
      await nutritionApi.updateMealItems(entryId, items);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const updateMealName = useCallback(
    async (entryId: string, name?: string, emoji?: string) => {
      await nutritionApi.updateMealName(entryId, name?.trim() || undefined, emoji);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const updateMealTime = useCallback(
    async (entryId: string, time: Date) => {
      await nutritionApi.updateMealTime(entryId, time);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const updateMealPortion = useCallback(
    async (entryId: string, portionPercent: number) => {
      await nutritionApi.updateMealPortion(entryId, portionPercent);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const updateMealQuantity = useCallback(
    async (entryId: string, quantityMultiplier: number) => {
      await nutritionApi.updateMealQuantity(entryId, quantityMultiplier);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const updateMealItemAmount = useCallback(
    async (entryId: string, itemId: string, mode: 'serving' | 'quantity', value: number) => {
      await nutritionApi.updateMealItemAmount(entryId, itemId, mode, value);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const isMealSaved = useCallback(
    (items: FoodItem[]) => {
      const targetSig = getMealSignature(items);
      return savedMeals.some((saved) => getMealSignature(saved.items) === targetSig);
    },
    [savedMeals]
  );

  const toggleSavedMeal = useCallback(
    async (items: FoodItem[]): Promise<boolean> => {
      const currentlySaved = isMealSaved(items);
      if (currentlySaved) {
        await nutritionApi.removeSavedMealByItems(items);
        await loadForDate(selectedDate);
        return false;
      }
      await nutritionApi.saveMealTemplate(items);
      await loadForDate(selectedDate);
      return true;
    },
    [isMealSaved, selectedDate, loadForDate]
  );

  const removeSavedMeal = useCallback(
    async (savedId: string) => {
      await nutritionApi.removeSavedMealById(savedId);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const togglePlannedEntry = useCallback(
    async (entryId: string) => {
      await nutritionApi.toggleMealStatus(entryId);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const deleteMeal = useCallback(
    async (entryId: string) => {
      await nutritionApi.deleteMealEntry(entryId);
      await loadForDate(selectedDate);
    },
    [selectedDate, loadForDate]
  );

  const updateGoals = useCallback(async (nextGoals: DailyGoals) => {
    const saved = await nutritionApi.updateDailyGoals(nextGoals);
    setGoals(saved);
  }, []);

  const consumedMeals = useMemo(
    () => meals.filter((meal) => meal.status === 'consumed'),
    [meals]
  );

  const plannedMeals = useMemo(
    () => meals.filter((meal) => meal.status === 'planned'),
    [meals]
  );

  const consumedTotals = useMemo(() => sumMealEntries(consumedMeals), [consumedMeals]);
  const plannedTotals = useMemo(() => sumMealEntries(plannedMeals), [plannedMeals]);
  const macroTargets = useMemo(() => computeMacroTargets(goals), [goals]);

  const value = useMemo<NutritionContextValue>(
    () => ({
      selectedDate,
      setSelectedDate,
      activeStatus,
      setActiveStatus,
      meals,
      consumedMeals,
      plannedMeals,
      consumedTotals,
      plannedTotals,
      goals,
      macroTargets,
      savedMeals,
      earlierMeals,
      isLoading,
      dataRevision: syncRevision,
      weeklyConsumedCalories,
      addMeal,
      analyzeMealQuery,
      updateMealItems,
      updateMealName,
      updateMealTime,
      updateMealPortion,
      updateMealQuantity,
      updateMealItemAmount,
      isMealSaved,
      toggleSavedMeal,
      removeSavedMeal,
      togglePlannedEntry,
      deleteMeal,
      updateGoals,
      refreshData,
      getMealsByDateRange,
    }),
    [
      selectedDate,
      activeStatus,
      meals,
      consumedMeals,
      plannedMeals,
      consumedTotals,
      plannedTotals,
      goals,
      macroTargets,
      savedMeals,
      earlierMeals,
      isLoading,
      syncRevision,
      weeklyConsumedCalories,
      addMeal,
      analyzeMealQuery,
      updateMealItems,
      updateMealName,
      updateMealTime,
      updateMealPortion,
      updateMealQuantity,
      updateMealItemAmount,
      isMealSaved,
      toggleSavedMeal,
      removeSavedMeal,
      togglePlannedEntry,
      deleteMeal,
      updateGoals,
      refreshData,
      getMealsByDateRange,
    ]
  );

  return <NutritionContext.Provider value={value}>{children}</NutritionContext.Provider>;
}

export function useNutrition(): NutritionContextValue {
  const ctx = useContext(NutritionContext);
  if (!ctx) {
    throw new Error('useNutrition must be used inside NutritionProvider');
  }
  return ctx;
}
