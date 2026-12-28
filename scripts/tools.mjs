// Locates build tools: local node_modules, then TOOLS_DIR, then the preinstalled folder.
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const searchDirs = [join(root, 'node_modules'), process.env.TOOLS_DIR, '/opt/npm-tools/node_modules'].filter(Boolean);

export function packageDir(name) {
  for (const dir of searchDirs) {
    const candidate = join(dir, name);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
  }
  throw new Error(`Package "${name}" not found in: ${searchDirs.join(', ')}`);
}

export function loadPackage(name) {
  return createRequire(import.meta.url)(packageDir(name));
}

export function loadPlaywright() {
  const browsers = '/opt/pw-browsers';
  if (!process.env.PLAYWRIGHT_BROWSERS_PATH && existsSync(browsers)) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = browsers;
  }
  return loadPackage('playwright');
}
