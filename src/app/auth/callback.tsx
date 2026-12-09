import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { AppText as Text } from '@/components/AppText';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/context/ThemeContext';
import { supabase } from '@/services/supabase';

const exchangesByCode = new Map<string, Promise<string | null>>();

function exchangeCallbackCode(code: string): Promise<string | null> {
  const existingExchange = exchangesByCode.get(code);
  if (existingExchange) return existingExchange;

  const exchange = (async () => {
    if (!supabase) return 'Supabase is not configured.';
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    return exchangeError?.message ?? null;
  })();
  exchangesByCode.set(code, exchange);
  return exchange;
}

export default function AuthCallbackScreen() {
  const { colors } = useAppTheme();
  const { code, error_description: errorDescription, error } = useLocalSearchParams<{
    code?: string;
    error_description?: string;
    error?: string;
  }>();
  const [message, setMessage] = useState('Completing Google sign-inâ€¦');

  useEffect(() => {
    let active = true;

    const finishSignIn = async () => {
      // Native sign-in receives the callback URL from openAuthSessionAsync and
      // exchanges its code in AuthContext. Exchanging it here would consume the
      // PKCE verifier twice and produce "invalid flow state".
      if (Platform.OS !== 'web') {
        router.replace('/');
        return;
      }

      if (error || errorDescription) {
        setMessage(errorDescription ?? error ?? 'Google sign-in was not completed.');
        return;
      }
      if (!code || !supabase) {
        setMessage('The sign-in callback is missing its authorization code. Please try again.');
        return;
      }

      const exchangeError = await exchangeCallbackCode(code);
      if (!active) return;
      if (exchangeError) {
        setMessage(exchangeError);
        return;
      }

      router.replace('/');
    };

    void finishSignIn().catch((caught: unknown) => {
      if (active) {
        setMessage(caught instanceof Error ? caught.message : 'Google sign-in failed. Please try again.');
      }
    });

    return () => {
      active = false;
    };
  }, [code, errorDescription, error]);

  const hasError = message !== 'Completing Google sign-inâ€¦';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        {!hasError ? <ActivityIndicator color={colors.brandIcon} /> : null}
        <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 24, alignItems: 'center', gap: 16 },
  message: { fontSize: 16, textAlign: 'center' },
});
