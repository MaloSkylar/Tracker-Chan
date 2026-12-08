import * as Sentry from '@sentry/react-native';
import { Platform } from 'react-native';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

// Keys that could carry health data. Anything matching is removed before an event leaves the phone.
const SENSITIVE = /med|dose|mood|weight|water|note|symptom|health/i;

function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SENSITIVE.test(k) ? '[removed]' : scrub(v)]),
    );
  }
  return value;
}

export function initSentry() {
  if (!dsn || Platform.OS === 'web') return; // web gets its own Sentry SDK later if needed
  Sentry.init({
    dsn,
    sendDefaultPii: false,
    beforeBreadcrumb: (crumb) => (crumb.category === 'console' ? null : { ...crumb, data: scrub(crumb.data) as typeof crumb.data }),
    beforeSend: (event) => {
      event.extra = scrub(event.extra) as typeof event.extra;
      event.contexts = scrub(event.contexts) as typeof event.contexts;
      delete event.user;
      return event;
    },
  });
}

export { Sentry };
