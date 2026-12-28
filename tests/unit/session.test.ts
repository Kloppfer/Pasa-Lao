import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resumeSession } from '../../src/core/resume.ts';
import { startSession, submitAnswer } from '../../src/core/session.ts';
import type { Answer, Exercise, SessionState } from '../../src/core/types.ts';
import { lesson, seeded, token } from '../fixtures/lesson.ts';

function right(exercise: Exercise): Answer {
  if (exercise.kind === 'choice') return { kind: 'choice', optionId: exercise.correctOptionId };
  if (exercise.kind === 'pairs') return { kind: 'pairs', mistakes: 0 };
  const free = [...exercise.bank];
  return {
    kind: 'build',
    bankIds: exercise.solution.map((lao) => free.splice(free.findIndex((e) => e.token.lao === lao), 1)[0]!.id),
  };
}

function wrong(exercise: Exercise): Answer {
  if (exercise.kind === 'choice') {
    return { kind: 'choice', optionId: exercise.options.find((o) => o.id !== exercise.correctOptionId)!.id };
  }
  return { kind: 'build', bankIds: [] };
}

function advance(state: SessionState, kind: Exercise['kind']): SessionState {
  while (state.queue[0]!.kind !== kind) state = submitAnswer(state, right(state.queue[0]!)).state;
  return state;
}

test('a session with only correct answers finishes', () => {
  let state = startSession(lesson(), seeded(1));
  assert.equal(state.total, state.queue.length);
  while (!state.finished) state = submitAnswer(state, right(state.queue[0]!)).state;
  assert.equal(state.solved, state.total);
  assert.equal(state.mistakes, 0);
  assert.throws(() => submitAnswer(state, { kind: 'pairs', mistakes: 0 }), Error);
});

test('a wrong answer moves to the end and the input stays unchanged', () => {
  const state = startSession(lesson(), seeded(2));
  const before = structuredClone(state);
  const first = state.queue[0]!;
  const result = submitAnswer(state, wrong(first));
  assert.equal(result.correct, false);
  assert.equal(result.solution.id, first.id);
  assert.equal(result.state.queue.at(-1)!.id, first.id);
  assert.equal(result.state.queue.length, state.queue.length);
  assert.equal(result.state.solved, 0);
  assert.equal(result.state.mistakes, 1);
  assert.deepEqual(state, before);
  let next = result.state;
  while (!next.finished) next = submitAnswer(next, right(next.queue[0]!)).state;
  assert.equal(next.solved, next.total);
  assert.equal(next.mistakes, 1);
});

test('pairs are always solved and their mistakes are counted', () => {
  const state = advance(startSession(lesson(), seeded(3)), 'pairs');
  const result = submitAnswer(state, { kind: 'pairs', mistakes: 3 });
  assert.equal(result.correct, true);
  assert.equal(result.state.mistakes, state.mistakes + 3);
  assert.equal(result.state.solved, state.solved + 1);
});

test('equal sentence tokens are interchangeable', () => {
  const source = lesson();
  let state = advance(startSession(source, seeded(4)), 'build');
  while (state.queue[0]!.kind === 'build' && state.queue[0]!.item.id !== 's-3') {
    state = submitAnswer(state, right(state.queue[0]!)).state;
  }
  const exercise = state.queue[0]!;
  assert.ok(exercise.kind === 'build');
  const [a, b] = exercise.bank.filter((e) => e.token.lao === token('c').lao);
  const d = exercise.bank.find((e) => e.token.lao === token('d').lao)!;
  assert.equal(submitAnswer(state, { kind: 'build', bankIds: [a!.id, d.id, b!.id] }).correct, true);
  assert.equal(submitAnswer(state, { kind: 'build', bankIds: [b!.id, d.id, a!.id] }).correct, true);
  assert.equal(submitAnswer(state, { kind: 'build', bankIds: [d.id, a!.id, b!.id] }).correct, false);
  assert.throws(() => submitAnswer(state, { kind: 'build', bankIds: [a!.id, d.id, a!.id] }), Error);
  assert.throws(() => submitAnswer(state, { kind: 'build', bankIds: ['nope'] }), Error);
});

