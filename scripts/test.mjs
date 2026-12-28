// Type check, content check, locale key comparison, unit tests.
import { spawnSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { packageDir, root } from './tools.mjs';

function run(label, args, cleanup = () => {}) {
  console.log(`\n== ${label}`);
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  cleanup();
  if (result.status !== 0) {
    console.error(`${label} failed.`);
    process.exit(result.status ?? 1);
  }
}

// Tools may live outside the project, so tsc is told where to find their types.
const typeConfig = join(root, '.tsconfig.tools.json');
writeFileSync(typeConfig, JSON.stringify({
  extends: './tsconfig.json',
  compilerOptions: {
    paths: { playwright: [packageDir('playwright')] },
    typeRoots: [join(packageDir('@types/node'), '..')],
  },
}));
run(
  'Type check',
  [join(packageDir('typescript'), 'bin', 'tsc'), '-p', typeConfig],
  () => rmSync(typeConfig, { force: true }),
);

if (existsSync(join(root, 'scripts', 'check-content.mjs'))) {
  run('Content check', ['scripts/check-content.mjs']);
} else {
  console.log('\n== Content check SKIPPED: scripts/check-content.mjs is missing.');
}

run('Locale keys', ['scripts/check-locales.mjs']);
run('Unit tests', ['--test', 'tests/unit/*.test.ts', 'tests/ui/*.test.ts']);
