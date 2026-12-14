// Concatenate a small ordered set of modules. No transpiler or package install.
import { readFileSync, writeFileSync } from 'node:fs';
const read = (name) =>
  readFileSync(new URL('./src/' + name, import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
    .trim();
const js = ['core', 'gif', 'webm', 'sample', 'app']
  .map((name) => '// ' + name + '.js\n' + read(name + '.js').replace(/^export /gm, ''))
  .join('\n\n');
const html = read('shell.html')
  .replace('/*styles*/', () => read('studio.css'))
  .replace('/*javascript*/', () => js);
writeFileSync(new URL('Masktake.html', import.meta.url), html + '\n');
