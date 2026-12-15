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
