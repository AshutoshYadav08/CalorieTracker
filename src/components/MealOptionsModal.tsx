import {
  BookmarkMinus,
  BookmarkPlus,
  Clock,
  RefreshCw,
  SlidersHorizontal,
  SquarePen,
  Trash2,
} from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import type { MealEntry } from '@/types/nutrition';

interface MealOptionsModalProps {
  entry: MealEntry | null;
  isSaved: boolean;
  onClose: () => void;
  onEditMeal: (entry: MealEntry) => void;
  onReplaceMeal: (entry: MealEntry) => void;
  onAdjustMacros: (entry: MealEntry) => void;
  onToggleSaved: (entry: MealEntry) => void;
  onDeleteMeal: (entry: MealEntry) => void;
  onMoveToPlanned: (entry: MealEntry) => void;
  onChangeTime: (entry: MealEntry) => void;
}

export function MealOptionsModal({
  entry,
  isSaved,
  onClose,
  onEditMeal,
  onReplaceMeal,
  onAdjustMacros,
  onToggleSaved,
  onDeleteMeal,
  onMoveToPlanned,
  onChangeTime,
}: MealOptionsModalProps) {
  const { colors } = useAppTheme();

  if (!entry) return null;

  const isConsumed = entry.status === 'consumed';

  const options = [
    {
      key: 'edit',
      label: 'Edit Meal Name',
      icon: <SquarePen size={19} color={colors.text} />,
      onPress: () => {
        onClose();
        onEditMeal(entry);
      },
      destructive: false,
    },
    {
      key: 'replace',
      label: 'Replace Meal',
      icon: <RefreshCw size={19} color={colors.text} />,
      onPress: () => {
        onClose();
        onReplaceMeal(entry);
      },
      destructive: false,
    },
    {
      key: 'adjust',
      label: 'Adjust Calories & Macros',
      icon: <SlidersHorizontal size={19} color={colors.text} />,
      onPress: () => {
        onClose();
        onAdjustMacros(entry);
      },
      destructive: false,
    },
    {
      key: 'saved',
      label: isSaved ? 'Remove from Saved Meals' : 'Add to Saved Meals',
      icon: isSaved ? (
        <BookmarkMinus size={19} color={colors.text} />
      ) : (
        <BookmarkPlus size={19} color={colors.text} />
      ),
      onPress: () => {
        onClose();
        onToggleSaved(entry);
      },
      destructive: false,
    },
    {
      key: 'delete',
      label: 'Delete Meal',
      icon: <Trash2 size={19} color={colors.danger} />,
      onPress: () => {
        onClose();
        onDeleteMeal(entry);
      },
      destructive: true,
    },
    ...(isConsumed
      ? [
          {
            key: 'change-time',
            label: 'Change Time',
            icon: <Clock size={19} color={colors.text} />,
            onPress: () => {
              onClose();
              onChangeTime(entry);
            },
            destructive: false,
          },
          {
            key: 'move-planned',
            label: 'Move to Planned',
            icon: <Clock size={19} color={colors.text} />,
            onPress: () => {
              onClose();
              onMoveToPlanned(entry);
            },
            destructive: false,
          },
        ]
      : []),
  ];

  return (
    <Modal visible={Boolean(entry)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.backdrop }]}>
        <Pressable style={styles.dismissArea} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}>
          <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />

          <View style={styles.optionsList}>
            {options.map((opt) => (
              <Pressable
                key={opt.key}
                onPress={opt.onPress}
                accessibilityRole="button"
                accessibilityLabel={opt.label}
                style={({ pressed }) => [
                  styles.optionRow,
                  {
                    backgroundColor: pressed ? colors.surface : 'transparent',
                  },
                ]}>
                <View style={styles.iconSlot}>{opt.icon}</View>
                <Text
                  style={[
                    styles.optionLabel,
                    { color: opt.destructive ? colors.danger : colors.text },
                  ]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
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
    gap: Spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: Radius.pill,
    marginBottom: Spacing.xs,
  },
  optionsList: {
    gap: Spacing.xxs,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
  },
  iconSlot: {
    width: 24,
    alignItems: 'center',
  },
  optionLabel: {
    fontSize: Typography.base,
    fontWeight: '500',
  },
});
