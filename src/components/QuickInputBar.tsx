import { ArrowLeft, Camera, FileText, Image as ImageIcon, Utensils } from 'lucide-react-native';
import React, { useState } from 'react';
import { AppText as Text } from '@/components/AppText';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';

interface QuickInputBarProps {
  onPressInput: () => void;
  onPressScanLabel: (source: 'camera' | 'library') => void;
  onPressScanFood: (source: 'camera' | 'library') => void;
}

export function QuickInputBar({ onPressInput, onPressScanLabel, onPressScanFood }: QuickInputBarProps) {
  const { colors } = useAppTheme();
  const [isScanMenuVisible, setIsScanMenuVisible] = useState(false);
  const [selectedScan, setSelectedScan] = useState<'label' | 'food' | null>(null);

  const closeScanMenu = () => {
    setIsScanMenuVisible(false);
    setSelectedScan(null);
  };

  const chooseScanSource = (source: 'camera' | 'library') => {
    if (selectedScan === 'label') onPressScanLabel(source);
    if (selectedScan === 'food') onPressScanFood(source);
    closeScanMenu();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
      <Pressable
        onPress={onPressInput}
        accessibilityRole="button"
        accessibilityLabel="Open food search and add meal"
        style={({ pressed }) => [
          styles.inputBox,
          { backgroundColor: colors.card, borderColor: colors.consumed, opacity: pressed ? 0.8 : 1 },
        ]}>
        <Text style={[styles.placeholder, { color: colors.textSecondary }]}>What did you eat?</Text>
        <Text style={[styles.counter, { color: colors.textMuted }]}>0/120</Text>
      </Pressable>

      <Pressable
        onPress={() => setIsScanMenuVisible(true)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Scan food or nutrition label"
        style={({ pressed }) => [
          styles.submitButton,
          { backgroundColor: colors.consumed, opacity: pressed ? 0.75 : 1 },
        ]}>
        <Camera size={22} color="#FFFFFF" strokeWidth={2.2} />
      </Pressable>

      <Modal
        visible={isScanMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={closeScanMenu}>
        <View style={styles.menuOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeScanMenu}
            accessibilityRole="button"
            accessibilityLabel="Close scan options"
          />
          <View style={[styles.scanMenu, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {selectedScan ? (
              <>
                <Pressable
                  onPress={() => setSelectedScan(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Back to scan options"
                  style={({ pressed }) => [styles.scanOption, { opacity: pressed ? 0.7 : 1 }]}>
                  <ArrowLeft size={18} color={colors.textSecondary} />
                  <Text style={[styles.scanOptionText, { color: colors.text }]}>
                    Scan {selectedScan === 'label' ? 'label' : 'food'}
                  </Text>
                </Pressable>
                <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
                <Pressable
                  onPress={() => chooseScanSource('library')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.scanOption, { opacity: pressed ? 0.7 : 1 }]}>
                  <ImageIcon size={19} color={colors.consumed} />
                  <Text style={[styles.scanOptionText, { color: colors.text }]}>Choose photo</Text>
                </Pressable>
                <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
                <Pressable
                  onPress={() => chooseScanSource('camera')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.scanOption, { opacity: pressed ? 0.7 : 1 }]}>
                  <Camera size={19} color={colors.consumed} />
                  <Text style={[styles.scanOptionText, { color: colors.text }]}>Take photo</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  onPress={() => setSelectedScan('label')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.scanOption, { opacity: pressed ? 0.7 : 1 }]}>
                  <FileText size={19} color={colors.consumed} />
                  <Text style={[styles.scanOptionText, { color: colors.text }]}>Scan label</Text>
                </Pressable>
                <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
                <Pressable
                  onPress={() => setSelectedScan('food')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.scanOption, { opacity: pressed ? 0.7 : 1 }]}>
                  <Utensils size={19} color={colors.consumed} />
                  <Text style={[styles.scanOptionText, { color: colors.text }]}>Scan food</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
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
  inputBox: {
    flex: 1,
    minHeight: 62,
    borderWidth: 1.5,
    borderRadius: Radius.md,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.md,
    justifyContent: 'center',
  },
  placeholder: {
    fontSize: Typography.md,
  },
  counter: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.xs,
    fontSize: Typography.xs,
  },
  submitButton: {
    width: 52,
    height: 52,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    paddingRight: Spacing.lg,
    paddingBottom: 104,
  },
  scanMenu: {
    minWidth: 180,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },
  scanOption: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  scanOptionText: {
    fontSize: Typography.sm,
    fontWeight: '600',
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
  },
});
