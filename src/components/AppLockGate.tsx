import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, View } from 'react-native';

import { Character } from '@/characters/Character';
import { lockKind, unlock, type LockKind } from '@/services/appLock';
import { useSettings } from '@/state/settings';

import { SlantButton, SpeechBubble, Txt } from './ui';

/** How long the app can sit in the background before it asks again. */
const RELOCK_MS = 60_000;

/**
 * Covers the app while it's locked, and hides it in the app switcher whenever the lock is on.
 * Off by default; turned on in Settings › Privacy or during setup.
 */
export function AppLockGate() {
  const { settings, theme } = useSettings();
  const { t } = useTranslation();
  const c = theme.colors;
  const enabled = settings.appLock;
  const [locked, setLocked] = useState(enabled);
  const [covered, setCovered] = useState(false);
  const [kind, setKind] = useState<LockKind>('none');
  const [failed, setFailed] = useState(false);
  const leftAt = useRef<number | null>(null);
  const prompting = useRef(false);
  // Auto-prompt once per lock. The Face ID sheet itself makes the app 'inactive', so without this
  // cancelling it would bring it straight back.
  const autoPrompted = useRef(false);

  useEffect(() => { void lockKind().then(setKind); }, []);

  const tryUnlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      const ok = await unlock(t('lock.prompt'), t('lock.usePasscode'));
      setFailed(!ok);
      if (ok) setLocked(false);
    } finally {
      prompting.current = false;
    }
  }, [t]);

  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setCovered(false);
        const away = leftAt.current == null ? 0 : new Date().getTime() - leftAt.current;
        leftAt.current = null;
        if (away >= RELOCK_MS) {
          autoPrompted.current = false;
          setLocked(true);
        }
      } else {
        // 'inactive' is when iOS takes the app-switcher snapshot, so cover up before it does.
        setCovered(true);
        if (state === 'background' && leftAt.current == null) leftAt.current = new Date().getTime();
      }
    });
    return () => sub.remove();
  }, [enabled]);

  // Ask straight away when the lock screen appears, like other apps do.
  useEffect(() => {
    if (!enabled || !locked || covered || kind === 'none' || autoPrompted.current) return;
    autoPrompted.current = true;
    void tryUnlock();
  }, [enabled, locked, covered, kind, tryUnlock]);

  // A phone with no passcode at all can't be locked; don't trap the person outside their own data.
  if (!enabled || kind === 'none') return null;
  if (!locked && !covered) return null;

  const name = settings.characterNames[settings.personality];
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 }]}>
      {locked ? (
        <>
          <Character personality={settings.personality} expression="neutral" size={240} />
          <Txt weight="heavy" muted style={{ letterSpacing: 3, fontSize: 13 }}>{t('lock.locked')}</Txt>
          <SpeechBubble text={t(`lock.line.${settings.personality}`, { name })} style={{ alignSelf: 'stretch' }} />
          {failed ? <Txt muted style={{ textAlign: 'center' }}>{t('lock.failed')}</Txt> : null}
          <SlantButton style={{ alignSelf: 'stretch' }}
            label={kind === 'face' ? t('lock.faceId') : kind === 'fingerprint' ? t('lock.fingerprint') : t('lock.unlock')}
            onPress={() => void tryUnlock()} />
        </>
      ) : (
        <Txt weight="heavy" style={{ fontSize: 28, color: c.accent }}>Tracker-chan</Txt>
      )}
    </View>
  );
}
