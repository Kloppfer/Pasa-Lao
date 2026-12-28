// Runs the exercises of a session. Each exercise reports its answer once, the feedback follows below it.
import { localize, t } from '../../core/i18n.ts';
import { submitAnswer } from '../../core/session.ts';
import type { Answer, Exercise, Lesson } from '../../core/types.ts';
import type { App, View } from '../app.ts';
import { h, icon, reveal, rich } from '../dom.ts';
import { buildExercise } from '../exercises/build.ts';
import { choiceExercise } from '../exercises/choice.ts';
import { pairsExercise } from '../exercises/pairs.ts';
import { button, iconLink, letterHeadline, romanizationSwitch, tokenRow, wordEntry } from '../parts.ts';
import { ignoreTaps } from '../taps.ts';

function solutionOf(exercise: Exercise, lesson: Lesson): HTMLElement | null {
  if (exercise.kind === 'pairs') return null;
  const { id } = exercise.item;
  const word = lesson.words.find((entry) => entry.id === id);
  if (word) return wordEntry({ lao: word.lao, romanization: word.romanization, meaning: word.meaning });
  const letter = lesson.letters.find((entry) => entry.id === id);
  if (letter) return h('div', { class: 'solution-letter' }, letterHeadline(letter), h('p', {}, rich(localize(letter.hint))));
  const sentence = lesson.sentences.find((entry) => entry.id === id);
  return sentence ? tokenRow(sentence.tokens) : null;
}

// True if the learner built an accepted sentence other than the usual one.
function isAlternative(exercise: Exercise, given: Answer): boolean {
  if (exercise.kind !== 'build' || given.kind !== 'build') return false;
  const chosen = given.bankIds.map((id) => exercise.bank.find((entry) => entry.id === id)?.token.lao);
  return chosen.length !== exercise.solution.length || chosen.some((lao, i) => lao !== exercise.solution[i]);
}

export function practiceView(app: App, lesson: Lesson): View | null {
  if (app.session?.lessonId !== lesson.id || app.session.finished) return null;
  let state = app.session;

  const woven = h('div', { class: 'progress-woven' });
  const progress = h('div', { class: 'progress', role: 'progressbar', 'aria-label': t('practice.progress'), 'aria-valuemin': 0 }, woven);
  const stage = h('div', { class: 'page stage' });
  const footer = h('div', { class: 'action-bar', hidden: true });

  const showProgress = (): void => {
    progress.setAttribute('aria-valuemax', String(state.total));
    progress.setAttribute('aria-valuenow', String(state.solved));
    progress.setAttribute('aria-valuetext', t('practice.progressValue', { solved: state.solved, total: state.total }));
    woven.style.width = `${(state.solved / state.total) * 100}%`;
  };

  const answer = (given: Answer): boolean => {
    const result = submitAnswer(state, given);
    state = result.state;
    app.session = state;
    if (state.finished) {
      // Stored at once, so that closing the app now loses nothing.
      app.completion = app.store.completeLesson(lesson.id, state.mistakes).then(() => app.store.clearSession(lesson.id));
    } else {
      void app.store.saveSession(state);
    }
    showProgress();

    const showSolution = !result.correct || isAlternative(result.solution, given);
    let title = t(!result.correct ? 'practice.wrong' : showSolution ? 'practice.correctAlternative' : 'practice.correct');
    if (given.kind === 'pairs') {
      title = given.mistakes === 0 ? t('practice.pairsClean') : t('practice.pairsMistakes', { count: given.mistakes });
    }
    const next = button(state.finished ? t('practice.finish') : t('practice.continue'), 'primary', () => {
      if (state.finished) app.go({ name: 'done', lessonId: lesson.id }, { replace: true });
      else showExercise(true);
    });
    next.setAttribute('aria-describedby', 'feedback');
    footer.className = `action-bar feedback ${result.correct ? 'feedback-correct' : 'feedback-wrong'}`;
    footer.replaceChildren(
      h(
        'div',
        { id: 'feedback', class: 'feedback-text' },
        h('p', { class: 'feedback-title' }, icon(result.correct ? 'check' : 'cross'), h('span', {}, title)),
        showSolution && solutionOf(result.solution, lesson),
        !result.correct && h('p', { class: 'aside' }, t('practice.again')),
      ),
      next,
    );
    footer.hidden = false;
    ignoreTaps();
    next.focus({ preventScroll: true });
    queueMicrotask(() => reveal(next)); // after the exercise has marked its answers
    return result.correct;
  };

  const showExercise = (moveFocus: boolean): void => {
    const exercise = state.queue[0]!;
    footer.hidden = true;
    footer.replaceChildren();
    const content =
      exercise.kind === 'choice' ? choiceExercise(exercise, answer) : exercise.kind === 'pairs' ? pairsExercise(exercise, answer) : buildExercise(exercise, answer);
    const heading = h('h1', { tabindex: -1 }, t(`practice.${exercise.kind === 'choice' ? exercise.mode : exercise.kind}`));
    stage.dataset['exercise'] = exercise.id;
    stage.replaceChildren(heading, content);
    ignoreTaps();
    if (moveFocus) {
      window.scrollTo(0, 0);
      heading.focus({ preventScroll: true });
    }
  };

  showProgress();
  showExercise(false);
  const node = h(
    'main',
    { class: 'practice' },
    h('div', { class: 'toolbar' }, iconLink({ name: 'path' }, 'close', t('practice.quit')), progress, romanizationSwitch(app)),
    stage,
    footer,
  );
  return { title: t('practice.title', { lesson: localize(lesson.title) }), node, area: null };
}
