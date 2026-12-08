import type { SupportedLanguage } from '@/i18n';
import type { CharacterContent } from '@/engine/types';
import type { PersonalityId } from '@/personality/types';

import enDeredere from './en/deredere.json';
import enKuudere from './en/kuudere.json';
import enTsundere from './en/tsundere.json';

// Her life: routine, happenings, check-ins and memories. Add a language like the line banks.
const content: Record<SupportedLanguage, Record<PersonalityId, CharacterContent>> = {
  en: {
    tsundere: enTsundere as CharacterContent,
    kuudere: enKuudere as CharacterContent,
    deredere: enDeredere as CharacterContent,
  },
};

export function getContent(language: SupportedLanguage, personality: PersonalityId): CharacterContent {
  return (content[language] ?? content.en)[personality];
}
