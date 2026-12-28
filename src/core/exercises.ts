import { choiceParts, isBlockedDistractor, lettersConflict, pairOption, wordsConflict, type ChoiceMode } from './options.ts';
import type { Exercise, Lesson, Letter, Sentence, SentenceToken, Word } from './types.ts';

const TARGET = 12;
const MAX_BUILD = 4;
const PAIR_SIZE = 5;
const MAX_DISTRACTORS = 2;

type Random = () => number;
type Tiered = { tier: number; exercise: Exercise };

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

// Returns null if the lesson cannot offer at least two distractors.
function choice<T extends Word | Letter>(
  lesson: Lesson,
  mode: ChoiceMode,
  item: T,
  pool: readonly T[],
  conflicts: (a: T, b: T) => boolean,
  random: Random,
): Exercise | null {
  let candidates = shuffle(pool, random);
  if ('kind' in item) {
    // Prefer letters of the same kind as distractors (stable sort keeps the shuffle).
    const kind = (item as Letter).kind;
    candidates = candidates.sort((a, b) => Number((b as Letter).kind === kind) - Number((a as Letter).kind === kind));
  }
  const chosen: T[] = [item];
  for (const candidate of candidates) {
    if (chosen.length === 4) break;
    if (chosen.every((other) => !conflicts(other, candidate))) chosen.push(candidate);
  }
  if (chosen.length < 3) return null;
  const type = 'kind' in item ? 'letter' : 'word';
  return {
    kind: 'choice',
    id: `${lesson.id}:choice:${item.id}:${mode}`,
    item: { type, id: item.id },
    mode,
    prompt: choiceParts(mode, item).prompt,
    options: shuffle(chosen, random).map((entry) => choiceParts(mode, entry).option),
    correctOptionId: item.id,
  };
}

// Splits words into groups without two words that could both match the same card.
function pairGroups(words: readonly Word[], count: number): Word[][] {
  const groups: Word[][] = Array.from({ length: count }, () => []);
  const size = Math.min(PAIR_SIZE, Math.ceil(words.length / Math.max(count, 1)));
  for (const word of words) {
    const open = groups
      .filter((group) => group.length < size && group.every((other) => !wordsConflict(other, word)))
      .sort((a, b) => a.length - b.length)[0];
    open?.push(word);
  }
  return groups.filter((group) => group.length >= 2);
}

function sharesMeaning(a: SentenceToken, b: SentenceToken): boolean {
  const norm = (text: string): string => text.normalize('NFC').trim().toLowerCase();
  return (
    norm(a.lao) === norm(b.lao) ||
    norm(a.romanization) === norm(b.romanization) ||
    norm(a.gloss.de) === norm(b.gloss.de) ||
    norm(a.gloss.ja) === norm(b.gloss.ja)
  );
}

function buildExercise(lesson: Lesson, sentence: Sentence, random: Random): Exercise {
  // Tokens of the other register version could form a second acceptable answer, so they are excluded.
  const counterparts = lesson.sentences.filter(
    (other) => other.id === sentence.counterpartId || other.counterpartId === sentence.id,
  );
  const forbidden = [sentence, ...counterparts].flatMap((entry) => entry.tokens);
  const distractors: SentenceToken[] = [];
  // Tokens of the opposite register (e.g. the other word for "you") would also be arguable answers.
  const opposite = sentence.register === 'polite' ? 'casual' : sentence.register === 'casual' ? 'polite' : null;
  const sources = lesson.sentences.filter((other) => other.register !== opposite);
  for (const token of shuffle(sources.flatMap((entry) => entry.tokens), random)) {
    if (distractors.length === MAX_DISTRACTORS) break;
    if (isBlockedDistractor(sentence, token)) continue;
    if ([...forbidden, ...distractors].every((other) => !sharesMeaning(other, token))) distractors.push(token);
  }
  const solution = sentence.tokens.map((token) => token.lao);
  const alternatives = sentence.alternatives ?? [];
  let bank = shuffle(
    [...sentence.tokens, ...distractors].map((token, i) => ({ id: `${sentence.id}:t${i}`, token })),
    random,
  );
  // Do not show an answer already in order.
  const givesAwayAnswer = (): boolean =>
    [solution, ...alternatives].some((accepted) => accepted.every((lao, i) => bank[i]?.token.lao === lao));
  for (let i = 1; i < bank.length && givesAwayAnswer(); i++) bank = [...bank.slice(1), bank[0]!];
  return {
    kind: 'build',
    id: `${lesson.id}:build:${sentence.id}`,
    item: { type: 'sentence', id: sentence.id },
    meaning: sentence.meaning,
    register: sentence.register,
    bank,
    solution,
    alternatives,
  };
}

export function createExercises(lesson: Lesson, random: Random = Math.random): Exercise[] {
  const result: Tiered[] = [];
  const add = (tier: number, exercise: Exercise | null): boolean => {
    if (exercise) result.push({ tier, exercise });
    return exercise !== null;
  };
  // Alternate between recognising (tier 0) and producing (tier 2), starting at a random one.
  let turn = random() < 0.5 ? 0 : 1;
  const wordChoice = (word: Word, forced?: ChoiceMode): boolean => {
    const mode: ChoiceMode = forced ?? (turn++ % 2 === 0 ? 'lao-to-meaning' : 'meaning-to-lao');
    return add(mode === 'lao-to-meaning' ? 0 : 2, choice(lesson, mode, word, lesson.words, wordsConflict, random));
  };

  for (const letter of shuffle(lesson.letters, random)) {
    const mode: ChoiceMode = turn++ % 2 === 0 ? 'letter-to-sound' : 'sound-to-letter';
    add(mode === 'letter-to-sound' ? 0 : 2, choice(lesson, mode, letter, lesson.letters, lettersConflict, random));
  }

  for (const sentence of shuffle(lesson.sentences, random).slice(0, MAX_BUILD)) {
    add(3, buildExercise(lesson, sentence, random));
  }

  // One pairs exercise, or two if single questions for the remaining words would make the lesson too long.
  const words = shuffle(lesson.words, random);
  const fixed = result.length;
  let groups = pairGroups(words, 1);
  const length = (candidate: Word[][]): number => fixed + candidate.length + words.length - candidate.flat().length;
  if (length(groups) > TARGET + 1) groups = pairGroups(words, 2);

  groups.forEach((group, i) => {
    add(1, {
      kind: 'pairs',
      id: `${lesson.id}:pairs:${i}`,
      items: group.map((word) => ({ type: 'word', id: word.id })),
      pairs: group.map(pairOption),
    });
  });

  const paired = new Set(groups.flat());
  for (const word of words) {
    if (!paired.has(word)) wordChoice(word);
  }
  // Fill up with single questions about paired words.
  for (const word of shuffle([...paired], random)) {
    if (result.length >= TARGET) break;
    wordChoice(word);
  }

  return shuffle(result, random)
    .sort((a, b) => a.tier - b.tier)
    .map((entry) => entry.exercise);
}
