import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { lockKind, unlock, type LockKind } from '@/services/appLock';
import { useSettings } from '@/state/settings';

import { ToggleRow } from './form';
import { Txt } from './ui';

/** Turning the lock on asks for Face ID / passcode first, so nobody locks themselves out by accident. */
export function LockToggle() {
  const { settings, update } = useSettings();
  const { t } = useTranslation();
  const [kind, setKind] = useState<LockKind | null>(null);

  useEffect(() => { void lockKind().then(setKind); }, []);

  if (Platform.OS === 'web') return <Txt muted style={{ fontSize: 13 }}>{t('settings.appLockWeb')}</Txt>;
  if (kind === 'none') return <Txt muted style={{ fontSize: 13 }}>{t('settings.appLockNone')}</Txt>;

  return (
    <ToggleRow title={t('settings.appLock')} subtitle={t('settings.appLockSub')} value={settings.appLock}
      onChange={async (on) => {
        if (on && !(await unlock(t('lock.prompt'), t('lock.usePasscode')))) return;
        update({ appLock: on });
      }} />
  );
}
