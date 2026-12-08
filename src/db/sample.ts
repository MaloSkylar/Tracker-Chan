import type { MedInput, Repo } from './repo';
import { addDays, dayKey, startOfDay } from './schedule';
import type { Store } from './store';
import type { ScheduleConfig } from './types';

/** Development-only sample data so the app doesn't feel empty while testing. */
export const sampleMeds: [MedInput, ScheduleConfig][] = [
  [{ name: 'Vitamin D', dose_amount: 1000, dose_unit: 'IU', form: 'pill', trackCount: true, count_remaining: 6 }, { kind: 'fixed_times', times: [{ time: '08:00' }] }],
  [{ name: 'Sertraline', dose_amount: 50, dose_unit: 'mg', form: 'pill', critical: true }, { kind: 'fixed_times', times: [{ time: '07:30' }] }],
  [{ name: 'Ibuprofen', dose_amount: 200, dose_unit: 'mg', form: 'pill' }, { kind: 'prn', maxPerDay: 3, minGapHours: 6 }],
  [{ name: 'Magnesium', dose_amount: 200, dose_unit: 'mg', form: 'pill' }, { kind: 'fixed_times', times: [{ time: '21:00' }] }],
];

/**
 * Three weeks of believable past data for web testing, so History, Progress and the doctor report have
 * something to show. Deterministic, so screenshots stay comparable.
 */
export async function seedSampleHistory(repo: Repo, store: Store, days = 21): Promise<void> {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const today = startOfDay(new Date());
  const first = addDays(today, -days);
  const meds = await repo.listMeds();
  for (const m of meds) await store.update('medications', m.medication.id, { created_at: first.toISOString() });
  for (let d = first; d < today; d = addDays(d, 1)) {
    for (const dose of await repo.dosesForDay(d)) {
      const r = rand();
      if (r < 0.8) {
        const at = new Date(new Date(dose.scheduledFor).getTime() + rand() * 50 * 60_000);
        await repo.setDoseStatus(dose.medication.id, dose.scheduledFor, 'taken', at.toISOString());
      } else if (r < 0.88) {
        const at = new Date(new Date(dose.scheduledFor).getTime() + (70 + rand() * 120) * 60_000);
        await repo.setDoseStatus(dose.medication.id, dose.scheduledFor, 'taken_late', at.toISOString());
      } else if (r < 0.93) {
        await repo.setDoseStatus(dose.medication.id, dose.scheduledFor, 'skipped');
      }
      // The rest stay unlogged and count as missed.
    }
    const noon = new Date(d.getTime() + 12 * 3600_000).toISOString();
    await store.insert('mood_logs', { id: `seed-m-${dayKey(d)}`, logged_at: noon, score: 2 + Math.round(rand() * 3), tags: null, note: null, updated_at: noon });
    await store.insert('water_logs', { id: `seed-w-${dayKey(d)}`, logged_at: noon, amount_ml: 1000 + Math.round(rand() * 6) * 250, updated_at: noon });
  }
  // Logging past doses used up pills; put the counts back so the refill demo still starts where it should.
  for (const m of meds) await store.update('medications', m.medication.id, { count_remaining: m.medication.count_remaining });
}
