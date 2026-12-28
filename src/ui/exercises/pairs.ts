import { localize, t } from '../../core/i18n.ts';
import type { Answer, ChoiceOption, Exercise } from '../../core/types.ts';
import { h, hidden, icon, lao, reveal, rich, romanization } from '../dom.ts';
import { wordEntry } from '../parts.ts';

type Pairs = Extract<Exercise, { kind: 'pairs' }>;
type Side = 'lao' | 'meaning';
interface Card {
  pair: ChoiceOption;
  side: Side;
  element: HTMLButtonElement;
}

function shuffled<T>(items: readonly T[]): T[] {
  return items
    .map((item) => ({ item, key: Math.random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);
}

export function pairsExercise(exercise: Pairs, answer: (given: Answer) => boolean): HTMLElement {
  let selected: Card | null = null;
  let mistakes = 0;
  let open = exercise.pairs.length;
  const cards: Card[] = [];
  const message = h('div', { class: 'pair-message', role: 'status' });

  const select = (card: Card | null): void => {
    selected?.element.setAttribute('aria-pressed', 'false');
    selected = card;
    card?.element.setAttribute('aria-pressed', 'true');
  };

  const choose = (card: Card): void => {
    if (card.element.getAttribute('aria-disabled') === 'true') return;
    cards.forEach(({ element }) => element.classList.remove('is-wrong'));
    if (selected === card) return select(null);
    if (!selected || selected.side === card.side) return select(card);

    const first = selected;
    select(null);
    const laoCard = first.side === 'lao' ? first : card;
    if (first.pair.id !== card.pair.id) {
      mistakes++;
      first.element.classList.add('is-wrong');
      card.element.classList.add('is-wrong');
      const { lao: text = '', romanization: latin = '', text: meaning } = laoCard.pair;
      message.replaceChildren(
        h('p', {}, icon('cross'), h('span', {}, t('practice.pairWrong'))),
        ...(meaning ? [wordEntry({ lao: text, romanization: latin, meaning })] : []),
      );
      reveal(message);
      return;
    }
    for (const { element } of [first, card]) {
      element.classList.add('is-matched');
      element.setAttribute('aria-disabled', 'true');
      element.removeAttribute('aria-pressed');
      element.append(h('span', { class: 'mark' }, icon('check'), hidden(t('practice.matched'))));
    }
    open--;
    message.replaceChildren(
      hidden(t('practice.pairRight', { lao: laoCard.pair.lao ?? '', meaning: laoCard.pair.text ? localize(laoCard.pair.text) : '' })),
    );
    if (open === 0) answer({ kind: 'pairs', mistakes });
  };

  const column = (side: Side): HTMLElement =>
    h(
      'div',
      { class: 'pair-column', role: 'group', 'aria-label': t(side === 'lao' ? 'practice.laoColumn' : 'practice.meaningColumn') },
      ...shuffled(exercise.pairs).map((pair) => {
        const content =
          side === 'lao'
            ? [lao(pair.lao ?? ''), romanization(pair.romanization ?? '')]
            : [h('span', { class: 'meaning' }, rich(pair.text ? localize(pair.text) : ''))];
        const element = h('button', { type: 'button', class: 'pair', 'aria-pressed': 'false', click: () => choose(card) }, h('span', { class: 'option-content' }, ...content));
        const card: Card = { pair, side, element };
        cards.push(card);
        return element;
      }),
    );

  return h('div', { class: 'pairs' }, h('div', { class: 'pair-columns' }, column('lao'), column('meaning')), message);
}
