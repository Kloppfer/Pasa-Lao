// Builds both targets, then runs the Playwright tests against them.
import { spawnSync } from 'node:child_process';
import { root } from './tools.mjs';

for (const args of [['scripts/build.mjs'], ['scripts/build.mjs', '--single'], ['--test', '--test-concurrency=1', 'tests/e2e/*.e2e.ts']]) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
