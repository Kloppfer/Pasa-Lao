// Builds the app and publishes dist/ to the gh-pages branch. Run the tests first.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (args, options = {}) => execFileSync('git', args, { cwd: root, encoding: 'utf8', ...options }).trim();

if (git(['status', '--porcelain'])) {
  console.error('Commit all changes before deploying.');
  process.exit(1);
}
execFileSync(process.execPath, [join(root, 'scripts/build.mjs')], { stdio: 'inherit' });

const work = mkdtempSync(join(tmpdir(), 'pasa-lao-deploy-'));
try {
  const site = join(work, 'site');
  cpSync(join(root, 'dist'), site, { recursive: true });
  writeFileSync(join(site, '.nojekyll'), '');
  // A separate index keeps the working copy untouched.
  const env = { ...process.env, GIT_INDEX_FILE: join(work, 'index'), GIT_DIR: join(root, '.git') };
  git(['--work-tree', site, 'add', '--all', '--force', '.'], { env, cwd: site });
  const tree = git(['write-tree'], { env });
  const remote = git(['ls-remote', 'origin', 'refs/heads/gh-pages']).split(/\s/)[0];
  if (remote) git(['fetch', '--quiet', 'origin', 'gh-pages']);
  const message = `Deploy ${git(['rev-parse', '--short', 'HEAD'])}`;
  const commit = git(['commit-tree', tree, '-m', message, ...(remote ? ['-p', remote] : [])]);
  git(['push', 'origin', `${commit}:refs/heads/gh-pages`]);
  console.log(message);
} finally {
  rmSync(work, { recursive: true, force: true });
}
