import { localize, t } from '../../core/i18n.ts';
import type { Answer, ChoiceOption, Exercise } from '../../core/types.ts';
import { h, hidden, icon, lao, rich, romanization, sound } from '../dom.ts';

type Choice = Extract<Exercise, { kind: 'choice' }>;

function content(option: ChoiceOption, isSound: boolean): HTMLElement[] {
  const parts: HTMLElement[] = [];
  if (option.lao) parts.push(lao(option.lao));
  if (option.romanization) parts.push(isSound ? sound(option.romanization) : romanization(option.romanization));
  if (option.text) parts.push(h('span', { class: 'meaning' }, rich(localize(option.text))));
  return parts;
}

export function choiceExercise(exercise: Choice, answer: (given: Answer) => boolean): HTMLElement {
  const letters = exercise.mode === 'letter-to-sound' || exercise.mode === 'sound-to-letter';
  let answered = false;
  const buttons = exercise.options.map((option) => {
    const element = h(
      'button',
      {
        type: 'button',
        class: 'option',
        click: () => {
          if (answered) return;
          answered = true;
          const correct = answer({ kind: 'choice', optionId: option.id });
          exercise.options.forEach((other, i) => {
            const target = buttons[i]!;
            target.setAttribute('aria-disabled', 'true');
            const isRight = other.id === exercise.correctOptionId;
            if (!isRight && other !== option) return;
            const label = isRight ? t('practice.rightAnswer') : t('practice.yourAnswer');
            target.classList.add(isRight ? 'is-right' : 'is-wrong');
            target.append(h('span', { class: 'mark' }, icon(isRight ? 'check' : 'cross'), correct ? hidden(label) : h('span', {}, label)));
          });
        },
      },
      h('span', { class: 'option-content' }, ...content(option, letters)),
    );
    return element;
  });
  return h(
    'div',
    { class: `choice ${letters ? 'choice-letters' : ''}`.trim() },
    h('div', { class: 'prompt' }, ...content(exercise.prompt, letters)),
    h('div', { class: 'options', role: 'group', 'aria-label': t('practice.options') }, ...buttons),
  );
}
