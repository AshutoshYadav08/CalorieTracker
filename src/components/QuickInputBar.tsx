import { Plus } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';

interface QuickInputBarProps {
  onPressInput: () => void;
  onPressAdd: () => void;
}

export function QuickInputBar({ onPressInput, onPressAdd }: QuickInputBarProps) {
  const { colors } = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
      ]}>
      <Pressable
        onPress={onPressInput}
        accessibilityRole="button"
        accessibilityLabel="What did you eat?"
        style={({ pressed }) => [
          styles.inputPill,
          {
            backgroundColor: colors.surface,
            opacity: pressed ? 0.8 : 1,
          },
        ]}>
        <Text style={[styles.placeholder, { color: colors.textSecondary }]}>
          What did you eat?
        </Text>
      </Pressable>

      <Pressable
        onPress={onPressAdd}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Add meal entry"
        style={({ pressed }) => [styles.plusBtn, { opacity: pressed ? 0.6 : 1 }]}>
        <Plus size={22} color={colors.text} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  inputPill: {
    flex: 1,
    height: 44,
    borderRadius: Radius.pill,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  placeholder: {
    fontSize: Typography.md,
  },
  plusBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
