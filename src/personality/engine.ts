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
  if (line.minBond !== undefined && (ctx.bond ?? 1) < line.minBond) return false;
  if (line.maxBond !== undefined && (ctx.bond ?? 1) > line.maxBond) return false;
  if (line.needsFact && !ctx.facts?.includes(line.needsFact)) return false;
  return true;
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

  // Prefer situational lines (time, streak, behaviour), but keep generic lines in the mix when that tier is tiny.
  // Intensity, bond and fact filters don't form tiers: those lines mix in with extra weight instead,
  // so a high bond adds romance lines without drowning out everything else.
  const spec = (l: BankLine) => [l.time, l.minStreak, l.maxStreak, l.behavior].filter((v) => v !== undefined).length;
  const best = Math.max(...pool.map(spec));
  const tier = pool.filter((l) => spec(l) === best);
  const candidates = tier.length >= 3 ? tier : pool;

  const ids = new Set(candidates.map((l) => l.id));
  const keep = Math.max(1, Math.floor(candidates.length * 0.75));
  const recentSet = new Set(recent.filter((id) => ids.has(id)).slice(-keep));
  const fresh = candidates.filter((l) => !recentSet.has(l.id));
  const from = fresh.length > 0 ? fresh : candidates;
  // Tone weighting: lines that match her current mood are three times as likely.
  const weight = (l: BankLine) =>
    (!l.tone ? 1 : l.tone === ctx.tone ? 3 : 0.35) * (l.minBond !== undefined || l.needsFact ? 2 : 1);
  const total = from.reduce((s, l) => s + weight(l), 0);
  let r = random() * total;
  for (const l of from) {
    r -= weight(l);
    if (r <= 0) return l;
  }
  return from.at(-1);
}

export function renderLine(bank: Bank, ctx: LineContext, recent: string[] = []) {
  const line = pickLine(bank, ctx, recent);
  return line ? { id: line.id, text: fillVars(line.text, ctx.vars) } : undefined;
}
