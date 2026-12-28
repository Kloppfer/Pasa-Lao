// Bundles the text areas per language. Placeholder, owned by the UI task.
import type { Locale } from '../core/types.ts';
import deCommon from './de/common.json' with { type: 'json' };
import jaCommon from './ja/common.json' with { type: 'json' };

export type Messages = Record<string, Record<string, string>>; // area -> name -> text

export const messages: Record<Locale, Messages> = {
  de: { common: deCommon },
  ja: { common: jaCommon },
};
