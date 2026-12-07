import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, Check, Info } from 'lucide-react-native';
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

import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';
import type { DailyGoals } from '@/types/nutrition';

type Goal = 'lose' | 'maintain' | 'gain';
type EquationSex = 'female' | 'male';
type Activity = 'sedentary' | 'light' | 'moderate' | 'active';
type Pace = 0.25 | 0.5 | 0.75 | 1;
type Step = 'goal' | 'age' | 'sex' | 'height' | 'weight' | 'activity' | 'pace' | 'result';

const ACTIVITY_LEVELS: { key: Activity; title: string; detail: string; factor: number }[] = [
  { key: 'sedentary', title: 'Mostly sitting', detail: 'Little planned exercise', factor: 1.2 },
  { key: 'light', title: 'Lightly active', detail: 'Light exercise 1–3 days a week', factor: 1.375 },
  { key: 'moderate', title: 'Moderately active', detail: 'Moderate exercise 3–5 days a week', factor: 1.55 },
  { key: 'active', title: 'Very active', detail: 'Hard exercise or physical work most days', factor: 1.725 },
];

const FLOW: Step[] = ['goal', 'age', 'sex', 'height', 'weight', 'activity', 'pace', 'result'];

function numericValue(value: string): number {
  return Number(value.replace(/[^0-9.]/g, '')) || 0;
}

function calculateTargets(input: {
  age: number;
  height: number;
  weight: number;
  sex: EquationSex;
  activity: Activity;
  goal: Goal;
  pace: Pace;
}) {
  const bmr =
    10 * input.weight +
    6.25 * input.height -
    5 * input.age +
    (input.sex === 'male' ? 5 : -161);
  const activityFactor = ACTIVITY_LEVELS.find((level) => level.key === input.activity)?.factor ?? 1.2;
  const maintenanceCalories = Math.round(bmr * activityFactor);
  let suggestedCalories = maintenanceCalories;
  let adjustment = 0;

  if (input.goal === 'lose') {
    // 7,700 kcal/kg is a rough static conversion; cap the daily deficit and target.
    adjustment = Math.min(1000, Math.round((input.pace * 7700) / 7));
    suggestedCalories = Math.max(1200, maintenanceCalories - adjustment);
  } else if (input.goal === 'gain') {
    // Use a modest surplus; weekly scale change is highly variable.
    adjustment = Math.min(500, Math.round((input.pace * 7700) / 7));
    suggestedCalories = maintenanceCalories + adjustment;
  }

  return { bmr: Math.round(bmr), maintenanceCalories, suggestedCalories, adjustment };
}

