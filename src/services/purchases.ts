import { themes, type ThemeId } from '@/theme/themes';

/**
 * Entitlements. Store billing (expo-iap, verified by a Supabase edge function) plugs in here later;
 * until then nothing premium is owned, except in development so every theme can be tried.
 */
export interface Entitlements {
  premium: boolean;
  ownedThemes: ThemeId[];
}

export function currentEntitlements(): Entitlements {
  return { premium: __DEV__, ownedThemes: [] };
}

export function canUseTheme(id: ThemeId, ent: Entitlements = currentEntitlements()) {
  return !themes[id].premium || ent.premium || ent.ownedThemes.includes(id);
}
