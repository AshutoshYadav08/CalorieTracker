import { Bookmark, Check, MoreVertical, PieChart, Plus } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { DualProgressBar } from '@/components/DualProgressBar';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import type { FoodItem, MacroTargets } from '@/types/nutrition';
import {
  computePercentage,
  formatMacroValue,
  formatNumber,
  sumFoodItems,
  scaleMacroTotals,
} from '@/utils/nutrition';

export type MealCardFooterVariant = 'consumed' | 'planned' | 'saved' | 'earlier';

interface MealCardProps {
  items: FoodItem[];
  targets: MacroTargets;
  footerVariant: MealCardFooterVariant;
  timestampLabel?: string;
  mealName?: string;
  portionPercent?: number;
  isChecked?: boolean;
  onTogglePlanned?: () => void;
  onAdd?: () => void;
  onMorePress?: () => void;
  onPortionPress?: () => void;
  onPressSavedBadge?: () => void;
}

export function MealCard({
  items,
  targets,
  footerVariant,
  timestampLabel,
  mealName,
  portionPercent = 100,
  isChecked = false,
  onTogglePlanned,
  onAdd,
  onMorePress,
  onPortionPress,
  onPressSavedBadge,
}: MealCardProps) {
  const { colors } = useAppTheme();
  const portionFactor = Math.min(100, Math.max(1, portionPercent)) / 100;
  const totals = scaleMacroTotals(sumFoodItems(items), portionPercent);
  const isMultiItem = items.length > 1;

  const [optimisticChecked, setOptimisticChecked] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cardOpacity = useSharedValue(1);
  const cardScale = useSharedValue(1);
  const checkScale = useSharedValue(1);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const checkboxAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  const handlePlannedCheck = () => {
    if (optimisticChecked || !onTogglePlanned) return;
    setOptimisticChecked(true);

    checkScale.set(
      withSequence(
        withSpring(1.24, { damping: 10, stiffness: 260 }),
        withSpring(1, { damping: 12, stiffness: 220 })
      )
    );
    cardOpacity.set(withDelay(110, withTiming(0, { duration: 220 })));
    cardScale.set(withDelay(110, withTiming(0.96, { duration: 220 })));

    timeoutRef.current = setTimeout(() => {
      onTogglePlanned();
    }, 340);
  };

  const showChecked = isChecked || optimisticChecked;

  const summaryColumns = [
    {
      key: 'calories',
      label: 'Calories',
      valueText: formatNumber(totals.calories),
      value: totals.calories,
      target: targets.calories,
    },
    {
      key: 'carbs',
      label: 'Carbs',
      valueText: formatMacroValue(totals.carbs, 'g'),
      value: totals.carbs,
      target: targets.carbsGrams,
    },
    {
      key: 'protein',
      label: 'Protein',
      valueText: formatMacroValue(totals.protein, 'g'),
      value: totals.protein,
      target: targets.proteinGrams,
    },
    {
      key: 'fat',
      label: 'Fat',
      valueText: formatMacroValue(totals.fat, 'g'),
      value: totals.fat,
      target: targets.fatGrams,
    },
  ] as const;

  return (
    <Animated.View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
        cardAnimatedStyle,
      ]}>
      {mealName ? <Text style={[styles.mealName, { color: colors.text }]}>{mealName}</Text> : null}
      {isMultiItem ? (
        <View style={styles.itemsList}>
          {items.map((item, idx) => (
            <View key={item.id} style={styles.subItemBlock}>
              <Text style={[styles.itemName, { color: colors.text }]}>
                {item.name}{item.quantity ? ` · ${item.quantity}` : ''}
              </Text>
              <View style={styles.chipsRow}>
                <View style={[styles.chip, { backgroundColor: colors.chip }]}>
                  <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                    Calories {formatNumber(item.calories * portionFactor)}
                  </Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.chip }]}>
                  <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                    Carbs {formatMacroValue(item.carbs * portionFactor, 'g')}
                  </Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.chip }]}>
                  <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                    Protein {formatMacroValue(item.protein * portionFactor, 'g')}
                  </Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.chip }]}>
                  <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                    Fat {formatMacroValue(item.fat * portionFactor, 'g')}
                  </Text>
                </View>
              </View>
              {idx < items.length - 1 ? (
                <View style={[styles.itemDivider, { backgroundColor: colors.border }]} />
              ) : null}
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.itemName, { color: colors.text }]}>
          {items[0]?.name ?? ''}{items[0]?.quantity ? ` · ${items[0].quantity}` : ''}
        </Text>
      )}

      <View style={styles.totalsRow}>
        {summaryColumns.map((col) => {
          const pct = computePercentage(col.value, col.target);
          return (
            <View key={col.key} style={styles.totalColumn}>
              <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>{col.label}</Text>
              <Text style={[styles.totalValue, { color: colors.text }]}>{col.valueText}</Text>
              <DualProgressBar consumed={col.value} planned={0} target={col.target} height={3} />
              <Text style={[styles.totalPct, { color: colors.textSecondary }]}>{pct}%</Text>
            </View>
          );
        })}
      </View>

      <View style={styles.footerRow}>
        {footerVariant === 'consumed' && (
          <>
            <Text style={[styles.footerMeta, { color: colors.textSecondary }]}>
              {timestampLabel ?? ''}
            </Text>
            <View style={styles.footerActions}>
              {onPortionPress ? (
                <Pressable
                  onPress={onPortionPress}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Change portion, currently ${portionPercent}%`}
                  style={({ pressed }) => [styles.portionButton, { opacity: pressed ? 0.55 : 1 }]}>
                  <PieChart size={15} color={colors.consumed} />
                  <Text style={[styles.portionLabel, { color: colors.consumed }]}>{portionPercent}%</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={onMorePress}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Meal entry options"
                style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}>
                <MoreVertical size={17} color={colors.textSecondary} />
              </Pressable>
            </View>
          </>
        )}

        {footerVariant === 'planned' && (
          <>
            <Animated.View style={checkboxAnimatedStyle}>
              <Pressable
                onPress={handlePlannedCheck}
                hitSlop={8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: showChecked }}
                accessibilityLabel="Mark planned meal as consumed"
                style={({ pressed }) => [
                  styles.checkbox,
                  {
                    borderColor: showChecked ? colors.consumed : colors.borderStrong,
                    backgroundColor: showChecked ? colors.consumed : 'transparent',
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}>
                {showChecked ? (
                  <Check size={14} color={colors.actionPrimaryText} strokeWidth={3} />
                ) : null}
              </Pressable>
            </Animated.View>
            <View style={styles.footerActions}>
              {onPortionPress ? (
                <Pressable
                  onPress={onPortionPress}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Change portion, currently ${portionPercent}%`}
                  style={({ pressed }) => [styles.portionButton, { opacity: pressed ? 0.55 : 1 }]}>
                  <PieChart size={15} color={colors.plannedText} />
                  <Text style={[styles.portionLabel, { color: colors.plannedText }]}>{portionPercent}%</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={onMorePress}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Planned meal options"
                style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}>
                <MoreVertical size={17} color={colors.textSecondary} />
              </Pressable>
            </View>
          </>
        )}

        {footerVariant === 'saved' && (
          <>
            <Pressable
              onPress={onPressSavedBadge}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Remove from saved meals"
              style={({ pressed }) => [styles.savedBadge, { opacity: pressed ? 0.6 : 1 }]}>
              <Bookmark size={15} color={colors.textSecondary} />
              <Text style={[styles.footerMeta, { color: colors.textSecondary }]}>Saved</Text>
            </Pressable>
            <Pressable
              onPress={onAdd}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Add saved meal"
              style={({ pressed }) => [
                styles.addCircleBtn,
                { backgroundColor: colors.chip, opacity: pressed ? 0.7 : 1 },
              ]}>
              <Plus size={18} color={colors.text} />
            </Pressable>
          </>
        )}

        {footerVariant === 'earlier' && (
          <>
            <Text style={[styles.footerMeta, { color: colors.textSecondary }]}>
              {timestampLabel ?? ''}
            </Text>
            <Pressable
              onPress={onAdd}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Add earlier meal"
              style={({ pressed }) => [
                styles.addCircleBtn,
                { backgroundColor: colors.chip, opacity: pressed ? 0.7 : 1 },
              ]}>
              <Plus size={18} color={colors.text} />
            </Pressable>
          </>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  itemsList: {
    gap: Spacing.md,
  },
  subItemBlock: {
    gap: Spacing.sm,
  },
  itemName: {
    fontSize: Typography.sm,
    fontWeight: '500',
  },
  mealName: {
    fontSize: Typography.md,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  chip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radius.sm,
  },
  chipText: {
    fontSize: 10,
    fontWeight: '500',
  },
  itemDivider: {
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
    fontSize: Typography.md,
    fontWeight: '700',
  },
  totalPct: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.xxs,
  },
  footerMeta: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  footerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  portionButton: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  portionLabel: { fontSize: Typography.xs, fontWeight: '700' },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  addCircleBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
