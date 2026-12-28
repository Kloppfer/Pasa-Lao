import { localize, t } from '../../core/i18n.ts';
import { recommendedLessonId } from '../../core/path.ts';
import { startSession } from '../../core/session.ts';
import type { Lesson } from '../../core/types.ts';
import type { App, View } from '../app.ts';
import { h, rich } from '../dom.ts';
import { button, letterHeadline, link, wordEntry } from '../parts.ts';

// Returns null if the lesson was never completed.
export async function doneView(app: App, lesson: Lesson): Promise<View | null> {
  const progress = await app.progress();
  const result = progress.find((entry) => entry.lessonId === lesson.id && entry.completedAt);
  if (!result) return null;
  const next = app.lessons.find((entry) => entry.id === recommendedLessonId(app.lessons, progress));

  const node = h(
    'main',
    { class: 'done' },
    h('header', { class: 'done-cloth', 'aria-hidden': 'true' }),
    h(
      'div',
      { class: 'page' },
      h('h1', { tabindex: -1 }, t('practice.doneTitle')),
      h('p', { class: 'lead' }, result.lastMistakes === 0 ? t('practice.doneClean') : t('practice.doneMistakes', { count: result.lastMistakes })),
      h(
        'div',
        { class: 'button-stack' },
        next && link({ name: 'lesson', lessonId: next.id }, 'button primary', h('span', {}, rich(t('practice.nextLesson', { title: localize(next.title) })))),
        link({ name: 'path' }, next ? 'button' : 'button primary', t('practice.toPath')),
        button(t('practice.repeat'), '', () => {
          app.session = startSession(lesson);
          app.go({ name: 'practice', lessonId: lesson.id });
        }),
      ),
      h('section', {}, h('h2', {}, t('practice.doneWords')), h('ul', { class: 'words' }, ...lesson.words.map(({ note: _, ...word }) => h('li', {}, wordEntry(word))))),
      h('section', {}, h('h2', {}, t('practice.doneLetters')), h('ul', { class: 'letter-tiles' }, ...lesson.letters.map((letter) => h('li', {}, letterHeadline(letter))))),
    ),
  );
  return { title: t('practice.doneTitle'), node, area: null };
}
