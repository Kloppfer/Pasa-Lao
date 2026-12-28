import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons } from '../../src/core/content.ts';
import { createExercises } from '../../src/core/exercises.ts';
import { startSession, submitAnswer } from '../../src/core/session.ts';
import { lettersConflict, wordsConflict } from '../../src/core/options.ts';
import type { Exercise, Lesson } from '../../src/core/types.ts';
import { lesson, letter, seeded, sentence, token, word } from '../fixtures/lesson.ts';

const seeds = Array.from({ length: 200 }, (_, i) => i + 1);

function tier(exercise: Exercise): number {
  if (exercise.kind === 'pairs') return 1;
  if (exercise.kind === 'build') return 3;
  return exercise.mode === 'lao-to-meaning' || exercise.mode === 'letter-to-sound' ? 0 : 2;
}

function check(source: Lesson, exercises: Exercise[]): void {
  const words = new Map(source.words.map((w) => [w.id, w]));
  const letters = new Map(source.letters.map((l) => [l.id, l]));
  const covered = new Set<string>();
  assert.equal(new Set(exercises.map((e) => e.id)).size, exercises.length, 'unique ids');
  assert.deepEqual(exercises.map(tier), exercises.map(tier).sort(), 'easy exercises first');
  for (const exercise of exercises) {
    if (exercise.kind === 'choice') {
      covered.add(exercise.item.id);
      assert.ok(exercise.options.length >= 3 && exercise.options.length <= 4);
      assert.equal(exercise.correctOptionId, exercise.item.id);
      assert.equal(exercise.options.filter((o) => o.id === exercise.correctOptionId).length, 1);
      exercise.options.forEach((a, i) => {
        for (const b of exercise.options.slice(i + 1)) {
          if (exercise.item.type === 'word') assert.ok(!wordsConflict(words.get(a.id)!, words.get(b.id)!));
          else assert.ok(!lettersConflict(letters.get(a.id)!, letters.get(b.id)!));
        }
      });
    } else if (exercise.kind === 'pairs') {
      assert.ok(exercise.pairs.length >= 2 && exercise.pairs.length <= 5);
      exercise.pairs.forEach((pair, i) => {
        covered.add(pair.id);
        assert.ok(pair.lao && pair.text);
        for (const other of exercise.pairs.slice(i + 1)) assert.ok(!wordsConflict(words.get(pair.id)!, words.get(other.id)!));
      });
    } else {
      const available = exercise.bank.map((entry) => entry.token.lao);
      assert.notDeepEqual(available.slice(0, exercise.solution.length), exercise.solution);
      for (const lao of exercise.solution) {
        const at = available.indexOf(lao);
        assert.ok(at >= 0);
        available.splice(at, 1);
      }
    }
  }
  for (const item of [...source.words, ...source.letters]) assert.ok(covered.has(item.id), `${item.id} covered`);
}

test('about 12 exercises of all kinds, every word and letter covered', () => {
  const source = lesson();
  for (const seed of seeds) {
    const exercises = createExercises(source, seeded(seed));
    check(source, exercises);
    assert.ok(exercises.length >= 11 && exercises.length <= 13, `got ${exercises.length}`);
    assert.deepEqual(new Set(exercises.map((e) => e.kind)), new Set(['choice', 'pairs', 'build']));
  }
});

test('same seed gives the same exercises', () => {
  assert.deepEqual(createExercises(lesson(), seeded(7)), createExercises(lesson(), seeded(7)));
  assert.notDeepEqual(createExercises(lesson(), seeded(7)), createExercises(lesson(), seeded(8)));
});

test('words or letters with equal meaning, sound or Lao never meet', () => {
  const words = Array.from({ length: 8 }, (_, i) => word(i + 1));
  words[1] = { ...words[1]!, meaning: { de: words[0]!.meaning.de, ja: 'other' } };
  words[2] = { ...words[2]!, meaning: { de: 'other de', ja: words[0]!.meaning.ja } };
  words[3] = { ...words[3]!, romanization: words[0]!.romanization };
  words[4] = { ...words[4]!, lao: words[0]!.lao };
  const source = lesson({ words, letters: [letter(1), { ...letter(2), sound: 's1' }, letter(3), letter(4), letter(5)] });
  for (const seed of seeds) check(source, createExercises(source, seeded(seed)));
});

test('words marked as conflicting never meet, whichever of them carries the mark', () => {
  const words = Array.from({ length: 10 }, (_, i) => word(i + 1));
  words[2] = { ...words[2]!, conflictsWith: ['w-7'] };
  let checked = 0;
  for (const seed of seeds) {
    for (const exercise of createExercises(lesson({ words }), seeded(seed))) {
      if (exercise.kind === 'build') continue;
      const ids = (exercise.kind === 'pairs' ? exercise.pairs : exercise.options).map((entry) => entry.id);
      if (ids.includes('w-3') || ids.includes('w-7')) checked++;
      assert.ok(!(ids.includes('w-3') && ids.includes('w-7')), exercise.id);
    }
  }
  assert.ok(checked > 0);
});

