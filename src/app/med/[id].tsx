import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, Pressable, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Chips, DayPicker, Field, Label, Panel, Stepper, TimeField, ToggleRow } from '@/components/form';
import { SlantButton, SpeechBubble, Txt } from '@/components/ui';
import { useRepo, type MedInput, type ReminderPrefs } from '@/db/repo';
import { dayKey } from '@/db/schedule';
import type { DoseTime, ScheduleConfig, ScheduleKind } from '@/db/types';
import { getBank } from '@/personality/banks';
import { pickLine, fillVars } from '@/personality/engine';
import { ensurePermission } from '@/services/notifications';
import { useSettings } from '@/state/settings';

const FORMS = ['pill', 'capsule', 'liquid', 'injection', 'inhaler', 'patch', 'drops', 'cream', 'other'] as const;
const UNITS = ['mg', 'mcg', 'g', 'mL', 'IU', 'units', 'puffs', 'drops', '%'];
const KINDS: ScheduleKind[] = ['fixed_times', 'interval_hours', 'weekdays', 'every_n_days', 'cycle', 'taper', 'prn'];

interface Draft {
  med: MedInput & { name: string; doseText: string; countText: string };
  kind: ScheduleKind;
  times: DoseTime[];
  days: number[];
  everyHours: number;
  firstDose: string;
  everyDays: number;
  startDate: string;
  onDays: number;
  offDays: number;
  steps: { days: number; amount: number }[];
  maxPerDay: number;
  minGapHours: number;
  reminder: ReminderPrefs;
}

const blank = (): Draft => ({
  med: { name: '', doseText: '', dose_amount: null, dose_unit: 'mg', form: 'pill', countText: '', trackCount: false, critical: false, refill_threshold: 7, food_rule: null, notes: null },
  kind: 'fixed_times',
  times: [{ time: '08:00' }],
  days: [1, 2, 3, 4, 5],
  everyHours: 8,
  firstDose: '08:00',
  everyDays: 2,
  startDate: dayKey(new Date()),
  onDays: 21,
  offDays: 7,
  steps: [{ days: 5, amount: 40 }, { days: 5, amount: 20 }, { days: 5, amount: 10 }],
  maxPerDay: 3,
  minGapHours: 6,
  reminder: { escalationMinutes: 15, escalationMax: 3 },
});

function toConfig(d: Draft): ScheduleConfig {
  switch (d.kind) {
    case 'fixed_times': return { kind: 'fixed_times', times: d.times };
    case 'weekdays': return { kind: 'weekdays', days: d.days, times: d.times };
    case 'interval_hours': return { kind: 'interval_hours', every: d.everyHours, firstDose: d.firstDose };
    case 'every_n_days': return { kind: 'every_n_days', every: d.everyDays, startDate: d.startDate, times: d.times };
    case 'cycle': return { kind: 'cycle', onDays: d.onDays, offDays: d.offDays, startDate: d.startDate, times: d.times };
    case 'taper': return { kind: 'taper', steps: d.steps, startDate: d.startDate, times: d.times };
    case 'prn': return { kind: 'prn', maxPerDay: d.maxPerDay || undefined, minGapHours: d.minGapHours || undefined };
  }
}

function fromConfig(d: Draft, c: ScheduleConfig): Draft {
  const next = { ...d, kind: c.kind };
  if ('times' in c) next.times = c.times;
  if ('startDate' in c) next.startDate = c.startDate;
  if (c.kind === 'weekdays') next.days = c.days;
  if (c.kind === 'interval_hours') { next.everyHours = c.every; next.firstDose = c.firstDose; }
  if (c.kind === 'every_n_days') next.everyDays = c.every;
  if (c.kind === 'cycle') { next.onDays = c.onDays; next.offDays = c.offDays; }
  if (c.kind === 'taper') next.steps = c.steps;
  if (c.kind === 'prn') { next.maxPerDay = c.maxPerDay ?? 0; next.minGapHours = c.minGapHours ?? 0; }
  return next;
}

