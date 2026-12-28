// Decides whether a stored session still fits the lesson content.
import { choiceParts, isBlockedDistractor, pairOption, wordsConflict } from './options.ts';
import type { Exercise, Lesson, Letter, SessionState, Word } from './types.ts';

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
  );
}

// Content may have learned about a conflict after the session was stored.
function conflictFree(ids: readonly string[], lesson: Lesson): boolean {
  const words = lesson.words.filter((word) => ids.includes(word.id));
  return words.every((word, i) => words.slice(i + 1).every((other) => !wordsConflict(word, other)));
}

function fits(exercise: Exercise, lesson: Lesson): boolean {
  if (typeof exercise.id !== 'string') return false;
  switch (exercise.kind) {
    case 'choice': {
      const isLetterMode = exercise.mode === 'letter-to-sound' || exercise.mode === 'sound-to-letter';
      if (!isLetterMode && exercise.mode !== 'lao-to-meaning' && exercise.mode !== 'meaning-to-lao') return false;
      if (exercise.item.type !== (isLetterMode ? 'letter' : 'word')) return false;
      const pool: (Word | Letter)[] = isLetterMode ? lesson.letters : lesson.words;
      const find = (id: string): Word | Letter | undefined => pool.find((entry) => entry.id === id);
      const item = find(exercise.item.id);
      return (
        item !== undefined &&
        exercise.correctOptionId === item.id &&
        same(exercise.prompt, choiceParts(exercise.mode, item).prompt) &&
        exercise.options.some((option) => option.id === item.id) &&
        (isLetterMode || conflictFree(exercise.options.map((option) => option.id), lesson)) &&
        exercise.options.every((option) => {
          const entry = find(option.id);
          return entry !== undefined && same(option, choiceParts(exercise.mode, entry).option);
        })
      );
    }
    case 'pairs':
      return (
        exercise.pairs.length > 0 &&
        exercise.items.length === exercise.pairs.length &&
        conflictFree(exercise.pairs.map((pair) => pair.id), lesson) &&
        exercise.pairs.every((pair, i) => {
          const word = lesson.words.find((entry) => entry.id === pair.id);
          return word !== undefined && exercise.items[i]?.id === word.id && same(pair, pairOption(word));
        })
      );
    case 'build': {
      const sentence = lesson.sentences.find((entry) => entry.id === exercise.item.id);
      if (!sentence) return false;
      const tokens = lesson.sentences.flatMap((entry) => entry.tokens);
      return (
        same(exercise.meaning, sentence.meaning) &&
        exercise.register === sentence.register &&
        same(exercise.solution, sentence.tokens.map((token) => token.lao)) &&
        same(exercise.alternatives, sentence.alternatives ?? []) &&
        exercise.bank.every((entry) => !isBlockedDistractor(sentence, entry.token)) &&
        exercise.bank.every((entry) => typeof entry.id === 'string' && tokens.some((t) => same(t, entry.token))) &&
        // The sentence must still be buildable from the bank.
        sentence.tokens.every(
          (token) =>
            exercise.bank.filter((entry) => entry.token.lao === token.lao).length >=
            sentence.tokens.filter((other) => other.lao === token.lao).length,
        )
      );
    }
    default:
      return false;
  }
}

// Returns the stored session if it can be continued with this lesson, otherwise null. Never throws.
export function resumeSession(lesson: Lesson, saved: unknown): SessionState | null {
  try {
    const state = saved as SessionState;
    const count = (n: unknown): boolean => Number.isInteger(n) && (n as number) >= 0;
    const valid =
      state.lessonId === lesson.id &&
      state.finished === false &&
      count(state.total) &&
      count(state.solved) &&
      count(state.mistakes) &&
      state.queue.length > 0 &&
      state.solved + state.queue.length === state.total &&
      state.queue.every((exercise) => fits(exercise, lesson));
    return valid ? state : null;
  } catch {
    return null;
  }
}
