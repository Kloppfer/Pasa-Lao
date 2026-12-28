// Basic checks against dist/ and dist-single/. Kept independent of the UI's structure.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import type { Server } from 'node:http';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import type { Browser, Page } from 'playwright';
import { startServer } from '../../scripts/serve.mjs';
import { loadPackage, loadPlaywright, root } from '../../scripts/tools.mjs';
import type { Store } from '../../src/core/types.ts';

declare const storeModule: { openStore(): Promise<Store> };
declare let store: Store;

let browser: Browser;
let server: Server;
let url: string;
let storeScript: string;

before(async () => {
  ({ server, url } = await startServer());
  browser = await loadPlaywright().chromium.launch();
  const result = await loadPackage('esbuild').build({
    entryPoints: [`${root}/src/core/store.ts`],
    bundle: true,
    format: 'iife',
    globalName: 'storeModule',
    write: false,
  });
  storeScript = result.outputFiles[0].text;
});

after(async () => {
  await browser?.close();
  server?.close();
});

// Records everything that would point to a broken build.
function watch(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) {
      problems.push(`${response.status()}: ${response.url()}`);
    }
  });
  return problems;
}

async function open(target: string, locale = 'de-DE'): Promise<{ page: Page; problems: string[] }> {
  const context = await browser.newContext({ locale });
  const page = await context.newPage();
  const problems = watch(page);
  await page.goto(target);
  await page.waitForFunction(() => (document.querySelector('#app')?.childElementCount ?? 0) > 0);
  return { page, problems };
}

async function fontLoads(page: Page): Promise<boolean> {
  return page.evaluate(async () => (await document.fonts.load("16px 'Noto Sans Lao'", 'ລາວ')).length > 0);
}

test('all paths in dist/ are relative', () => {
  for (const name of readdirSync(`${root}/dist`).filter((file) => /\.(html|css|webmanifest)$/.test(file))) {
    const content = readFileSync(`${root}/dist/${name}`, 'utf8');
    assert.doesNotMatch(content, /(?:src|href)\s*=\s*["']\/|url\(\s*["']?\/|"(?:src|start_url|scope)"\s*:\s*"\//, name);
  }
  for (const file of ['fonts/NotoSansLao.ttf', 'fonts/OFL.txt']) assert.ok(readFileSync(`${root}/dist/${file}`).length > 0);
});

test('the app starts under /pasa-lao/ and loads its font', async () => {
  for (const locale of ['de-DE', 'ja-JP']) {
    const { page, problems } = await open(url, locale);
    assert.equal(await page.evaluate(() => document.documentElement.lang), locale.slice(0, 2));
    assert.ok(await fontLoads(page));
    assert.deepEqual(problems, []);
    await page.context().close();
  }
});

test('the single file starts without any other file', async () => {
  const context = await browser.newContext({ locale: 'de-DE' });
  const page = await context.newPage();
  const problems = watch(page);
  const target = pathToFileURL(`${root}/dist-single/pasa-lao.html`).href;
  const requests: string[] = [];
  page.on('request', (request) => request.url().startsWith('data:') || requests.push(request.url()));
  await page.goto(target);
  await page.waitForFunction(() => (document.querySelector('#app')?.childElementCount ?? 0) > 0);
  assert.ok(await fontLoads(page));
  assert.deepEqual(requests, [target]);
  assert.deepEqual(problems, []);
  await context.close();
});

async function withStore(page: Page): Promise<void> {
  await page.addScriptTag({ content: storeScript });
  await page.evaluate(async () => {
    store = await storeModule.openStore();
  });
}

test('IndexedDB keeps data across reloads', async () => {
  const { page } = await open(url);
  await withStore(page);
  await page.evaluate(async () => {
    await store.saveSettings({ locale: 'ja', showRomanization: false });
    await Promise.all([store.completeLesson('lesson-01', 2), store.completeLesson('lesson-01', 1)]);
    await store.saveSession({ lessonId: 'lesson-02', queue: [], total: 0, solved: 0, mistakes: 0, finished: true });
  });
  await page.reload();
  await withStore(page);
  const data = await page.evaluate(async () => ({
    persistent: store.persistent,
    settings: await store.getSettings(),
    progress: await store.getAllProgress(),
    session: await store.getSession('lesson-02'),
  }));
  assert.equal(data.persistent, true);
  assert.deepEqual(data.settings, { locale: 'ja', showRomanization: false });
  assert.equal(data.progress[0]?.timesCompleted, 2);
  assert.equal(data.session?.lessonId, 'lesson-02');
  const cleared = await page.evaluate(async () => {
    await store.clearSession('lesson-02');
    return store.getSession('lesson-02');
  });
  assert.equal(cleared, null);
  await page.context().close();
});

test('a database failing later falls back to memory without losing loaded data', async () => {
  const { page } = await open(url);
  await withStore(page);
  await page.evaluate(() => store.completeLesson('lesson-01', 0));
  await page.reload();
  await withStore(page);
  const data = await page.evaluate(async () => {
    IDBDatabase.prototype.transaction = () => {
      throw new Error('broken');
    };
    await store.completeLesson('lesson-01', 0);
    return { persistent: store.persistent, progress: await store.getAllProgress() };
  });
  assert.equal(data.persistent, false);
  assert.equal(data.progress[0]?.timesCompleted, 2);
  await page.context().close();
});

test('a blocked IndexedDB gives a memory store', async () => {
  const { page } = await open(url);
  await page.evaluate(() => {
    indexedDB.open = () => {
      throw new Error('blocked');
    };
  });
  await withStore(page);
  assert.equal(await page.evaluate(() => store.persistent), false);
  await page.context().close();
});
