import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const GOALS_ONBOARDING_KEY = 'calorie_tracker:onboarding:goals_done';

export async function isGoalsOnboardingDone(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(GOALS_ONBOARDING_KEY)) === '1';
  } catch {
    // Never trap the user in onboarding if storage is unavailable.
    return true;
  }
}

export async function markGoalsOnboardingDone(): Promise<void> {
  try {
    await AsyncStorage.setItem(GOALS_ONBOARDING_KEY, '1');
  } catch {
    // Non-fatal: onboarding will simply be shown again next launch.
  }
}

/** null while loading, then whether the first-run goals step has been completed. */
export function useGoalsOnboardingDone(): boolean | null {
  const [done, setDone] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    isGoalsOnboardingDone().then((value) => {
      if (active) setDone(value);
    });
    return () => {
      active = false;
    };
  }, []);

  return done;
}
