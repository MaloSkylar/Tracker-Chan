import { useMemo, type ReactNode } from 'react';

import { newId, nowIso } from './ids';
import { RepoContext, type NewMedication, type Repo } from './repo';
import { sampleMeds } from './sample';
import { expandToday, isLate, startOfToday, type DoseLogLite } from './schedule';
import type { Medication, ScheduleConfig } from './types';

/**
 * Web storage: a small JSON store in localStorage. Same Repo interface as SQLite on phones,
 * so screens don't know the difference. Cloud sync will replace this for signed-in users.
 */
interface Store {
  meds: { medication: Medication; config: ScheduleConfig }[];
  doses: (DoseLogLite & { status: string })[];
  water: { logged_at: string; amount_ml: number }[];
  moods?: { logged_at: string; score: number }[];
}

const KEY = 'trackerchan.store.v1';

function load(): Store {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return JSON.parse(raw) as Store;
  } catch {
    // corrupted or unavailable storage: start fresh
  }
  return { meds: [], doses: [], water: [] };
}

function save(store: Store) {
  globalThis.localStorage?.setItem(KEY, JSON.stringify(store));
}

function makeMed(med: NewMedication): Medication {
  return { id: newId(), name: med.name, dose_amount: med.dose_amount, dose_unit: med.dose_unit, form: med.form, critical: med.critical ? 1 : 0, track_count: 0, count_remaining: null };
}

function createWebRepo(): Repo {
  const store = load();
  if (store.meds.length === 0) {
    // Web has no app-store build, so sample meds show in every build until the user adds their own.
    for (const [med, config] of sampleMeds) store.meds.push({ medication: makeMed(med), config });
    save(store);
  }
  return {
    async todaysDoses() {
      const start = startOfToday().toISOString();
      return expandToday(store.meds, store.doses.filter((d) => (d.scheduled_for ?? '') >= start));
    },
    async logDoseTaken(medicationId, scheduledFor) {
      const late = isLate(scheduledFor);
      store.doses.push({ medication_id: medicationId, scheduled_for: scheduledFor, taken_at: nowIso(), status: late ? 'taken_late' : 'taken' });
      save(store);
      return late;
    },
    async addMedication(med, schedule) {
      const m = makeMed(med);
      store.meds.push({ medication: m, config: schedule });
      save(store);
      return m.id;
    },
    async addWater(amountMl) {
      store.water.push({ logged_at: nowIso(), amount_ml: amountMl });
      save(store);
    },
    async waterTodayMl() {
      const start = startOfToday().toISOString();
      return store.water.filter((w) => w.logged_at >= start).reduce((sum, w) => sum + w.amount_ml, 0);
    },
    async logMood(score) {
      (store.moods ??= []).push({ logged_at: nowIso(), score });
      save(store);
    },
    async moodToday() {
      const start = startOfToday().toISOString();
      return (store.moods ?? []).filter((m) => m.logged_at >= start).at(-1)?.score ?? null;
    },
  };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const repo = useMemo(() => createWebRepo(), []);
  return <RepoContext.Provider value={repo}>{children}</RepoContext.Provider>;
}
