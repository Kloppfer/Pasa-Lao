// Builds dist/ (default) or dist-single/pasa-lao.html (--single).
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { loadPackage, root } from './tools.mjs';

const esbuild = loadPackage('esbuild');
const single = process.argv.includes('--single');
const publicDir = join(root, 'public');
const lessonDir = join(root, 'content', 'lessons');
const outDir = join(root, single ? 'dist-single' : 'dist');

function lessonFiles() {
  if (!existsSync(lessonDir)) return [];
  return readdirSync(lessonDir).filter((name) => name.endsWith('.json')).sort();
}

// Replaces the Node file reader in src/core/lesson-files.ts with static JSON imports.
const lessonPlugin = {
  name: 'lessons',
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/]core[\\/]lesson-files\.ts$/ }, () => {
      const files = lessonFiles();
      const imports = files.map((file, i) => `import lesson${i} from ${JSON.stringify(join(lessonDir, file))};`);
      const list = files.map((_, i) => `lesson${i}`).join(', ');
      return { contents: `${imports.join('\n')}\nexport default [${list}];\n`, loader: 'js', resolveDir: root };
    });
  },
};

// CSS url() paths are relative to public/: kept as they are in dist/, inlined in the single file.
const publicAssetPlugin = {
  name: 'public-assets',
  setup(build) {
    build.onResolve({ filter: /./ }, (args) => {
      if (args.kind !== 'url-token' || /^(data:|#|https?:)/.test(args.path)) return undefined;
      const file = join(publicDir, args.path.split(/[?#]/)[0]);
      if (args.path.startsWith('/')) return { errors: [{ text: `Absolute url() is not allowed: ${args.path}` }] };
      if (!existsSync(file)) return { errors: [{ text: `url() target missing in public/: ${args.path}` }] };
      return single ? { path: file } : { path: args.path, external: true };
    });
  },
};

const common = {
  absWorkingDir: root,
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  charset: 'utf8',
  minify: true,
  legalComments: 'none',
  logLevel: 'warning',
  define: { __SINGLE_FILE__: String(single) },
  plugins: [lessonPlugin, publicAssetPlugin],
  loader: {
    '.ttf': 'dataurl',
    '.woff2': 'dataurl',
    '.png': 'dataurl',
    '.svg': 'dataurl',
    '.jpg': 'dataurl',
  },
  write: false,
};

async function bundle(entry) {
  const result = await esbuild.build({ ...common, entryPoints: [entry], outfile: 'out' + (entry.endsWith('.css') ? '.css' : '.js') });
  return result.outputFiles[0].text;
}

function listFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

function replaceOnce(html, search, replacement) {
  if (!html.includes(search)) throw new Error(`src/index.html must contain: ${search}`);
  return html.replace(search, () => replacement);
}

const SCRIPT_TAG = '<script src="./main.js"></script>';
const STYLE_TAG = '<link rel="stylesheet" href="./styles.css">';

if (lessonFiles().length === 0) console.warn('Warning: no lessons in content/lessons/, building without content.');

const script = await bundle('src/ui/main.ts');
const styles = await bundle('src/ui/styles.css');
let html = readFileSync(join(root, 'src', 'index.html'), 'utf8');

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

if (single) {
  html = replaceOnce(html, STYLE_TAG, `<style>${styles.replace(/<\/style/gi, '<\\/style')}</style>`);
  html = replaceOnce(html, SCRIPT_TAG, `<script>${script.replace(/<\/script/gi, '<\\/script')}</script>`);
  // The manifest is useless without a server, icons are inlined.
  html = html.replace(/[ \t]*<link[^>]*rel="manifest"[^>]*>\r?\n?/g, '');
  html = html.replace(/(<link[^>]*rel="(?:icon|apple-touch-icon)"[^>]*href=")(?:\.\/)?([^":]+)(")/g, (_, before, path, after) => {
    const type = path.endsWith('.svg') ? 'image/svg+xml' : 'image/png';
    return `${before}data:${type};base64,${readFileSync(join(publicDir, path)).toString('base64')}${after}`;
  });
  writeFileSync(join(outDir, 'pasa-lao.html'), html);
  console.log('Built dist-single/pasa-lao.html');
} else {
  if (!html.includes(SCRIPT_TAG) || !html.includes(STYLE_TAG)) {
    throw new Error(`src/index.html must contain: ${STYLE_TAG} and ${SCRIPT_TAG}`);
  }
  if (existsSync(publicDir)) cpSync(publicDir, outDir, { recursive: true });
  writeFileSync(join(outDir, 'index.html'), html);
  writeFileSync(join(outDir, 'main.js'), script);
  writeFileSync(join(outDir, 'styles.css'), styles);

  // Optional service worker: gets the file list and a content hash for its cache name.
  if (existsSync(join(root, 'src', 'sw.ts'))) {
    const files = listFiles(outDir);
    const hash = createHash('sha256');
    for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));
    const source = readFileSync(join(root, 'src', 'sw.ts'));
    const result = await esbuild.build({
      ...common,
      entryPoints: ['src/sw.ts'],
      outfile: 'sw.js',
      define: {
        ...common.define,
        __PRECACHE_FILES__: JSON.stringify(['./', ...files.map((file) => `./${file}`)]),
        __BUILD_VERSION__: JSON.stringify(hash.update(source).digest('hex').slice(0, 12)),
      },
    });
    writeFileSync(join(outDir, 'sw.js'), result.outputFiles[0].text);
  }
  console.log('Built dist/');
}
