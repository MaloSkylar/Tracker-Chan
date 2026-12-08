import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Label, TimeField } from '@/components/form';
import { Card, SlantButton, Txt } from '@/components/ui';
import { useRepo, type DaySummary, type TodayDose } from '@/db/repo';
import { addDays, dayKey, startOfDay } from '@/db/schedule';
import { useSettings } from '@/state/settings';

const MISSED_COLOR = '#FF6B6B';
const MOOD_FACES = ['😣', '🙁', '😐', '🙂', '😄'];

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function HistoryScreen() {
  const repo = useRepo();
  const { t, i18n } = useTranslation();
  const { settings, theme } = useSettings();
  const c = theme.colors;
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [summary, setSummary] = useState<Record<string, DaySummary>>({});
  const [doses, setDoses] = useState<TodayDose[]>([]);
  const [prn, setPrn] = useState<{ name: string; at: string }[]>([]);
  const [water, setWater] = useState(0);
  const [mood, setMood] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ dose: TodayDose; status: 'taken' | 'skipped' | 'missed'; time: string } | null>(null);
  const [today, setToday] = useState(() => dayKey(new Date()));

  const loadMonth = useCallback(async () => {
    const end = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const now = new Date();
    setToday(dayKey(now));
    const days = await repo.history(month, end < now ? end : now);
    setSummary(Object.fromEntries(days.map((d) => [d.date, d])));
  }, [month, repo]);

  const loadDay = useCallback(async () => {
    const next = addDays(selected, 1);
    const [ds, w, m, p, meds] = await Promise.all([
      repo.dosesForDay(selected), repo.waterByDay(selected, selected), repo.moodByDay(selected, selected),
      repo.prnLogs(selected, next), repo.listMeds(),
    ]);
    setDoses(ds);
    setWater(w[dayKey(selected)] ?? 0);
    setMood(m[dayKey(selected)] ?? null);
    setPrn(p.map((x) => ({ name: meds.find((y) => y.medication.id === x.medication_id)?.medication.name ?? '?', at: x.taken_at })));
  }, [repo, selected]);

  useFocusEffect(useCallback(() => { void loadMonth(); void loadDay(); }, [loadMonth, loadDay]));

  const cells = useMemo(() => {
    const first = month.getDay();
    const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))] as (Date | null)[];
  }, [month]);

  const dotColor = (s?: DaySummary) => {
    if (!s || s.scheduled === 0) return 'transparent';
    if (s.missed === 0) return c.highlight;
    if (s.taken === 0 && s.skipped === 0) return MISSED_COLOR;
    return c.warning;
  };

  const stateText = (d: TodayDose) => {
    switch (d.state) {
      case 'taken': return { text: t('history.taken', { time: d.takenAt ? clock(d.takenAt) : '' }), color: c.highlight };
      case 'late': return { text: t('history.late', { time: d.takenAt ? clock(d.takenAt) : '' }), color: c.highlight };
      case 'skipped': return { text: t('history.skipped'), color: c.muted };
      case 'missed': return { text: t('history.missedState'), color: MISSED_COLOR };
      case 'due': return { text: t('history.due'), color: c.warning };
      default: return { text: t('history.upcoming'), color: c.muted };
    }
  };

  async function saveEdit() {
    if (!editing) return;
    const { dose, status, time } = editing;
    let takenAt: string | undefined;
    if (status === 'taken') {
      const [h, m] = time.split(':').map(Number);
      const at = new Date(selected);
      at.setHours(h, m, 0, 0);
      takenAt = at.toISOString();
    }
    await repo.setDoseStatus(dose.medication.id, dose.scheduledFor, status === 'taken' ? 'taken' : status, takenAt);
    setEditing(null);
    await Promise.all([loadMonth(), loadDay()]);
  }

  const weekdayLabels = [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(2026, 0, 4 + i).toLocaleDateString(i18n.language, { weekday: 'short' }).toUpperCase());
  const selectedLabel = selected.toLocaleDateString(i18n.language, { weekday: 'short', month: 'short', day: 'numeric' });
  const atCurrentMonth = month.getFullYear() === new Date(`${today}T12:00:00`).getFullYear() && month.getMonth() === new Date(`${today}T12:00:00`).getMonth();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/meds'));
  const glasses = Math.round(water / settings.glassMl);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <SlantButton label={t('meds.back')} variant="quiet" onPress={close} />
        <Txt weight="heavy" style={{ fontSize: 20 }}>{t('history.title')}</Txt>
        <View style={{ width: 64 }} />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('history.prev')} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card }}>
          <Txt weight="heavy" style={{ fontSize: 18 }}>‹</Txt>
        </Pressable>
        <Txt weight="heavy" style={{ fontSize: 18 }}>{month.toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' })}</Txt>
        <Pressable accessibilityRole="button" accessibilityLabel={t('history.next')} disabled={atCurrentMonth}
          onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card, opacity: atCurrentMonth ? 0.4 : 1 }}>
          <Txt weight="heavy" style={{ fontSize: 18 }}>›</Txt>
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row' }}>
        {weekdayLabels.map((w) => <Txt key={w} weight="heavy" muted style={{ flex: 1, textAlign: 'center', fontSize: 11 }}>{w.slice(0, 3)}</Txt>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          if (!d) return <View key={`b${i}`} style={{ width: `${100 / 7}%`, height: 46 }} />;
          const key = dayKey(d);
          const future = key > today;
          const isSel = key === dayKey(selected);
          const s = summary[key];
          return (
            <View key={key} style={{ width: `${100 / 7}%`, padding: 2 }}>
              <Pressable accessibilityRole="button" accessibilityState={{ selected: isSel }} disabled={future}
                accessibilityLabel={d.toLocaleDateString(i18n.language, { month: 'long', day: 'numeric' })}
                onPress={() => setSelected(startOfDay(d))}
                style={{ height: 42, backgroundColor: c.card, borderWidth: 2, borderColor: isSel ? c.accent : key === today ? c.text : 'transparent', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
                <Txt weight="heavy" style={{ fontSize: 13, color: future ? c.border : c.text }}>{d.getDate()}</Txt>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: future ? 'transparent' : dotColor(s) }} />
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
        {[[c.highlight, t('history.allTaken')], [c.warning, t('history.someMissed')], [MISSED_COLOR, t('history.missed')]].map(([col, label]) => (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: col }} />
            <Txt muted weight="bold" style={{ fontSize: 11 }}>{label}</Txt>
          </View>
        ))}
      </View>

      <Txt weight="heavy" muted style={{ fontSize: 12, letterSpacing: 1, marginTop: 6 }}>{selectedLabel.toUpperCase()} · {t('history.tapToEdit')}</Txt>
      <Card style={{ paddingVertical: 2 }}>
        {doses.length === 0 && prn.length === 0 ? <Txt muted style={{ paddingVertical: 12 }}>{t('history.nothing')}</Txt> : null}
        {doses.map((d) => {
          const st = stateText(d);
          return (
            <Pressable key={d.scheduledFor + d.medication.id} accessibilityRole="button"
              onPress={() => setEditing({ dose: d, status: d.state === 'skipped' ? 'skipped' : d.state === 'missed' ? 'missed' : 'taken', time: d.takenAt ? hhmm(d.takenAt) : d.time })}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, borderBottomWidth: 1, borderBottomColor: c.border }}>
              <Txt weight="heavy">{d.medication.name} <Txt muted style={{ fontSize: 12 }}>{new Date(d.scheduledFor).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Txt></Txt>
              <Txt weight="bold" style={{ fontSize: 13, color: st.color }}>{st.text}</Txt>
            </Pressable>
          );
        })}
        {prn.map((p) => (
          <View key={p.at} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46, borderBottomWidth: 1, borderBottomColor: c.border }}>
            <Txt weight="heavy">{p.name} <Txt muted style={{ fontSize: 12 }}>{t('history.asNeeded')}</Txt></Txt>
            <Txt weight="bold" style={{ fontSize: 13, color: c.highlight }}>{t('history.taken', { time: clock(p.at) })}</Txt>
          </View>
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 46 }}>
          <Txt weight="heavy">{t('history.water')} · {t('history.mood')}</Txt>
          <Txt weight="bold" muted style={{ fontSize: 13 }}>
            {water ? t('history.glasses', { count: glasses }) : t('history.none')} · {mood ? MOOD_FACES[Math.round(mood) - 1] : t('history.none')}
          </Txt>
        </View>
      </Card>

      {editing ? (
        <View style={{ backgroundColor: c.cardAlt, padding: 14, gap: 10, borderTopWidth: 4, borderTopColor: c.accent }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt weight="heavy" style={{ fontSize: 16, flex: 1 }}>{t('history.edit', { name: editing.dose.medication.name, date: selectedLabel })}</Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={t('history.close')} onPress={() => setEditing(null)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Txt weight="heavy" style={{ fontSize: 20 }}>×</Txt>
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['taken', 'skipped', 'missed'] as const).map((s) => (
              <SlantButton key={s} label={t(`history.status${s[0].toUpperCase()}${s.slice(1)}`)} variant={editing.status === s ? 'accent' : 'quiet'}
                onPress={() => setEditing({ ...editing, status: s })} style={{ flex: 1 }} />
            ))}
          </View>
          {editing.status === 'taken' ? (
            <View style={{ gap: 6 }}>
              <Label>{t('history.takenAt')}</Label>
              <TimeField label={t('history.takenAt')} value={editing.time} onChange={(time) => setEditing({ ...editing, time })} />
            </View>
          ) : null}
          <SlantButton label={t('history.save')} onPress={() => void saveEdit()} />
        </View>
      ) : null}
    </Screen>
  );
}
