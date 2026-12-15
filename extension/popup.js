// Code in the isolated world returns aggregate status, never matched text.
const el = (id) => document.getElementById(id);
el('version').textContent = 'v' + chrome.runtime.getManifest().version;
el('openBatch').onclick = () =>
  chrome.tabs.create({ url: chrome.runtime.getURL('editor.html#batch-import') });
let tabId;
const sheet = () => ({ target: { tabId }, files: ['mask.css'], origin: 'USER' });
const state = async (clear) => {
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [clear],
    func: (remove) => {
      const controller = globalThis.__masktakePage;
      if (remove) controller?.stop();
      return globalThis.__masktakePage?.summary() || null;
    },
  });
  return result;
};
function update(status) {
  el('state').className = status ? 'active' : '';
  el('state').textContent = status ? status.count + ' covered' : 'Off';
  el('start').hidden = !!status;
  el('stop').hidden = !status;
  el('start').disabled = false;
  el('stop').disabled = false;
  if (status?.partial)
    el('notice').textContent = 'Partial scan. This page is large. Check all areas manually.';
  else
    el('notice').textContent =
      'Visual only. Check selection, forms and new content. The page still contains the original text.';
}
function unsupported() {
  el('open').focus();
  el('state').textContent = 'Unavailable';
  el('state').className = '';
  el('notice').textContent =
    'Use a regular web page. On a restricted tab, open the editor and mask a screenshot instead.';
  el('start').disabled = true;
  el('stop').disabled = true;
}
el('open').onclick = () => chrome.tabs.create({ url: chrome.runtime.getURL('editor.html') });
el('start').onclick = async () => {
  el('start').disabled = true;
  try {
    await chrome.scripting.insertCSS(sheet());
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      files: ['page.js'],
    });
    if (!result) throw Error('No page access');
    update(result);
  } catch {
    unsupported();
  }
};
el('stop').onclick = async () => {
  el('stop').disabled = true;
  try {
    await state(true);
    await chrome.scripting.removeCSS(sheet());
    update(null);
  } catch {
    unsupported();
  }
};
(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab.id;
  if (!/^https?:/.test(tab.url || '')) return unsupported();
  const status = await state(false);
  update(status);
  el(status ? 'stop' : 'start').focus();
})().catch(unsupported);
