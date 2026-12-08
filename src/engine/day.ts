import { dayKey, seededRandom, weightedPick } from './rng';
import type { CharacterContent, CharacterState, Happening, RoutineBlock } from './types';

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

function inBlock(block: RoutineBlock, now: Date): boolean {
  const day = now.getDay();
  const min = now.getHours() * 60 + now.getMinutes();
  const start = toMin(block.start);
  const end = toMin(block.end);
  if (start <= end) return (!block.days || block.days.includes(day)) && min >= start && min < end;
  // Crosses midnight: the late part belongs to the day the block started.
  if (min >= start) return !block.days || block.days.includes(day);
  const yesterday = (day + 6) % 7;
  return min < end && (!block.days || block.days.includes(yesterday));
}

/** What she's doing right now, from her weekly routine. The first matching block wins. */
export function activityNow(content: CharacterContent, now: Date): string | null {
  return content.routine.find((b) => inBlock(b, now))?.activity ?? null;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

function eligible(h: Happening, state: CharacterState, now: Date, level: number, today: string) {
  if (h.minLevel && level < h.minLevel) return false;
  if (h.weekdays && !h.weekdays.includes(now.getDay())) return false;
  if (h.months && !h.months.includes(now.getMonth() + 1)) return false;
  const last = state.happeningLastUsed[h.id];
  if (last && daysBetween(last, today) < (h.cooldownDays ?? 10)) return false;
  return true;
}

/**
 * Rolls today's small events in her life. Seeded by user, character and date, so the same day
 * always plays out the same way no matter how often the app opens. Runs once per day.
 */
export function rollDay(state: CharacterState, content: CharacterContent, now: Date, seed: string, level: number) {
  const today = dayKey(now);
  if (state.day.date === today) return;
  const random = seededRandom(`${seed}:${state.personality}:${today}`);
  const roll = random();
  const count = roll < 0.2 ? 0 : roll < 0.75 ? 1 : 2;
  const pool = content.happenings.filter((h) => eligible(h, state, now, level, today));
  const picked: string[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const h = weightedPick(pool, random);
    if (!h) break;
    picked.push(h.id);
    state.happeningLastUsed[h.id] = today;
    pool.splice(pool.indexOf(h), 1);
  }
  state.day = { date: today, happenings: picked, told: [] };
}

export const isBirthday = (content: CharacterContent, now: Date) =>
  content.birthday === `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
