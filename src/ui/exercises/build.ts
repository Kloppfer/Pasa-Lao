import { localize, t } from '../../core/i18n.ts';
import type { Answer, Exercise } from '../../core/types.ts';
import { h, lao, rich, romanization } from '../dom.ts';
import { button } from '../parts.ts';

type Build = Extract<Exercise, { kind: 'build' }>;

export function buildExercise(exercise: Build, answer: (given: Answer) => boolean): HTMLElement {
  let chosen: string[] = [];
  let answered = false;
  const line = h('div', { class: 'build-line', role: 'group', 'aria-label': t('practice.yourSentence') });

  const bankButtons = new Map(
    exercise.bank.map(({ id, token }) => [
      id,
      h('button', { type: 'button', class: 'chip', click: () => add(id) }, lao(token.lao), romanization(token.romanization)),
    ]),
  );
  const check = button(t('practice.check'), 'primary', () => {
    if (answered || chosen.length === 0) return;
    answered = true;
    const correct = answer({ kind: 'build', bankIds: chosen });
    line.classList.add(correct ? 'is-right' : 'is-wrong');
    check.hidden = true;
    root.querySelectorAll('.chip').forEach((chip) => chip.setAttribute('aria-disabled', 'true'));
  });

  const update = (): void => {
    line.replaceChildren(
      ...(chosen.length === 0
        ? [h('p', { class: 'aside' }, t('practice.yourSentenceEmpty'))]
        : chosen.map((id) => {
            const { token } = exercise.bank.find((entry) => entry.id === id)!;
            const chip = h('button', { type: 'button', class: 'chip', click: () => remove(id) }, lao(token.lao), romanization(token.romanization));
            chip.setAttribute('aria-label', t('practice.removeToken', { lao: token.lao }));
            return chip;
          })),
    );
    // A used word leaves its gap, so that the others do not jump.
    bankButtons.forEach((element, id) => element.classList.toggle('is-used', chosen.includes(id)));
    check.setAttribute('aria-disabled', String(chosen.length === 0));
  };

  const add = (id: string): void => {
    if (answered || chosen.includes(id)) return;
    chosen = [...chosen, id];
    update();
    const nextFree = [...bankButtons.values()].find((element) => !element.classList.contains('is-used'));
    (nextFree ?? check).focus({ preventScroll: true });
  };
  const remove = (id: string): void => {
    if (answered) return;
    chosen = chosen.filter((other) => other !== id);
    update();
    bankButtons.get(id)?.focus({ preventScroll: true });
  };

  const root = h(
    'div',
    { class: 'build' },
    exercise.register !== 'neutral' && h('p', { class: `register-banner register-${exercise.register}` }, t(`practice.${exercise.register}Hint`)),
    h('p', { class: 'prompt meaning' }, rich(localize(exercise.meaning))),
    line,
    h('div', { class: 'bank', role: 'group', 'aria-label': t('practice.bank') }, ...bankButtons.values()),
    check,
  );
  update();
  return root;
}
