import { messages } from '../locales/index.ts';
import type { Locale, Localized } from './types.ts';

let current: Locale = 'de';

// The first German or Japanese entry wins; everything else falls back to German.
export function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const primary = language.toLowerCase().split(/[-_]/)[0];
    if (primary === 'ja' || primary === 'de') return primary;
  }
  return 'de';
}

export function setLocale(locale: Locale): void {
  current = locale;
}

export function getLocale(): Locale {
  return current;
}

function lookup(locale: Locale, key: string): string | undefined {
  const dot = key.indexOf('.');
  const areas = messages[locale];
  const area = key.slice(0, dot);
  const name = key.slice(dot + 1);
  if (dot < 0 || !Object.hasOwn(areas, area) || !Object.hasOwn(areas[area]!, name)) return undefined;
  return areas[area]![name];
}

export function t(key: string, params: Record<string, string | number> = {}): string {
  const text = lookup(current, key) ?? lookup('de', key) ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

export function localize(text: Localized): string {
  return text[current] || text.de;
}
