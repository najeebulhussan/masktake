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
  // A registered highlight can have the right computed style without actually
  // painting in a captured frame. Back it with opaque, non-interactive boxes.
  // A separate shadow tree avoids triggering our text observer on every scroll.
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.setAttribute('data-masktake-covers', '');
  const shadow = host.attachShadow({ mode: 'closed' });
  const hostRules = {
    all: 'initial',
    display: 'block',
    position: 'fixed',
    inset: '0',
    overflow: 'hidden',
    'pointer-events': 'none',
    'z-index': '2147483647',
    contain: 'strict',
  };
  for (const [prop, value] of Object.entries(hostRules))
    host.style.setProperty(prop, value, 'important');
  document.documentElement.append(host);
  let ranges = [],
    painting = 0;
  function paint() {
    if (painting) cancelAnimationFrame(painting);
    painting = 0;
    const rects = [];
    for (const range of ranges) {
      for (const box of range.getClientRects()) {
        if (
          !box.width ||
          !box.height ||
          box.bottom <= 0 ||
          box.right <= 0 ||
          box.top >= innerHeight ||
          box.left >= innerWidth
        )
          continue;
        const x = Math.floor(box.left) - 2,
          y = Math.floor(box.top) - 2;
        rects.push([x, y, Math.ceil(box.right) + 2 - x, Math.ceil(box.bottom) + 2 - y]);
      }
    }
    while (shadow.childElementCount > rects.length) shadow.lastElementChild.remove();
    for (const [i, [x, y, w, h]] of rects.entries()) {
      let node = shadow.children[i];
      if (!node) {
        node = document.createElement('div');
        node.style.position = 'absolute';
        node.style.pointerEvents = 'none';
        node.style.backgroundColor = '#151522';
        shadow.append(node);
      }
      Object.assign(node.style, {
        left: x + 'px',
        top: y + 'px',
        width: w + 'px',
        height: h + 'px',
      });
    }
  }
  function schedule() {
    if (!painting) painting = requestAnimationFrame(paint);
  }
  const resize = new ResizeObserver(schedule);
  resize.observe(document.documentElement);
  const events = new AbortController();
  const options = { capture: true, passive: true, signal: events.signal };
  for (const event of ['scroll', 'resize', 'load', 'transitionend', 'animationend']) {
    window.addEventListener(event, schedule, options);
  }
  document.fonts?.addEventListener('loadingdone', schedule, options);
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
    ranges = Array.from(next);
    if (!host.isConnected) document.documentElement.append(host);
    paint();
  }
  const changes = new MutationObserver((records) => {
    if (records.every((record) => record.type === 'attributes')) {
      schedule();
      return;
    }
    if (!pending) pending = requestAnimationFrame(scanPage);
  });
  scanPage();
  changes.observe(document.documentElement, {
    childList: true,
    characterData: true,
    attributeFilter: ['class', 'style', 'hidden', 'open'],
    subtree: true,
  });
  scope.__masktakePage = {
    summary: () => ({ count, partial }),
    stop() {
      events.abort();
      resize.disconnect();
      changes.disconnect();
      if (painting) cancelAnimationFrame(painting);
      host.remove();
      if (pending) cancelAnimationFrame(pending);
      CSS.highlights.delete(key);
      delete scope.__masktakePage;
    },
  };
  return scope.__masktakePage.summary();
}
return applyHighlights();
})();
