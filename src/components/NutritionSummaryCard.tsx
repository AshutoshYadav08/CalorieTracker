import { AppText as Text } from '@/components/AppText';
import { Flame, PieChart } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DualProgressBar } from '@/components/DualProgressBar';
import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import type { MacroTargets, MacroTotals, MealStatus } from '@/types/nutrition';
import { formatMacroValue, formatNumber } from '@/utils/nutrition';

interface NutritionSummaryCardProps {
  consumed: MacroTotals;
  planned: MacroTotals;
  targets: MacroTargets;
  compact?: boolean;
  compactStatus?: MealStatus;
}

export function NutritionSummaryCard({
  consumed,
  planned,
  targets,
  compact = false,
  compactStatus = 'consumed',
}: NutritionSummaryCardProps) {
  const { colors } = useAppTheme();
  const compactTotals = compactStatus === 'planned' ? planned : consumed;

  if (compact) {
    const compactStats = [
      { label: 'Cal', value: formatNumber(compactTotals.calories) },
      { label: 'Carbs', value: `${formatMacroValue(compactTotals.carbs)}g` },
      { label: 'Protein', value: `${formatMacroValue(compactTotals.protein)}g` },
      { label: 'Fat', value: `${formatMacroValue(compactTotals.fat)}g` },
    ];

    return (
      <View style={[styles.compactCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {compactStats.map((stat) => (
          <View key={stat.label} style={styles.compactStat}>
            <Text style={[styles.compactLabel, { color: colors.textSecondary }]}>{stat.label}</Text>
            <Text style={[styles.compactValue, { color: colors.text }]} numberOfLines={1}>
              {stat.value}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  const macroColumns = [
    {
      key: 'carbs',
      label: 'Carbs (g)',
      consumedValue: consumed.carbs,
      plannedValue: planned.carbs,
      targetValue: targets.carbsGrams,
    },
    {
      key: 'protein',
      label: 'Protein (g)',
      consumedValue: consumed.protein,
      plannedValue: planned.protein,
      targetValue: targets.proteinGrams,
    },
    {
      key: 'fat',
      label: 'Fat (g)',
      consumedValue: consumed.fat,
      plannedValue: planned.fat,
      targetValue: targets.fatGrams,
    },
  ] as const;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.sectionHeader}>
        <Flame size={18} color={colors.consumed} fill={colors.consumed} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Calories</Text>
      </View>

      <DualProgressBar
        consumed={consumed.calories}
        planned={planned.calories}
        target={targets.calories}
        height={5}
      />

      <View style={styles.caloriesStatsRow}>
        <View style={styles.statColumnLeft}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Consumed</Text>
          <Text style={[styles.calorieNumber, { color: colors.consumed }]}>
            {formatNumber(consumed.calories)}
          </Text>
        </View>

        <View style={styles.statColumnCenter}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Planned</Text>
          <Text style={[styles.calorieNumber, { color: colors.plannedText }]}>
            {formatNumber(planned.calories)}
          </Text>
        </View>

        <View style={styles.statColumnRight}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total / target</Text>
          <Text style={[styles.calorieNumber, { color: colors.text }]}>
            {formatNumber(consumed.calories + planned.calories)} / {formatNumber(targets.calories)}
          </Text>
        </View>
      </View>

      <View style={[styles.sectionHeader, styles.macrosHeader]}>
        <PieChart size={18} color={colors.macrosAccent} />
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Macros</Text>
      </View>

      <View style={styles.macrosRow}>
        {macroColumns.map((col) => (
          <View key={col.key} style={styles.macroColumn}>
            <Text style={[styles.macroLabel, { color: colors.textSecondary }]}>{col.label}</Text>
            <DualProgressBar
              consumed={col.consumedValue}
              planned={col.plannedValue}
              target={col.targetValue}
              height={4}
            />
            <Text style={styles.macroNumbers} numberOfLines={1}>
              <Text style={{ color: colors.textSecondary }}>(</Text>
              <Text style={[styles.macroBold, { color: colors.consumed }]}>
                {formatMacroValue(col.consumedValue)}
              </Text>
              <Text style={{ color: colors.textSecondary }}>+</Text>
              <Text style={[styles.macroBold, { color: colors.plannedText }]}>
                {formatMacroValue(col.plannedValue)}
              </Text>
              <Text style={{ color: colors.textSecondary }}>) </Text>
              <Text style={[styles.macroBold, { color: colors.text }]}>
                {formatMacroValue(col.consumedValue + col.plannedValue)}
              </Text>
              <Text style={[styles.macroTarget, { color: colors.text }]}>
                /{formatNumber(col.targetValue)}
              </Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  macrosHeader: {
    marginTop: Spacing.xs,
  },
  sectionTitle: {
    fontSize: Typography.sm,
    fontWeight: '600',
  },
  caloriesStatsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: Spacing.xxs,
  },
  statColumnLeft: {
    flex: 1,
    alignItems: 'flex-start',
  },
  statColumnCenter: {
    flex: 1,
    alignItems: 'center',
  },
  statColumnRight: {
    flex: 1,
    alignItems: 'flex-end',
  },
  statLabel: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  calorieNumber: {
    fontSize: Typography.sm,
    fontWeight: '700',
    marginTop: 2,
  },
  macrosRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  macroColumn: {
    flex: 1,
    gap: Spacing.xs,
  },
  macroLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  macroNumbers: {
    fontSize: 12,
  },
  macroBold: {
    fontWeight: '700',
  },
  macroTarget: {
    fontWeight: '700',
  },
  compactCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
  },
  compactStat: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  compactLabel: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  compactValue: {
    flexShrink: 1,
    fontSize: Typography.xs,
    fontWeight: '700',
  },
});
