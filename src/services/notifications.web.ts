// Reminders are a phone feature. On web these are no-ops, and expo-notifications is never loaded,
// which keeps its "not supported on web" warnings out of the browser.
export const CHANNEL_MEDS = 'meds';
export const CHANNEL_MEDS_CRITICAL = 'meds_critical';
export const CATEGORY_DOSE = 'dose';
export const ACTION_TAKE = 'take';
export const ACTION_SNOOZE = 'snooze10';

export async function setupNotifications(_labels: { take: string; snooze: string; channel: string; criticalChannel: string }) {}

export async function ensurePermission(): Promise<boolean> {
  return false;
}

export async function scheduleDailyDose(_opts: {
  title: string; body: string; hour: number; minute: number; medicationId: string; critical?: boolean;
}): Promise<string | null> {
  return null;
}
