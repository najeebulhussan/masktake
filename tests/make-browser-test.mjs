import { readFileSync, writeFileSync } from 'node:fs';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const artifact = read('../Masktake.html');
const suite = read('./browser.js');
const page = read('../extension/page.js').replace(/^'use strict';\s*/, "'use strict';\nreturn ");
const fixture = 'function installTestMasks(){\n' + page + '\n}\n' + read('./page-fixture.js');
writeFileSync(
  new URL('../browser-test.html', import.meta.url),
  artifact.replace(
    '</body>',
    () =>
      '<style>' +
      read('../extension/mask.css') +
      '</style><script>' +
      fixture +
      suite +
      '</script></body>',
  ),
);
