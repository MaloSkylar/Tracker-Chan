import type { SQLiteDatabase } from 'expo-sqlite';

import { newId, nowIso } from './ids';
import type { Medication, ScheduleConfig } from './types';

export interface TodayDose {
  medication: Medication;
  time: string; // HH:MM
  scheduledFor: string; // ISO
  takenAt: string | null;
}

export async function listMedications(db: SQLiteDatabase) {
  return db.getAllAsync<Medication>('SELECT * FROM medications WHERE deleted_at IS NULL ORDER BY name');
}

export async function addMedication(
  db: SQLiteDatabase,
  med: Pick<Medication, 'name' | 'dose_amount' | 'dose_unit' | 'form'> & { critical?: boolean },
  schedule: ScheduleConfig,
) {
  const id = newId();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO medications (id, name, dose_amount, dose_unit, form, critical, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      id, med.name, med.dose_amount, med.dose_unit, med.form, med.critical ? 1 : 0, now, now,
    );
    await db.runAsync(
      'INSERT INTO med_schedules (id, medication_id, kind, config, updated_at) VALUES (?, ?, ?, ?, ?)',
      newId(), id, schedule.kind, JSON.stringify(schedule), now,
    );
  });
  return id;
}

function timesForToday(config: ScheduleConfig, today: Date): string[] {
  switch (config.kind) {
    case 'fixed_times':
      return config.times.map((t) => t.time);
    case 'weekdays':
      return config.days.includes(today.getDay()) ? config.times.map((t) => t.time) : [];
    default:
      // Other schedule kinds are expanded by the scheduler module (next milestone).
      return [];
  }
}

export async function todaysDoses(db: SQLiteDatabase): Promise<TodayDose[]> {
  const today = new Date();
  const rows = await db.getAllAsync<Medication & { config: string }>(
    `SELECT m.*, s.config FROM medications m JOIN med_schedules s ON s.medication_id = m.id
     WHERE m.deleted_at IS NULL AND s.deleted_at IS NULL`,
  );
  const start = new Date(today);
  start.setHours(0, 0, 0, 0);
  const logs = await db.getAllAsync<{ medication_id: string; scheduled_for: string; taken_at: string | null }>(
    "SELECT medication_id, scheduled_for, taken_at FROM dose_logs WHERE deleted_at IS NULL AND scheduled_for >= ? AND status IN ('taken','taken_late')",
    start.toISOString(),
  );
  const doses: TodayDose[] = [];
  for (const row of rows) {
    const config = JSON.parse(row.config) as ScheduleConfig;
    for (const time of timesForToday(config, today)) {
      const [h, m] = time.split(':').map(Number);
      const at = new Date(today);
      at.setHours(h, m, 0, 0);
      const scheduledFor = at.toISOString();
      const log = logs.find((l) => l.medication_id === row.id && l.scheduled_for === scheduledFor);
      doses.push({ medication: row, time, scheduledFor, takenAt: log?.taken_at ?? null });
    }
  }
  return doses.sort((a, b) => a.time.localeCompare(b.time));
}

export async function logDoseTaken(db: SQLiteDatabase, medicationId: string, scheduledFor: string) {
  const now = new Date();
  const late = now.getTime() - new Date(scheduledFor).getTime() > 60 * 60 * 1000;
  await db.runAsync(
    'INSERT INTO dose_logs (id, medication_id, scheduled_for, status, taken_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    newId(), medicationId, scheduledFor, late ? 'taken_late' : 'taken', now.toISOString(), now.toISOString(),
  );
  return late;
}
