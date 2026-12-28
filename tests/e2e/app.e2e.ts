// The learner's way through the app, against dist/ and dist-single/.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { Browser, BrowserContext, Locator, Page } from 'playwright';
import { startServer } from '../../scripts/serve.mjs';
import { loadPlaywright, root } from '../../scripts/tools.mjs';
import { lessons } from '../../src/core/content.ts';
import type { Locale } from '../../src/core/types.ts';
import { answer, currentKind, exerciseId, noSidewaysScroll, proceed, settled, tap, type Kind } from './driver.ts';

const lesson = lessons[0]!;
const second = lessons[1]!;
let browser: Browser;
let server: Server;
let url: string;

before(async () => {
  ({ server, url } = await startServer());
  browser = await loadPlaywright().chromium.launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function open(locale: Locale = 'de', width = 390, height = width === 320 ? 568 : 844): Promise<{ page: Page; context: BrowserContext; problems: string[] }> {
  const context = await browser.newContext({
    locale: locale === 'de' ? 'de-DE' : 'ja-JP',
    viewport: { width, height },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('request', (request) => /^https?:/.test(request.url()) && !request.url().startsWith(url) && problems.push(`foreign: ${request.url()}`));
  await page.goto(url);
  await page.locator('h1').waitFor();
  return { page, context, problems };
}

const openLesson = async (page: Page, id: string): Promise<void> => {
  await tap(page.locator(`[data-lesson="${id}"] a`));
  await page.locator('.intro').waitFor();
};
const start = async (page: Page): Promise<void> => {
  await tap(page.locator('.action-bar .primary'));
  await page.locator('.practice').waitFor();
};
const hasFocus = (page: Page, selector: string): Promise<boolean> =>
  page.locator(selector).evaluate((element) => element === document.activeElement);

for (const locale of ['de', 'ja'] as const) {
  test(`a whole lesson in ${locale}, with one wrong answer per kind, at 320 px`, async () => {
    const { page, context, problems } = await open(locale, 320);
    assert.equal(await page.locator('html').getAttribute('lang'), locale);
    assert.equal(await page.locator('.lesson-next').getAttribute('data-lesson'), lesson.id);
    await noSidewaysScroll(page, 'path');
    await openLesson(page, lesson.id);
    await noSidewaysScroll(page, 'intro');
    await start(page);

    const failed = new Map<Kind, string>();
    const seen: string[] = [];
    do {
      const kind = await currentKind(page);
      const id = await exerciseId(page);
      seen.push(id);
      const right = failed.has(kind);
      if (!right) failed.set(kind, id);
      await noSidewaysScroll(page, id);
      await answer(page, lesson, locale, right);
      await noSidewaysScroll(page, `${id} feedback`);
      const wrong = !right && kind !== 'pairs';
      assert.equal(await page.locator('.feedback-wrong').count(), wrong ? 1 : 0);
      if (wrong) assert.ok(await page.locator('.feedback-text .lao').count(), 'solution is shown');
      assert.ok(await hasFocus(page, '.feedback .button'));
    } while (await proceed(page));
    assert.deepEqual([...failed.keys()].sort(), ['build', 'choice', 'pairs']);
    for (const kind of ['choice', 'build'] as const) {
      assert.equal(seen.filter((id) => id === failed.get(kind)).length, 2, `${kind} comes back`);
    }
    assert.match(await page.locator('.lead').innerText(), /3/);
    await noSidewaysScroll(page, 'done');

    await tap(page.locator('.done a[href="#/"]'));
    await page.locator('.path').waitFor();
    await page.reload();
    await page.locator('.path').waitFor();
    assert.equal(await page.locator('.status-done').count(), 1);
    assert.equal(await page.locator('.lesson-next').getAttribute('data-lesson'), second.id);
    assert.equal(await page.locator('.status-started').count(), 0);
    await tap(page.locator('.nav-link').nth(1));
    await page.locator('.settings').waitFor();
    await noSidewaysScroll(page, 'settings');
    assert.deepEqual(problems, []);
    await context.close();
  });
}

test('the second lesson can be played through, too', async () => {
  const { page, context, problems } = await open('ja');
  await openLesson(page, second.id);
  await start(page);
  do await answer(page, second, 'ja');
  while (await proceed(page));
  assert.deepEqual(problems, []);
  await context.close();
});

test('a started lesson asks: continue or start again', async () => {
  const { page, context } = await open();
  await openLesson(page, lesson.id);
  await start(page);
  await answer(page, lesson, 'de');
  await proceed(page);
  await answer(page, lesson, 'de');
  await proceed(page);
  const third = await exerciseId(page);

  await page.reload(); // in the middle of an exercise
  await page.locator('.intro .button-row').waitFor();
  assert.match(page.url(), /#\/lesson\/lesson-01$/);
  assert.match(await page.locator('.action-bar p').innerText(), /2 von 12/);
  await start(page);
  assert.equal(await exerciseId(page), third);

  await tap(page.locator('.toolbar a'));
  assert.match(await page.locator('.status-started').innerText(), /2 von 12/);
  await openLesson(page, lesson.id);
  await tap(page.locator('.button-row .button').nth(1));
  assert.equal(await page.locator('.progress').getAttribute('aria-valuenow'), '0');
  await context.close();
});

test('the browser back button leads through the views', async () => {
  const { page, context } = await open();
  await openLesson(page, lesson.id);
  await start(page);
  await answer(page, lesson, 'de');
  await page.goBack();
  await page.locator('.intro .button-row').waitFor();
  await page.goBack();
  await page.locator('.path').waitFor();
  await page.goForward();
  await page.locator('.intro').waitFor();
  await page.goForward(); // exercises are only entered by choice
  await page.locator('.intro .button-row').waitFor();
  await context.close();
});

test('the romanization can be hidden, is remembered, and letter sounds stay', async () => {
  const { page, context } = await open();
  await openLesson(page, lesson.id);
  const visible = (selector: string): Promise<number> => page.locator(selector).filter({ visible: true }).count();
  assert.ok(await visible('.romanization'));
  await tap(page.getByRole('switch'));
  assert.equal(await page.getByRole('switch').getAttribute('aria-checked'), 'false');
  assert.equal(await visible('.romanization'), 0);
  assert.equal(await visible('.sound'), lesson.letters.length);
  await page.reload();
  assert.equal(await page.getByRole('switch').getAttribute('aria-checked'), 'false');
  await start(page);
  let letters = 0;
  do {
    assert.equal(await visible('.romanization'), 0);
    if (await page.locator('.choice-letters').count()) {
      letters++;
      assert.ok(await visible('.choice-letters .sound'));
    }
    await answer(page, lesson, 'de');
  } while (await proceed(page));
  assert.equal(letters, lesson.letters.length);
  await context.close();
});

test('the language can be chosen and is remembered', async () => {
  const { page, context } = await open();
  await tap(page.locator('.nav-link').nth(1));
  await tap(page.locator('input[value=ja]'));
  await page.locator('html[lang=ja]').waitFor();
  await page.getByRole('heading', { name: '設定', level: 1 }).waitFor();
  await page.waitForFunction(() => document.activeElement?.getAttribute('value') === 'ja');
  await page.reload();
  await page.getByRole('heading', { name: '設定', level: 1 }).waitFor();
  await tap(page.locator('input[value=system]'));
  await page.locator('html[lang=de]').waitFor();
  await context.close();
});

test('exercises work with the keyboard alone', async () => {
  const { page, context } = await open();
  await page.locator(`[data-lesson="${lesson.id}"] a`).focus();
  await page.keyboard.press('Enter');
  await page.locator('.intro').waitFor();
  await page.locator('.action-bar .primary').focus();
  await page.keyboard.press('Enter');
  assert.ok(await hasFocus(page, '.stage h1'));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await page.locator('.feedback').waitFor();
  await page.keyboard.press('Enter');
  await page.locator('.feedback').waitFor({ state: 'hidden' });
  assert.ok(await hasFocus(page, '.stage h1'));
  await context.close();
});

test('touch targets are at least 44 px', async () => {
  const { page, context } = await open('de', 320);
  const small = (): Promise<string[]> =>
    page.locator('button:visible, a:visible, .radio, summary').evaluateAll((elements) =>
      elements
        .filter((element) => {
          const { width, height } = element.getBoundingClientRect();
          return !element.classList.contains('lesson-link') && Math.min(width, height) < 44; // the link covers its whole row
        })
        .map((element) => element.outerHTML.slice(0, 80)),
    );
  assert.deepEqual(await small(), []);
  await tap(page.locator('.nav-link').nth(1));
  await page.locator('.settings').waitFor();
  assert.deepEqual(await small(), []);
  await page.goBack();
  await openLesson(page, lesson.id);
  assert.deepEqual(await small(), []);
  await start(page);
  do {
    assert.deepEqual(await small(), []);
    await answer(page, lesson, 'de');
  } while (await proceed(page));
  assert.deepEqual(await small(), []);
  await context.close();
});

const activeWorker = (page: Page): Promise<unknown> =>
  page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated');

test('after the first visit the app starts and works offline', async () => {
  const { page, context, problems } = await open();
  await activeWorker(page);
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  offline.on('pageerror', (error) => problems.push(error.message));
  offline.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
  await offline.goto(url);
  await offline.locator('.path').waitFor();
  assert.ok(await offline.evaluate(async () => (await document.fonts.load("16px 'Noto Sans Lao'", 'ລາວ')).length > 0));
  await openLesson(offline, lesson.id);
  await start(offline);
  await answer(offline, lesson, 'de');
  await proceed(offline);
  assert.deepEqual(problems, []);
  await context.close();
});

async function doubleTap(target: Locator): Promise<void> {
  const page = target.page();
  await target.scrollIntoViewIfNeeded();
  await settled(page);
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(80);
}

for (const [width, height] of [[320, 568], [375, 553], [667, 331]] as const) {
  test(`a double tap never skips anything at ${width}x${height}`, async () => {
    const { page, context } = await open('de', width, height);
    await openLesson(page, lesson.id);
    await doubleTap(page.locator('.action-bar .primary'));
    await page.locator('.practice').waitFor();
    const untouched = async (): Promise<void> => {
      assert.equal(await page.locator('.feedback .button').count(), 0);
      assert.equal(await page.locator('.pair[aria-pressed=true], .build-line .chip').count(), 0);
    };
    await untouched();
    for (let round = 0; round < 14; round++) {
      const id = await exerciseId(page);
      const kind = await currentKind(page);
      if (kind === 'pairs') await answer(page, lesson, 'de');
      else {
        if (kind === 'build') await tap(page.locator('.bank .chip').first());
        await doubleTap(kind === 'build' ? page.locator('.build > .button') : page.locator('.option').last());
      }
      assert.equal(await page.locator('.feedback .button').count(), 1, `${id}: feedback stays`);
      assert.equal(await exerciseId(page), id);
      const progress = page.locator('.progress');
      if ((await progress.getAttribute('aria-valuenow')) === (await progress.getAttribute('aria-valuemax'))) break;
      await doubleTap(page.locator('.feedback .button'));
      await untouched();
    }
    await context.close();
  });
}

test('another accepted sentence counts as correct and the usual one is shown', async () => {
  const candidates = lessons.flatMap((entry) => entry.sentences.filter((s) => s.alternatives?.length).map((s) => ({ entry, s })));
  assert.ok(candidates.length > 0);
  const { page, context } = await open();
  const source = candidates[0]!.entry;
  await openLesson(page, source.id);
  await start(page);
  let shown = 0;
  do {
    await currentKind(page);
    const meaning = (await page.locator('.build .prompt').count()) ? (await page.locator('.build .prompt').innerText()).trim() : null;
    const other = candidates.find(({ entry, s }) => entry === source && s.meaning.de === meaning)?.s;
    if (!other) {
      await answer(page, source, 'de');
      assert.equal(await page.locator('.feedback-text .tokens').count(), 0);
      continue;
    }
    await settled(page);
    for (const word of other.alternatives![0]!) {
      await page.locator('.bank .chip:not(.is-used)').filter({ has: page.getByText(word, { exact: true }) }).first().click();
    }
    await page.locator('.build > .button').click();
    assert.equal(await page.locator('.feedback-correct').count(), 1);
    assert.deepEqual(await page.locator('.feedback-text .token .lao').allInnerTexts(), other.tokens.map((token) => token.lao));
    shown++;
  } while (await proceed(page));
  assert.ok(shown > 0);
  await context.close();
});

test('broken stored progress is skipped, everything else keeps working', async () => {
  const { page, context } = await open();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('pasa-lao', 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const transaction = request.result.transaction('progress', 'readwrite');
          transaction.objectStore('progress').put(null, 'x');
          transaction.objectStore('progress').put({ lessonId: 5 }, 'y');
          transaction.objectStore('progress').put({ lessonId: 'lesson-01', completedAt: '2026-01-01T00:00:00Z', timesCompleted: 1, lastMistakes: 0 }, 'lesson-01');
          transaction.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await page.locator('.path').waitFor();
  assert.equal(await page.locator('.notice').count(), 0);
  assert.equal(await page.locator('.status-done').count(), 1);
  await openLesson(page, second.id);
  await start(page);
  await answer(page, second, 'de');
  await page.reload();
  await page.locator('.intro .button-row').waitFor(); // still stored
  await context.close();
});

test('every press of the back button does something', async () => {
  const { page, context } = await open();
  await openLesson(page, lesson.id);
  await start(page);
  await answer(page, lesson, 'de');
  await page.reload();
  await page.locator('.intro .button-row').waitFor();
  await page.goBack();
  await page.locator('.path').waitFor(); // the first press after reloading

  await openLesson(page, lesson.id);
  await start(page);
  const length = await page.evaluate(() => history.length);
  await tap(page.locator('.toolbar a'));
  await page.locator('.path').waitFor();
  await tap(page.locator('.nav-link').first()); // same address
  await settled(page);
  assert.equal(await page.evaluate(() => history.length), length);
  assert.equal(await page.evaluate(() => (history.state as { previous?: string }).previous), `#/lesson/${lesson.id}`);
  await page.goBack();
  await page.locator('.intro').waitFor(); // the ended exercises are not in between

  await start(page);
  do await answer(page, lesson, 'de');
  while (await proceed(page));
  await tap(page.locator('.button-stack .button').last()); // repeat
  await page.locator('.practice').waitFor();
  do await answer(page, lesson, 'de');
  while (await proceed(page));
  await settled(page);
  await page.goBack();
  await page.locator('.intro').waitFor();
  await context.close();
});

for (const [width, height] of [[320, 568], [390, 844]] as const) {
  test(`text at 200 % fits and "continue" stays visible at ${width}x${height}`, async () => {
    for (const source of lessons) {
      const { page, context } = await open('de', width, height);
      const enlarge = (): Promise<unknown> => page.evaluate(() => (document.documentElement.style.fontSize = '34px'));
      await enlarge();
      await noSidewaysScroll(page, 'path');
      await tap(page.locator('.nav-link').nth(1));
      await page.locator('.settings').waitFor();
      await noSidewaysScroll(page, 'settings');
      await tap(page.locator('.nav-link').first());
      await openLesson(page, source.id);
      await noSidewaysScroll(page, 'intro');
      await start(page);
      const failed = new Set<Kind>();
      do {
        const kind = await currentKind(page);
        await noSidewaysScroll(page, await exerciseId(page));
        await answer(page, source, 'de', failed.has(kind));
        failed.add(kind);
        await noSidewaysScroll(page, `${await exerciseId(page)} feedback`);
        const box = (await page.locator('.feedback .button').boundingBox())!;
        assert.ok(box.y >= 0 && box.y + box.height <= height + 1, `${kind}: button at ${box.y}, ${box.height} high`);
      } while (await proceed(page));
      await noSidewaysScroll(page, 'done');
      await context.close();
    }
  });
}

test('an older tab neither overwrites newer progress nor reopens a completed lesson', async () => {
  const { page: older, context } = await open();
  await openLesson(older, lesson.id);
  await start(older);
  await answer(older, lesson, 'de');
  await proceed(older);

  const newer = await context.newPage();
  await newer.goto(`${url}#/lesson/${lesson.id}`);
  await newer.locator('.button-row').waitFor();
  await start(newer);
  for (let i = 0; i < 4; i++) {
    await answer(newer, lesson, 'de');
    await proceed(newer);
  }
  await answer(older, lesson, 'de');
  await proceed(older);
  const third = await context.newPage();
  await third.goto(url);
  assert.match(await third.locator('.status-started').innerText(), /5 von 12/);

  do await answer(newer, lesson, 'de');
  while (await proceed(newer));
  await answer(older, lesson, 'de');
  await third.reload();
  await third.locator('.path').waitFor();
  assert.equal(await third.locator('.status-done').count(), 1);
  assert.equal(await third.locator('.status-started').count(), 0);
  await openLesson(third, lesson.id);
  assert.equal(await third.locator('.button-row').count(), 0); // nothing to resume
  await context.close();
});

test('a new version waits for the learner and does not disturb an exercise', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pasa-lao-'));
  cpSync(`${root}/dist`, dir, { recursive: true });
  const own = await startServer(0, dir);
  const context = await browser.newContext({ locale: 'de-DE' });
  context.setDefaultTimeout(10_000);
  try {
    const page = await context.newPage();
    await page.goto(own.url);
    await activeWorker(page);
    // A new version waits only while the old one controls a page.
    do await page.reload();
    while (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))));
    await openLesson(page, lesson.id);
    await start(page);
    const exercise = await exerciseId(page);

    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    writeFileSync(join(dir, 'index.html'), html.replace('<title>', '<meta name="test" content="new"><title>'));
    const worker = readFileSync(join(dir, 'sw.js'), 'utf8').replace(/(["'`])[0-9a-f]{12}\1/, '"newversion00"');
    assert.ok(worker.includes('newversion00'));
    writeFileSync(join(dir, 'sw.js'), worker);
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())!.update();
    });
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
    assert.equal(await exerciseId(page), exercise);
    assert.equal(await page.locator('.update').count(), 0);

    const other = await context.newPage();
    await other.goto(own.url);
    await other.locator('.update').waitFor();

    await tap(page.locator('.toolbar a'));
    await tap(page.locator('.update .button'));
    await page.locator('meta[name=test]').waitFor({ state: 'attached' });
    assert.equal(await other.locator('meta[name=test]').count(), 0); // reloads only when asked
    await tap(other.locator('.update .button'));
    await other.locator('meta[name=test]').waitFor({ state: 'attached' });
    await page.locator('.path').waitFor();
    await page.waitForFunction(async () => (await caches.keys()).join() === 'pasa-lao-newversion00');
  } finally {
    await context.close();
    own.server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the single file works in a sandboxed preview without storage', async () => {
  const context = await browser.newContext({ locale: 'de-DE', viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:100%;height:800px"></iframe>');
  const html = readFileSync(`${root}/dist-single/pasa-lao.html`, 'utf8');
  await page.locator('iframe').evaluate((element, source) => {
    (element as HTMLIFrameElement).srcdoc = source;
  }, html);
  const app = page.frameLocator('iframe');
  await app.locator('.path .notice').waitFor();
  await tap(app.locator(`[data-lesson="${lesson.id}"] a`));
  await tap(app.locator('.action-bar .primary'));
  await tap(app.locator('.stage .option').first());
  await tap(app.locator('.feedback .button'));
  await tap(app.locator('.toolbar a'));
  await app.locator('.status-started').waitFor();
  assert.deepEqual(problems, []);
  await context.close();
});
