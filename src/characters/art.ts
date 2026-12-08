import type { PersonalityId } from '@/personality/types';

import type { Expression } from './Character';

/**
 * Real character art. Drop PNGs (transparent background, about 600x760, bust framing)
 * into assets/characters/<personality>/<expression>.png and register them here, e.g.
 *
 *   tsundere: { neutral: require('../../assets/characters/tsundere/neutral.png') },
 *
 * Any personality or expression left out falls back to the built-in vector drawing,
 * and a missing expression falls back to that personality's neutral image.
 */
export const characterArt: Partial<Record<PersonalityId, Partial<Record<Expression, number /* require('...png') */>>>> = {};
