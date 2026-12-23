import { AppText as Text } from '@/components/AppText';
import { router, type Href } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, PanResponder, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/AdBanner';
import { AppHeader } from '@/components/AppHeader';
import { CalendarModal } from '@/components/CalendarModal';
import { MealCard } from '@/components/MealCard';
import { MealOptionsModal } from '@/components/MealOptionsModal';
import { MealPortionModal } from '@/components/MealPortionModal';
import { MealTimeModal } from '@/components/MealTimeModal';
import { NutritionDashboard, type NutritionDashboardHandle } from '@/components/NutritionDashboard';
import { QuickInputBar } from '@/components/QuickInputBar';
import type { SegmentOption } from '@/components/SegmentedControl';
import { SideDrawer } from '@/components/SideDrawer';
import { WeekDayStrip } from '@/components/WeekDayStrip';
import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';
import type { FoodItem, MealEntry, MealStatus } from '@/types/nutrition';
import { formatTimeLabel } from '@/utils/date';
import { useGoalsOnboardingDone } from '@/services/onboarding';
import { Redirect } from 'expo-router';

type HomeFeedItem =
  | { kind: 'meal'; key: string; entry: MealEntry }
  | { kind: 'ad'; key: string };

const EMPTY_FEED_ITEMS: HomeFeedItem[] = [];
const AD_FEED_INTERVAL = 3;
const COMPACT_DASHBOARD_SCROLL_THRESHOLD = 150;
const EXPAND_DASHBOARD_AT_LIST_TOP = 1;
const SWIPE_MIN_DISTANCE = 50;
const SWIPE_MIN_VELOCITY = 0.4;

