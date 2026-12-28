// Entry point: opens the storage, follows the hash routes and swaps the views.
import { lessons } from '../core/content.ts';
import { detectLocale, setLocale, t } from '../core/i18n.ts';
import { resumeSession } from '../core/resume.ts';
import { openStore } from '../core/store.ts';
import type { App, View } from './app.ts';
import { h, icon } from './dom.ts';
import { enableOffline } from './offline.ts';
import { button, link } from './parts.ts';
import { guardTaps, ignoreTaps } from './taps.ts';
import { parseRoute, routeHash, type Route } from './routes.ts';
import { doneView } from './views/done.ts';
import { lessonView } from './views/lesson.ts';
import { pathView } from './views/path.ts';
import { practiceView } from './views/practice.ts';
import { settingsView } from './views/settings.ts';

const root = document.querySelector<HTMLElement>('#app')!;

function applyLocale(app: App): void {
  const locale = app.settings.locale ?? detectLocale(navigator.languages);
  setLocale(locale);
  document.documentElement.lang = locale;
}

function applyRomanization(app: App): void {
  document.documentElement.classList.toggle('no-romanization', !app.settings.showRomanization);
}

async function start(): Promise<void> {
  const store = await openStore();
  let route = parseRoute(location.hash);
  let rendering = 0;
  let activateUpdate: (() => void) | null = null;

  // Keeps the address in step with the view. Neighbouring entries never share an address,
  // because the back button would then seem dead.
  const setAddress = (target: Route, replace: boolean): void => {
    const current = routeHash(route);
    const next = routeHash(target);
    route = target;
    if (next === current) return;
    try {
      const url = location.href.split('#')[0] + next;
      const state = history.state as { previous?: string } | null; // survives a reload
      if (!replace) history.pushState({ previous: current }, '', url);
      else if (state?.previous === next) history.back();
      else history.replaceState(state, '', url);
    } catch {
      // Some preview frames forbid history changes; the app still moves on.
    }
  };

  const app: App = {
    store,
    lessons,
    settings: await store.getSettings(),
    session: null,
    completion: Promise.resolve(),
    async progress() {
      await app.completion;
      return store.getAllProgress();
    },
    async savedSession(lesson) {
      await app.completion;
      return resumeSession(lesson, await store.getSession(lesson.id));
    },
    go(target, { replace = false } = {}) {
      ignoreTaps();
      setAddress(target, replace);
      void render(true);
    },
    async updateSettings(patch) {
      const before = app.settings.locale;
      app.settings = { ...app.settings, ...patch };
      applyRomanization(app);
      const wasPersistent = store.persistent;
      await store.saveSettings(patch);
      if (app.settings.locale === before && store.persistent === wasPersistent) return;
      applyLocale(app);
      if (route.name !== 'settings') return; // never rebuild a running exercise
      await render(false);
      root.querySelector<HTMLElement>('input[name=locale]:checked')?.focus();
    },
  };

  const createView = async (target: Route): Promise<View> => {
    // Leaving the exercises means being asked again before going on.
    if (target.name !== 'practice') app.session = null;
    if (target.name === 'settings') return settingsView(app);
    if (target.name === 'path') return pathView(app);
    const lesson = lessons.find((entry) => entry.id === target.lessonId);
    if (!lesson) return redirect({ name: 'path' });
    if (target.name === 'practice') return practiceView(app, lesson) ?? redirect({ name: 'lesson', lessonId: lesson.id });
    if (target.name === 'done') return (await doneView(app, lesson)) ?? redirect({ name: 'lesson', lessonId: lesson.id });
    return lessonView(app, lesson);
  };

  const redirect = (target: Route): Promise<View> => {
    setAddress(target, true);
    return createView(target);
  };

  const updateNotice = (): HTMLElement | null =>
    activateUpdate &&
    h('div', { class: 'update', role: 'status' }, h('p', {}, t('common.updateReady')), button(t('common.updateNow'), '', activateUpdate));

  const navigation = (area: View['area']): HTMLElement => {
    const item = (target: 'path' | 'settings', name: 'learn' | 'settings', label: string): HTMLElement => {
      const element = link({ name: target }, 'nav-link', icon(name), h('span', {}, label));
      if (area === target) element.setAttribute('aria-current', 'page');
      return element;
    };
    return h('nav', { 'aria-label': t('common.navLabel') }, item('path', 'learn', t('common.navLearn')), item('settings', 'settings', t('common.navSettings')));
  };

  const render = async (moveFocus: boolean): Promise<void> => {
    const id = ++rendering;
    const view = await createView(route);
    if (id !== rendering) return; // a newer navigation has overtaken this one
    root.replaceChildren(
      view.node,
      ...(view.area ? [h('div', { class: 'dock' }, updateNotice(), navigation(view.area))] : []),
    );
    ignoreTaps();
    document.title = t('common.pageTitle', { title: view.title });
    if (moveFocus) {
      window.scrollTo(0, 0);
      root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    }
  };

  window.addEventListener('hashchange', () => {
    const target = parseRoute(location.hash);
    if (routeHash(target) === routeHash(route)) return; // the view is already there, see setAddress()
    route = target;
    void render(true);
  });
  // Links are handled here because "#/..." does not resolve reliably inside preview frames.
  root.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = (event.target as Element).closest('a')?.getAttribute('href');
    if (!target?.startsWith('#/')) return;
    event.preventDefault();
    app.go(parseRoute(target), { replace: route.name === 'practice' });
  });

  guardTaps(root);
  applyLocale(app);
  applyRomanization(app);
  await render(false);
  enableOffline((activate) => {
    activateUpdate = activate;
    root.querySelector('.update')?.remove();
    root.querySelector('.dock')?.prepend(updateNotice()!);
  });
}

start().catch((error: unknown) => {
  console.error(error);
  root.replaceChildren(
    h('main', { class: 'page' }, h('p', { class: 'notice' }, t('common.startError')), button(t('common.reload'), 'primary', () => location.reload())),
  );
});
