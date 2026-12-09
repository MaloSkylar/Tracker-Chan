import { newId, nowIso } from './ids';
import { exerciseById, type PlanItem } from '@/data/exercises';

import type {
  DaySummary, MedInput, MedWithSchedule, PrnStatus, ReminderPrefs, Repo, Routine, SessionSummary, SupplyInfo, WorkoutSession, WorkoutSet,
} from './repo';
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

type Row = Record<string, string | number | null>;

const toSession = (r: Row): WorkoutSession => ({
  id: r.id as string,
  name: (r.name as string) ?? '',
  routineId: (r.routine_id as string) ?? null,
  startedAt: r.started_at as string,
  endedAt: (r.ended_at as string) ?? null,
  status: r.status as WorkoutSession['status'],
  plan: r.plan ? (JSON.parse(r.plan as string) as PlanItem[]) : [],
});

const toSet = (r: Row): WorkoutSet => ({
  id: r.id as string,
  sessionId: r.session_id as string,
  exerciseId: r.exercise_id as string,
  position: Number(r.position),
  reps: (r.reps as number) ?? null,
  weight: (r.weight as number) ?? null,
  unit: (r.weight_unit as string) ?? null,
  durationS: (r.duration_s as number) ?? null,
  completedAt: r.completed_at as string,
  isPb: !!r.is_pb,
});

