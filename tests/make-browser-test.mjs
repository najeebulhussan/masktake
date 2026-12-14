// Build an offline page that runs the integration suite without requesting screen access.
import { readFileSync, writeFileSync } from 'node:fs';
const artifact = readFileSync(new URL('../Masktake.html', import.meta.url), 'utf8');
const suite = readFileSync(new URL('./browser.js', import.meta.url), 'utf8');
writeFileSync(
  new URL('../browser-test.html', import.meta.url),
  artifact.replace('</body>', () => '<script>' + suite + '</script></body>'),
);
