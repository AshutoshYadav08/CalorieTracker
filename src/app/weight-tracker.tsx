import { router } from 'expo-router';
import { ArrowLeft, Check, Pencil, Trash2, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText as Text } from '@/components/AppText';
import { AppFontFamilies } from '@/constants/appFonts';
import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';
import { weightApi, type WeightEntry } from '@/services/weightApi';

type RangeOption = { key: '7' | '30' | '90' | 'all'; label: string; days: number | null };

const RANGE_OPTIONS: RangeOption[] = [
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
  { key: '90', label: '3 months', days: 90 },
  { key: 'all', label: 'All', days: null },
];

function parseWeight(value: string): number | null {
  const weight = Number(value.trim().replace(',', '.'));
  return Number.isFinite(weight) && weight > 0 && weight <= 500 ? weight : null;
}

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatWeight(weightKg: number): string {
  return Number.isInteger(weightKg) ? String(weightKg) : weightKg.toFixed(1);
}

function WeightProgressGraph({
  entries,
  targetWeightKg,
}: {
  entries: WeightEntry[];
  targetWeightKg: number | null;
}) {
  const { colors } = useAppTheme();
  const chartWidth = 360;
  const chartHeight = 220;
  const left = 46;
  const right = 12;
  const top = 16;
  const bottom = 34;
  const plotWidth = chartWidth - left - right;
  const plotHeight = chartHeight - top - bottom;

  if (entries.length === 0) {
    return (
      <View style={[styles.graphEmpty, { backgroundColor: colors.surface }]}>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No weight entries in this range.</Text>
        <Text style={[styles.emptyHint, { color: colors.textMuted }]}>Log your weight to see your progress.</Text>
      </View>
    );
  }

  const chronological = [...entries].sort(
    (a, b) => new Date(a.loggedAt).getTime() - new Date(b.loggedAt).getTime()
  );
  const weights = chronological.map((entry) => entry.weightKg);
  if (targetWeightKg !== null) weights.push(targetWeightKg);
  let minWeight = Math.min(...weights);
  let maxWeight = Math.max(...weights);
  if (minWeight === maxWeight) {
    minWeight -= 1;
    maxWeight += 1;
  } else {
    const padding = (maxWeight - minWeight) * 0.15;
    minWeight -= padding;
    maxWeight += padding;
  }

  const firstTime = new Date(chronological[0].loggedAt).getTime();
  const lastTime = new Date(chronological[chronological.length - 1].loggedAt).getTime();
  const timeSpan = lastTime - firstTime;
  const points = chronological.map((entry, index) => {
    const timestamp = new Date(entry.loggedAt).getTime();
    const x = timeSpan === 0
      ? left + plotWidth / 2
      : left + ((timestamp - firstTime) / timeSpan) * plotWidth;
    const y = top + ((maxWeight - entry.weightKg) / (maxWeight - minWeight)) * plotHeight;
    return { x, y, id: `${entry.id}_${index}` };
  });
  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  const targetY = targetWeightKg === null
    ? null
    : top + ((maxWeight - targetWeightKg) / (maxWeight - minWeight)) * plotHeight;
  const gridWeights = [maxWeight, (maxWeight + minWeight) / 2, minWeight];
  const dateLabel = (timestamp: string) =>
    new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <View style={styles.graphWrap}>
      <Svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
        {gridWeights.map((weight, index) => {
          const y = top + (index / 2) * plotHeight;
          return (
            <React.Fragment key={`grid-${index}`}>
              <Line x1={left} y1={y} x2={chartWidth - right} y2={y} stroke={colors.border} strokeWidth={1} />
              <SvgText x={left - 8} y={y + 4} fill={colors.textSecondary} fontFamily={AppFontFamilies.medium} fontSize={10} textAnchor="end">
                {weight.toFixed(1)}
              </SvgText>
            </React.Fragment>
          );
        })}
        {targetY !== null ? (
          <>
            <Line
              x1={left}
              y1={targetY}
              x2={chartWidth - right}
              y2={targetY}
              stroke={colors.plannedText}
              strokeWidth={1.5}
              strokeDasharray="5 5"
            />
            <SvgText x={chartWidth - right} y={Math.max(top + 10, targetY - 5)} fill={colors.plannedText} fontFamily={AppFontFamilies.medium} fontSize={10} textAnchor="end">
              Target
            </SvgText>
          </>
        ) : null}
        {points.length > 1 ? (
          <Path d={linePath} fill="none" stroke={colors.consumed} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        ) : null}
        {points.map((point) => (
          <Circle key={point.id} cx={point.x} cy={point.y} r={4.5} fill={colors.consumed} stroke={colors.background} strokeWidth={2} />
        ))}
        <SvgText x={left} y={chartHeight - 8} fill={colors.textSecondary} fontFamily={AppFontFamilies.medium} fontSize={10}>
          {dateLabel(chronological[0].loggedAt)}
        </SvgText>
        {chronological.length > 1 ? (
          <SvgText x={chartWidth - right} y={chartHeight - 8} fill={colors.textSecondary} fontFamily={AppFontFamilies.medium} fontSize={10} textAnchor="end">
            {dateLabel(chronological[chronological.length - 1].loggedAt)}
          </SvgText>
        ) : null}
      </Svg>
      <Text style={[styles.graphUnit, { color: colors.textSecondary }]}>Weight (kg)</Text>
    </View>
  );
}

