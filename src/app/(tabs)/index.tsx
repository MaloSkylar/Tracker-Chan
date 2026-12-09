import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Character } from '@/characters/Character';
import { Card, Icon, icons, SlantButton, SpeechBubble, Txt } from '@/components/ui';
import { useRepo, type TodayDose } from '@/db/repo';
import { useLayout } from '@/components/useLayout';
import { UNLOCK } from '@/engine/bond';
import { useEngine } from '@/engine/EngineProvider';
import { useSettings } from '@/state/settings';

const MOOD_FACES = ['😣', '🙁', '😐', '🙂', '😄'];

function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function HomeScreen() {
  const repo = useRepo();
  const { t } = useTranslation();
  const { settings, theme } = useSettings();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const { isDesktop } = useLayout();

  const [doses, setDoses] = useState<TodayDose[]>([]);
  const [waterMl, setWaterMl] = useState(0);
  const [mood, setMood] = useState<number | null>(null);
  const [moodOpen, setMoodOpen] = useState(false);
  const engine = useEngine();
  const beat = engine?.beat;

  const refresh = useCallback(async () => {
    setDoses(await repo.todaysDoses());
    setWaterMl(await repo.waterTodayMl());
    setMood(await repo.moodToday());
  }, [repo]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
  // Stay current when something is logged elsewhere, like Take on a reminder while Home is open.
  useEffect(() => repo.subscribe(() => void refresh()), [repo, refresh]);
  const taking = useRef(new Set<string>());

  const streak = engine?.state.streak.days ?? 0;
  const progress = engine?.progress;
  const bondPct = progress ? (progress.max ? 100 : Math.round((progress.into / progress.span) * 100)) : 0;

  const glasses = Math.floor(waterMl / settings.glassMl);
  const goalGlasses = Math.round(settings.waterGoalMl / settings.glassMl);
  const done = doses.filter((d) => d.takenAt).length + (waterMl >= settings.waterGoalMl ? 1 : 0) + (mood ? 1 : 0);
  const total = doses.length + 3; // doses + water + mood + workout
  const name = settings.characterNames[settings.personality];

  async function take(d: TodayDose) {
    // A double tap must not log twice or give her two reactions (and double bond XP).
    const key = `${d.medication.id}|${d.scheduledFor}`;
    if (d.takenAt || taking.current.has(key)) return;
    taking.current.add(key);
    try {
      const late = await repo.logDoseTaken(d.medication.id, d.scheduledFor);
      await refresh();
      const remaining = doses.filter((x) => !x.takenAt && x !== d).length;
      engine?.dispatch({ type: 'dose_taken', med: d.medication.name, late, remaining });
    } finally {
      taking.current.delete(key);
    }
  }

  async function logMood(score: 1 | 2 | 3 | 4 | 5) {
    await repo.logMood(score);
    setMood(score);
    setMoodOpen(false);
    engine?.dispatch({ type: 'mood', score });
  }

  async function drink() {
    await repo.addWater(settings.glassMl);
    const after = waterMl + settings.glassMl;
    setWaterMl(after);
    engine?.dispatch({ type: 'water', before: waterMl, after, goal: settings.waterGoalMl, glassMl: settings.glassMl });
  }

  const top = isDesktop ? 0 : insets.top;
  const heroH = isDesktop ? 640 : 390 + insets.top;
  const charSize = isDesktop ? 440 : 300;
  const nameTop = isDesktop ? 440 : insets.top + 214;

  const hero = (
    <>
      <View style={{ height: heroH }}>
        <View style={[styles.panel, { backgroundColor: c.panel, height: heroH - 60 }]} />
        <View style={[styles.stripe, { backgroundColor: c.accent, top: 40 + top }]} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={name}
          onPress={() => engine?.dispatch({ type: 'tap' })}
          style={{ position: 'absolute', right: 6, top: top + 18 }}>
          <Character personality={settings.personality} expression={beat?.expression ?? 'neutral'} size={charSize} />
        </Pressable>

        <View style={{ position: 'absolute', left: 20, top: top + 16, gap: 8 }}>
          <Txt weight="bold" muted style={{ fontSize: 13, letterSpacing: 1 }}>
            {new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
          </Txt>
          <View style={[styles.chip, { backgroundColor: c.background }]}>
            <Icon d={icons.flame} color={c.warning} size={16} strokeWidth={2.4} />
            <Txt weight="heavy" style={{ color: c.warning }}>{t('home.streak', { count: streak })}</Txt>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.memories')}
            disabled={(engine?.level ?? 1) < UNLOCK.memoryBook}
            onPress={() => router.push('/memories')}
            style={{ marginTop: 4, gap: 3 }}>
            <Txt weight="bold" muted style={{ fontSize: 12 }}>{t('home.bond')}</Txt>
            <View style={{ width: 130, height: 8, backgroundColor: c.background }}>
              <View style={{ width: `${bondPct}%`, height: 8, backgroundColor: c.accent }} />
            </View>
            <Txt weight="bold" muted style={{ fontSize: 12 }}>
              {engine ? t('home.bondLevelName', { level: engine.level, name: engine.levelName }) : ' '}
            </Txt>
            {(engine?.level ?? 1) >= UNLOCK.memoryBook ? (
              <Txt weight="bold" style={{ fontSize: 12, color: c.accent }}>{t('home.memories')} ›</Txt>
            ) : null}
          </Pressable>
        </View>

        <View style={[styles.nameplate, { top: nameTop }]}>
          <Txt weight="heavy" style={{ color: '#12132A', fontSize: 22, letterSpacing: 2 }}>{name.toUpperCase()}</Txt>
        </View>
        <SpeechBubble
          text={beat?.text ?? ''}
          more={engine?.hasMore}
          moreLabel={t('home.tapForMore')}
          onPress={engine?.hasMore ? engine.advance : undefined}
          style={{ position: 'absolute', left: 16, right: 20, bottom: 0 }}
        />
      </View>
      {beat?.choices && !engine?.hasMore ? (
        <View style={styles.choices}>
          {beat.choices.map((ch) => (
            <SlantButton key={ch.id} label={ch.label} variant={ch.id === '_later' ? 'quiet' : 'accent'} onPress={() => engine?.answer(ch.id)} />
          ))}
        </View>
      ) : null}
    </>
  );

  const missions = (
    <>
      <View style={[styles.sectionHead, isDesktop && { paddingHorizontal: 0, paddingTop: 0 }]}>
        <Txt weight="heavy" style={{ fontSize: 20, letterSpacing: 1 }}>{t('home.todaysMissions')}</Txt>
        <Txt weight="bold" muted>{t('home.doneCount', { done, total })}</Txt>
      </View>

      <View style={{ paddingHorizontal: isDesktop ? 0 : 20, gap: 6 }}>
        {doses.map((d) => {
          const taken = !!d.takenAt;
          const title = `${d.medication.name}${d.medication.dose_amount ? `, ${d.medication.dose_amount} ${d.medication.dose_unit ?? ''}` : ''}`;
          return (
            <Card key={`${d.medication.id}-${d.time}`} accentColor={taken ? c.highlight : c.accent} style={styles.row}>
              <Icon d={icons.pill} color={taken ? c.highlight : c.accent} />
              <View style={{ flex: 1 }}>
                <Txt weight="heavy" style={taken ? { color: c.muted, textDecorationLine: 'line-through' } : undefined}>{title}</Txt>
                <Txt muted style={{ fontSize: 12 }}>
                  {taken ? t('home.takenAt', { time: new Date(d.takenAt!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }) : formatTime(d.time)}
                </Txt>
              </View>
              {taken ? <Icon d={icons.check} color={c.highlight} strokeWidth={3} /> : (
                <SlantButton label={t('home.take')} onPress={() => void take(d)} accessibilityLabel={`${t('home.take')} ${d.medication.name}`} />
              )}
            </Card>
          );
        })}

        <Card accentColor={c.highlight} style={styles.row}>
          <Icon d={icons.drop} color={c.highlight} />
          <View style={{ flex: 1, gap: 4 }}>
            <Txt weight="heavy">{t('home.waterTitle', { current: glasses, goal: goalGlasses })}</Txt>
            <View style={{ height: 6, backgroundColor: c.cardAlt }}>
              <View style={{ height: 6, width: `${Math.min(100, (waterMl / settings.waterGoalMl) * 100)}%`, backgroundColor: c.highlight }} />
            </View>
          </View>
          <SlantButton label={t('home.addWater')} onPress={() => void drink()} variant="quiet" />
        </Card>

        <Card accentColor={c.warning} style={{ gap: 10, paddingVertical: 8 }}>
          <View style={styles.row}>
            <Icon d={icons.smile} color={c.warning} />
            <View style={{ flex: 1 }}>
              <Txt weight="heavy">{t('home.moodTitle')}</Txt>
              <Txt muted style={{ fontSize: 12 }}>{mood ? `${t('home.moodLogged')} ${MOOD_FACES[mood - 1]}` : t('home.moodSub')}</Txt>
            </View>
            <SlantButton label={t('home.log')} variant="quiet" onPress={() => setMoodOpen((o) => !o)} />
          </View>
          {moodOpen ? (
            <View style={styles.moodRow}>
              {MOOD_FACES.map((face, i) => (
                <Pressable key={face} accessibilityRole="button" accessibilityLabel={`${t('home.moodPick')} ${i + 1}/5`}
                  onPress={() => void logMood((i + 1) as 1 | 2 | 3 | 4 | 5)}
                  style={({ pressed }) => [styles.moodFace, { backgroundColor: pressed ? c.accent : c.cardAlt }]}>
                  <Txt style={{ fontSize: 26 }}>{face}</Txt>
                </Pressable>
              ))}
            </View>
          ) : null}
        </Card>
      </View>
    </>
  );

  if (isDesktop) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: c.background }}
        contentContainerStyle={{ flexDirection: 'row', gap: 40, padding: 40, width: '100%', maxWidth: 1240, alignSelf: 'center' }}>
        <View style={{ width: 480, overflow: 'hidden' }}>{hero}</View>
        <View style={{ flex: 1, paddingTop: 8 }}>{missions}</View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ paddingBottom: 120 }}>
      {hero}
      {missions}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  panel: { position: 'absolute', left: 0, right: 0, top: 0, transform: [{ skewY: '-6deg' }, { translateY: -30 }] },
  stripe: { position: 'absolute', right: -40, width: 190, height: 270, opacity: 0.9, transform: [{ skewX: '-18deg' }] },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, alignSelf: 'flex-start', transform: [{ skewX: '-10deg' }] },
  nameplate: { position: 'absolute', left: 20, backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 4, transform: [{ skewX: '-12deg' }] },
  sectionHead: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, paddingTop: 12, justifyContent: 'flex-end' },
  moodRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  moodFace: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
