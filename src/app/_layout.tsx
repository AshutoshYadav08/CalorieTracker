import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StartupSplash } from '@/components/StartupSplash';
import { AppFontAssets } from '@/constants/appFonts';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { NutritionProvider, useNutrition } from '@/context/NutritionContext';
import { AppThemeProvider, useAppTheme } from '@/context/ThemeContext';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { resolvedTheme, colors } = useAppTheme();
  const { isReady: isAuthReady } = useAuth();
  const { isLoading: isNutritionLoading } = useNutrition();

  return (
    <>
      <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
      <StartupSplash isAppReady={isAuthReady && !isNutritionLoading} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(AppFontAssets);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <AuthProvider>
          <NutritionProvider>
            <RootNavigator />
          </NutritionProvider>
        </AuthProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
