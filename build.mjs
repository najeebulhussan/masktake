// Deterministic offline build. No network, transpiler or package installation.
import { readFileSync, writeFileSync } from 'node:fs';
const read = (name) =>
  readFileSync(new URL('./src/' + name, import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
    .trim();
const write = (name, value) => writeFileSync(new URL(name, import.meta.url), value + '\n');
const bundle = (names) =>
  names
    .map((name) => '// ' + name + '.js\n' + read(name + '.js').replace(/^export /gm, ''))
    .join('\n\n');
const js = bundle([
  'core',
  'archive',
  'motion',
  'video-scan',
  'presentation',
  'tracker',
  'privacy',
  'gif',
  'webm',
  'sample',
  'coast',
  'dispatch',
  'app',
  'assist',
  'batch',
  'review',
  'follow',
  'output',
  'controls',
]);
const template = read('shell.html').replace('/*styles*/', () => read('studio.css'));
const html = template.replace('/*javascript*/', () => js);
write('Masktake.html', html);
const external = template
  .replace("script-src 'unsafe-inline'", "script-src 'self'")
  .replace(/<script>[\s\S]*?<\/script>/, '<script src="editor.js"></script>');
write('extension/editor.html', external);
write('extension/editor.js', "'use strict';\n(()=>{\n" + js + '\n})();');
write(
  'extension/page.js',
  "'use strict';\n(()=>{\n" + bundle(['privacy', 'page']) + '\nreturn applyHighlights();\n})();',
);
