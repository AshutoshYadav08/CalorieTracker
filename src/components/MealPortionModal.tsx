import { PieChart } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import type { MealEntry } from '@/types/nutrition';
import { formatMacroValue, formatNumber, scaleMacroTotals, sumFoodItems } from '@/utils/nutrition';

interface MealPortionModalProps {
  entry: MealEntry | null;
  onClose: () => void;
  onSave: (portionPercent: number) => Promise<void>;
}

const CHART_SIZE = 232;
const CENTER = CHART_SIZE / 2;
const RADIUS = 88;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const PRESETS = [
  { label: 'Quarter', value: 25 },
  { label: 'Half', value: 50 },
  { label: 'Three-quarter', value: 75 },
  { label: 'Full', value: 100 },
];

export function MealPortionModal({ entry, onClose, onSave }: MealPortionModalProps) {
  const { colors } = useAppTheme();
  const [portion, setPortion] = useState(() => Math.min(100, Math.max(1, entry?.portionPercent ?? 100)));
  const [isSaving, setIsSaving] = useState(false);

  const updateFromChartPoint = useCallback((x: number, y: number) => {
    const dx = x - CENTER;
    const dy = y - CENTER;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    const normalizedAngle = ((angle % 360) + 360) % 360;
    setPortion(Math.min(100, Math.max(1, Math.round((normalizedAngle / 360) * 100))));
  }, []);

  const panResponder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) => updateFromChartPoint(event.nativeEvent.locationX, event.nativeEvent.locationY),
      onPanResponderMove: (event) => updateFromChartPoint(event.nativeEvent.locationX, event.nativeEvent.locationY),
    }),
    [updateFromChartPoint]
  );

  const knobAngle = (portion / 100) * Math.PI * 2 - Math.PI / 2;
  const knobX = CENTER + Math.cos(knobAngle) * RADIUS;
  const knobY = CENTER + Math.sin(knobAngle) * RADIUS;
  const mealLabel = entry?.name?.trim() || entry?.items.map((item) => item.name).join(' + ');
  const portionTotals = scaleMacroTotals(sumFoodItems(entry?.items ?? []), portion);
  const nutritionStats = [
    { label: 'Calories', value: `${formatNumber(portionTotals.calories)} kcal` },
    { label: 'Carbs', value: `${formatMacroValue(portionTotals.carbs)} g` },
    { label: 'Protein', value: `${formatMacroValue(portionTotals.protein)} g` },
    { label: 'Fat', value: `${formatMacroValue(portionTotals.fat)} g` },
  ];

  const handleAccessibilityAction = (name: string) => {
    if (name === 'increment') setPortion((value) => Math.min(100, value + 1));
    if (name === 'decrement') setPortion((value) => Math.max(1, value - 1));
  };

  const handleSave = async () => {
    if (!entry || isSaving) return;
    setIsSaving(true);
    try {
      await onSave(portion);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal visible={Boolean(entry)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.heading}>
            <View style={styles.headingIcon}><PieChart size={19} color={colors.consumed} /></View>
            <View style={styles.headingText}>
              <Text style={[styles.title, { color: colors.text }]}>Change portion</Text>
              {mealLabel ? <Text style={[styles.mealName, { color: colors.textSecondary }]} numberOfLines={1}>{mealLabel}</Text> : null}
            </View>
          </View>

          <View
            {...panResponder.panHandlers}
            accessibilityRole="adjustable"
            accessibilityLabel="Meal portion"
            accessibilityValue={{ min: 1, max: 100, now: portion, text: `${portion}%` }}
            accessibilityActions={[{ name: 'increment', label: 'Increase portion' }, { name: 'decrement', label: 'Decrease portion' }]}
            onAccessibilityAction={(event) => handleAccessibilityAction(event.nativeEvent.actionName)}
            style={styles.chartTouchArea}>
            <Svg width={CHART_SIZE} height={CHART_SIZE}>
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={colors.track}
                strokeWidth={15}
              />
              <Circle
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={colors.consumed}
                strokeWidth={15}
                strokeLinecap="round"
                strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                strokeDashoffset={CIRCUMFERENCE * (1 - portion / 100)}
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
              />
              <Circle cx={knobX} cy={knobY} r={11} fill={colors.consumed} stroke={colors.background} strokeWidth={4} />
            </Svg>
            <View pointerEvents="none" style={styles.chartCenter}>
              <Text style={[styles.percentValue, { color: colors.text }]}>{portion}%</Text>
              <Text style={[styles.percentLabel, { color: colors.textSecondary }]}>of this meal</Text>
            </View>
          </View>

          <Text style={[styles.helper, { color: colors.textSecondary }]}>
            Drag around the circle or choose a preset. Only this share of the meal’s calories and macros will count.
          </Text>

          <View style={[styles.nutritionBreakdown, { backgroundColor: colors.surface }]}>
            {nutritionStats.map((stat) => (
              <View key={stat.label} style={styles.nutritionStat}>
                <Text style={[styles.nutritionLabel, { color: colors.textSecondary }]}>{stat.label}</Text>
                <Text style={[styles.nutritionValue, { color: colors.text }]}>{stat.value}</Text>
              </View>
            ))}
          </View>

          <View style={styles.presets}>
            {PRESETS.map((preset) => {
              const selected = portion === preset.value;
              return (
                <Pressable
                  key={preset.value}
                  onPress={() => setPortion(preset.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [styles.preset, { backgroundColor: selected ? colors.actionPrimary : colors.surface, opacity: pressed ? 0.7 : 1 }]}>
                  <Text style={[styles.presetPercent, { color: selected ? colors.actionPrimaryText : colors.text }]}>{preset.value}%</Text>
                  <Text style={[styles.presetLabel, { color: selected ? colors.actionPrimaryText : colors.textSecondary }]}>{preset.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              disabled={isSaving}
              accessibilityRole="button"
              style={({ pressed }) => [styles.cancelButton, { borderColor: colors.border, opacity: pressed || isSaving ? 0.65 : 1 }]}>
              <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSave()}
              disabled={!entry || isSaving}
              accessibilityRole="button"
              style={({ pressed }) => [styles.saveButton, { backgroundColor: colors.actionPrimary, opacity: !entry || isSaving ? 0.5 : pressed ? 0.75 : 1 }]}>
              {isSaving ? <ActivityIndicator size="small" color={colors.actionPrimaryText} /> : null}
              <Text style={[styles.saveText, { color: colors.actionPrimaryText }]}>Save portion</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.md },
  card: { width: '100%', maxWidth: Math.min(MaxContentWidth, 440), maxHeight: '95%', borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.lg, gap: Spacing.md },
  heading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  headingIcon: { width: 34, height: 34, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 118, 110, 0.12)' },
  headingText: { flex: 1, gap: 2 },
  title: { fontSize: Typography.lg, fontWeight: '700' },
  mealName: { fontSize: Typography.xs },
  chartTouchArea: { alignSelf: 'center', width: CHART_SIZE, height: CHART_SIZE, alignItems: 'center', justifyContent: 'center' },
  chartCenter: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  percentValue: { fontSize: 36, fontWeight: '800' },
  percentLabel: { fontSize: Typography.sm, marginTop: -Spacing.xs },
  helper: { fontSize: Typography.xs, lineHeight: 17, textAlign: 'center' },
  nutritionBreakdown: { flexDirection: 'row', borderRadius: Radius.md, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xs },
  nutritionStat: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2 },
  nutritionLabel: { fontSize: 9, fontWeight: '500' },
  nutritionValue: { fontSize: Typography.xs, fontWeight: '700' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  preset: { flexGrow: 1, flexBasis: '23%', minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, paddingHorizontal: Spacing.xs, gap: 1 },
  presetPercent: { fontSize: Typography.sm, fontWeight: '700' },
  presetLabel: { fontSize: 9 },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
  cancelButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: Radius.md },
  cancelText: { fontSize: Typography.sm, fontWeight: '600' },
  saveButton: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, borderRadius: Radius.md },
  saveText: { fontSize: Typography.sm, fontWeight: '600' },
});
