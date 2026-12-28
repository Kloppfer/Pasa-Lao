import assert from 'node:assert/strict';
import { test } from 'node:test';
import { splitLao } from '../../src/ui/lao-text.ts';
import { parseRoute, routeHash, type Route } from '../../src/ui/routes.ts';

test('routes survive the way through the address bar', () => {
  const routes: Route[] = [
    { name: 'path' },
    { name: 'settings' },
    { name: 'lesson', lessonId: 'lesson-01' },
    { name: 'practice', lessonId: 'a/b ü' },
    { name: 'done', lessonId: 'lesson-01' },
  ];
  for (const route of routes) assert.deepEqual(parseRoute(routeHash(route)), route);
});

test('unknown or broken addresses lead to the path', () => {
  for (const hash of ['', '#', '#/', '#/nope', '#/lesson', '#/lesson/', '#/lesson/a/b', '#/lesson/a/done/x', '#/lesson/%E0', '#/settings/x']) {
    assert.deepEqual(parseRoute(hash), { name: 'path' }, hash);
  }
});

test('Lao passages are separated from the surrounding text', () => {
  assert.deepEqual(splitLao('Fragen mit ບໍ່ „nicht“'), [
    { text: 'Fragen mit ', lao: false },
    { text: 'ບໍ່', lao: true },
    { text: ' „nicht“', lao: false },
  ]);
  assert.deepEqual(splitLao('ບໍで質問する').map((part) => part.lao), [true, false]);
  assert.deepEqual(splitLao('◌າ'), [{ text: '◌າ', lao: true }]);
  assert.deepEqual(splitLao('Hallo'), [{ text: 'Hallo', lao: false }]);
  assert.deepEqual(splitLao(''), []);
});
