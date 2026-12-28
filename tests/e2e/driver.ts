// Plays exercises like a learner: reads the screen and looks the answer up in the lesson content.
import assert from 'node:assert/strict';
import type { Locator, Page } from 'playwright';
import type { Lesson, Locale } from '../../src/core/types.ts';

export type Kind = 'choice' | 'pairs' | 'build';

export const exerciseId = async (page: Page): Promise<string> => (await page.locator('.stage').getAttribute('data-exercise')) ?? '';

export async function currentKind(page: Page): Promise<Kind> {
  await page.locator('.stage').waitFor();
  for (const kind of ['choice', 'pairs', 'build'] as const) if (await page.locator(`.stage .${kind}`).count()) return kind;
  throw new Error('No exercise on screen');
}

// The app ignores taps right after a change of the screen.
export const settled = (page: Page): Promise<void> => page.waitForTimeout(380);

export async function tap(locator: Locator): Promise<void> {
  await locator.waitFor();
  await settled(locator.page());
  await locator.click();
}

const textOf = async (locator: Locator): Promise<string> => ((await locator.count()) ? (await locator.first().innerText()).trim() : '');

// Every reading of an entry that can be on screen.
function faces(lesson: Lesson, locale: Locale): string[][] {
  return [
    ...lesson.words.map((word) => [word.lao, word.meaning[locale]]),
    ...lesson.letters.map((letter) => [letter.lao, letter.sound]),
  ];
}

const shown = async (root: Locator): Promise<string> =>
  (await textOf(root.locator('.lao'))) || (await textOf(root.locator('.sound'))) || textOf(root.locator('.meaning'));

async function answerChoice(page: Page, lesson: Lesson, locale: Locale, right: boolean): Promise<void> {
  const prompt = await shown(page.locator('.choice .prompt'));
  const entry = faces(lesson, locale).find((texts) => texts.includes(prompt));
  assert.ok(entry, `prompt not in lesson: ${prompt}`);
  const options = page.locator('.option');
  for (let i = 0; i < (await options.count()); i++) {
    if (entry.includes(await shown(options.nth(i))) === right) return options.nth(i).click();
  }
  throw new Error(`no fitting option for ${prompt}`);
}

async function answerPairs(page: Page, lesson: Lesson, locale: Locale, right: boolean): Promise<void> {
  const left = page.locator('.pair-column').nth(0).locator('.pair');
  const rightSide = page.locator('.pair-column').nth(1).locator('.pair');
  const count = await left.count();
  const meanings = await Promise.all(Array.from({ length: count }, (_, i) => shown(rightSide.nth(i))));
  for (let i = 0; i < count; i++) {
    const text = await shown(left.nth(i));
    const target = meanings.indexOf(lesson.words.find((word) => word.lao === text)!.meaning[locale]);
    if (!right && i === 0) {
      await left.nth(i).click();
      await rightSide.nth((target + 1) % count).click();
      assert.equal(await page.locator('.pair.is-wrong').count(), 2);
      assert.equal(await textOf(page.locator('.pair-message .meaning')), meanings[target]);
    }
    await left.nth(i).click();
    await rightSide.nth(target).click();
  }
}

async function answerBuild(page: Page, lesson: Lesson, locale: Locale, right: boolean): Promise<void> {
  const meaning = await textOf(page.locator('.build .prompt'));
  const sentence = lesson.sentences.find((entry) => entry.meaning[locale] === meaning);
  assert.ok(sentence, `sentence not in lesson: ${meaning}`);
  assert.equal(await page.locator(`.register-banner.register-${sentence.register}`).count(), sentence.register === 'neutral' ? 0 : 1);
  const words = sentence.tokens.map((token) => token.lao);
  for (const word of right ? words : [...words].reverse()) {
    await page.locator('.bank .chip:not(.is-used)').filter({ has: page.getByText(word, { exact: true }) }).first().click();
  }
  await page.locator('.build > .button').click();
}

export async function answer(page: Page, lesson: Lesson, locale: Locale, right = true): Promise<void> {
  const kind = await currentKind(page);
  await settled(page);
  await { choice: answerChoice, pairs: answerPairs, build: answerBuild }[kind](page, lesson, locale, right);
  await page.locator('.feedback').waitFor();
}

// Goes on to the next exercise or, after the last one, to the summary. Returns false at the end.
export async function proceed(page: Page): Promise<boolean> {
  const progress = page.locator('.progress');
  const more = (await progress.getAttribute('aria-valuenow')) !== (await progress.getAttribute('aria-valuemax'));
  await tap(page.locator('.feedback .button'));
  await page.locator(more ? '.feedback' : '.done').waitFor({ state: more ? 'hidden' : 'visible' });
  return more;
}

export async function noSidewaysScroll(page: Page, where: string): Promise<void> {
  const [content, width] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(content! <= width!, `${where}: ${content} > ${width}`);
}
