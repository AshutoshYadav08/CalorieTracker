import type { DailyGoals, FoodItem, MacroTargets, MacroTotals, MealEntry } from '@/types/nutrition';

export function sumFoodItems(items: FoodItem[]): MacroTotals {
  return items.reduce<MacroTotals>(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      carbs: acc.carbs + item.carbs,
      protein: acc.protein + item.protein,
      fat: acc.fat + item.fat,
    }),
    { calories: 0, carbs: 0, protein: 0, fat: 0 }
  );
}

export function scaleMacroTotals(totals: MacroTotals, portionPercent = 100): MacroTotals {
  const factor = Math.min(100, Math.max(1, portionPercent)) / 100;
  return {
    calories: totals.calories * factor,
    carbs: totals.carbs * factor,
    protein: totals.protein * factor,
    fat: totals.fat * factor,
  };
}

export function sumMealEntries(entries: MealEntry[]): MacroTotals {
  return entries.reduce<MacroTotals>(
    (acc, entry) => {
      const entryTotals = scaleMacroTotals(sumFoodItems(entry.items), entry.portionPercent);
      return {
        calories: acc.calories + entryTotals.calories,
        carbs: acc.carbs + entryTotals.carbs,
        protein: acc.protein + entryTotals.protein,
        fat: acc.fat + entryTotals.fat,
      };
    },
    { calories: 0, carbs: 0, protein: 0, fat: 0 }
  );
}

export function computeMacroTargets(goals: DailyGoals): MacroTargets {
  const safeCalories = Math.max(0, goals.calories);
  return {
    calories: Math.round(safeCalories),
    carbsGrams: Math.round((safeCalories * (goals.carbsPercent / 100)) / 4),
    proteinGrams: Math.round((safeCalories * (goals.proteinPercent / 100)) / 4),
    fatGrams: Math.round((safeCalories * (goals.fatPercent / 100)) / 9),
  };
}

export function formatMacroValue(value: number, unit = ''): string {
  const rounded = Math.round(value * 10) / 10;
  const formatted = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return unit ? `${formatted}${unit}` : formatted;
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

export function computePercentage(value: number, target: number): number {
  if (target <= 0) return 0;
  return Math.round((value / target) * 100);
}

export function getMealSignature(items: FoodItem[]): string {
  return items
    .map(
      (item) =>
        `${item.name.trim().toLowerCase()}|${item.calories}|${item.carbs}|${item.protein}|${item.fat}`
    )
    .join('::');
}

