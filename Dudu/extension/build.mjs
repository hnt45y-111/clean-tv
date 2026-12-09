// Builds the dudu shield extension into the Android assets folder:
//   node build.mjs            (uses lists/ cache, downloads missing lists)
//   node build.mjs --refresh  (downloads fresh filter lists)
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { WebExtensionBlocker } from '@ghostery/adblocker-webextension';

const OUT = path.resolve('../app/src/main/assets/extensions/shield');
const LISTS = path.resolve('lists');
const BASE = 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/';

const MEDIUM = [
  'thirdparties/easylist/easylist.txt',
  'thirdparties/easylist/easyprivacy.txt',
  'filters/filters.txt',
  'filters/privacy.txt',
  'filters/badware.txt',
  'filters/quick-fixes.txt',
  'filters/unbreak.txt',
];
const STRONG = [
  ...MEDIUM,
  'filters/annoyances-others.txt',
  'filters/annoyances-cookies.txt',
  'thirdparties/pgl.yoyo.org/as/serverlist',
];

const refresh = process.argv.includes('--refresh');
fs.mkdirSync(LISTS, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

async function list(p) {
  const file = path.join(LISTS, p.replace(/\//g, '_'));
  if (refresh || !fs.existsSync(file)) {
    const r = await fetch(BASE + p);
    if (!r.ok) throw new Error(`${p}: ${r.status}`);
    fs.writeFileSync(file, await r.text());
  }
  let text = fs.readFileSync(file, 'utf8');
  if (p.endsWith('serverlist')) {
    // hosts file -> network filters
    text = text.split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'))
      .map((l) => `||${l.split(/\s+/).pop()}^`)
      .join('\n');
  }
  return text;
}

async function engine(name, paths, config) {
  const texts = [];
  for (const p of paths) texts.push(await list(p));
  const blocker = WebExtensionBlocker.parse(texts.join('\n'), config);
  const bin = blocker.serialize();
  fs.writeFileSync(path.join(OUT, `engine-${name}.bin`), bin);
  console.log(`engine-${name}.bin`, (bin.length / 1024 / 1024).toFixed(2), 'MB');
}

await engine('medium', MEDIUM, {
  loadCosmeticFilters: true,
  loadGenericCosmeticsFilters: false,
  loadNetworkFilters: true,
  enableMutationObserver: true,
  guessRequestTypeFromUrl: true,
});
await engine('strong', STRONG, {
  loadCosmeticFilters: true,
  loadGenericCosmeticsFilters: true,
  loadExtendedSelectors: true,
  loadNetworkFilters: true,
  enableMutationObserver: true,
  guessRequestTypeFromUrl: true,
});

for (const f of ['background', 'content']) {
  await build({
    entryPoints: [`src/${f}.js`],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'firefox115',
    outfile: path.join(OUT, `${f}.js`),
  });
}
fs.copyFileSync('manifest.json', path.join(OUT, 'manifest.json'));
console.log('shield extension ->', OUT);
