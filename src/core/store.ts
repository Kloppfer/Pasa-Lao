import type { LessonProgress, SessionState, Settings, Store } from './types.ts';

const DB_NAME = 'pasa-lao';
const DB_VERSION = 1;
const OPEN_TIMEOUT_MS = 3000;
const SETTINGS_KEY = 'settings';

type Area = 'settings' | 'progress' | 'sessions';
const AREAS: readonly Area[] = ['settings', 'progress', 'sessions'];

interface Backend {
  get(area: Area, key: string): Promise<unknown>;
  getAll(area: Area): Promise<unknown[]>;
  // Atomic read-modify-write; returning undefined deletes the entry.
  update(area: Area, key: string, change: (old: unknown) => unknown): Promise<unknown>;
}

function memoryBackend(data = new Map<Area, Map<string, unknown>>(AREAS.map((area) => [area, new Map()]))): Backend {
  return {
    async get(area, key) {
      return structuredClone(data.get(area)!.get(key));
    },
    async getAll(area) {
      return structuredClone([...data.get(area)!.values()]);
    },
    async update(area, key, change) {
      const next = change(structuredClone(data.get(area)!.get(key)));
      if (next === undefined) data.get(area)!.delete(key);
      else data.get(area)!.set(key, structuredClone(next));
      return next;
    },
  };
}

function idbBackend(db: IDBDatabase): Backend {
  const run = <T>(area: Area, mode: IDBTransactionMode, work: (store: IDBObjectStore) => () => T): Promise<T> =>
    new Promise((resolve, reject) => {
      const transaction = db.transaction(area, mode);
      const result = work(transaction.objectStore(area));
      transaction.oncomplete = () => resolve(result());
      transaction.onabort = () => reject(transaction.error ?? new Error('Transaction aborted'));
    });
  return {
    get: (area, key) =>
      run(area, 'readonly', (store) => {
        const request = store.get(key);
        return () => request.result as unknown;
      }),
    getAll: (area) =>
      run(area, 'readonly', (store) => {
        const request = store.getAll();
        return () => request.result as unknown[];
      }),
    update: (area, key, change) =>
      run(area, 'readwrite', (store) => {
        let next: unknown;
        const request = store.get(key);
        request.onsuccess = () => {
          next = change(request.result);
          if (next === undefined) store.delete(key);
          else store.put(next, key);
        };
        return () => next;
      }),
  };
}

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (db: IDBDatabase | null): void => {
      if (settled) {
        db?.close(); // opened after we gave up
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(db);
    };
    // Some browsers never answer an open request.
    const timer = setTimeout(() => settle(null), OPEN_TIMEOUT_MS);
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        for (const area of AREAS) {
          if (!request.result.objectStoreNames.contains(area)) request.result.createObjectStore(area);
        }
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close();
        settle(request.result);
      };
      request.onerror = () => settle(null);
      request.onblocked = () => settle(null);
    } catch {
      settle(null);
    }
  });
}

function toSettings(value: unknown): Settings {
  const stored = (value ?? {}) as Partial<Settings>;
  return {
    locale: stored.locale === 'de' || stored.locale === 'ja' ? stored.locale : null,
    showRomanization: typeof stored.showRomanization === 'boolean' ? stored.showRomanization : true,
  };
}

export async function openStore(): Promise<Store> {
  const db = await openDatabase();
  let primary = db ? idbBackend(db) : null;
  // Mirror of everything seen or written, used once the database fails.
  const mirrorData = new Map<Area, Map<string, unknown>>(AREAS.map((area) => [area, new Map()]));
  const memory = memoryBackend(mirrorData);

  async function use<T>(work: (backend: Backend) => Promise<T>, mirror?: (result: T) => void): Promise<T> {
    if (primary) {
      try {
        const result = await work(primary);
        mirror?.(result);
        return result;
      } catch (error) {
        console.warn('Storage failed, continuing in memory', error);
        primary = null;
      }
    }
    return work(memory);
  }

  const remember = (area: Area, key: string, value: unknown): void => {
    if (value === undefined) mirrorData.get(area)!.delete(key);
    else mirrorData.get(area)!.set(key, structuredClone(value));
  };
  const get = (area: Area, key: string): Promise<unknown> =>
    use((backend) => backend.get(area, key), (value) => remember(area, key, value));
  const update = (area: Area, key: string, change: (old: unknown) => unknown): Promise<unknown> =>
    use((backend) => backend.update(area, key, change), (value) => remember(area, key, value));

  // Load existing data into the mirror so that a later failure loses nothing.
  if (primary) {
    await get('settings', SETTINGS_KEY);
    await use(
      (backend) => backend.getAll('progress'),
      (all) => (all as LessonProgress[]).forEach((entry) => remember('progress', entry.lessonId, entry)),
    );
  }

  return {
    get persistent() {
      return primary !== null;
    },
    async getSettings() {
      return toSettings(await get('settings', SETTINGS_KEY));
    },
    async saveSettings(patch) {
      const defined = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
      const next = await update('settings', SETTINGS_KEY, (old) => toSettings({ ...toSettings(old), ...defined }));
      return next as Settings;
    },
    async getAllProgress() {
      return (await use((backend) => backend.getAll('progress'))) as LessonProgress[];
    },
    async completeLesson(lessonId, mistakes) {
      const completedAt = new Date().toISOString();
      const next = await update('progress', lessonId, (old): LessonProgress => ({
        lessonId,
        completedAt,
        timesCompleted: ((old as LessonProgress | undefined)?.timesCompleted ?? 0) + 1,
        lastMistakes: mistakes,
      }));
      return next as LessonProgress;
    },
    async getSession(lessonId) {
      return ((await get('sessions', lessonId)) as SessionState | undefined) ?? null;
    },
    async saveSession(state) {
      await update('sessions', state.lessonId, () => state);
    },
    async clearSession(lessonId) {
      await update('sessions', lessonId, () => undefined);
    },
  };
}
