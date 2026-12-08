import { newId, nowIso } from './ids';
import type { DaySummary, MedInput, MedWithSchedule, PrnStatus, ReminderPrefs, Repo, SupplyInfo } from './repo';
import { addDays, dayKey, dosesOn, isLate, startOfDay, unitsPerDay } from './schedule';
import type { Store } from './store';
import type { DoseLog, DoseStatus, Medication, MedScheduleRow, ScheduleConfig } from './types';

const DEFAULT_REMINDER: ReminderPrefs = { escalationMinutes: 15, escalationMax: 3 };
const DEFAULT_REFILL_DAYS = 7;

function medRow(med: MedInput) {
  return {
    name: med.name.trim(),
    dose_amount: med.dose_amount ?? null,
    dose_unit: med.dose_unit ?? null,
    form: med.form || 'pill',
    color: med.color ?? null,
    notes: med.notes ?? null,
    food_rule: med.food_rule ?? null,
    critical: med.critical ? 1 : 0,
    track_count: med.trackCount ? 1 : 0,
    count_remaining: med.trackCount ? med.count_remaining ?? null : null,
    refill_threshold: med.refill_threshold ?? DEFAULT_REFILL_DAYS,
    start_date: med.start_date ?? null,
    end_date: med.end_date ?? null,
  };
}

/** Units one log uses up: the logged amount, else one. */
const unitsOf = (log: Pick<DoseLog, 'amount'>) => log.amount ?? 1;
const counts = (s: DoseStatus | null | undefined) => s === 'taken' || s === 'taken_late';

