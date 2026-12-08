import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import i18n, { deviceLanguage, type SupportedLanguage } from '@/i18n';
import type { Intensity, PersonalityId } from '@/personality/types';
import { themes, type Theme, type ThemeId } from '@/theme/themes';

export interface Settings {
  userName: string;
  personality: PersonalityId;
  intensity: Intensity;
  characterNames: Record<PersonalityId, string>;
  themeId: ThemeId;
  language: SupportedLanguage;
  waterGoalMl: number;
  glassMl: number;
  onboarded: boolean;
  appLock: boolean;
  weightUnit: 'lb' | 'kg';
  restSeconds: number;
}

// Template names from the spec; users can rename.
const defaults: Settings = {
  userName: 'Skylar',
  personality: 'tsundere',
  intensity: 'full',
  characterNames: { tsundere: 'Akari', kuudere: 'Yuki', deredere: 'Hana' },
  themeId: 'midnight',
  language: deviceLanguage(),
  waterGoalMl: 2000,
  glassMl: 250,
  onboarded: false,
  appLock: false,
  weightUnit: 'lb',
  restSeconds: 90,
};

const KEY = 'settings.v1';

interface Ctx {
  settings: Settings;
  theme: Theme;
  update: (patch: Partial<Settings>) => void;
  ready: boolean;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaults);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setSettings({ ...defaults, ...(JSON.parse(raw) as Partial<Settings>) });
      })
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (i18n.language !== settings.language) void i18n.changeLanguage(settings.language);
  }, [settings.language]);

  const value = useMemo<Ctx>(
    () => ({
      settings,
      theme: themes[settings.themeId],
      ready,
      update: (patch) =>
        setSettings((prev) => {
          const next = { ...prev, ...patch };
          void AsyncStorage.setItem(KEY, JSON.stringify(next));
          return next;
        }),
    }),
    [settings, ready],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}

export const useTheme = () => useSettings().theme;
