import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isStrayTap } from '../../src/ui/taps.ts';

test('only taps shortly after a change are ignored, never the keyboard or a screen reader', () => {
  assert.equal(isStrayTap({ detail: 1, timeStamp: 1120 }, 1000), true);
  assert.equal(isStrayTap({ detail: 2, timeStamp: 1120 }, 1000), true);
  assert.equal(isStrayTap({ detail: 1, timeStamp: 990 }, 1000), true); // was waiting while the view changed
  assert.equal(isStrayTap({ detail: 1, timeStamp: 1400 }, 1000), false);
  assert.equal(isStrayTap({ detail: 0, timeStamp: 1001 }, 1000), false);
});
