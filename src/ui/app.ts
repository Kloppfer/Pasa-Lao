// What the views need from the running app.
import type { Lesson, LessonProgress, SessionState, Settings, Store } from '../core/types.ts';
import type { Route } from './routes.ts';

export interface App {
  readonly store: Store;
  readonly lessons: readonly Lesson[];
  settings: Settings;
  // The session the learner chose to start or continue. Without it the practice route asks first.
  session: SessionState | null;
  // Pending write of a finished lesson, awaited before progress is read.
  completion: Promise<unknown>;
  progress(): Promise<LessonProgress[]>;
  savedSession(lesson: Lesson): Promise<SessionState | null>;
  go(route: Route, options?: { replace?: boolean }): void;
  updateSettings(patch: Partial<Settings>): Promise<void>;
}

export interface View {
  title: string;
  node: HTMLElement;
  area: 'path' | 'settings' | null; // null hides the main navigation
}
