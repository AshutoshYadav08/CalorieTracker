import { Camera, Plus, Salad, Trash2, Utensils } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { AppText as Text } from '@/components/AppText';
import { MealPortionModal } from '@/components/MealPortionModal';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import type { FoodItem } from '@/types/nutrition';
import { getFoodEmoji, sumFoodItems } from '@/utils/nutrition';
import { nutritionApi } from '@/services/nutritionApi';

interface CustomMealFormProps {
  isSaving: boolean;
  onSave: (items: FoodItem[], foodName?: string) => void;
  initialItems?: FoodItem[];
  initialMealName?: string;
  initialScan?: { mode: 'label' | 'food'; source: 'camera' | 'library' };
  mode?: 'add' | 'edit';
}

type MacroField = 'calories' | 'carbs' | 'protein' | 'fat';
type DraftFood = {
  key: string;
  id?: string;
  name: string;
  emoji: string;
  portionPercent?: number;
  quantityMultiplier?: number;
} & Record<MacroField, string>;

const MACRO_FIELDS: { key: MacroField; label: string; placeholder: string }[] = [
  { key: 'calories', label: 'Calories (kcal)', placeholder: '0' },
  { key: 'carbs', label: 'Carbs (g)', placeholder: '0' },
  { key: 'protein', label: 'Protein (g)', placeholder: '0' },
  { key: 'fat', label: 'Fat (g)', placeholder: '0' },
];

function createDraftFood(): DraftFood {
  return {
    key: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: '',
    emoji: '',
    calories: '',
    carbs: '',
    protein: '',
    fat: '',
  };
}

function createDraftFoodFromItem(item: FoodItem): DraftFood {
  return {
    key: `draft-${item.id}`,
    id: item.id,
    name: item.name,
    emoji: item.emoji ?? '',
    portionPercent: item.portionPercent,
    quantityMultiplier: item.quantityMultiplier,
    calories: String(item.calories),
    carbs: String(item.carbs),
    protein: String(item.protein),
    fat: String(item.fat),
  };
}

