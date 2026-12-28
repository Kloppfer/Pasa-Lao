// Builds answer options from lesson items and decides when two of them would both be correct.
import type { ChoiceOption, Letter, Sentence, SentenceToken, Word } from './types.ts';

export type ChoiceMode = 'lao-to-meaning' | 'meaning-to-lao' | 'letter-to-sound' | 'sound-to-letter';

const norm = (text: string): string => text.normalize('NFC').trim().toLowerCase();

export function wordsConflict(a: Word, b: Word): boolean {
  return (
    (a.conflictsWith?.includes(b.id) ?? false) ||
    (b.conflictsWith?.includes(a.id) ?? false) ||
    norm(a.lao) === norm(b.lao) ||
    norm(a.romanization) === norm(b.romanization) ||
    norm(a.meaning.de) === norm(b.meaning.de) ||
    norm(a.meaning.ja) === norm(b.meaning.ja)
  );
}

// Tokens the lesson content excludes, because they would allow another arguable answer.
export function isBlockedDistractor(sentence: Sentence, token: SentenceToken): boolean {
  return sentence.blockedDistractors?.some((lao) => norm(lao) === norm(token.lao)) ?? false;
}

export function lettersConflict(a: Letter, b: Letter): boolean {
  return norm(a.lao) === norm(b.lao) || norm(a.sound) === norm(b.sound);
}

export function choiceParts(
  mode: ChoiceMode,
  item: Word | Letter,
): { prompt: ChoiceOption; option: ChoiceOption } {
  const { id, lao } = item;
  switch (mode) {
    case 'lao-to-meaning': {
      const word = item as Word;
      return { prompt: { id, lao, romanization: word.romanization }, option: { id, text: word.meaning } };
    }
    case 'meaning-to-lao': {
      const word = item as Word;
      return { prompt: { id, text: word.meaning }, option: { id, lao, romanization: word.romanization } };
    }
    case 'letter-to-sound':
      return { prompt: { id, lao }, option: { id, romanization: (item as Letter).sound } };
    case 'sound-to-letter':
      return { prompt: { id, romanization: (item as Letter).sound }, option: { id, lao } };
  }
}

export function pairOption(word: Word): ChoiceOption {
  return { id: word.id, lao: word.lao, romanization: word.romanization, text: word.meaning };
}
