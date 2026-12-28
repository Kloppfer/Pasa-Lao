// Node version, used by tests. scripts/build.mjs replaces this module with static JSON imports.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { Lesson } from './types.ts';

const dir = new URL('../../content/lessons/', import.meta.url);

const files: Lesson[] = existsSync(dir)
  ? readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .sort()
      .map((name) => JSON.parse(readFileSync(new URL(name, dir), 'utf8')) as Lesson)
  : [];

export default files;
