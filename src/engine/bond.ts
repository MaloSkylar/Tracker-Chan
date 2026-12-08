import type { CharacterState, EngineEvent } from './types';

export const LEVEL_XP = [0, 100, 300, 600, 1000, 1600, 2400, 3400, 4700, 6300];
export const LEVEL_KEYS = ['stranger', 'acquaintance', 'friend', 'goodFriend', 'closeFriend', 'crush', 'dating', 'sweethearts', 'partners', 'soulmates'] as const;
export const DAILY_XP_CAP = 60;

/** Unlock thresholds, by feature. */
export const UNLOCK = { checkins: 2, facts: 3, memoryBook: 4, petNames: 5, romance: 6 } as const;

export function levelFor(xp: number): number {
  let level = 1;
  LEVEL_XP.forEach((need, i) => { if (xp >= need) level = i + 1; });
  return level;
}

export function levelProgress(xp: number) {
  const level = levelFor(xp);
  const floor = LEVEL_XP[level - 1];
  const next = LEVEL_XP.at(level);
  return { level, into: xp - floor, span: next === undefined ? 0 : next - floor, max: next === undefined };
}

const BASE_XP: Partial<Record<EngineEvent['type'], number>> = {
  app_open: 5, tap: 1, dose_taken: 10, water: 3, mood: 8, workout_done: 20, personal_best: 10, streak: 10,
};

/**
 * Bond only goes up. The daily cap uses diminishing returns: each action is worth less
 * as the day's total approaches the cap, so showing up matters more than grinding.
 */
export function grantXp(state: CharacterState, amount: number, today: string): number {
  if (state.xpDay !== today) {
    state.xpDay = today;
    state.xpToday = 0;
  }
  const room = DAILY_XP_CAP - state.xpToday;
  if (room <= 0) return 0;
  const factor = Math.max(0.25, 1 - state.xpToday / DAILY_XP_CAP);
  const gained = Math.min(room, Math.max(1, Math.round(amount * factor)));
  state.xpToday += gained;
  state.xp += gained;
  return gained;
}

export const xpForEvent = (e: EngineEvent) => BASE_XP[e.type] ?? 0;
