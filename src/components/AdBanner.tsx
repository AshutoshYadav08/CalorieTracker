import React, { useState } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';

import { AppText as Text } from '@/components/AppText';
import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useAppTheme } from '@/context/ThemeContext';
import {
  areAdsEnabled,
  getGoogleMobileAdsModule,
  isUsingTestAds,
  resolveBannerUnitId,
  useAdsReady,
  type AdPlacement,
} from '@/services/ads';

interface AdBannerProps {
  placement: AdPlacement;
  variant?: 'inline' | 'anchored';
}

const PLACEMENT_LABELS: Record<AdPlacement, string> = {
  meal_feed: 'Feed Banner',
  daily_goals: 'Daily Goals Footer',
  progress_report: 'Progress Report Footer',
};

export function AdBanner({ placement, variant }: AdBannerProps) {
  const { colors } = useAppTheme();
  const { isSupported, isReady, canRequestAds } = useAdsReady();
  const [hasFailed, setHasFailed] = useState(false);

  const resolvedVariant = variant ?? (placement === 'meal_feed' ? 'inline' : 'anchored');

  if (!areAdsEnabled()) {
    return null;
  }

  // Safe fallback preview when running inside Expo Go or Web during development/testing
  if (!isSupported) {
    if (!isUsingTestAds(placement)) {
      return null;
    }

    return (
      <View
        accessibilityLabel={`Test ad preview for ${PLACEMENT_LABELS[placement]}`}
        style={
          resolvedVariant === 'inline'
            ? [
                styles.inlineContainer,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]
            : [
                styles.anchoredContainer,
                {
                  backgroundColor: colors.background,
                  borderTopColor: colors.border,
                },
              ]
        }>
        <View
          style={[
            styles.previewBox,
            resolvedVariant === 'anchored' && styles.previewBoxAnchored,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}>
          <View style={[styles.adTag, { backgroundColor: colors.surface }]}>
            <Text style={[styles.adTagText, { color: colors.textSecondary }]}>Ad · Preview</Text>
          </View>
          <Text style={[styles.previewText, { color: colors.textSecondary }]} numberOfLines={1}>
            AdMob {PLACEMENT_LABELS[placement]} (live in Dev / EAS build)
          </Text>
        </View>
      </View>
    );
  }

  if (!isReady || !canRequestAds || hasFailed) {
    return null;
  }

  const adsModule = getGoogleMobileAdsModule();
  const unitId = resolveBannerUnitId(placement);

  if (!adsModule || !unitId) {
    return null;
  }

  const { BannerAd, BannerAdSize } = adsModule;
  const screenWidth = Math.min(Dimensions.get('window').width, MaxContentWidth);
  const inlineBannerWidth = Math.max(250, Math.floor(screenWidth - Spacing.lg * 2 - Spacing.md * 2));

  if (resolvedVariant === 'inline') {
    return (
      <View
        style={[
          styles.inlineContainer,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}>
        <View style={styles.inlineHeader}>
          <Text style={[styles.sponsoredLabel, { color: colors.textMuted }]}>Sponsored</Text>
        </View>
        <View style={styles.bannerCenter}>
          <BannerAd
            unitId={unitId}
            size={BannerAdSize.INLINE_ADAPTIVE_BANNER}
            width={inlineBannerWidth}
            maxHeight={100}
            onAdFailedToLoad={() => setHasFailed(true)}
          />
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.anchoredContainer,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
      ]}>
      <View style={styles.bannerCenter}>
        <BannerAd
          unitId={unitId}
          size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
          onAdFailedToLoad={() => setHasFailed(true)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inlineContainer: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginVertical: Spacing.xs,
    gap: Spacing.xs,
  },
  inlineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sponsoredLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  anchoredContainer: {
    width: '100%',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewBox: {
    minHeight: 56,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  previewBoxAnchored: {
    width: '92%',
    minHeight: 50,
  },
  adTag: {
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  adTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  previewText: {
    flex: 1,
    fontSize: Typography.xs,
  },
});
