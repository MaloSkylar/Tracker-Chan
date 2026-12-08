export type ScheduleKind = 'fixed_times' | 'interval_hours' | 'weekdays' | 'every_n_days' | 'cycle' | 'taper' | 'prn';

/** A dose time in 24h "HH:MM", with an optional per-time amount. */
export interface DoseTime { time: string; amount?: number }

export type ScheduleConfig =
  | { kind: 'fixed_times'; times: DoseTime[] }
  | { kind: 'interval_hours'; every: number; firstDose: string }
  | { kind: 'weekdays'; days: number[]; times: DoseTime[] }
  | { kind: 'every_n_days'; every: number; startDate: string; times: DoseTime[] }
  | { kind: 'cycle'; onDays: number; offDays: number; startDate: string; times: DoseTime[] }
  | { kind: 'taper'; steps: { days: number; amount: number }[]; startDate: string; times: DoseTime[] }
  | { kind: 'prn'; maxPerDay?: number; minGapHours?: number };

export interface Medication {
  id: string;
  name: string;
  dose_amount: number | null;
  dose_unit: string | null;
  form: string;
  critical: number;
  track_count: number;
  count_remaining: number | null;
}
