import { router } from 'expo-router';
import { ArrowLeft, LogOut, UserRound } from 'lucide-react-native';
import React, { useState } from 'react';
import { AppText as Text } from '@/components/AppText';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useAppTheme } from '@/context/ThemeContext';

export default function AccountScreen() {
  const { colors } = useAppTheme();
  const { user, isReady, isSigningIn, isConfigured, isExpoGo, signInWithGoogle, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const name = user?.user_metadata?.full_name ?? user?.user_metadata?.name;

  const handleGoogleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      Alert.alert('Google sign-in failed', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      router.back();
    } catch (error) {
      Alert.alert('Could not sign out', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.page}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>Account</Text>
        </View>

        <View style={[styles.profileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.avatar, { backgroundColor: colors.brandBg }]}>
            {user ? <Text style={[styles.avatarLetter, { color: colors.brandIcon }]}>{String(name ?? user.email ?? 'U').charAt(0).toUpperCase()}</Text> : <UserRound size={26} color={colors.brandIcon} />}
          </View>
          <Text style={[styles.profileTitle, { color: colors.text }]}>
            {!isReady ? 'Loading accountâ€¦' : user ? (name ?? 'Signed in with Google') : 'Save your nutrition data'}
          </Text>
          {user ? (
            <Text style={[styles.email, { color: colors.textSecondary }]}>{user.email}</Text>
          ) : (
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              Sign in with Google to sync meals, saved meals, and daily goals across devices.
            </Text>
          )}
        </View>

        {user ? (
          <Pressable
            accessibilityRole="button"
            disabled={isSigningOut}
            onPress={handleSignOut}
            style={({ pressed }) => [styles.secondaryButton, { borderColor: colors.border, opacity: pressed || isSigningOut ? 0.65 : 1 }]}>
            {isSigningOut ? <ActivityIndicator color={colors.text} /> : <LogOut size={18} color={colors.text} />}
            <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Sign out</Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              disabled={!isReady || isSigningIn || !isConfigured || isExpoGo}
              onPress={handleGoogleSignIn}
              style={({ pressed }) => [styles.googleButton, { backgroundColor: colors.actionPrimary, opacity: pressed || !isReady || isSigningIn || !isConfigured || isExpoGo ? 0.65 : 1 }]}>
              {isSigningIn ? <ActivityIndicator color={colors.actionPrimaryText} /> : <Text style={styles.googleMark}>G</Text>}
              <Text style={[styles.googleButtonText, { color: colors.actionPrimaryText }]}>{isSigningIn ? 'Connectingâ€¦' : isExpoGo ? 'Google sign-in needs a development build' : 'Continue with Google'}</Text>
            </Pressable>
            {isExpoGo ? (
              <Text style={[styles.setupHint, { color: colors.textSecondary }]}>
                Expo Go cannot receive this appâ€™s Google OAuth redirect. Run the app in a development build to sign in.
              </Text>
            ) : !isConfigured ? (
              <Text style={[styles.setupHint, { color: colors.textSecondary }]}>
                This build is missing Supabase configuration. For an EAS preview build, add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to the EAS preview environment, then rebuild.
              </Text>
            ) : null}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, alignItems: 'center' },
  page: { width: '100%', maxWidth: MaxContentWidth, flex: 1, paddingHorizontal: Spacing.lg },
  header: { height: 58, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  backButton: { width: 40, height: 40, justifyContent: 'center' },
  title: { fontSize: Typography.xl, fontWeight: '700' },
  profileCard: { marginTop: Spacing.xl, padding: Spacing.xl, alignItems: 'center', borderWidth: 1, borderRadius: Radius.lg, gap: Spacing.sm },
  avatar: { width: 64, height: 64, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.xs },
  avatarLetter: { fontSize: 26, fontWeight: '700' },
  profileTitle: { fontSize: Typography.lg, fontWeight: '700', textAlign: 'center' },
  email: { fontSize: Typography.sm, textAlign: 'center' },
  description: { fontSize: Typography.base, lineHeight: 22, textAlign: 'center' },
  googleButton: { marginTop: Spacing.xl, minHeight: 52, borderRadius: Radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg },
  googleMark: { backgroundColor: '#FFFFFF', color: '#4285F4', width: 24, height: 24, lineHeight: 24, borderRadius: Radius.pill, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  googleButtonText: { fontSize: Typography.base, fontWeight: '700' },
  secondaryButton: { marginTop: Spacing.xl, minHeight: 50, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: Spacing.sm, borderRadius: Radius.md, borderWidth: 1 },
  secondaryButtonText: { fontSize: Typography.base, fontWeight: '600' },
  setupHint: { marginTop: Spacing.md, textAlign: 'center', fontSize: Typography.sm, lineHeight: 19 },
});
