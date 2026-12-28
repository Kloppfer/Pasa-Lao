// Registers the service worker. An update waits until the learner accepts it or all pages are closed.
export function enableOffline(onUpdateReady: (activate: () => void) => void): void {
  if (__SINGLE_FILE__ || !('serviceWorker' in navigator)) return;
  void register(onUpdateReady).catch((error: unknown) => console.warn('Offline use is not available', error));
}

async function register(onUpdateReady: (activate: () => void) => void): Promise<void> {
  const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  const offer = (worker: ServiceWorker): void =>
    onUpdateReady(() => {
      // Only this page reloads; others keep running with what they have loaded.
      const reloadIfDone = (): boolean => {
        const done = worker.state === 'activated' || worker.state === 'redundant';
        if (done) location.reload();
        return done;
      };
      if (reloadIfDone()) return; // already accepted in another tab
      // "controllerchange" would miss pages without a controller, for example after a forced reload.
      worker.addEventListener('statechange', reloadIfDone);
      worker.postMessage('activate-update');
    });
  const watch = (worker: ServiceWorker | null): void => {
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && registration.active) offer(worker);
    });
  };
  if (registration.waiting && registration.active) offer(registration.waiting);
  watch(registration.installing);
  registration.addEventListener('updatefound', () => watch(registration.installing));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void registration.update().catch(() => undefined); // offline
  });
}
