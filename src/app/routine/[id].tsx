import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Field, Label, Panel, Stepper } from '@/components/form';
import { SlantButton, Txt } from '@/components/ui';
import { EXERCISES, exerciseById, type PlanItem } from '@/data/exercises';
import { useRepo } from '@/db/repo';
import { useTheme } from '@/state/settings';

export default function RoutineEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = !id || id === 'new';
  const repo = useRepo();
  const { t } = useTranslation();
  const c = useTheme().colors;
  const [name, setName] = useState('');
  const [items, setItems] = useState<PlanItem[]>([]);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (isNew) return;
    void repo.listRoutines().then((rs) => {
      const r = rs.find((x) => x.id === id);
      if (r) {
        setName(r.name);
        setItems(r.items);
      }
    });
  }, [id, isNew, repo]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/workouts'));

  async function save() {
    if (!name.trim() || items.length === 0) return;
    await repo.saveRoutine({ id: isNew ? undefined : id, name: name.trim(), items });
    close();
  }

  const update = (i: number, patch: Partial<PlanItem>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  function add(exerciseId: string) {
    const ex = exerciseById(exerciseId);
    const timed = ex?.kind === 'timed' || ex?.kind === 'cardio';
    setItems((xs) => [...xs, timed ? { exerciseId, sets: 1, durationS: ex?.kind === 'cardio' ? 1200 : 30 } : { exerciseId, sets: 3, reps: 10 }]);
    setPicking(false);
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <SlantButton label={t('meds.back')} variant="quiet" onPress={close} />
        <Txt weight="heavy" style={{ fontSize: 20 }}>{t('workouts.editor')}</Txt>
        <SlantButton label={t('workouts.save')} onPress={() => void save()} />
      </View>
      <Field label={t('workouts.name')} value={name} onChange={setName} placeholder={t('workouts.namePlaceholder')} />

      {items.map((it, i) => {
        const timed = ['timed', 'cardio'].includes(exerciseById(it.exerciseId)?.kind ?? '');
        return (
          <Panel key={`${it.exerciseId}${i}`}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
              <Txt weight="heavy">{i + 1}. {t(`exercises.${it.exerciseId}`)}</Txt>
              <Pressable accessibilityRole="button" onPress={() => setItems((xs) => xs.filter((_, j) => j !== i))} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Txt weight="bold" muted>{t('workouts.remove')}</Txt>
              </Pressable>
            </View>
            <Stepper label={t('workouts.sets')} value={it.sets} min={1} max={10} onChange={(sets) => update(i, { sets })} />
            {timed ? (
              <Stepper label={t('workouts.duration')} value={it.durationS ?? 30} min={10} max={7200} step={it.durationS && it.durationS >= 300 ? 60 : 10}
                onChange={(durationS) => update(i, { durationS })} format={(v) => (v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v} s`)} />
            ) : (
              <Stepper label={t('workouts.reps')} value={it.reps ?? 10} min={1} max={50} onChange={(reps) => update(i, { reps })} />
            )}
          </Panel>
        );
      })}

      {picking ? (
        <View style={{ gap: 6 }}>
          <Label>{t('workouts.pickExercise')}</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {EXERCISES.map((e) => (
              <Pressable key={e.id} accessibilityRole="button" onPress={() => add(e.id)}
                style={{ minHeight: 38, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center', backgroundColor: c.card }}>
                <Txt weight="bold" style={{ fontSize: 13 }}>{t(`exercises.${e.id}`)}</Txt>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
        <SlantButton label={t('workouts.addExercise')} variant="quiet" onPress={() => setPicking(true)} style={{ alignSelf: 'flex-start' }} />
      )}

      {!isNew ? (
        <SlantButton label={t('workouts.delete')} variant="quiet" style={{ alignSelf: 'flex-start', marginTop: 12 }}
          onPress={() => void repo.deleteRoutine(id).then(close)} />
      ) : null}
    </Screen>
  );
}
