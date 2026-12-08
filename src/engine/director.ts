import type { Expression } from '@/characters/Character';
import { fillVars, pickLine, timeOfDay } from '@/personality/engine';
import type { Bank, Intensity, PersonalityEvent } from '@/personality/types';

import { levelFor, UNLOCK } from './bond';
import { activityNow, isBirthday } from './day';
import { toneFor } from './mood';
import { dayKey } from './rng';
import type { Outcome } from './simulate';
import { addCustomMemory } from './simulate';
import type { Beat, CharacterContent, CharacterState, Checkin, EngineEvent, Memory, Session } from './types';

/**
 * The director decides what she says. Every possible beat is a candidate with a score:
 *
 *   score = priority + relevance + moodFit + novelty - repetition - fatigue + a little randomness
 *
 * Care comes first (worry overrides everything but a level-up), and at most one "big" beat
 * (memory, check-in, return) plays per session so she never feels like a slot machine.
 */

export interface DirectorInput {
  state: CharacterState;
  content: CharacterContent;
  bank: Bank;
  intensity: Intensity;
  session: Session;
  now: Date;
  userName: string;
  levelNames: string[];
  laterLabel: string;
  random?: () => number;
}

interface Candidate {
  build: () => Beat | null;
  priority: number;
  relevance?: number;
  novelty?: number;
  repetition?: number;
  big?: boolean;
}

const RECENT_MAX = 150;

const EXPRESSION: Partial<Record<PersonalityEvent, Expression>> = {
  dose_taken: 'happy', dose_taken_late: 'happy', all_doses_done: 'proud',
  water_logged: 'neutral', water_half: 'happy', water_almost: 'happy', water_goal: 'proud', water_over: 'happy',
  mood_low: 'worried', mood_neutral: 'neutral', mood_high: 'happy',
  workout_done: 'proud', personal_best: 'proud', streak_milestone: 'proud',
  tap: 'flustered', level_up: 'flustered', care_checkin: 'worried', return_after_gap: 'happy',
  checkin_skip: 'neutral', memory_intro: 'happy', pet_name_ask: 'flustered', birthday_hers: 'happy',
  prn_too_soon: 'worried', refill_low: 'worried', refilled: 'happy',
  weather_rain: 'neutral', weather_snow: 'happy', weather_heat: 'worried', weather_cold: 'worried', weather_clear: 'happy',
};

export function factVars(state: CharacterState): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, f] of Object.entries(state.facts)) vars[`fact_${key}`] = f.value;
  return vars;
}

export function baseVars(input: DirectorInput): Record<string, string | number> {
  const level = levelFor(input.state.xp);
  const pet = level >= UNLOCK.petNames && input.state.petName ? input.state.petName : input.userName;
  return { name: input.userName, pet, streak: input.state.streak.days, level, ...factVars(input.state) };
}

function remember(state: CharacterState, id: string) {
  state.recentBeats.push(id);
  if (state.recentBeats.length > RECENT_MAX) state.recentBeats.splice(0, state.recentBeats.length - RECENT_MAX);
}

/** Picks and renders a bank line, remembering it so it won't repeat soon. */
export function speak(input: DirectorInput, event: PersonalityEvent, vars: Record<string, string | number> = {}, kind: Beat['kind'] = 'line'): Beat | null {
  const { state, now } = input;
  const level = levelFor(state.xp);
  const asleep = activityNow(input.content, now) === 'sleep';
  const line = pickLine(
    input.bank,
    {
      event,
      intensity: input.intensity,
      now,
      streak: state.streak.days,
      bond: level,
      facts: Object.keys(state.facts),
      tone: toneFor(state, now, asleep),
      vars,
    },
    state.recentBeats,
    input.random,
  );
  if (!line) return null;
  remember(state, line.id);
  return { id: line.id, kind, text: fillVars(line.text, { ...baseVars(input), ...vars }), expression: EXPRESSION[event] ?? 'neutral' };
}

function agoText(iso: string, now: Date): string {
  const days = Math.round((now.getTime() - Date.parse(iso)) / 86_400_000);
  if (days <= 1) return 'yesterday';
  if (days < 6) return 'a few days ago';
  if (days < 12) return 'last week';
  if (days < 40) return 'a few weeks ago';
  if (days < 90) return 'a couple of months ago';
  return 'a while back';
}

/** Memories she could bring up: old enough to be a memory, not recalled lately. */
function recallable(state: CharacterState, now: Date): Memory[] {
  return state.memories.filter((m) => {
    const age = (now.getTime() - Date.parse(m.at)) / 86_400_000;
    const since = m.lastRecalled ? (now.getTime() - Date.parse(m.lastRecalled)) / 86_400_000 : Infinity;
    return age >= 2 && since >= 7 && m.kind !== 'first_meeting';
  });
}

