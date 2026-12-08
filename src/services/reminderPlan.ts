import type { MedWithSchedule, SupplyInfo } from '@/db/repo';
import { addDays, dosesOn, startOfDay } from '@/db/schedule';
import type { DoseLog } from '@/db/types';
import type { PersonalityEvent } from '@/personality/types';

/**
 * Works out which reminders to schedule. Pure, so it can be tested without a phone.
 * Each dose gets a reminder at its time, then nudges every N minutes until it is logged.
 * Phones cap pending notifications (iOS keeps 64), so the plan fills the soonest ones first
 * and is rebuilt whenever the app opens or anything is logged.
 */
export interface PlannedReminder {
  key: string; // stable id: dose:<med>:<scheduledFor>:<step> or refill:<med>:<day>
  medicationId: string;
  medName: string;
  scheduledFor: string | null;
  fireAt: Date;
  event: PersonalityEvent;
  critical: boolean;
  vars: Record<string, string | number>;
}

export const MAX_PENDING = 60;
const HORIZON_DAYS = 7;
const NUDGE_EVENTS: PersonalityEvent[] = ['dose_due', 'dose_missed_1', 'dose_missed_2', 'dose_missed_3'];

export function planReminders(
  meds: MedWithSchedule[],
  logs: DoseLog[],
  now: Date,
  opts: { snoozes?: Record<string, string>; supply?: (m: MedWithSchedule) => SupplyInfo | null; refillHour?: number } = {},
): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  const snoozes = opts.snoozes ?? {};
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(startOfDay(now), i);
    for (const dose of dosesOn(meds, logs, day, now)) {
      if (dose.state !== 'due' && dose.state !== 'upcoming' && dose.state !== 'missed') continue;
      const med = meds.find((m) => m.medication.id === dose.medication.id)!;
      const base = Date.parse(dose.scheduledFor);
      const doseKey = `dose:${dose.medication.id}:${dose.scheduledFor}`;
      const snoozedUntil = snoozes[doseKey] ? Date.parse(snoozes[doseKey]) : 0;
      const common = {
        medicationId: dose.medication.id, medName: dose.medication.name, scheduledFor: dose.scheduledFor,
        critical: !!dose.medication.critical, vars: { med: dose.medication.name },
      };
      for (let step = 0; step <= med.reminder.escalationMax; step++) {
        const at = base + step * med.reminder.escalationMinutes * 60_000;
        if (at <= now.getTime() || at <= snoozedUntil) continue;
        out.push({ ...common, key: `${doseKey}:${step}`, fireAt: new Date(at), event: NUDGE_EVENTS[Math.min(step, 3)] });
      }
      if (snoozedUntil > now.getTime()) {
        out.push({ ...common, key: `${doseKey}:snooze`, fireAt: new Date(snoozedUntil), event: 'dose_due' });
      }
    }
  }

  // One refill reminder per low med, at the next refill hour.
  const hour = opts.refillHour ?? 10;
  for (const med of meds) {
    const s = opts.supply?.(med);
    if (!s?.low) continue;
    let at = new Date(now);
    at.setHours(hour, 0, 0, 0);
    if (at <= now) at = addDays(at, 1);
    out.push({
      key: `refill:${med.medication.id}:${at.toDateString()}`, medicationId: med.medication.id, medName: med.medication.name,
      scheduledFor: null, fireAt: at, event: 'refill_low', critical: false,
      vars: { med: med.medication.name, count: s.remaining },
    });
  }

  return out.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime()).slice(0, MAX_PENDING);
}
