// Reminders are a phone feature; on web everything here is a no-op so expo-notifications never loads.
import type { Repo } from '@/db/repo';
import type { Bank, Intensity } from '@/personality/types';

export const SNOOZE_MINUTES = 10;

export interface ReminderVoice {
  bank: Bank;
  intensity: Intensity;
  characterName: string;
  userName: string;
  pet: string;
  privateText: string | null;
}

export type ReminderResponse = { notification: { request: { identifier: string } } };

export async function remindersAllowed() {
  return false;
}

export async function syncReminders(_repo: Repo, _voice: ReminderVoice) {}

export async function handleReminderResponse(_response: ReminderResponse, _repo: Repo): Promise<{ took?: { medicationId: string; late: boolean }; snoozed?: boolean } | null> {
  return null;
}

export const addResponseListener = (_fn: (r: ReminderResponse) => void) => ({ remove() {} });
export const takeLastResponse = (): ReminderResponse | null => null;
export const markHandled = async (_id: string): Promise<boolean> => true;