export default function WeightTrackerScreen() {
  const { colors } = useAppTheme();
  const { isReady, user } = useAuth();
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [targetWeightKg, setTargetWeightKg] = useState<number | null>(null);
  const [currentWeightInput, setCurrentWeightInput] = useState('');
  const [targetWeightInput, setTargetWeightInput] = useState('');
  const [inputModal, setInputModal] = useState<'current' | 'target' | null>(null);
  const [range, setRange] = useState<RangeOption['key']>('30');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingWeight, setEditingWeight] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [rangeReferenceTime] = useState(() => Date.now());

  useEffect(() => {
    if (!isReady) return;
    let active = true;
    void weightApi
      .load(user?.id ?? null)
      .then((snapshot) => {
        if (!active) return;
        setEntries(snapshot.entries);
        setTargetWeightKg(snapshot.targetWeightKg);
        setTargetWeightInput(snapshot.targetWeightKg === null ? '' : String(snapshot.targetWeightKg));
        setCurrentWeightInput(snapshot.entries[0] ? formatWeight(snapshot.entries[0].weightKg) : '');
        void weightApi.sync(user?.id ?? null).then((syncedSnapshot) => {
          if (!active) return;
          setEntries(syncedSnapshot.entries);
          setTargetWeightKg(syncedSnapshot.targetWeightKg);
          setTargetWeightInput(syncedSnapshot.targetWeightKg === null ? '' : String(syncedSnapshot.targetWeightKg));
          setCurrentWeightInput(syncedSnapshot.entries[0] ? formatWeight(syncedSnapshot.entries[0].weightKg) : '');
        });
      })
      .catch((error: unknown) => {
        if (active) Alert.alert('Could not load weight data', error instanceof Error ? error.message : 'Please try again.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isReady, user?.id]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !isReady) return;
      void weightApi.sync(user?.id ?? null).then((snapshot) => {
        setEntries(snapshot.entries);
        setTargetWeightKg(snapshot.targetWeightKg);
        setTargetWeightInput(snapshot.targetWeightKg === null ? '' : String(snapshot.targetWeightKg));
        setCurrentWeightInput(snapshot.entries[0] ? formatWeight(snapshot.entries[0].weightKg) : '');
      }).catch((error: unknown) => console.warn('Could not sync weight data:', error));
    });
    return () => subscription.remove();
  }, [isReady, user?.id]);

  const filteredEntries = useMemo(() => {
    const option = RANGE_OPTIONS.find((item) => item.key === range);
    if (!option?.days) return [...entries].sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
    const cutoff = rangeReferenceTime - option.days * 24 * 60 * 60 * 1000;
    return entries
      .filter((entry) => new Date(entry.loggedAt).getTime() >= cutoff)
      .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  }, [entries, range, rangeReferenceTime]);

  const handleLogWeight = async (): Promise<boolean> => {
    const weight = parseWeight(currentWeightInput);
    if (weight === null || isSaving) {
      Alert.alert('Check your weight', 'Enter a valid weight in kilograms.');
      return false;
    }
    setIsSaving(true);
    try {
      const entry = await weightApi.addEntry(user?.id ?? null, weight);
      setEntries((current) => [entry, ...current]);
      setCurrentWeightInput(formatWeight(entry.weightKg));
      setRange('all');
      return true;
    } catch (error) {
      Alert.alert('Could not save weight', error instanceof Error ? error.message : 'Please try again.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveTarget = async (): Promise<boolean> => {
    const target = targetWeightInput.trim() ? parseWeight(targetWeightInput) : null;
    if (targetWeightInput.trim() && target === null) {
      Alert.alert('Check your target', 'Enter a valid target weight in kilograms.');
      return false;
    }
    setIsSaving(true);
    try {
      await weightApi.saveTarget(user?.id ?? null, target);
      setTargetWeightKg(target);
      return true;
    } catch (error) {
      Alert.alert('Could not save target', error instanceof Error ? error.message : 'Please try again.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateEntry = async (entryId: string) => {
    const weight = parseWeight(editingWeight);
    if (weight === null || isSaving) {
      Alert.alert('Check your weight', 'Enter a valid weight in kilograms.');
      return;
    }
    setIsSaving(true);
    try {
      await weightApi.updateEntry(user?.id ?? null, entryId, weight);
      setEntries((current) => current.map((entry) => entry.id === entryId ? { ...entry, weightKg: weight } : entry));
      if (entries[0]?.id === entryId) setCurrentWeightInput(formatWeight(weight));
      setEditingId(null);
    } catch (error) {
      Alert.alert('Could not update entry', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEntry = (entryId: string) => {
    Alert.alert('Delete weight entry', 'This entry will be removed from your history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setIsSaving(true);
            try {
              await weightApi.deleteEntry(user?.id ?? null, entryId);
              const nextEntries = entries.filter((entry) => entry.id !== entryId);
              setEntries(nextEntries);
              if (entries[0]?.id === entryId) {
                setCurrentWeightInput(nextEntries[0] ? formatWeight(nextEntries[0].weightKg) : '');
              }
            } catch (error) {
              Alert.alert('Could not delete entry', error instanceof Error ? error.message : 'Please try again.');
            } finally {
              setIsSaving(false);
            }
          })();
        },
      },
    ]);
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
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.65 : 1 }]}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Weight Tracker</Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.inputsRow}>
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Current weight</Text>
              <Pressable
                onPress={() => { setCurrentWeightInput(entries[0] ? formatWeight(entries[0].weightKg) : currentWeightInput); setInputModal('current'); }}
                disabled={isLoading}
                accessibilityRole="button"
                accessibilityLabel="Enter current weight"
                style={({ pressed }) => [styles.weightInputWrap, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}>
                <Text style={[styles.weightDisplayValue, { color: currentWeightInput ? colors.text : colors.textMuted }]}>
                  {currentWeightInput || 'Tap to log'}
                </Text>
                <Text style={[styles.unitLabel, { color: colors.textSecondary }]}>kg</Text>
              </Pressable>
            </View>
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Target weight</Text>
              <Pressable
                onPress={() => setInputModal('target')}
                disabled={isLoading}
                accessibilityRole="button"
                accessibilityLabel="Set target weight"
                style={({ pressed }) => [styles.weightInputWrap, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}>
                <Text style={[styles.weightDisplayValue, { color: targetWeightInput ? colors.text : colors.textMuted }]}>
                  {targetWeightInput || 'Tap to set'}
                </Text>
                <Text style={[styles.unitLabel, { color: colors.textSecondary }]}>kg</Text>
              </Pressable>
            </View>
          </View>

          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Weight progress</Text>
                {targetWeightKg !== null ? (
                  <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>Target {formatWeight(targetWeightKg)} kg</Text>
                ) : null}
              </View>
              {entries.length > 0 ? (
                <Text style={[styles.currentValue, { color: colors.text }]}>{formatWeight(entries[0].weightKg)} kg</Text>
              ) : null}
            </View>
            <View style={styles.rangeRow}>
              {RANGE_OPTIONS.map((option) => {
                const selected = range === option.key;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => setRange(option.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [styles.rangeButton, { backgroundColor: selected ? colors.actionPrimary : colors.surface, opacity: pressed ? 0.75 : 1 }]}>
                    <Text style={[styles.rangeText, { color: selected ? colors.actionPrimaryText : colors.textSecondary }]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <WeightProgressGraph entries={filteredEntries} targetWeightKg={targetWeightKg} />
          </View>

          <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Weight history</Text>
              <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>{entries.length} {entries.length === 1 ? 'entry' : 'entries'}</Text>
            </View>

            {isLoading ? (
              <ActivityIndicator color={colors.consumed} />
            ) : entries.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>Your saved weight entries will appear here.</Text>
            ) : (
              entries.map((entry) => (
                <View key={entry.id} style={[styles.entryRow, { borderTopColor: colors.border }]}>
                  <View style={styles.entryMain}>
                    <Text style={[styles.entryWeight, { color: colors.text }]}>{formatWeight(entry.weightKg)} kg</Text>
                    <Text style={[styles.entryDate, { color: colors.textSecondary }]}>{formatTimestamp(entry.loggedAt)}</Text>
                  </View>
                  {editingId === entry.id ? (
                    <View style={styles.editActions}>
                      <TextInput
                        value={editingWeight}
                        onChangeText={setEditingWeight}
                        keyboardType="decimal-pad"
                        accessibilityLabel="Edit weight in kilograms"
                        style={[styles.editInput, { color: colors.text, borderColor: colors.border }]}
                      />
                      <Pressable onPress={() => void handleUpdateEntry(entry.id)} accessibilityRole="button" accessibilityLabel="Save edited weight" style={styles.smallAction}>
                        <Check size={18} color={colors.consumed} />
                      </Pressable>
                      <Pressable onPress={() => setEditingId(null)} accessibilityRole="button" accessibilityLabel="Cancel editing weight" style={styles.smallAction}>
                        <X size={18} color={colors.textSecondary} />
                      </Pressable>
                    </View>
                  ) : (
                    <View style={styles.entryActions}>
                      <Pressable
                        onPress={() => {
                          setEditingId(entry.id);
                          setEditingWeight(formatWeight(entry.weightKg));
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Edit weight entry"
                        style={styles.smallAction}>
                        <Pencil size={17} color={colors.textSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => handleDeleteEntry(entry.id)}
                        accessibilityRole="button"
                        accessibilityLabel="Delete weight entry"
                        style={styles.smallAction}>
                        <Trash2 size={17} color={colors.danger} />
                      </Pressable>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal
        visible={inputModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setInputModal(null)}>
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {inputModal === 'current' ? 'Log current weight' : 'Set target weight'}
            </Text>
            <Text style={[styles.modalDescription, { color: colors.textSecondary }]}>
              {inputModal === 'current' ? 'Enter your weight in kilograms.' : 'Enter a target in kilograms, or leave blank to clear it.'}
            </Text>
            <View style={[styles.modalInputWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <TextInput
                autoFocus
                value={inputModal === 'current' ? currentWeightInput : targetWeightInput}
                onChangeText={inputModal === 'current' ? setCurrentWeightInput : setTargetWeightInput}
                keyboardType="decimal-pad"
                placeholder="0.0"
                placeholderTextColor={colors.textMuted}
                style={[styles.weightInput, { color: colors.text }]}
                accessibilityLabel={inputModal === 'current' ? 'Current weight in kilograms' : 'Target weight in kilograms'}
              />
              <Text style={[styles.unitLabel, { color: colors.textSecondary }]}>kg</Text>
            </View>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setInputModal(null)}
                disabled={isSaving}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaryButton, { borderColor: colors.border, opacity: pressed || isSaving ? 0.65 : 1 }]}>
                <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  void (async () => {
                    const saved = inputModal === 'current'
                      ? await handleLogWeight()
                      : await handleSaveTarget();
                    if (saved) setInputModal(null);
                  })();
                }}
                disabled={isSaving}
                accessibilityRole="button"
                style={({ pressed }) => [styles.primaryButton, { backgroundColor: colors.actionPrimary, opacity: pressed || isSaving ? 0.65 : 1 }]}>
                {isSaving ? <ActivityIndicator size="small" color={colors.actionPrimaryText} /> : null}
                <Text style={[styles.primaryButtonText, { color: colors.actionPrimaryText }]}>
                  {inputModal === 'current' ? 'Log weight' : 'Save target'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, alignItems: 'center' },
  page: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  backButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: Typography.lg, fontWeight: '600' },
  scrollView: { flex: 1 },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
  inputsRow: { flexDirection: 'row', gap: Spacing.sm },
  inputGroup: { flex: 1, gap: Spacing.xs },
  inputLabel: { fontSize: Typography.xs, fontWeight: '600' },
  weightInputWrap: { minHeight: 48, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.sm },
  weightDisplayValue: { flex: 1, minWidth: 0, paddingVertical: Spacing.xs, fontSize: Typography.md },
  weightInput: { flex: 1, minWidth: 0, paddingVertical: Spacing.xs, fontSize: Typography.md },
  unitLabel: { fontSize: Typography.xs, fontWeight: '500' },
  primaryButton: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, borderRadius: Radius.md, paddingHorizontal: Spacing.sm },
  primaryButtonText: { fontSize: Typography.sm, fontWeight: '600' },
  secondaryButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md },
  secondaryButtonText: { fontSize: Typography.sm, fontWeight: '600' },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: Spacing.lg, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  modalCard: { width: '100%', maxWidth: 420, alignSelf: 'center', gap: Spacing.md, borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.lg },
  modalTitle: { fontSize: Typography.lg, fontWeight: '700' },
  modalDescription: { fontSize: Typography.sm, lineHeight: 19 },
  modalInputWrap: { minHeight: 50, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.sm },
  modalActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
  sectionCard: { borderWidth: 1, borderRadius: Radius.lg, padding: Spacing.md, gap: Spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  sectionTitle: { fontSize: Typography.md, fontWeight: '700' },
  sectionSubtitle: { marginTop: 2, fontSize: Typography.xs },
  currentValue: { fontSize: Typography.md, fontWeight: '700' },
  rangeRow: { flexDirection: 'row', gap: Spacing.xs },
  rangeButton: { flex: 1, minHeight: 32, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill, paddingHorizontal: Spacing.xs },
  rangeText: { fontSize: Typography.xs, fontWeight: '600' },
  graphWrap: { alignItems: 'center' },
  graphUnit: { marginTop: -Spacing.xs, fontSize: Typography.xs },
  graphEmpty: { minHeight: 190, width: '100%', alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, gap: Spacing.xs },
  emptyText: { textAlign: 'center', fontSize: Typography.sm },
  emptyHint: { fontSize: Typography.xs },
  entryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.md },
  entryMain: { flex: 1, gap: 3 },
  entryWeight: { fontSize: Typography.md, fontWeight: '700' },
  entryDate: { fontSize: Typography.xs },
  entryActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  editActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  editInput: { width: 68, height: 36, borderWidth: 1, borderRadius: Radius.sm, paddingHorizontal: Spacing.xs, textAlign: 'center' },
  smallAction: { minWidth: 34, minHeight: 34, alignItems: 'center', justifyContent: 'center' },
});
