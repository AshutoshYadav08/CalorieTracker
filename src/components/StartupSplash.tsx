import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AppLogo } from '@/components/AppLogo';
import { AppText as Text } from '@/components/AppText';
import { Spacing, Typography } from '@/constants/theme';

const SPLASH_BG = '#1F2023';
const TITLE_COLOR = '#F8FAFC';
const TAGLINE_COLOR = '#94A3B8';
const MIN_DISPLAY_MS = 950;
const FADE_DURATION_MS = 260;

interface StartupSplashProps {
  isAppReady: boolean;
}

export function StartupSplash({ isAppReady }: StartupSplashProps) {
  const [minDelayElapsed, setMinDelayElapsed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const opacity = useSharedValue(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinDelayElapsed(true);
    }, MIN_DISPLAY_MS);
    return () => clearTimeout(timer);
  }, []);

  const canDismiss = isAppReady && minDelayElapsed;

  useEffect(() => {
    if (!canDismiss) return;
    opacity.set(withTiming(0, { duration: FADE_DURATION_MS }));
    const timer = setTimeout(() => {
      setDismissed(true);
    }, FADE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [canDismiss, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (dismissed) return null;

  return (
    <Animated.View
      onLayout={() => {
        void SplashScreen.hideAsync();
      }}
      accessibilityLabel="Calorie Tracker : Plan & Track Calories with AI"
      style={[styles.overlay, animatedStyle]}>
      <View style={styles.content}>
        <AppLogo size={116} withBackground={false} />
        <View style={styles.textBlock}>
          <Text style={styles.title}>Calorie Tracker</Text>
          <Text style={styles.tagline}>Plan & Track Calories with AI</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: SPLASH_BG,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
    zIndex: 999,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    maxWidth: 320,
  },
  textBlock: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  title: {
    color: TITLE_COLOR,
    fontSize: Typography.xxl,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  tagline: {
    color: TAGLINE_COLOR,
    fontSize: Typography.md,
    fontWeight: '500',
    textAlign: 'center',
  },
});