export function createRepo(store: Store): Repo {
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());
  async function listMeds(): Promise<MedWithSchedule[]> {
    const [meds, schedules] = await Promise.all([
      store.all<Medication>('medications'),
      store.all<MedScheduleRow>('med_schedules'),
    ]);
    return meds
      .map((medication) => {
        const s = schedules.find((x) => x.medication_id === medication.id);
        if (!s) return null;
        return {
          medication,
          config: JSON.parse(s.config) as ScheduleConfig,
          scheduleId: s.id,
          reminder: { escalationMinutes: s.escalation_minutes, escalationMax: s.escalation_max },
        };
      })
      .filter((m): m is MedWithSchedule => m !== null)
      .sort((a, b) => a.medication.name.localeCompare(b.medication.name));
  }

  const logsBetween = (from: Date, to: Date) =>
    store.all<DoseLog>('dose_logs', { range: { column: 'scheduled_for', from: from.toISOString(), to: to.toISOString() } });

  async function adjustCount(medicationId: string, delta: number) {
    const [med] = await store.all<Medication>('medications', { eq: { id: medicationId } });
    if (!med?.track_count || med.count_remaining === null) return;
    await store.update('medications', medicationId, { count_remaining: Math.max(0, med.count_remaining + delta), updated_at: nowIso() });
  }

  async function dosesForDay(day: Date) {
    const start = startOfDay(day);
    const [meds, logs] = await Promise.all([listMeds(), logsBetween(start, addDays(start, 1))]);
    return dosesOn(meds, logs, start);
  }

  async function sumByDay(table: string, column: string, value: (r: Record<string, unknown>) => number, from: Date, to: Date, avg = false) {
    const rows = await store.all(table, { range: { column, from: startOfDay(from).toISOString(), to: startOfDay(addDays(to, 1)).toISOString() } });
    const sums: Record<string, number> = {};
    const n: Record<string, number> = {};
    for (const r of rows) {
      const k = dayKey(new Date(r[column] as string));
      sums[k] = (sums[k] ?? 0) + value(r);
      n[k] = (n[k] ?? 0) + 1;
    }
    if (avg) for (const k of Object.keys(sums)) sums[k] = Math.round((sums[k] / n[k]) * 10) / 10;
    return sums;
  }

  const repo: Repo = {
    listMeds,
    async getMed(id) {
      return (await listMeds()).find((m) => m.medication.id === id) ?? null;
    },

    async addMedication(med, schedule, reminder = DEFAULT_REMINDER) {
      const id = newId();
      const now = nowIso();
      await store.insert('medications', { id, ...medRow(med), created_at: now, updated_at: now });
      await store.insert('med_schedules', {
        id: newId(), medication_id: id, kind: schedule.kind, config: JSON.stringify(schedule),
        escalation_minutes: reminder.escalationMinutes, escalation_max: reminder.escalationMax, updated_at: now,
      });
      return id;
    },

    async updateMedication(id, med, schedule, reminder = DEFAULT_REMINDER) {
      const now = nowIso();
      await store.update('medications', id, { ...medRow(med), updated_at: now });
      const [s] = await store.all<MedScheduleRow>('med_schedules', { eq: { medication_id: id } });
      const row = {
        kind: schedule.kind, config: JSON.stringify(schedule),
        escalation_minutes: reminder.escalationMinutes, escalation_max: reminder.escalationMax, updated_at: now,
      };
      if (s) await store.update('med_schedules', s.id, row);
      else await store.insert('med_schedules', { id: newId(), medication_id: id, ...row });
    },

    async deleteMedication(id) {
      const now = nowIso();
      await store.update('medications', id, { deleted_at: now, updated_at: now });
      for (const s of await store.all<MedScheduleRow>('med_schedules', { eq: { medication_id: id } })) {
        await store.update('med_schedules', s.id, { deleted_at: now, updated_at: now });
      }
    },

    async refill(id, addCount) {
      const [med] = await store.all<Medication>('medications', { eq: { id } });
      if (!med) return;
      await store.update('medications', id, { track_count: 1, count_remaining: (med.count_remaining ?? 0) + addCount, updated_at: nowIso() });
    },

    supply(med): SupplyInfo | null {
      const { track_count, count_remaining, refill_threshold } = med.medication;
      if (!track_count || count_remaining === null) return null;
      const perDay = med.config.kind === 'prn' ? 0 : unitsPerDay(med.config);
      const daysLeft = perDay > 0 ? Math.floor(count_remaining / perDay) : null;
      const threshold = refill_threshold ?? DEFAULT_REFILL_DAYS;
      return { remaining: count_remaining, perDay, daysLeft, low: daysLeft !== null ? daysLeft <= threshold : count_remaining <= 3 };
    },

    todaysDoses: () => dosesForDay(new Date()),
    dosesForDay,

    async logDoseTaken(medicationId, scheduledFor, at = new Date()) {
      const late = isLate(scheduledFor, at);
      await repo.setDoseStatus(medicationId, scheduledFor, late ? 'taken_late' : 'taken', at.toISOString());
      return late;
    },

    async setDoseStatus(medicationId, scheduledFor, status, takenAt) {
      const now = nowIso();
      const existing = (await store.all<DoseLog>('dose_logs', { eq: { medication_id: medicationId, scheduled_for: scheduledFor } }))[0];
      const med = (await listMeds()).find((m) => m.medication.id === medicationId);
      const day = new Date(scheduledFor);
      const time = `${String(day.getHours()).padStart(2, '0')}:${String(day.getMinutes()).padStart(2, '0')}`;
      const amount = med ? dosesOn([med], [], startOfDay(day)).find((d) => d.time === time)?.amount ?? null : null;

      // Keep the pill count right when a dose flips between taken and not taken.
      const before = counts(existing?.status);
      const after = counts(status);
      if (before && !after) await adjustCount(medicationId, unitsOf(existing!));
      if (!before && after) await adjustCount(medicationId, -(amount ?? 1));

      if (!status) {
        if (existing) await store.update('dose_logs', existing.id, { deleted_at: now, updated_at: now });
        return;
      }
      const row = { status, taken_at: after ? takenAt ?? existing?.taken_at ?? now : null, amount, updated_at: now };
      if (existing) await store.update('dose_logs', existing.id, row);
      else await store.insert('dose_logs', { id: newId(), medication_id: medicationId, scheduled_for: scheduledFor, skip_reason: null, ...row });
    },

    async logPrn(medicationId, at = new Date()) {
      const iso = at.toISOString();
      await store.insert('dose_logs', {
        id: newId(), medication_id: medicationId, scheduled_for: null, status: 'taken',
        taken_at: iso, amount: null, skip_reason: null, updated_at: iso,
      });
      await adjustCount(medicationId, -1);
    },

    async prnStatus(med): Promise<PrnStatus> {
      const logs = await store.all<DoseLog>('dose_logs', { eq: { medication_id: med.medication.id, scheduled_for: null } });
      const taken = logs.filter((l) => l.taken_at).map((l) => l.taken_at!).sort();
      const lastAt = taken.at(-1) ?? null;
      const start = startOfDay(new Date()).toISOString();
      const cfg = med.config.kind === 'prn' ? med.config : null;
      const gap = cfg?.minGapHours ?? 0;
      return {
        today: taken.filter((t) => t >= start).length,
        lastAt,
        nextAllowedAt: lastAt && gap > 0 ? new Date(Date.parse(lastAt) + gap * 3_600_000).toISOString() : null,
        maxPerDay: cfg?.maxPerDay ?? null,
      };
    },

    async prnLogs(from, to) {
      const logs = await store.all<DoseLog>('dose_logs', { range: { column: 'taken_at', from: from.toISOString(), to: to.toISOString() } });
      return logs.filter((l) => l.scheduled_for === null && l.taken_at).map((l) => ({ medication_id: l.medication_id, taken_at: l.taken_at! }));
    },

    doseLogs: (from, to) => logsBetween(startOfDay(from), startOfDay(addDays(to, 1))),

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    async history(from, to) {
      const start = startOfDay(from);
      const end = addDays(startOfDay(to), 1);
      const [meds, logs] = await Promise.all([listMeds(), logsBetween(start, end)]);
      const out: DaySummary[] = [];
      for (let d = start; d < end; d = addDays(d, 1)) {
        const doses = dosesOn(meds, logs, d);
        out.push({
          date: dayKey(d),
          scheduled: doses.length,
          taken: doses.filter((x) => x.state === 'taken' || x.state === 'late').length,
          skipped: doses.filter((x) => x.state === 'skipped').length,
          missed: doses.filter((x) => x.state === 'missed').length,
        });
      }
      return out;
    },

    async addWater(amountMl) {
      const now = nowIso();
      await store.insert('water_logs', { id: newId(), logged_at: now, amount_ml: amountMl, updated_at: now });
    },
    async waterTodayMl() {
      const t = new Date();
      return (await repo.waterByDay(t, t))[dayKey(t)] ?? 0;
    },
    waterByDay: (from, to) => sumByDay('water_logs', 'logged_at', (r) => Number(r.amount_ml), from, to),

    async logMood(score) {
      const now = nowIso();
      await store.insert('mood_logs', { id: newId(), logged_at: now, score, tags: null, note: null, updated_at: now });
    },
    async moodToday() {
      const start = startOfDay(new Date()).toISOString();
      const rows = await store.all<{ logged_at: string; score: number }>('mood_logs', { range: { column: 'logged_at', from: start } });
      return rows.sort((a, b) => a.logged_at.localeCompare(b.logged_at)).at(-1)?.score ?? null;
    },
    moodByDay: (from, to) => sumByDay('mood_logs', 'logged_at', (r) => Number(r.score), from, to, true),

    async addBodyMetric(metric, value, unit, at = new Date()) {
      const iso = at.toISOString();
      await store.insert('body_metrics', { id: newId(), metric, value, unit, measured_at: iso, source: 'manual', updated_at: nowIso() });
    },
    async bodyMetrics(metric) {
      const rows = await store.all<{ value: number; unit: string; measured_at: string }>('body_metrics', { eq: { metric } });
      return rows.sort((a, b) => a.measured_at.localeCompare(b.measured_at));
    },
  };
  // Every write notifies listeners (reminders re-plan, screens refresh).
  const writes = ['addMedication', 'updateMedication', 'deleteMedication', 'refill', 'setDoseStatus', 'logPrn', 'addWater', 'logMood', 'addBodyMetric'] as const;
  for (const name of writes) {
    const fn = repo[name] as (...args: unknown[]) => Promise<unknown>;
    (repo as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
      const result = await fn(...args);
      emit();
      return result;
    };
  }
  return repo;
}
