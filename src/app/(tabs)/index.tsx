import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Character, type Expression } from '@/characters/Character';
import { Card, Icon, icons, SlantButton, SpeechBubble, Txt } from '@/components/ui';
import { useRepo, type TodayDose } from '@/db/repo';
import { useLayout } from '@/components/useLayout';
import { useLine } from '@/personality/useLine';
import type { PersonalityEvent } from '@/personality/types';
import { useSettings } from '@/state/settings';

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
  const [event, setEvent] = useState<{ type: PersonalityEvent; vars?: Record<string, string | number>; expression: Expression; n: number }>(
    { type: new Date().getHours() >= 22 ? 'greeting_night' : 'greeting_morning', expression: 'neutral', n: 0 },
  );

  const refresh = useCallback(async () => {
    setDoses(await repo.todaysDoses());
    setWaterMl(await repo.waterTodayMl());
  }, [repo]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const say = (type: PersonalityEvent, expression: Expression, vars?: Record<string, string | number>) =>
    setEvent((e) => ({ type, vars, expression, n: e.n + 1 }));

  const line = useLine({ event: event.type, vars: event.vars, streak: 12 }, event.n);

  const glasses = Math.floor(waterMl / settings.glassMl);
  const goalGlasses = Math.round(settings.waterGoalMl / settings.glassMl);
  const done = doses.filter((d) => d.takenAt).length + (waterMl >= settings.waterGoalMl ? 1 : 0);
  const total = doses.length + 3; // doses + water + mood + workout
  const name = settings.characterNames[settings.personality];

  async function take(d: TodayDose) {
    await repo.logDoseTaken(d.medication.id, d.scheduledFor);
    await refresh();
    const remaining = doses.filter((x) => !x.takenAt && x !== d).length;
    say(remaining === 0 ? 'all_doses_done' : 'dose_taken', 'happy');
  }

  async function drink() {
    await repo.addWater(settings.glassMl);
    const after = waterMl + settings.glassMl;
    setWaterMl(after);
    const goal = settings.waterGoalMl;
    const glassesAfter = Math.floor(after / settings.glassMl);
    const goalGlasses = Math.round(goal / settings.glassMl);
    const vars = { glasses: glassesAfter, goal: goalGlasses, left: Math.max(0, goalGlasses - glassesAfter) };
    const crossed = (mark: number) => waterMl < mark && after >= mark;
    const event: PersonalityEvent = crossed(goal) ? 'water_goal'
      : after > goal ? 'water_over'
      : goalGlasses - glassesAfter === 1 ? 'water_almost'
      : crossed(goal / 2) ? 'water_half'
      : 'water_logged';
    say(event, event === 'water_logged' ? 'neutral' : 'happy', vars);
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
          onPress={() => say('tap', 'flustered')}
          style={{ position: 'absolute', right: 6, top: top + 18 }}>
          <Character personality={settings.personality} expression={event.expression} size={charSize} />
        </Pressable>

        <View style={{ position: 'absolute', left: 20, top: top + 16, gap: 8 }}>
          <Txt weight="bold" muted style={{ fontSize: 13, letterSpacing: 1 }}>
            {new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
          </Txt>
          <View style={[styles.chip, { backgroundColor: c.background }]}>
            <Icon d={icons.flame} color={c.warning} size={16} strokeWidth={2.4} />
            <Txt weight="heavy" style={{ color: c.warning }}>{t('home.streak', { count: 12 })}</Txt>
          </View>
          <View style={{ marginTop: 4, gap: 3 }}>
            <Txt weight="bold" muted style={{ fontSize: 12 }}>{t('home.bond')}</Txt>
            <View style={{ width: 110, height: 8, backgroundColor: c.background }}>
              <View style={{ width: '64%', height: 8, backgroundColor: c.accent }} />
            </View>
            <Txt weight="bold" muted style={{ fontSize: 12 }}>{t('home.bondLevel', { level: 4 })}</Txt>
          </View>
        </View>

        <View style={[styles.nameplate, { top: nameTop }]}>
          <Txt weight="heavy" style={{ color: '#12132A', fontSize: 22, letterSpacing: 2 }}>{name.toUpperCase()}</Txt>
        </View>
        <SpeechBubble text={line} style={{ position: 'absolute', left: 16, right: 20, bottom: 0 }} />
      </View>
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

        <Card accentColor={c.warning} style={styles.row}>
          <Icon d={icons.smile} color={c.warning} />
          <View style={{ flex: 1 }}>
            <Txt weight="heavy">{t('home.moodTitle')}</Txt>
            <Txt muted style={{ fontSize: 12 }}>{t('home.moodSub')}</Txt>
          </View>
          <SlantButton label={t('home.log')} variant="quiet" onPress={() => say('mood_high', 'happy')} />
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
