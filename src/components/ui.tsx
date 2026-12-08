import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/state/settings';
import { fonts } from '@/theme/fonts';

export function Txt({ children, style, weight = 'medium', muted, numberOfLines }: {
  children: ReactNode; style?: StyleProp<TextStyle>; weight?: keyof typeof fonts; muted?: boolean; numberOfLines?: number;
}) {
  const t = useTheme();
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: fonts[weight], color: muted ? t.colors.muted : t.colors.text, fontSize: 15 }, style]}>
      {children}
    </Text>
  );
}

/** Slanted button used throughout the anime theme. */
export function SlantButton({ label, onPress, variant = 'accent', style, accessibilityLabel }: {
  label: string; onPress?: () => void; variant?: 'accent' | 'quiet'; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const t = useTheme();
  const bg = variant === 'accent' ? t.colors.accent : t.colors.cardAlt;
  const fg = variant === 'accent' ? t.colors.onAccent : t.colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [styles.slant, { backgroundColor: bg, opacity: pressed ? 0.75 : 1 }, style]}>
      <Text style={{ fontFamily: fonts.heavy, color: fg, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function SpeechBubble({ text, style, more, onPress, moreLabel }: {
  text: string; style?: StyleProp<ViewStyle>; more?: boolean; onPress?: () => void; moreLabel?: string;
}) {
  const t = useTheme();
  return (
    <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={more ? 'button' : undefined}
      accessibilityHint={more ? moreLabel : undefined} style={[styles.bubbleWrap, style]}>
      <View style={[styles.bubbleShadow, { backgroundColor: t.colors.accent }]} />
      <View style={[styles.bubble, { backgroundColor: t.colors.bubble, borderColor: t.colors.onBubble }]}>
        <Text style={{ fontFamily: fonts.bold, color: t.colors.onBubble, fontSize: 15, lineHeight: 21 }}>{text}</Text>
        {more ? <Text style={{ fontFamily: fonts.heavy, color: t.colors.accent, fontSize: 13, alignSelf: 'flex-end', marginTop: 2 }}>▼</Text> : null}
      </View>
    </Pressable>
  );
}

export function Card({ children, style, accentColor }: { children: ReactNode; style?: StyleProp<ViewStyle>; accentColor?: string }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.colors.card, borderLeftWidth: accentColor ? 5 : 0, borderLeftColor: accentColor, padding: 12 }, style]}>
      {children}
    </View>
  );
}

export function Icon({ d, color, size = 22, strokeWidth = 2.2 }: { d: string; color: string; size?: number; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  );
}

export const icons = {
  home: 'M4 11l8-7 8 7v9H4z',
  pill: 'M10.5 20.5a4.95 4.95 0 0 1-7-7l10-10a4.95 4.95 0 0 1 7 7zM8.5 8.5l7 7',
  dumbbell: 'M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  drop: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8M9 10h.01M15 10h.01',
  check: 'M5 12l5 5 9-10',
  flame: 'M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 1 1.5 2 2 3-5z',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
};

const styles = StyleSheet.create({
  slant: { height: 44, minWidth: 64, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-12deg' }] },
  bubbleWrap: { position: 'relative' },
  bubbleShadow: { position: 'absolute', top: 5, left: 5, right: -5, bottom: -5, borderRadius: 16 },
  bubble: { borderWidth: 3, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14 },
});
