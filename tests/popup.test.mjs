import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../extension/popup.js', import.meta.url), 'utf8');
async function popup(url) {
  const elements = {},
    calls = [];
  const document = {
    getElementById(id) {
      return (elements[id] ??= {
        focus() {
          this.focused = true;
        },
      });
    },
  };
  const chrome = {
    runtime: {
      getManifest: () => ({ version: '0.5.0' }),
      getURL: (name) => 'chrome-extension://test/' + name,
    },
    tabs: {
      query: async () => [{ url, id: 55 }],
      create: ({ url }) => calls.push(url),
    },
    scripting: {
      async executeScript({ files, target, func, args }) {
        assert.equal(target.tabId, 55);
        if (files) {
          calls.push(files[0]);
          return [{ result: { count: 4, partial: false } }];
        }
        return [{ result: func(...args) }];
      },
      async insertCSS({ files, origin }) {
        calls.push('insert ' + files[0] + ' ' + origin);
      },
      async removeCSS({ files, origin }) {
        calls.push('remove ' + files[0] + ' ' + origin);
      },
    },
  };
  vm.runInNewContext(source, { document, chrome });
  await new Promise((r) => setImmediate(r));
  return { elements, calls };
}
test('Popup starts inactive, injects on request and removes the same CSS', async () => {
  const { elements, calls } = await popup('https://example.test/');
  assert.deepEqual(calls, []);
  assert.equal(elements.state.textContent, 'Off');
  assert.equal(elements.start.focused, true);
  await elements.start.onclick();
  assert.equal(elements.state.textContent, '4 covered');
  assert.equal(elements.start.hidden, true);
  await elements.stop.onclick();
  assert.equal(elements.state.textContent, 'Off');
  elements.open.onclick();
  assert.deepEqual(calls, [
    'insert mask.css USER',
    'page.js',
    'remove mask.css USER',
    'chrome-extension://test/editor.html',
  ]);
});
test('Popup avoids injection on restricted pages', async () => {
  const { elements, calls } = await popup('chrome://settings/');
  assert.equal(elements.start.disabled, true);
  assert.equal(elements.state.textContent, 'Unavailable');
  assert.deepEqual(calls, []);
});
test('Popup shows the manifest version and opens batch import without touching the page', async () => {
  const { elements, calls } = await popup('https://example.test/');
  assert.equal(elements.version.textContent, 'v0.5.0');
  elements.openBatch.onclick();
  assert.deepEqual(calls, ['chrome-extension://test/editor.html#batch-import']);
});
