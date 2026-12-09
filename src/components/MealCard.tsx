import { Bookmark, Check, ChevronDown, ChevronUp, MoreVertical, Plus, Salad } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { AppText as Text } from '@/components/AppText';
import { Pressable, StyleSheet, Text as NativeText, View } from 'react-native';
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
  getFoodEmoji,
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
  mealEmoji?: string;
  portionPercent?: number;
  quantityMultiplier?: number;
  isChecked?: boolean;
  onTogglePlanned?: () => void;
  onAdd?: () => void;
  onMorePress?: () => void;
  onPortionPress?: () => void;
  onItemAmountPress?: (item: FoodItem) => void;
  onPressSavedBadge?: () => void;
}

export function MealCard({
  items,
  targets,
  footerVariant,
  timestampLabel,
  mealName,
  mealEmoji,
  portionPercent,
  quantityMultiplier = 1,
  isChecked = false,
  onTogglePlanned,
  onAdd,
  onMorePress,
  onPortionPress,
  onItemAmountPress,
  onPressSavedBadge,
}: MealCardProps) {
  const { colors } = useAppTheme();
  const effectivePortionPercent = portionPercent ?? 100;
  const portionFactor = (Math.min(100, Math.max(1, effectivePortionPercent)) / 100) * Math.max(0, quantityMultiplier);
  const adjustedItems = items.map((item) => ({
    ...item,
    ...scaleMacroTotals(sumFoodItems([item]), item.portionPercent, item.quantityMultiplier),
  }));
  const totals = scaleMacroTotals(sumFoodItems(adjustedItems), effectivePortionPercent, quantityMultiplier);
  const isMultiItem = items.length > 1;
  const fullMealName = mealName?.trim() || items[0]?.name || '';

  const [optimisticChecked, setOptimisticChecked] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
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
  const amountColor = footerVariant === 'planned' ? colors.plannedText : colors.consumed;
  const renderAmountControl = (
    itemPortionPercent: number | undefined,
    itemQuantityMultiplier: number,
    onPress: () => void,
    color: string
  ) => (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Change serving or quantity, currently ${itemQuantityMultiplier !== 1 ? `${itemQuantityMultiplier}x` : itemPortionPercent !== undefined ? `${itemPortionPercent}%` : '1x'}`}
      style={({ pressed }) => [styles.portionButton, styles.amountControl, { opacity: pressed ? 0.55 : 1 }]}>
      <Salad size={15} color={color} />
      <Text style={[styles.portionLabel, { color }]}>
        {itemQuantityMultiplier !== 1 ? `${itemQuantityMultiplier}x` : itemPortionPercent !== undefined ? `${itemPortionPercent}%` : '1x'}
      </Text>
    </Pressable>
  );
  const amountControl = onPortionPress
    ? renderAmountControl(portionPercent, quantityMultiplier, onPortionPress, amountColor)
    : null;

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
      {isMultiItem ? (
        <View style={styles.topRow}>
          <Pressable
            onPress={() => setIsExpanded((expanded) => !expanded)}
            accessibilityRole="button"
            accessibilityState={{ expanded: isExpanded }}
            accessibilityLabel={`${isExpanded ? 'Hide' : 'Show'} details for ${fullMealName}`}
            style={({ pressed }) => [styles.multiSummaryRow, { flex: 1, opacity: pressed ? 0.75 : 1 }]}
          >
            <View style={styles.summaryNameRow}>
              <NativeText style={styles.foodEmoji}>{getFoodEmoji(fullMealName, mealEmoji ?? items[0]?.emoji)}</NativeText>
              <Text style={[styles.mealName, styles.summaryMealName, { color: colors.text }]}>
                {fullMealName}
              </Text>
            </View>
            {isExpanded ? (
              <ChevronUp size={20} color={colors.textSecondary} />
            ) : (
              <ChevronDown size={20} color={colors.textSecondary} />
            )}
          </Pressable>
          {amountControl}
        </View>
      ) : (
        <View style={styles.topRow}>
          <View style={[styles.nameRow, { flex: 1 }]}>
            <NativeText style={styles.foodEmoji}>{getFoodEmoji(items[0]?.name ?? '', items[0]?.emoji)}</NativeText>
            <Text style={[styles.itemName, styles.singleItemName, { color: colors.text }]}>
              {items[0]?.name ?? ''}
            </Text>
          </View>
          {amountControl}
        </View>
      )}
      {isMultiItem && isExpanded ? (
        <View style={styles.itemsList}>
          {items.map((item, idx) => {
            const itemFactor = (Math.min(100, Math.max(1, item.portionPercent ?? 100)) / 100)
              * Math.max(0, item.quantityMultiplier ?? 1) * portionFactor;
            return <View key={item.id} style={styles.subItemBlock}>
              <View style={styles.nameRow}>
                <NativeText style={styles.foodEmoji}>{getFoodEmoji(item.name, item.emoji)}</NativeText>
                <Text style={[styles.itemName, styles.expandedItemName, { color: colors.text }]}>
                  {item.name}
                </Text>
                {onItemAmountPress ? renderAmountControl(
                  item.portionPercent,
                  item.quantityMultiplier ?? 1,
                  () => onItemAmountPress(item),
                  amountColor
                ) : null}
              </View>
              <View style={styles.chipsRow}>
                <View style={[styles.chip, { backgroundColor: colors.chip }]}>
                  <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                    Calories {formatNumber(item.calories * itemFactor)}
                  </Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.chip }]}>
                  <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                    Carbs {formatMacroValue(item.carbs * itemFactor, 'g')}
                  </Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.chip }]}>
                  <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                    Protein {formatMacroValue(item.protein * itemFactor, 'g')}
                  </Text>
                </View>
                <View style={[styles.chip, { backgroundColor: colors.chip }]}>
                  <Text style={[styles.chipText, { color: colors.textSecondary }]}>
                    Fat {formatMacroValue(item.fat * itemFactor, 'g')}
                  </Text>
                </View>
              </View>
              {idx < items.length - 1 ? (
                <View style={[styles.itemDivider, { backgroundColor: colors.border }]} />
              ) : null}
            </View>
          })}
        </View>
      ) : null}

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
              accessibilityLabel="Remove from saved foods"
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  multiSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  summaryNameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  summaryMealName: {
    flex: 1,
    flexShrink: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minWidth: 0,
  },
  singleItemName: { flex: 1, flexShrink: 1, minWidth: 0 },
  expandedItemName: { flex: 1, flexShrink: 1 },
  foodEmoji: {
    fontSize: 16,
    lineHeight: 20,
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
  amountControl: { flexShrink: 0 },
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
