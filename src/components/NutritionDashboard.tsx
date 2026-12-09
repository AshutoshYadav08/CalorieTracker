import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { NutritionSummaryCard } from '@/components/NutritionSummaryCard';
import { SegmentedControl, type SegmentOption } from '@/components/SegmentedControl';
import { Spacing } from '@/constants/theme';
import type { MacroTargets, MacroTotals, MealStatus } from '@/types/nutrition';

export interface NutritionDashboardHandle {
  setCompact: (compact: boolean) => void;
}

interface NutritionDashboardProps {
  consumed: MacroTotals;
  planned: MacroTotals;
  targets: MacroTargets;
  activeStatus: MealStatus;
  options: SegmentOption<MealStatus>[];
  onStatusChange: (status: MealStatus) => void;
}

export const NutritionDashboard = forwardRef<NutritionDashboardHandle, NutritionDashboardProps>(
  function NutritionDashboard(
    { consumed, planned, targets, activeStatus, options, onStatusChange },
    ref
  ) {
    const [isCompact, setIsCompact] = useState(false);
    const compactStateRef = useRef(false);

    useImperativeHandle(
      ref,
      () => ({
        setCompact(compact) {
          if (compactStateRef.current === compact) return;
          compactStateRef.current = compact;
          setIsCompact(compact);
        },
      }),
      []
    );

    return (
      <View style={styles.container}>
        <Animated.View layout={LinearTransition.duration(280)}>
          <NutritionSummaryCard
            consumed={consumed}
            planned={planned}
            targets={targets}
            compact={isCompact}
            compactStatus={activeStatus}
          />
        </Animated.View>
        <Animated.View layout={LinearTransition.duration(280)}>
          <SegmentedControl
            options={options}
            value={activeStatus}
            onChange={onStatusChange}
            compact
          />
        </Animated.View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
});
