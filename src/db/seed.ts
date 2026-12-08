import type { SQLiteDatabase } from 'expo-sqlite';

import { addMedication } from './meds';

/** Development-only sample data so the app doesn't feel empty while testing. */
export async function seedDevData(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM medications');
  if ((row?.n ?? 0) > 0) return;
  await addMedication(db, { name: 'Vitamin D', dose_amount: 1000, dose_unit: 'IU', form: 'pill' }, { kind: 'fixed_times', times: [{ time: '08:00' }] });
  await addMedication(db, { name: 'Sertraline', dose_amount: 50, dose_unit: 'mg', form: 'pill', critical: true }, { kind: 'fixed_times', times: [{ time: '07:30' }] });
  await addMedication(db, { name: 'Magnesium', dose_amount: 200, dose_unit: 'mg', form: 'pill' }, { kind: 'fixed_times', times: [{ time: '21:00' }] });
}
