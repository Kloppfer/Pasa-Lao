// Building blocks shared by several views.
import { localize, t } from '../core/i18n.ts';
import type { Letter, Register, Sentence, SentenceToken, Word } from '../core/types.ts';
import type { App } from './app.ts';
import { h, icon, lao, rich, romanization, sound, type IconName } from './dom.ts';
import { routeHash, type Route } from './routes.ts';

export function link(route: Route, className: string, ...children: (Node | string)[]): HTMLAnchorElement {
  return h('a', { href: routeHash(route), class: className }, ...children);
}

export function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  return h('button', { type: 'button', class: `button ${className}`.trim(), click: onClick }, label);
}

export function iconLink(route: Route, name: IconName, label: string): HTMLAnchorElement {
  const element = link(route, 'icon-button', icon(name));
  element.setAttribute('aria-label', label);
  return element;
}

export function registerTag(register: Register): HTMLElement | null {
  if (register === 'neutral') return null;
  return h('span', { class: `register register-${register}` }, t(`common.${register}`));
}

export function romanizationSwitch(app: App): HTMLButtonElement {
  const element = h(
    'button',
    {
      type: 'button',
      role: 'switch',
      class: 'switch',
      'aria-checked': String(app.settings.showRomanization),
      click: () => {
        const showRomanization = !app.settings.showRomanization;
        element.setAttribute('aria-checked', String(showRomanization));
        void app.updateSettings({ showRomanization });
      },
    },
    h('span', {}, t('common.romanization')),
    h('span', { class: 'switch-track', 'aria-hidden': 'true' }),
  );
  return element;
}

export function wordEntry(word: Pick<Word, 'lao' | 'romanization' | 'meaning'> & Partial<Word>): HTMLElement {
  return h(
    'div',
    { class: 'word' },
    h('div', { class: 'word-lao' }, lao(word.lao), romanization(word.romanization)),
    h(
      'div',
      { class: 'word-meaning' },
      h('span', { class: 'meaning' }, rich(localize(word.meaning))),
      registerTag(word.register ?? 'neutral'),
    ),
    word.note && h('p', { class: 'note' }, rich(localize(word.note))),
  );
}

export function letterHeadline(letter: Letter): HTMLElement {
  return h('div', { class: 'letter-headline' }, lao(letter.lao, 'glyph'), sound(letter.sound));
}

export function tokenRow(tokens: readonly SentenceToken[]): HTMLElement {
  return h(
    'div',
    { class: 'tokens' },
    ...tokens.map((token) =>
      h(
        'span',
        { class: 'token' },
        lao(token.lao),
        romanization(token.romanization),
        h('span', { class: 'gloss' }, rich(localize(token.gloss))),
      ),
    ),
  );
}

export function sentenceEntry(sentence: Sentence): HTMLElement {
  return h(
    'div',
    { class: 'sentence' },
    registerTag(sentence.register),
    h('p', { class: 'meaning' }, rich(localize(sentence.meaning))),
    tokenRow(sentence.tokens),
  );
}
