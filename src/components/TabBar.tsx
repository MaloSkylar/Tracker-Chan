import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/state/settings';
import { fonts } from '@/theme/fonts';

import { Icon, icons } from './ui';

const iconFor: Record<string, string> = {
  index: icons.home, meds: icons.pill, workouts: icons.dumbbell, progress: icons.chart, settings: icons.gear,
};

interface Props {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  navigation: { navigate: (name: string) => void };
}

export function TabBar({ state, descriptors, navigation }: Props) {
  const t = useTheme();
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

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, bottom: 0 },
  bar: { height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', transform: [{ skewX: '-8deg' }] },
  item: { minWidth: 56, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2, transform: [{ skewX: '8deg' }] },
});
