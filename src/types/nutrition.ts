export type MealStatus = 'consumed' | 'planned';

export interface FoodItem {
  id: string;
  name: string;
  /** Food-matching emoji returned by meal analysis, when available. */
  emoji?: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  portionPercent?: number;
  quantityMultiplier?: number;
}

export interface MealAnalysis {
  items: FoodItem[];
  foodName?: string;
  error: string | null;
}

export interface NutritionLabelAnalysis {
  found: boolean;
  productName: string;
  servingSize: string;
  calories: number | null;
  carbs: number | null;
  protein: number | null;
  fat: number | null;
  error: string | null;
}

export interface MealEntry {
  id: string;
  name?: string;
  emoji?: string;
  dateKey: string;
  status: MealStatus;
  /** Percentage of this meal counted toward nutrition totals; missing means 100%. */
  portionPercent?: number;
  quantityMultiplier?: number;
  items: FoodItem[];
  loggedAt: string;
  createdAt?: string;
}

export interface SavedMeal {
  id: string;
  items: FoodItem[];
  createdAt: string;
}

export interface DailyGoals {
  calories: number;
  carbsPercent: number;
  proteinPercent: number;
  fatPercent: number;
}

export interface MacroTargets {
  calories: number;
  carbsGrams: number;
  proteinGrams: number;
  fatGrams: number;
}

export interface MacroTotals {
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
}
