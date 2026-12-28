import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectLocale, getLocale, localize, setLocale, t } from '../../src/core/i18n.ts';
import { recommendedLessonId } from '../../src/core/path.ts';
import { startSession } from '../../src/core/session.ts';
import { openStore } from '../../src/core/store.ts';
import { lesson, seeded } from '../fixtures/lesson.ts';

test('recommended lesson is the first one never completed', () => {
  const lessons = [lesson({ id: 'b', order: 2 }), lesson({ id: 'a', order: 1 })];
  const done = (lessonId: string) => ({ lessonId, completedAt: '2026-01-01T00:00:00Z', timesCompleted: 1, lastMistakes: 0 });
  assert.equal(recommendedLessonId(lessons, []), 'a');
  assert.equal(recommendedLessonId(lessons, [done('a')]), 'b');
  assert.equal(recommendedLessonId(lessons, [done('b')]), 'a');
  assert.equal(recommendedLessonId(lessons, [done('a'), done('b')]), null);
  assert.equal(recommendedLessonId([], []), null);
});

test('memory fallback: settings, progress and sessions', async () => {
  const store = await openStore(); // Node has no IndexedDB
  assert.equal(store.persistent, false);
  assert.deepEqual(await store.getSettings(), { locale: null, showRomanization: true });
  await store.saveSettings({ locale: 'ja' });
  assert.deepEqual(await store.saveSettings({ showRomanization: false }), { locale: 'ja', showRomanization: false });
  assert.equal((await store.saveSettings({ locale: null })).locale, null);

  await store.completeLesson('lesson-01', 2);
  const second = await store.completeLesson('lesson-01', 1);
  assert.equal(second.timesCompleted, 2);
  assert.equal(second.lastMistakes, 1);
  assert.ok(second.completedAt);
  assert.deepEqual(await store.getAllProgress(), [second]);

  const state = startSession(lesson(), seeded(1));
  await store.saveSession(state);
  const read = await store.getSession('lesson-01');
  assert.deepEqual(read, state);
  read!.queue.length = 0; // callers cannot change stored data
  assert.deepEqual(await store.getSession('lesson-01'), state);
  await store.clearSession('lesson-01');
  assert.equal(await store.getSession('lesson-01'), null);
});

test('opening never throws when IndexedDB is blocked', async () => {
  const globals = globalThis as { indexedDB?: unknown };
  globals.indexedDB = { open: () => { throw new Error('SecurityError'); } };
  try {
    const store = await openStore();
    assert.equal(store.persistent, false);
  } finally {
    delete globals.indexedDB;
  }
});

test('locale detection', () => {
  assert.equal(detectLocale(['ja-JP']), 'ja');
  assert.equal(detectLocale(['ja']), 'ja');
  assert.equal(detectLocale(['de-AT', 'ja']), 'de');
  assert.equal(detectLocale(['en-US', 'ja']), 'ja');
  assert.equal(detectLocale(['en-US']), 'de');
  assert.equal(detectLocale([]), 'de');
});

test('texts by key, with placeholders and fallbacks', () => {
  setLocale('ja');
  assert.equal(getLocale(), 'ja');
  assert.equal(t('common.pageTitle', { title: 'X' }), 'X – Pasa Lao');
  assert.equal(t('common.navSettings'), '設定');
  assert.equal(t('path.lessonPrefix', { number: 2 }), 'レッスン2：');
  assert.equal(t('common.missing'), 'common.missing');
  assert.equal(t('nothing'), 'nothing');
  assert.equal(t('common.toString'), 'common.toString');
  assert.equal(localize({ de: 'Haus', ja: '家' }), '家');
  setLocale('de');
  assert.equal(t('common.pageTitle'), '{title} – Pasa Lao');
  assert.equal(t('common.navSettings'), 'Einstellungen');
  assert.equal(localize({ de: 'Haus', ja: '家' }), 'Haus');
});
