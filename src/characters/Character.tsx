import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { PersonalityId } from '@/personality/types';

export type Expression = 'neutral' | 'happy' | 'flustered' | 'worried' | 'proud';

interface Palette {
  hair: string;
  hairShade: string;
  eyes: string;
  outfit: string;
  outfitTrim: string;
}

const palettes: Record<PersonalityId, Palette> = {
  tsundere: { hair: '#E0507A', hairShade: '#B23A60', eyes: '#C2185B', outfit: '#2B2D5C', outfitTrim: '#FF4F8B' },
  kuudere: { hair: '#AFC3E6', hairShade: '#8297BF', eyes: '#4E6FA8', outfit: '#E9ECF5', outfitTrim: '#4E6FA8' },
  deredere: { hair: '#F2A541', hairShade: '#C97F22', eyes: '#E07A1F', outfit: '#FFF3E0', outfitTrim: '#FF7A9C' },
};

const SKIN = '#FFE4D6';
const SKIN_SHADE = '#F5CBB8';
const INK = '#2A1E3A';

interface Props {
  personality: PersonalityId;
  expression?: Expression;
  size?: number; // rendered height in px; width is 200/260 of it
}

/**
 * Code-drawn placeholder character (original design). Swap for real art later by
 * replacing this component's body with an <Image> per personality and expression.
 */
export function Character({ personality, expression = 'neutral', size = 260 }: Props) {
  const p = palettes[personality];
  const width = (size * 200) / 260;
  return (
    <Svg width={width} height={size} viewBox="0 0 200 260" accessibilityLabel={`${personality} character, ${expression}`}>
      <BackHair personality={personality} p={p} />
      {/* body */}
      <Path d="M40 260 C44 214 70 200 100 200 C130 200 156 214 160 260 Z" fill={p.outfit} />
      <Path d="M82 202 L100 232 L118 202" fill="none" stroke={p.outfitTrim} strokeWidth={6} strokeLinejoin="round" />
      <Rect x={90} y={176} width={20} height={28} rx={8} fill={SKIN_SHADE} />
      {/* head */}
      <Ellipse cx={100} cy={112} rx={62} ry={66} fill={SKIN} />
      <Eyes personality={personality} expression={expression} color={p.eyes} />
      <Mouth personality={personality} expression={expression} />
      {(expression === 'flustered' || expression === 'happy' || personality === 'deredere') && (
        <G opacity={expression === 'flustered' ? 0.85 : 0.5}>
          <Ellipse cx={62} cy={136} rx={13} ry={7} fill="#FF8FA8" />
          <Ellipse cx={138} cy={136} rx={13} ry={7} fill="#FF8FA8" />
        </G>
      )}
      {expression === 'worried' && (
        <Path d="M150 82 C154 90 154 96 150 98 C146 96 146 90 150 82 Z" fill="#7FC8F8" />
      )}
      <FrontHair personality={personality} p={p} />
    </Svg>
  );
}

function BackHair({ personality, p }: { personality: PersonalityId; p: Palette }) {
  if (personality === 'tsundere') {
    // twin tails
    return (
      <G>
        <Path d="M42 80 C10 110 8 190 30 236 C40 200 44 160 56 120 Z" fill={p.hair} />
        <Path d="M158 80 C190 110 192 190 170 236 C160 200 156 160 144 120 Z" fill={p.hair} />
        <Circle cx={46} cy={78} r={9} fill={p.outfitTrim} />
        <Circle cx={154} cy={78} r={9} fill={p.outfitTrim} />
        <Ellipse cx={100} cy={100} rx={66} ry={64} fill={p.hairShade} />
      </G>
    );
  }
  if (personality === 'kuudere') {
    // straight bob
    return <Path d="M34 110 C34 50 166 50 166 110 L170 178 C150 186 50 186 30 178 Z" fill={p.hairShade} />;
  }
  // long wavy hair
  return (
    <Path
      d="M36 100 C30 150 22 200 34 250 C48 236 52 250 66 238 L134 238 C148 250 152 236 166 250 C178 200 170 150 164 100 Z"
      fill={p.hairShade}
    />
  );
}

