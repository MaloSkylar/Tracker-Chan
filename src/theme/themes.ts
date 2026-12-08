export type ThemeId = 'midnight' | 'daylight' | 'sakura' | 'neon' | 'ocean';

export interface Theme {
  id: ThemeId;
  premium: boolean;
  dark: boolean;
  colors: {
    background: string;
    panel: string; // angled hero panel behind the character
    card: string;
    cardAlt: string;
    text: string;
    muted: string;
    accent: string;
    onAccent: string; // text drawn on top of accent
    highlight: string; // secondary accent (streaks, cyan bars)
    warning: string;
    bubble: string; // speech bubble fill
    onBubble: string;
    border: string;
  };
}

export const themes: Record<ThemeId, Theme> = {
  midnight: {
    id: 'midnight', premium: false, dark: true,
    colors: { background: '#12132A', panel: '#2A1E4F', card: '#1E2042', cardAlt: '#2C2E55', text: '#FFFFFF', muted: '#B9BBDD', accent: '#FF4F8B', onAccent: '#12132A', highlight: '#3DE0F0', warning: '#FFD34D', bubble: '#FFFFFF', onBubble: '#12132A', border: '#34365E' },
  },
  daylight: {
    id: 'daylight', premium: false, dark: false,
    colors: { background: '#F4F5FB', panel: '#E4E0F7', card: '#FFFFFF', cardAlt: '#ECEDF7', text: '#1B1C33', muted: '#555874', accent: '#D6336C', onAccent: '#FFFFFF', highlight: '#1C7ED6', warning: '#B26B00', bubble: '#FFFFFF', onBubble: '#1B1C33', border: '#D5D7E8' },
  },
  sakura: {
    id: 'sakura', premium: true, dark: true,
    colors: { background: '#2B1420', panel: '#4A2236', card: '#3D1E2E', cardAlt: '#4C2839', text: '#FFFFFF', muted: '#E3BFD0', accent: '#FF8FB8', onAccent: '#2B1420', highlight: '#FFD6E5', warning: '#FFD34D', bubble: '#FFF5F9', onBubble: '#2B1420', border: '#5A3045' },
  },
  neon: {
    id: 'neon', premium: true, dark: true,
    colors: { background: '#0B0B12', panel: '#1C1C33', card: '#17172A', cardAlt: '#222238', text: '#FFFFFF', muted: '#A9ABC9', accent: '#B6FF3B', onAccent: '#0B0B12', highlight: '#00E5FF', warning: '#FFD34D', bubble: '#FFFFFF', onBubble: '#0B0B12', border: '#2E2E4A' },
  },
  ocean: {
    id: 'ocean', premium: true, dark: true,
    colors: { background: '#0E2230', panel: '#1B3F57', card: '#16344A', cardAlt: '#1F425B', text: '#FFFFFF', muted: '#A9C8DA', accent: '#4FD1C5', onAccent: '#0E2230', highlight: '#FFC857', warning: '#FFC857', bubble: '#FFFFFF', onBubble: '#0E2230', border: '#2A5270' },
  },
};

export const themeOrder: ThemeId[] = ['midnight', 'daylight', 'sakura', 'neon', 'ocean'];
