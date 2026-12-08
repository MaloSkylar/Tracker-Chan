import type { NewMedication } from './repo';
import type { ScheduleConfig } from './types';

/** Development-only sample data so the app doesn't feel empty while testing. */
export const sampleMeds: [NewMedication, ScheduleConfig][] = [
  [{ name: 'Vitamin D', dose_amount: 1000, dose_unit: 'IU', form: 'pill' }, { kind: 'fixed_times', times: [{ time: '08:00' }] }],
  [{ name: 'Sertraline', dose_amount: 50, dose_unit: 'mg', form: 'pill', critical: true }, { kind: 'fixed_times', times: [{ time: '07:30' }] }],
  [{ name: 'Magnesium', dose_amount: 200, dose_unit: 'mg', form: 'pill' }, { kind: 'fixed_times', times: [{ time: '21:00' }] }],
];
