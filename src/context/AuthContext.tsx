import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';
import { Session, User } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { nutritionApi } from '@/services/nutritionApi';
import { isSupabaseConfigured, supabase } from '@/services/supabase';

// Expo Router renders web routes on the server too; this API requires a browser window.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  WebBrowser.maybeCompleteAuthSession();
}

interface AuthContextValue {
  user: User | null;
  isReady: boolean;
  isSigningIn: boolean;
  isConfigured: boolean;
  isExpoGo: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getOAuthError(url: string): string | null {
  const params = new URL(url).searchParams;
  return params.get('error_description') ?? params.get('error');
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isReady, setIsReady] = useState(!supabase);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    let mounted = true;
    const initialize = async () => {
      try {
        const { data, error } = await supabase!.auth.getSession();
        if (error) console.warn('Could not restore Supabase session:', error.message);
        if (mounted) setSession(data.session);
        await nutritionApi.activateAccount(data.session?.user.id ?? null);
      } catch (error) {
        console.warn('Could not initialize Supabase account data:', error);
      } finally {
        if (mounted) setIsReady(true);
      }
    };
    void initialize();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured) {
      throw new Error('Add your Supabase URL and anon key to .env to enable Google sign-in.');
    }

    setIsSigningIn(true);
    try {
      const redirectTo =
        Platform.OS === 'web'
          ? new URL('/auth/callback', window.location.origin).toString()
          : Linking.createURL('auth/callback');
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
      });
      if (error) throw error;
      if (Platform.OS === 'web') return;
      if (!data.url) throw new Error('Supabase did not return a Google sign-in URL.');

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') {
        if (result.type === 'cancel' || result.type === 'dismiss') return;
        throw new Error('Google sign-in did not complete.');
      }

      const oauthError = getOAuthError(result.url);
      if (oauthError) throw new Error(oauthError);
      const code = new URL(result.url).searchParams.get('code');
      if (!code) throw new Error('The sign-in callback did not include an authorization code.');
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      isReady,
      isSigningIn,
      isConfigured: isSupabaseConfigured,
      // executionEnvironment.StoreClient includes both Expo Go and custom dev clients.
      // appOwnership is the available SDK 58 marker that distinguishes Expo Go itself.
      isExpoGo: Platform.OS !== 'web' && Constants.appOwnership === 'expo',
      signInWithGoogle,
      signOut,
    }),
    [session, isReady, isSigningIn, signInWithGoogle, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
