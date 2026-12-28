// Bundles the text areas per language.
import type { Locale } from '../core/types.ts';
import deCommon from './de/common.json' with { type: 'json' };
import deLesson from './de/lesson.json' with { type: 'json' };
import dePath from './de/path.json' with { type: 'json' };
import dePractice from './de/practice.json' with { type: 'json' };
import deSettings from './de/settings.json' with { type: 'json' };
import jaCommon from './ja/common.json' with { type: 'json' };
import jaLesson from './ja/lesson.json' with { type: 'json' };
import jaPath from './ja/path.json' with { type: 'json' };
import jaPractice from './ja/practice.json' with { type: 'json' };
import jaSettings from './ja/settings.json' with { type: 'json' };

export type Messages = Record<string, Record<string, string>>; // area -> name -> text

export const messages: Record<Locale, Messages> = {
  de: { common: deCommon, lesson: deLesson, path: dePath, practice: dePractice, settings: deSettings },
  ja: { common: jaCommon, lesson: jaLesson, path: jaPath, practice: jaPractice, settings: jaSettings },
};
