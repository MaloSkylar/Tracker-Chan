import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Card, Icon, icons, SlantButton, Txt } from '@/components/ui';
import { STARTER_ROUTINES, type PlanItem } from '@/data/exercises';
import { useRepo, type Routine, type SessionSummary, type WorkoutSession } from '@/db/repo';
import { useEngine } from '@/engine/EngineProvider';
import { useTheme } from '@/state/settings';

export default function WorkoutsScreen() {
  const repo = useRepo();
  const engine = useEngine();
  const { t, i18n } = useTranslation();
  const c = useTheme().colors;
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [recent, setRecent] = useState<SessionSummary[]>([]);
  const [active, setActive] = useState<WorkoutSession | null>(null);

  useFocusEffect(useCallback(() => {
    void (async () => {
      const [r, s, a] = await Promise.all([repo.listRoutines(), repo.recentSessions(8), repo.activeSession()]);
      setRoutines(r);
      setRecent(s);
      setActive(a);
    })();
  }, [repo]));

  async function start(name: string, routineId: string | null, plan: PlanItem[]) {
    const id = await repo.startSession(name, routineId, plan);
    engine?.say('workout_start');
    router.push({ pathname: '/workout/[id]', params: { id } });
  }

  async function makeMine(name: string, items: PlanItem[]) {
    const id = await repo.saveRoutine({ name, items });
    router.push({ pathname: '/routine/[id]', params: { id } });
  }

  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <Screen title={t('workouts.title')}>
      {active ? (
        <Card accentColor={c.accent} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon d={icons.dumbbell} color={c.accent} />
          <View style={{ flex: 1 }}>
            <Txt weight="heavy">{active.name}</Txt>
            <Txt muted style={{ fontSize: 12 }}>{t('workouts.active')}</Txt>
          </View>
          <SlantButton label={t('workouts.resume')} onPress={() => router.push({ pathname: '/workout/[id]', params: { id: active.id } })} />
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
        <Txt weight="heavy">{t('workouts.custom')}</Txt>
        <SlantButton label={t('workouts.newRoutine')} variant="quiet" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new' } })} />
      </View>
      {routines.length === 0 ? <Txt muted style={{ fontSize: 13 }}>{t('workouts.noCustom')}</Txt> : null}
      {routines.map((r) => (
        <Card key={r.id} accentColor={c.accent} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t('workouts.editor')}: ${r.name}`} style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/routine/[id]', params: { id: r.id } })}>
            <Txt weight="heavy">{r.name}</Txt>
            <Txt muted style={{ fontSize: 12 }}>{r.items.map((i) => t(`exercises.${i.exerciseId}`)).join(', ')}</Txt>
          </Pressable>
          <SlantButton label={t('workouts.start')} onPress={() => void start(r.name, r.id, r.items)} />
        </Card>
      ))}

      <Txt weight="heavy" style={{ marginTop: 8 }}>{t('workouts.starter')}</Txt>
      {STARTER_ROUTINES.map((r) => (
        <Card key={r.key} accentColor={c.highlight} style={{ gap: 8 }}>
          <View>
            <Txt weight="heavy">{t(`starterRoutines.${r.key}`)}</Txt>
            <Txt muted style={{ fontSize: 12 }}>{t(`levels.${r.level}`)} · {t('workouts.days', { count: r.daysPerWeek })}</Txt>
          </View>
          {r.days.map((d) => (
            <View key={d.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Txt weight="bold" style={{ fontSize: 14 }}>{t(`starterDays.${d.key}`)}</Txt>
                <Txt muted style={{ fontSize: 12 }} numberOfLines={2}>{d.items.map((i) => t(`exercises.${i.exerciseId}`)).join(', ')}</Txt>
              </View>
              <SlantButton label={t('workouts.makeMine')} variant="quiet" onPress={() => void makeMine(t(`starterDays.${d.key}`), d.items)} />
              <SlantButton label={t('workouts.start')} onPress={() => void start(t(`starterDays.${d.key}`), null, d.items)} />
            </View>
          ))}
        </Card>
      ))}

      <Txt weight="heavy" style={{ marginTop: 8 }}>{t('workouts.recent')}</Txt>
      {recent.length === 0 ? <Txt muted style={{ fontSize: 13 }}>{t('workouts.noRecent')}</Txt> : null}
      {recent.map((s) => (
        <Card key={s.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Txt weight="heavy">{s.name}</Txt>
            <Txt muted style={{ fontSize: 12 }}>{date(s.startedAt)} · {t('workouts.setsCount', { count: s.sets })}</Txt>
          </View>
          {s.pbs ? <Txt weight="heavy" style={{ color: c.warning, fontSize: 12 }}>{t('workouts.pbs', { count: s.pbs })}</Txt> : null}
        </Card>
      ))}
    </Screen>
  );
}
