import type { PersonalityId, Tone } from '@/personality/types';

import type { CharacterState, Mood } from './types';

/** Where each personality's mood settles when nothing is happening. */
const BASE: Record<PersonalityId, Mood> = {
  tsundere: { warmth: -0.1, energy: 0.5 },
  kuudere: { warmth: 0, energy: -0.3 },
  deredere: { warmth: 0.7, energy: 0.7 },
};

const MOOD_HALF_LIFE_MIN = 180;
const CONCERN_HALF_LIFE_MIN = 720;

export const clamp = (n: number, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, n));

/** The closer you are, the warmer her resting mood. */
export function baseline(personality: PersonalityId, level: number): Mood {
  const b = BASE[personality];
  return { warmth: clamp(b.warmth + (level - 1) * 0.05), energy: b.energy };
}

/** Moods drift back toward baseline over time; worry fades more slowly. */
export function decay(state: CharacterState, minutes: number, level: number) {
  if (minutes <= 0) return;
  const base = baseline(state.personality, level);
  const k = 0.5 ** (minutes / MOOD_HALF_LIFE_MIN);
  state.mood.warmth = base.warmth + (state.mood.warmth - base.warmth) * k;
  state.mood.energy = base.energy + (state.mood.energy - base.energy) * k;
  state.concern *= 0.5 ** (minutes / CONCERN_HALF_LIFE_MIN);
}

export function nudge(state: CharacterState, warmth = 0, energy = 0, concern = 0) {
  state.mood.warmth = clamp(state.mood.warmth + warmth);
  state.mood.energy = clamp(state.mood.energy + energy);
  state.concern = clamp(state.concern + concern, 0, 1);
}

/** Her tone right now, from her mood and the hour. Lines with a matching tone get picked more often. */
export function toneFor(state: CharacterState, now: Date, asleep: boolean): Tone | null {
  const h = now.getHours();
  const night = asleep || h >= 23 || h < 6 ? 0.5 : 0;
  const energy = state.mood.energy - night;
  if (energy < -0.45) return 'sleepy';
  if (energy > 0.6 && state.mood.warmth > 0.2) return 'hyper';
  if (state.mood.warmth > 0.45) return 'warm';
  if (state.mood.warmth < -0.25) return 'cool';
  return null;
}
