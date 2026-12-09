import type { PersonalityId } from '@/personality/types';

import type { Expression } from './Character';

/**
 * Character art: transparent WebP, 600x760, faces lined up at the same spot (see scripts/art).
 * Any personality or expression left out falls back to the built-in vector drawing,
 * and a missing expression falls back to that personality's neutral image.
 */
export const characterArt: Partial<Record<PersonalityId, Partial<Record<Expression, number>>>> = {
  tsundere: {
    neutral: require('../../assets/characters/tsundere/neutral.webp'),
    happy: require('../../assets/characters/tsundere/happy.webp'),
    flustered: require('../../assets/characters/tsundere/flustered.webp'),
    worried: require('../../assets/characters/tsundere/worried.webp'),
    proud: require('../../assets/characters/tsundere/proud.webp'),
  },
  kuudere: {
    neutral: require('../../assets/characters/kuudere/neutral.webp'),
    happy: require('../../assets/characters/kuudere/happy.webp'),
    flustered: require('../../assets/characters/kuudere/flustered.webp'),
    worried: require('../../assets/characters/kuudere/worried.webp'),
    proud: require('../../assets/characters/kuudere/proud.webp'),
  },
  deredere: {
    neutral: require('../../assets/characters/deredere/neutral.webp'),
    happy: require('../../assets/characters/deredere/happy.webp'),
    flustered: require('../../assets/characters/deredere/flustered.webp'),
    worried: require('../../assets/characters/deredere/worried.webp'),
    proud: require('../../assets/characters/deredere/proud.webp'),
  },
};