test('alternatives count as correct, also when shorter', () => {
  const source = lesson();
  source.sentences = [{ ...source.sentences[2]!, tokens: ['c', 'd', 'g'].map(token), alternatives: [[token('d').lao, token('g').lao]] }];
  const state = advance(startSession(source, seeded(4)), 'build');
  const exercise = state.queue[0]!;
  assert.ok(exercise.kind === 'build');
  const pick = (...names: string[]): Answer => ({
    kind: 'build',
    bankIds: names.map((name) => exercise.bank.find((entry) => entry.token.romanization === name)!.id),
  });
  assert.equal(submitAnswer(state, pick('c', 'd', 'g')).correct, true);
  assert.equal(submitAnswer(state, pick('d', 'g')).correct, true);
  assert.equal(submitAnswer(state, pick('g', 'd')).correct, false);
  assert.equal(submitAnswer(state, pick('c', 'd')).correct, false);
});

test('a stored session is not resumed once the content forbids one of its exercises', () => {
  const source = lesson();
  const state = startSession(source, seeded(8));
  const build = state.queue.find((e) => e.kind === 'build')!;
  const extra = build.bank.find((entry) => !build.solution.includes(entry.token.lao))!;
  const change = (patch: object) =>
    lesson({ sentences: source.sentences.map((s) => (s.id === build.item.id ? { ...s, ...patch } : s)) });
  assert.equal(resumeSession(change({ blockedDistractors: [extra.token.lao] }), state), null);
  assert.equal(resumeSession(change({ alternatives: [[...build.solution].reverse()] }), state), null);
  const pairs = state.queue.find((e) => e.kind === 'pairs')!;
  const [a, b] = pairs.pairs;
  const words = source.words.map((w) => (w.id === a!.id ? { ...w, conflictsWith: [b!.id] } : w));
  assert.equal(resumeSession(lesson({ words }), state), null);
  const old = structuredClone(state) as { queue: object[] };
  old.queue.forEach((e) => delete (e as { alternatives?: unknown }).alternatives); // stored by an earlier version
  assert.equal(resumeSession(source, old), null);
});

test('answers that do not fit throw', () => {
  const state = advance(startSession(lesson(), seeded(5)), 'choice');
  assert.throws(() => submitAnswer(state, { kind: 'pairs', mistakes: 0 }), Error);
  assert.throws(() => submitAnswer(state, { kind: 'choice', optionId: 'nope' }), Error);
});

test('a stored session is resumed only while it fits the lesson', () => {
  for (let seed = 1; seed <= 50; seed++) {
    let state = startSession(lesson(), seeded(seed));
    state = submitAnswer(state, right(state.queue[0]!)).state;
    const stored = JSON.parse(JSON.stringify(state)) as SessionState;
    assert.deepEqual(resumeSession(lesson(), stored), stored);
  }
});

test('outdated or broken sessions are rejected without throwing', () => {
  const state = startSession(lesson(), seeded(6));
  const source = lesson();
  const renamed = lesson({ words: source.words.map((w) => ({ ...w, id: `${w.id}-new` })) });
  const edited = lesson({ words: source.words.map((w) => ({ ...w, lao: `${w.lao}x` })) });
  const noSentences = lesson({ sentences: [] });
  const changedSentences = lesson({ sentences: source.sentences.map((s) => ({ ...s, tokens: [token('z'), token('y')] })) });
  for (const changed of [renamed, edited, noSentences, changedSentences]) {
    assert.equal(resumeSession(changed, state), null);
  }
  assert.equal(resumeSession(lesson({ id: 'lesson-02' }), state), null);
  const broken = [null, undefined, 1, 'x', {}, { ...state, queue: null }, { ...state, queue: [null] },
    { ...state, queue: [{ kind: 'other', id: 'x' }] }, { ...state, queue: [{ kind: 'choice', id: 'x' }] },
    { ...state, total: 1 }, { ...state, queue: [], finished: true, solved: state.total }];
  for (const value of broken) assert.equal(resumeSession(source, value), null);
});
