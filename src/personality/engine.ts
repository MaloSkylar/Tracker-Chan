import type { Bank, BankLine, LineContext, TimeOfDay } from './types';

export function timeOfDay(date: Date): TimeOfDay {
  const h = date.getHours();
  if (h < 7) return h < 4 ? 'late' : 'early';
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 22) return 'evening';
  return 'late';
}

function matches(line: BankLine, ctx: LineContext, tod: TimeOfDay): boolean {
  if (line.event !== ctx.event) return false;
  if (line.intensity && line.intensity !== ctx.intensity) return false;
  if (line.time && !line.time.includes(tod)) return false;
  const streak = ctx.streak ?? 0;
  if (line.minStreak !== undefined && streak < line.minStreak) return false;
  if (line.maxStreak !== undefined && streak > line.maxStreak) return false;
  if (line.behavior && line.behavior !== ctx.behavior) return false;
  if (line.minBond !== undefined && (ctx.bond ?? 0) < line.minBond) return false;
  return true;
}

/** How specific a line is; more specific lines win over generic ones. */
function specificity(line: BankLine): number {
  return [line.intensity, line.time, line.minStreak, line.maxStreak, line.behavior, line.minBond]
    .filter((v) => v !== undefined).length;
}

export function fillVars(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => (key in vars ? String(vars[key]) : `{${key}}`));
}

/**
 * Picks a line for the context. `recent` is the list of recently shown line ids, newest last;
 * lines in it are skipped until most of the pool has been shown.
 */
export function pickLine(
  bank: Bank,
  ctx: LineContext,
  recent: string[] = [],
  random: () => number = Math.random,
): BankLine | undefined {
  const tod = timeOfDay(ctx.now ?? new Date());
  let pool = bank.lines.filter((l) => matches(l, ctx, tod));
  // Nothing fits this time of day: fall back to the event's lines from any time rather than going silent.
  if (pool.length === 0) pool = bank.lines.filter((l) => matches({ ...l, time: undefined }, ctx, tod));
  if (pool.length === 0) return undefined;

  const best = Math.max(...pool.map(specificity));
  // Prefer the most specific tier, but keep generic lines in the mix when the tier is tiny.
  const tier = pool.filter((l) => specificity(l) === best);
  const candidates = tier.length >= 2 ? tier : pool;

  const ids = new Set(candidates.map((l) => l.id));
  const keep = Math.max(1, Math.floor(candidates.length * 0.75));
  const recentSet = new Set(recent.filter((id) => ids.has(id)).slice(-keep));
  const fresh = candidates.filter((l) => !recentSet.has(l.id));
  const from = fresh.length > 0 ? fresh : candidates;
  return from[Math.floor(random() * from.length)];
}

export function renderLine(bank: Bank, ctx: LineContext, recent: string[] = []) {
  const line = pickLine(bank, ctx, recent);
  return line ? { id: line.id, text: fillVars(line.text, ctx.vars) } : undefined;
}
