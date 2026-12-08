import type { SQLiteDatabase } from 'expo-sqlite';

import { newId, nowIso } from './ids';

export async function addWater(db: SQLiteDatabase, amountMl: number) {
  const now = nowIso();
  await db.runAsync('INSERT INTO water_logs (id, logged_at, amount_ml, updated_at) VALUES (?, ?, ?, ?)', newId(), now, amountMl, now);
}

export async function waterTodayMl(db: SQLiteDatabase): Promise<number> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(amount_ml) AS total FROM water_logs WHERE deleted_at IS NULL AND logged_at >= ?',
    start.toISOString(),
  );
  return row?.total ?? 0;
}
