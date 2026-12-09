import React from 'react';
import { AppText as Text } from '@/components/AppText';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import { getCenteredDateStripDays } from '@/utils/date';

interface WeekDayStripProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  consumedCaloriesByDate: Record<string, number | null>;
  dailyCalorieTarget: number;
}

export function WeekDayStrip({
  selectedDate,
  onSelectDate,
  consumedCaloriesByDate,
  dailyCalorieTarget,
}: WeekDayStripProps) {
  const { colors } = useAppTheme();
  const days = getCenteredDateStripDays(selectedDate);

  return (
    <View style={styles.row}>
      {days.map((day) => {
        const isSelected = day.dateKey === selectedDate;
        const calories = consumedCaloriesByDate[day.dateKey];
        const hasCalories = calories !== undefined && calories !== null;
        const statusColor = !hasCalories
          ? 'transparent'
          : calories > dailyCalorieTarget
            ? colors.goalOverBg
            : calories < dailyCalorieTarget
              ? colors.goalUnderBg
              : 'transparent';
        const calorieStatus = !hasCalories
          ? ''
          : calories > dailyCalorieTarget
            ? 'above calorie target'
            : calories < dailyCalorieTarget
              ? 'below calorie target'
              : 'at calorie target';
        return (
          <Pressable
            key={day.dateKey}
            onPress={() => onSelectDate(day.dateKey)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${day.dayName} ${day.dayNumber}${calorieStatus ? `, ${calorieStatus}` : ''}`}
            style={({ pressed }) => [
              styles.dayItem,
              {
                backgroundColor: hasCalories
                  ? statusColor
                  : isSelected
                    ? colors.selectedDayBg
                    : 'transparent',
              },
              isSelected && {
                borderColor: colors.borderStrong,
                borderWidth: 1,
              },
              { opacity: pressed ? 0.75 : 1 },
            ]}>
            <Text
              style={[
                styles.dayName,
                { color: isSelected ? colors.text : colors.textSecondary },
              ]}>
              {day.dayName}
            </Text>
            <Text
              style={[
                styles.dayNumber,
                {
                  color: colors.text,
                  fontWeight: isSelected ? '700' : '500',
                },
              ]}>
              {day.dayNumber}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  dayItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 2,
  },
  dayName: {
    fontSize: Typography.xs,
    fontWeight: '500',
  },
  dayNumber: {
    fontSize: Typography.md,
  },
});