/** What "better" means for an exercise: heavier, more reps, or longer. */
export function setScore(set: Pick<WorkoutSet, 'exerciseId' | 'reps' | 'weight' | 'unit' | 'durationS'>): number {
  const kind = exerciseById(set.exerciseId)?.kind ?? 'strength';
  if (kind === 'timed' || kind === 'cardio') return set.durationS ?? 0;
  if (kind === 'strength' && set.weight) return set.unit === 'lb' ? set.weight * 0.45359237 : set.weight;
  return set.reps ?? 0;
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

  /** Built-in exercises get a row the first time they're used (sets reference them). */
  async function ensureExercises(ids: string[]) {
    const have = new Set((await store.all<Row>('exercises')).map((e) => e.id));
    for (const id of new Set(ids)) {
      if (have.has(id)) continue;
      const ex = exerciseById(id);
      await store.insert('exercises', { id, name: id, kind: ex?.kind ?? 'strength', muscle_group: ex?.group ?? null, equipment: null, builtin: ex ? 1 : 0, updated_at: nowIso() });
    }
  }

  async function summarize(rows: Row[]): Promise<SessionSummary[]> {
    const sets = (await store.all<Row>('workout_sets')).map(toSet);
    return rows.map(toSession).map((s) => ({
      ...s,
      sets: sets.filter((x) => x.sessionId === s.id).length,
      pbs: sets.filter((x) => x.sessionId === s.id && x.isPb).length,
    }));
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

    async listRoutines() {
      const [routines, items] = await Promise.all([store.all<Row>('routines'), store.all<Row>('routine_items')]);
      return routines
        .map((r): Routine => ({
          id: r.id as string,
          name: r.name as string,
          items: items.filter((i) => i.routine_id === r.id).sort((a, b) => Number(a.position) - Number(b.position))
            .map((i) => JSON.parse(i.target as string) as PlanItem),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },

    async saveRoutine(routine) {
      const now = nowIso();
      const id = routine.id ?? newId();
      if (routine.id) {
        await store.update('routines', id, { name: routine.name, updated_at: now });
        for (const i of await store.all<Row>('routine_items', { eq: { routine_id: id } })) {
          await store.update('routine_items', i.id as string, { deleted_at: now, updated_at: now });
        }
      } else {
        await store.insert('routines', { id, name: routine.name, starter_key: null, days: null, updated_at: now });
      }
      await ensureExercises(routine.items.map((i) => i.exerciseId));
      for (const [position, item] of routine.items.entries()) {
        await store.insert('routine_items', {
          id: newId(), routine_id: id, exercise_id: item.exerciseId, position, target: JSON.stringify(item), superset_group: null, updated_at: now,
        });
      }
      return id;
    },

    async deleteRoutine(id) {
      const now = nowIso();
      await store.update('routines', id, { deleted_at: now, updated_at: now });
    },

    async startSession(name, routineId, plan) {
      const id = newId();
      const now = nowIso();
      await ensureExercises(plan.map((p) => p.exerciseId));
      await store.insert('workout_sessions', {
        id, routine_id: routineId, started_at: now, ended_at: null, status: 'active', name, plan: JSON.stringify(plan), updated_at: now,
      });
      return id;
    },

    async activeSession() {
      const rows = await store.all<Row>('workout_sessions', { eq: { status: 'active' } });
      const r = rows.sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0];
      return r ? toSession(r) : null;
    },

    async getSession(id) {
      const [r] = await store.all<Row>('workout_sessions', { eq: { id } });
      return r ? toSession(r) : null;
    },

    async sessionSets(sessionId) {
      return (await store.all<Row>('workout_sets', { eq: { session_id: sessionId } })).map(toSet).sort((a, b) => a.position - b.position);
    },

    async logSet(set) {
      const all = (await store.all<Row>('workout_sets', { eq: { exercise_id: set.exerciseId } })).map(toSet);
      const best = Math.max(0, ...all.map(setScore));
      const isPb = all.length > 0 && setScore(set) > best;
      const now = nowIso();
      const row: WorkoutSet = { ...set, id: newId(), completedAt: now, isPb };
      await ensureExercises([set.exerciseId]);
      await store.insert('workout_sets', {
        id: row.id, session_id: set.sessionId, exercise_id: set.exerciseId, position: set.position, reps: set.reps, weight: set.weight,
        weight_unit: set.unit, rpe: null, duration_s: set.durationS, distance: null, distance_unit: null, is_warmup: 0,
        completed_at: now, is_pb: isPb ? 1 : 0, updated_at: now,
      });
      return row;
    },

    async deleteSet(id) {
      const now = nowIso();
      await store.update('workout_sets', id, { deleted_at: now, updated_at: now });
    },

    async finishSession(id, discard = false) {
      const now = nowIso();
      await store.update('workout_sessions', id, discard ? { deleted_at: now, updated_at: now } : { status: 'done', ended_at: now, updated_at: now });
    },

    async recentSessions(limit) {
      const rows = (await store.all<Row>('workout_sessions', { eq: { status: 'done' } }))
        .sort((a, b) => String(b.started_at).localeCompare(String(a.started_at))).slice(0, limit);
      return summarize(rows);
    },

    async sessionsBetween(from, to) {
      const rows = await store.all<Row>('workout_sessions', {
        eq: { status: 'done' }, range: { column: 'started_at', from: startOfDay(from).toISOString(), to: startOfDay(addDays(to, 1)).toISOString() },
      });
      return summarize(rows);
    },

    async lastSets(exerciseId, excludeSessionId) {
      const sets = (await store.all<Row>('workout_sets', { eq: { exercise_id: exerciseId } })).map(toSet)
        .filter((x) => x.sessionId !== excludeSessionId);
      const last = sets.sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];
      return last ? sets.filter((x) => x.sessionId === last.sessionId).sort((a, b) => a.position - b.position) : [];
    },

    async bestSets() {
      const best: Record<string, WorkoutSet> = {};
      for (const set of (await store.all<Row>('workout_sets')).map(toSet)) {
        if (!best[set.exerciseId] || setScore(set) > setScore(best[set.exerciseId])) best[set.exerciseId] = set;
      }
      return best;
    },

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
  // Writes run one at a time, so a double tap (or a reminder's Take racing the Home button)
  // can't log a dose twice or take two pills off the count. Every write then notifies listeners.
  let queue: Promise<unknown> = Promise.resolve();
  const writes = [
    'addMedication', 'updateMedication', 'deleteMedication', 'refill', 'setDoseStatus', 'logPrn', 'addWater', 'logMood', 'addBodyMetric',
    'saveRoutine', 'deleteRoutine', 'startSession', 'logSet', 'deleteSet', 'finishSession',
  ] as const;
  for (const name of writes) {
    const fn = repo[name] as (...args: unknown[]) => Promise<unknown>;
    (repo as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => {
      const run = queue.then(() => fn(...args));
      queue = run.catch(() => undefined);
      return run.then((result) => {
        emit();
        return result;
      });
    };
  }
  return repo;
}