export function availableCheckins(state: CharacterState, content: CharacterContent, now: Date): Checkin[] {
  const level = levelFor(state.xp);
  if (level < UNLOCK.checkins || state.lastCheckinDate === dayKey(now)) return [];
  const tod = timeOfDay(now);
  const slot = tod === 'early' ? 'morning' : tod;
  return content.checkins.filter((c) =>
    c.minLevel <= level
    && !state.checkinsDone.includes(c.id)
    && (!c.time || c.time.includes(slot))
    && (!c.needsFact || state.facts[c.needsFact])
    && (!c.unlessFact || !state.facts[c.unlessFact]));
}

/** Everything she could talk about from her own life or your shared history. */
function storyCandidates(input: DirectorInput): Candidate[] {
  const { state, content, now, session } = input;
  const level = levelFor(state.xp);
  const out: Candidate[] = [];
  const vars = baseVars(input);

  const untold = state.day.happenings.filter((id) => !state.day.told.includes(id));
  for (const id of untold) {
    const h = content.happenings.find((x) => x.id === id);
    if (!h) continue;
    out.push({
      priority: 40, novelty: 20,
      build: () => {
        state.day.told.push(id);
        return { id: `happening:${id}`, kind: 'happening', text: fillVars(h.text, vars), expression: h.expression ?? 'happy' };
      },
    });
  }

  const activity = activityNow(content, now);
  const lines = activity ? content.activities[activity] : undefined;
  if (activity && lines?.length && session.toldActivity !== activity) {
    out.push({
      priority: 25, novelty: 10,
      build: () => {
        session.toldActivity = activity;
        const ids = lines.map((_, i) => `act:${activity}:${i}`);
        const fresh = ids.filter((id) => !state.recentBeats.includes(id));
        const from = fresh.length ? fresh : ids;
        const id = from[Math.floor((input.random ?? Math.random)() * from.length)];
        remember(state, id);
        return { id, kind: 'activity', text: fillVars(lines[ids.indexOf(id)], vars), expression: 'neutral' };
      },
    });
  }

  if (level >= UNLOCK.facts && session.bigBeats === 0) {
    const mems = recallable(state, now);
    if (mems.length) {
      const m = mems.reduce((a, b) => (b.salience > a.salience ? b : a));
      out.push({
        priority: 30, relevance: m.salience * 20, big: true,
        build: () => {
          m.lastRecalled = now.toISOString();
          return { id: `memory:${m.id}`, kind: 'memory', text: fillVars(m.recall, { ...vars, ago: agoText(m.at, now) }), expression: 'happy' };
        },
      });
    }
  }

  if (session.bigBeats === 0) {
    const checkins = availableCheckins(state, content, now);
    if (checkins.length) {
      const c = checkins[0];
      out.push({ priority: 38, novelty: 10, big: true, build: () => checkinBeat(input, c) });
    }
  }
  return out;
}

export function checkinBeat(input: DirectorInput, c: Checkin): Beat {
  return {
    id: `checkin:${c.id}`,
    kind: 'checkin',
    text: fillVars(c.prompt, baseVars(input)),
    expression: 'happy',
    checkinId: c.id,
    choices: [...c.choices.map((ch) => ({ id: ch.id, label: fillVars(ch.label, baseVars(input)) })), { id: '_later', label: input.laterLabel }],
  };
}

function choose(input: DirectorInput, candidates: Candidate[]): Beat | null {
  const random = input.random ?? Math.random;
  const scored = candidates
    .map((c) => ({ c, score: c.priority + (c.relevance ?? 0) + (c.novelty ?? 0) - (c.repetition ?? 0) + random() * 12 }))
    .sort((a, b) => b.score - a.score);
  for (const { c } of scored) {
    const beat = c.build();
    if (beat) {
      if (c.big) input.session.bigBeats += 1;
      return beat;
    }
  }
  return null;
}

function reactionFor(input: DirectorInput, event: EngineEvent): Beat | null {
  switch (event.type) {
    case 'dose_taken':
      return speak(input, event.late ? 'dose_taken_late' : event.remaining === 0 ? 'all_doses_done' : 'dose_taken', { med: event.med });
    case 'water': {
      const glasses = Math.floor(event.after / event.glassMl);
      const goal = Math.round(event.goal / event.glassMl);
      const crossed = (mark: number) => event.before < mark && event.after >= mark;
      const e: PersonalityEvent = crossed(event.goal) ? 'water_goal'
        : event.after > event.goal ? 'water_over'
        : goal - glasses === 1 ? 'water_almost'
        : crossed(event.goal / 2) ? 'water_half'
        : 'water_logged';
      return speak(input, e, { glasses, goal, left: Math.max(0, goal - glasses) });
    }
    case 'mood':
      return speak(input, event.score <= 2 ? 'mood_low' : event.score === 3 ? 'mood_neutral' : 'mood_high');
    case 'workout_done':
      return speak(input, 'workout_done');
    case 'personal_best':
      return speak(input, 'personal_best', { weight: event.weight, unit: event.unit });
    case 'streak':
      return speak(input, 'streak_milestone', { streak: event.days }, 'streak');
    case 'weather':
      return speak(input, `weather_${event.condition}`, {}, 'weather');
    default:
      return null;
  }
}

