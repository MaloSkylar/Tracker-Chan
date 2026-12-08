import { createContext, useContext } from 'react';

import type { PlanItem } from '@/data/exercises';

import type { DoseLog, DoseStatus, Medication, ScheduleConfig } from './types';

export type MedInput = Pick<Medication, 'name' | 'dose_amount' | 'dose_unit' | 'form'> &
  Partial<Pick<Medication, 'color' | 'notes' | 'food_rule' | 'count_remaining' | 'refill_threshold' | 'start_date' | 'end_date'>> & {
    critical?: boolean;
    trackCount?: boolean;
  };
/** Kept for older call sites. */
export type NewMedication = MedInput;

export interface ReminderPrefs { escalationMinutes: number; escalationMax: number }

export interface MedWithSchedule {
  medication: Medication;
  config: ScheduleConfig;
  scheduleId: string;
  reminder: ReminderPrefs;
}

/** taken, late, skipped and missed are logged or final; due means its time has passed today; upcoming is later today. */
export type DayDoseState = 'taken' | 'late' | 'skipped' | 'missed' | 'due' | 'upcoming';

export interface TodayDose {
  medication: Medication;
  time: string; // HH:MM
  scheduledFor: string; // ISO
  takenAt: string | null;
  state: DayDoseState;
  amount: number | null; // units per dose (tablets, puffs...), from the schedule
}

export interface DaySummary {
  date: string; // YYYY-MM-DD
  scheduled: number;
  taken: number; // includes late
  skipped: number;
  missed: number;
}

export interface PrnStatus { today: number; lastAt: string | null; nextAllowedAt: string | null; maxPerDay: number | null }

export interface SupplyInfo { remaining: number; perDay: number; daysLeft: number | null; low: boolean }

export interface Routine { id: string; name: string; items: PlanItem[] }

export interface WorkoutSession {
  id: string;
  name: string;
  routineId: string | null;
  startedAt: string;
  endedAt: string | null;
  status: 'active' | 'done' | 'skipped';
  plan: PlanItem[];
}

export interface WorkoutSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  position: number;
  reps: number | null;
  weight: number | null;
  unit: string | null;
  durationS: number | null;
  completedAt: string;
  isPb: boolean;
}

export interface SessionSummary extends WorkoutSession { sets: number; pbs: number }

/** Everything screens need from storage. One implementation (repoImpl.ts) over SQLite or browser storage. */
export interface Repo {
  // Meds
  listMeds(): Promise<MedWithSchedule[]>;
  getMed(id: string): Promise<MedWithSchedule | null>;
  addMedication(med: MedInput, schedule: ScheduleConfig, reminder?: ReminderPrefs): Promise<string>;
  updateMedication(id: string, med: MedInput, schedule: ScheduleConfig, reminder?: ReminderPrefs): Promise<void>;
  deleteMedication(id: string): Promise<void>;
  refill(id: string, addCount: number): Promise<void>;
  supply(med: MedWithSchedule): SupplyInfo | null;

  // Doses
  todaysDoses(): Promise<TodayDose[]>;
  dosesForDay(day: Date): Promise<TodayDose[]>;
  logDoseTaken(medicationId: string, scheduledFor: string, at?: Date): Promise<boolean>; // true if late
  setDoseStatus(medicationId: string, scheduledFor: string, status: DoseStatus | null, takenAt?: string): Promise<void>;
  logPrn(medicationId: string, at?: Date): Promise<void>;
  prnStatus(med: MedWithSchedule): Promise<PrnStatus>;
  prnLogs(from: Date, to: Date): Promise<{ medication_id: string; taken_at: string }[]>;
  history(from: Date, to: Date): Promise<DaySummary[]>;
  doseLogs(from: Date, to: Date): Promise<DoseLog[]>;

  // Water and mood
  addWater(amountMl: number): Promise<void>;
  waterTodayMl(): Promise<number>;
  waterByDay(from: Date, to: Date): Promise<Record<string, number>>;
  logMood(score: number): Promise<void>;
  moodToday(): Promise<number | null>;
  moodByDay(from: Date, to: Date): Promise<Record<string, number>>;

  // Body
  addBodyMetric(metric: string, value: number, unit: string, at?: Date): Promise<void>;
  bodyMetrics(metric: string): Promise<{ value: number; unit: string; measured_at: string }[]>;

  // Workouts
  listRoutines(): Promise<Routine[]>;
  saveRoutine(routine: Omit<Routine, 'id'> & { id?: string }): Promise<string>;
  deleteRoutine(id: string): Promise<void>;
  startSession(name: string, routineId: string | null, plan: PlanItem[]): Promise<string>;
  activeSession(): Promise<WorkoutSession | null>;
  getSession(id: string): Promise<WorkoutSession | null>;
  sessionSets(sessionId: string): Promise<WorkoutSet[]>;
  /** Saves a finished set and says whether it beat every earlier set of that exercise. */
  logSet(set: Omit<WorkoutSet, 'id' | 'completedAt' | 'isPb'>): Promise<WorkoutSet>;
  deleteSet(id: string): Promise<void>;
  finishSession(id: string, discard?: boolean): Promise<void>;
  recentSessions(limit: number): Promise<SessionSummary[]>;
  sessionsBetween(from: Date, to: Date): Promise<SessionSummary[]>;
  lastSets(exerciseId: string, excludeSessionId?: string): Promise<WorkoutSet[]>;
  bestSets(): Promise<Record<string, WorkoutSet>>;

  /** Called after any write, so reminders and screens can refresh. Returns an unsubscribe function. */
  subscribe(fn: () => void): () => void;
}

export const RepoContext = createContext<Repo | null>(null);

export function useRepo(): Repo {
  const repo = useContext(RepoContext);
  if (!repo) throw new Error('useRepo must be used inside DataProvider');
  return repo;
}
