// Shared contract between content, core logic and UI. Owned by the project lead.

export type Locale = 'de' | 'ja';
export type Localized = Record<Locale, string>;
export type Register = 'neutral' | 'polite' | 'casual';

export interface Word {
  id: string; // globally unique, e.g. "w-sabaidee"
  lao: string;
  romanization: string;
  meaning: Localized;
  register: Register;
  note?: Localized;
  audio?: string; // reserved for a later milestone
  conflictsWith?: string[]; // ids of words never offered together with this one in one exercise
}

export interface Letter {
  id: string; // globally unique, e.g. "c-so-sua"
  lao: string; // vowels use U+25CC as placeholder consonant
  kind: 'consonant' | 'vowel' | 'tone-mark';
  name?: { lao: string; romanization: string; meaning: Localized };
  sound: string; // romanized sound value
  hint: Localized;
  exampleWordId: string;
}

export interface SentenceToken {
  lao: string;
  romanization: string;
  gloss: Localized;
}

export interface Sentence {
  id: string; // globally unique, e.g. "s-how-are-you"
  tokens: SentenceToken[]; // in correct order, at least 2
  meaning: Localized;
  register: Register;
  counterpartId?: string; // same sentence in the other register
  alternatives?: string[][]; // further accepted answers, lao text per position, built from own tokens only
  blockedDistractors?: string[]; // lao tokens that would make another arguable answer possible
}

export interface GrammarNote {
  title: Localized;
  body: Localized;
  exampleSentenceIds: string[];
}

export interface Lesson {
  id: string; // "lesson-01"
  order: number;
  title: Localized;
  description: Localized;
  words: Word[];
  letters: Letter[];
  sentences: Sentence[];
  grammar: GrammarNote;
}

export type ItemRef = { type: 'word' | 'letter' | 'sentence'; id: string };

export interface ChoiceOption {
  id: string;
  lao?: string;
  romanization?: string;
  text?: Localized;
}

export type Exercise =
  | {
      kind: 'choice';
      id: string;
      item: ItemRef;
      mode: 'lao-to-meaning' | 'meaning-to-lao' | 'letter-to-sound' | 'sound-to-letter';
      prompt: ChoiceOption;
      options: ChoiceOption[]; // 3 or 4, no two options may both be correct
      correctOptionId: string;
    }
  | { kind: 'pairs'; id: string; items: ItemRef[]; pairs: ChoiceOption[] } // each has lao and text
  | {
      kind: 'build';
      id: string;
      item: ItemRef;
      meaning: Localized;
      register: Register;
      bank: { id: string; token: SentenceToken }[]; // shuffled, may include distractors
      solution: string[]; // lao text per position; equal tokens are interchangeable
      alternatives: string[][]; // further accepted answers, may be empty
    };

export type Answer =
  | { kind: 'choice'; optionId: string }
  | { kind: 'pairs'; mistakes: number } // submitted once all pairs are matched
  | { kind: 'build'; bankIds: string[] };

export interface SessionState {
  lessonId: string;
  queue: Exercise[]; // remaining; the first one is current
  total: number; // number of initial exercises
  solved: number; // initial exercises solved so far, including repeats
  mistakes: number;
  finished: boolean;
}

export interface LessonProgress {
  lessonId: string;
  completedAt?: string; // ISO 8601
  timesCompleted: number;
  lastMistakes: number;
}

export interface Settings {
  locale: Locale | null; // null: follow the system
  showRomanization: boolean;
}

export interface Store {
  readonly persistent: boolean; // false when only the memory fallback is available
  getSettings(): Promise<Settings>;
  saveSettings(patch: Partial<Settings>): Promise<Settings>;
  getAllProgress(): Promise<LessonProgress[]>;
  completeLesson(lessonId: string, mistakes: number): Promise<LessonProgress>;
  getSession(lessonId: string): Promise<SessionState | null>;
  saveSession(state: SessionState): Promise<void>;
  clearSession(lessonId: string): Promise<void>;
}
