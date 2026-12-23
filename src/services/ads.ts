import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useSyncExternalStore } from 'react';
import { Platform, TurboModuleRegistry } from 'react-native';
import type * as GoogleMobileAdsModule from 'react-native-google-mobile-ads';

export type AdPlacement = 'meal_feed' | 'daily_goals' | 'progress_report';

type GoogleMobileAdsExports = typeof GoogleMobileAdsModule;

const PRODUCTION_UNIT_IDS: Record<AdPlacement, string | undefined> = {
  meal_feed: process.env.EXPO_PUBLIC_ADMOB_BANNER_FEED?.trim() || undefined,
  daily_goals: process.env.EXPO_PUBLIC_ADMOB_BANNER_GOALS?.trim() || undefined,
  progress_report: process.env.EXPO_PUBLIC_ADMOB_BANNER_REPORT?.trim() || undefined,
};

export function areAdsEnabled(): boolean {
  return process.env.EXPO_PUBLIC_ADS_ENABLED !== 'false';
}

export function isUsingTestAds(placement?: AdPlacement): boolean {
  if (__DEV__ || process.env.EXPO_PUBLIC_USE_TEST_ADS === 'true') {
    return true;
  }
  if (!placement) return false;
  return !PRODUCTION_UNIT_IDS[placement];
}

let cachedModule: GoogleMobileAdsExports | null | undefined;

/**
 * Lazily loads `react-native-google-mobile-ads` only when its native TurboModule
 * is compiled into the binary (Dev Client / EAS build). Prevents crashes in Expo Go and Web.
 */
export function getGoogleMobileAdsModule(): GoogleMobileAdsExports | null {
  if (cachedModule !== undefined) return cachedModule;

  if (
    Platform.OS === 'web' ||
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  ) {
    cachedModule = null;
    return null;
  }

  const hasNativeModule =
    TurboModuleRegistry.get('RNGoogleMobileAdsModule') !== null &&
    TurboModuleRegistry.get('RNGoogleMobileAdsConsentModule') !== null;

  if (!hasNativeModule) {
    cachedModule = null;
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedModule = require('react-native-google-mobile-ads') as GoogleMobileAdsExports;
    return cachedModule;
  } catch {
    cachedModule = null;
    return null;
  }
}

export function isNativeAdsSupported(): boolean {
  return getGoogleMobileAdsModule() !== null;
}

export function resolveBannerUnitId(placement: AdPlacement): string | null {
  const adsModule = getGoogleMobileAdsModule();
  if (!adsModule) return null;

  if (isUsingTestAds(placement)) {
    return adsModule.TestIds.ADAPTIVE_BANNER || adsModule.TestIds.BANNER;
  }

  return PRODUCTION_UNIT_IDS[placement] ?? null;
}

interface AdsInitState {
  isReady: boolean;
  canRequestAds: boolean;
}

let initState: AdsInitState = { isReady: false, canRequestAds: false };
let initPromise: Promise<AdsInitState> | null = null;
const listeners = new Set<() => void>();

function notifyListeners(next: AdsInitState) {
  initState = next;
  listeners.forEach((listener) => listener());
}

/**
 * Runs Google UMP privacy consent (`AdsConsent.gatherConsent`) if required,
 * then initializes the Google Mobile Ads SDK once per app session.
 */
export async function initializeMobileAds(): Promise<AdsInitState> {
  if (!areAdsEnabled()) {
    return { isReady: true, canRequestAds: false };
  }

  const adsModule = getGoogleMobileAdsModule();
  if (!adsModule) {
    return { isReady: true, canRequestAds: false };
  }

  if (initState.isReady) {
    return initState;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async (): Promise<AdsInitState> => {
    let canRequestAds = true;

    try {
      const consentInfo = await adsModule.AdsConsent.gatherConsent();
      canRequestAds = consentInfo.canRequestAds;
    } catch (error) {
      // If UMP is not configured yet in AdMob dashboard or device is offline,
      // check last cached consent state and still allow test/non-EEA initialization.
      try {
        const cachedConsent = await adsModule.AdsConsent.getConsentInfo();
        canRequestAds =
          cachedConsent.canRequestAds ||
          cachedConsent.status === adsModule.AdsConsentStatus.NOT_REQUIRED ||
          isUsingTestAds();
      } catch {
        canRequestAds = isUsingTestAds();
      }
      if (__DEV__) {
        console.warn('AdMob UMP consent check skipped:', error);
      }
    }

    if (!canRequestAds) {
      const blocked = { isReady: true, canRequestAds: false };
      notifyListeners(blocked);
      return blocked;
    }

    try {
      const mobileAds = adsModule.default;
      await mobileAds().initialize();
      const ready = { isReady: true, canRequestAds: true };
      notifyListeners(ready);
      return ready;
    } catch (error) {
      if (__DEV__) {
        console.warn('AdMob SDK initialization failed:', error);
      }
      const failed = { isReady: true, canRequestAds: false };
      notifyListeners(failed);
      return failed;
    }
  })();

  return initPromise;
}

function subscribeAdsState(listener: () => void): () => void {
  listeners.add(listener);
  if (areAdsEnabled() && isNativeAdsSupported() && !initState.isReady) {
    void initializeMobileAds();
  }
  return () => {
    listeners.delete(listener);
  };
}

function getAdsStateSnapshot(): AdsInitState {
  return initState;
}

export function useAdsReady() {
  const supported = isNativeAdsSupported();
  const state = useSyncExternalStore(
    subscribeAdsState,
    getAdsStateSnapshot,
    getAdsStateSnapshot
  );

  return {
    isSupported: supported,
    isReady: state.isReady,
    canRequestAds: state.canRequestAds,
  };
}
