// Introduction of a lesson: everything new, then the start of the exercises.
import { localize, t } from '../../core/i18n.ts';
import { startSession } from '../../core/session.ts';
import type { Lesson, Letter, Sentence } from '../../core/types.ts';
import type { App, View } from '../app.ts';
import { h, lao, rich, romanization } from '../dom.ts';
import { button, iconLink, letterHeadline, romanizationSwitch, sentenceEntry, wordEntry } from '../parts.ts';

function section(title: string, ...content: HTMLElement[]): HTMLElement {
  return h('section', {}, h('h2', {}, title), ...content);
}

function letterEntry(letter: Letter, lesson: Lesson): HTMLElement {
  const example = lesson.words.find((word) => word.id === letter.exampleWordId);
  return h(
    'li',
    { class: 'letter' },
    letterHeadline(letter),
    h(
      'div',
      { class: 'letter-text' },
      h('p', { class: 'letter-kind' }, t(`lesson.${letter.kind}`)),
      h('p', {}, rich(localize(letter.hint))),
      letter.name &&
        h('p', { class: 'aside' }, `${t('lesson.letterName')} `, lao(letter.name.lao, 'lao-inline'), ' ', romanization(letter.name.romanization), ' ', rich(t('lesson.letterNameMeaning', { meaning: localize(letter.name.meaning) }))),
      example &&
        h('p', { class: 'aside' }, `${t('lesson.letterExample')} `, lao(example.lao, 'lao-inline'), ' ', romanization(example.romanization)),
    ),
  );
}

// Puts the polite and the casual version of a sentence next to each other, polite first.
function sentenceGroups(sentences: readonly Sentence[]): Sentence[][] {
  const groups: Sentence[][] = [];
  const used = new Set<string>();
  for (const sentence of sentences) {
    if (used.has(sentence.id)) continue;
    const partner = sentences.find(
      (other) => other !== sentence && !used.has(other.id) && (other.id === sentence.counterpartId || other.counterpartId === sentence.id),
    );
    const group = partner ? [sentence, partner] : [sentence];
    group.sort((a, b) => Number(b.register === 'polite') - Number(a.register === 'polite'));
    group.forEach((entry) => used.add(entry.id));
    groups.push(group);
  }
  return groups;
}

function sentenceList(sentences: readonly Sentence[]): HTMLElement {
  return h(
    'ul',
    { class: 'sentences' },
    ...sentenceGroups(sentences).map((group) =>
      h('li', { class: group.length > 1 ? 'sentence-group sentence-pair' : 'sentence-group' }, ...group.map(sentenceEntry)),
    ),
  );
}

export async function lessonView(app: App, lesson: Lesson): Promise<View> {
  const saved = await app.savedSession(lesson);
  const practise = (session = startSession(lesson)): void => {
    app.session = session;
    app.go({ name: 'practice', lessonId: lesson.id });
  };
  const restart = async (): Promise<void> => {
    await app.store.clearSession(lesson.id);
    practise();
  };
  const examples = lesson.grammar.exampleSentenceIds.flatMap((id) => lesson.sentences.filter((sentence) => sentence.id === id));

  const node = h(
    'main',
    { class: 'intro' },
    h('div', { class: 'toolbar' }, iconLink({ name: 'path' }, 'back', t('common.backToPath')), romanizationSwitch(app)),
    h(
      'div',
      { class: 'page' },
      h('h1', { tabindex: -1 }, rich(localize(lesson.title))),
      h('p', { class: 'lead' }, rich(localize(lesson.description))),
      section(t('lesson.words'), h('ul', { class: 'words' }, ...lesson.words.map((word) => h('li', {}, wordEntry(word))))),
      section(t('lesson.letters'), h('ul', { class: 'letters' }, ...lesson.letters.map((letter) => letterEntry(letter, lesson)))),
      section(t('lesson.sentences'), sentenceList(lesson.sentences)),
      section(
        t('lesson.grammar'),
        h('div', { class: 'grammar' }, h('h3', {}, rich(localize(lesson.grammar.title))), h('p', {}, rich(localize(lesson.grammar.body)))),
        sentenceList(examples),
      ),
    ),
    h(
      'section',
      { class: 'action-bar', 'aria-label': t('lesson.startRegion') },
      ...(saved
        ? [
            h('p', {}, t('lesson.resumeQuestion', { solved: saved.solved, total: saved.total })),
            h(
              'div',
              { class: 'button-row' },
              button(t('lesson.resume'), 'primary', () => practise(saved)),
              button(t('lesson.restart'), '', () => void restart()),
            ),
          ]
        : [button(t('lesson.start'), 'primary', () => practise())]),
    ),
  );
  return { title: localize(lesson.title), node, area: null };
}
