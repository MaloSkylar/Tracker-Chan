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
  [key: string]: string | number | null;
  id: string;
  name: string;
  dose_amount: number | null;
  dose_unit: string | null;
  form: string;
  color: string | null;
  notes: string | null;
  food_rule: string | null; // with_food | empty_stomach | null
  critical: number;
  track_count: number;
  count_remaining: number | null;
  refill_threshold: number | null; // days of supply left when she reminds you
  start_date: string | null;
  end_date: string | null;
}

export interface MedScheduleRow {
  [key: string]: string | number | null;
  id: string;
  medication_id: string;
  kind: string;
  config: string; // JSON ScheduleConfig
  escalation_minutes: number;
  escalation_max: number;
}

export type DoseStatus = 'taken' | 'taken_late' | 'skipped' | 'missed';

export interface DoseLog {
  [key: string]: string | number | null;
  id: string;
  medication_id: string;
  scheduled_for: string | null; // null for as-needed doses
  status: DoseStatus;
  taken_at: string | null;
  amount: number | null;
  skip_reason: string | null;
}
