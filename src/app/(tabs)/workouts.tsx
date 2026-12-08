import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Card, Icon, icons, Txt } from '@/components/ui';
import { starterRoutines } from '@/data/starterRoutines';
import { useTheme } from '@/state/settings';

export default function WorkoutsScreen() {
  const { t } = useTranslation();
  const c = useTheme().colors;
  return (
    <Screen title={t('workouts.title')}>
      <Txt muted>{t('workouts.comingSoon')}</Txt>
      <Txt weight="heavy" style={{ marginTop: 8 }}>{t('workouts.starter')}</Txt>
      {starterRoutines.map((r) => (
        <Card key={r.key} accentColor={c.highlight} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon d={icons.dumbbell} color={c.highlight} />
          <View style={{ flex: 1 }}>
            <Txt weight="heavy">{t(`starterRoutines.${r.key}`)}</Txt>
            <Txt muted style={{ fontSize: 12 }}>{t(`levels.${r.level}`)} · {t('workouts.days', { count: r.daysPerWeek })}</Txt>
          </View>
        </Card>
      ))}
    </Screen>
  );
}
