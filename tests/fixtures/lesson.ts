// Synthetic lesson for tests. The strings are not meant to be real Lao teaching material.
import type { Lesson, Letter, Sentence, SentenceToken, Word } from '../../src/core/types.ts';

const both = (name: string) => ({ de: `${name} de`, ja: `${name} ja` });

export function word(n: number): Word {
  return { id: `w-${n}`, lao: `ລ${n}`, romanization: `r${n}`, meaning: both(`word${n}`), register: 'neutral' };
}

export function letter(n: number, kind: Letter['kind'] = 'consonant'): Letter {
  return { id: `c-${n}`, lao: `ກ${n}`, kind, sound: `s${n}`, hint: both('hint'), exampleWordId: 'w-1' };
}

export function token(name: string): SentenceToken {
  return { lao: `ຕ-${name}`, romanization: name, gloss: both(name) };
}

export function sentence(id: string, names: string[], extra: Partial<Sentence> = {}): Sentence {
  return { id, tokens: names.map(token), meaning: both(id), register: 'neutral', ...extra };
}

export function lesson(overrides: Partial<Lesson> = {}): Lesson {
  return {
    id: 'lesson-01',
    order: 1,
    title: both('title'),
    description: both('description'),
    words: Array.from({ length: 10 }, (_, i) => word(i + 1)),
    letters: [letter(1), letter(2), letter(3), letter(4, 'vowel')],
    sentences: [
      sentence('s-1', ['a', 'b', 'polite'], { register: 'polite', counterpartId: 's-2' }),
      sentence('s-2', ['a', 'b', 'casual'], { register: 'casual', counterpartId: 's-1' }),
      sentence('s-3', ['c', 'd', 'c']),
      sentence('s-4', ['e', 'f']),
    ],
    grammar: { title: both('grammar'), body: both('body'), exampleSentenceIds: ['s-1'] },
    ...overrides,
  };
}

// Deterministic pseudo random numbers (mulberry32).
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
