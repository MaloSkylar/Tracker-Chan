export interface StarterRoutine {
  key: string;
  level: 'beginner' | 'intermediate' | 'any';
  daysPerWeek: number;
}

// Names and descriptions live in the translation files under starterRoutines.<key>.
export const starterRoutines: StarterRoutine[] = [
  { key: 'fullBody', level: 'beginner', daysPerWeek: 3 },
  { key: 'bodyweight', level: 'beginner', daysPerWeek: 3 },
  { key: 'upperLower', level: 'intermediate', daysPerWeek: 4 },
  { key: 'ppl', level: 'intermediate', daysPerWeek: 6 },
  { key: 'run5k', level: 'beginner', daysPerWeek: 3 },
  { key: 'walkStretch', level: 'any', daysPerWeek: 7 },
];
