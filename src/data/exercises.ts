/** Built-in exercise library. Names live in the translation files under exercises.<id>. */
export type ExerciseKind = 'strength' | 'bodyweight' | 'timed' | 'cardio';

export interface Exercise { id: string; kind: ExerciseKind; group: string }

export const EXERCISES: Exercise[] = [
  { id: 'squat', kind: 'strength', group: 'legs' },
  { id: 'deadlift', kind: 'strength', group: 'back' },
  { id: 'romanian_deadlift', kind: 'strength', group: 'legs' },
  { id: 'leg_press', kind: 'strength', group: 'legs' },
  { id: 'leg_curl', kind: 'strength', group: 'legs' },
  { id: 'calf_raise', kind: 'strength', group: 'legs' },
  { id: 'bench_press', kind: 'strength', group: 'chest' },
  { id: 'incline_db_press', kind: 'strength', group: 'chest' },
  { id: 'overhead_press', kind: 'strength', group: 'shoulders' },
  { id: 'lateral_raise', kind: 'strength', group: 'shoulders' },
  { id: 'barbell_row', kind: 'strength', group: 'back' },
  { id: 'lat_pulldown', kind: 'strength', group: 'back' },
  { id: 'cable_row', kind: 'strength', group: 'back' },
  { id: 'bicep_curl', kind: 'strength', group: 'arms' },
  { id: 'tricep_pushdown', kind: 'strength', group: 'arms' },
  { id: 'goblet_squat', kind: 'strength', group: 'legs' },
  { id: 'push_up', kind: 'bodyweight', group: 'chest' },
  { id: 'pull_up', kind: 'bodyweight', group: 'back' },
  { id: 'bodyweight_squat', kind: 'bodyweight', group: 'legs' },
  { id: 'lunge', kind: 'bodyweight', group: 'legs' },
  { id: 'glute_bridge', kind: 'bodyweight', group: 'legs' },
  { id: 'dip', kind: 'bodyweight', group: 'arms' },
  { id: 'crunch', kind: 'bodyweight', group: 'core' },
  { id: 'plank', kind: 'timed', group: 'core' },
  { id: 'stretch', kind: 'timed', group: 'mobility' },
  { id: 'walk', kind: 'cardio', group: 'cardio' },
  { id: 'run', kind: 'cardio', group: 'cardio' },
  { id: 'run_intervals', kind: 'cardio', group: 'cardio' },
  { id: 'cycling', kind: 'cardio', group: 'cardio' },
];

export const exerciseById = (id: string) => EXERCISES.find((e) => e.id === id);

/** One planned exercise in a routine: sets of reps, or a duration in seconds for timed and cardio. */
export interface PlanItem { exerciseId: string; sets: number; reps?: number; durationS?: number; weight?: number }

export interface StarterDay { key: string; items: PlanItem[] }
export interface StarterRoutine { key: string; level: 'beginner' | 'intermediate' | 'any'; daysPerWeek: number; days: StarterDay[] }

const s = (exerciseId: string, sets: number, reps: number): PlanItem => ({ exerciseId, sets, reps });
const t = (exerciseId: string, sets: number, durationS: number): PlanItem => ({ exerciseId, sets, durationS });

// Names and descriptions live in the translation files under starterRoutines.<key> and starterDays.<key>.
export const STARTER_ROUTINES: StarterRoutine[] = [
  { key: 'fullBody', level: 'beginner', daysPerWeek: 3, days: [
    { key: 'fullBody', items: [s('squat', 3, 8), s('bench_press', 3, 8), s('barbell_row', 3, 10), s('overhead_press', 3, 8), t('plank', 3, 30)] },
  ] },
  { key: 'bodyweight', level: 'beginner', daysPerWeek: 3, days: [
    { key: 'bodyweight', items: [s('push_up', 3, 10), s('bodyweight_squat', 3, 15), s('lunge', 3, 10), s('glute_bridge', 3, 12), t('plank', 3, 30)] },
  ] },
  { key: 'upperLower', level: 'intermediate', daysPerWeek: 4, days: [
    { key: 'upper', items: [s('bench_press', 4, 6), s('barbell_row', 4, 8), s('overhead_press', 3, 8), s('lat_pulldown', 3, 10), s('bicep_curl', 3, 12), s('tricep_pushdown', 3, 12)] },
    { key: 'lower', items: [s('squat', 4, 6), s('romanian_deadlift', 3, 8), s('leg_press', 3, 10), s('leg_curl', 3, 12), s('calf_raise', 4, 12)] },
  ] },
  { key: 'ppl', level: 'intermediate', daysPerWeek: 6, days: [
    { key: 'push', items: [s('bench_press', 4, 6), s('overhead_press', 3, 8), s('incline_db_press', 3, 10), s('lateral_raise', 3, 15), s('tricep_pushdown', 3, 12)] },
    { key: 'pull', items: [s('deadlift', 3, 5), s('pull_up', 3, 8), s('cable_row', 3, 10), s('bicep_curl', 3, 12)] },
    { key: 'legs', items: [s('squat', 4, 6), s('romanian_deadlift', 3, 8), s('leg_press', 3, 10), s('leg_curl', 3, 12), s('calf_raise', 4, 12)] },
  ] },
  { key: 'run5k', level: 'beginner', daysPerWeek: 3, days: [
    { key: 'run5k', items: [t('walk', 1, 300), t('run_intervals', 1, 1200), t('walk', 1, 300)] },
  ] },
  { key: 'walkStretch', level: 'any', daysPerWeek: 7, days: [
    { key: 'walkStretch', items: [t('walk', 1, 1200), t('stretch', 1, 600)] },
  ] },
];
