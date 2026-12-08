import type { SQLiteDatabase } from 'expo-sqlite';

import { newId, nowIso } from './ids';
import type { Repo } from './repo';
import { expandToday, isLate, startOfToday } from './schedule';
import type { Medication, ScheduleConfig } from './types';

export function createSqliteRepo(db: SQLiteDatabase): Repo {
  return {
    async todaysDoses() {
      const rows = await db.getAllAsync<Medication & { config: string }>(
        `SELECT m.*, s.config FROM medications m JOIN med_schedules s ON s.medication_id = m.id
         WHERE m.deleted_at IS NULL AND s.deleted_at IS NULL`,
      );
      const logs = await db.getAllAsync<{ medication_id: string; scheduled_for: string; taken_at: string | null }>(
        "SELECT medication_id, scheduled_for, taken_at FROM dose_logs WHERE deleted_at IS NULL AND scheduled_for >= ? AND status IN ('taken','taken_late')",
        startOfToday().toISOString(),
      );
      return expandToday(rows.map((r) => ({ medication: r, config: JSON.parse(r.config) as ScheduleConfig })), logs);
    },
    async logDoseTaken(medicationId, scheduledFor) {
      const now = new Date();
      const late = isLate(scheduledFor, now);
      await db.runAsync(
        'INSERT INTO dose_logs (id, medication_id, scheduled_for, status, taken_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        newId(), medicationId, scheduledFor, late ? 'taken_late' : 'taken', now.toISOString(), now.toISOString(),
      );
      return late;
    },
    async addMedication(med, schedule) {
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
    },
    async addWater(amountMl) {
      const now = nowIso();
      await db.runAsync('INSERT INTO water_logs (id, logged_at, amount_ml, updated_at) VALUES (?, ?, ?, ?)', newId(), now, amountMl, now);
    },
    async waterTodayMl() {
      const row = await db.getFirstAsync<{ total: number | null }>(
        'SELECT SUM(amount_ml) AS total FROM water_logs WHERE deleted_at IS NULL AND logged_at >= ?',
        startOfToday().toISOString(),
      );
      return row?.total ?? 0;
    },
    async logMood(score) {
      const now = nowIso();
      await db.runAsync('INSERT INTO mood_logs (id, logged_at, score, updated_at) VALUES (?, ?, ?, ?)', newId(), now, score, now);
    },
    async moodToday() {
      const row = await db.getFirstAsync<{ score: number }>(
        'SELECT score FROM mood_logs WHERE deleted_at IS NULL AND logged_at >= ? ORDER BY logged_at DESC LIMIT 1',
        startOfToday().toISOString(),
      );
      return row?.score ?? null;
    },
  };
}
