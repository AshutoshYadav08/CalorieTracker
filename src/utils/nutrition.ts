import type { DailyGoals, FoodItem, MacroTargets, MacroTotals, MealEntry } from '@/types/nutrition';

type LegacyFoodItem = FoodItem & { quantity?: string };

export function normalizeFoodItem(item: FoodItem): FoodItem {
  const legacyItem = item as LegacyFoodItem;
  const { quantity, ...normalized } = legacyItem;
  const name = normalized.name.trim();
  const serving = quantity?.trim();
  const hasCustomQuantity = normalized.quantityMultiplier !== undefined && normalized.quantityMultiplier !== 1;
  return {
    ...normalized,
    name: serving && !name.includes('|') ? `${name} | ${serving}` : name,
    portionPercent: hasCustomQuantity ? undefined : normalized.portionPercent,
    quantityMultiplier: hasCustomQuantity ? normalized.quantityMultiplier : undefined,
  };
}

export function normalizeMealEntry(entry: MealEntry): MealEntry {
  const hasCustomQuantity = entry.quantityMultiplier !== undefined && entry.quantityMultiplier !== 1;
  return {
    ...entry,
    portionPercent: hasCustomQuantity ? undefined : entry.portionPercent,
    quantityMultiplier: hasCustomQuantity ? entry.quantityMultiplier : undefined,
    items: entry.items.map(normalizeFoodItem),
  };
}

export function normalizeSavedMeal(meal: { id: string; items: FoodItem[]; createdAt: string }) {
  return { ...meal, items: meal.items.map(normalizeFoodItem) };
}

const FOOD_EMOJI_RULES: [string[], string][] = [
  [['bun', 'bread', 'roti', 'chapati', 'tortilla', 'pita', 'toast'], '🍞'],
  [['sauce', 'dressing', 'chutney', 'dip'], '🥣'],
  [['paneer', 'cheese'], '🧀'],
  [['burger', 'patty', 'sandwich'], '🍔'],
  [['lettuce', 'spinach', 'kale', 'cabbage', 'leafy', 'greens'], '🥬'],
  [['tomato'], '🍅'],
  [['apple'], '🍎'],
  [['banana'], '🍌'],
  [['orange'], '🍊'],
  [['rice', 'biryani', 'pulao'], '🍚'],
  [['egg'], '🥚'],
  [['chicken', 'turkey', 'drumstick'], '🍗'],
  [['fish', 'salmon', 'tuna'], '🐟'],
  [['shrimp', 'prawn'], '🍤'],
  [['milk'], '🥛'],
  [['yogurt', 'yoghurt', 'curd'], '🥣'],
  [['dal', 'lentil', 'chana', 'chickpea', 'bean'], '🫘'],
  [['potato'], '🥔'],
  [['fry', 'fries'], '🍟'],
  [['pasta', 'spaghetti'], '🍝'],
  [['noodle', 'ramen'], '🍜'],
  [['oat', 'porridge', 'cereal'], '🥣'],
  [['coffee', 'tea', 'chai'], '☕'],
  [['juice', 'smoothie'], '🧃'],
  [['nut', 'almond', 'cashew', 'peanut'], '🥜'],
  [['cake', 'pastry', 'dessert'], '🍰'],
  [['chocolate'], '🍫'],
  [['pizza'], '🍕'],
  [['soup'], '🍲'],
];

export function getFoodEmoji(name: string, preferredEmoji?: string): string {
  if (preferredEmoji && preferredEmoji !== '🍽️') return preferredEmoji;

  const normalizedName = name.toLocaleLowerCase();
  const match = FOOD_EMOJI_RULES.find(([keywords]) =>
    keywords.some((keyword) => normalizedName.includes(keyword))
  );
  return match?.[1] ?? preferredEmoji ?? '🍽️';
}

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

export function sumAdjustedFoodItems(items: FoodItem[]): MacroTotals {
  return items.reduce<MacroTotals>(
    (acc, item) => {
      const totals = scaleMacroTotals(sumFoodItems([item]), item.portionPercent, item.quantityMultiplier);
      return {
        calories: acc.calories + totals.calories,
        carbs: acc.carbs + totals.carbs,
        protein: acc.protein + totals.protein,
        fat: acc.fat + totals.fat,
      };
    },
    { calories: 0, carbs: 0, protein: 0, fat: 0 }
  );
}

export function scaleMacroTotals(totals: MacroTotals, portionPercent = 100, quantityMultiplier = 1): MacroTotals {
  const portionFactor = Math.min(100, Math.max(1, portionPercent)) / 100;
  const factor = portionFactor * Math.max(0, quantityMultiplier);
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
      const entryTotals = scaleMacroTotals(sumAdjustedFoodItems(entry.items), entry.portionPercent, entry.quantityMultiplier);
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

