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

function isProgress(value: unknown): value is LessonProgress {
  if (typeof value !== 'object' || value === null) return false;
  const { lessonId, completedAt, timesCompleted, lastMistakes } = value as Partial<LessonProgress>;
  return (
    typeof lessonId === 'string' &&
    (completedAt === undefined || typeof completedAt === 'string') &&
    typeof timesCompleted === 'number' &&
    typeof lastMistakes === 'number'
  );
}

// Every write raises the revision, also the one that clears a session. A tab that has not seen
// the latest revision holds an outdated session and must not store it.
interface SessionRecord {
  revision: number;
  state: SessionState | null;
}

function toRecord(value: unknown): SessionRecord {
  if (typeof value !== 'object' || value === null) return { revision: 0, state: null };
  if ('revision' in value && typeof value.revision === 'number') return value as SessionRecord;
  return { revision: 0, state: value as SessionState }; // stored before revisions existed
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
      (all) => all.filter(isProgress).forEach((entry) => remember('progress', entry.lessonId, entry)),
    );
  }

  const knownRevisions = new Map<string, number>();
  // Session access runs strictly in order, so that each step knows the revision of the one before.
  let lastStep: Promise<unknown> = Promise.resolve();
  const inOrder = <T>(step: () => Promise<T>): Promise<T> => {
    const result = lastStep.then(step, step);
    lastStep = result;
    return result;
  };
  const writeSession = (lessonId: string, state: SessionState | null): Promise<void> =>
    inOrder(async () => {
      const known = knownRevisions.get(lessonId) ?? 0;
      let written = known;
      await update('sessions', lessonId, (old) => {
        const { revision } = toRecord(old);
        if (state !== null && revision !== known) {
          written = known;
          return old; // another tab was faster
        }
        written = Math.max(revision, known) + 1;
        return { revision: written, state } satisfies SessionRecord;
      });
      knownRevisions.set(lessonId, written);
    });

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
      return (await use((backend) => backend.getAll('progress'))).filter(isProgress);
    },
    async completeLesson(lessonId, mistakes) {
      const completedAt = new Date().toISOString();
      const next = await update('progress', lessonId, (old): LessonProgress => ({
        lessonId,
        completedAt,
        timesCompleted: (isProgress(old) ? old.timesCompleted : 0) + 1,
        lastMistakes: mistakes,
      }));
      return next as LessonProgress;
    },
    async getSession(lessonId) {
      return inOrder(async () => {
        const { revision, state } = toRecord(await get('sessions', lessonId));
        knownRevisions.set(lessonId, revision);
        return state;
      });
    },
    async saveSession(state) {
      await writeSession(state.lessonId, state);
    },
    async clearSession(lessonId) {
      await writeSession(lessonId, null);
    },
  };
}
