import lessonFiles from './lesson-files.ts';
import type { Lesson } from './types.ts';

export const lessons: Lesson[] = [...(lessonFiles as Lesson[])].sort((a, b) => a.order - b.order);
