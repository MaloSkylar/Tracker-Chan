import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View, type KeyboardTypeOptions, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/state/settings';
import { fonts } from '@/theme/fonts';

import { Txt } from './ui';

export function Label({ children }: { children: ReactNode }) {
  return <Txt weight="heavy" muted style={{ fontSize: 12, letterSpacing: 0.5 }}>{children}</Txt>;
}

export function Field({ label, value, onChange, placeholder, keyboardType, style, multiline }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string;
  keyboardType?: KeyboardTypeOptions; style?: StyleProp<ViewStyle>; multiline?: boolean;
}) {
  const c = useTheme().colors;
  return (
    <View style={[{ gap: 4 }, style]}>
      <Label>{label}</Label>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        accessibilityLabel={label}
        style={{
          minHeight: 46, borderWidth: 2, borderColor: c.border, backgroundColor: c.card, color: c.text,
          paddingHorizontal: 12, paddingVertical: multiline ? 10 : 0, fontFamily: fonts.bold, fontSize: 15,
        }}
      />
    </View>
  );
}

/** Single-choice pills. */
export function Chips<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label?: string;
}) {
  const c = useTheme().colors;
  return (
    <View style={{ gap: 6 }}>
      {label ? <Label>{label}</Label> : null}
      <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(o.value)}
              style={[styles.chip, { backgroundColor: on ? c.accent : c.card }]}>
              <Txt weight={on ? 'heavy' : 'bold'} style={{ fontSize: 13, color: on ? c.onAccent : c.text }}>{o.label}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ToggleRow({ title, subtitle, value, onChange }: { title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useTheme().colors;
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Txt weight="heavy">{title}</Txt>
        {subtitle ? <Txt muted style={{ fontSize: 12 }}>{subtitle}</Txt> : null}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={title}
        trackColor={{ false: c.border, true: c.accent }} thumbColor="#FFFFFF" />
    </View>
  );
}

/** A number with - and + buttons. */
export function Stepper({ label, value, onChange, min = 0, max = 999, step = 1, format }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; format?: (v: number) => string;
}) {
  const c = useTheme().colors;
  const btn = (delta: number, sign: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${sign === '+' ? 'increase' : 'decrease'}`}
      disabled={delta < 0 ? value <= min : value >= max}
      onPress={() => onChange(Math.min(max, Math.max(min, Math.round((value + delta) * 100) / 100)))}
      style={({ pressed }) => [styles.stepBtn, { backgroundColor: c.cardAlt, opacity: pressed ? 0.7 : 1 }]}>
      <Txt weight="heavy" style={{ fontSize: 20 }}>{sign}</Txt>
    </Pressable>
  );
  return (
    <View style={styles.row}>
      <Txt weight="heavy" style={{ flex: 1 }}>{label}</Txt>
      {btn(-step, '−')}
      <Txt weight="heavy" style={{ minWidth: 72, textAlign: 'center' }} >{format ? format(value) : String(value)}</Txt>
      {btn(step, '+')}
    </View>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
export function formatHHMM(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** Time as "HH:MM", changed in 15 minute or one hour steps. */
export function TimeField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const c = useTheme().colors;
  const [h, m] = value.split(':').map(Number);
  const total = h * 60 + m;
  const set = (mins: number) => {
    const t = ((mins % 1440) + 1440) % 1440;
    onChange(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
  };
  const b = (delta: number, text: string, hint: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${hint}`} onPress={() => set(total + delta)}
      style={({ pressed }) => [styles.timeBtn, { backgroundColor: c.cardAlt, opacity: pressed ? 0.7 : 1 }]}>
      <Txt weight="heavy" style={{ fontSize: 13 }}>{text}</Txt>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {b(-60, '−1h', 'one hour earlier')}
      {b(-15, '−15', '15 minutes earlier')}
      <Txt weight="heavy" style={{ minWidth: 86, textAlign: 'center', fontSize: 16 }}>{formatHHMM(value)}</Txt>
      {b(15, '+15', '15 minutes later')}
      {b(60, '+1h', 'one hour later')}
    </View>
  );
}

export function DayPicker({ days, onChange, labels }: { days: number[]; onChange: (d: number[]) => void; labels: string[] }) {
  const c = useTheme().colors;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {labels.map((l, i) => {
        const on = days.includes(i);
        return (
          <Pressable key={l} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={l}
            onPress={() => onChange(on ? days.filter((d) => d !== i) : [...days, i].sort())}
            style={[styles.day, { backgroundColor: on ? c.accent : c.card }]}>
            <Txt weight="heavy" style={{ fontSize: 12, color: on ? c.onAccent : c.text }}>{l.slice(0, 2)}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme().colors;
  return <View style={[{ backgroundColor: c.card, paddingHorizontal: 14, paddingVertical: 6, gap: 4 }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 999, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  stepBtn: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  timeBtn: { minWidth: 44, height: 40, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  day: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
});
