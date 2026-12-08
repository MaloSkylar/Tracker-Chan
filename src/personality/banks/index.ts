import type { SupportedLanguage } from '@/i18n';
import type { Bank, PersonalityId } from '../types';

import enDeredere from './en/deredere.json';
import enKuudere from './en/kuudere.json';
import enTsundere from './en/tsundere.json';

// Add a language by importing its three bank files and adding a key here.
const banks: Record<SupportedLanguage, Record<PersonalityId, Bank>> = {
  en: {
    tsundere: enTsundere as Bank,
    kuudere: enKuudere as Bank,
    deredere: enDeredere as Bank,
  },
};

export function getBank(language: SupportedLanguage, personality: PersonalityId): Bank {
  return (banks[language] ?? banks.en)[personality];
}
