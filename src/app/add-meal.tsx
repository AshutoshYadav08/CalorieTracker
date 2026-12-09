import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ArrowRight, Bookmark, Clock, Plus } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText as Text } from '@/components/AppText';
import { CustomMealForm } from '@/components/CustomMealForm';
import { MealCard } from '@/components/MealCard';
import { SegmentedControl, type SegmentOption } from '@/components/SegmentedControl';
import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';
import type { FoodItem } from '@/types/nutrition';
import { formatEarlierTimestamp, getTodayDateKey } from '@/utils/date';
import { getFoodEmoji } from '@/utils/nutrition';

type SourceTab = 'saved' | 'earlier' | 'custom';

const DEFAULT_EARLIER_LIMIT = 10;

export default function AddMealScreen() {
  const { colors } = useAppTheme();
  const { replaceId, initialQuery, scanMode, scanSource } = useLocalSearchParams<{
    replaceId?: string;
    initialQuery?: string;
    scanMode?: 'label' | 'food';
    scanSource?: 'camera' | 'library';
  }>();
  const {
    savedMeals,
    earlierMeals,
    macroTargets,
    addMeal,
    analyzeMealQuery,
    updateMealItems,
    updateMealName,
    removeSavedMeal,
    activeStatus,
  } = useNutrition();

  const [query, setQuery] = useState(() => initialQuery ?? '');
  const [sourceTab, setSourceTab] = useState<SourceTab>(() =>
    scanMode === 'label' || scanMode === 'food' ? 'custom' : 'saved'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisItems, setAnalysisItems] = useState<FoodItem[] | null>(null);
  const [analysisFoodName, setAnalysisFoodName] = useState<string | undefined>();
  const initialScan = useMemo(() => {
    if (scanMode !== 'label' && scanMode !== 'food') return undefined;
    return {
      mode: scanMode,
      source: scanSource === 'library' ? 'library' as const : 'camera' as const,
    };
  }, [scanMode, scanSource]);

  const todayKey = getTodayDateKey();
  const normalizedQuery = query.trim().toLowerCase();

  const segmentOptions = useMemo<SegmentOption<SourceTab>[]>(
    () => [
      {
        key: 'saved',
        label: 'Saved foods',
        icon: (color) => <Bookmark size={15} color={color} />,
      },
      {
        key: 'earlier',
        label: 'Added earlier',
        icon: (color) => <Clock size={15} color={color} />,
      },
      {
        key: 'custom',
        label: 'Custom',
        icon: (color) => <Plus size={15} color={color} />,
      },
    ],
    []
  );

  const filteredSaved = useMemo(() => {
    if (!normalizedQuery) return savedMeals;
    return savedMeals.filter((meal) =>
      meal.items.some((item) => item.name.toLowerCase().includes(normalizedQuery))
    );
  }, [savedMeals, normalizedQuery]);

  const filteredEarlier = useMemo(() => {
    if (!normalizedQuery) return earlierMeals.slice(0, DEFAULT_EARLIER_LIMIT);
    return earlierMeals.filter(
      (meal) =>
        meal.name?.toLowerCase().includes(normalizedQuery) ||
        meal.items.some((item) => item.name.toLowerCase().includes(normalizedQuery))
    );
  }, [earlierMeals, normalizedQuery]);

  const handleSubmitQuery = async () => {
    if (!query.trim() || isSubmitting) return;
    setIsSubmitting(true);
    setIsAnalyzing(true);
    try {
      const analysis = await analyzeMealQuery(query);
      setIsAnalyzing(false);
      if (analysis.items.length === 0) {
        Alert.alert('Could not identify food', analysis.error ?? 'Please enter a food or meal.');
        return;
      }
      setAnalysisItems(analysis.items);
      setAnalysisFoodName(analysis.foodName);
      setSourceTab('custom');
      if (analysis.error) {
        Alert.alert('Some foods were skipped', analysis.error);
      }
    } catch (error) {
      Alert.alert(
        'Meal analysis failed',
        error instanceof Error ? error.message : 'Please check your connection and try again.'
      );
    } finally {
      setIsAnalyzing(false);
      setIsSubmitting(false);
    }
  };

  const handleAddTemplate = async (items: FoodItem[], mealName?: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (replaceId) {
        await updateMealItems(replaceId, items);
        if (mealName) {
          await updateMealName(
            replaceId,
            items.length > 1 ? mealName : undefined,
            getFoodEmoji(mealName, items[0]?.emoji)
          );
        }
      } else {
        await addMeal(items, activeStatus, items.length > 1 ? mealName : undefined);
      }
      router.back();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCustomMeal = async (items: FoodItem[], foodName?: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const foodItems: FoodItem[] = items.map((item) => ({
        ...item,
        id: item.id || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      }));
      if (replaceId) {
        await updateMealItems(replaceId, foodItems);
        await updateMealName(
          replaceId,
          foodItems.length > 1 ? foodName : undefined,
          foodName ? getFoodEmoji(foodName, foodItems[0]?.emoji) : undefined
        );
      } else await addMeal(foodItems, activeStatus, foodItems.length > 1 ? foodName : undefined);
      router.back();
    } catch (error) {
      Alert.alert(
        'Could not add custom meal',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveSaved = (savedId: string) => {
    Alert.alert('Remove Saved Food', 'Delete this food from saved foods?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeSavedMeal(savedId);
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.pageContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.searchHeader}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.65 : 1 }]}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>

          <View
            style={[
              styles.inputWrapper,
              {
                backgroundColor: colors.card,
                borderColor: colors.consumed,
              },
            ]}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={replaceId ? 'What would you like instead?' : 'What did you eat?'}
              placeholderTextColor={colors.textMuted}
              autoFocus={!initialScan}
              maxLength={120}
              multiline
              returnKeyType="done"
              onSubmitEditing={handleSubmitQuery}
              style={[styles.textInput, { color: colors.text }]}
            />
            <Text style={[styles.characterCount, { color: colors.textMuted }]}>
              {query.length}/120
            </Text>
          </View>

          <Pressable
            onPress={handleSubmitQuery}
            disabled={!query.trim() || isSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Submit food entry"
            style={({ pressed }) => [
              styles.submitButton,
              {
                backgroundColor: colors.actionPrimary,
                opacity: !query.trim() || isSubmitting ? 0.4 : pressed ? 0.8 : 1,
              },
            ]}>
            {isSubmitting ? (
              <ActivityIndicator size="small" color={colors.actionPrimaryText} />
            ) : (
              <ArrowRight size={20} color={colors.actionPrimaryText} strokeWidth={2.2} />
            )}
          </Pressable>
        </View>

        <View style={styles.segmentContainer}>
          <SegmentedControl
            options={segmentOptions}
            value={sourceTab}
            onChange={setSourceTab}
          />
        </View>

        {isAnalyzing ? (
          <View style={[styles.analysisNotice, { borderColor: colors.border }]}>
            <ActivityIndicator size="small" color={colors.consumed} />
            <Text style={[styles.analysisText, { color: colors.textSecondary }]}>
              Analyzing food calories and macros…
            </Text>
          </View>
        ) : null}

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {sourceTab === 'custom' ? (
            <CustomMealForm
              key={analysisItems?.map((item) => item.id).join(':') ?? `scan-${initialScan?.mode ?? 'manual'}`}
              isSaving={isSubmitting}
              initialItems={analysisItems ?? undefined}
              initialMealName={analysisFoodName}
              initialScan={initialScan}
              onSave={(items, mealName) => void handleCreateCustomMeal(items, mealName)}
            />
          ) : sourceTab === 'saved' ? (
            filteredSaved.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No saved foods match &ldquo;{query.trim()}&rdquo;. Press the arrow button to add
                  it directly.
                </Text>
              </View>
            ) : (
              filteredSaved.map((saved) => (
                <MealCard
                  key={saved.id}
                  items={saved.items}
                  targets={macroTargets}
                  footerVariant="saved"
                  onAdd={() => handleAddTemplate(saved.items)}
                  onPressSavedBadge={() => handleRemoveSaved(saved.id)}
                />
              ))
            )
          ) : filteredEarlier.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {normalizedQuery
                  ? `No earlier foods match "${query.trim()}". Press the arrow button to add it directly.`
                  : 'No foods added yet. Foods you log will appear here.'}
              </Text>
            </View>
          ) : (
            filteredEarlier.map((entry) => (
              <MealCard
                key={entry.id}
                items={entry.items}
                mealName={entry.name}
                mealEmoji={entry.emoji}
                targets={macroTargets}
                footerVariant="earlier"
                timestampLabel={formatEarlierTimestamp(entry.loggedAt, todayKey)}
                onAdd={() => handleAddTemplate(entry.items, entry.name)}
              />
            ))
          )}
        </ScrollView>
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
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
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
  inputWrapper: {
    flex: 1,
    minHeight: 68,
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1.5,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  textInput: {
    minHeight: 40,
    fontSize: Typography.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    paddingHorizontal: 0,
    fontFamily: 'Manrope_400Regular',
  },
  characterCount: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.xs,
    fontSize: Typography.xs,
  },
  submitButton: {
    width: 52,
    height: 52,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentContainer: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  analysisNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
  },
  analysisText: {
    fontSize: Typography.sm,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  emptyCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: Typography.sm,
    textAlign: 'center',
  },
});
