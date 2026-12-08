import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { getContent } from '@/content';
import { getBank } from '@/personality/banks';
import { useSettings } from '@/state/settings';

import { LEVEL_KEYS, levelFor, levelProgress } from './bond';
import { rollDay } from './day';
import { answerCheckin, direct, speak, type DirectorInput } from './director';
import { dayKey } from './rng';
import { addRawXp, applyEvent, migrateState, newState } from './simulate';
import type { PersonalityEvent } from '@/personality/types';

import type { Beat, CharacterState, EngineEvent, Session } from './types';
import { currentWeather, WEATHER_ENABLED } from './weather';

const storageKey = (p: string) => `engine.v1.${p}`;
const newSession = (): Session => ({ bigBeats: 0, taps: 0, lastTapAt: 0, toldActivity: null });

interface Snapshot {
  state: CharacterState;
  beats: Beat[];
  index: number;
}

interface EngineCtx {
  ready: boolean;
  state: CharacterState;
  level: number;
  levelName: string;
  progress: ReturnType<typeof levelProgress>;
  beat: Beat | null;
  hasMore: boolean;
  advance: () => void;
  dispatch: (event: EngineEvent) => void;
  /** Has her say one line for an event (no XP or mood change) and returns it. */
  say: (event: PersonalityEvent, vars?: Record<string, string | number>) => Beat | null;
  answer: (choiceId: string) => void;
  setPetName: (name: string | null) => void;
  forgetFact: (key: string) => void;
  forgetMemory: (id: string) => void;
  devAddXp: (amount: number) => void;
}

const EngineContext = createContext<EngineCtx | null>(null);

/**
 * The Heartbeat engine. Keeps each character's hidden state (bond, mood, memories, her day),
 * turns app events into what she says, and saves everything on the device.
 */
export function EngineProvider({ children }: { children: ReactNode }) {
  const { settings, ready: settingsReady } = useSettings();
  const { t } = useTranslation();
  const { personality, language, intensity, userName } = settings;
  const stateRef = useRef<CharacterState | null>(null);
  const sessionRef = useRef<Session>(newSession());
  const [snap, setSnap] = useState<Snapshot | null>(null);

  const levelNames = useMemo(() => LEVEL_KEYS.map((k) => t(`bond.levels.${k}`)), [t]);

  const makeInput = useCallback(
    (state: CharacterState, now: Date): DirectorInput => ({
      state,
      content: getContent(language, personality),
      bank: getBank(language, personality),
      intensity,
      session: sessionRef.current,
      now,
      userName,
      levelNames,
      laterLabel: t('home.notNow'),
    }),
    [language, personality, intensity, userName, levelNames, t],
  );

  const commit = useCallback((state: CharacterState, beats?: Beat[]) => {
    void AsyncStorage.setItem(storageKey(state.personality), JSON.stringify(state));
    const copy = JSON.parse(JSON.stringify(state)) as CharacterState;
    setSnap((cur) => ({
      state: copy,
      beats: beats && beats.length ? beats : cur?.beats ?? [],
      index: beats && beats.length ? 0 : cur?.index ?? 0,
    }));
  }, []);

  const run = useCallback(
    (event: EngineEvent) => {
      const state = stateRef.current;
      if (!state) return;
      const now = new Date();
      const content = getContent(language, personality);
      rollDay(state, content, now, userName, levelFor(state.xp));
      const outcome = applyEvent(state, event, now, content);
      const beats = direct(makeInput(state, now), event, outcome);
      commit(state, beats);
    },
    [commit, language, personality, userName, makeInput],
  );

  // Opening the app (or switching to her) starts a session.
  // Waits for setup to finish, so her first hello uses the name and character just chosen.
  useEffect(() => {
    if (!settingsReady || !settings.onboarded) return;
    let cancelled = false;
    void (async () => {
      const raw = await AsyncStorage.getItem(storageKey(personality)).catch(() => null);
      if (cancelled) return;
      const now = new Date();
      stateRef.current = raw ? migrateState(JSON.parse(raw) as Partial<CharacterState>, personality, now) : newState(personality, now);
      sessionRef.current = newSession();
      run({ type: 'app_open' });
      if (WEATHER_ENABLED && stateRef.current.counters[`weather:${dayKey(now)}`] === undefined) {
        const condition = await currentWeather();
        if (condition && !cancelled && stateRef.current) {
          stateRef.current.counters[`weather:${dayKey(now)}`] = 1;
          run({ type: 'weather', condition });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // run changes with names and intensity; only a new character or first load opens a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personality, settingsReady, settings.onboarded]);

  const value = useMemo<EngineCtx | null>(() => {
    if (!snap) return null;
    const { state, beats, index } = snap;
    const progress = levelProgress(state.xp);
    const mutate = (fn: (s: CharacterState) => void) => {
      const s = stateRef.current;
      if (!s) return;
      fn(s);
      commit(s);
    };
    return {
      ready: true,
      state,
      level: progress.level,
      levelName: levelNames[progress.level - 1],
      progress,
      beat: beats[index] ?? null,
      hasMore: index < beats.length - 1,
      advance: () => setSnap((cur) => (cur && cur.index < cur.beats.length - 1 ? { ...cur, index: cur.index + 1 } : cur)),
      dispatch: run,
      say: (event, vars) => {
        const s = stateRef.current;
        if (!s) return null;
        const beat = speak(makeInput(s, new Date()), event, vars);
        if (beat) commit(s, [beat]);
        return beat;
      },
      answer: (choiceId) => {
        const s = stateRef.current;
        const current = beats[index];
        if (!s || !current?.checkinId) return;
        const reply = answerCheckin(makeInput(s, new Date()), current.checkinId, choiceId);
        commit(s, reply ? [reply] : [{ ...current, choices: undefined }]);
      },
      setPetName: (name) => mutate((s) => { s.petName = name?.trim() || null; }),
      forgetFact: (key) => mutate((s) => { delete s.facts[key]; }),
      forgetMemory: (id) => mutate((s) => { s.memories = s.memories.filter((m) => m.id !== id); }),
      devAddXp: (amount) => {
        const s = stateRef.current;
        if (!s) return;
        addRawXp(s, amount);
        run({ type: 'tap' });
      },
    };
  }, [snap, levelNames, commit, run, makeInput]);

  return <EngineContext.Provider value={value}>{children}</EngineContext.Provider>;
}

/** The engine for the active character, or null while it loads. */
export function useEngine(): EngineCtx | null {
  return useContext(EngineContext);
}
