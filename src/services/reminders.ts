import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

import type { Repo } from '@/db/repo';
import { addDays, startOfDay } from '@/db/schedule';
import { fillVars, pickLine } from '@/personality/engine';
import type { Bank, Intensity } from '@/personality/types';

import { ACTION_SNOOZE, ACTION_TAKE, CATEGORY_DOSE, CHANNEL_MEDS, CHANNEL_MEDS_CRITICAL } from './notifications';
import { planReminders } from './reminderPlan';

const SNOOZE_KEY = 'reminders.snoozes.v1';
const RECENT_KEY = 'reminders.recent.v1';
export const SNOOZE_MINUTES = 10;

export interface ReminderVoice {
  bank: Bank;
  intensity: Intensity;
  characterName: string;
  userName: string;
  pet: string;
  /** App lock on: keep med names and her lines off the lock screen. */
  privateText: string | null;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function remindersAllowed(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

let running: Promise<void> = Promise.resolve();

/**
 * Rebuilds every pending reminder from the current meds and logs. Safe to call often:
 * calls run one at a time, so an older plan can never land after a newer one
 * (which would bring back a nudge for a dose that was just taken).
 */
export function syncReminders(repo: Repo, voice: ReminderVoice): Promise<void> {
  running = running.then(() => syncNow(repo, voice)).catch(() => undefined);
  return running;
}

async function syncNow(repo: Repo, voice: ReminderVoice) {
  if (!(await remindersAllowed())) return;
  const now = new Date();
  const [meds, logs, snoozesAll, recent] = await Promise.all([
    repo.listMeds(),
    repo.doseLogs(startOfDay(now), addDays(now, 7)),
    readJson<Record<string, string>>(SNOOZE_KEY, {}),
    readJson<string[]>(RECENT_KEY, []),
  ]);
  // Drop snoozes that have passed.
  const snoozes = Object.fromEntries(Object.entries(snoozesAll).filter(([, until]) => Date.parse(until) > now.getTime()));
  const plan = planReminders(meds, logs, now, { snoozes, supply: (m) => repo.supply(m) });

  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const r of plan) {
    const line = pickLine(voice.bank, { event: r.event, intensity: voice.intensity, now: r.fireAt, vars: r.vars }, recent);
    if (line) recent.push(line.id);
    const body = voice.privateText ?? (line ? fillVars(line.text, { name: voice.userName, pet: voice.pet, ...r.vars }) : r.medName);
    await Notifications.scheduleNotificationAsync({
      identifier: r.key,
      content: {
        title: voice.privateText ? voice.characterName : `${voice.characterName} · ${r.medName}`,
        body,
        categoryIdentifier: r.scheduledFor ? CATEGORY_DOSE : undefined,
        data: { medicationId: r.medicationId, scheduledFor: r.scheduledFor, kind: r.scheduledFor ? 'dose' : 'refill' },
        sound: true,
        interruptionLevel: r.critical ? 'timeSensitive' : 'active',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.fireAt,
        channelId: r.critical ? CHANNEL_MEDS_CRITICAL : CHANNEL_MEDS,
      },
    });
  }
  await AsyncStorage.multiSet([
    [SNOOZE_KEY, JSON.stringify(snoozes)],
    [RECENT_KEY, JSON.stringify(recent.slice(-200))],
  ]);
}

/**
 * Handles Take and Snooze pressed on a reminder. Returns what happened so the app can react.
 * Tapping the reminder itself just opens the app.
 */
export async function handleReminderResponse(
  response: Notifications.NotificationResponse,
  repo: Repo,
): Promise<{ took?: { medicationId: string; late: boolean }; snoozed?: boolean } | null> {
  const data = response.notification.request.content.data as { medicationId?: string; scheduledFor?: string | null };
  if (!data?.medicationId || !data.scheduledFor) return null;
  if (response.actionIdentifier === ACTION_TAKE) {
    const late = await repo.logDoseTaken(data.medicationId, data.scheduledFor);
    return { took: { medicationId: data.medicationId, late } };
  }
  if (response.actionIdentifier === ACTION_SNOOZE) {
    const snoozes = await readJson<Record<string, string>>(SNOOZE_KEY, {});
    snoozes[`dose:${data.medicationId}:${data.scheduledFor}`] = new Date(Date.now() + SNOOZE_MINUTES * 60_000).toISOString();
    await AsyncStorage.setItem(SNOOZE_KEY, JSON.stringify(snoozes));
    return { snoozed: true };
  }
  return null;
}

const HANDLED_KEY = 'reminders.handled.v1';

/** Remembers which reminder presses were already acted on, across launches, so one press never logs twice. */
export async function markHandled(id: string): Promise<boolean> {
  const seen = await readJson<string[]>(HANDLED_KEY, []);
  if (seen.includes(id)) return false;
  await AsyncStorage.setItem(HANDLED_KEY, JSON.stringify([...seen, id].slice(-100)));
  return true;
}

export const addResponseListener = Notifications.addNotificationResponseReceivedListener;
/** The press that launched the app, if any. Cleared once read so it isn't replayed on the next launch. */
export const takeLastResponse = (): Notifications.NotificationResponse | null => {
  const r = Notifications.getLastNotificationResponse();
  if (r) Notifications.clearLastNotificationResponse();
  return r;
};
export type ReminderResponse = Notifications.NotificationResponse;
