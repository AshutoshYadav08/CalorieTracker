import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DualProgressBar } from '@/components/DualProgressBar';
import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';
import type { FoodItem } from '@/types/nutrition';
import { formatHeaderDate, formatTimeLabel } from '@/utils/date';
import {
  computePercentage,
  formatMacroValue,
  formatNumber,
  sumFoodItems,
} from '@/utils/nutrition';

type MacroFieldKey = 'calories' | 'carbs' | 'protein' | 'fat';

interface ItemDraft {
  id: string;
  name: string;
  calories: string;
  carbs: string;
  protein: string;
  fat: string;
}

function sanitizeDecimal(text: string): string {
  const cleaned = text.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

function toNumber(raw: string): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export default function AdjustMacrosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { meals, macroTargets, updateMealItems } = useNutrition();

  const entry = useMemo(() => meals.find((m) => m.id === id) ?? null, [meals, id]);

  const [drafts, setDrafts] = useState<ItemDraft[]>(() =>
    entry
      ? entry.items.map((item) => ({
          id: item.id,
          name: item.name,
          calories: String(item.calories),
          carbs: String(item.carbs),
          protein: String(item.protein),
          fat: String(item.fat),
        }))
      : []
  );

  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const liveItems = useMemo<FoodItem[]>(
    () =>
      drafts.map((d) => ({
        id: d.id,
        name: d.name,
        calories: toNumber(d.calories),
        carbs: toNumber(d.carbs),
        protein: toNumber(d.protein),
        fat: toNumber(d.fat),
      })),
    [drafts]
  );

  const totals = useMemo(() => sumFoodItems(liveItems), [liveItems]);

  const handleFieldChange = (itemIndex: number, field: MacroFieldKey, text: string) => {
    const cleaned = sanitizeDecimal(text);
    setDrafts((prev) =>
      prev.map((draft, idx) => (idx === itemIndex ? { ...draft, [field]: cleaned } : draft))
    );
  };

  const handleSave = async () => {
    if (!entry || isSaving) return;
    setIsSaving(true);
    try {
      await updateMealItems(entry.id, liveItems);
      router.back();
    } finally {
      setIsSaving(false);
    }
  };

  if (!entry) {
    return (
      <SafeAreaView
        edges={['top', 'bottom']}
        style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <View style={styles.pageContainer}>
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.65 : 1 }]}>
              <ArrowLeft size={22} color={colors.text} />
            </Pressable>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              Adjust Calories & Macros
            </Text>
          </View>
          <View style={styles.missingWrapper}>
            <Text style={[styles.missingText, { color: colors.textSecondary }]}>
              Meal entry not found.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const macroInputs: { key: MacroFieldKey; label: string; unit: string }[] = [
    { key: 'calories', label: 'Calories', unit: 'kcal' },
    { key: 'carbs', label: 'Carbs', unit: 'g' },
    { key: 'protein', label: 'Protein', unit: 'g' },
    { key: 'fat', label: 'Fat', unit: 'g' },
  ];

  const summaryColumns = [
    {
      key: 'calories',
      label: 'Calories',
      valueText: formatNumber(totals.calories),
      value: totals.calories,
      target: macroTargets.calories,
    },
    {
      key: 'carbs',
      label: 'Carbs',
      valueText: formatMacroValue(totals.carbs, 'g'),
      value: totals.carbs,
      target: macroTargets.carbsGrams,
    },
    {
      key: 'protein',
      label: 'Protein',
      valueText: formatMacroValue(totals.protein, 'g'),
      value: totals.protein,
      target: macroTargets.proteinGrams,
    },
    {
      key: 'fat',
      label: 'Fat',
      valueText: formatMacroValue(totals.fat, 'g'),
      value: totals.fat,
      target: macroTargets.fatGrams,
    },
  ] as const;

  const metaTimestamp =
    entry.status === 'consumed'
      ? `${formatHeaderDate(entry.dateKey)} · ${formatTimeLabel(entry.loggedAt)}`
      : `${formatHeaderDate(entry.dateKey)} · Planned`;

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.pageContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.65 : 1 }]}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Adjust Calories & Macros
          </Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              {metaTimestamp}
            </Text>

            {drafts.map((draft, itemIdx) => (
              <View key={draft.id} style={styles.itemSection}>
                <Text style={[styles.itemName, { color: colors.text }]}>{draft.name}</Text>

                <View style={styles.grid}>
                  {macroInputs.map((field) => {
                    const fieldKey = `${draft.id}:${field.key}`;
                    const isFocused = focusedField === fieldKey;

                    return (
                      <View key={field.key} style={styles.fieldCell}>
                        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                          {field.label}
                        </Text>
                        <View
                          style={[
                            styles.inputBox,
                            {
                              backgroundColor: isFocused ? colors.card : colors.surface,
                              borderColor: isFocused ? colors.consumed : colors.border,
                              borderWidth: isFocused ? 1.5 : 1,
                            },
                          ]}>
                          <TextInput
                            value={draft[field.key]}
                            onChangeText={(t) => handleFieldChange(itemIdx, field.key, t)}
                            onFocus={() => setFocusedField(fieldKey)}
                            onBlur={() => setFocusedField((curr) => (curr === fieldKey ? null : curr))}
                            keyboardType="decimal-pad"
                            placeholder="0"
                            placeholderTextColor={colors.textMuted}
                            style={[styles.input, { color: colors.text }]}
                          />
                          <Text style={[styles.unitText, { color: colors.textMuted }]}>
                            {field.unit}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>

                {itemIdx < drafts.length - 1 ? (
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                ) : null}
              </View>
            ))}

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.totalsRow}>
              {summaryColumns.map((col) => {
                const pct = computePercentage(col.value, col.target);
                return (
                  <View key={col.key} style={styles.totalColumn}>
                    <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                      {col.label}
                    </Text>
                    <Text style={[styles.totalValue, { color: colors.text }]}>
                      {col.valueText}
                    </Text>
                    <DualProgressBar
                      consumed={col.value}
                      planned={0}
                      target={col.target}
                      height={5}
                    />
                    <Text style={[styles.totalPct, { color: colors.textSecondary }]}>{pct}%</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </ScrollView>

        <View style={[styles.footer, { backgroundColor: colors.background }]}>
          <Pressable
            onPress={handleSave}
            disabled={isSaving}
            accessibilityRole="button"
            accessibilityLabel="Save adjusted macros"
            style={({ pressed }) => [
              styles.saveButton,
              {
                backgroundColor: colors.actionPrimary,
                opacity: isSaving ? 0.6 : pressed ? 0.85 : 1,
              },
            ]}>
            <Text style={[styles.saveButtonText, { color: colors.actionPrimaryText }]}>
              {isSaving ? 'Saving...' : 'Save'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    alignItems: 'center',
  },
  pageContainer: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: Typography.lg,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  metaText: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  itemSection: {
    gap: Spacing.md,
  },
  itemName: {
    fontSize: Typography.base,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  fieldCell: {
    width: '47%',
    flexGrow: 1,
    gap: Spacing.xs,
  },
  fieldLabel: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  inputBox: {
    height: 44,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    fontSize: Typography.md,
    fontWeight: '500',
    height: '100%',
  },
  unitText: {
    fontSize: Typography.xs,
    fontWeight: '500',
    marginLeft: Spacing.xs,
  },
  divider: {
    height: 1,
    marginTop: Spacing.xs,
  },
  totalsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  totalColumn: {
    flex: 1,
    gap: 4,
  },
  totalLabel: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  totalValue: {
    fontSize: Typography.lg,
    fontWeight: '700',
  },
  totalPct: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  saveButton: {
    height: 50,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonText: {
    fontSize: Typography.base,
    fontWeight: '600',
  },
  missingWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  missingText: {
    fontSize: Typography.base,
  },
});
