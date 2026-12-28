import { localize, t } from '../../core/i18n.ts';
import { recommendedLessonId } from '../../core/path.ts';
import type { App, View } from '../app.ts';
import { h, hidden, icon, lao, rich, type IconName } from '../dom.ts';
import { link } from '../parts.ts';

export async function pathView(app: App): Promise<View> {
  const progress = await app.progress();
  const saved = await Promise.all(app.lessons.map((lesson) => app.savedSession(lesson)));
  const nextId = recommendedLessonId(app.lessons, progress);

  const items = app.lessons.map((lesson, i) => {
    const session = saved[i];
    const done = progress.some((entry) => entry.lessonId === lesson.id && entry.completedAt);
    const next = lesson.id === nextId;
    const status = (name: IconName, kind: string, text: string): HTMLElement =>
      h('p', { class: `status status-${kind}` }, icon(name), h('span', {}, text));
    // The cloth is woven as far as the lesson is solved.
    const woven = done ? 1 : session ? session.solved / session.total : 0;
    const cloth = h('div', { class: 'cloth', 'aria-hidden': 'true' }, h('div', { class: 'cloth-woven' }), h('span', { class: 'cloth-number' }, String(lesson.order)));
    cloth.style.setProperty('--woven', String(woven));
    return h(
      'li',
      { class: `lesson${next ? ' lesson-next' : ''}`, 'data-lesson': lesson.id },
      cloth,
      h(
        'div',
        { class: 'lesson-text' },
        next && status('flag', 'next', t('path.next')),
        h(
          'h2',
          {},
          link({ name: 'lesson', lessonId: lesson.id }, 'lesson-link', hidden(`${t('path.lessonPrefix', { number: lesson.order })} `), rich(localize(lesson.title))),
        ),
        h('p', {}, rich(localize(lesson.description))),
        done && status('check', 'done', t('path.done')),
        !done && session && status('half', 'started', t('path.started', { solved: session.solved, total: session.total })),
      ),
    );
  });

  const node = h(
    'main',
    { class: 'path' },
    h(
      'header',
      { class: 'masthead' },
      h('div', { class: 'masthead-text' }, h('h1', { tabindex: -1 }, t('common.appName')), h('p', {}, lao(t('common.appNameLao')))),
      h('div', { class: 'hem', 'aria-hidden': 'true' }),
    ),
    h(
      'div',
      { class: 'page' },
      !app.store.persistent && h('p', { class: 'notice' }, t('common.memoryNotice')),
      items.length === 0 && h('p', {}, t('path.empty')),
      items.length > 0 && nextId === null && h('p', { class: 'path-done' }, t('path.allDone')),
      h('ol', { class: 'lessons', 'aria-label': t('path.title') }, ...items),
    ),
  );
  return { title: t('path.title'), node, area: 'path' };
}
