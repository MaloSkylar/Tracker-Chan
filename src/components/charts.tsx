import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/state/settings';

import { Txt } from './ui';

export interface Point { label: string; value: number | null }

/**
 * Small single-series charts. One hue (the theme accent), thin marks, recessive guides,
 * and tap-to-read values instead of a number on every mark.
 */
function Readout({ text }: { text: string }) {
  return <Txt weight="bold" muted style={{ fontSize: 12, minHeight: 16 }}>{text}</Txt>;
}

export function BarChart({ data, goal, format, height = 90, color }: {
  data: Point[]; goal?: number; format: (v: number) => string; height?: number; color?: string;
}) {
  const c = useTheme().colors;
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value ?? 0), 1);
  const fill = color ?? c.highlight;
  const picked = sel !== null ? data[sel] : null;
  return (
    <View style={{ gap: 4 }}>
      <Readout text={picked ? `${picked.label}: ${picked.value != null ? format(picked.value) : '—'}` : ' '} />
      <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        {goal ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: (goal / max) * height, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: c.muted }} /> : null}
        {data.map((d, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${d.label}: ${d.value != null ? format(d.value) : '—'}`}
            onPress={() => setSel(sel === i ? null : i)} style={{ flex: 1, height, justifyContent: 'flex-end' }}>
            <View style={{
              height: Math.max(d.value ? 3 : 0, ((d.value ?? 0) / max) * height), backgroundColor: fill,
              borderTopLeftRadius: 4, borderTopRightRadius: 4, opacity: sel === null || sel === i ? 1 : 0.45,
            }} />
          </Pressable>
        ))}
      </View>
      <View style={{ height: 1, backgroundColor: c.border }} />
    </View>
  );
}

export function LineChart({ data, format, height = 100, min: forcedMin, max: forcedMax, goal }: {
  data: Point[]; format: (v: number) => string; height?: number; min?: number; max?: number; goal?: number;
}) {
  const c = useTheme().colors;
  const [sel, setSel] = useState<number | null>(null);
  const [width, setWidth] = useState(300);
  const vals = data.map((d) => d.value).filter((v): v is number => v != null);
  if (vals.length === 0) return null;
  const lo = forcedMin ?? Math.min(...vals, goal ?? Infinity);
  const hi = forcedMax ?? Math.max(...vals, goal ?? -Infinity);
  const span = hi - lo || 1;
  const pad = 6;
  const x = (i: number) => (data.length <= 1 ? width / 2 : pad + (i / (data.length - 1)) * (width - pad * 2));
  const y = (v: number) => pad + (1 - (v - lo) / span) * (height - pad * 2);
  let path = '';
  data.forEach((d, i) => {
    if (d.value == null) return;
    path += `${path ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)} `;
  });
  const lastIdx = data.map((d) => d.value).lastIndexOf(vals.at(-1)!);
  const shown = sel ?? lastIdx;
  const picked = data[shown];
  return (
    <View style={{ gap: 4 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Readout text={picked?.value != null ? `${picked.label}: ${format(picked.value)}` : ' '} />
      <View>
        <Svg width={width} height={height}>
          {goal != null ? <Line x1={0} x2={width} y1={y(goal)} y2={y(goal)} stroke={c.muted} strokeWidth={1.5} strokeDasharray="4 4" /> : null}
          <Path d={path} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          {picked?.value != null ? <Circle cx={x(shown)} cy={y(picked.value)} r={5} fill={c.accent} stroke={c.card} strokeWidth={2} /> : null}
        </Svg>
        {/* Tap targets wider than the marks */}
        <View style={{ position: 'absolute', inset: 0, flexDirection: 'row' }}>
          {data.map((d, i) => (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${d.label}: ${d.value != null ? format(d.value) : '—'}`}
              onPress={() => setSel(i)} style={{ flex: 1 }} />
          ))}
        </View>
      </View>
      <View style={{ height: 1, backgroundColor: c.border }} />
    </View>
  );
}

/** Day grid: one cell per day, colored by state. */
export function DayHeatmap({ days, colorFor, labelFor }: {
  days: string[]; colorFor: (day: string) => string; labelFor: (day: string) => string;
}) {
  const [sel, setSel] = useState<string | null>(null);
  return (
    <View style={{ gap: 4 }}>
      <Readout text={sel ? labelFor(sel) : ' '} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {days.map((d) => (
          <Pressable key={d} accessibilityRole="button" accessibilityLabel={labelFor(d)} onPress={() => setSel(d)}
            style={{ width: `${100 / 7}%`, padding: 2.5 }}>
            <Svg height={18} width="100%"><Rect x={0} y={0} width="100%" height={18} rx={5} fill={colorFor(d)} /></Svg>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
