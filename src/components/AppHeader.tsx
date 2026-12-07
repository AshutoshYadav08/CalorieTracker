import { ChevronDown, ChevronUp, Menu } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import { formatHeaderDate, getRelativeDayLabel } from '@/utils/date';

interface AppHeaderProps {
  selectedDate: string;
  isCalendarOpen: boolean;
  onOpenMenu: () => void;
  onToggleCalendar: () => void;
}

export function AppHeader({
  selectedDate,
  isCalendarOpen,
  onOpenMenu,
  onToggleCalendar,
}: AppHeaderProps) {
  const { colors } = useAppTheme();
  const relativeDayLabel = getRelativeDayLabel(selectedDate);

  return (
    <View style={styles.container}>
      <Pressable
        onPress={onOpenMenu}
        accessibilityRole="button"
        accessibilityLabel="Open navigation menu"
        hitSlop={8}
        style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.65 : 1 }]}>
        <Menu size={22} color={colors.text} strokeWidth={2} />
      </Pressable>

      <Pressable
        onPress={onToggleCalendar}
        accessibilityRole="button"
        accessibilityLabel="Select date"
        hitSlop={8}
        style={({ pressed }) => [styles.dateButton, { opacity: pressed ? 0.7 : 1 }]}>
        <Text style={[styles.dateText, { color: colors.text }]}>
          {formatHeaderDate(selectedDate)}{relativeDayLabel ? ` (${relativeDayLabel})` : ''}
        </Text>
        {isCalendarOpen ? (
          <ChevronUp size={16} color={colors.text} strokeWidth={2.2} />
        ) : (
          <ChevronDown size={16} color={colors.text} strokeWidth={2.2} />
        )}
      </Pressable>

      <View style={styles.rightSpacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.md,
  },
  dateText: {
    fontSize: Typography.lg,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  rightSpacer: {
    width: 36,
  },
});
