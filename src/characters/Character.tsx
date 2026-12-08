import { Image } from 'expo-image';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import type { PersonalityId } from '@/personality/types';

import { characterArt } from './art';

export type Expression = 'neutral' | 'happy' | 'flustered' | 'worried' | 'proud';

interface Look {
  hairLight: string;
  hairDark: string;
  hairLine: string;
  irisTop: string;
  irisBottom: string;
}

const looks: Record<PersonalityId, Look> = {
  tsundere: { hairLight: '#FF7FA8', hairDark: '#C2185B', hairLine: '#8E0F43', irisTop: '#7A0E3A', irisBottom: '#FF5C8D' },
  kuudere: { hairLight: '#E6EAF7', hairDark: '#8E98C6', hairLine: '#5E6797', irisTop: '#24365E', irisBottom: '#6FA3E0' },
  deredere: { hairLight: '#FFD27A', hairDark: '#E0861E', hairLine: '#A55A0C', irisTop: '#8A3B00', irisBottom: '#FFB347' },
};

const SKIN = '#FFE9DE';
const SKIN_SHADE = '#F7CDBD';
const SKIN_LINE = '#C98F7C';
const INK = '#2B1B2E';

interface Props {
  personality: PersonalityId;
  expression?: Expression;
  size?: number; // rendered height in px; width is 300/380 of it
}

/**
 * Character portrait. Uses real art from ./art.ts when a file is registered for this personality
 * and expression; otherwise draws the built-in vector placeholder (an original design).
 */
