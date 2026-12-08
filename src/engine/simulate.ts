import type { PersonalityId } from '@/personality/types';

import { grantXp, levelFor, xpForEvent } from './bond';
import { decay, nudge } from './mood';
import { dayKey } from './rng';
import type { CharacterContent, CharacterState, EngineEvent, Memory } from './types';

export const STATE_VERSION = 1 as const;

export function newState(personality: PersonalityId, now: Date): CharacterState {
  const iso = now.toISOString();
  return {
    version: STATE_VERSION,
    personality,
    xp: 0,
    xpToday: 0,
    xpDay: dayKey(now),
    mood: { warmth: 0, energy: 0 },
    concern: 0,
    lastSeen: null,
    lastTick: iso,
    facts: {},
    memories: [],
    day: { date: '', happenings: [], told: [] },
    happeningLastUsed: {},
    lastCheckinDate: null,
    checkinsDone: [],
    chaptersSeen: [],
    petName: null,
    counters: {},
    recentBeats: [],
    levelSeen: 1,
    streak: { days: 0, lastDay: null },
    sessions: 0,
  };
}

/** Fills in fields added after a state was saved, so old saves keep working. */
export function migrateState(raw: Partial<CharacterState>, personality: PersonalityId, now: Date): CharacterState {
  return { ...newState(personality, now), ...raw, personality, version: STATE_VERSION };
}

export interface Outcome {
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
  gapHours: number | null;
  newMemories: Memory[];
  streakMilestone: number | null;
}

const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365];

function remember(state: CharacterState, content: CharacterContent, kind: string, now: Date, salience = 0.8): Memory | null {
  if (state.memories.some((m) => m.kind === kind)) return null;
  const template = content.memories[kind];
  if (!template) return null;
  const memory: Memory = { id: `${kind}:${now.getTime()}`, kind, text: template.text, recall: template.recall, at: now.toISOString(), salience };
  state.memories.push(memory);
  return memory;
}

export function addCustomMemory(state: CharacterState, kind: string, text: string, recall: string, now: Date): Memory {
  const memory: Memory = { id: `${kind}:${now.getTime()}`, kind, text, recall, at: now.toISOString(), salience: 0.7 };
  state.memories.push(memory);
  return memory;
}

/** Catch up on the time that passed: moods drift home, worry fades. */
export function tick(state: CharacterState, now: Date) {
  const minutes = (now.getTime() - Date.parse(state.lastTick)) / 60_000;
  decay(state, minutes, levelFor(state.xp));
  // Memories fade a little each day, so recent ones come up more often.
  const days = minutes / 1440;
  if (days > 0) for (const m of state.memories) m.salience = Math.max(0.15, m.salience * 0.98 ** days);
  state.lastTick = now.toISOString();
}

function bumpStreak(state: CharacterState, now: Date): number | null {
  const today = dayKey(now);
  if (state.streak.lastDay === today) return null;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  state.streak.days = state.streak.lastDay === dayKey(y) ? state.streak.days + 1 : 1;
  state.streak.lastDay = today;
  return STREAK_MILESTONES.includes(state.streak.days) ? state.streak.days : null;
}

const inc = (state: CharacterState, key: string) => (state.counters[key] = (state.counters[key] ?? 0) + 1);

/** Applies an event to her state: bond XP, mood, counters, streak and milestone memories. */
export function applyEvent(state: CharacterState, event: EngineEvent, now: Date, content: CharacterContent): Outcome {
  tick(state, now);
  const levelBefore = levelFor(state.xp);
  const out: Outcome = { xpGained: 0, levelBefore, levelAfter: levelBefore, gapHours: null, newMemories: [], streakMilestone: null };
  const mem = (kind: string, salience?: number) => {
    const m = remember(state, content, kind, now, salience);
    if (m) out.newMemories.push(m);
  };

  switch (event.type) {
    case 'app_open': {
      if (state.lastSeen) {
        out.gapHours = (now.getTime() - Date.parse(state.lastSeen)) / 3_600_000;
        // She missed you: warmer the longer you were gone, up to a point.
        if (out.gapHours > 24) nudge(state, Math.min(0.3, out.gapHours / 240), 0.1);
        if (out.gapHours > 72) mem('comeback', 0.7);
      } else {
        mem('first_meeting', 1);
      }
      state.lastSeen = now.toISOString();
      state.sessions += 1;
      break;
    }
    case 'tap':
      nudge(state, 0.02, 0.03);
      break;
    case 'dose_taken':
      nudge(state, 0.08, 0, -0.15);
      if (inc(state, 'doses') === 1) mem('first_dose');
      if (state.counters.doses === 100) mem('doses_100', 0.9);
      break;
    case 'water':
      nudge(state, 0.02);
      if (event.before < event.goal && event.after >= event.goal && inc(state, 'water_goals') === 1) mem('first_water_goal', 0.6);
      break;
    case 'mood':
      inc(state, 'moods');
      if (event.score <= 2) {
        nudge(state, 0.1, -0.1, 0.35);
        if (inc(state, 'low_moods') === 1) mem('rough_day', 0.9);
      } else if (event.score >= 4) {
        nudge(state, 0.05, 0.1, -0.1);
      }
      break;
    case 'workout_done':
      nudge(state, 0.08, 0.15);
      if (inc(state, 'workouts') === 1) mem('first_workout');
      break;
    case 'personal_best':
      nudge(state, 0.05, 0.2);
      if (inc(state, 'pbs') === 1) mem('first_pb');
      break;
    default:
      break;
  }

  if (event.type !== 'tap' && event.type !== 'app_open' && event.type !== 'weather') {
    out.streakMilestone = bumpStreak(state, now);
    if (out.streakMilestone === 7) mem('streak_7', 0.85);
    if (out.streakMilestone === 30) mem('streak_30', 1);
  }

  out.xpGained = grantXp(state, xpForEvent(event), dayKey(now));
  out.levelAfter = levelFor(state.xp);
  // Compare with the highest level she has celebrated, so no milestone is skipped.
  if (out.levelAfter >= 5 && state.levelSeen < 5) mem('level_5', 0.9);
  if (out.levelAfter >= 7 && state.levelSeen < 7) mem('level_7', 1);
  return out;
}

/** Dev helper: adds XP straight to the bar, skipping the daily cap. */
export function addRawXp(state: CharacterState, amount: number) {
  state.xp += amount;
}
