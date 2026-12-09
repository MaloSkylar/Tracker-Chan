import { Image } from 'expo-image';
import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import type { PersonalityId } from '@/personality/types';

import { characterArt } from './art';

export type Expression = 'neutral' | 'happy' | 'flustered' | 'worried' | 'proud';

interface Props {
  personality: PersonalityId;
  expression?: Expression;
  size?: number; // rendered height in px; width is 300/380 of it
}

/**
 * Character portrait. Uses real art from ./art.ts when a file is registered for this personality
 * and expression; otherwise draws the built-in vector portrait (an original design, drawn in code).
 */
export function Character({ personality, expression = 'neutral', size = 380 }: Props) {
  const width = (size * 300) / 380;
  const art = characterArt[personality]?.[expression] ?? characterArt[personality]?.neutral;
  if (art) {
    return <Image source={art} style={{ width, height: size }} contentFit="contain" accessibilityLabel={`${personality}, ${expression}`} />;
  }
  return <Portrait personality={personality} expression={expression} width={width} height={size} />;
}

// ---------------------------------------------------------------------------------------------
// Palette. Line art is tinted (never pure black), shadows are a second flat tone: cel shading.

interface Look {
  hair: string; // base
  hairShade: string; // cel shadow
  hairDeep: string; // innermost shadow / back hair
  hairLight: string; // highlight band
  hairLine: string;
  iris: string;
  irisDeep: string;
  irisLight: string;
  lash: string;
}

const looks: Record<PersonalityId, Look> = {
  tsundere: {
    hair: '#FF6F9E', hairShade: '#E04B80', hairDeep: '#B32F63', hairLight: '#FFC2D6', hairLine: '#7E1B45',
    iris: '#E0365F', irisDeep: '#6E0F2C', irisLight: '#FF9BB0', lash: '#3A1424',
  },
  kuudere: {
    hair: '#DDE3F5', hairShade: '#B4BCDD', hairDeep: '#8B93BE', hairLight: '#FFFFFF', hairLine: '#545C8C',
    iris: '#4F86D6', irisDeep: '#1C2E5C', irisLight: '#A9D2FF', lash: '#232845',
  },
  deredere: {
    hair: '#FFCB6B', hairShade: '#F0A640', hairDeep: '#C9781F', hairLight: '#FFF0C2', hairLine: '#8A4A10',
    iris: '#F08A2C', irisDeep: '#7A3300', irisLight: '#FFD08A', lash: '#3D2210',
  },
};

const SKIN = '#FFEDE3';
const SKIN_SHADE = '#F6CDBE';
const SKIN_DEEP = '#EBB3A2';
const SKIN_LINE = '#B9786A';
const MOUTH = '#A8324E';
const TONGUE = '#FF8E9E';

type Pt = [number, number];

/**
 * A fringe of pointed locks. `valleys` are where locks meet along the hairline (one more than tips),
 * `tips` are the points. The path runs along the tips left to right, then back over the skull.
 */
function fringe(valleys: Pt[], tips: Pt[], crown: string): string {
  let d = `M${valleys[0][0]} ${valleys[0][1]}`;
  tips.forEach(([tx, ty], i) => {
    const [ax, ay] = valleys[i];
    const [bx, by] = valleys[i + 1];
    const lean = (tx - (ax + bx) / 2) * 0.6;
    d += ` C${ax + lean * 0.2} ${ay + (ty - ay) * 0.55} ${tx - 3 - lean * 0.3} ${ty - 12} ${tx} ${ty}`;
    d += ` C${tx + 3 - lean * 0.3} ${ty - 12} ${bx + lean * 0.2} ${by + (ty - by) * 0.55} ${bx} ${by}`;
  });
  return `${d} ${crown} Z`;
}

// ---------------------------------------------------------------------------------------------

