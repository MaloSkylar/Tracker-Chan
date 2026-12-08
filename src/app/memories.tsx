import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Character } from '@/characters/Character';
import { Screen } from '@/components/Screen';
import { Card, SlantButton, SpeechBubble, Txt } from '@/components/ui';
import { UNLOCK } from '@/engine/bond';
import { useEngine } from '@/engine/EngineProvider';
import { useSettings } from '@/state/settings';

/** Her memory book, plus everything she knows about you (which you can make her forget). */
export default function MemoriesScreen() {
  const { t, i18n } = useTranslation();
  const { settings, theme } = useSettings();
  const c = theme.colors;
  const engine = useEngine();
  const name = settings.characterNames[settings.personality];

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!engine) return <Screen title={t('memories.title')}>{null}</Screen>;
  const locked = engine.level < UNLOCK.memoryBook;
  const memories = [...engine.state.memories].sort((a, b) => b.at.localeCompare(a.at));
  const facts = Object.values(engine.state.facts);
  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <Screen title={t('memories.title')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Character personality={settings.personality} expression="happy" size={110} />
        <View style={{ flex: 1, gap: 6 }}>
          <Txt weight="heavy" style={{ fontSize: 20 }}>{name}</Txt>
          <Txt muted>{t('home.bondLevelName', { level: engine.level, name: engine.levelName })}</Txt>
          <SlantButton label={t('memories.close')} variant="quiet" onPress={close} style={{ alignSelf: 'flex-start' }} />
        </View>
      </View>

      {locked ? (
        <SpeechBubble text={t('memories.locked', { level: UNLOCK.memoryBook })} />
      ) : memories.length === 0 ? (
        <Txt muted>{t('memories.empty')}</Txt>
      ) : (
        memories.map((m) => (
          <Card key={m.id} accentColor={c.accent} style={{ gap: 6 }}>
            <Txt muted weight="bold" style={{ fontSize: 12 }}>{date(m.at).toUpperCase()}</Txt>
            <Txt>{m.text}</Txt>
            <SlantButton label={t('memories.forget')} variant="quiet" onPress={() => engine.forgetMemory(m.id)}
              accessibilityLabel={`${t('memories.forget')}: ${m.text}`} style={{ alignSelf: 'flex-end' }} />
          </Card>
        ))
      )}

      <Txt weight="heavy" style={{ marginTop: 10 }}>{t('memories.knows')}</Txt>
      {facts.length === 0 ? <Txt muted>{t('memories.knowsEmpty')}</Txt> : facts.map((f) => (
        <Card key={f.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Txt muted style={{ fontSize: 12 }}>{t(`memories.facts.${f.key}`, { defaultValue: f.key })}</Txt>
            <Txt weight="heavy">{f.value}</Txt>
          </View>
          <SlantButton label={t('memories.forget')} variant="quiet" onPress={() => engine.forgetFact(f.key)} />
        </Card>
      ))}
      <Txt muted style={{ fontSize: 12, marginTop: 6 }}>{t('memories.privacy')}</Txt>
    </Screen>
  );
}
