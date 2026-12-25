import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (...parts) => path.join(root, 'public', ...parts);
const store = (...parts) => path.join(root, 'store-assets', ...parts);

const iconSvg = await readFile(pub('icon-source.svg'));
const maskableSvg = await readFile(pub('icon-maskable-source.svg'));

async function png(svg, size) {
  return sharp(svg, { density: 300 }).resize(size, size).png().toBuffer();
}

await mkdir(pub('icons'), { recursive: true });
await mkdir(store(), { recursive: true });

const outputs = [
  [pub('icons', 'icon-192.png'), iconSvg, 192],
  [pub('icons', 'icon-512.png'), iconSvg, 512],
  [pub('icons', 'apple-touch-icon.png'), iconSvg, 180],
  [pub('icons', 'favicon-32.png'), iconSvg, 32],
  [pub('icons', 'icon-maskable-512.png'), maskableSvg, 512],
  [store('store-logo-300.png'), iconSvg, 300],
];

for (const [file, svg, size] of outputs) {
  await writeFile(file, await png(svg, size));
}

// A 1200x630 share image, used by Open Graph and store materials.
const og = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#F4EFE6"/>
  <circle cx="1060" cy="70" r="210" fill="#F2C84B"/>
  <circle cx="1090" cy="610" r="170" fill="#EF5B2A"/>
  <rect x="64" y="64" width="118" height="118" rx="28" fill="#1E3B30"/>
  <g transform="translate(123 124) scale(0.2)">
    <g transform="rotate(-17) translate(-8 6)"><rect x="-102" y="-140" width="204" height="276" rx="32" fill="#F2C84B" stroke="#1D1B16" stroke-width="12"/></g>
    <g transform="rotate(13) translate(6 4)"><rect x="-102" y="-140" width="204" height="276" rx="32" fill="#EF5B2A" stroke="#1D1B16" stroke-width="12"/></g>
    <rect x="-102" y="-140" width="204" height="276" rx="32" fill="#FBF7EE" stroke="#1D1B16" stroke-width="12"/>
    <circle cx="-46" cy="-70" r="25" fill="#EF5B2A"/>
    <rect x="-46" y="-6" width="112" height="17" rx="8.5" fill="#1D1B16"/>
    <rect x="-46" y="32" width="84" height="17" rx="8.5" fill="#1D1B16"/>
    <rect x="-46" y="70" width="52" height="17" rx="8.5" fill="#1D1B16"/>
  </g>
  <text x="64" y="300" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="148" fill="#1D1B16" letter-spacing="-5">tibbet.</text>
  <text x="68" y="380" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="62" fill="#1D1B16">Little tools. Good days.</text>
  <text x="70" y="448" font-family="Arial, Helvetica, sans-serif" font-size="26" fill="#5E5A50">Ten small, satisfying tools for everyday computer chores.</text>
  <text x="70" y="490" font-family="Arial, Helvetica, sans-serif" font-size="26" fill="#5E5A50">Works offline. No account. Files and notes stay on your device.</text>
  <g transform="translate(70 548)">
    <rect width="390" height="52" rx="26" fill="#1D1B16"/>
    <text x="195" y="34" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="20" letter-spacing="1.5" fill="#FBF7EE">TEN LITTLE TOOLS · ONE DECK</text>
  </g>
</svg>`;
await writeFile(pub('og-image.png'), await sharp(Buffer.from(og)).png().toBuffer());

// Text-reader files for Grab Text, served from our own site so images never go to a third party.
const ocrFiles = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'eng.traineddata.gz'],
  ['node_modules/tesseract.js/LICENSE.md', 'LICENSE-tesseract.js.txt'],
  ['node_modules/tesseract.js-core/LICENSE', 'LICENSE-tesseract.js-core.txt'],
];
await rm(pub('ocr'), { recursive: true, force: true });
await mkdir(pub('ocr'), { recursive: true });
for (const [from, to] of ocrFiles) {
  await copyFile(path.join(root, from), pub('ocr', to));
}
await writeFile(
  pub('ocr', 'THIRD-PARTY.txt'),
  [
    'Text reader files bundled with Tibbet (Grab Text):',
    '- tesseract.js 7.0.0 (Apache-2.0): worker.min.js',
    '- tesseract.js-core 7.0.0 (Apache-2.0): tesseract-core-simd-lstm.wasm.js',
    '- @tesseract.js-data/eng 1.0.0 (MIT): eng.traineddata.gz',
    '',
    'These files run in your browser. They do not send your images or text anywhere.',
    '',
  ].join('\n'),
);

// JPEG copies of the 1440x900 Store PNGs, referenced by the web manifest.
let shotCount = 0;
try {
  const shotDir = store('screenshots');
  const files = (await readdir(shotDir)).filter((file) => file.endsWith('.png')).sort();
  shotCount = files.length;
  await rm(pub('screenshots'), { recursive: true, force: true });
  await mkdir(pub('screenshots'), { recursive: true });
  for (const file of files) {
    await sharp(path.join(shotDir, file))
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(pub('screenshots', file.replace(/\.png$/, '.jpg')));
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  console.warn('No store screenshots found; skipped manifest JPEGs.');
}
console.log(`Generated icons, store logo, share image, text-reader files, and ${shotCount} manifest screenshot JPEGs.`);
