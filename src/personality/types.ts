export type PersonalityId = 'tsundere' | 'kuudere' | 'deredere';
export type Intensity = 'full' | 'mild';
export type TimeOfDay = 'early' | 'morning' | 'afternoon' | 'evening' | 'late';
export type Behavior = 'on_track' | 'slipping' | 'returning';

export type PersonalityEvent =
  | 'dose_due' | 'dose_taken' | 'dose_taken_late'
  | 'dose_missed_1' | 'dose_missed_2' | 'dose_missed_3'
  | 'all_doses_done' | 'water_logged' | 'water_half' | 'water_almost' | 'water_goal' | 'water_over'
  | 'mood_low' | 'mood_neutral' | 'mood_high'
  | 'workout_start' | 'set_done' | 'personal_best' | 'workout_done' | 'workout_skipped'
  | 'streak_milestone' | 'greeting_morning' | 'greeting_night' | 'return_after_gap' | 'tap';

/** One line in a personality bank. Every field except id, event and text is an optional filter. */
export interface BankLine {
  id: string;
  event: PersonalityEvent;
  text: string;
  intensity?: Intensity; // tsundere only; omitted = any intensity
  time?: TimeOfDay[];
  minStreak?: number;
  maxStreak?: number;
  behavior?: Behavior;
  minBond?: number;
}

export interface Bank {
  personality: PersonalityId;
  version: number;
  lines: BankLine[];
}

export interface LineContext {
  event: PersonalityEvent;
  intensity: Intensity;
  now?: Date;
  streak?: number;
  behavior?: Behavior;
  bond?: number;
  vars?: Record<string, string | number>;
}
