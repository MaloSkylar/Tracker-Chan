import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { Character } from '@/characters/Character';
import { LockToggle } from '@/components/LockToggle';
import { Screen } from '@/components/Screen';
import { Label, Panel, Stepper } from '@/components/form';
import { SlantButton, SpeechBubble, Txt } from '@/components/ui';
import { useRepo } from '@/db/repo';
import type { PersonalityId } from '@/personality/types';
import { ensurePermission } from '@/services/notifications';
import { useSettings } from '@/state/settings';
import { fonts } from '@/theme/fonts';

const TOTAL = 5;
const personalities: PersonalityId[] = ['tsundere', 'kuudere', 'deredere'];

/** First-run setup. Only picking her is required; every other step can be skipped. */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const repo = useRepo();
  const { settings, theme, update } = useSettings();
  const c = theme.colors;
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [medCount, setMedCount] = useState(0);
  const [notif, setNotif] = useState<'unknown' | 'on' | 'off'>('unknown');

  useFocusEffect(useCallback(() => { void repo.listMeds().then((m) => setMedCount(m.length)); }, [repo]));

  const her = settings.characterNames[settings.personality];
  const you = name.trim() || settings.userName;
  const next = () => {
    if (step === 2 && name.trim()) update({ userName: name.trim() });
    setStep((s) => Math.min(TOTAL, s + 1));
  };
  const finish = () => {
    if (name.trim()) update({ userName: name.trim() });
    update({ onboarded: true });
    router.replace('/');
  };

  const header = (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {step > 1 ? <SlantButton label={t('onboarding.back')} variant="quiet" onPress={() => setStep((s) => s - 1)} /> : <View />}
        <Txt weight="heavy" muted style={{ fontSize: 12, letterSpacing: 2 }}>{t('onboarding.step', { n: step, total: TOTAL })}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: TOTAL }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? c.accent : c.border }} />
        ))}
      </View>
    </View>
  );

  return (
    <Screen>
      {header}

      {step === 1 ? (
        <View style={{ gap: 16, alignItems: 'center', paddingTop: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
            {personalities.map((p) => <Character key={p} personality={p} expression="happy" size={150} />)}
          </View>
          <Txt weight="heavy" style={{ fontSize: 24, textAlign: 'center' }}>{t('onboarding.welcomeTitle')}</Txt>
          <Txt muted style={{ textAlign: 'center', fontSize: 15 }}>{t('onboarding.welcomeSub')}</Txt>
          <SlantButton style={{ alignSelf: 'stretch', marginTop: 8 }} label={t('onboarding.start')} onPress={next} />
        </View>
      ) : null}

      {step === 2 ? (
        <View style={{ gap: 12 }}>
          <Txt weight="heavy" style={{ fontSize: 22 }}>{t('onboarding.whoTitle')}</Txt>
          <Txt muted>{t('onboarding.whoSub')}</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {personalities.map((p) => {
              const selected = settings.personality === p;
              return (
                <Pressable key={p} accessibilityRole="radio" accessibilityState={{ selected }}
                  accessibilityLabel={`${settings.characterNames[p]}, ${t(`personalities.${p}`)}`}
                  onPress={() => update({ personality: p })}
                  style={{ flex: 1, backgroundColor: c.card, borderWidth: 3, borderColor: selected ? c.accent : c.border, alignItems: 'center', paddingVertical: 8, gap: 2 }}>
                  <Character personality={p} expression={selected ? 'happy' : 'neutral'} size={120} />
                  <Txt weight="heavy">{settings.characterNames[p]}</Txt>
                  <Txt muted style={{ fontSize: 11 }}>{t(`personalities.${p}`)}</Txt>
                </Pressable>
              );
            })}
          </View>
          {settings.personality === 'tsundere' ? (
            <View style={{ gap: 6 }}>
              <Label>{t('onboarding.intensity')}</Label>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <SlantButton style={{ flex: 1 }} label={t('settings.full')} variant={settings.intensity === 'full' ? 'accent' : 'quiet'} onPress={() => update({ intensity: 'full' })} />
                <SlantButton style={{ flex: 1 }} label={t('settings.mild')} variant={settings.intensity === 'mild' ? 'accent' : 'quiet'} onPress={() => update({ intensity: 'mild' })} />
              </View>
            </View>
          ) : null}
          <SpeechBubble text={t(`onboarding.intro.${settings.personality}`)} />
          <Label>{t('onboarding.namePrompt')}</Label>
          <TextInput value={name} onChangeText={setName} placeholder={t('onboarding.namePlaceholder')} placeholderTextColor={c.muted}
            accessibilityLabel={t('onboarding.namePrompt')} autoComplete="given-name" returnKeyType="next" onSubmitEditing={next}
            style={{ height: 48, borderWidth: 2, borderColor: c.border, backgroundColor: c.card, color: c.text, paddingHorizontal: 12, fontFamily: fonts.bold, fontSize: 16 }} />
          <SlantButton label={t('onboarding.next')} onPress={next} />
        </View>
      ) : null}

      {step === 3 ? (
        <View style={{ gap: 12 }}>
          <View style={{ alignItems: 'center' }}><Character personality={settings.personality} expression="neutral" size={180} /></View>
          <Txt weight="heavy" style={{ fontSize: 22 }}>{t('onboarding.medTitle')}</Txt>
          <Txt muted>{t('onboarding.medSub')}</Txt>
          {medCount > 0 ? <Txt weight="heavy" style={{ color: c.highlight }}>✓ {t('onboarding.medsAdded', { count: medCount })}</Txt> : null}
          <SlantButton label={medCount > 0 ? t('onboarding.addAnother') : t('onboarding.addMed')} variant={medCount > 0 ? 'quiet' : 'accent'}
            onPress={() => router.push('/med/new')} />
          <SlantButton label={medCount > 0 ? t('onboarding.next') : t('onboarding.skip')} variant={medCount > 0 ? 'accent' : 'quiet'} onPress={next} />
        </View>
      ) : null}

      {step === 4 ? (
        <View style={{ gap: 12 }}>
          <Txt weight="heavy" style={{ fontSize: 22 }}>{t('onboarding.dailyTitle')}</Txt>
          <Panel>
            <Stepper label={t('onboarding.waterGoal')} value={Math.round(settings.waterGoalMl / settings.glassMl)} min={1} max={20}
              onChange={(n) => update({ waterGoalMl: n * settings.glassMl })}
              format={(n) => t('onboarding.glasses', { count: n, ml: n * settings.glassMl })} />
          </Panel>
          {Platform.OS !== 'web' ? (
            <Panel>
              <Label>{t('onboarding.remindersTitle')}</Label>
              <Txt muted style={{ fontSize: 13 }}>{t('onboarding.remindersSub')}</Txt>
              {notif === 'on' ? <Txt weight="heavy" style={{ color: c.highlight }}>✓ {t('onboarding.remindersOn')}</Txt>
                : notif === 'off' ? <Txt muted style={{ fontSize: 13 }}>{t('onboarding.remindersOff')}</Txt>
                  : <SlantButton label={t('onboarding.allowReminders')} onPress={() => void ensurePermission().then((ok) => setNotif(ok ? 'on' : 'off'))} />}
            </Panel>
          ) : null}
          <Panel>
            <Label>{t('settings.privacy')}</Label>
            <LockToggle />
          </Panel>
          <SlantButton label={t('onboarding.next')} onPress={next} />
        </View>
      ) : null}

      {step === 5 ? (
        <View style={{ gap: 12 }}>
          <View style={{ alignItems: 'center' }}><Character personality={settings.personality} expression="happy" size={200} /></View>
          <Txt weight="heavy" style={{ fontSize: 22 }}>{t('onboarding.accountTitle')}</Txt>
          <Txt muted>{t('onboarding.accountSub')}</Txt>
          <Txt muted style={{ fontSize: 13 }}>{t('onboarding.accountLater')}</Txt>
          <SpeechBubble text={t(`onboarding.done.${settings.personality}`, { name: you })} />
          <SlantButton label={t('onboarding.start')} onPress={finish} accessibilityLabel={`${t('onboarding.start')}, ${her}`} />
        </View>
      ) : null}
    </Screen>
  );
}
