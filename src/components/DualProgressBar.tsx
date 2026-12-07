import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';

interface DualProgressBarProps {
  consumed: number;
  planned?: number;
  target: number;
  height?: number;
}

export function DualProgressBar({
  consumed,
  planned = 0,
  target,
  height = 8,
}: DualProgressBarProps) {
  const { colors } = useAppTheme();

  const safeTarget = target > 0 ? target : 1;
  const consumedPct = Math.min(100, Math.max(0, (consumed / safeTarget) * 100));
  const remainingPct = Math.max(0, 100 - consumedPct);
  const plannedPct = Math.min(remainingPct, Math.max(0, (planned / safeTarget) * 100));

  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius: Radius.pill,
          backgroundColor: colors.track,
        },
      ]}>
      {consumedPct > 0 && (
        <View
          style={[
            styles.segment,
            {
              width: `${consumedPct}%`,
              backgroundColor: colors.consumed,
              borderTopLeftRadius: Radius.pill,
              borderBottomLeftRadius: Radius.pill,
              borderTopRightRadius: plannedPct === 0 ? Radius.pill : 0,
              borderBottomRightRadius: plannedPct === 0 ? Radius.pill : 0,
            },
          ]}
        />
      )}
      {plannedPct > 0 && (
        <View
          style={[
            styles.segment,
            {
              width: `${plannedPct}%`,
              backgroundColor: colors.planned,
              borderTopLeftRadius: consumedPct === 0 ? Radius.pill : 0,
              borderBottomLeftRadius: consumedPct === 0 ? Radius.pill : 0,
              borderTopRightRadius: Radius.pill,
              borderBottomRightRadius: Radius.pill,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  segment: {
    height: '100%',
  },
});
