import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { AppText as Text } from '@/components/AppText';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import {
  WEEKDAY_INITIALS,
  addDays,
  formatMonthYear,
  getMonthCalendarGrid,
  getTodayDateKey,
  parseDateKey,
} from '@/utils/date';

interface CalendarModalProps {
  visible: boolean;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onClose: () => void;
}

export function CalendarModal({
  visible,
  selectedDate,
  onSelectDate,
  onClose,
}: CalendarModalProps) {
  const { colors } = useAppTheme();
  const selectedParsed = parseDateKey(selectedDate);
  const [cursor, setCursor] = useState<{
    anchorDate: string;
    year: number;
    month: number;
  }>({
    anchorDate: selectedDate,
    year: selectedParsed.getFullYear(),
    month: selectedParsed.getMonth(),
  });

  const viewYear =
    cursor.anchorDate === selectedDate ? cursor.year : selectedParsed.getFullYear();
  const viewMonth =
    cursor.anchorDate === selectedDate ? cursor.month : selectedParsed.getMonth();

  const todayKey = getTodayDateKey();
  const yesterdayKey = addDays(todayKey, -1);
  const tomorrowKey = addDays(todayKey, 1);

  const quickDates = [
    { label: 'Yesterday', dateKey: yesterdayKey },
    { label: 'Today', dateKey: todayKey },
    { label: 'Tomorrow', dateKey: tomorrowKey },
  ] as const;

  const cells = getMonthCalendarGrid(viewYear, viewMonth);

  const goToPrevMonth = () => {
    if (viewMonth === 0) {
      setCursor({ anchorDate: selectedDate, year: viewYear - 1, month: 11 });
    } else {
      setCursor({ anchorDate: selectedDate, year: viewYear, month: viewMonth - 1 });
    }
  };

  const goToNextMonth = () => {
    if (viewMonth === 11) {
      setCursor({ anchorDate: selectedDate, year: viewYear + 1, month: 0 });
    } else {
      setCursor({ anchorDate: selectedDate, year: viewYear, month: viewMonth + 1 });
    }
  };

  const handlePickDate = (dateKey: string) => {
    const picked = parseDateKey(dateKey);
    setCursor({
      anchorDate: dateKey,
      year: picked.getFullYear(),
      month: picked.getMonth(),
    });
    onSelectDate(dateKey);
    onClose();
  };

  const handleClose = () => {
    setCursor({
      anchorDate: selectedDate,
      year: selectedParsed.getFullYear(),
      month: selectedParsed.getMonth(),
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <Pressable style={styles.dismissArea} onPress={handleClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}>
          <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />

          <View style={styles.quickRow}>
            {quickDates.map((item) => {
              const active = selectedDate === item.dateKey;
              return (
                <Pressable
                  key={item.label}
                  onPress={() => handlePickDate(item.dateKey)}
                  style={({ pressed }) => [
                    styles.quickPill,
                    {
                      backgroundColor: active ? colors.quickDateActiveBg : colors.surface,
                      borderColor: active ? colors.borderStrong : colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.quickText,
                      {
                        color: active ? colors.text : colors.textSecondary,
                        fontWeight: active ? '600' : '500',
                      },
                    ]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.monthHeader}>
            <Text style={[styles.monthTitle, { color: colors.text }]}>
              {formatMonthYear(viewYear, viewMonth)}
            </Text>

            <View style={styles.monthActions}>
              <Pressable
                onPress={goToPrevMonth}
                hitSlop={8}
                accessibilityLabel="Previous month"
                style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.6 : 1 }]}>
                <ChevronLeft size={18} color={colors.text} />
              </Pressable>
              <Pressable
                onPress={goToNextMonth}
                hitSlop={8}
                accessibilityLabel="Next month"
                style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.6 : 1 }]}>
                <ChevronRight size={18} color={colors.text} />
              </Pressable>
              <Pressable
                onPress={handleClose}
                hitSlop={8}
                accessibilityLabel="Close calendar"
                style={({ pressed }) => [
                  styles.closeBtn,
                  { backgroundColor: colors.surface, opacity: pressed ? 0.6 : 1 },
                ]}>
                <X size={16} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAY_INITIALS.map((initial, idx) => (
              <View key={idx} style={styles.weekdayCell}>
                <Text style={[styles.weekdayText, { color: colors.textSecondary }]}>{initial}</Text>
              </View>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell) => {
              const isSelected = cell.dateKey === selectedDate;
              return (
                <View key={cell.dateKey} style={styles.dayCellWrapper}>
                  <Pressable
                    onPress={() => handlePickDate(cell.dateKey)}
                    style={({ pressed }) => [
                      styles.dayCell,
                      {
                        backgroundColor: isSelected
                          ? colors.selectedDayBg
                          : cell.isCurrentMonth
                            ? colors.surface
                            : 'transparent',
                        borderColor: isSelected ? colors.borderStrong : 'transparent',
                        borderWidth: isSelected ? 1.5 : 0,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.dayCellText,
                        {
                          color: isSelected
                            ? colors.text
                            : cell.isCurrentMonth
                              ? colors.text
                              : colors.textMuted,
                          fontWeight: isSelected ? '700' : '500',
                        },
                      ]}>
                      {cell.dayNumber}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  dismissArea: {
    flex: 1,
    width: '100%',
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: Radius.pill,
    marginBottom: Spacing.xs,
  },
  quickRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  quickPill: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  quickText: {
    fontSize: Typography.sm,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.xs,
  },
  monthTitle: {
    fontSize: Typography.lg,
    fontWeight: '700',
  },
  monthActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  navBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  weekdayText: {
    fontSize: Typography.xs,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellWrapper: {
    width: '14.2857%',
    padding: 3,
    alignItems: 'center',
  },
  dayCell: {
    width: '100%',
    aspectRatio: 1.15,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellText: {
    fontSize: Typography.md,
  },
});
