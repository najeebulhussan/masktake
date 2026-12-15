// Build two complete offline distributions from a locked, local npm install.
// The extension runs a local script file. The single HTML uses a blob worker.
import { iconPng } from './icons.mjs';
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const save = (path, data) => writeFileSync('dist/' + path, data);
const deps = 'tools/ocr/node_modules/';
const model = readFileSync(
  deps + '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
).toString('base64');
const core = read(deps + 'tesseract.js-core/tesseract-core-lstm.wasm.js');
const worker = [
  core,
  'const englishModel="' + model + '";',
  ...['privacy', 'detection', 'recognize'].map((name) =>
    read('src/' + name + '.js').replace(/^export /gm, ''),
  ),
].join('\n');
if (/<\/script/i.test(worker)) throw Error('Unexpected script delimiter');
const notices = [
  'Masktake source is MIT licensed. Third-party components retain their licenses.',
  'Tesseract.js-core 7.0.0 and English trained data from Tesseract OCR, Apache 2.0.',
  'https://github.com/naptha/tesseract.js-core · https://github.com/tesseract-ocr/tessdata_fast',
  'English data package @tesseract.js-data/eng 1.0.0 by Balearica and contributors, MIT.',
  read('LICENSE').replace(/^Copyright.*$/m, 'Copyright Balearica and contributors'),
  read(deps + 'tesseract.js-core/LICENSE'),
].join('\n\n');
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/site', { recursive: true });
cpSync('extension', 'dist/extension', { recursive: true });
const html = read('Masktake.html')
  .replace(
    "script-src 'unsafe-inline'",
    "script-src 'unsafe-inline' 'wasm-unsafe-eval'; worker-src blob:",
  )
  .replace(
    '<script>',
    () => '<script type="text/plain" id="ocrWorker">' + worker + '</script>\n<script>',
  )
  .replace(
    '</body>',
    () =>
      '<template id="third-party">' +
      notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</template>\n</body>',
  );
save('Masktake.html', html);
save(
  'site/index.html',
  html.replace(
    '<head>',
    '<head>\n<link rel="icon" href="data:image/png;base64,' + iconPng(32).toString('base64') + '">',
  ),
);
save('site/privacy.txt', read('PRIVACY.md'));
save('extension/recognize.js', worker);
save('extension/THIRD_PARTY.txt', notices);
const manifest = JSON.parse(read('extension/manifest.json'));
if (manifest.version !== JSON.parse(read('package.json')).version) throw Error('Version mismatch');
const addWasm = (str) =>
  str.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'");
manifest.icons = {};
for (const size of [16, 32, 48, 128]) {
  const icon = 'icon-' + size + '.png';
  save('extension/' + icon, iconPng(size));
  manifest.icons[size] = icon;
}
manifest.action.default_icon = manifest.icons;
manifest.content_security_policy.extension_pages = addWasm(
  manifest.content_security_policy.extension_pages,
);
save('extension/manifest.json', JSON.stringify(manifest, null, 2) + '\n');
save(
  'extension/editor.html',
  addWasm(read('extension/editor.html')).replace(
    '<head>',
    '<head>\n<meta name="packaged-ocr" content="eng">',
  ),
);
console.log('Offline HTML SHA-256', createHash('sha256').update(html).digest('hex'));
