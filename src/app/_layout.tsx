import {
  MPLUSRounded1c_500Medium,
  MPLUSRounded1c_700Bold,
  MPLUSRounded1c_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/m-plus-rounded-1c';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import '@/i18n';
import { migrate } from '@/db/migrations';
import { seedDevData } from '@/db/seed';
import { setupNotifications } from '@/services/notifications';
import { initSentry, Sentry } from '@/services/sentry';
import { SettingsProvider, useSettings } from '@/state/settings';

initSentry();
SplashScreen.preventAutoHideAsync();

async function onInit(db: SQLiteDatabase) {
  await migrate(db);
  if (__DEV__) await seedDevData(db);
}

function Shell() {
  const { theme, ready } = useSettings();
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
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

function RootLayout() {
  return (
    <SQLiteProvider databaseName="trackerchan.db" onInit={onInit}>
      <SettingsProvider>
        <Shell />
      </SettingsProvider>
    </SQLiteProvider>
  );
}

export default Sentry.wrap(RootLayout);
