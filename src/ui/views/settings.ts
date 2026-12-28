import fontLicense from '../../../public/fonts/OFL.txt';
import { t } from '../../core/i18n.ts';
import type { Locale } from '../../core/types.ts';
import type { App, View } from '../app.ts';
import { h } from '../dom.ts';
import { romanizationSwitch } from '../parts.ts';

export function settingsView(app: App): View {
  const languages: { value: Locale | null; label: string }[] = [
    { value: null, label: t('settings.languageSystem') },
    // Language names stay in their own language.
    { value: 'de', label: 'Deutsch' },
    { value: 'ja', label: '日本語' },
  ];
  const node = h(
    'main',
    { class: 'settings' },
    h(
      'div',
      { class: 'page' },
      h('h1', { tabindex: -1 }, t('settings.title')),
      h(
        'fieldset',
        {},
        h('legend', {}, t('settings.language')),
        ...languages.map(({ value, label }) => {
          const input = h('input', { type: 'radio', name: 'locale', value: value ?? 'system', change: () => void app.updateSettings({ locale: value }) });
          input.checked = app.settings.locale === value;
          return h('label', { class: 'radio', lang: value }, input, h('span', {}, label));
        }),
      ),
      h('section', {}, romanizationSwitch(app), h('p', { class: 'aside' }, t('settings.romanizationHint'))),
      h(
        'section',
        {},
        h('h2', {}, t('settings.storage')),
        app.store.persistent ? h('p', {}, t('settings.storageOk')) : h('p', { class: 'notice' }, t('common.memoryNotice')),
      ),
      h(
        'section',
        {},
        h('h2', {}, t('settings.font')),
        h('p', {}, t('settings.fontText')),
        h('details', {}, h('summary', {}, t('settings.fontLicense')), h('pre', { lang: 'en', tabindex: 0 }, fontLicense)),
      ),
    ),
  );
  return { title: t('settings.title'), node, area: 'settings' };
}
