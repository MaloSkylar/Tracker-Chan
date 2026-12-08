import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import { Character } from '@/characters/Character';
import { Screen } from '@/components/Screen';
import { Card, Icon, icons, SlantButton, SpeechBubble, Txt } from '@/components/ui';
import { exerciseById, type PlanItem } from '@/data/exercises';
import { useRepo, type WorkoutSession, type WorkoutSet } from '@/db/repo';
import { useEngine } from '@/engine/EngineProvider';
import { useSettings } from '@/state/settings';
import { fonts } from '@/theme/fonts';

interface Draft { weight: string; reps: string; duration: string }

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

export default function ActiveWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repo = useRepo();
  const engine = useEngine();
  const { t } = useTranslation();
  const { settings, theme } = useSettings();
  const c = theme.colors;
  const unit = settings.weightUnit;

  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [idx, setIdx] = useState(0);
  const [last, setLast] = useState<WorkoutSet[]>([]);
  const [extra, setExtra] = useState<Record<number, number>>({}); // extra sets added per exercise index
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [restEnd, setRestEnd] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [elapsedFrom, setElapsedFrom] = useState(0);

  const plan: PlanItem[] = session?.plan ?? [];
  const item = plan[idx];
  const ex = item ? exerciseById(item.exerciseId) : undefined;
  const timed = ex?.kind === 'timed' || ex?.kind === 'cardio';
  const weighted = ex?.kind === 'strength';

  const load = useCallback(async () => {
    const s = await repo.getSession(id);
    setSession(s);
    if (s) {
      setSets(await repo.sessionSets(id));
      setElapsedFrom(Date.parse(s.startedAt));
    }
  }, [id, repo]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => {
    if (item) void repo.lastSets(item.exerciseId, id).then(setLast);
  }, [item, id, repo]);

  // Clock for the rest timer and elapsed time.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const h = setInterval(tick, 1000);
    return () => clearInterval(h);
  }, []);

  const mine = sets.filter((s) => s.exerciseId === item?.exerciseId);
  const total = Math.max((item?.sets ?? 1) + (extra[idx] ?? 0), mine.length);
  const restLeft = restEnd ? Math.round((restEnd - now) / 1000) : null;

  const draftFor = (n: number): Draft => {
    const key = `${idx}:${n}`;
    if (drafts[key]) return drafts[key];
    const prev = mine[n - 1] ?? last[n] ?? last.at(-1);
    return {
      weight: prev?.weight != null ? String(prev.weight) : item?.weight != null ? String(item.weight) : '',
      reps: prev?.reps != null ? String(prev.reps) : item?.reps != null ? String(item.reps) : '',
      duration: prev?.durationS != null ? String(prev.durationS) : item?.durationS != null ? String(item.durationS) : '',
    };
  };
  const setDraft = (n: number, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [`${idx}:${n}`]: { ...draftFor(n), ...patch } }));

  async function complete(n: number) {
    if (!item) return;
    const d = draftFor(n);
    const num = (s: string) => {
      const v = parseFloat(s.replace(',', '.'));
      return Number.isFinite(v) ? v : null;
    };
    const saved = await repo.logSet({
      sessionId: id, exerciseId: item.exerciseId, position: sets.length,
      reps: timed ? null : num(d.reps), weight: weighted ? num(d.weight) : null, unit: weighted ? unit : null,
      durationS: timed ? num(d.duration) : null,
    });
    setSets((s) => [...s, saved]);
    if (saved.isPb) {
      engine?.dispatch({ type: 'personal_best', weight: saved.weight ?? saved.reps ?? saved.durationS ?? 0, unit: saved.weight ? unit : saved.reps ? t('workouts.reps').toLowerCase() : 's' });
    } else {
      engine?.say('set_done');
    }
    const restUntil = new Date().getTime() + settings.restSeconds * 1000;
    setRestEnd(restUntil);
  }

  async function finish(discard = false) {
    await repo.finishSession(id, discard || sets.length === 0);
    if (!discard && sets.length) engine?.dispatch({ type: 'workout_done' });
    router.replace('/');
  }

  if (!session) return <Screen>{null}</Screen>;

  const elapsed = Math.max(0, Math.round((now - elapsedFrom) / 1000));
  const lastText = (n: number) => {
    const l = last[n];
    if (!l) return t('workouts.noLast');
    if (l.durationS != null) return mmss(l.durationS);
    return l.weight != null ? `${l.weight} × ${l.reps ?? 0}` : `× ${l.reps ?? 0}`;
  };
  const input = (value: string, onChange: (v: string) => void, label: string, width: number) => (
    <TextInput value={value} onChangeText={onChange} keyboardType="decimal-pad" accessibilityLabel={label}
      style={{ width, height: 38, backgroundColor: c.cardAlt, color: c.text, textAlign: 'center', fontFamily: fonts.heavy, fontSize: 15 }} />
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Txt muted weight="bold" style={{ fontSize: 13 }}>{session.name} · {mmss(elapsed)}</Txt>
          <Txt weight="heavy" style={{ fontSize: 22 }}>{item ? t(`exercises.${item.exerciseId}`) : ''}</Txt>
        </View>
        <SlantButton label={t('workouts.finish')} onPress={() => void finish()} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, backgroundColor: c.cardAlt, paddingTop: 8, paddingHorizontal: 10, minHeight: 130 }}>
        <Character personality={settings.personality} expression={engine?.beat?.expression ?? 'happy'} size={100} />
        <SpeechBubble text={engine?.beat?.text ?? ''} style={{ flex: 1, alignSelf: 'center' }} />
      </View>

      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 10 }}>
          <Txt muted weight="heavy" style={{ width: 30, fontSize: 11 }}>{t('workouts.set').toUpperCase()}</Txt>
          <Txt muted weight="heavy" style={{ flex: 1, fontSize: 11 }}>{t('workouts.lastTime').toUpperCase()}</Txt>
          {timed ? <Txt muted weight="heavy" style={{ width: 70, fontSize: 11, textAlign: 'center' }}>{t('workouts.duration').toUpperCase()}</Txt> : (
            <>
              {weighted ? <Txt muted weight="heavy" style={{ width: 64, fontSize: 11, textAlign: 'center' }}>{unit.toUpperCase()}</Txt> : null}
              <Txt muted weight="heavy" style={{ width: 52, fontSize: 11, textAlign: 'center' }}>{t('workouts.reps').toUpperCase()}</Txt>
            </>
          )}
          <View style={{ width: 44 }} />
        </View>
        {Array.from({ length: total }, (_, n) => {
          const done = mine[n];
          const d = draftFor(n);
          const isNext = n === mine.length;
          return (
            <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 6,
              backgroundColor: done?.isPb ? '#4A3E12' : isNext ? c.cardAlt : c.card }}>
              <Txt weight="heavy" style={{ width: 30 }}>{n + 1}</Txt>
              <Txt muted weight="bold" style={{ flex: 1, fontSize: 13 }}>{lastText(n)}</Txt>
              {done ? (
                <>
                  {timed ? <Txt weight="heavy" style={{ width: 70, textAlign: 'center' }}>{mmss(done.durationS ?? 0)}</Txt> : (
                    <>
                      {weighted ? <Txt weight="heavy" style={{ width: 64, textAlign: 'center' }}>{done.weight ?? '—'}</Txt> : null}
                      <Txt weight="heavy" style={{ width: 52, textAlign: 'center' }}>{done.reps ?? '—'}</Txt>
                    </>
                  )}
                  <View style={{ width: 44, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: done.isPb ? c.warning : c.border }}>
                    {done.isPb ? <Txt weight="heavy" style={{ fontSize: 11, color: '#4A3E12' }}>{t('workouts.pr')}</Txt> : <Icon d={icons.check} color={c.highlight} size={18} strokeWidth={3} />}
                  </View>
                </>
              ) : (
                <>
                  {timed ? input(d.duration, (v) => setDraft(n, { duration: v }), `${t('workouts.set')} ${n + 1} ${t('workouts.duration')}`, 70) : (
                    <>
                      {weighted ? input(d.weight, (v) => setDraft(n, { weight: v }), `${t('workouts.set')} ${n + 1} ${unit}`, 64) : null}
                      {input(d.reps, (v) => setDraft(n, { reps: v }), `${t('workouts.set')} ${n + 1} ${t('workouts.reps')}`, 52)}
                    </>
                  )}
                  <Pressable accessibilityRole="button" accessibilityLabel={`${t('workouts.completeSet')} ${n + 1}`} disabled={!isNext}
                    onPress={() => void complete(n)}
                    style={{ width: 44, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: isNext ? c.accent : 'transparent', borderWidth: isNext ? 0 : 2, borderColor: c.border }}>
                    {isNext ? <Icon d={icons.check} color={c.onAccent} size={18} strokeWidth={3} /> : null}
                  </Pressable>
                </>
              )}
            </View>
          );
        })}
        <Pressable accessibilityRole="button" onPress={() => setExtra((e) => ({ ...e, [idx]: (e[idx] ?? 0) + 1 }))} style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 10 }}>
          <Txt weight="heavy" style={{ color: c.accent }}>{t('workouts.addSet')}</Txt>
        </Pressable>
      </View>

      {restLeft !== null ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.cardAlt }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Txt muted weight="bold" style={{ fontSize: 12 }}>{restLeft > 0 ? t('workouts.rest') : t('workouts.restDone')}</Txt>
            <Txt weight="heavy" style={{ fontSize: 28 }}>{mmss(Math.max(0, restLeft))}</Txt>
            <View style={{ height: 6, backgroundColor: c.border }}>
              <View style={{ height: 6, width: `${Math.max(0, Math.min(100, (restLeft / settings.restSeconds) * 100))}%`, backgroundColor: c.accent }} />
            </View>
          </View>
          <SlantButton label="−15" variant="quiet" onPress={() => setRestEnd((e) => (e ?? Date.now()) - 15000)} />
          <SlantButton label="+15" variant="quiet" onPress={() => setRestEnd((e) => (e ?? Date.now()) + 15000)} />
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <SlantButton label={`‹ ${t('workouts.prev')}`} variant="quiet" onPress={() => setIdx((i) => Math.max(0, i - 1))} style={{ flex: 1, opacity: idx === 0 ? 0.4 : 1 }} />
        <SlantButton label={`${t('workouts.next')} ›`} variant="quiet" onPress={() => setIdx((i) => Math.min(plan.length - 1, i + 1))} style={{ flex: 1, opacity: idx >= plan.length - 1 ? 0.4 : 1 }} />
      </View>

      {plan.length > idx + 1 ? <Txt muted weight="heavy" style={{ fontSize: 12 }}>{t('workouts.upNext')}</Txt> : null}
      {plan.slice(idx + 1, idx + 3).map((p, i) => (
        <Pressable key={`${p.exerciseId}${i}`} accessibilityRole="button" onPress={() => setIdx(idx + 1 + i)}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon d={icons.dumbbell} color={c.highlight} />
            <View>
              <Txt weight="heavy">{t(`exercises.${p.exerciseId}`)}</Txt>
              <Txt muted style={{ fontSize: 12 }}>
                {t('workouts.setsCount', { count: p.sets })}{p.reps ? ` × ${p.reps}` : ''}{p.durationS ? ` · ${mmss(p.durationS)}` : ''}
              </Txt>
            </View>
          </Card>
        </Pressable>
      ))}

      <SlantButton label={t('workouts.discard')} variant="quiet" onPress={() => void finish(true)} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
    </Screen>
  );
}
