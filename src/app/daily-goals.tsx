import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Calculator } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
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

import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';
import { computeMacroTargets } from '@/utils/nutrition';

function parseNumericInput(text: string): number {
  const cleaned = text.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}

export default function DailyGoalsScreen() {
  const { colors } = useAppTheme();
  const { goals, updateGoals } = useNutrition();

  const [caloriesInput, setCaloriesInput] = useState(String(goals.calories));
  const [carbsInput, setCarbsInput] = useState(String(goals.carbsPercent));
  const [proteinInput, setProteinInput] = useState(String(goals.proteinPercent));
  const [fatInput, setFatInput] = useState(String(goals.fatPercent));
  const [savedNotice, setSavedNotice] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setCaloriesInput(String(goals.calories));
    }, [goals.calories])
  );

  const parsedGoals = useMemo(
    () => ({
      calories: parseNumericInput(caloriesInput),
      carbsPercent: parseNumericInput(carbsInput),
      proteinPercent: parseNumericInput(proteinInput),
      fatPercent: parseNumericInput(fatInput),
    }),
    [caloriesInput, carbsInput, proteinInput, fatInput]
  );

  const percentTotal =
    parsedGoals.carbsPercent + parsedGoals.proteinPercent + parsedGoals.fatPercent;
  const isValid = parsedGoals.calories > 0 && percentTotal === 100;
  const previewTargets = useMemo(() => computeMacroTargets(parsedGoals), [parsedGoals]);

  const persistIfValid = async (next: typeof parsedGoals) => {
    const sum = next.carbsPercent + next.proteinPercent + next.fatPercent;
    if (next.calories > 0 && sum === 100) {
      await updateGoals(next);
      setSavedNotice(true);
    } else {
      setSavedNotice(false);
    }
  };

  const handleFieldChange = (
    field: 'calories' | 'carbsPercent' | 'proteinPercent' | 'fatPercent',
    text: string
  ) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (field === 'calories') setCaloriesInput(cleaned);
    if (field === 'carbsPercent') setCarbsInput(cleaned);
    if (field === 'proteinPercent') setProteinInput(cleaned);
    if (field === 'fatPercent') setFatInput(cleaned);

    const next = {
      ...parsedGoals,
      [field]: cleaned ? Number(cleaned) : 0,
    };
    persistIfValid(next);
  };

  const handleBack = async () => {
    if (!isValid) {
      Alert.alert(
        'Check Macro Percentages',
        `Carbs, Protein, and Fat percentages currently total ${percentTotal}%. They must equal 100% to save.`,
        [
          { text: 'Stay', style: 'cancel' },
          { text: 'Discard & Go Back', style: 'destructive', onPress: () => router.back() },
        ]
      );
      return;
    }
    await updateGoals(parsedGoals);
    router.back();
  };

  const handleOpenCalculator = () => {
    router.push('/calorie-calculator');
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.pageContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable
            onPress={handleBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.65 : 1 }]}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Daily Goals</Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Calories</Text>
            <View style={[styles.underlineRow, { borderBottomColor: colors.borderStrong }]}>
              <TextInput
                value={caloriesInput}
                onChangeText={(t) => handleFieldChange('calories', t)}
                keyboardType="number-pad"
                placeholder="1800"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text }]}
              />
            </View>
          </View>

          <Pressable
            onPress={handleOpenCalculator}
            style={({ pressed }) => [styles.calculatorLink, { opacity: pressed ? 0.65 : 1 }]}>
            <Calculator size={16} color={colors.link} />
            <Text style={[styles.calculatorText, { color: colors.link }]}>
              Use daily calorie goal calculator
            </Text>
          </Pressable>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Carbohydrates {previewTargets.carbsGrams}g
            </Text>
            <View style={[styles.underlineRow, { borderBottomColor: colors.borderStrong }]}>
              <TextInput
                value={carbsInput}
                onChangeText={(t) => handleFieldChange('carbsPercent', t)}
                keyboardType="number-pad"
                placeholder="45"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text }]}
              />
              <Text style={[styles.suffix, { color: colors.textSecondary }]}>%</Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Protein {previewTargets.proteinGrams}g
            </Text>
            <View style={[styles.underlineRow, { borderBottomColor: colors.borderStrong }]}>
              <TextInput
                value={proteinInput}
                onChangeText={(t) => handleFieldChange('proteinPercent', t)}
                keyboardType="number-pad"
                placeholder="30"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text }]}
              />
              <Text style={[styles.suffix, { color: colors.textSecondary }]}>%</Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Fat {previewTargets.fatGrams}g
            </Text>
            <View style={[styles.underlineRow, { borderBottomColor: colors.borderStrong }]}>
              <TextInput
                value={fatInput}
                onChangeText={(t) => handleFieldChange('fatPercent', t)}
                keyboardType="number-pad"
                placeholder="25"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text }]}
              />
              <Text style={[styles.suffix, { color: colors.textSecondary }]}>%</Text>
            </View>
          </View>

          {!isValid ? (
            <Text style={[styles.validationText, { color: colors.danger }]}>
              Macro percentages must add up to 100% (currently {percentTotal}%).
            </Text>
          ) : savedNotice ? (
            <Text style={[styles.validationText, { color: colors.consumed }]}>
              Daily goals updated.
            </Text>
          ) : null}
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
    fontSize: Typography.xl,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
  },
  fieldGroup: {
    gap: Spacing.xs,
  },
  fieldLabel: {
    fontSize: Typography.sm,
    fontWeight: '500',
  },
  underlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingVertical: Spacing.xs,
  },
  input: {
    flex: 1,
    fontSize: Typography.lg,
    fontWeight: '500',
    paddingVertical: Spacing.xs,
  },
  suffix: {
    fontSize: Typography.base,
    fontWeight: '500',
    paddingLeft: Spacing.sm,
  },
  calculatorLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  calculatorText: {
    fontSize: Typography.md,
    fontWeight: '500',
  },
  validationText: {
    fontSize: Typography.sm,
    fontWeight: '500',
  },
});
