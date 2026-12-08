import { useMemo } from 'react';

import { useSettings } from '@/state/settings';

import { getBank } from './banks';
import { renderLine } from './engine';
import type { LineContext } from './types';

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
      return renderLine(bank, { event, streak, behavior, bond, vars, intensity: settings.intensity })?.text ?? '';
    },
    [bank, settings.intensity, event, streak, behavior, bond, varsKey, seed],
  );
}
