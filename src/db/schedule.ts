import type { DayDoseState, MedWithSchedule, TodayDose } from './repo';
import type { DoseLog, ScheduleConfig } from './types';

const MS_DAY = 86_400_000;

/** Parses "YYYY-MM-DD" as a local date at midnight. */
export function parseDay(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole days from start to day, by calendar date (safe across DST changes). */
export function daysSince(start: string, day: Date): number {
  const a = parseDay(start);
  const b = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  return Math.round((b.getTime() - a.getTime()) / MS_DAY);
}

const pad = (n: number) => String(n).padStart(2, '0');
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const toHHMM = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

/** Every X hours, anchored to the first dose time; only the doses that fall on this calendar day. */
function intervalTimes(every: number, firstDose: string): string[] {
  const step = Math.round(every * 60);
  if (step <= 0) return [];
  const out: string[] = [];
  for (let m = toMin(firstDose) % step; m < 1440; m += step) out.push(toHHMM(m));
  return out;
}

/** The step of a taper that applies on this day, or null when the taper has finished. */
export function taperStep(config: Extract<ScheduleConfig, { kind: 'taper' }>, day: Date) {
  let n = daysSince(config.startDate, day);
  if (n < 0) return null;
  for (const step of config.steps) {
    if (n < step.days) return step;
    n -= step.days;
  }
  return null;
}

/** Dose times ("HH:MM") for a schedule on a given day. As-needed meds have none. */
export function timesForDay(config: ScheduleConfig, day: Date): string[] {
  const times = 'times' in config ? config.times.map((t) => t.time) : [];
  switch (config.kind) {
    case 'fixed_times':
      return times;
    case 'weekdays':
      return config.days.includes(day.getDay()) ? times : [];
    case 'interval_hours':
      return intervalTimes(config.every, config.firstDose);
    case 'every_n_days': {
      const n = daysSince(config.startDate, day);
      return n >= 0 && n % Math.max(1, config.every) === 0 ? times : [];
    }
    case 'cycle': {
      const n = daysSince(config.startDate, day);
      const len = config.onDays + config.offDays;
      return n >= 0 && len > 0 && n % len < config.onDays ? times : [];
    }
    case 'taper':
      return taperStep(config, day) ? times : [];
    case 'prn':
      return [];
  }
}

/** How much to take at a given time: a taper's current step, a per-time amount, or the med's usual dose. */
export function amountFor(config: ScheduleConfig, time: string, day: Date): number | undefined {
  if (config.kind === 'taper') return taperStep(config, day)?.amount;
  if ('times' in config) return config.times.find((t) => t.time === time)?.amount;
  return undefined;
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export const startOfToday = () => startOfDay(new Date());

export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

const LATE_MS = 60 * 60 * 1000;
/** After this long without a log, a dose today counts as missed rather than due. */
const MISSED_MS = 4 * 60 * 60 * 1000;

export const isLate = (scheduledFor: string, at = new Date()) => at.getTime() - new Date(scheduledFor).getTime() > LATE_MS;

function active(med: MedWithSchedule, day: Date): boolean {
  const key = dayKey(day);
  const { start_date, end_date, created_at } = med.medication;
  if (start_date && key < start_date.slice(0, 10)) return false;
  // Nothing is owed for days before the med was added, so a new med doesn't arrive with a month of "missed".
  if (typeof created_at === 'string' && key < dayKey(new Date(created_at))) return false;
  if (end_date && key > end_date.slice(0, 10)) return false;
  return true;
}

/** Expands schedules into one day's doses and joins each with its log. */
export function dosesOn(meds: MedWithSchedule[], logs: DoseLog[], day: Date, now = new Date()): TodayDose[] {
  const doses: TodayDose[] = [];
  for (const med of meds) {
    if (!active(med, day)) continue;
    for (const time of timesForDay(med.config, day)) {
      const [h, m] = time.split(':').map(Number);
      const at = new Date(day);
      at.setHours(h, m, 0, 0);
      const scheduledFor = at.toISOString();
      const log = logs.find((l) => l.medication_id === med.medication.id && l.scheduled_for === scheduledFor);
      const past = now.getTime() - at.getTime();
      const state: DayDoseState = log
        ? log.status === 'taken' ? 'taken' : log.status === 'taken_late' ? 'late' : log.status === 'skipped' ? 'skipped' : 'missed'
        : startOfDay(day) < startOfDay(now) || past > MISSED_MS ? 'missed'
        : past >= 0 ? 'due' : 'upcoming';
      doses.push({
        medication: med.medication,
        time,
        scheduledFor,
        takenAt: log?.taken_at ?? null,
        state,
        amount: amountFor(med.config, time, day) ?? null,
      });
    }
  }
  return doses.sort((a, b) => a.time.localeCompare(b.time));
}

/** Average units used per day over the next four weeks, for refill estimates. */
export function unitsPerDay(config: ScheduleConfig, from = new Date()): number {
  let total = 0;
  for (let i = 0; i < 28; i++) {
    const day = addDays(from, i);
    for (const t of timesForDay(config, day)) total += amountFor(config, t, day) ?? 1;
  }
  return total / 28;
}
