import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Card, Txt } from '@/components/ui';
import { todaysDoses } from '@/db/meds';
import { waterTodayMl } from '@/db/water';
import { useTheme } from '@/state/settings';

export default function ProgressScreen() {
  const db = useSQLiteContext();
  const { t } = useTranslation();
  const c = useTheme().colors;
  const [stats, setStats] = useState({ taken: 0, total: 0, water: 0 });
  useFocusEffect(useCallback(() => {
    void (async () => {
      const doses = await todaysDoses(db);
      setStats({ taken: doses.filter((d) => d.takenAt).length, total: doses.length, water: await waterTodayMl(db) });
    })();
  }, [db]));

  return (
    <Screen title={t('progress.title')}>
      <Txt muted>{t('progress.comingSoon')}</Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Card accentColor={c.accent} style={{ flex: 1, gap: 2 }}>
          <Txt muted style={{ fontSize: 12 }}>{t('progress.dosesToday')}</Txt>
          <Txt weight="heavy" style={{ fontSize: 24 }}>{stats.taken} / {stats.total}</Txt>
        </Card>
        <Card accentColor={c.highlight} style={{ flex: 1, gap: 2 }}>
          <Txt muted style={{ fontSize: 12 }}>{t('progress.waterToday')}</Txt>
          <Txt weight="heavy" style={{ fontSize: 24 }}>{Math.round(stats.water)} mL</Txt>
        </Card>
      </View>
    </Screen>
  );
}