export function CustomMealForm({
  isSaving,
  onSave,
  initialItems,
  initialMealName,
  initialScan,
  mode = 'add',
}: CustomMealFormProps) {
  const { colors } = useAppTheme();
  const [foods, setFoods] = useState<DraftFood[]>(() =>
    initialItems?.length ? initialItems.map(createDraftFoodFromItem) : [createDraftFood()]
  );
  const [mealName, setMealName] = useState(initialMealName ?? initialItems?.[0]?.name ?? '');
  const [scanningKey, setScanningKey] = useState<string | null>(null);
  const [scanningMode, setScanningMode] = useState<'label' | 'food' | null>(null);
  const [amountTargetKey, setAmountTargetKey] = useState<string | null>(null);
  const initialScanStarted = useRef(false);

  const updateFood = (key: string, update: Partial<DraftFood>) => {
    setFoods((current) => current.map((food) => food.key === key ? { ...food, ...update } : food));
  };

  const amountTarget = foods.find((food) => food.key === amountTargetKey);
  const amountTargetItem: FoodItem | null = amountTarget ? {
    id: amountTarget.key,
    name: amountTarget.name || 'Food item',
    calories: Number(amountTarget.calories) || 0,
    carbs: Number(amountTarget.carbs) || 0,
    protein: Number(amountTarget.protein) || 0,
    fat: Number(amountTarget.fat) || 0,
    portionPercent: amountTarget.portionPercent,
    quantityMultiplier: amountTarget.quantityMultiplier,
  } : null;

  const handleSaveItemAmount = async (amountMode: 'serving' | 'quantity', value: number, itemId?: string) => {
    if (!itemId) return;
    updateFood(itemId, amountMode === 'serving'
      ? { portionPercent: value, quantityMultiplier: undefined }
      : { portionPercent: undefined, quantityMultiplier: value });
    setAmountTargetKey(null);
  };

  const scanPhoto = useCallback(async (key: string, source: 'camera' | 'library', scanType: 'label' | 'food') => {
    setScanningKey(key);
    setScanningMode(scanType);
    try {
      let result: ImagePicker.ImagePickerResult;
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert('Camera permission needed', 'Allow camera access to scan a food photo.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.75,
          base64: true,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.75,
          base64: true,
        });
      }

      if (result.canceled) return;
      const imageBase64 = result.assets[0]?.base64;
      if (!imageBase64) throw new Error('Could not read that image. Please choose another photo.');
      if (imageBase64.length > 12_000_000) {
        throw new Error('That photo is too large. Try taking a closer photo of the food or label.');
      }

      if (scanType === 'food') {
        const analysis = await nutritionApi.analyzeFoodPhoto(imageBase64, 'image/jpeg');
        if (analysis.items.length === 0) {
          Alert.alert('Food not recognized', analysis.error ?? 'Try a clearer photo of the food.');
          return;
        }

        const scannedFoods: DraftFood[] = analysis.items.map((item) => ({
          ...createDraftFood(),
          name: item.name,
          emoji: item.emoji ?? getFoodEmoji(item.name),
          calories: String(item.calories),
          carbs: String(item.carbs),
          protein: String(item.protein),
          fat: String(item.fat),
        }));
        setFoods((current) => {
          const index = current.findIndex((food) => food.key === key);
          if (index < 0) return current;
          const scanned = scannedFoods.map((food, foodIndex) =>
            foodIndex === 0 ? { ...food, key } : food
          );
          return [...current.slice(0, index), ...scanned, ...current.slice(index + 1)];
        });
        if (analysis.items.length > 1) {
          setMealName((current) => current.trim() || analysis.foodName || analysis.items[0].name);
        }
        const partialMessage = analysis.error ? ` ${analysis.error}` : '';
        Alert.alert(
          'Food scanned',
          `${analysis.items.length} food${analysis.items.length === 1 ? '' : 's'} added with estimated nutrition. Review the portions and values before saving.${partialMessage}`
        );
        return;
      }

      const analysis = await nutritionApi.analyzeNutritionLabel(imageBase64, 'image/jpeg');
      if (!analysis.found) {
        Alert.alert('Nutrition label not found', analysis.error ?? 'Try a clearer photo of the nutrition facts.');
        return;
      }
      if ([analysis.calories, analysis.carbs, analysis.protein, analysis.fat].every((value) => value === null)) {
        Alert.alert('Could not read the values', analysis.error ?? 'Try a clearer photo of the nutrition facts.');
        return;
      }

      setFoods((current) => current.map((food) => {
        if (food.key !== key) return food;
        const scannedName = food.name.trim() || analysis.productName || food.name;
        const fullName = analysis.servingSize
          ? `${scannedName} | ${analysis.servingSize}`
          : scannedName;
        return {
          ...food,
          name: fullName,
          emoji: food.emoji || getFoodEmoji(fullName),
          calories: analysis.calories === null ? food.calories : String(analysis.calories),
          carbs: analysis.carbs === null ? food.carbs : String(analysis.carbs),
          protein: analysis.protein === null ? food.protein : String(analysis.protein),
          fat: analysis.fat === null ? food.fat : String(analysis.fat),
        };
      }));
      Alert.alert(
        'Label scanned',
        analysis.error
          ? `Nutrition values were filled in. ${analysis.error} Review them before adding the meal.`
          : 'Nutrition values were filled in. Review them before adding the meal.'
      );
    } catch (error) {
      Alert.alert(
        'Could not scan label',
        error instanceof Error ? error.message : 'Check your connection and try again.'
      );
    } finally {
      setScanningKey(null);
      setScanningMode(null);
    }
  }, []);

  const handleScanImage = useCallback((key: string, scanType: 'label' | 'food') => {
    if (Platform.OS === 'web') {
      void scanPhoto(key, 'library', scanType);
      return;
    }
    const description = scanType === 'label'
      ? 'Take a new nutrition-label photo or choose an existing image.'
      : 'Take a new food photo or choose an existing image.';
    Alert.alert(scanType === 'label' ? 'Scan nutrition label' : 'Scan food', description, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Take photo', onPress: () => void scanPhoto(key, 'camera', scanType) },
      { text: 'Choose photo', onPress: () => void scanPhoto(key, 'library', scanType) },
    ]);
  }, [scanPhoto]);

  useEffect(() => {
    const firstFood = foods[0];
    if (!initialScan || !firstFood || initialScanStarted.current) return;
    initialScanStarted.current = true;
    const source = Platform.OS === 'web' ? 'library' : initialScan.source;
    void scanPhoto(firstFood.key, source, initialScan.mode);
  }, [foods, initialScan, scanPhoto]);

  const handleSave = () => {
    if (foods.some((food) => !food.name.trim())) {
      Alert.alert('Item name required', 'Add a name for each item in this food entry.');
      return;
    }
    if (foods.length > 1 && !mealName.trim()) {
      Alert.alert('Food name required', 'Add a name for this food.');
      return;
    }

    const items: FoodItem[] = [];
    for (const food of foods) {
      const values = Object.fromEntries(
        MACRO_FIELDS.map(({ key }) => [key, food[key].trim() === '' ? 0 : Number(food[key])])
      ) as Record<MacroField, number>;
      if (Object.values(values).some((value) => !Number.isFinite(value) || value < 0)) {
        Alert.alert('Check the nutrition values', 'Enter non-negative numbers for calories and macros.');
        return;
      }
      items.push({
        id: food.id ?? `food-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: food.name.trim(),
        emoji: getFoodEmoji(food.name.trim(), food.emoji.trim() || undefined),
        portionPercent: food.portionPercent,
        quantityMultiplier: food.quantityMultiplier,
        calories: values.calories,
        carbs: values.carbs,
        protein: values.protein,
        fat: values.fat,
      });
    }

    onSave(items, foods.length > 1 ? mealName.trim() : undefined);
  };

  const totalCalories = sumFoodItems(foods.map((food) => ({
    id: food.key,
    name: food.name,
    calories: Number(food.calories) || 0,
    carbs: Number(food.carbs) || 0,
    protein: Number(food.protein) || 0,
    fat: Number(food.fat) || 0,
  }))).calories;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.titleBlock}>
        <Text style={[styles.title, { color: colors.text }]}>{mode === 'edit' ? 'Edit food' : 'Add food'}</Text>
        <Text style={[styles.description, { color: colors.textSecondary }]}>
          Add each food separately. Label scans read the package values; food photos provide estimates.
        </Text>
      </View>

      {foods.length > 1 ? (
        <View style={styles.mealNameField}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Whole food name</Text>
          <TextInput
            value={mealName}
            onChangeText={setMealName}
            placeholder="Name this food"
            placeholderTextColor={colors.textMuted}
            maxLength={100}
            returnKeyType="next"
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
          />
        </View>
      ) : null}

      {foods.map((food, index) => (
        <View key={food.key} style={[styles.foodCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.foodHeader}>
            <View style={styles.foodTitleGroup}>
              <Text style={[styles.foodTitle, { color: colors.text }]}>Item {index + 1}</Text>
              {mode === 'edit' ? (
                <Pressable
                  onPress={() => setAmountTargetKey(food.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`Change amount for item ${index + 1}`}
                  style={({ pressed }) => [styles.itemAmountButton, { opacity: pressed ? 0.7 : 1 }]}>
                  <Salad size={15} color={colors.consumed} />
                  <Text style={[styles.scanButtonText, { color: colors.consumed }]}>
                    {food.quantityMultiplier !== undefined && food.quantityMultiplier !== 1
                      ? `${food.quantityMultiplier}x`
                      : food.portionPercent !== undefined ? `${food.portionPercent}%` : '1x'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.foodActions}>
              <Pressable
                onPress={() => handleScanImage(food.key, 'label')}
                disabled={scanningKey !== null || isSaving}
                accessibilityRole="button"
                accessibilityLabel={`Scan nutrition label for item ${index + 1}`}
                style={({ pressed }) => [styles.scanButton, { opacity: scanningKey !== null ? 0.6 : pressed ? 0.7 : 1 }]}
              >
                {scanningKey === food.key && scanningMode === 'label' ? (
                  <ActivityIndicator size="small" color={colors.consumed} />
                ) : (
                  <>
                    <Camera size={15} color={colors.consumed} />
                    <Text style={[styles.scanButtonText, { color: colors.consumed }]}>Scan label</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                onPress={() => handleScanImage(food.key, 'food')}
                disabled={scanningKey !== null || isSaving}
                accessibilityRole="button"
                accessibilityLabel={`Scan food photo for item ${index + 1}`}
                style={({ pressed }) => [styles.scanButton, { opacity: scanningKey !== null ? 0.6 : pressed ? 0.7 : 1 }]}
              >
                {scanningKey === food.key && scanningMode === 'food' ? (
                  <ActivityIndicator size="small" color={colors.consumed} />
                ) : (
                  <>
                    <Utensils size={15} color={colors.consumed} />
                    <Text style={[styles.scanButtonText, { color: colors.consumed }]}>Scan food</Text>
                  </>
                )}
              </Pressable>
              {foods.length > 1 ? (
                <Pressable
                  onPress={() => setFoods((current) => current.filter((entry) => entry.key !== food.key))}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove item ${index + 1}`}>
                  <Trash2 size={17} color={colors.danger} />
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={styles.iconNameRow}>
            <View style={styles.iconField}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Icon</Text>
              <TextInput
                value={food.emoji}
                onChangeText={(emoji) => updateFood(food.key, { emoji })}
                placeholder={getFoodEmoji(food.name || 'meal')}
                placeholderTextColor={colors.textMuted}
                maxLength={8}
                accessibilityLabel={`Item ${index + 1} icon emoji`}
                style={[styles.iconInput, { color: colors.text, borderColor: colors.border }]}
              />
            </View>
            <View style={styles.nameField}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Name and serving</Text>
              <TextInput
                value={food.name}
                onChangeText={(name) => updateFood(food.key, { name })}
                placeholder="e.g. Milk | 250 ml"
                placeholderTextColor={colors.textMuted}
                maxLength={80}
                returnKeyType="next"
                style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
              />
            </View>
          </View>

          <View style={styles.macrosGrid}>
            {MACRO_FIELDS.map(({ key, label, placeholder }) => (
              <View key={key} style={styles.macroField}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
                <TextInput
                  value={food[key]}
                  onChangeText={(value) => updateFood(food.key, { [key]: value })}
                  placeholder={placeholder}
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                  returnKeyType="done"
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                />
              </View>
            ))}
          </View>
        </View>
      ))}

      <Pressable
        onPress={() => {
          setMealName((current) => current.trim() || foods[0]?.name.trim() || '');
          setFoods((current) => [...current, createDraftFood()]);
        }}
        accessibilityRole="button"
        accessibilityLabel="Add another food item"
        style={({ pressed }) => [styles.addFoodButton, { borderColor: colors.consumed, opacity: pressed ? 0.7 : 1 }]}>
        <Plus size={17} color={colors.consumed} />
        <Text style={[styles.addFoodText, { color: colors.consumed }]}>Add another food</Text>
      </Pressable>

      <Text style={[styles.totalCalories, { color: colors.textSecondary }]}>
        Total calories: <Text style={{ color: colors.text, fontWeight: '700' }}>{Math.round(totalCalories)} kcal</Text>
      </Text>

      <Pressable
        onPress={handleSave}
        disabled={isSaving}
        accessibilityRole="button"
        accessibilityLabel={mode === 'edit' ? 'Save food changes' : 'Add food'}
        style={({ pressed }) => [
          styles.saveButton,
          { backgroundColor: colors.actionPrimary, opacity: isSaving ? 0.55 : pressed ? 0.8 : 1 },
        ]}>
        <Text style={[styles.saveButtonText, { color: colors.actionPrimaryText }]}>
          {isSaving ? (mode === 'edit' ? 'Saving…' : 'Adding…') : (mode === 'edit' ? 'Save changes' : 'Add food')}
        </Text>
      </Pressable>

      <MealPortionModal
        key={`custom-food-amount-${amountTargetKey ?? 'closed'}`}
        entry={null}
        item={amountTargetItem}
        onClose={() => setAmountTargetKey(null)}
        onSave={handleSaveItemAmount}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  titleBlock: {
    gap: Spacing.xs,
  },
  title: {
    fontSize: Typography.lg,
    fontWeight: '700',
  },
  description: {
    fontSize: Typography.sm,
    lineHeight: 19,
  },
  mealNameField: {
    gap: Spacing.xs,
  },
  foodCard: {
    borderWidth: 1,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  foodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  foodTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  itemAmountButton: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  foodActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  scanButton: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  scanButtonText: {
    fontSize: Typography.xs,
    fontWeight: '700',
  },
  foodTitle: {
    fontSize: Typography.sm,
    fontWeight: '700',
  },
  iconNameRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  iconField: {
    width: 64,
    gap: Spacing.xs,
  },
  nameField: {
    flex: 1,
    gap: Spacing.xs,
  },
  label: {
    fontSize: Typography.xs,
    fontWeight: '600',
  },
  iconInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: Radius.md,
    textAlign: 'center',
    fontSize: 24,
    padding: 0,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: Typography.sm,
    fontFamily: 'Manrope_400Regular',
  },
  macrosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  macroField: {
    width: '47%',
    gap: Spacing.xs,
  },
  addFoodButton: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: Radius.md,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  addFoodText: {
    fontSize: Typography.sm,
    fontWeight: '700',
  },
  totalCalories: {
    fontSize: Typography.sm,
  },
  saveButton: {
    minHeight: 50,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  saveButtonText: {
    fontSize: Typography.md,
    fontWeight: '700',
  },
});
