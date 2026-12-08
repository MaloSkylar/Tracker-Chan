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
  | 'streak_milestone' | 'greeting_morning' | 'greeting_afternoon' | 'greeting_evening' | 'greeting_night'
  | 'return_after_gap' | 'tap'
  // Heartbeat engine events
  | 'prn_too_soon' | 'refill_low' | 'refilled'
  | 'level_up' | 'care_checkin' | 'checkin_skip' | 'memory_intro' | 'pet_name_ask' | 'birthday_hers'
  | 'weather_rain' | 'weather_snow' | 'weather_heat' | 'weather_cold' | 'weather_clear';

/** A line can lean toward a mood. The engine favours lines whose tone matches how she feels right now. */
export type Tone = 'warm' | 'cool' | 'sleepy' | 'hyper';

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
  minBond?: number; // relationship level (1..10)
  maxBond?: number;
  needsFact?: string; // only when she knows this about you; use {fact_<key>} in the text
  tone?: Tone;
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
  facts?: string[]; // keys she knows
  tone?: Tone | null;
  vars?: Record<string, string | number>;
}
