import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Character } from '@/characters/Character';
import { useSettings } from '@/state/settings';
import { fonts } from '@/theme/fonts';

import { Icon, icons } from './ui';
import { useLayout } from './useLayout';

const iconFor: Record<string, string> = {
  index: icons.home, meds: icons.pill, workouts: icons.dumbbell, progress: icons.chart, settings: icons.gear,
};

interface Props {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  navigation: { navigate: (name: string) => void };
}

export function TabBar(props: Props) {
  const { isDesktop } = useLayout();
  return isDesktop ? <SideBar {...props} /> : <BottomBar {...props} />;
}

function BottomBar({ state, descriptors, navigation }: Props) {
  const t = useSettings().theme;
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={[styles.bar, { backgroundColor: t.colors.card }]}>
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const color = focused ? t.colors.accent : t.colors.muted;
          const label = descriptors[route.key]?.options.title ?? route.name;
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label}
              onPress={() => navigation.navigate(route.name)} style={styles.item}>
              <Icon d={iconFor[route.name] ?? icons.home} color={color} />
              <Text style={{ fontFamily: focused ? fonts.heavy : fonts.bold, fontSize: 11, color }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SideBar({ state, descriptors, navigation }: Props) {
  const { theme, settings } = useSettings();
  const c = theme.colors;
  return (
    <View style={[styles.side, { backgroundColor: c.card, borderRightColor: c.border }]}>
      <View style={[styles.logo, { backgroundColor: c.accent }]}>
        <Text style={{ fontFamily: fonts.heavy, fontSize: 20, color: c.onAccent, letterSpacing: 2 }}>TRACKER-CHAN</Text>
      </View>
      <View style={{ gap: 6, marginTop: 24 }}>
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const color = focused ? c.onAccent : c.text;
          const label = descriptors[route.key]?.options.title ?? route.name;
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label}
              onPress={() => navigation.navigate(route.name)}
              style={(s) => [styles.sideItem, { backgroundColor: focused ? c.accent : (s as { hovered?: boolean }).hovered ? c.cardAlt : 'transparent' }]}>
              <View style={styles.sideItemInner}>
                <Icon d={iconFor[route.name] ?? icons.home} color={color} />
                <Text style={{ fontFamily: focused ? fonts.heavy : fonts.bold, fontSize: 16, color }}>{label}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Character personality={settings.personality} expression="happy" size={150} />
        <Text style={{ fontFamily: fonts.heavy, fontSize: 15, color: c.text }}>{settings.characterNames[settings.personality]}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, bottom: 0 },
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', transform: [{ skewX: '-8deg' }] },
  item: { minWidth: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2, transform: [{ skewX: '8deg' }] },
  side: { width: 248, paddingVertical: 24, paddingHorizontal: 16, borderRightWidth: 1 },
  logo: { paddingVertical: 8, paddingHorizontal: 14, alignSelf: 'flex-start', transform: [{ skewX: '-12deg' }] },
  sideItem: { height: 48, justifyContent: 'center', paddingHorizontal: 14, transform: [{ skewX: '-10deg' }] },
  sideItemInner: { flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ skewX: '10deg' }] },
});
