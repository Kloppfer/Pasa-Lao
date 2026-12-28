import type { Lesson, LessonProgress } from './types.ts';

// The first lesson (by order) that was never completed, or null if all are done.
export function recommendedLessonId(lessons: readonly Lesson[], progress: readonly LessonProgress[]): string | null {
  const done = new Set(progress.filter((entry) => entry.completedAt).map((entry) => entry.lessonId));
  const next = [...lessons].sort((a, b) => a.order - b.order).find((lesson) => !done.has(lesson.id));
  return next?.id ?? null;
}
