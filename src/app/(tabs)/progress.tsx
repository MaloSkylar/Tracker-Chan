import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import { BarChart, DayHeatmap, LineChart, type Point } from '@/components/charts';
import { Screen } from '@/components/Screen';
import { Card, SlantButton, Txt } from '@/components/ui';
import { useRepo, type DaySummary, type WorkoutSet } from '@/db/repo';
import { addDays, dayKey, startOfDay } from '@/db/schedule';
import { useEngine } from '@/engine/EngineProvider';
import { useSettings } from '@/state/settings';
import { fonts } from '@/theme/fonts';

type Range = 'week' | 'month' | 'year';
const MISSED = '#FF6B6B';
// Status colors stay the same in every theme, so "all taken" never collides with a theme's accent.
const GOOD = { dark: '#3DDC97', light: '#1F9D63' };
const LB_PER_KG = 2.20462262;

interface Data {
  days: DaySummary[]; // last 35 days for the heatmap
  ranged: DaySummary[];
  water: Record<string, number>;
  mood: Record<string, number>;
  workouts: number;
  weights: { value: number; unit: string; measured_at: string }[];
  bests: WorkoutSet[];
}

export default function ProgressScreen() {
  const repo = useRepo();
  const engine = useEngine();
  const { t, i18n } = useTranslation();
  const { settings, theme } = useSettings();
  const c = theme.colors;
  const good = theme.dark ? GOOD.dark : GOOD.light;
  const [range, setRange] = useState<Range>('week');
  const [data, setData] = useState<Data | null>(null);
  const [weightText, setWeightText] = useState('');

  const load = useCallback(async () => {
    const today = startOfDay(new Date());
    const span = range === 'week' ? 7 : range === 'month' ? 30 : 365;
    const from = addDays(today, -(span - 1));
    const [days, ranged, water, mood, sessions, weights, bests] = await Promise.all([
      repo.history(addDays(today, -34), today), repo.history(from, today),
      repo.waterByDay(from, today), repo.moodByDay(from, today), repo.sessionsBetween(from, today),
      repo.bodyMetrics('weight'), repo.bestSets(),
    ]);
    setData({ days, ranged, water, mood, workouts: sessions.length, weights, bests: Object.values(bests) });
  }, [range, repo]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function logWeight() {
    const v = parseFloat(weightText.replace(',', '.'));
    if (!Number.isFinite(v) || v <= 0) return;
    await repo.addBodyMetric('weight', v, settings.weightUnit);
    setWeightText('');
    await load();
  }

  if (!data) return <Screen title={t('progress.title')}>{null}</Screen>;

  // Series for the chosen range: daily for week and month, monthly averages for a year.
  const today = startOfDay(new Date());
  const series = (values: Record<string, number>, avg = false): Point[] => {
    if (range !== 'year') {
      const n = range === 'week' ? 7 : 30;
      return Array.from({ length: n }, (_, i) => {
        const d = addDays(today, i - n + 1);
        return { label: d.toLocaleDateString(i18n.language, { weekday: 'short', month: 'short', day: 'numeric' }), value: values[dayKey(d)] ?? null };
      });
    }
    return Array.from({ length: 12 }, (_, i) => {
      const m = new Date(today.getFullYear(), today.getMonth() - 11 + i, 1);
      const prefix = dayKey(m).slice(0, 7);
      const vs = Object.entries(values).filter(([k]) => k.startsWith(prefix)).map(([, v]) => v);
      const sum = vs.reduce((a, b) => a + b, 0);
      return { label: m.toLocaleDateString(i18n.language, { month: 'short', year: 'numeric' }), value: vs.length ? (avg ? sum / vs.length : sum / new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()) : null };
    });
  };

  const past = data.ranged.filter((d) => d.date < dayKey(today));
  const total = past.reduce((s, d) => s + d.scheduled, 0) + (data.ranged.at(-1)?.taken ?? 0);
  const taken = data.ranged.reduce((s, d) => s + d.taken, 0);
  const pct = total ? Math.round((taken / total) * 100) : null;
  const streak = engine?.state.streak.days ?? 0;

  const byDay = Object.fromEntries(data.days.map((d) => [d.date, d]));
  const heatColor = (k: string) => {
    const d = byDay[k];
    if (!d || d.scheduled === 0) return c.border;
    if (d.missed === 0 && d.taken + d.skipped >= d.scheduled) return good;
    if (d.taken === 0) return MISSED;
    return c.warning;
  };
  const heatLabel = (k: string) => {
    const d = byDay[k];
    const date = new Date(`${k}T12:00:00`).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric' });
    if (!d || d.scheduled === 0) return t('progress.dayNone', { date });
    return d.taken === d.scheduled ? t('progress.dayAll', { date, total: d.scheduled }) : t('progress.daySome', { date, taken: d.taken, total: d.scheduled });
  };

  const waterSeries = series(Object.fromEntries(Object.entries(data.water).map(([k, v]) => [k, v / settings.glassMl])));
  const waterVals = waterSeries.map((p) => p.value).filter((v): v is number => v != null);
  const moodSeries = series(data.mood, true);
  const moodVals = moodSeries.map((p) => p.value).filter((v): v is number => v != null);
  const goalGlasses = settings.waterGoalMl / settings.glassMl;

  const toUnit = (w: { value: number; unit: string }) =>
    w.unit === settings.weightUnit ? w.value : settings.weightUnit === 'lb' ? w.value * LB_PER_KG : w.value / LB_PER_KG;
  const weightPoints: Point[] = data.weights.slice(-30).map((w) => ({
    label: new Date(w.measured_at).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric' }),
    value: Math.round(toUnit(w) * 10) / 10,
  }));
  const change = weightPoints.length > 1 ? (weightPoints.at(-1)!.value! - weightPoints[0].value!) : null;

  const tile = (title: string, value: string, sub: string) => (
    <Card style={{ flex: 1, gap: 2 }}>
      <Txt muted weight="bold" style={{ fontSize: 12 }}>{title}</Txt>
      <Txt weight="heavy" style={{ fontSize: 22 }}>{value}</Txt>
      <Txt muted weight="bold" style={{ fontSize: 11 }}>{sub}</Txt>
    </Card>
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt weight="heavy" style={{ fontSize: 24, letterSpacing: 1 }}>{t('progress.title')}</Txt>
        <View style={{ flexDirection: 'row', backgroundColor: c.card, borderRadius: 999, padding: 3 }} accessibilityRole="radiogroup">
          {(['week', 'month', 'year'] as const).map((r) => (
            <Pressable key={r} accessibilityRole="radio" accessibilityState={{ checked: range === r }} onPress={() => setRange(r)}
              style={{ height: 34, paddingHorizontal: 12, borderRadius: 999, justifyContent: 'center', backgroundColor: range === r ? c.accent : 'transparent' }}>
              <Txt weight="heavy" style={{ fontSize: 13, color: range === r ? c.onAccent : c.text }}>{t(`progress.${r}`)}</Txt>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {tile(t('progress.adherence'), pct === null ? '—' : `${pct}%`, t('progress.adherenceSub', { taken, total }))}
        {tile(t('progress.streak'), t('progress.streakValue', { count: streak }), ' ')}
        {tile(t('progress.workouts'), String(data.workouts), t('progress.workoutsSub'))}
      </View>

      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt weight="heavy">{t('progress.heatmap')}</Txt>
          <Txt muted weight="bold" style={{ fontSize: 12 }}>{t('progress.last5weeks')}</Txt>
        </View>
        <DayHeatmap days={data.days.map((d) => d.date)} colorFor={heatColor} labelFor={heatLabel} />
        <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
          {[[good, t('progress.allTaken')], [c.warning, t('progress.someMissed')], [MISSED, t('progress.missed')], [c.border, t('progress.none')]].map(([col, label]) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: col }} />
              <Txt muted weight="bold" style={{ fontSize: 11 }}>{label}</Txt>
            </View>
          ))}
        </View>
      </Card>

      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt weight="heavy">{t('progress.water')}</Txt>
          {waterVals.length ? <Txt muted weight="bold" style={{ fontSize: 12 }}>{t('progress.waterAvg', { count: Math.round((waterVals.reduce((a, b) => a + b, 0) / waterVals.length) * 10) / 10 })}</Txt> : null}
        </View>
        {waterVals.length ? <BarChart data={waterSeries} goal={goalGlasses} format={(v) => t('history.glasses', { count: Math.round(v * 10) / 10 })} /> : <Txt muted>{t('progress.noData')}</Txt>}
      </Card>

      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt weight="heavy">{t('progress.mood')}</Txt>
          {moodVals.length ? <Txt muted weight="bold" style={{ fontSize: 12 }}>{t('progress.moodAvg', { value: (moodVals.reduce((a, b) => a + b, 0) / moodVals.length).toFixed(1) })}</Txt> : null}
        </View>
        {moodVals.length ? <LineChart data={moodSeries} min={1} max={5} format={(v) => `${v.toFixed(1)} / 5`} /> : <Txt muted>{t('progress.noData')}</Txt>}
      </Card>

      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt weight="heavy">{t('progress.weight')}</Txt>
          {change !== null ? <Txt weight="heavy" style={{ fontSize: 13, color: c.highlight }}>
            {t('progress.change', { sign: change > 0 ? '+' : change < 0 ? '−' : '', value: Math.abs(Math.round(change * 10) / 10), unit: settings.weightUnit })}
          </Txt> : null}
        </View>
        {weightPoints.length ? <LineChart data={weightPoints} format={(v) => `${v} ${settings.weightUnit}`} /> : null}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput value={weightText} onChangeText={setWeightText} keyboardType="decimal-pad" placeholder={t('progress.weightPlaceholder')}
            placeholderTextColor={c.muted} accessibilityLabel={t('progress.weightPlaceholder')} onSubmitEditing={() => void logWeight()}
            style={{ flex: 1, height: 42, borderWidth: 2, borderColor: c.border, color: c.text, paddingHorizontal: 10, fontFamily: fonts.bold, fontSize: 15 }} />
          <SlantButton label={t('progress.addWeight')} onPress={() => void logWeight()} />
        </View>
      </Card>

      <Card style={{ gap: 6 }}>
        <Txt weight="heavy">{t('progress.lifts')}</Txt>
        {data.bests.length === 0 ? <Txt muted style={{ fontSize: 13 }}>{t('progress.noLifts')}</Txt> : data.bests.slice(0, 8).map((b) => (
          <View key={b.exerciseId} style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 32, alignItems: 'center' }}>
            <Txt weight="bold">{t(`exercises.${b.exerciseId}`)}</Txt>
            <Txt weight="heavy">
              {b.durationS != null ? `${Math.floor(b.durationS / 60)}:${String(b.durationS % 60).padStart(2, '0')}` : b.weight != null ? `${b.weight} ${b.unit ?? ''} × ${b.reps ?? 0}` : `× ${b.reps ?? 0}`}
            </Txt>
          </View>
        ))}
      </Card>

      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <SlantButton label={t('progress.history')} variant="quiet" onPress={() => router.push('/history')} />
        <SlantButton label={t('progress.report')} variant="quiet" onPress={() => router.push('/export')} />
      </View>
    </Screen>
  );
}
