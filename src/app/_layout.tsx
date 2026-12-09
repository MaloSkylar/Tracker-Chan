import {
  MPLUSRounded1c_500Medium,
  MPLUSRounded1c_700Bold,
  MPLUSRounded1c_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/m-plus-rounded-1c';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import '@/i18n';
import { AppLockGate } from '@/components/AppLockGate';
import { DataProvider } from '@/db/DataProvider';
import { EngineProvider } from '@/engine/EngineProvider';
import { setupNotifications } from '@/services/notifications';
import { ReminderSync } from '@/services/ReminderSync';
import { initSentry, Sentry } from '@/services/sentry';
import { SettingsProvider, useSettings } from '@/state/settings';

initSentry();
SplashScreen.preventAutoHideAsync();

function Shell() {
  const { settings, theme, ready } = useSettings();
  const { t } = useTranslation();
  const [fontsLoaded] = useFonts({ MPLUSRounded1c_500Medium, MPLUSRounded1c_700Bold, MPLUSRounded1c_800ExtraBold });

  useEffect(() => {
    void setupNotifications({
      take: t('notifications.take'),
      snooze: t('notifications.snooze'),
      channel: t('notifications.channel'),
      criticalChannel: t('notifications.criticalChannel'),
    });
  }, [t]);

  useEffect(() => {
    if (fontsLoaded && ready) void SplashScreen.hideAsync();
  }, [fontsLoaded, ready]);

  if (!fontsLoaded || !ready) return null;
  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <ReminderSync />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Protected guard={settings.onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="memories" options={{ presentation: 'modal' }} />
          <Stack.Screen name="history" />
          <Stack.Screen name="workout/[id]" />
          <Stack.Screen name="routine/[id]" />
          <Stack.Screen name="export" />
        </Stack.Protected>
        <Stack.Protected guard={!settings.onboarded}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        {/* Reachable from setup too, for adding the first med. */}
        <Stack.Screen name="med/[id]" />
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen name="art-preview" />
        </Stack.Protected>
      </Stack>
      <AppLockGate />
    </>
  );
}

function RootLayout() {
  return (
    <DataProvider>
      <SettingsProvider>
        <EngineProvider>
          <Shell />
        </EngineProvider>
      </SettingsProvider>
    </DataProvider>
  );
}

export default Sentry.wrap(RootLayout);
