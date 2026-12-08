import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import { router } from 'expo-router';

import { Character } from '@/characters/Character';
import { Chips, Panel, Stepper } from '@/components/form';
import { LockToggle } from '@/components/LockToggle';
import { Screen } from '@/components/Screen';
import { Card, Icon, icons, SlantButton, SpeechBubble, Txt } from '@/components/ui';
import { getContent } from '@/content';
import { UNLOCK } from '@/engine/bond';
import { useEngine } from '@/engine/EngineProvider';
import { useLine } from '@/personality/useLine';
import type { PersonalityId } from '@/personality/types';
import { canUseTheme } from '@/services/purchases';
import { useSettings } from '@/state/settings';
import { fonts } from '@/theme/fonts';
import { themeOrder, themes } from '@/theme/themes';

const personalities: PersonalityId[] = ['tsundere', 'kuudere', 'deredere'];

export default function SettingsScreen() {
  const { t } = useTranslation();
  const { settings, theme, update } = useSettings();
  const c = theme.colors;
  const [n, setN] = useState(0);
  const engine = useEngine();
  const [customPet, setCustomPet] = useState('');
  const petNames = getContent(settings.language, settings.personality).petNames;
  const preview = useLine({ event: 'dose_due', vars: { med: 'Vitamin D' } }, `${settings.personality}-${settings.intensity}-${n}`);

  return (
    <Screen title={t('settings.title')}>
      <Txt weight="heavy">{t('settings.personality')}</Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {personalities.map((p) => {
          const selected = settings.personality === p;
          return (
            <Pressable key={p} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => update({ personality: p })}
              style={{ flex: 1, backgroundColor: c.card, borderWidth: 3, borderColor: selected ? c.accent : c.border, alignItems: 'center', paddingVertical: 8, gap: 4 }}>
              <Character personality={p} expression={selected ? 'happy' : 'neutral'} size={110} />
              <Txt weight="heavy">{settings.characterNames[p]}</Txt>
              <Txt muted style={{ fontSize: 11 }}>{t(`personalities.${p}`)}</Txt>
            </Pressable>
          );
        })}
      </View>

      {settings.personality === 'tsundere' ? (
        <View style={{ gap: 6 }}>
          <Txt weight="heavy">{t('settings.intensity')}</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <SlantButton label={t('settings.full')} variant={settings.intensity === 'full' ? 'accent' : 'quiet'} onPress={() => update({ intensity: 'full' })} style={{ flex: 1 }} />
            <SlantButton label={t('settings.mild')} variant={settings.intensity === 'mild' ? 'accent' : 'quiet'} onPress={() => update({ intensity: 'mild' })} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}

      <Pressable accessibilityRole="button" accessibilityLabel={t('settings.preview')} onPress={() => setN((x) => x + 1)}>
        <SpeechBubble text={preview} style={{ marginVertical: 6 }} />
      </Pressable>

      <Txt weight="heavy">{t('settings.characterName')}</Txt>
      <TextInput
        value={settings.characterNames[settings.personality]}
        onChangeText={(v) => update({ characterNames: { ...settings.characterNames, [settings.personality]: v } })}
        accessibilityLabel={t('settings.characterName')}
        style={{ height: 44, backgroundColor: c.card, color: c.text, paddingHorizontal: 12, fontFamily: fonts.bold, fontSize: 15 }}
      />
      <Txt weight="heavy">{t('settings.yourName')}</Txt>
      <TextInput
        value={settings.userName}
        onChangeText={(v) => update({ userName: v })}
        accessibilityLabel={t('settings.yourName')}
        style={{ height: 44, backgroundColor: c.card, color: c.text, paddingHorizontal: 12, fontFamily: fonts.bold, fontSize: 15 }}
      />

      {engine ? (
        <View style={{ gap: 8, marginTop: 6 }}>
          <Txt weight="heavy">{t('settings.bond')} · {t('home.bondLevelName', { level: engine.level, name: engine.levelName })}</Txt>
          <Txt weight="bold" muted style={{ fontSize: 13 }}>{t('settings.petName')}</Txt>
          {engine.level < UNLOCK.petNames ? (
            <Txt muted style={{ fontSize: 13 }}>{t('settings.petNameLocked', { level: UNLOCK.petNames })}</Txt>
          ) : (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[null, ...petNames].map((p) => (
                  <SlantButton key={p ?? '_none'} label={p ?? t('settings.petNameNone')}
                    variant={engine.state.petName === p ? 'accent' : 'quiet'} onPress={() => engine.setPetName(p)} />
                ))}
              </View>
              <TextInput
                value={customPet}
                onChangeText={setCustomPet}
                onSubmitEditing={() => { if (customPet.trim()) engine.setPetName(customPet); }}
                onBlur={() => { if (customPet.trim()) engine.setPetName(customPet); }}
                placeholder={t('settings.petNameCustom')}
                placeholderTextColor={c.muted}
                accessibilityLabel={t('settings.petNameCustom')}
                style={{ height: 44, backgroundColor: c.card, color: c.text, paddingHorizontal: 12, fontFamily: fonts.bold, fontSize: 15 }}
              />
            </>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <SlantButton label={t('settings.openMemories')} variant="quiet" onPress={() => router.push('/memories')} />
            {__DEV__ ? <SlantButton label={t('settings.devXp')} variant="quiet" onPress={() => engine.devAddXp(300)} /> : null}
          </View>
        </View>
      ) : null}

      <Txt weight="heavy" style={{ marginTop: 6 }}>{t('settings.theme')}</Txt>
      {themeOrder.map((id) => {
        const th = themes[id];
        const usable = canUseTheme(id);
        const selected = settings.themeId === id;
        return (
          <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected, disabled: !usable }} disabled={!usable}
            onPress={() => update({ themeId: id })}>
            <Card accentColor={selected ? c.accent : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {[th.colors.background, th.colors.card, th.colors.accent, th.colors.highlight].map((col) => (
                  <View key={col} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: col, borderWidth: 1, borderColor: c.border }} />
                ))}
              </View>
              <Txt weight="heavy" style={{ flex: 1 }}>{t(`themes.${id}`)}</Txt>
              {th.premium ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  {!usable ? <Icon d={icons.lock} color={c.warning} size={16} /> : null}
                  <Txt weight="bold" style={{ color: c.warning, fontSize: 12 }}>{t('settings.premium')}</Txt>
                </View>
              ) : null}
            </Card>
          </Pressable>
        );
      })}

      <Txt weight="heavy" style={{ marginTop: 6 }}>{t('settings.units')}</Txt>
      <Panel>
        <Chips label={t('settings.weightUnit')} value={settings.weightUnit} onChange={(v) => update({ weightUnit: v })}
          options={[{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }]} />
        <Stepper label={t('settings.restTimer')} value={settings.restSeconds} min={15} max={600} step={15}
          onChange={(v) => update({ restSeconds: v })} format={(v) => t('settings.seconds', { count: v })} />
      </Panel>

      <Txt weight="heavy" style={{ marginTop: 6 }}>{t('settings.privacy')}</Txt>
      <Panel>
        <LockToggle />
      </Panel>
      {__DEV__ ? <SlantButton label={t('settings.rerunSetup')} variant="quiet" onPress={() => update({ onboarded: false })} /> : null}
    </Screen>
  );
}
