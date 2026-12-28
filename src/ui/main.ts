// Placeholder entry point, to be replaced by the UI task.
import { lessons } from '../core/content.ts';
import { detectLocale, setLocale, t } from '../core/i18n.ts';

const locale = detectLocale(navigator.languages);
setLocale(locale);
document.documentElement.lang = locale;

const app = document.querySelector('#app')!;
const title = document.createElement('h1');
title.textContent = t('common.appName');
const count = document.createElement('p');
count.textContent = t('common.lessonCount', { count: lessons.length });
app.replaceChildren(title, count);
