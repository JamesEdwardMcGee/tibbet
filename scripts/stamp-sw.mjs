import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Add the built app-shell files to the service worker's install cache, so the app
// opens offline even if the worker never handled an online page load.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const swPath = path.join(dist, 'sw.js');
const assetsDir = path.join(dist, 'assets');

const entries = await readdir(assetsDir, { withFileTypes: true });
const files = entries
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name)
  .sort();
const precache = ['/', ...files.map((file) => `/assets/${file}`)];

const marker = 'const PRECACHE = [];';
const source = await readFile(swPath, 'utf8');
if (!source.includes(marker)) {
  throw new Error('dist/sw.js is missing the PRECACHE marker.');
}
await writeFile(swPath, source.replace(marker, `const PRECACHE = ${JSON.stringify(precache)};`));
console.log(`Stamped ${precache.length} app-shell files into the service worker precache.`);
