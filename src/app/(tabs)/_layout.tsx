import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { TabBar } from '@/components/TabBar';
import { useLayout } from '@/components/useLayout';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { isDesktop } = useLayout();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarPosition: isDesktop ? 'left' : 'bottom' }} tabBar={(props) => <TabBar {...(props as unknown as Parameters<typeof TabBar>[0])} />}>
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="meds" options={{ title: t('tabs.meds') }} />
      <Tabs.Screen name="workouts" options={{ title: t('tabs.workouts') }} />
      <Tabs.Screen name="progress" options={{ title: t('tabs.progress') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </Tabs>
  );
}
