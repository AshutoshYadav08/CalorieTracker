import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import React, { useState } from 'react';
import { AppText as Text } from '@/components/AppText';
import { ActivityIndicator, Alert, Modal, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import type { MealEntry } from '@/types/nutrition';
import { formatTimeLabel } from '@/utils/date';

interface MealTimeModalProps {
  entry: MealEntry | null;
  onClose: () => void;
  onSave: (time: Date) => Promise<void>;
}

function format24HourTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function parse24HourTime(value: string, base: Date): Date | null {
  const match = value.trim().match(/^(\d{1,2}):([0-5]\d)$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23) return null;
  const date = new Date(base);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function MealTimeModal({ entry, onClose, onSave }: MealTimeModalProps) {
  const { colors, resolvedTheme } = useAppTheme();
  const [time, setTime] = useState(() => new Date(entry?.loggedAt ?? Date.now()));
  const [webTime, setWebTime] = useState(() => format24HourTime(new Date(entry?.loggedAt ?? Date.now())));
  const [isSaving, setIsSaving] = useState(false);

  const parsedWebTime = Platform.OS === 'web' ? parse24HourTime(webTime, time) : time;
  const mealLabel = entry?.name?.trim() || entry?.items.map((item) => item.name).join(' + ');

  const handleSave = async () => {
    if (!parsedWebTime || !entry || isSaving) return;
    setIsSaving(true);
    try {
      await onSave(parsedWebTime);
    } catch (error) {
      Alert.alert('Could not change meal time', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal visible={Boolean(entry)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>Change food time</Text>
          {mealLabel ? (
            <Text style={[styles.mealName, { color: colors.textSecondary }]} numberOfLines={2}>
              {mealLabel}
            </Text>
          ) : null}

          {Platform.OS === 'web' ? (
            <View style={[styles.webTimeWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <TextInput
                value={webTime}
                onChangeText={setWebTime}
                placeholder="HH:MM (24-hour time)"
                placeholderTextColor={colors.textMuted}
                keyboardType="numbers-and-punctuation"
                accessibilityLabel="Meal time in 24-hour format"
                style={[styles.webTimeInput, { color: colors.text }]}
              />
            </View>
          ) : (
            <DateTimePicker
              value={time}
              onValueChange={(_event, selectedTime) => {
                setTime(selectedTime);
                setWebTime(format24HourTime(selectedTime));
              }}
              mode="time"
              presentation="inline"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              is24Hour
              accentColor={colors.consumed}
              themeVariant={resolvedTheme}
              style={styles.picker}
            />
          )}

          {Platform.OS === 'web' && !parsedWebTime ? (
            <Text style={[styles.validation, { color: colors.danger }]}>Enter a valid time from 00:00 to 23:59.</Text>
          ) : null}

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
              disabled={!entry || !parsedWebTime || isSaving}
              accessibilityRole="button"
              style={({ pressed }) => [styles.saveButton, { backgroundColor: colors.actionPrimary, opacity: !entry || !parsedWebTime || isSaving ? 0.5 : pressed ? 0.75 : 1 }]}>
              {isSaving ? <ActivityIndicator size="small" color={colors.actionPrimaryText} /> : null}
              <Text style={[styles.saveText, { color: colors.actionPrimaryText }]}>Save time</Text>
            </Pressable>
          </View>
          {entry ? (
            <Text style={[styles.currentTime, { color: colors.textMuted }]}>Currently {formatTimeLabel(entry.loggedAt)}</Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  card: { width: '100%', maxWidth: Math.min(MaxContentWidth, 420), borderWidth: 1, borderRadius: Radius.xl, padding: Spacing.lg, gap: Spacing.md },
  title: { fontSize: Typography.lg, fontWeight: '700' },
  mealName: { fontSize: Typography.sm, lineHeight: 20 },
  picker: { alignSelf: 'center' },
  webTimeWrap: { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderRadius: Radius.md, paddingHorizontal: Spacing.md },
  webTimeInput: { fontSize: Typography.md, paddingVertical: Spacing.sm },
  validation: { fontSize: Typography.xs },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
  cancelButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: Radius.md },
  cancelText: { fontSize: Typography.sm, fontWeight: '600' },
  saveButton: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, borderRadius: Radius.md },
  saveText: { fontSize: Typography.sm, fontWeight: '600' },
  currentTime: { textAlign: 'center', fontSize: Typography.xs },
});
