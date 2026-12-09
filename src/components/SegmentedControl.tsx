import React from 'react';
import { AppText as Text } from '@/components/AppText';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';

export interface SegmentOption<T extends string> {
  key: T;
  label: string;
  dotColor?: string;
  icon?: (color: string) => React.ReactNode;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  compact?: boolean;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  compact = false,
}: SegmentedControlProps<T>) {
  const { colors } = useAppTheme();

  return (
    <View style={[styles.track, { backgroundColor: colors.pillTrack }]}>
      {options.map((option) => {
        const isActive = option.key === value;
        const textColor = isActive ? colors.text : colors.textSecondary;

        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            style={({ pressed }) => [
              styles.tab,
              compact && styles.compactTab,
              isActive && [
                styles.activeTab,
                {
                  backgroundColor: colors.pillSelected,
                  shadowColor: colors.shadow,
                },
              ],
              { opacity: pressed ? 0.8 : 1 },
            ]}>
            {option.dotColor ? (
              <View style={[styles.dot, { backgroundColor: option.dotColor }]} />
            ) : null}
            {option.icon ? option.icon(textColor) : null}
            <Text
              style={[
                styles.label,
                compact && styles.compactLabel,
                {
                  color: textColor,
                  fontWeight: isActive ? '600' : '500',
                },
              ]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: Radius.pill,
    padding: 3,
    gap: 4,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    gap: Spacing.xs,
  },
  activeTab: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
  },
  label: {
    fontSize: Typography.md,
  },
  compactTab: {
    paddingVertical: Spacing.xs,
  },
  compactLabel: {
    fontSize: Typography.sm,
  },
});
