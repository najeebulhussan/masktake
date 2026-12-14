'use strict';
(()=>{
// privacy.js
// Local patterns for short excerpts and individual text nodes. Return offsets
// only. Raw matches are never needed by the extension's popup.
function privateSpans(text) {
  const patterns = [
    ['email', /[\p{L}\p{N}._%+!#$&'*=?^\x60{|}~-]{1,128}@[\p{L}\p{N}.-]{1,253}\.[\p{L}]{2,63}/gu],
    ['ip', /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?!\d)/g],
    ['number', /(?<!\p{Nd})(?:\+|\()?\p{Nd}(?:[ \t().\-]{0,3}\p{Nd}){8,}(?!\p{Nd})/gu],
  ];
  const found = [];
  for (const [kind, rule] of patterns) {
    for (const match of text.matchAll(rule)) {
      if (kind === 'ip' && match[0].split('.').some((n) => Number(n) > 255)) continue;
      found.push({ start: match.index, end: match.index + match[0].length, kind });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const spans = [];
  for (const item of found) {
    const last = spans.at(-1);
    if (!last || item.start >= last.end) spans.push(item);
    else last.end = Math.max(item.end, last.end);
  }
  return spans;
}
function cleanExcerpt(text) {
  const spans = privateSpans(text);
  const labels = { email: '[email]', ip: '[IP]', number: '[number]' };
  let offset = 0,
    result = '';
  for (const span of spans) {
    result += text.slice(offset, span.start) + labels[span.kind];
    offset = span.end;
  }
  return { count: spans.length, text: result + text.slice(offset) };
}

// page.js
function applyHighlights() {
  // This file and the pattern matcher are bundled into one isolated-world script.
  // CSS Highlight ranges move with their text, including inside scrolling panels.
  const scope = globalThis;
  scope.__masktakePage?.stop();
  const key = 'masktake-local-cover';
  if (!CSS.highlights || typeof Highlight === 'undefined')
    throw new Error('CSS Highlights unavailable');
  let count = 0,
    partial = false,
    pending = 0;
  function scanPage() {
    pending = 0;
    const next = new Highlight();
    let visited = 0,
      total = 0;
    partial = false;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (++visited > 20000 || total > 450000 || next.size >= 1500) {
        partial = true;
        break;
      }
      if (
        node.parentElement?.closest('script,style,noscript,textarea,select,input,[contenteditable]')
      )
        continue;
      const value = node.data;
      if (value.length > 25000) {
        partial = true;
        continue;
      }
      total += value.length;
      if (!/[@\p{Nd}]/u.test(value)) continue;
      for (const { start, end } of privateSpans(value)) {
        const range = new Range();
        range.setStart(node, start);
        range.setEnd(node, end);
        next.add(range);
        if (next.size >= 1500) {
          partial = true;
          break;
        }
      }
    }
    count = next.size;
    CSS.highlights.set(key, next);
  }
  const changes = new MutationObserver(() => {
    if (!pending) pending = requestAnimationFrame(scanPage);
  });
  scanPage();
  changes.observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  scope.__masktakePage = {
    summary: () => ({ count, partial }),
    stop() {
      changes.disconnect();
      if (pending) cancelAnimationFrame(pending);
      CSS.highlights.delete(key);
      delete scope.__masktakePage;
    },
  };
  return scope.__masktakePage.summary();
}
return applyHighlights();
})();
