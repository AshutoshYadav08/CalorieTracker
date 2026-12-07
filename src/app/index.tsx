import { router, type Href } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/AppHeader';
import { CalendarModal } from '@/components/CalendarModal';
import { MealCard } from '@/components/MealCard';
import { MealOptionsModal } from '@/components/MealOptionsModal';
import { MealPortionModal } from '@/components/MealPortionModal';
import { MealTimeModal } from '@/components/MealTimeModal';
import { NutritionSummaryCard } from '@/components/NutritionSummaryCard';
import { QuickInputBar } from '@/components/QuickInputBar';
import { SegmentedControl, type SegmentOption } from '@/components/SegmentedControl';
import { SideDrawer } from '@/components/SideDrawer';
import { WeekDayStrip } from '@/components/WeekDayStrip';
import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';
import type { MealEntry, MealStatus } from '@/types/nutrition';
import { formatTimeLabel } from '@/utils/date';

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const {
    selectedDate,
    setSelectedDate,
    activeStatus,
    setActiveStatus,
    consumedMeals,
    plannedMeals,
    consumedTotals,
    plannedTotals,
    macroTargets,
    weeklyConsumedCalories,
    togglePlannedEntry,
    updateMealTime,
    updateMealPortion,
    deleteMeal,
    isMealSaved,
    toggleSavedMeal,
    isLoading,
  } = useNutrition();

  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [optionsEntry, setOptionsEntry] = useState<MealEntry | null>(null);
  const [timeEntry, setTimeEntry] = useState<MealEntry | null>(null);
  const [portionEntry, setPortionEntry] = useState<MealEntry | null>(null);
  const [isSummaryCompact, setIsSummaryCompact] = useState(false);
  const summaryCompactRef = useRef(false);

  const segmentOptions = useMemo<SegmentOption<MealStatus>[]>(
    () => [
      { key: 'consumed', label: 'Consumed', dotColor: colors.consumed },
      { key: 'planned', label: 'Planned', dotColor: colors.planned },
    ],
    [colors.consumed, colors.planned]
  );

  const displayedMeals = activeStatus === 'consumed' ? consumedMeals : plannedMeals;

  const handleMealsScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = event.nativeEvent.contentOffset.y;
    if (!summaryCompactRef.current && offset > 100) {
      summaryCompactRef.current = true;
      setIsSummaryCompact(true);
    } else if (summaryCompactRef.current && offset < 12) {
      summaryCompactRef.current = false;
      setIsSummaryCompact(false);
    }
  };

  const handleOpenAddMeal = () => {
    router.push('/add-meal');
  };

  const handleEditMeal = (entry: MealEntry) => {
    router.push({ pathname: '/edit-meal', params: { id: entry.id } });
  };

  const handleReplaceMeal = (entry: MealEntry) => {
    const previousMealName = entry.name?.trim() || entry.items
      .map((item) => `${item.name}${item.quantity ? ` ${item.quantity}` : ''}`)
      .join(' and ');
    router.push({
      pathname: '/add-meal',
      params: { replaceId: entry.id, initialQuery: previousMealName },
    });
  };

  const handleAdjustMacros = (entry: MealEntry) => {
    router.push({ pathname: '/adjust-macros', params: { id: entry.id } });
  };

  const handleToggleSaved = async (entry: MealEntry) => {
    await toggleSavedMeal(entry.items);
  };

  const handleDeleteMeal = (entry: MealEntry) => {
    Alert.alert('Delete Meal', 'Are you sure you want to delete this meal?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteMeal(entry.id);
        },
      },
    ]);
  };

  const handleMoveToPlanned = async (entry: MealEntry) => {
    await togglePlannedEntry(entry.id);
  };

  const handleSaveMealTime = async (time: Date) => {
    if (!timeEntry) return;
    await updateMealTime(timeEntry.id, time);
    setTimeEntry(null);
  };

  const handleSaveMealPortion = async (portionPercent: number) => {
    if (!portionEntry) return;
    await updateMealPortion(portionEntry.id, portionPercent);
    setPortionEntry(null);
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.pageContainer}>
        <AppHeader
          selectedDate={selectedDate}
          isCalendarOpen={isCalendarOpen}
          onOpenMenu={() => setIsDrawerOpen(true)}
          onToggleCalendar={() => setIsCalendarOpen((prev) => !prev)}
        />

        <WeekDayStrip
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          consumedCaloriesByDate={weeklyConsumedCalories}
          dailyCalorieTarget={macroTargets.calories}
        />

        <View style={styles.dashboard}>
          <NutritionSummaryCard
            consumed={consumedTotals}
            planned={plannedTotals}
            targets={macroTargets}
            compact={isSummaryCompact}
            compactStatus={activeStatus}
          />

          <SegmentedControl
            options={segmentOptions}
            value={activeStatus}
            onChange={setActiveStatus}
            compact
          />
        </View>

        <FlatList
          data={isLoading ? [] : displayedMeals}
          keyExtractor={(entry) => entry.id}
          renderItem={({ item: entry }) => (
            <MealCard
              items={entry.items}
              portionPercent={entry.portionPercent ?? 100}
              mealName={entry.name}
              targets={macroTargets}
              footerVariant={activeStatus}
              timestampLabel={
                activeStatus === 'consumed' ? formatTimeLabel(entry.loggedAt) : undefined
              }
              onTogglePlanned={() => togglePlannedEntry(entry.id)}
              onMorePress={() => setOptionsEntry(entry)}
              onPortionPress={() => setPortionEntry(entry)}
            />
          )}
          ListEmptyComponent={(
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {isLoading ? 'Loading meals...' : `No ${activeStatus} meals for this day`}
              </Text>
              {!isLoading ? (
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  Tap the input box below to log or plan a meal.
                </Text>
              ) : null}
            </View>
          )}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          onScroll={handleMealsScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          updateCellsBatchingPeriod={40}
        />

        <QuickInputBar onPressInput={handleOpenAddMeal} onPressAdd={handleOpenAddMeal} />
      </View>

      <CalendarModal
        visible={isCalendarOpen}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onClose={() => setIsCalendarOpen(false)}
      />

      <SideDrawer
        visible={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onNavigateDailyGoals={() => router.push('/daily-goals')}
        onNavigateWeightTracker={() => router.push('/weight-tracker' as Href)}
        onNavigateProgressReport={() => router.push('/progress-report' as Href)}
        onNavigateAccount={() => router.push('/account' as Href)}
      />

      <MealOptionsModal
        entry={optionsEntry}
        isSaved={optionsEntry ? isMealSaved(optionsEntry.items) : false}
        onClose={() => setOptionsEntry(null)}
        onEditMeal={handleEditMeal}
        onReplaceMeal={handleReplaceMeal}
        onAdjustMacros={handleAdjustMacros}
        onToggleSaved={handleToggleSaved}
        onDeleteMeal={handleDeleteMeal}
        onMoveToPlanned={handleMoveToPlanned}
        onChangeTime={setTimeEntry}
      />
      <MealTimeModal
        key={`meal-time-${timeEntry?.id ?? 'closed'}`}
        entry={timeEntry}
        onClose={() => setTimeEntry(null)}
        onSave={handleSaveMealTime}
      />
      <MealPortionModal
        key={`meal-portion-${portionEntry?.id ?? 'closed'}`}
        entry={portionEntry}
        onClose={() => setPortionEntry(null)}
        onSave={handleSaveMealPortion}
      />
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
  scrollView: {
    flex: 1,
  },
  dashboard: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  emptyCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  emptyTitle: {
    fontSize: Typography.base,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: Typography.sm,
    textAlign: 'center',
  },
});