function Portrait({ personality, expression, width, height }: { personality: PersonalityId; expression: Expression; width: number; height: number }) {
  const l = looks[personality];
  const uid = `${personality}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const url = (name: string) => `url(#${name}-${uid})`;

  return (
    <Svg width={width} height={height} viewBox="0 0 300 380" accessibilityLabel={`${personality} character, ${expression}`}>
      <Defs>
        <LinearGradient id={`hair-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={l.hair} />
          <Stop offset="1" stopColor={l.hairShade} />
        </LinearGradient>
        <LinearGradient id={`iris-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={l.irisDeep} />
          <Stop offset="0.55" stopColor={l.iris} />
          <Stop offset="1" stopColor={l.irisLight} />
        </LinearGradient>
        <RadialGradient id={`blush-${uid}`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#FF6F8E" stopOpacity="0.6" />
          <Stop offset="1" stopColor="#FF6F8E" stopOpacity="0" />
        </RadialGradient>
        <ClipPath id={`eyeL-${uid}`}>
          <Path d={EYE_WHITE} />
        </ClipPath>
      </Defs>

      <BackHair personality={personality} l={l} fill={url('hair')} />
      {/* scaled up from the bottom edge: broader shoulders that sit higher, under a shorter neck */}
      <G transform="translate(150 380) scale(1.1) translate(-150 -380)">
        <Body personality={personality} />
      </G>
      <Neck />
      <Face />
      <Eyes personality={personality} expression={expression} l={l} irisFill={url('iris')} clip={url('eyeL')} />
      <Brows personality={personality} expression={expression} color={l.hairLine} />
      <Path d="M151 214 C152 217 151 219 148.5 219.5" fill="none" stroke={SKIN_LINE} strokeWidth={1.6} strokeLinecap="round" />
      <Mouth personality={personality} expression={expression} />
      <Cheeks personality={personality} expression={expression} blush={url('blush')} />
      <FrontHair personality={personality} l={l} fill={url('hair')} />
      {expression === 'worried' ? (
        <Path d="M212 150 C219 163 220 172 213 176 C206 172 206 163 212 150 Z" fill="#BFE6FF" stroke="#6FB2E6" strokeWidth={1.4} />
      ) : null}
      {expression === 'flustered' ? (
        <G stroke={l.hairLine} strokeWidth={2.2} strokeLinecap="round" fill="none" opacity={0.8}>
          <Path d="M226 112 l10 -8 M230 124 l13 -3 M222 100 l4 -12" />
        </G>
      ) : null}
    </Svg>
  );
}

// ---------------------------------------------------------------------------------------------
// Face, neck, body

const FACE = 'M97 150 C96 192 106 224 126 245 C135 254 143 259 150 260 C157 259 165 254 174 245 C194 224 204 192 203 150 C203 110 180 94 150 94 C120 94 97 110 97 150 Z';

function Face() {
  return (
    <G>
      {/* ears */}
      <Path d="M100 180 C88 174 84 194 92 206 C95 211 99 212 102 210 Z" fill={SKIN} stroke={SKIN_LINE} strokeWidth={1.4} />
      <Path d="M94 186 C92 194 94 202 98 206" fill="none" stroke={SKIN_DEEP} strokeWidth={2} strokeLinecap="round" />
      <Path d="M200 180 C212 174 216 194 208 206 C205 211 201 212 198 210 Z" fill={SKIN} stroke={SKIN_LINE} strokeWidth={1.4} />
      <Path d="M206 186 C208 194 206 202 202 206" fill="none" stroke={SKIN_DEEP} strokeWidth={2} strokeLinecap="round" />
      <Path d={FACE} fill={SKIN} stroke={SKIN_LINE} strokeWidth={1.6} strokeLinejoin="round" />
      {/* cel shadow down the right side of the jaw */}
      <Path d="M203 160 C202 196 192 224 174 245 C166 253 158 258 152 260 C168 246 188 220 194 188 C197 174 200 164 203 160 Z" fill={SKIN_SHADE} opacity={0.8} />
    </G>
  );
}

function Neck() {
  return (
    <G>
      <Path d="M134 236 L133 292 C141 300 159 300 167 292 L166 236 Z" fill={SKIN} />
      {/* shadow the chin casts */}
      <Path d="M133 244 C141 262 159 262 167 244 L167 266 C158 276 142 276 133 266 Z" fill={SKIN_SHADE} />
      <Path d="M141 282 C146 286 154 286 159 282" fill="none" stroke={SKIN_DEEP} strokeWidth={1.4} strokeLinecap="round" />
    </G>
  );
}

const SHOULDERS = 'M40 380 C44 334 72 308 112 298 C122 295 130 292 136 288 C144 296 156 296 164 288 C170 292 178 295 188 298 C228 308 256 334 260 380 Z';

function Body({ personality }: { personality: PersonalityId }) {
  if (personality === 'tsundere') {
    // Sailor uniform: navy top, white collar with stripes, red scarf.
    return (
      <G strokeLinejoin="round">
        <Path d={SHOULDERS} fill="#F4F5FB" stroke="#7D80A8" strokeWidth={1.6} />
        <Path d="M60 380 C64 350 76 334 92 326 L102 380 Z" fill="#DCDDEC" />
        <Path d="M240 380 C236 350 224 334 208 326 L198 380 Z" fill="#DCDDEC" />
        {/* sailor collar */}
        <Path d="M112 298 C122 295 130 292 136 288 L150 330 L164 288 C170 292 178 295 188 298 L214 316 C196 332 172 346 150 366 C128 346 104 332 86 316 Z" fill="#2B2F66" stroke="#171A40" strokeWidth={1.6} />
        <Path d="M94 316 C112 330 132 342 150 357 C168 342 188 330 206 316" fill="none" stroke="#FFFFFF" strokeWidth={2.4} />
        <Path d="M100 312 C116 324 134 336 150 349 C166 336 184 324 200 312" fill="none" stroke="#FFFFFF" strokeWidth={1.4} />
        {/* scarf knot and tails */}
        <Path d="M150 340 C140 334 126 334 120 342 C126 350 140 352 150 348 C160 352 174 350 180 342 C174 334 160 334 150 340 Z" fill="#E3264F" stroke="#8C1030" strokeWidth={1.5} />
        <Path d="M144 346 L132 378 L146 372 L150 352 Z M156 346 L168 378 L154 372 L150 352 Z" fill="#E3264F" stroke="#8C1030" strokeWidth={1.5} />
        <Ellipse cx={150} cy={344} rx={6} ry={5} fill="#C21C42" stroke="#8C1030" strokeWidth={1.4} />
        <Path d="M128 340 C134 337 142 338 146 342" fill="none" stroke="#FF7C98" strokeWidth={1.6} strokeLinecap="round" />
      </G>
    );
  }
  if (personality === 'kuudere') {
    // Dark blazer over a high-collared shirt, thin ribbon tie.
    return (
      <G strokeLinejoin="round">
        <Path d={SHOULDERS} fill="#2E3560" stroke="#171C3C" strokeWidth={1.6} />
        <Path d="M188 298 C228 308 256 334 260 380 L214 380 C210 344 202 318 188 298 Z" fill="#232948" />
        {/* shirt */}
        <Path d="M128 292 L150 332 L172 292 L186 300 L162 380 L138 380 L114 300 Z" fill="#F3F5FF" stroke="#9AA2C8" strokeWidth={1.4} />
        <Path d="M136 288 L150 312 L164 288 L170 296 L150 322 L130 296 Z" fill="#FFFFFF" stroke="#9AA2C8" strokeWidth={1.4} />
        {/* lapels */}
        <Path d="M114 300 L138 380 L118 380 L100 318 L116 330 Z" fill="#3B4478" stroke="#171C3C" strokeWidth={1.4} />
        <Path d="M186 300 L162 380 L182 380 L200 318 L184 330 Z" fill="#3B4478" stroke="#171C3C" strokeWidth={1.4} />
        {/* ribbon tie */}
        <Path d="M150 322 L140 316 L140 330 Z M150 322 L160 316 L160 330 Z" fill="#5B8FE0" stroke="#1F3C7A" strokeWidth={1.2} />
        <Path d="M147 324 L144 352 L150 358 L156 352 L153 324 Z" fill="#5B8FE0" stroke="#1F3C7A" strokeWidth={1.2} />
        {/* pin */}
        <Path d="M214 340 l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 Z" fill="#A9D2FF" stroke="#2A4D8C" strokeWidth={1.2} />
      </G>
    );
  }
  // Soft cardigan over a blouse with a big bow.
  return (
    <G strokeLinejoin="round">
      <Path d={SHOULDERS} fill="#FFDDE7" stroke="#C98197" strokeWidth={1.6} />
      <Path d="M188 298 C228 308 256 334 260 380 L216 380 C212 346 204 320 188 298 Z" fill="#F7C4D3" />
      {/* blouse */}
      <Path d="M122 294 L150 326 L178 294 L192 302 L170 380 L130 380 L108 302 Z" fill="#FFFFFF" stroke="#D8B4BF" strokeWidth={1.4} />
      <Path d="M132 290 L150 316 L168 290 L176 298 C166 312 158 320 150 326 C142 320 134 312 124 298 Z" fill="#FFF7EC" stroke="#D8B4BF" strokeWidth={1.4} />
      {/* cardigan edges with buttons */}
      <Path d="M108 302 L130 380 L112 380 L96 318 Z M192 302 L170 380 L188 380 L204 318 Z" fill="#FFC9D8" stroke="#C98197" strokeWidth={1.4} />
      <Circle cx={124} cy={352} r={2.6} fill="#FFFFFF" stroke="#C98197" />
      <Circle cx={176} cy={352} r={2.6} fill="#FFFFFF" stroke="#C98197" />
      {/* bow */}
      <Path d="M150 328 C140 316 122 316 120 326 C120 338 138 340 150 334 Z" fill="#FF8AA8" stroke="#C04A6C" strokeWidth={1.5} />
      <Path d="M150 328 C160 316 178 316 180 326 C180 338 162 340 150 334 Z" fill="#FF8AA8" stroke="#C04A6C" strokeWidth={1.5} />
      <Path d="M146 334 L136 366 L146 360 Z M154 334 L164 366 L154 360 Z" fill="#FF8AA8" stroke="#C04A6C" strokeWidth={1.4} />
      <Ellipse cx={150} cy={331} rx={6} ry={5.5} fill="#F26A8E" stroke="#C04A6C" strokeWidth={1.4} />
      <Path d="M126 324 C130 320 138 320 142 324" fill="none" stroke="#FFC4D4" strokeWidth={1.8} strokeLinecap="round" />
    </G>
  );
}

// ---------------------------------------------------------------------------------------------
// Hair

function BackHair({ personality, l, fill }: { personality: PersonalityId; l: Look; fill: string }) {
  const stroke = { stroke: l.hairLine, strokeWidth: 1.8, strokeLinejoin: 'round' as const };
  if (personality === 'tsundere') {
    return (
      <G>
        {/* twin tails, tied high, sweeping down past the shoulders */}
        <Path d="M84 108 C40 112 18 168 22 236 C25 290 12 330 4 366 C26 356 38 336 44 316 C40 344 44 362 52 378 C62 352 64 326 62 304 C70 324 80 334 92 340 C80 304 76 262 80 222 C84 180 92 146 106 124 Z" fill={fill} {...stroke} />
        <Path d="M216 108 C260 112 282 168 278 236 C275 290 288 330 296 366 C274 356 262 336 256 316 C260 344 256 362 248 378 C238 352 236 326 238 304 C230 324 220 334 208 340 C220 304 224 262 220 222 C216 180 208 146 194 124 Z" fill={fill} {...stroke} />
        {/* inner shadow strands on the tails */}
        <Path d="M60 140 C40 190 40 250 50 300 M74 150 C60 200 60 250 66 290" fill="none" stroke={l.hairDeep} strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
        <Path d="M240 140 C260 190 260 250 250 300 M226 150 C240 200 240 250 234 290" fill="none" stroke={l.hairDeep} strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
        <Path d="M50 150 C38 180 34 210 36 240" fill="none" stroke={l.hairLight} strokeWidth={3} strokeLinecap="round" opacity={0.7} />
        <Path d="M250 150 C262 180 266 210 264 240" fill="none" stroke={l.hairLight} strokeWidth={3} strokeLinecap="round" opacity={0.7} />
        {/* back of the head */}
        <Path d="M84 150 C80 196 84 232 96 258 L204 258 C216 232 220 196 216 150 C212 84 88 84 84 150 Z" fill={l.hairDeep} {...stroke} />
        {/* ribbons where the tails are tied */}
        <G stroke="#7A0C24" strokeWidth={1.5} strokeLinejoin="round">
          <Path d="M84 104 C70 82 48 80 46 96 C46 112 70 116 84 108 Z" fill="#1E1E3A" />
          <Path d="M88 106 C96 84 118 82 120 96 C120 110 102 116 88 110 Z" fill="#1E1E3A" />
          <Path d="M82 110 L72 136 L82 132 L88 112 Z" fill="#1E1E3A" />
          <Ellipse cx={86} cy={106} rx={7} ry={6} fill="#E3264F" />
          <Path d="M216 104 C230 82 252 80 254 96 C254 112 230 116 216 108 Z" fill="#1E1E3A" />
          <Path d="M212 106 C204 84 182 82 180 96 C180 110 198 116 212 110 Z" fill="#1E1E3A" />
          <Path d="M218 110 L228 136 L218 132 L212 112 Z" fill="#1E1E3A" />
          <Ellipse cx={214} cy={106} rx={7} ry={6} fill="#E3264F" />
        </G>
      </G>
    );
  }
  if (personality === 'kuudere') {
    return (
      <G>
        {/* long straight hair falling behind the shoulders */}
        <Path d="M80 140 C70 210 66 300 62 380 L238 380 C234 300 230 210 220 140 C214 72 86 72 80 140 Z" fill={l.hairDeep} {...stroke} />
        <Path d="M62 380 C64 350 66 330 70 300 M238 380 C236 350 234 330 230 300" fill="none" stroke={l.hairLine} strokeWidth={1.4} opacity={0.6} />
        <Path d="M84 170 C80 240 78 300 76 372 M216 170 C220 240 222 300 224 372" fill="none" stroke={l.hairShade} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      </G>
    );
  }
  return (
    <G>
      {/* long wavy hair */}
      <Path d="M82 134 C58 176 62 222 50 262 C40 296 52 326 40 352 C52 362 70 366 82 376 C90 352 82 334 92 312 L208 312 C218 334 210 352 218 376 C230 366 248 362 260 352 C248 326 260 296 250 262 C238 222 242 176 218 134 C206 68 94 68 82 134 Z" fill={fill} {...stroke} />
      <Path d="M70 190 C60 230 66 260 58 296 C54 316 60 334 54 350 M230 190 C240 230 234 260 242 296 C246 316 240 334 246 350" fill="none" stroke={l.hairDeep} strokeWidth={2.4} strokeLinecap="round" opacity={0.6} />
      <Path d="M64 214 C58 236 60 256 56 276 M236 214 C242 236 240 256 244 276" fill="none" stroke={l.hairLight} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      <Path d="M88 150 C84 196 88 232 100 258 L200 258 C212 232 216 196 212 150 C208 86 92 86 88 150 Z" fill={l.hairDeep} {...stroke} />
    </G>
  );
}

const CROWN = 'C214 166 214 104 186 80 C168 66 132 66 114 80 C86 104 86 166 88';

function FrontHair({ personality, l, fill }: { personality: PersonalityId; l: Look; fill: string }) {
  const line = { stroke: l.hairLine, strokeWidth: 1.8, strokeLinejoin: 'round' as const };

  let bangs: string;
  let sideL: string;
  let sideR: string;
  let extra = null;
  if (personality === 'tsundere') {
    // Spiky, slightly messy bangs parted off-centre.
    bangs = fringe(
      [[88, 196], [100, 150], [116, 128], [134, 122], [152, 116], [170, 124], [186, 128], [202, 150], [212, 196]],
      [[94, 188], [108, 166], [126, 160], [143, 172], [160, 150], [178, 166], [194, 160], [206, 190]],
      `${CROWN} 196`,
    );
    sideL = 'M98 150 C86 186 86 226 94 262 C98 252 100 246 106 238 C102 214 104 186 110 160 Z';
    sideR = 'M202 150 C214 186 214 226 206 262 C202 252 200 246 194 238 C198 214 196 186 190 160 Z';
    extra = <Path d="M148 72 C140 52 150 40 164 44 C154 48 150 58 156 72 Z" fill={l.hair} {...line} />;
  } else if (personality === 'kuudere') {
    // Neat, nearly blunt hime-style fringe.
    bangs = fringe(
      [[86, 200], [100, 150], [122, 142], [146, 140], [168, 142], [188, 146], [204, 156], [214, 200]],
      [[93, 192], [110, 172], [134, 176], [157, 172], [178, 176], [196, 172], [208, 192]],
      `${CROWN} 200`,
    );
    // Hime-cut side locks, cut straight at the jaw.
    sideL = 'M96 156 C88 190 88 230 90 268 L112 268 C108 236 106 196 110 164 Z';
    sideR = 'M204 156 C212 190 212 230 210 268 L188 268 C192 236 194 196 190 164 Z';
    extra = (
      <Path d="M190 118 l4.5 9 10 1.5 -7.2 7 1.7 10 -9 -4.7 -9 4.7 1.7 -10 -7.2 -7 10 -1.5 Z" fill="#A9D2FF" stroke="#2A4D8C" strokeWidth={1.5} strokeLinejoin="round" />
    );
  } else {
    // Soft, side-swept bangs with an ahoge.
    bangs = fringe(
      [[88, 196], [98, 150], [112, 130], [134, 120], [160, 118], [184, 128], [202, 150], [212, 196]],
      [[94, 186], [106, 160], [128, 166], [150, 160], [176, 162], [196, 168], [208, 188]],
      `${CROWN} 196`,
    );
    sideL = 'M98 152 C84 192 84 236 96 272 C100 262 104 252 110 246 C104 220 104 188 110 162 Z';
    sideR = 'M202 152 C216 192 216 236 204 272 C200 262 196 252 190 246 C196 220 196 188 190 162 Z';
    extra = (
      <G>
        <Path d="M150 72 C138 44 160 28 176 40 C162 40 154 52 160 72 Z" fill={l.hair} {...line} />
        {/* flower clip */}
        <G transform="translate(110 124)">
          {[0, 72, 144, 216, 288].map((a) => (
            <Ellipse key={a} cx={0} cy={-7} rx={5} ry={7} fill="#FFFFFF" stroke="#E68AA4" strokeWidth={1.2} transform={`rotate(${a})`} />
          ))}
          <Circle cx={0} cy={0} r={3.5} fill="#FFC23D" stroke="#C98612" strokeWidth={1} />
        </G>
      </G>
    );
  }

  return (
    <G>
      {/* the fringe's shadow on the forehead */}
      <Path d={bangs} fill={SKIN_DEEP} opacity={0.45} transform="translate(0 6)" />
      <Path d={sideL} fill={fill} {...line} />
      <Path d={sideR} fill={fill} {...line} />
      <Path d={sideL} fill={l.hairShade} opacity={0.6} transform="translate(5 2) scale(0.97 1)" />
      <Path d={bangs} fill={fill} {...line} />
      {/* angel-ring highlight */}
      <Path d="M108 108 C124 94 176 94 192 108 C186 106 182 108 178 112 C170 104 160 104 154 110 C146 102 136 104 130 112 C124 106 116 106 108 108 Z" fill={l.hairLight} opacity={0.85} />
      {/* strand lines */}
      <G fill="none" stroke={l.hairLine} strokeWidth={1.2} strokeLinecap="round" opacity={0.55}>
        <Path d="M120 100 C116 120 116 140 120 156 M150 92 C148 110 150 128 152 146 M180 100 C184 120 184 140 180 156" />
      </G>
      {extra}
    </G>
  );
}

// ---------------------------------------------------------------------------------------------
// Eyes. Drawn for the viewer's left eye; the other is mirrored.

const EYE_WHITE = 'M104 194 C108 182 124 176 141 184 L142 201 C134 212 114 212 106 204 Z';

function Eye({ personality, expression, l, irisFill, clip }: {
  personality: PersonalityId; expression: Expression; l: Look; irisFill: string; clip: string;
}) {
  if (expression === 'happy' || (expression === 'proud' && personality !== 'kuudere')) {
    // Closed, smiling eyes.
    return (
      <G>
        <Path d="M102 198 C110 182 132 180 142 194" fill="none" stroke={l.lash} strokeWidth={4.2} strokeLinecap="round" />
        <Path d="M102 198 L96 194" stroke={l.lash} strokeWidth={3} strokeLinecap="round" />
      </G>
    );
  }
  const big = personality === 'deredere';
  const ry = big ? 15.5 : 14.5;
  const shrink = expression === 'worried' ? 0.85 : 1;
  // How far the upper lid comes down: kuudere always a little sleepy; proud kuudere is smug.
  const lid = personality === 'kuudere' ? (expression === 'proud' ? 11 : 6) : 0;
  return (
    <G>
      <Path d={EYE_WHITE} fill="#FFFFFF" />
      <G clipPath={clip}>
        <Path d={EYE_WHITE} fill="#E6E9F5" transform="translate(0 -9)" opacity={0.9} />
        <Ellipse cx={124} cy={197} rx={11.5 * shrink} ry={ry * shrink} fill={irisFill} stroke={l.irisDeep} strokeWidth={1.4} />
        <Ellipse cx={124} cy={198} rx={5 * shrink} ry={7.5 * shrink} fill={l.irisDeep} />
        <Path d="M114 203 C118 210 130 210 134 203" fill="none" stroke={l.irisLight} strokeWidth={2.4} strokeLinecap="round" opacity={0.9} />
        <Ellipse cx={119} cy={190} rx={4.2} ry={5.2} fill="#FFFFFF" />
        <Circle cx={129.5} cy={204} r={2} fill="#FFFFFF" />
        {big ? <Circle cx={129} cy={189} r={1.6} fill="#FFFFFF" /> : null}
        {lid > 0 ? <Path d={`M98 170 L146 170 L146 ${184 + lid} C132 ${176 + lid} 112 ${178 + lid} 100 ${192 + lid} Z`} fill={SKIN} /> : null}
        {/* shadow the lid casts on the eye */}
        <Path d={`M100 ${190 + lid} C110 ${178 + lid} 130 ${176 + lid} 144 ${186 + lid} L144 ${192 + lid} C130 ${184 + lid} 112 ${186 + lid} 102 ${196 + lid} Z`} fill={l.irisDeep} opacity={0.22} />
      </G>
      {/* upper lash line: thick in the middle, winged at the outer corner */}
      <Path
        d={`M100 ${193 + lid * 0.7} C107 ${179 + lid} 128 ${173 + lid} 144 ${183 + lid} L145 ${188 + lid} C130 ${179 + lid} 111 ${183 + lid} 103 ${196 + lid * 0.7} Z`}
        fill={l.lash}
      />
      <Path d={`M102 ${193 + lid * 0.7} L93 ${188 + lid * 0.6} L100 ${197 + lid * 0.7} Z`} fill={l.lash} />
      {personality !== 'kuudere' ? <Path d={`M107 ${183 + lid} L102 ${176 + lid}`} stroke={l.lash} strokeWidth={2} strokeLinecap="round" /> : null}
      {/* lower lash */}
      <Path d="M110 208 C118 211 130 210 138 204" fill="none" stroke={l.lash} strokeWidth={1.4} strokeLinecap="round" opacity={0.7} />
      {/* double-eyelid crease */}
      <Path d={`M108 ${177 + lid} C118 ${171 + lid} 132 ${171 + lid} 140 ${176 + lid}`} fill="none" stroke={SKIN_LINE} strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
    </G>
  );
}

function Eyes(props: { personality: PersonalityId; expression: Expression; l: Look; irisFill: string; clip: string }) {
  // The mirrored eye reuses the same clip: it's applied in the mirrored group's own coordinates.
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
  if (expression === 'worried' || (expression === 'flustered' && personality !== 'tsundere')) left = 'M106 168 C116 162 128 158 138 154 L139 157 C129 162 117 166 107 171 Z';
  else if (personality === 'tsundere') left = 'M106 158 C118 158 130 162 140 168 L139 171 C129 166 117 162 106 161 Z';
  else if (personality === 'kuudere') left = 'M106 163 C118 160 130 160 140 162 L140 165 C130 163 118 163 106 166 Z';
  else left = 'M106 164 C114 156 128 155 140 159 L139 162 C128 159 116 160 107 167 Z';
  return (
    <G fill={color}>
      <Path d={left} />
      <G transform="translate(300 0) scale(-1 1)">
        <Path d={left} />
      </G>
    </G>
  );
}

function Mouth({ personality, expression }: { personality: PersonalityId; expression: Expression }) {
  const ink = { stroke: '#7A2E3A', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (expression) {
    case 'happy':
      return (
        <G>
          <Path d="M137 230 C142 246 158 246 163 230 C156 233 144 233 137 230 Z" fill={MOUTH} {...ink} />
          <Path d="M143 239 C147 243 153 243 157 239 C154 237 146 237 143 239 Z" fill={TONGUE} />
        </G>
      );
    case 'proud':
      if (personality === 'tsundere') {
        // Smug "hmph" smirk with a fang.
        return (
          <G>
            <Path d="M139 234 C147 236 155 234 163 228" fill="none" {...ink} />
            <Path d="M154 233 L156 239 L159 232" fill="#FFFFFF" stroke="#7A2E3A" strokeWidth={1} strokeLinejoin="round" />
          </G>
        );
      }
      return <Path d="M138 231 C145 239 155 239 162 231" fill="none" {...ink} />;
    case 'flustered':
      return <Path d="M137 236 L142 231 L147 236 L152 231 L157 236 L162 231" fill="none" {...ink} />;
    case 'worried':
      return <Path d="M141 238 C146 232 154 232 159 238" fill="none" {...ink} />;
    default:
      if (personality === 'kuudere') return <Path d="M144 234 C148 235 152 235 156 234" fill="none" {...ink} />;
      if (personality === 'tsundere') {
        // A small pout, fang showing.
        return (
          <G>
            <Path d="M140 236 C146 231 154 231 160 236" fill="none" {...ink} />
            <Path d="M153 233 L155 239 L158 234" fill="#FFFFFF" stroke="#7A2E3A" strokeWidth={1} strokeLinejoin="round" />
          </G>
        );
      }
      return (
        <G>
          <Path d="M139 230 C143 241 157 241 161 230 C154 232 146 232 139 230 Z" fill={MOUTH} {...ink} />
          <Path d="M145 236 C148 239 152 239 155 236" fill={TONGUE} />
        </G>
      );
  }
}

function Cheeks({ personality, expression, blush }: { personality: PersonalityId; expression: Expression; blush: string }) {
  const strong = expression === 'flustered';
  const show = strong || expression === 'happy' || expression === 'proud' || personality === 'deredere';
  if (!show) {
    return <G opacity={0.35}><Ellipse cx={116} cy={218} rx={14} ry={7} fill={blush} /><Ellipse cx={184} cy={218} rx={14} ry={7} fill={blush} /></G>;
  }
  return (
    <G>
      <Ellipse cx={116} cy={218} rx={strong ? 22 : 17} ry={strong ? 11 : 8} fill={blush} />
      <Ellipse cx={184} cy={218} rx={strong ? 22 : 17} ry={strong ? 11 : 8} fill={blush} />
      <G stroke="#E2577A" strokeWidth={1.4} strokeLinecap="round" opacity={strong ? 1 : 0.6}>
        <Path d="M108 216 l-3 5 M115 216 l-3 5 M122 216 l-3 5" />
        <Path d="M178 216 l-3 5 M185 216 l-3 5 M192 216 l-3 5" />
      </G>
    </G>
  );
}