export function Character({ personality, expression = 'neutral', size = 380 }: Props) {
  const width = (size * 300) / 380;
  const art = characterArt[personality]?.[expression] ?? characterArt[personality]?.neutral;
  if (art) {
    return <Image source={art} style={{ width, height: size }} contentFit="contain" accessibilityLabel={`${personality}, ${expression}`} />;
  }
  const l = looks[personality];
  const id = personality;
  return (
    <Svg width={width} height={size} viewBox="0 0 300 380" accessibilityLabel={`${personality} character, ${expression}`}>
      <Defs>
        <LinearGradient id={`hair-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={l.hairLight} />
          <Stop offset="1" stopColor={l.hairDark} />
        </LinearGradient>
        <LinearGradient id={`iris-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={l.irisTop} />
          <Stop offset="1" stopColor={l.irisBottom} />
        </LinearGradient>
        <RadialGradient id={`blush-${id}`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#FF7E9D" stopOpacity="0.75" />
          <Stop offset="1" stopColor="#FF7E9D" stopOpacity="0" />
        </RadialGradient>
      </Defs>

      <BackHair personality={personality} fill={`url(#hair-${id})`} line={l.hairLine} />
      <Outfit personality={personality} />

      {/* neck */}
      <Path d="M132 244 L132 292 C140 300 160 300 168 292 L168 244 Z" fill={SKIN} />
      <Path d="M132 252 C142 270 158 270 168 252 L168 262 C158 278 142 278 132 262 Z" fill={SKIN_SHADE} />

      {/* face */}
      <Path d="M86 150 C86 92 214 92 214 150 C214 200 198 236 150 264 C102 236 86 200 86 150 Z" fill={SKIN} stroke={SKIN_LINE} strokeWidth={1.5} />

      <Eyes personality={personality} expression={expression} irisFill={`url(#iris-${id})`} />
      <Brows personality={personality} expression={expression} color={l.hairLine} />
      <Path d="M151 210 L148 216" stroke={SKIN_LINE} strokeWidth={2} strokeLinecap="round" />
      <Mouth personality={personality} expression={expression} />

      {(expression === 'flustered' || expression === 'happy' || expression === 'proud' || personality === 'deredere') && (
        <G opacity={expression === 'flustered' ? 1 : 0.7}>
          <Ellipse cx={112} cy={214} rx={20} ry={10} fill={`url(#blush-${id})`} />
          <Ellipse cx={188} cy={214} rx={20} ry={10} fill={`url(#blush-${id})`} />
          {expression === 'flustered' && (
            <G stroke="#E8577A" strokeWidth={1.5} strokeLinecap="round">
              <Path d="M104 212 l-4 6 M112 212 l-4 6 M120 212 l-4 6" />
              <Path d="M180 212 l-4 6 M188 212 l-4 6 M196 212 l-4 6" />
            </G>
          )}
        </G>
      )}
      {expression === 'worried' && <Path d="M214 160 C220 172 220 180 214 183 C208 180 208 172 214 160 Z" fill="#9AD4FF" stroke="#5FA8E0" strokeWidth={1} />}

      <FrontHair personality={personality} fill={`url(#hair-${id})`} line={l.hairLine} light={l.hairLight} />
    </Svg>
  );
}

function BackHair({ personality, fill, line }: { personality: PersonalityId; fill: string; line: string }) {
  if (personality === 'tsundere') {
    return (
      <G stroke={line} strokeWidth={2} strokeLinejoin="round">
        {/* twin tails */}
        <Path d="M78 96 C30 120 20 210 36 300 C40 330 30 356 20 372 C54 360 70 330 72 296 C76 240 78 180 98 130 Z" fill={fill} />
        <Path d="M222 96 C270 120 280 210 264 300 C260 330 270 356 280 372 C246 360 230 330 228 296 C224 240 222 180 202 130 Z" fill={fill} />
        <Path d="M80 150 C70 200 72 240 84 262 L216 262 C228 240 230 200 220 150 C210 70 90 70 80 150 Z" fill={fill} />
        {/* ribbons */}
        <G fill="#E0234E" stroke="#8E0F2E">
          <Path d="M76 92 L52 76 L56 106 Z M80 96 L100 72 L104 102 Z" />
          <Circle cx={78} cy={96} r={7} />
          <Path d="M224 92 L248 76 L244 106 Z M220 96 L200 72 L196 102 Z" />
          <Circle cx={222} cy={96} r={7} />
        </G>
      </G>
    );
  }
  if (personality === 'kuudere') {
    return (
      <Path
        d="M78 150 C76 80 224 80 222 150 L230 250 C214 262 200 258 190 250 L110 250 C100 258 86 262 70 250 Z"
        fill={fill}
        stroke={line}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    );
  }
  return (
    <Path
      d="M80 140 C60 200 52 280 60 372 L100 372 C96 340 104 320 100 300 L200 300 C196 320 204 340 200 372 L240 372 C248 280 240 200 220 140 C210 70 90 70 80 140 Z"
      fill={fill}
      stroke={line}
      strokeWidth={2}
      strokeLinejoin="round"
    />
  );
}

function Outfit({ personality }: { personality: PersonalityId }) {
  const shoulders = 'M60 380 C62 322 96 296 150 294 C204 296 238 322 240 380 Z';
  if (personality === 'tsundere') {
    // sailor uniform
    return (
      <G strokeLinejoin="round">
        <Path d={shoulders} fill="#26285A" stroke="#14163A" strokeWidth={2} />
        <Path d="M96 304 L150 360 L204 304 L190 300 L150 340 L110 300 Z" fill="#FFFFFF" />
        <Path d="M100 308 L150 352 L200 308" fill="none" stroke="#26285A" strokeWidth={3} />
        <Path d="M150 338 L128 352 L134 376 L150 360 L166 376 L172 352 Z" fill="#E0234E" stroke="#8E0F2E" strokeWidth={1.5} />
      </G>
    );
  }
  if (personality === 'kuudere') {
    // turtleneck under an open jacket
    return (
      <G strokeLinejoin="round">
        <Path d={shoulders} fill="#3B4470" stroke="#232A4E" strokeWidth={2} />
        <Path d="M120 296 C130 286 170 286 180 296 L176 380 L124 380 Z" fill="#1E2340" />
        <Path d="M124 290 C134 280 166 280 176 290 L176 306 C166 298 134 298 124 306 Z" fill="#2A3156" />
        <Path d="M124 306 L104 380 M176 306 L196 380" stroke="#8E98C6" strokeWidth={3} />
        <Circle cx={212} cy={344} r={6} fill="#6FA3E0" />
      </G>
    );
  }
  // cardigan with a bow
  return (
    <G strokeLinejoin="round">
      <Path d={shoulders} fill="#FFF1DC" stroke="#E0B98A" strokeWidth={2} />
      <Path d="M126 298 L150 330 L174 298" fill="#FFFFFF" stroke="#E0B98A" strokeWidth={1.5} />
      <Path d="M150 330 L150 380" stroke="#E0B98A" strokeWidth={2} />
      <Circle cx={150} cy={348} r={3} fill="#E0B98A" />
      <Circle cx={150} cy={366} r={3} fill="#E0B98A" />
      <Path d="M150 318 L128 306 L130 330 Z M150 318 L172 306 L170 330 Z" fill="#FF7A9C" stroke="#C94B6E" strokeWidth={1.5} />
      <Circle cx={150} cy={318} r={5} fill="#FF7A9C" stroke="#C94B6E" strokeWidth={1.5} />
    </G>
  );
}

function FrontHair({ personality, fill, line, light }: { personality: PersonalityId; fill: string; line: string; light: string }) {
  const shine = (
    <Path d="M104 112 C124 98 176 98 196 112 L192 120 C174 108 126 108 108 120 Z" fill="#FFFFFF" opacity={0.45} />
  );
  if (personality === 'tsundere') {
    return (
      <G>
        <Path
          d="M84 168 C76 96 112 74 150 74 C188 74 224 96 216 168 C210 150 204 140 196 132 L192 162 L178 128 L168 160 L156 124 L146 158 L134 126 L124 160 L114 132 L108 162 C100 146 92 150 84 168 Z"
          fill={fill}
          stroke={line}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {/* side locks */}
        <Path d="M88 150 C80 190 84 228 96 252 C100 220 100 190 102 160 Z" fill={fill} stroke={line} strokeWidth={2} />
        <Path d="M212 150 C220 190 216 228 204 252 C200 220 200 190 198 160 Z" fill={fill} stroke={line} strokeWidth={2} />
        {shine}
        <Path d="M146 76 C140 60 150 50 160 54" fill="none" stroke={line} strokeWidth={2.5} strokeLinecap="round" />
      </G>
    );
  }
  if (personality === 'kuudere') {
    return (
      <G>
        {/* straight-cut bangs */}
        <Path
          d="M80 170 C72 96 110 76 150 76 C190 76 228 96 220 170 L210 170 L206 146 L196 168 L186 146 L176 166 L164 146 L152 166 L140 146 L128 166 L116 146 L104 168 L94 146 L90 170 Z"
          fill={fill}
          stroke={line}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        <Path d="M84 160 C78 200 82 236 92 256 C96 226 96 196 98 166 Z" fill={fill} stroke={line} strokeWidth={2} />
        <Path d="M216 160 C222 200 218 236 208 256 C204 226 204 196 202 166 Z" fill={fill} stroke={line} strokeWidth={2} />
        {shine}
        {/* star hair clip */}
        <Path d="M196 118 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 Z" fill="#6FA3E0" stroke="#24365E" strokeWidth={1.5} strokeLinejoin="round" />
      </G>
    );
  }
  return (
    <G>
      {/* soft side-swept bangs */}
      <Path
        d="M82 166 C72 96 112 72 152 72 C196 72 230 100 218 170 C206 140 190 126 172 120 C176 140 168 152 160 156 C160 138 150 124 136 118 C130 140 116 152 100 156 C104 140 102 130 98 124 C90 136 86 150 82 166 Z"
        fill={fill}
        stroke={line}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M86 150 C76 200 80 240 94 266 C98 230 98 196 100 160 Z" fill={fill} stroke={line} strokeWidth={2} />
      <Path d="M214 150 C224 200 220 240 206 266 C202 230 202 196 200 160 Z" fill={fill} stroke={line} strokeWidth={2} />
      {shine}
      {/* ahoge */}
      <Path d="M150 74 C140 44 170 34 176 52 C164 46 154 54 158 74 Z" fill={light} stroke={line} strokeWidth={2} strokeLinejoin="round" />
    </G>
  );
}

function Eye({ personality, expression, irisFill }: { personality: PersonalityId; expression: Expression; irisFill: string }) {
  // Drawn for the left eye; the right eye is mirrored.
  if (expression === 'happy' || expression === 'proud') {
    return <Path d="M98 190 C106 172 130 172 138 190" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
  }
  const sharp = personality === 'tsundere';
  const sleepy = personality === 'kuudere';
  const big = personality === 'deredere';
  const lid = sleepy ? 'M96 184 C104 174 132 172 142 180' : sharp ? 'M94 184 C100 166 130 160 144 172' : 'M95 182 C100 164 132 160 142 176';
  const iy = big ? 188 : 186;
  return (
    <G>
      <Path d="M96 186 C100 168 134 164 141 180 C138 200 104 204 96 186 Z" fill="#FFFFFF" />
      <Ellipse cx={119} cy={iy} rx={big ? 15 : 13} ry={big ? 19 : 17} fill={irisFill} />
      <Ellipse cx={119} cy={iy + 2} rx={6} ry={9} fill={INK} />
      <Circle cx={113} cy={iy - 8} r={big ? 6 : 5} fill="#FFFFFF" />
      <Circle cx={126} cy={iy + 8} r={2.5} fill="#FFFFFF" />
      {big && <Circle cx={124} cy={iy - 10} r={2} fill="#FFFFFF" />}
      {sleepy && <Path d="M94 166 L146 166 L146 181 C132 173 106 173 94 184 Z" fill={SKIN} />}
      <Path d={lid} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Path d={sharp ? 'M94 184 L86 176' : 'M95 182 L88 178'} stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M104 200 C112 204 128 203 136 196" fill="none" stroke={SKIN_LINE} strokeWidth={1.5} strokeLinecap="round" />
    </G>
  );
}

function Eyes(props: { personality: PersonalityId; expression: Expression; irisFill: string }) {
  return (
    <G>
      <Eye {...props} />
      <G transform="translate(300 0) scale(-1 1)">
        <Eye {...props} />
      </G>
    </G>
  );
}

function Brows({ personality, expression, color }: { personality: PersonalityId; expression: Expression; color: string }) {
  let left: string;
  if (expression === 'worried') left = 'M100 160 C110 154 124 152 134 148';
  else if (personality === 'tsundere' || expression === 'flustered') left = 'M100 150 C112 152 124 156 136 162';
  else if (personality === 'kuudere') left = 'M100 156 C112 154 124 154 136 156';
  else left = 'M100 156 C110 148 126 148 136 152';
  return (
    <G stroke={color} strokeWidth={3.5} strokeLinecap="round" fill="none">
      <Path d={left} />
      <G transform="translate(300 0) scale(-1 1)">
        <Path d={left} />
      </G>
    </G>
  );
}

function Mouth({ personality, expression }: { personality: PersonalityId; expression: Expression }) {
  switch (expression) {
    case 'happy':
    case 'proud':
      return (
        <G>
          <Path d="M136 226 C140 244 160 244 164 226 Z" fill="#B8304F" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M142 236 C146 242 154 242 158 236" fill="#FF8FA8" />
        </G>
      );
    case 'flustered':
      return <Path d="M136 232 L142 227 L148 232 L154 227 L160 232 L164 228" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />;
    case 'worried':
      return <Path d="M140 236 C146 228 154 228 160 236" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />;
    default:
      if (personality === 'kuudere') return <Path d="M143 232 L157 232" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />;
      if (personality === 'tsundere')
        return (
          <G>
            <Path d="M138 234 C146 228 154 228 162 234" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
            <Path d="M154 231 L156 238 L159 232" fill="#FFFFFF" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
          </G>
        );
      return <Path d="M138 228 C144 238 156 238 162 228" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />;
  }
}
