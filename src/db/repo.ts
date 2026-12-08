import { createContext, useContext } from 'react';

import type { TodayDose } from './schedule';
import type { Medication, ScheduleConfig } from './types';

export type NewMedication = Pick<Medication, 'name' | 'dose_amount' | 'dose_unit' | 'form'> & { critical?: boolean };

/** Everything screens need from storage. SQLite on phones, browser storage on web. */
export interface Repo {
  todaysDoses(): Promise<TodayDose[]>;
  logDoseTaken(medicationId: string, scheduledFor: string): Promise<boolean>; // returns true if late
  addMedication(med: NewMedication, schedule: ScheduleConfig): Promise<string>;
  addWater(amountMl: number): Promise<void>;
  waterTodayMl(): Promise<number>;
  logMood(score: number): Promise<void>;
  moodToday(): Promise<number | null>;
}

export const RepoContext = createContext<Repo | null>(null);

export function useRepo(): Repo {
  const repo = useContext(RepoContext);
  if (!repo) throw new Error('useRepo must be used inside DataProvider');
  return repo;
}

export type { TodayDose };
