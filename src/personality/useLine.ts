import { useMemo } from 'react';

import { useSettings } from '@/state/settings';

import { getBank } from './banks';
import { renderLine } from './engine';
import type { LineContext } from './types';

// Ids of recently shown lines, newest last, so the engine can avoid repeats.
// Kept in memory for now; it moves into storage with the shown_lines table later.
const recent: string[] = [];
const RECENT_MAX = 200;

/** Returns a line for the active personality. Pass a `seed` that changes when a new line is wanted. */
export function useLine(ctx: Omit<LineContext, 'intensity'>, seed: unknown = 0) {
  const { settings } = useSettings();
  const bank = getBank(settings.language, settings.personality);
  const varsKey = JSON.stringify({ name: settings.userName, ...ctx.vars });
  const { event, streak, behavior, bond } = ctx;
  return useMemo(
    () => {
      void seed; // a new seed asks for a fresh line
      const vars = JSON.parse(varsKey) as Record<string, string | number>;
      const line = renderLine(bank, { event, streak, behavior, bond, vars, intensity: settings.intensity }, recent);
      if (!line) return '';
      recent.push(line.id);
      if (recent.length > RECENT_MAX) recent.splice(0, recent.length - RECENT_MAX);
      return line.text;
    },
    [bank, settings.intensity, event, streak, behavior, bond, varsKey, seed],
  );
}