function greeting(input: DirectorInput): Beat | null {
  const tod = timeOfDay(input.now);
  const e: PersonalityEvent = tod === 'late' ? 'greeting_night'
    : tod === 'evening' ? 'greeting_evening'
    : tod === 'afternoon' ? 'greeting_afternoon'
    : 'greeting_morning';
  return speak(input, e);
}

function levelUpBeats(input: DirectorInput, outcome: Outcome): Beat[] {
  const { state } = input;
  if (outcome.levelAfter <= state.levelSeen) return [];
  state.levelSeen = outcome.levelAfter;
  const level = outcome.levelAfter;
  const beats: Beat[] = [];
  const up = speak(input, 'level_up', { level, levelName: input.levelNames[level - 1] ?? '' }, 'level_up');
  if (up) beats.push(up);
  if (level === UNLOCK.memoryBook) {
    const b = speak(input, 'memory_intro');
    if (b) beats.push(b);
  }
  if (level === UNLOCK.petNames) {
    const b = speak(input, 'pet_name_ask');
    if (b) beats.push(b);
  }
  return beats;
}

/**
 * Turns an event into what she says: one or more beats, shown one at a time.
 * Mutates state (recent lines, told happenings, recalled memories).
 */
export function direct(input: DirectorInput, event: EngineEvent, outcome: Outcome): Beat[] {
  const { state, content, now, session } = input;
  const beats: Beat[] = [];
  const push = (b: Beat | null) => b && beats.push(b);

  if (event.type === 'app_open') {
    const primary: Candidate[] = [{ priority: 50, build: () => greeting(input) }];
    const birthdayId = `birthday:${now.getFullYear()}`;
    if (isBirthday(content, now) && !state.chaptersSeen.includes(birthdayId)) {
      primary.push({ priority: 95, build: () => { state.chaptersSeen.push(birthdayId); return speak(input, 'birthday_hers'); } });
    }
    if ((outcome.gapHours ?? 0) >= 36) primary.push({ priority: 90, big: true, build: () => speak(input, 'return_after_gap', { days: Math.round((outcome.gapHours ?? 0) / 24) }, 'return') });
    // Care override: if she's worried about you, that comes before small talk.
    if (state.concern >= 0.5) primary.push({ priority: 85, relevance: state.concern * 10, build: () => speak(input, 'care_checkin', {}, 'care') });
    push(choose(input, primary));
    beats.push(...levelUpBeats(input, outcome));
    // Then something from her life, if she has anything to share.
    const story = storyCandidates(input);
    if (story.length) push(choose(input, story));
    return beats;
  }

  if (event.type === 'tap') {
    session.taps += 1;
    const quick = now.getTime() - session.lastTapAt < 4000;
    session.lastTapAt = now.getTime();
    const fatigue = session.taps > 6 || quick ? 40 : 0;
    const candidates: Candidate[] = [{ priority: 45, build: () => speak(input, 'tap') }];
    candidates.push(...storyCandidates(input).map((c) => ({ ...c, repetition: (c.repetition ?? 0) + fatigue })));
    push(choose(input, candidates));
    beats.push(...levelUpBeats(input, outcome));
    return beats;
  }

  push(reactionFor(input, event));
  if (outcome.streakMilestone) push(speak(input, 'streak_milestone', { streak: outcome.streakMilestone }, 'streak'));
  beats.push(...levelUpBeats(input, outcome));
  return beats;
}

/** Her reply to a check-in answer, applying what she learned. */
export function answerCheckin(input: DirectorInput, checkinId: string, choiceId: string): Beat | null {
  const { state, content, now } = input;
  state.lastCheckinDate = dayKey(now);
  if (choiceId === '_later') return speak(input, 'checkin_skip', {}, 'reply');
  const c = content.checkins.find((x) => x.id === checkinId);
  const choice = c?.choices.find((x) => x.id === choiceId);
  if (!c || !choice) return null;
  state.checkinsDone.push(c.id);
  const fx = choice.effects;
  if (fx?.fact) state.facts[fx.fact.key] = { key: fx.fact.key, value: fx.fact.value, at: now.toISOString() };
  if (fx?.memory) addCustomMemory(state, fx.memory.kind, fx.memory.text, fx.memory.recall, now);
  if (fx?.warmth) state.mood.warmth = Math.min(1, state.mood.warmth + fx.warmth);
  if (fx?.concern) state.concern = Math.min(1, Math.max(0, state.concern + fx.concern));
  return { id: `reply:${c.id}:${choice.id}`, kind: 'reply', text: fillVars(choice.reply, baseVars(input)), expression: 'happy' };
}
