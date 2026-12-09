import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText as Text } from '@/components/AppText';
import { CustomMealForm } from '@/components/CustomMealForm';
import { MaxContentWidth, Spacing, Typography } from '@/constants/theme';
import { useNutrition } from '@/context/NutritionContext';
import { useAppTheme } from '@/context/ThemeContext';
import type { FoodItem } from '@/types/nutrition';
import { getFoodEmoji } from '@/utils/nutrition';

export default function EditMealScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { meals, updateMealItems, updateMealName } = useNutrition();
  const entry = meals.find((meal) => meal.id === id) ?? null;
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (items: FoodItem[], foodName?: string) => {
    if (!entry || isSaving) return;
    setIsSaving(true);
    try {
      await updateMealItems(entry.id, items);
      const name = items.length > 1 ? foodName?.trim() || items[0]?.name : undefined;
      await updateMealName(
        entry.id,
        name,
        name ? getFoodEmoji(name, items[0]?.emoji) : undefined
      );
      router.back();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.backButton}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>Edit food</Text>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {entry ? (
            <CustomMealForm
              mode="edit"
              isSaving={isSaving}
              initialItems={entry.items}
              initialMealName={entry.name}
              onSave={(items, name) => void handleSave(items, name)}
            />
          ) : (
            <Text style={{ color: colors.textSecondary }}>Food entry not found.</Text>
          )}
        </ScrollView>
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
  backButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: Typography.lg, fontWeight: '700' },
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl, gap: Spacing.md },
});
