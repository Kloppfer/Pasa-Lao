// Compares keys and placeholders of src/locales/de and src/locales/ja.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './tools.mjs';

const dir = join(root, 'src', 'locales');
const locales = ['de', 'ja'];
const errors = [];

const areas = new Set(
  locales.flatMap((locale) => readdirSync(join(dir, locale)).filter((name) => name.endsWith('.json'))),
);
const index = readFileSync(join(dir, 'index.ts'), 'utf8');
const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

for (const area of areas) {
  const tables = {};
  for (const locale of locales) {
    const file = join(dir, locale, area);
    if (!existsSync(file)) {
      errors.push(`missing file ${locale}/${area}`);
      continue;
    }
    if (!index.includes(`./${locale}/${area}`)) errors.push(`${locale}/${area} is not imported in locales/index.ts`);
    try {
      tables[locale] = JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
      errors.push(`${locale}/${area}: ${error.message}`);
    }
  }
  if (!tables.de || !tables.ja) continue;
  for (const key of new Set([...Object.keys(tables.de), ...Object.keys(tables.ja)])) {
    for (const locale of locales) {
      const value = tables[locale][key];
      if (typeof value !== 'string' || value.trim() === '') errors.push(`${locale}/${area}: missing or empty "${key}"`);
    }
    if (key in tables.de && key in tables.ja && placeholders(tables.de[key]) !== placeholders(tables.ja[key])) {
      errors.push(`${area}: placeholders differ for "${key}"`);
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Locale keys match (${areas.size} area(s)).`);
