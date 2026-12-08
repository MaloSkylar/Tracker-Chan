import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

export const CHANNEL_MEDS = 'meds';
export const CHANNEL_MEDS_CRITICAL = 'meds_critical';
export const CATEGORY_DOSE = 'dose';
export const ACTION_TAKE = 'take';
export const ACTION_SNOOZE = 'snooze10';

if (Platform.OS !== 'web') Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function setupNotifications(labels: { take: string; snooze: string; channel: string; criticalChannel: string }) {
  if (Platform.OS === 'web') return; // reminders are a phone feature
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_MEDS, {
      name: labels.channel,
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 200, 300],
    });
    await Notifications.setNotificationChannelAsync(CHANNEL_MEDS_CRITICAL, {
      name: labels.criticalChannel,
      importance: AndroidImportance.MAX,
      bypassDnd: true,
      vibrationPattern: [0, 500, 200, 500, 200, 500],
    });
  }
  await Notifications.setNotificationCategoryAsync(CATEGORY_DOSE, [
    { identifier: ACTION_TAKE, buttonTitle: labels.take, options: { opensAppToForeground: false } },
    { identifier: ACTION_SNOOZE, buttonTitle: labels.snooze, options: { opensAppToForeground: false } },
  ]);
}

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  return asked.granted;
}

/** Schedules a daily dose reminder whose body is a personality line. Returns the notification id. */
export async function scheduleDailyDose(opts: {
  title: string;
  body: string;
  hour: number;
  minute: number;
  medicationId: string;
  critical?: boolean;
}) {
  return Notifications.scheduleNotificationAsync({
    content: {
      title: opts.title,
      body: opts.body,
      categoryIdentifier: CATEGORY_DOSE,
      data: { medicationId: opts.medicationId },
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: opts.hour,
      minute: opts.minute,
      channelId: opts.critical ? CHANNEL_MEDS_CRITICAL : CHANNEL_MEDS,
    },
  });
}
