import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Card, Icon, icons, SlantButton, Txt } from '@/components/ui';
import { todaysDoses, type TodayDose } from '@/db/meds';
import { useTheme } from '@/state/settings';

export default function MedsScreen() {
  const db = useSQLiteContext();
  const { t } = useTranslation();
  const c = useTheme().colors;
  const [doses, setDoses] = useState<TodayDose[]>([]);
  useFocusEffect(useCallback(() => { void todaysDoses(db).then(setDoses); }, [db]));

  return (
    <Screen title={t('meds.title')}>
      {doses.length === 0 ? <Txt muted>{t('meds.none')}</Txt> : null}
      {doses.map((d) => (
        <Card key={`${d.medication.id}-${d.time}`} accentColor={d.takenAt ? c.highlight : c.accent}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon d={icons.pill} color={d.takenAt ? c.highlight : c.accent} />
          <View style={{ flex: 1 }}>
            <Txt weight="heavy">{d.medication.name}</Txt>
            <Txt muted style={{ fontSize: 12 }}>
              {d.time} · {d.medication.dose_amount} {d.medication.dose_unit}
              {d.medication.critical ? ` · ${t('meds.critical')}` : ''}
            </Txt>
          </View>
          <Txt weight="bold" style={{ color: d.takenAt ? c.highlight : c.muted }}>{d.takenAt ? t('meds.taken') : t('meds.due')}</Txt>
        </Card>
      ))}
      <SlantButton label={t('meds.add')} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
    </Screen>
  );
}
