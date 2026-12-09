import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRepo } from '@/db/repo';
import { UNLOCK } from '@/engine/bond';
import { useEngine } from '@/engine/EngineProvider';
import { getBank } from '@/personality/banks';
import { useSettings } from '@/state/settings';

import { addResponseListener, handleReminderResponse, markHandled, syncReminders, takeLastResponse, type ReminderResponse } from './reminders';

/**
 * Keeps scheduled reminders in step with the data: rebuilds them on launch, when the app
 * comes back to the foreground, and after anything is logged. Also handles Take and Snooze.
 */
export function ReminderSync() {
  const repo = useRepo();
  const engine = useEngine();
  const { settings } = useSettings();
  const { t } = useTranslation();
  const handled = useRef(new Set<string>());

  const petName = engine && engine.level >= UNLOCK.petNames ? engine.state.petName : null;
  const voiceRef = useRef({
    bank: getBank(settings.language, settings.personality),
    intensity: settings.intensity,
    characterName: settings.characterNames[settings.personality],
    userName: settings.userName,
    pet: petName ?? settings.userName,
    privateText: settings.appLock ? t('notifications.private') : null,
  });
  useEffect(() => {
    voiceRef.current = {
      bank: getBank(settings.language, settings.personality),
      intensity: settings.intensity,
      characterName: settings.characterNames[settings.personality],
      userName: settings.userName,
      pet: petName ?? settings.userName,
      privateText: settings.appLock ? t('notifications.private') : null,
    };
    void syncReminders(repo, voiceRef.current);
  }, [repo, settings, petName, t]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Several writes in a row (like seeding) only re-plan once.
    const resync = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void syncReminders(repo, voiceRef.current), 400);
    };
    const unsub = repo.subscribe(resync);
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') resync(); });
    return () => {
      clearTimeout(timer);
      unsub();
      app.remove();
    };
  }, [repo]);

  const dispatch = engine?.dispatch;
  useEffect(() => {
    const onResponse = async (r: ReminderResponse) => {
      const id = `${r.notification.request.identifier}|${r.actionIdentifier}|${r.notification.date}`;
      if (handled.current.has(id)) return;
      handled.current.add(id);
      if (!(await markHandled(id))) return;
      const result = await handleReminderResponse(r, repo);
      if (result?.took) {
        const meds = await repo.listMeds();
        const name = meds.find((m) => m.medication.id === result.took!.medicationId)?.medication.name ?? '';
        const remaining = (await repo.todaysDoses()).filter((d) => d.state === 'due' || d.state === 'upcoming').length;
        dispatch?.({ type: 'dose_taken', med: name, late: result.took.late, remaining });
      }
      if (result?.snoozed) void syncReminders(repo, voiceRef.current);
    };
    const launched = takeLastResponse();
    if (launched) void onResponse(launched);
    const sub = addResponseListener((r) => void onResponse(r));
    return () => sub.remove();
  }, [repo, dispatch]);

  return null;
}
