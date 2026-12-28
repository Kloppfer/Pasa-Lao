// Small DOM helpers. Text always goes through text nodes, never through innerHTML.
import { splitLao } from './lao-text.ts';

export type Child = Node | string | null | false | undefined;
type Props = Record<string, string | number | boolean | null | undefined | ((event: Event) => void)>;

// Functions become listeners ("click"), false/null attributes are left out, true gives an empty attribute.
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') element.addEventListener(name, value);
    else if (value === true) element.setAttribute(name, '');
    else if (value !== false && value !== null && value !== undefined) element.setAttribute(name, String(value));
  }
  element.append(...children.filter((child): child is Node | string => child !== null && child !== undefined && child !== false));
  return element;
}

// German or Japanese text that may contain Lao words.
export function rich(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  for (const part of splitLao(text)) {
    fragment.append(part.lao ? h('span', { lang: 'lo', class: 'lao-inline' }, part.text) : part.text);
  }
  return fragment;
}

export function lao(text: string, className = ''): HTMLElement {
  return h('span', { lang: 'lo', class: `lao ${className}`.trim() }, text);
}

// Hidden by CSS when the learner switches the romanization off.
export function romanization(text: string): HTMLElement {
  return h('span', { lang: 'lo-Latn', class: 'latin romanization' }, text);
}

// The sound of a letter: always visible.
export function sound(text: string): HTMLElement {
  return h('span', { lang: 'lo-Latn', class: 'latin sound' }, text);
}

export function hidden(text: string): HTMLElement {
  return h('span', { class: 'visually-hidden' }, text);
}

// Scrolls only if needed: bars are not pinned when space is short, see --pin in styles.css.
export function reveal(element: HTMLElement): void {
  const { top, bottom } = element.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight) element.scrollIntoView({ block: 'end' });
}

const ICONS = {
  back: 'M15 4 7 12l8 8',
  close: 'M5 5l14 14M19 5 5 19',
  check: 'M4 13l5 5L20 6',
  cross: 'M6 6l12 12M18 6 6 18',
  learn: 'M12 2l10 10-10 10L2 12zM12 8l4 4-4 4-4-4z',
  settings: 'M3 7h9M18 7h3M3 17h3M12 17h9M12 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0M6 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  half: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 3',
  flag: 'M6 21V4h12l-3 4 3 4H6',
} as const;

export type IconName = keyof typeof ICONS;

export function icon(name: IconName): SVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}
