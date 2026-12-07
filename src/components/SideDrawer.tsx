import {
  BarChart2,
  Activity,
  Flag,
  Flame,
  Moon,
  Sun,
  User,
  Cloud,
} from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';

interface SideDrawerProps {
  visible: boolean;
  onClose: () => void;
  onNavigateDailyGoals: () => void;
  onNavigateWeightTracker: () => void;
  onNavigateProgressReport: () => void;
  onNavigateAccount: () => void;
}

export function SideDrawer({
  visible,
  onClose,
  onNavigateDailyGoals,
  onNavigateWeightTracker,
  onNavigateProgressReport,
  onNavigateAccount,
}: SideDrawerProps) {
  const { colors, resolvedTheme, toggleTheme } = useAppTheme();
  const { user, isReady } = useAuth();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.backdrop }]}>
        <SafeAreaView
          style={[
            styles.drawer,
            {
              backgroundColor: colors.background,
              borderRightColor: colors.border,
            },
          ]}>
          <View style={styles.brandRow}>
            <View style={[styles.brandBadge, { backgroundColor: colors.brandBg }]}>
              <Flame size={18} color={colors.brandIcon} fill={colors.brandIcon} />
            </View>
            <Text style={[styles.brandTitle, { color: colors.text }]}>Calorie Tracker</Text>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.menuSection}>
            <Pressable
              onPress={() => {
                onClose();
                onNavigateDailyGoals();
              }}
              style={({ pressed }) => [styles.menuItem, { opacity: pressed ? 0.65 : 1 }]}>
              <Flag size={18} color={colors.text} />
              <Text style={[styles.menuLabel, { color: colors.text }]}>Daily Goals</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onNavigateWeightTracker();
              }}
              style={({ pressed }) => [styles.menuItem, { opacity: pressed ? 0.65 : 1 }]}>
              <Activity size={18} color={colors.text} />
              <Text style={[styles.menuLabel, { color: colors.text }]}>Weight Tracker</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onNavigateProgressReport();
              }}
              style={({ pressed }) => [styles.menuItem, { opacity: pressed ? 0.65 : 1 }]}>
              <BarChart2 size={18} color={colors.text} />
              <Text style={[styles.menuLabel, { color: colors.text }]}>Progress Report</Text>
            </Pressable>
          </View>

          {isReady && !user ? (
            <Pressable
              onPress={() => {
                onClose();
                onNavigateAccount();
              }}
              accessibilityRole="button"
              accessibilityLabel="Sign in to sync your data across devices"
              style={({ pressed }) => [
                styles.syncPrompt,
                {
                  backgroundColor: colors.brandBg,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}>
              <View style={[styles.syncIcon, { backgroundColor: colors.surface }]}>
                <Cloud size={18} color={colors.brandIcon} />
              </View>
              <View style={styles.syncCopy}>
                <Text style={[styles.syncTitle, { color: colors.text }]}>Sync your data</Text>
                <Text style={[styles.syncDescription, { color: colors.textSecondary }]}>
                  Sign in to save meals and progress to your account across devices.
                </Text>
              </View>
            </Pressable>
          ) : null}

          <View style={styles.bottomSection}>
            <Pressable
              onPress={toggleTheme}
              style={({ pressed }) => [
                styles.themeRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}>
              {resolvedTheme === 'dark' ? (
                <Moon size={16} color={colors.consumed} />
              ) : (
                <Sun size={16} color={colors.consumed} />
              )}
              <Text style={[styles.themeLabel, { color: colors.text }]}>
                Theme: {resolvedTheme === 'dark' ? 'Dark' : 'Light'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onNavigateAccount();
              }}
              style={({ pressed }) => [styles.menuItem, { opacity: pressed ? 0.65 : 1 }]}>
              <User size={18} color={colors.textSecondary} />
              <Text style={[styles.menuLabel, { color: colors.text }]}>Account</Text>
            </Pressable>

          </View>
        </SafeAreaView>

        <Pressable style={styles.dismissOverlay} onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  drawer: {
    width: '78%',
    maxWidth: 320,
    height: '100%',
    borderRightWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  dismissOverlay: {
    flex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  brandBadge: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: Typography.lg,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    marginVertical: Spacing.md,
  },
  menuSection: {
    gap: Spacing.xs,
  },
  bottomSection: {
    marginTop: 'auto',
    gap: Spacing.xs,
    paddingTop: Spacing.lg,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.md,
  },
  menuLabel: {
    fontSize: Typography.base,
    fontWeight: '500',
  },
  syncPrompt: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.lg,
  },
  syncIcon: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncCopy: { flex: 1, gap: Spacing.xxs },
  syncTitle: { fontSize: Typography.sm, fontWeight: '700' },
  syncDescription: { fontSize: Typography.xs, lineHeight: 17 },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
  },
  themeLabel: {
    fontSize: Typography.sm,
    fontWeight: '600',
  },
});
