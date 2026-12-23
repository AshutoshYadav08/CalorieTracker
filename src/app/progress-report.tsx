import { router } from 'expo-router';
import { ArrowLeft, CalendarDays } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/AdBanner';
import { CalendarModal } from '@/components/CalendarModal';
import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';
import type { MacroTotals, MealEntry } from '@/types/nutrition';
import { addDays, formatHeaderDate, getTodayDateKey } from '@/utils/date';
import { formatMacroValue, formatNumber, sumMealEntries } from '@/utils/nutrition';

type RangeKey = '7' | '30' | '90' | 'custom';
type PickerKey = 'start' | 'end' | null;

const RANGE_OPTIONS: { key: RangeKey; label: string; days?: number }[] = [
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
  { key: '90', label: '3 months', days: 90 },
  { key: 'custom', label: 'Custom' },
];

interface ReportRow {
  dateKey: string;
  totals: MacroTotals;
}

function getDateKeys(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  for (let dateKey = startDate; dateKey <= endDate; dateKey = addDays(dateKey, 1)) {
    dates.push(dateKey);
  }
  return dates;
}

function aggregateConsumedMeals(entries: MealEntry[], dateKey: string): MacroTotals {
  return sumMealEntries(entries.filter((entry) => entry.dateKey === dateKey && entry.status === 'consumed'));
}

function formatDelta(value: number, unit: string): string {
  const amount = Math.abs(value);
  return `${formatNumber(amount)} ${unit}`;
}