function HomeContent() {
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
    updateMealQuantity,
    updateMealItemAmount,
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
  const [portionItem, setPortionItem] = useState<FoodItem | null>(null);
  const nutritionDashboardRef = useRef<NutritionDashboardHandle>(null);
  const summaryCompactRef = useRef(false);

  const segmentOptions = useMemo<SegmentOption<MealStatus>[]>(
    () => [
      { key: 'consumed', label: 'Consumed', dotColor: colors.consumed },
      { key: 'planned', label: 'Planned', dotColor: colors.planned },
    ],
    [colors.consumed, colors.planned]
  );

  const displayedMeals = activeStatus === 'consumed' ? consumedMeals : plannedMeals;

  // Horizontal swipe on the home content switches between Consumed and Planned.
  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) =>
          Math.abs(gesture.dx) > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.8,
        onPanResponderRelease: (_event, gesture) => {
          const farEnough = Math.abs(gesture.dx) >= SWIPE_MIN_DISTANCE;
          const fastEnough = Math.abs(gesture.vx) >= SWIPE_MIN_VELOCITY;
          if (!farEnough && !fastEnough) return;
          if (gesture.dx < 0 && activeStatus === 'consumed') {
            setActiveStatus('planned');
          } else if (gesture.dx > 0 && activeStatus === 'planned') {
            setActiveStatus('consumed');
          }
        },
      }),
    [activeStatus, setActiveStatus]
  );

  const handleMealsScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = event.nativeEvent.contentOffset.y;
    if (!summaryCompactRef.current && offset > COMPACT_DASHBOARD_SCROLL_THRESHOLD) {
      summaryCompactRef.current = true;
      nutritionDashboardRef.current?.setCompact(true);
    } else if (summaryCompactRef.current && offset <= EXPAND_DASHBOARD_AT_LIST_TOP) {
      summaryCompactRef.current = false;
      nutritionDashboardRef.current?.setCompact(false);
    }
  }, []);

  const handleOpenAddMeal = (initialQuery = '') => {
    router.push({ pathname: '/add-meal', params: initialQuery ? { initialQuery } : {} });
  };

  const handleOpenScanner = (scanMode: 'label' | 'food', scanSource: 'camera' | 'library') => {
    router.push({ pathname: '/add-meal', params: { scanMode, scanSource } });
  };

  const handleEditMeal = (entry: MealEntry) => {
    router.push({ pathname: '/edit-meal', params: { id: entry.id } });
  };

  const handleReplaceMeal = (entry: MealEntry) => {
    const previousMealName = entry.name?.trim() || entry.items
      .map((item) => item.name)
      .join(' and ');
    router.push({
      pathname: '/add-meal',
      params: { replaceId: entry.id, initialQuery: previousMealName },
    });
  };

  const handleToggleSaved = async (entry: MealEntry) => {
    await toggleSavedMeal(entry.items);
  };

  const handleDeleteMeal = (entry: MealEntry) => {
    Alert.alert('Delete Food', 'Are you sure you want to delete this food entry?', [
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

  const handleSaveMealPortion = async (mode: 'serving' | 'quantity', value: number, itemId?: string) => {
    if (!portionEntry) return;
    if (itemId) await updateMealItemAmount(portionEntry.id, itemId, mode, value);
    else if (mode === 'serving') await updateMealPortion(portionEntry.id, value);
    else await updateMealQuantity(portionEntry.id, value);
    setPortionEntry(null);
    setPortionItem(null);
  };

  const feedItems = useMemo<HomeFeedItem[]>(() => {
    if (displayedMeals.length === 0) return EMPTY_FEED_ITEMS;

    const items: HomeFeedItem[] = [];
    displayedMeals.forEach((entry, index) => {
      items.push({ kind: 'meal', key: entry.id, entry });
      if ((index + 1) % AD_FEED_INTERVAL === 0) {
        items.push({
          kind: 'ad',
          key: `ad-${selectedDate}-${activeStatus}-${index}`,
        });
      }
    });

    if (displayedMeals.length < AD_FEED_INTERVAL) {
      items.push({
        kind: 'ad',
        key: `ad-${selectedDate}-${activeStatus}-tail`,
      });
    }

    return items;
  }, [activeStatus, displayedMeals, selectedDate]);

  const renderFeedItem = useCallback(
    ({ item }: { item: HomeFeedItem }) => {
      if (item.kind === 'ad') {
        return <AdBanner placement="meal_feed" variant="inline" />;
      }

      const entry = item.entry;
      return (
        <MealCard
          items={entry.items}
          portionPercent={entry.portionPercent}
          quantityMultiplier={entry.quantityMultiplier ?? 1}
          mealName={entry.name}
          mealEmoji={entry.emoji}
          targets={macroTargets}
          footerVariant={activeStatus}
          timestampLabel={activeStatus === 'consumed' ? formatTimeLabel(entry.loggedAt) : undefined}
          onTogglePlanned={() => togglePlannedEntry(entry.id)}
          onMorePress={() => setOptionsEntry(entry)}
          onPortionPress={() => {
            setPortionEntry(entry);
            setPortionItem(null);
          }}
          onItemAmountPress={(foodItem) => {
            setPortionEntry(entry);
            setPortionItem(foodItem);
          }}
        />
      );
    },
    [activeStatus, macroTargets, togglePlannedEntry]
  );
  const keyExtractor = useCallback((item: HomeFeedItem) => item.key, []);

  const emptyMealsComponent = useMemo(
    () => (
      <View
        style={[
          styles.emptyCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {isLoading ? 'Loading food...' : `No ${activeStatus} food entries for this day`}
        </Text>
        {!isLoading ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Tap the input box below to log or plan food.
          </Text>
        ) : null}
      </View>
    ),
    [activeStatus, colors, isLoading]
  );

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

        <View style={styles.swipeArea} {...swipeResponder.panHandlers}>
          <NutritionDashboard
            ref={nutritionDashboardRef}
            consumed={consumedTotals}
            planned={plannedTotals}
            targets={macroTargets}
            activeStatus={activeStatus}
            options={segmentOptions}
            onStatusChange={setActiveStatus}
          />

          <FlatList
            data={isLoading ? EMPTY_FEED_ITEMS : feedItems}
            keyExtractor={keyExtractor}
            renderItem={renderFeedItem}
            ListEmptyComponent={emptyMealsComponent}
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
        </View>

        <QuickInputBar
          onPressInput={() => handleOpenAddMeal()}
          onPressScanLabel={(source) => handleOpenScanner('label', source)}
          onPressScanFood={(source) => handleOpenScanner('food', source)}
        />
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
        key={`meal-portion-${portionEntry?.id ?? 'closed'}-${portionItem?.id ?? 'food'}`}
        entry={portionEntry}
        item={portionItem}
        onClose={() => { setPortionEntry(null); setPortionItem(null); }}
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
  swipeArea: {
    flex: 1,
  },
  pageContainer: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  scrollView: {
    flex: 1,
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
    textAlign: 'center',
  },
  emptyText: {
    fontSize: Typography.sm,
    textAlign: 'center',
  },
});

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const goalsDone = useGoalsOnboardingDone();

  if (goalsDone === null) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  if (!goalsDone) {
    return <Redirect href={{ pathname: '/daily-goals', params: { onboarding: '1' } }} />;
  }

  return <HomeContent />;
}