export default function MedEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = !id || id === 'new';
  const repo = useRepo();
  const { t } = useTranslation();
  const { settings, theme } = useSettings();
  const c = theme.colors;
  const [d, setD] = useState<Draft>(blank);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isNew) return;
    void repo.getMed(id).then((m) => {
      if (!m) return;
      const x = m.medication;
      setD((cur) => fromConfig({
        ...cur,
        reminder: m.reminder,
        med: {
          name: x.name, doseText: x.dose_amount != null ? String(x.dose_amount) : '', dose_amount: x.dose_amount, dose_unit: x.dose_unit,
          form: x.form, countText: x.count_remaining != null ? String(x.count_remaining) : '', trackCount: !!x.track_count,
          critical: !!x.critical, refill_threshold: x.refill_threshold ?? 7, food_rule: x.food_rule, notes: x.notes,
          start_date: x.start_date, end_date: x.end_date, color: x.color,
        },
      }, m.config));
    });
  }, [id, isNew, repo]);

  const set = (patch: Partial<Draft>) => setD((cur) => ({ ...cur, ...patch }));
  const setMed = (patch: Partial<Draft['med']>) => setD((cur) => ({ ...cur, med: { ...cur.med, ...patch } }));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/meds'));

  const saving = useRef(false);
  async function save() {
    if (saving.current) return; // a double tap on Save must not add the med twice
    if (!d.med.name.trim()) {
      setError(t('meds.nameRequired'));
      return;
    }
    const dose = parseFloat(d.med.doseText.replace(',', '.'));
    const count = parseFloat(d.med.countText.replace(',', '.'));
    const med: MedInput = {
      ...d.med,
      dose_amount: Number.isFinite(dose) ? dose : null,
      count_remaining: d.med.trackCount && Number.isFinite(count) ? count : null,
    };
    saving.current = true;
    try {
      if (isNew) await repo.addMedication(med, toConfig(d), d.reminder);
      else await repo.updateMedication(id, med, toConfig(d), d.reminder);
    } finally {
      saving.current = false;
    }
    // Adding a med is the natural moment to ask for notification permission.
    if (d.kind !== 'prn') void ensurePermission();
    close();
  }

  function remove() {
    const doIt = async () => { await repo.deleteMedication(id); close(); };
    const msg = t('meds.deleteConfirm', { name: d.med.name });
    if (Platform.OS === 'web') {
      void doIt();
      return;
    }
    Alert.alert(t('meds.delete'), msg, [
      { text: t('meds.cancel'), style: 'cancel' },
      { text: t('meds.delete'), style: 'destructive', onPress: () => void doIt() },
    ]);
  }

  const weekdays = [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(2026, 0, 4 + i).toLocaleDateString(settings.language, { weekday: 'short' }));
  const usesTimes = d.kind !== 'interval_hours' && d.kind !== 'prn';
  const usesStart = d.kind === 'every_n_days' || d.kind === 'cycle' || d.kind === 'taper';
  const startLabel = (iso: string) => (iso === dayKey(new Date()) ? t('meds.today') : new Date(`${iso}T12:00:00`).toLocaleDateString(settings.language, { month: 'short', day: 'numeric' }));
  const shiftStart = (n: number) => {
    const x = new Date(`${d.startDate}T12:00:00`);
    x.setDate(x.getDate() + n);
    set({ startDate: dayKey(x) });
  };

  const bank = getBank(settings.language, settings.personality);
  const line = pickLine(bank, { event: 'dose_due', intensity: settings.intensity, vars: {} }, [], () => 0.3);
  const preview = line ? fillVars(line.text, { name: settings.userName, pet: settings.userName, med: d.med.name || t('meds.namePlaceholder').replace('e.g. ', '') }) : '';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <SlantButton label={t('meds.back')} variant="quiet" onPress={close} />
        <Txt weight="heavy" style={{ fontSize: 20 }}>{isNew ? t('meds.add') : t('meds.edit')}</Txt>
        <SlantButton label={t('meds.save')} onPress={() => void save()} />
      </View>
      {error ? <Txt weight="bold" style={{ color: c.warning }}>{error}</Txt> : null}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Field label={t('meds.name')} value={d.med.name} onChange={(v) => { setMed({ name: v }); setError(''); }} placeholder={t('meds.namePlaceholder')} style={{ flex: 2 }} />
        <Field label={t('meds.dose')} value={d.med.doseText} onChange={(v) => setMed({ doseText: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
      </View>
      <Chips label={t('meds.unit')} value={d.med.dose_unit ?? 'mg'} onChange={(v) => setMed({ dose_unit: v })} options={UNITS.map((u) => ({ value: u, label: u }))} />
      <Chips label={t('meds.form')} value={d.med.form} onChange={(v) => setMed({ form: v })} options={FORMS.map((f) => ({ value: f, label: t(`meds.forms.${f}`) }))} />
      <Chips label={t('meds.schedule')} value={d.kind} onChange={(v) => set({ kind: v })} options={KINDS.map((k) => ({ value: k, label: t(`meds.kinds.${k}`) }))} />

      <Panel>
        {d.kind === 'weekdays' ? <View style={{ paddingVertical: 8 }}><DayPicker days={d.days} onChange={(days) => set({ days })} labels={weekdays} /></View> : null}
        {d.kind === 'interval_hours' ? (
          <>
            <Stepper label={t('meds.everyHours')} value={d.everyHours} min={1} max={24} onChange={(everyHours) => set({ everyHours })} format={(v) => t('meds.hoursValue', { count: v })} />
            <View style={{ gap: 6, paddingBottom: 8 }}><Label>{t('meds.firstDose')}</Label><TimeField label={t('meds.firstDose')} value={d.firstDose} onChange={(firstDose) => set({ firstDose })} /></View>
          </>
        ) : null}
        {d.kind === 'every_n_days' ? (
          <Stepper label={t('meds.everyDays')} value={d.everyDays} min={2} max={90} onChange={(everyDays) => set({ everyDays })} format={(v) => t('meds.daysValue', { count: v })} />
        ) : null}
        {d.kind === 'cycle' ? (
          <>
            <Stepper label={t('meds.onDays')} value={d.onDays} min={1} max={180} onChange={(onDays) => set({ onDays })} />
            <Stepper label={t('meds.offDays')} value={d.offDays} min={1} max={180} onChange={(offDays) => set({ offDays })} />
          </>
        ) : null}
        {d.kind === 'taper' ? (
          <View style={{ gap: 6, paddingVertical: 6 }}>
            <Label>{t('meds.taperSteps')}</Label>
            {d.steps.map((s, i) => (
              <View key={i} style={{ borderBottomWidth: 1, borderBottomColor: c.border }}>
                <Stepper label={`${i + 1}. ${t('meds.stepDays')}`} value={s.days} min={1} max={90}
                  onChange={(days) => set({ steps: d.steps.map((x, j) => (j === i ? { ...x, days } : x)) })} />
                <Stepper label={`${t('meds.stepAmount')} (${d.med.dose_unit ?? ''})`} value={s.amount} min={0} max={10000} step={d.med.dose_unit === 'mg' ? 5 : 1}
                  onChange={(amount) => set({ steps: d.steps.map((x, j) => (j === i ? { ...x, amount } : x)) })} />
                {d.steps.length > 1 ? (
                  <Pressable accessibilityRole="button" onPress={() => set({ steps: d.steps.filter((_, j) => j !== i) })} style={{ minHeight: 36, justifyContent: 'center' }}>
                    <Txt weight="bold" muted>{t('meds.remove')}</Txt>
                  </Pressable>
                ) : null}
              </View>
            ))}
            <Pressable accessibilityRole="button" onPress={() => set({ steps: [...d.steps, { ...d.steps.at(-1)! }] })} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Txt weight="heavy" style={{ color: c.accent }}>{t('meds.addStep')}</Txt>
            </Pressable>
          </View>
        ) : null}
        {usesStart ? (
          <Stepper label={t('meds.startDate')} value={0} min={-365} max={365} onChange={(v) => shiftStart(v)} format={() => startLabel(d.startDate)} />
        ) : null}
        {d.kind === 'prn' ? (
          <>
            <Stepper label={t('meds.maxPerDay')} value={d.maxPerDay} min={0} max={24} onChange={(maxPerDay) => set({ maxPerDay })} format={(v) => (v ? String(v) : t('meds.noLimit'))} />
            <Stepper label={t('meds.minGap')} value={d.minGapHours} min={0} max={48} onChange={(minGapHours) => set({ minGapHours })} format={(v) => (v ? t('meds.hoursValue', { count: v }) : t('meds.noLimit'))} />
          </>
        ) : null}
        {usesTimes ? (
          <View style={{ gap: 8, paddingVertical: 8 }}>
            <Label>{t('meds.times')}</Label>
            {d.times.map((dt, i) => (
              <View key={i} style={{ gap: 4, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: c.border }}>
                <TimeField label={`${t('meds.times')} ${i + 1}`} value={dt.time} onChange={(time) => set({ times: d.times.map((x, j) => (j === i ? { ...x, time } : x)) })} />
                {d.kind !== 'taper' ? (
                  <Stepper label={t('meds.perDose')} value={dt.amount ?? 1} min={0.5} max={20} step={0.5}
                    onChange={(amount) => set({ times: d.times.map((x, j) => (j === i ? { ...x, amount } : x)) })} />
                ) : null}
                {d.times.length > 1 ? (
                  <Pressable accessibilityRole="button" onPress={() => set({ times: d.times.filter((_, j) => j !== i) })} style={{ minHeight: 36, justifyContent: 'center' }}>
                    <Txt weight="bold" muted>{t('meds.remove')}</Txt>
                  </Pressable>
                ) : null}
              </View>
            ))}
            <Pressable accessibilityRole="button" onPress={() => {
              const last = d.times.at(-1)?.time ?? '08:00';
              const h = (Number(last.slice(0, 2)) + 4) % 24;
              set({ times: [...d.times, { time: `${String(h).padStart(2, '0')}:${last.slice(3)}` }] });
            }} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Txt weight="heavy" style={{ color: c.accent }}>{t('meds.addTime')}</Txt>
            </Pressable>
          </View>
        ) : null}
      </Panel>

      <Chips label={t('meds.food')} value={d.med.food_rule ?? 'any'} onChange={(v) => setMed({ food_rule: v === 'any' ? null : v })}
        options={[{ value: 'any', label: t('meds.foodAny') }, { value: 'with_food', label: t('meds.foodWith') }, { value: 'empty_stomach', label: t('meds.foodEmpty') }]} />

      <Panel>
        <ToggleRow title={t('meds.trackCount')} subtitle={t('meds.trackCountSub')} value={!!d.med.trackCount} onChange={(trackCount) => setMed({ trackCount })} />
        {d.med.trackCount ? (
          <>
            <Field label={t('meds.countNow')} value={d.med.countText} onChange={(countText) => setMed({ countText })} keyboardType="number-pad" />
            {d.kind !== 'prn' ? (
              <Stepper label={t('meds.refillAt')} value={d.med.refill_threshold ?? 7} min={1} max={30} onChange={(refill_threshold) => setMed({ refill_threshold })}
                format={(v) => t('meds.refillDays', { count: v })} />
            ) : null}
          </>
        ) : null}
        <ToggleRow title={t('meds.critical')} subtitle={t('meds.criticalSub')} value={!!d.med.critical} onChange={(critical) => setMed({ critical })} />
      </Panel>

      {d.kind !== 'prn' ? (
        <Panel>
          <Txt weight="heavy" style={{ paddingTop: 8 }}>{t('meds.nudges')}</Txt>
          <Stepper label={t('meds.nudgeEvery')} value={d.reminder.escalationMinutes} min={5} max={60} step={5}
            onChange={(escalationMinutes) => set({ reminder: { ...d.reminder, escalationMinutes } })} format={(v) => t('meds.minutesValue', { count: v })} />
          <Stepper label={t('meds.nudgeTimes')} value={d.reminder.escalationMax} min={0} max={5}
            onChange={(escalationMax) => set({ reminder: { ...d.reminder, escalationMax } })} format={(v) => t('meds.timesValue', { count: v })} />
        </Panel>
      ) : null}

      <Field label={t('meds.notes')} value={d.med.notes ?? ''} onChange={(notes) => setMed({ notes: notes || null })} placeholder={t('meds.notesPlaceholder')} multiline />

      {d.kind !== 'prn' && preview ? (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Label>{t('meds.preview', { name: settings.characterNames[settings.personality] })}</Label>
          <SpeechBubble text={preview} />
        </View>
      ) : null}

      {!isNew ? <SlantButton label={t('meds.delete')} variant="quiet" onPress={remove} style={{ alignSelf: 'flex-start', marginTop: 12 }} /> : null}
    </Screen>
  );
}
