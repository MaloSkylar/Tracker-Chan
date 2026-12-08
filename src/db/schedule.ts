import type { Medication, ScheduleConfig } from './types';

export interface TodayDose {
  medication: Medication;
  time: string; // HH:MM
  scheduledFor: string; // ISO
  takenAt: string | null;
}

export interface MedWithSchedule { medication: Medication; config: ScheduleConfig }
export interface DoseLogLite { medication_id: string; scheduled_for: string | null; taken_at: string | null }

export function timesForDay(config: ScheduleConfig, day: Date): string[] {
  switch (config.kind) {
    case 'fixed_times':
      return config.times.map((t) => t.time);
    case 'weekdays':
      return config.days.includes(day.getDay()) ? config.times.map((t) => t.time) : [];
    default:
      // Other schedule kinds are expanded by the scheduler module (next milestone).
      return [];
  }
}

export function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Expands schedules into today's doses and marks the ones already taken. */
export function expandToday(meds: MedWithSchedule[], takenLogs: DoseLogLite[]): TodayDose[] {
  const today = new Date();
  const doses: TodayDose[] = [];
  for (const { medication, config } of meds) {
    for (const time of timesForDay(config, today)) {
      const [h, m] = time.split(':').map(Number);
      const at = new Date(today);
      at.setHours(h, m, 0, 0);
      const scheduledFor = at.toISOString();
      const log = takenLogs.find((l) => l.medication_id === medication.id && l.scheduled_for === scheduledFor);
      doses.push({ medication, time, scheduledFor, takenAt: log?.taken_at ?? null });
    }
  }
  return doses.sort((a, b) => a.time.localeCompare(b.time));
}

export const isLate = (scheduledFor: string, at = new Date()) => at.getTime() - new Date(scheduledFor).getTime() > 60 * 60 * 1000;