function FrontHair({ personality, p }: { personality: PersonalityId; p: Palette }) {
  if (personality === 'tsundere') {
    return (
      <G>
        <Path d="M36 104 C36 46 164 46 164 104 C150 84 140 78 128 74 L122 96 L110 72 L96 98 L88 72 L76 94 L70 74 C56 80 46 90 36 104 Z" fill={p.hair} />
        <Path d="M44 70 L36 52 L58 60 Z" fill={p.hair} />
      </G>
    );
  }
  if (personality === 'kuudere') {
    return (
      <G>
        <Path d="M34 112 C32 44 168 44 166 112 L156 112 L150 82 L140 108 L128 80 L118 106 L104 78 L94 106 L82 80 L72 108 L60 84 L48 112 Z" fill={p.hair} />
        {/* hair clip */}
        <Rect x={132} y={66} width={22} height={6} rx={3} fill={p.outfitTrim} transform="rotate(-20 143 69)" />
      </G>
    );
  }
  return (
    <G>
      <Path d="M36 108 C34 46 166 46 164 108 C152 90 146 84 136 80 C130 96 118 100 108 90 C100 102 82 102 76 88 C66 96 52 96 36 108 Z" fill={p.hair} />
      {/* ahoge */}
      <Path d="M100 50 C94 30 112 22 116 34 C108 30 102 38 104 50 Z" fill={p.hair} />
    </G>
  );
}

function Eyes({ personality, expression, color }: { personality: PersonalityId; expression: Expression; color: string }) {
  const lx = 74;
  const rx = 126;
  const y = 120;
  if (expression === 'happy' || expression === 'proud') {
    // closed happy arcs
    return (
      <G fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round">
        <Path d={`M${lx - 12} ${y + 4} Q${lx} ${y - 10} ${lx + 12} ${y + 4}`} />
        <Path d={`M${rx - 12} ${y + 4} Q${rx} ${y - 10} ${rx + 12} ${y + 4}`} />
      </G>
    );
  }
  const lidDrop = personality === 'kuudere' ? 7 : 0; // half-lidded look
  const sharp = personality === 'tsundere';
  const brow = (x: number, dir: 1 | -1) => {
    if (expression === 'worried') return `M${x - 12} ${y - 22 + dir * 3} L${x + 12} ${y - 22 - dir * 3}`;
    if (sharp || expression === 'flustered') return `M${x - 12} ${y - 24 - dir * 3} L${x + 12} ${y - 24 + dir * 3}`;
    return `M${x - 11} ${y - 23} Q${x} ${y - 27} ${x + 11} ${y - 23}`;
  };
  return (
    <G>
      {[lx, rx].map((x) => (
        <G key={x}>
          <Ellipse cx={x} cy={y} rx={12} ry={16} fill="#FFFFFF" />
          <Ellipse cx={x} cy={y + 2} rx={9} ry={13} fill={color} />
          <Ellipse cx={x} cy={y + 4} rx={5} ry={8} fill={INK} />
          <Circle cx={x - 3} cy={y - 4} r={3.5} fill="#FFFFFF" />
          {personality === 'deredere' && <Circle cx={x + 4} cy={y + 8} r={2} fill="#FFFFFF" />}
          <Path
            d={sharp ? `M${x - 14} ${y - 12 + lidDrop} L${x + 14} ${y - 16 + lidDrop}` : `M${x - 14} ${y - 13 + lidDrop} Q${x} ${y - 20 + lidDrop} ${x + 14} ${y - 13 + lidDrop}`}
            stroke={INK}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
          />
          {lidDrop > 0 && <Rect x={x - 13} y={y - 16} width={26} height={lidDrop + 3} fill={SKIN} />}
        </G>
      ))}
      <G fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round">
        <Path d={brow(lx, 1)} transform={sharp ? undefined : undefined} />
        <Path d={brow(rx, -1)} />
      </G>
    </G>
  );
}

function Mouth({ personality, expression }: { personality: PersonalityId; expression: Expression }) {
  const y = 152;
  switch (expression) {
    case 'happy':
    case 'proud':
      return <Path d={`M88 ${y - 2} Q100 ${y + 14} 112 ${y - 2} Z`} fill="#C2405E" />;
    case 'flustered':
      return <Path d={`M90 ${y} L95 ${y - 4} L100 ${y} L105 ${y - 4} L110 ${y}`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />;
    case 'worried':
      return <Path d={`M92 ${y + 4} Q100 ${y - 4} 108 ${y + 4}`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />;
    default:
      if (personality === 'kuudere') return <Path d={`M95 ${y} L105 ${y}`} stroke={INK} strokeWidth={3} strokeLinecap="round" />;
      if (personality === 'tsundere')
        return (
          <G>
            <Path d={`M92 ${y + 2} Q100 ${y - 3} 108 ${y + 2}`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
            {/* small fang */}
            <Path d={`M103 ${y} L105 ${y + 5} L107 ${y + 1}`} fill="#FFFFFF" />
          </G>
        );
      return <Path d={`M92 ${y - 1} Q100 ${y + 8} 108 ${y - 1}`} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />;
  }
}
