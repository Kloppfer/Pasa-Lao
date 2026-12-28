// The learner's way through the app, against dist/ and dist-single/.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { Browser, BrowserContext, Page } from 'playwright';
import { startServer } from '../../scripts/serve.mjs';
import { loadPlaywright, root } from '../../scripts/tools.mjs';
import { lessons } from '../../src/core/content.ts';
import type { Locale } from '../../src/core/types.ts';
import { answer, currentKind, exerciseId, noSidewaysScroll, proceed, type Kind } from './driver.ts';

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

async function open(locale: Locale = 'de', width = 390): Promise<{ page: Page; context: BrowserContext; problems: string[] }> {
  const context = await browser.newContext({
    locale: locale === 'de' ? 'de-DE' : 'ja-JP',
    viewport: { width, height: width === 320 ? 568 : 844 },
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
  await page.locator(`[data-lesson="${id}"] a`).click();
  await page.locator('.intro').waitFor();
};
const start = async (page: Page): Promise<void> => {
  await page.locator('.action-bar .primary').click();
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

    await page.locator('.done a[href="#/"]').click();
    await page.locator('.path').waitFor();
    await page.reload();
    await page.locator('.path').waitFor();
    assert.equal(await page.locator('.status-done').count(), 1);
    assert.equal(await page.locator('.lesson-next').getAttribute('data-lesson'), second.id);
    assert.equal(await page.locator('.status-started').count(), 0);
    await page.locator('.nav-link').nth(1).click();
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

  await page.locator('.toolbar a').click();
  assert.match(await page.locator('.status-started').innerText(), /2 von 12/);
  await openLesson(page, lesson.id);
  await page.locator('.button-row .button').nth(1).click();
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
  await page.getByRole('switch').click();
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
  await page.locator('.nav-link').nth(1).click();
  await page.locator('input[value=ja]').check();
  await page.locator('html[lang=ja]').waitFor();
  await page.getByRole('heading', { name: '設定', level: 1 }).waitFor();
  await page.waitForFunction(() => document.activeElement?.getAttribute('value') === 'ja');
  await page.reload();
  await page.getByRole('heading', { name: '設定', level: 1 }).waitFor();
  await page.locator('input[value=system]').check();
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
  await page.locator('.nav-link').nth(1).click();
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
    await page.reload();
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

    await page.locator('.toolbar a').click();
    await page.locator('.update .button').click();
    await page.locator('meta[name=test]').waitFor({ state: 'attached' });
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
  await app.locator(`[data-lesson="${lesson.id}"] a`).click();
  await app.locator('.action-bar .primary').click();
  await app.locator('.stage .option').first().click();
  await app.locator('.feedback .button').click();
  await app.locator('.toolbar a').click();
  await app.locator('.status-started').waitFor();
  assert.deepEqual(problems, []);
  await context.close();
});