export default function CalorieCalculatorScreen() {
  const { colors } = useAppTheme();
  const { goals, updateGoals } = useNutrition();
  const [step, setStep] = useState<Step>('goal');
  const [goal, setGoal] = useState<Goal | null>(null);
  const [ageText, setAgeText] = useState('');
  const [sex, setSex] = useState<EquationSex | null>(null);
  const [heightText, setHeightText] = useState('');
  const [weightText, setWeightText] = useState('');
  const [activity, setActivity] = useState<Activity | null>(null);
  const [pace, setPace] = useState<Pace>(0.5);
  const [isSaving, setIsSaving] = useState(false);

  const flow = useMemo(
    () => (goal === 'maintain' ? FLOW.filter((item) => item !== 'pace') : FLOW),
    [goal]
  );
  const currentIndex = flow.indexOf(step);
  const calculated = useMemo(() => {
    if (!goal || !sex || !activity) return null;
    return calculateTargets({
      age: numericValue(ageText),
      height: numericValue(heightText),
      weight: numericValue(weightText),
      sex,
      activity,
      goal,
      pace,
    });
  }, [ageText, activity, goal, heightText, pace, sex, weightText]);

  const canContinue = (() => {
    switch (step) {
      case 'goal':
        return goal !== null;
      case 'age':
        return numericValue(ageText) >= 18 && numericValue(ageText) <= 100;
      case 'sex':
        return sex !== null;
      case 'height':
        return numericValue(heightText) >= 100 && numericValue(heightText) <= 250;
      case 'weight':
        return numericValue(weightText) >= 30 && numericValue(weightText) <= 300;
      case 'activity':
        return activity !== null;
      case 'pace':
        return true;
      default:
        return false;
    }
  })();

  const handleNext = () => {
    if (!canContinue) return;
    const nextStep = flow[Math.min(currentIndex + 1, flow.length - 1)];
    if (nextStep) setStep(nextStep);
  };

  const handleBack = () => {
    if (step === 'goal') {
      router.back();
      return;
    }
    const previousStep = flow[Math.max(0, currentIndex - 1)];
    if (previousStep) setStep(previousStep);
  };

  const handleApply = async () => {
    if (!calculated || isSaving) return;
    setIsSaving(true);
    try {
      const nextGoals: DailyGoals = { ...goals, calories: calculated.suggestedCalories };
      await updateGoals(nextGoals);
      router.back();
    } finally {
      setIsSaving(false);
    }
  };

  const currentStepNumber = currentIndex + 1;
  const totalSteps = flow.length;

  const renderChoice = (
    selected: boolean,
    title: string,
    detail: string,
    onPress: () => void
  ) => (
    <Pressable
      key={title}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.choice,
        {
          backgroundColor: selected ? colors.surfaceMuted : colors.surface,
          borderColor: selected ? colors.consumed : colors.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <View style={styles.choiceCopy}>
        <Text style={[styles.choiceTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.choiceDetail, { color: colors.textSecondary }]}>{detail}</Text>
      </View>
      {selected ? <Check size={18} color={colors.consumed} /> : null}
    </Pressable>
  );

  const titleByStep: Record<Step, string> = {
    goal: 'What is your goal?',
    age: 'How old are you?',
    sex: 'Which equation should we use?',
    height: 'How tall are you?',
    weight: 'What is your current weight?',
    activity: 'How active are you?',
    pace: goal === 'gain' ? 'How quickly do you want to gain?' : 'How quickly do you want to lose?',
    result: 'Your suggested calorie goal',
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.page}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable
            onPress={handleBack}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={step === 'goal' ? 'Close calculator' : 'Previous step'}
            style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.65 : 1 }]}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Calorie calculator</Text>
            {step !== 'result' ? (
              <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                Step {currentStepNumber} of {totalSteps - 1}
              </Text>
            ) : null}
          </View>
          <View style={styles.backButton} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Text style={[styles.stepTitle, { color: colors.text }]}>{titleByStep[step]}</Text>

          {step === 'goal' ? (
            <View style={styles.choices}>
              {renderChoice(goal === 'lose', 'Lose weight', 'Set a calorie deficit.', () => setGoal('lose'))}
              {renderChoice(goal === 'maintain', 'Maintain weight', 'Estimate calories to stay around your current weight.', () => setGoal('maintain'))}
              {renderChoice(goal === 'gain', 'Gain weight', 'Set a modest calorie surplus.', () => setGoal('gain'))}
            </View>
          ) : null}

          {step === 'age' ? (
            <>
              <TextInput
                value={ageText}
                onChangeText={setAgeText}
                keyboardType="number-pad"
                placeholder="Age in years"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
              <Text style={[styles.helper, { color: colors.textSecondary }]}>This calculator is designed for adults aged 18–100.</Text>
            </>
          ) : null}

          {step === 'sex' ? (
            <>
              <View style={styles.choices}>
                {renderChoice(sex === 'female', 'Female', 'Uses the female coefficient in the estimate.', () => setSex('female'))}
                {renderChoice(sex === 'male', 'Male', 'Uses the male coefficient in the estimate.', () => setSex('male'))}
              </View>
              <Text style={[styles.helper, { color: colors.textSecondary }]}>This input is used only for the calorie equation.</Text>
            </>
          ) : null}

          {step === 'height' ? (
            <>
              <View style={styles.inputRow}>
                <TextInput
                  value={heightText}
                  onChangeText={setHeightText}
                  keyboardType="number-pad"
                  placeholder="Height"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, styles.flexInput, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
                />
                <Text style={[styles.unit, { color: colors.textSecondary }]}>cm</Text>
              </View>
              <Text style={[styles.helper, { color: colors.textSecondary }]}>Enter a height between 100 and 250 cm.</Text>
            </>
          ) : null}

          {step === 'weight' ? (
            <>
              <View style={styles.inputRow}>
                <TextInput
                  value={weightText}
                  onChangeText={setWeightText}
                  keyboardType="decimal-pad"
                  placeholder="Current weight"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, styles.flexInput, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
                />
                <Text style={[styles.unit, { color: colors.textSecondary }]}>kg</Text>
              </View>
              <Text style={[styles.helper, { color: colors.textSecondary }]}>Enter a weight between 30 and 300 kg.</Text>
            </>
          ) : null}

          {step === 'activity' ? (
            <View style={styles.choices}>
              {ACTIVITY_LEVELS.map((level) =>
                renderChoice(
                  activity === level.key,
                  level.title,
                  level.detail,
                  () => setActivity(level.key)
                )
              )}
            </View>
          ) : null}

          {step === 'pace' ? (
            <>
              <View style={styles.choices}>
                {([0.25, 0.5, 0.75, 1] as Pace[]).map((rate) =>
                  renderChoice(
                    pace === rate,
                    `${rate} kg per week`,
                    rate === 1
                      ? 'Fast pace; the calorie adjustment is capped for safety.'
                      : 'An approximate weekly rate; actual results vary.',
                    () => setPace(rate)
                  )
                )}
              </View>
              {goal === 'gain' ? (
                <Text style={[styles.helper, { color: colors.textSecondary }]}>For weight gain, the suggested surplus is capped at 500 calories per day.</Text>
              ) : (
                <Text style={[styles.helper, { color: colors.textSecondary }]}>For weight loss, the suggested deficit is capped at 1,000 calories per day and the target will not go below 1,200 calories.</Text>
              )}
            </>
          ) : null}

          {step === 'result' && calculated ? (
            <>
              <View style={[styles.resultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.resultNumber, { color: colors.text }]}>{calculated.suggestedCalories}</Text>
                <Text style={[styles.resultUnit, { color: colors.textSecondary }]}>calories per day</Text>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>Estimated maintenance</Text>
                  <Text style={[styles.resultValue, { color: colors.text }]}>{calculated.maintenanceCalories} kcal</Text>
                </View>
                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>Resting estimate</Text>
                  <Text style={[styles.resultValue, { color: colors.text }]}>{calculated.bmr} kcal</Text>
                </View>
              </View>
              <View style={[styles.note, { backgroundColor: colors.surfaceMuted }]}>
                <Info size={17} color={colors.textSecondary} />
                <Text style={[styles.noteText, { color: colors.textSecondary }]}>This is an estimate for adults, not medical advice. Calorie needs vary and estimates may be inaccurate. Talk with a health professional if you are pregnant, have a medical condition, or need a specialized plan.</Text>
              </View>
            </>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {step === 'result' ? (
            <>
              <Pressable
                onPress={() => router.back()}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryButton, { borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}>
                <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Keep current goal</Text>
              </Pressable>
              <Pressable
                onPress={handleApply}
                disabled={isSaving}
                accessibilityRole="button"
                style={({ pressed }) => [styles.primaryButton, { backgroundColor: colors.actionPrimary, opacity: isSaving ? 0.5 : pressed ? 0.8 : 1 }]}>
                <Text style={[styles.primaryButtonText, { color: colors.actionPrimaryText }]}>Set suggested target</Text>
                <Check size={18} color={colors.actionPrimaryText} />
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={handleNext}
              disabled={!canContinue}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryButton, { backgroundColor: colors.actionPrimary, opacity: !canContinue ? 0.4 : pressed ? 0.8 : 1 }]}>
              <Text style={[styles.primaryButtonText, { color: colors.actionPrimaryText }]}>Continue</Text>
              <ArrowRight size={18} color={colors.actionPrimaryText} />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, alignItems: 'center' },
  page: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: Typography.md, fontWeight: '600' },
  progressText: { marginTop: 2, fontSize: Typography.xs },
  scrollView: { flex: 1 },
  content: { padding: Spacing.lg, gap: Spacing.md },
  stepTitle: { marginBottom: Spacing.xs, fontSize: Typography.xl, fontWeight: '700' },
  choices: { gap: Spacing.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  choiceCopy: { flex: 1, gap: 3 },
  choiceTitle: { fontSize: Typography.md, fontWeight: '600' },
  choiceDetail: { fontSize: Typography.sm, lineHeight: 17 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: Typography.lg,
  },
  flexInput: { flex: 1 },
  unit: { fontSize: Typography.md, fontWeight: '600' },
  helper: { fontSize: Typography.sm, lineHeight: 19 },
  resultCard: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.lg, gap: Spacing.sm },
  resultNumber: { fontSize: 40, fontWeight: '700', textAlign: 'center' },
  resultUnit: { marginTop: -Spacing.sm, marginBottom: Spacing.sm, textAlign: 'center', fontSize: Typography.md },
  divider: { height: 1, marginVertical: Spacing.xs },
  resultRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  resultLabel: { fontSize: Typography.sm },
  resultValue: { fontSize: Typography.sm, fontWeight: '600' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, padding: Spacing.md, borderRadius: Radius.md },
  noteText: { flex: 1, fontSize: Typography.xs, lineHeight: 17 },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.md, gap: Spacing.sm },
  primaryButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, borderRadius: Radius.md, paddingHorizontal: Spacing.lg },
  primaryButtonText: { fontSize: Typography.md, fontWeight: '600' },
  secondaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: Radius.md },
  secondaryButtonText: { fontSize: Typography.sm, fontWeight: '500' },
});
