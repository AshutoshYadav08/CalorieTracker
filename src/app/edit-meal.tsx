import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';

export default function EditMealScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { meals, updateMealName } = useNutrition();
  const entry = meals.find((meal) => meal.id === id) ?? null;
  const defaultName = entry?.items.map((item) => item.name).join(' + ') ?? '';
  const [name, setName] = useState(entry?.name ?? defaultName);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!entry || !name.trim() || isSaving) return;
    setIsSaving(true);
    try {
      await updateMealName(entry.id, name);
      router.back();
    } finally {
      setIsSaving(false);
    }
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
          <Text style={[styles.title, { color: colors.text }]}>Edit meal name</Text>
          <Pressable
            onPress={handleSave}
            disabled={!entry || !name.trim() || isSaving}
            accessibilityRole="button"
            accessibilityLabel="Save meal name"
            style={({ pressed }) => [
              styles.saveButton,
              {
                backgroundColor: colors.actionPrimary,
                opacity: !entry || !name.trim() ? 0.4 : pressed ? 0.75 : 1,
              },
            ]}>
            <Check size={19} color={colors.actionPrimaryText} strokeWidth={2.5} />
          </Pressable>
        </View>

        <View style={styles.content}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Meal name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Give this meal a name"
            placeholderTextColor={colors.textMuted}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleSave}
            style={[
              styles.input,
              { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          />
          {!entry ? (
            <Text style={[styles.helper, { color: colors.textSecondary }]}>Meal entry not found.</Text>
          ) : (
            <Text style={[styles.helper, { color: colors.textSecondary }]}>
              This changes the meal label. Its foods and macros stay the same.
            </Text>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, alignItems: 'center' },
  page: { flex: 1, width: '100%', maxWidth: MaxContentWidth },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: Typography.lg, fontWeight: '600' },
  saveButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: Spacing.lg, gap: Spacing.sm },
  label: { fontSize: Typography.sm, fontWeight: '600' },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: Typography.md,
  },
  helper: { fontSize: Typography.sm, lineHeight: 20 },
});
