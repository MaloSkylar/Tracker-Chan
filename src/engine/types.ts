import type { Expression } from '@/characters/Character';
import type { PersonalityId } from '@/personality/types';

/** Her emotional state. Both dials run from -1 to 1. */
export interface Mood {
  warmth: number; // cold .. affectionate
  energy: number; // sleepy .. hyper
}

export interface Fact { key: string; value: string; at: string }

export interface Memory {
  id: string;
  kind: string; // first_pr, streak_30, first_full_week, rough_week, checkin, level_up ...
  text: string; // how she describes it in the memory book
  recall: string; // how she brings it up later; may contain {vars}
  at: string;
  salience: number; // 0..1, fades slowly
  lastRecalled?: string;
}

export interface CharacterState {
  version: 1;
  personality: PersonalityId;
  xp: number;
  xpToday: number;
  xpDay: string;
  mood: Mood;
  concern: number; // 0..1
  lastSeen: string | null; // last app open
  lastTick: string;
  facts: Record<string, Fact>;
  memories: Memory[];
  day: { date: string; happenings: string[]; told: string[] };
  happeningLastUsed: Record<string, string>;
  lastCheckinDate: string | null;
  checkinsDone: string[];
  chaptersSeen: string[];
  petName: string | null;
  counters: Record<string, number>; // doses_taken, workouts, water_goals, low_moods ...
  recentBeats: string[]; // line ids, newest last, so she doesn't repeat herself
  levelSeen: number; // highest level she has celebrated
  streak: { days: number; lastDay: string | null };
  sessions: number;
}

/** Things that only last while the app is open. */
export interface Session {
  bigBeats: number;
  taps: number;
  lastTapAt: number;
  toldActivity: string | null;
}

export type EngineEvent =
  | { type: 'app_open' }
  | { type: 'tap' }
  | { type: 'dose_taken'; med: string; late: boolean; remaining: number }
  | { type: 'water'; before: number; after: number; goal: number; glassMl: number }
  | { type: 'mood'; score: 1 | 2 | 3 | 4 | 5 }
  | { type: 'workout_done' }
  | { type: 'personal_best'; weight: number; unit: string }
  | { type: 'streak'; days: number }
  | { type: 'weather'; condition: 'rain' | 'snow' | 'heat' | 'cold' | 'clear' };

export type BeatKind = 'line' | 'level_up' | 'return' | 'care' | 'happening' | 'memory' | 'checkin' | 'reply' | 'activity' | 'weather' | 'streak';

export interface Beat {
  id: string;
  kind: BeatKind;
  text: string;
  expression: Expression;
  checkinId?: string;
  choices?: { id: string; label: string }[];
}

export interface CheckinChoice {
  id: string;
  label: string;
  reply: string;
  effects?: {
    fact?: { key: string; value: string };
    memory?: { kind: string; text: string; recall: string };
    warmth?: number;
    concern?: number;
  };
}

export interface Checkin {
  id: string;
  minLevel: number;
  time?: ('morning' | 'afternoon' | 'evening' | 'late')[];
  needsFact?: string;
  unlessFact?: string;
  prompt: string;
  choices: CheckinChoice[];
}

export interface Happening {
  id: string;
  text: string;
  expression?: Expression;
  weight?: number;
  minLevel?: number;
  weekdays?: number[];
  months?: number[];
  cooldownDays?: number;
}

export interface RoutineBlock { days?: number[]; start: string; end: string; activity: string }

export interface CharacterContent {
  birthday: string; // MM-DD
  routine: RoutineBlock[];
  activities: Record<string, string[]>; // activity -> lines about what she's doing
  happenings: Happening[];
  checkins: Checkin[];
  petNames: string[];
  /** Milestone memories in her voice: text for the memory book, recall for bringing it up later. */
  memories: Record<string, { text: string; recall: string }>;
}
