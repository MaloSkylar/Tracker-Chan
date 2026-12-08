import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/state/settings';

import { Txt } from './ui';

export function Screen({ title, children }: { title?: string; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 120, gap: 12 }}>
      {title ? (
        <View style={{ marginBottom: 4 }}>
          <Txt weight="heavy" style={{ fontSize: 24, letterSpacing: 1 }}>{title}</Txt>
        </View>
      ) : null}
      {children}
    </ScrollView>
  );
}