export default function ProgressReportScreen() {
  const { colors } = useAppTheme();
  const { goals, macroTargets, getMealsByDateRange, isLoading: nutritionLoading, dataRevision } = useNutrition();
  const [initialDates] = useState(() => {
    const endDate = getTodayDateKey();
    return { startDate: addDays(endDate, -6), endDate };
  });
  const [range, setRange] = useState<RangeKey>('7');
  const [rangeDates, setRangeDates] = useState(initialDates);
  const [picker, setPicker] = useState<PickerKey>(null);
  const [entries, setEntries] = useState<MealEntry[]>([]);
  const [loadedRange, setLoadedRange] = useState('');
  const [errorForRange, setErrorForRange] = useState<{ key: string; message: string } | null>(null);

  const rangeKey = `${rangeDates.startDate}:${rangeDates.endDate}`;
  const dateKeys = useMemo(
    () => getDateKeys(rangeDates.startDate, rangeDates.endDate),
    [rangeDates.startDate, rangeDates.endDate]
  );
  const isLoading = nutritionLoading || loadedRange !== rangeKey;
  const loadError = errorForRange?.key === rangeKey ? errorForRange.message : null;

  useEffect(() => {
    let active = true;
    void getMealsByDateRange(rangeDates.startDate, rangeDates.endDate)
      .then((loadedEntries) => {
        if (!active) return;
        setEntries(loadedEntries);
        setErrorForRange(null);
        setLoadedRange(rangeKey);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setErrorForRange({
          key: rangeKey,
          message: cause instanceof Error ? cause.message : 'Could not load this report.',
        });
        setLoadedRange(rangeKey);
      });
    return () => {
      active = false;
    };
  }, [dataRevision, getMealsByDateRange, rangeDates.endDate, rangeDates.startDate, rangeKey]);

  const rows = useMemo<ReportRow[]>(
    () => dateKeys.map((dateKey) => ({ dateKey, totals: aggregateConsumedMeals(entries, dateKey) })),
    [dateKeys, entries]
  );
  const overallTotals = useMemo(
    () =>
      rows.reduce<MacroTotals>(
        (sum, row) => ({
          calories: sum.calories + row.totals.calories,
          carbs: sum.carbs + row.totals.carbs,
          protein: sum.protein + row.totals.protein,
          fat: sum.fat + row.totals.fat,
        }),
        { calories: 0, carbs: 0, protein: 0, fat: 0 }
      ),
    [rows]
  );
  const totalTargets = {
    calories: goals.calories * dateKeys.length,
    carbs: macroTargets.carbsGrams * dateKeys.length,
    protein: macroTargets.proteinGrams * dateKeys.length,
    fat: macroTargets.fatGrams * dateKeys.length,
  };
  const overallRemaining = totalTargets.calories - overallTotals.calories;

  const choosePreset = (option: (typeof RANGE_OPTIONS)[number]) => {
    setRange(option.key);
    if (option.days) {
      const endDate = getTodayDateKey();
      setRangeDates({ startDate: addDays(endDate, 1 - option.days), endDate });
    }
  };

  const handleCalendarDate = (pickedDate: string) => {
    const today = getTodayDateKey();
    const date = pickedDate > today ? today : pickedDate;
    setRange('custom');
    setRangeDates((current) => {
      if (picker === 'start') {
        return {
          startDate: date,
          endDate: current.endDate < date ? date : current.endDate,
        };
      }
      return {
        startDate: current.startDate > date ? date : current.startDate,
        endDate: date,
      };
    });
    setPicker(null);
  };

  const analysisItems = [
    { label: 'Calories', value: overallTotals.calories, target: totalTargets.calories, unit: 'kcal' },
    { label: 'Protein', value: overallTotals.protein, target: totalTargets.protein, unit: 'g' },
    { label: 'Fat', value: overallTotals.fat, target: totalTargets.fat, unit: 'g' },
    { label: 'Carbs', value: overallTotals.carbs, target: totalTargets.carbs, unit: 'g' },
  ];

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.page}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.65 : 1 }]}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Progress Report</Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>Consumed nutrition by date</Text>
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          <View style={styles.rangeCard}>
            <View style={styles.rangeRow}>
              {RANGE_OPTIONS.map((option) => {
                const selected = range === option.key;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => choosePreset(option)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.rangeButton,
                      {
                        backgroundColor: selected ? colors.actionPrimary : colors.surface,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}>
                    <Text style={[styles.rangeLabel, { color: selected ? colors.actionPrimaryText : colors.textSecondary }]}>
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {range === 'custom' ? (
              <View style={styles.customRangeRow}>
                <Pressable
                  onPress={() => setPicker('start')}
                  accessibilityRole="button"
                  accessibilityLabel="Choose report start date"
                  style={[styles.dateButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <CalendarDays size={15} color={colors.textSecondary} />
                  <Text style={[styles.dateButtonText, { color: colors.text }]}>{formatHeaderDate(rangeDates.startDate)}</Text>
                </Pressable>
                <Text style={[styles.toLabel, { color: colors.textSecondary }]}>to</Text>
                <Pressable
                  onPress={() => setPicker('end')}
                  accessibilityRole="button"
                  accessibilityLabel="Choose report end date"
                  style={[styles.dateButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <CalendarDays size={15} color={colors.textSecondary} />
                  <Text style={[styles.dateButtonText, { color: colors.text }]}>{formatHeaderDate(rangeDates.endDate)}</Text>
                </Pressable>
              </View>
            ) : (
              <Text style={[styles.rangeSummary, { color: colors.textSecondary }]}>
                {formatHeaderDate(rangeDates.startDate)} – {formatHeaderDate(rangeDates.endDate)}
              </Text>
            )}
          </View>

          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Daily breakdown</Text>
              <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>{dateKeys.length} days</Text>
            </View>
            {isLoading ? (
              <View style={styles.loadingState}>
                <ActivityIndicator color={colors.consumed} />
                <Text style={[styles.emptyMessage, { color: colors.textSecondary }]}>Loading report…</Text>
              </View>
            ) : loadError ? (
              <Text style={[styles.errorMessage, { color: colors.danger }]}>{loadError}</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <View>
                  <View style={[styles.tableHeader, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.dateColumn, styles.tableHeaderText, { color: colors.textSecondary }]}>Date</Text>
                    <Text style={[styles.caloriesColumn, styles.tableHeaderText, { color: colors.textSecondary }]}>Consumed</Text>
                    <Text style={[styles.macroColumn, styles.tableHeaderText, { color: colors.textSecondary }]}>Protein</Text>
                    <Text style={[styles.macroColumn, styles.tableHeaderText, { color: colors.textSecondary }]}>Fat</Text>
                    <Text style={[styles.macroColumn, styles.tableHeaderText, { color: colors.textSecondary }]}>Carbs</Text>
                    <Text style={[styles.remainingColumn, styles.tableHeaderText, { color: colors.textSecondary }]}>Remaining</Text>
                  </View>

                  {rows.map((row, index) => (
                    <View
                      key={row.dateKey}
                      style={[styles.tableRow, { borderBottomColor: colors.border, backgroundColor: index % 2 ? colors.background : colors.card }]}>
                      <Text style={[styles.dateColumn, styles.tableCell, { color: colors.text }]}>{formatHeaderDate(row.dateKey).replace(/ \d{4}$/, '')}</Text>
                      <Text style={[styles.caloriesColumn, styles.tableCell, { color: colors.text }]}>{formatNumber(row.totals.calories)}</Text>
                      <Text style={[styles.macroColumn, styles.tableCell, { color: colors.text }]}>{formatMacroValue(row.totals.protein, 'g')}</Text>
                      <Text style={[styles.macroColumn, styles.tableCell, { color: colors.text }]}>{formatMacroValue(row.totals.fat, 'g')}</Text>
                      <Text style={[styles.macroColumn, styles.tableCell, { color: colors.text }]}>{formatMacroValue(row.totals.carbs, 'g')}</Text>
                      <Text style={[styles.remainingColumn, styles.tableCell, { color: row.totals.calories > goals.calories ? colors.goalOverText : colors.goalUnderText }]}>
                        {formatNumber(goals.calories - row.totals.calories)}
                      </Text>
                    </View>
                  ))}

                  <View style={[styles.tableTotalRow, { backgroundColor: colors.surface }]}>
                    <Text style={[styles.dateColumn, styles.tableTotalText, { color: colors.text }]}>Overall</Text>
                    <Text style={[styles.caloriesColumn, styles.tableTotalText, { color: colors.text }]}>{formatNumber(overallTotals.calories)}</Text>
                    <Text style={[styles.macroColumn, styles.tableTotalText, { color: colors.text }]}>{formatMacroValue(overallTotals.protein, 'g')}</Text>
                    <Text style={[styles.macroColumn, styles.tableTotalText, { color: colors.text }]}>{formatMacroValue(overallTotals.fat, 'g')}</Text>
                    <Text style={[styles.macroColumn, styles.tableTotalText, { color: colors.text }]}>{formatMacroValue(overallTotals.carbs, 'g')}</Text>
                    <Text style={[styles.remainingColumn, styles.tableTotalText, { color: overallRemaining < 0 ? colors.goalOverText : colors.goalUnderText }]}>{formatNumber(overallRemaining)}</Text>
                  </View>
                </View>
              </ScrollView>
            )}
            {!isLoading && !loadError ? (
              <Text style={[styles.tableHint, { color: colors.textMuted }]}>Consumed values exclude planned meals. Remaining shows the daily calorie goal minus calories consumed.</Text>
            ) : null}
          </View>

          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Range analysis</Text>
            {isLoading ? (
              <Text style={[styles.analysisIntro, { color: colors.textSecondary }]}>Updating this range…</Text>
            ) : loadError ? (
              <Text style={[styles.errorMessage, { color: colors.danger }]}>Analysis is unavailable until the report loads.</Text>
            ) : (
              <>
                <Text style={[styles.analysisIntro, { color: colors.textSecondary }]}>Compared with your goals for {dateKeys.length} days</Text>
                <View style={styles.analysisGrid}>
                  {analysisItems.map((item) => {
                    const difference = item.value - item.target;
                    const isOver = difference > 0;
                    const isUnder = difference < 0;
                    const label = isOver ? 'Over' : isUnder ? 'Under' : 'On target';
                    const color = isOver ? colors.goalOverText : isUnder ? colors.goalUnderText : colors.textSecondary;
                    const value = isOver || isUnder ? `${label} by ${formatDelta(difference, item.unit)}` : label;
                    return (
                      <View key={item.label} style={[styles.analysisItem, { backgroundColor: isOver ? colors.goalOverBg : isUnder ? colors.goalUnderBg : colors.surface }]}>
                        <Text style={[styles.analysisLabel, { color: colors.textSecondary }]}>{item.label}</Text>
                        <Text style={[styles.analysisValue, { color }]}>{value}</Text>
                        <Text style={[styles.analysisTarget, { color: colors.textMuted }]}>Goal {formatDelta(item.target, item.unit)}</Text>
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        </ScrollView>

        <AdBanner placement="progress_report" variant="anchored" />
      </View>

      <CalendarModal
        visible={picker === 'start'}
        selectedDate={rangeDates.startDate}
        onSelectDate={handleCalendarDate}
        onClose={() => setPicker(null)}
      />
      <CalendarModal
        visible={picker === 'end'}
        selectedDate={rangeDates.endDate}
        onSelectDate={handleCalendarDate}
        onClose={() => setPicker(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, alignItems: 'center' },
  page: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  backButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, gap: 2 },
  headerTitle: { fontSize: Typography.lg, fontWeight: '700' },
  headerSubtitle: { fontSize: Typography.xs },
  scrollView: { flex: 1 },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
  rangeCard: { gap: Spacing.md },
  rangeRow: { flexDirection: 'row', gap: Spacing.xs },
  rangeButton: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill, paddingHorizontal: Spacing.xs },
  rangeLabel: { fontSize: Typography.xs, fontWeight: '600' },
  rangeSummary: { fontSize: Typography.xs },
  customRangeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.xs },
  dateButton: { flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.xs },
  dateButtonText: { fontSize: Typography.xs, fontWeight: '500' },
  toLabel: { fontSize: Typography.xs },
  sectionCard: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: Typography.md, fontWeight: '700' },
  sectionSubtitle: { fontSize: Typography.xs },
  loadingState: { minHeight: 90, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm },
  emptyMessage: { fontSize: Typography.sm },
  errorMessage: { fontSize: Typography.sm },
  tableHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 38, borderTopLeftRadius: Radius.sm, borderTopRightRadius: Radius.sm },
  tableRow: { flexDirection: 'row', alignItems: 'center', minHeight: 42, borderBottomWidth: StyleSheet.hairlineWidth },
  tableTotalRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomLeftRadius: Radius.sm, borderBottomRightRadius: Radius.sm },
  dateColumn: { width: 82, paddingHorizontal: Spacing.xs },
  caloriesColumn: { width: 84, paddingHorizontal: Spacing.xs, textAlign: 'right' },
  macroColumn: { width: 72, paddingHorizontal: Spacing.xs, textAlign: 'right' },
  remainingColumn: { width: 94, paddingHorizontal: Spacing.xs, textAlign: 'right' },
  tableHeaderText: { fontSize: Typography.xs, fontWeight: '600' },
  tableCell: { fontSize: Typography.xs },
  tableTotalText: { fontSize: Typography.xs, fontWeight: '700' },
  tableHint: { fontSize: Typography.xs, lineHeight: 17 },
  analysisIntro: { marginTop: -Spacing.sm, fontSize: Typography.xs },
  analysisGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  analysisItem: { width: '48%', minHeight: 84, justifyContent: 'center', gap: 3, borderRadius: Radius.md, padding: Spacing.sm },
  analysisLabel: { fontSize: Typography.xs, fontWeight: '600' },
  analysisValue: { fontSize: Typography.sm, fontWeight: '700' },
  analysisTarget: { fontSize: Typography.xs },
});