test('blocked distractors stay out of the bank, alternatives are passed on and never given away', () => {
  const accepted = [[token('d').lao, token('c').lao]];
  const source = lesson();
  source.sentences[2] = sentence('s-3', ['c', 'd'], { blockedDistractors: [token('e').lao, token('a').lao], alternatives: accepted });
  let seen = 0;
  for (const seed of seeds) {
    for (const exercise of createExercises(source, seeded(seed))) {
      if (exercise.kind !== 'build') continue;
      if (exercise.item.id !== 's-3') {
        assert.deepEqual(exercise.alternatives, []);
        continue;
      }
      seen++;
      const bank = exercise.bank.map((entry) => entry.token.romanization);
      assert.ok(!bank.includes('e') && !bank.includes('a'), bank.join());
      assert.ok(!['c d', 'd c'].includes(bank.slice(0, 2).join(' ')), bank.join());
      assert.deepEqual(exercise.alternatives, accepted);
    }
  }
  assert.ok(seen > 0);
});

test('does not fail for small or unusual lessons', () => {
  const tiny = lesson({ words: [word(1)], letters: [letter(1), letter(2)], sentences: [sentence('s', ['a', 'b'])] });
  const exercises = createExercises(tiny, seeded(1));
  assert.deepEqual(exercises.map((e) => e.kind), ['build']);
  assert.deepEqual(createExercises(lesson({ words: [], letters: [], sentences: [] }), seeded(1)), []);
});

test('build distractors never come from the counterpart sentence', () => {
  for (const seed of seeds) {
    for (const exercise of createExercises(lesson(), seeded(seed))) {
      if (exercise.kind !== 'build' || exercise.item.id !== 's-1') continue;
      assert.ok(!exercise.bank.some((entry) => entry.token.romanization === 'casual'));
    }
  }
});

test('real content, if present', { skip: lessons.length === 0 && 'no lessons in content/lessons/' }, () => {
  for (const source of lessons) {
    for (const seed of seeds) {
      const exercises = createExercises(source, seeded(seed));
      check(source, exercises);
      assert.ok(exercises.length >= 10 && exercises.length <= 15, `${source.id}: ${exercises.length}`);
    }
  }
});

test('real sentences: every alternative is accepted, no blocked distractor and no conflicting words appear', () => {
  const accepted = new Set<string>();
  const expected = lessons.flatMap((source) => source.sentences.flatMap((s) => (s.alternatives ?? []).map((words) => `${s.id}: ${words.join(' ')}`)));
  for (const source of lessons) {
    for (const seed of seeds) {
      const state = startSession(source, seeded(seed));
      for (const exercise of state.queue) {
        if (exercise.kind !== 'build') {
          const ids = (exercise.kind === 'pairs' ? exercise.pairs : exercise.options).map((entry) => entry.id);
          for (const w of source.words.filter((entry) => ids.includes(entry.id))) {
            assert.ok(!w.conflictsWith?.some((id) => ids.includes(id)), `${exercise.id}: ${w.id}`);
          }
          continue;
        }
        const current = source.sentences.find((s) => s.id === exercise.item.id)!;
        assert.ok(!exercise.bank.some((entry) => current.blockedDistractors?.includes(entry.token.lao)), exercise.id);
        for (const words of current.alternatives ?? []) {
          const free: typeof exercise.bank = [...exercise.bank];
          const bankIds: string[] = words.map((lao: string) => free.splice(free.findIndex((entry) => entry.token.lao === lao), 1)[0]!.id);
          assert.equal(submitAnswer({ ...state, queue: [exercise] }, { kind: 'build', bankIds }).correct, true);
          accepted.add(`${current.id}: ${words.join(' ')}`);
        }
      }
    }
  }
  assert.deepEqual([...accepted].sort(), expected.sort());
});

test('sentence banks never offer tokens that only occur in the opposite register', () => {
  for (const source of lessons) {
    for (const seed of seeds) {
      for (const exercise of createExercises(source, seeded(seed))) {
        if (exercise.kind !== 'build' || exercise.register === 'neutral') continue;
        const allowed = new Set(
          source.sentences
            .filter((s) => s.register === 'neutral' || s.register === exercise.register)
            .flatMap((s) => s.tokens.map((t) => t.lao)),
        );
        assert.ok(exercise.bank.every((entry) => allowed.has(entry.token.lao)), exercise.id);
      }
    }
  }
});
