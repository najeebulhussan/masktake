const $ = (id) => document.getElementById(id);
const icons = {
  follow: 'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  stream: 'M11 17a5 5 0 1 1 2 0M7 20a9 9 0 1 1 10 0M12 13v9M12 12h.01',
  shield: 'M12 2 3 6v6c0 5 5 9 9 10 4-1 9-5 9-10V6zM9 10v5M15 10v5',
  output: 'M3 5h18v12H3zM12 17v4M8 21h8',
  batch: 'M3 5h14v12H3zM7 21h14V9M6 14l3-4 3 3 2-2 3 3M13 8h.1',
  check: 'M5 12l4 4L19 6',
  zoom: 'M16 9A7 7 0 1 1 2 9a7 7 0 1 1 14 0M14 14l7 7M9 6v6M6 9h6',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  car: 'M3 18V11L6 5H18L21 11V18H3 M3 11H21M6 14H8M16 14H18M5 18V20M19 18V20',
  warn: 'M12 3L22 21H2L12 3ZM12 9V14M12 17H12.1',
  stepBack: 'M17 5L8 12L17 19Z M6 5V19',
  stepNext: 'M7 5L16 12L7 19Z M18 5V19',
  copy: 'M9 9H21V21H9ZM15 6V3H3V15H6',
  sliders: 'M3 7H9M13 7H21M3 17H13M17 17H21M9 4H13V10H9ZM13 14H17V20H13Z',
  unlock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0M12 15v2',
  scan: 'M3 8V4h5M16 4h5v4M21 16v4h-5M8 20H3v-4M3 12h18',
  text: 'M4 4h16v4M12 4v16M8 20h8M4 8V4',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.01',
  folder: 'M3 19V5a1 1 0 0 1 1-1h5l3 3h7a2 2 0 0 1 2 2v1M3 19l3-8h16l-3 9H4z',
  record: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  film: 'M3 3h18v18H3z M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M3 12h18',
  undo: 'M9 5 3 11l6 6M4 11h10q7 0 7 8',
  redo: 'M15 5l6 6-6 6M20 11H10Q3 11 3 19',
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  back: 'M6 5v14M18 5 9 12l9 7z',
  next: 'M18 5v14M6 5l9 7-9 7z',
  play: 'M7 4v16l12-8z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  trim: 'M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 8l12 12M8 16 20 4',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6M22 9l-6 6',
  plus: 'M12 5v14M5 12h14',
  github:
    'M9 21v-3c-4 1-4-2-6-3M15 21v-3.5q0-1.5-1-2c4-.5 7-2 7-6.5a5 5 0 0 0-1.7-4 5 5 0 0 0-.2-3s-1.5-.4-4 1.2q-3-.9-6.2 0C6.4 1.6 5 2 5 2a5 5 0 0 0-.2 3A5 5 0 0 0 3 9q0 5.8 7 6.5-1 .5-1 2',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  refresh: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  delete: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  edit: 'M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  for (const [k, v] of Object.entries({
    viewBox: '0 0 24 24',
    width: 18,
    height: 18,
    stroke: 'currentColor',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    fill: ['play', 'pause'].includes(name) ? 'currentColor' : 'none',
    'aria-hidden': true,
  }))
    svg.setAttribute(k, v);
  svg.dataset.name = name;
  path.setAttribute('d', icons[name]);
  svg.append(path);
  return svg;
}
document.querySelectorAll('[data-icon]').forEach((i) => i.replaceWith(icon(i.dataset.icon)));
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const view = $('view'),
  ctx = view.getContext('2d', { alpha: false });
const strip = $('strip'),
  thumb = strip.getContext('2d');
const progress = document.querySelector('#result progress');
const hasVideo = typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
const buttons = (id) => Array.from($(id).querySelectorAll('button'));
for (const item of $('rate').options) {
  item.value = item.textContent;
  item.textContent += ' fps';
}
let src,
  masks = [],
  selected = -1,
  style = defaultMaskStyle,
  history = [],
  future = [],
  drag;
let time = 0,
  from = 0,
  to = 0,
  playing = false,
  raf,
  format = 'gif',
  toastTimer;
let live = null,
  busy = false,
  job = null,
  outputURL,
  thumbnails = [],
  serial = 0;
const pct = (v) => 100 * v + '%';
const clock = (s) =>
  Math.floor(Math.round(s * 10) / 600) +
  ':' +
  ((Math.round(s * 10) % 600) / 10).toFixed(1).padStart(4, '0');
function toast(msg) {
  clearTimeout(toastTimer);
  $('toast').textContent = msg;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 5500);
}
function activeMasks(at) {
  return masks.map((mask) =>
    mask.follow && live?.feed ? followCover(mask, view.width, view.height) : posed(mask, at),
  );
}
function render() {
  if (src.scene) src.scene(ctx, time);
  else if (src.el) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.drawImage(src.el, 0, 0, view.width, view.height);
  }
  if (!comparing || !src.demo) cover(ctx, activeMasks(time));
  outline();
}
function outline() {
  if (live?.feed) positionFollowers();
  reviewFocus();
  const m = posed(masks[selected], time),
    s = $('selection');
  s.hidden = !m || playing || streamLocked() || comparing;
  s.classList.toggle('locked', !!m?.locked);
  if (m && !$('coords').hidden) syncNumbers(m);
  if (m)
    Object.assign(s.style, { left: pct(m.x), top: pct(m.y), width: pct(m.w), height: pct(m.h) });
}
function updateClock() {
  updateKeys();
  $('now').textContent = clock(time);
  $('end').textContent = clock(src.duration);
  $('duration').textContent = (to - from).toFixed(1) + ' s';
  $('scrub').value = time;
  $('needle').style.left = pct(time / src.duration);
  $('left').style.left = $('range').style.left = pct(from / src.duration);
  $('range').style.width = pct((to - from) / src.duration);
  $('right').style.left = pct(to / src.duration);
  $('resetTrim').title = 'Reset trim (' + clock(from) + ' – ' + clock(to) + ')';
}
function filmstrip() {
  if (!src.duration || !strip.clientWidth) return;
  const total = strip.clientWidth < 540 ? 6 : 12,
    w = strip.width / total,
    h = strip.height,
    ratio = Math.min(w / view.width, h / view.height);
  thumb.fillStyle = '#2a2737';
  thumb.fillRect(0, 0, strip.width, h);
  for (let i = 0; i < total; i++) {
    thumb.save();
    thumb.translate(i * w, 0);
    const tw = view.width * ratio,
      th = view.height * ratio;
    const slot = (i * 12) / total;
    let tile = thumbnails[slot];
    if (!tile && src.scene) {
      tile = thumbnails[slot] = canvas(224, 126);
      src.scene(tile.getContext('2d'), (i / total) * src.duration);
    }
    const box = canvas(Math.round(tw * 2), Math.round(th * 2)),
      c = box.getContext('2d');
    if (tile || src.el) {
      c.drawImage(tile || src.el, 0, 0, box.width, box.height);
      cover(c, activeMasks(tile ? (slot / 12) * src.duration : (src.video?.currentTime ?? time)));
      const cellWidth = strip.clientWidth / total;
      const targetHeight = Math.min(h, (h * cellWidth * view.height) / (47 * view.width));
      const targetWidth = Math.min(w, (w * 47 * view.width) / (cellWidth * view.height));
      thumb.drawImage(
        box,
        (w - targetWidth) / 2,
        (h - targetHeight) / 2,
        targetWidth,
        targetHeight,
      );
    }
    thumb.fillStyle = '#ffffff45';
    thumb.fillRect(w - 1, 0, 1, h);
    thumb.restore();
  }
  thumb.fillStyle = 'rgba(20,20,28,.72)';
  thumb.fillRect(0, 0, (strip.width * from) / src.duration, h);
  thumb.fillRect((strip.width * to) / src.duration, 0, strip.width, h);
}
function pause() {
  playing = false;
  cancelAnimationFrame(raf);
  src?.video?.pause();
  $('play').replaceChildren(icon('play'));
  $('play').ariaLabel = 'Play';
  outline();
}
function seek(t) {
  time = clamp(t, from, to);
  if (src.video) src.video.currentTime = time;
  else render();
  updateClock();
}
function play() {
  if (playing) {
    pause();
    return;
  }
  if (!src.duration || busy || drag) return;
  if (time >= to - 0.015) seek(from);
  playing = true;
  outline();
  $('play').replaceChildren(icon('pause'));
  $('play').ariaLabel = 'Pause';
  const speed = +$('speed').value;
  if (src.video) src.video.playbackRate = speed;
  const begin = performance.now() - (time * 1000) / speed;
  if (src.video)
    src.video.play().catch(() => {
      pause();
      toast('Playback interrupted. Try again.');
    });
  function tick() {
    if (!playing) return;
    time = Math.min(
      to,
      src.video ? src.video.currentTime : ((performance.now() - begin) * speed) / 1e3,
    );
    if (time >= to - 0.001 || src.video?.ended) {
      pause();
      seek(to);
      return;
    }
    render();
    updateClock();
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
}
$('play').onclick = play;
$('back').onclick = () => {
  pause();
  seek(from);
};
$('next').onclick = () => {
  pause();
  seek(to);
};
$('scrub').oninput = (e) => {
  pause();
  seek(+e.target.value);
};
function trim(side, n) {
  pause();
  const gap = Math.min(src.duration, 0.1);
  if (side === 'left') from = clamp(n, 0, to - gap);
  else to = clamp(n, from + gap, src.duration);
  clearVideoReport();
  syncScanPlan();
  seek(side === 'left' ? from : to);
  filmstrip();
}
for (const id of ['left', 'right']) {
  const handle = $(id);
  handle.onpointerdown = (e) => {
    handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove = (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const r = $('timeline').getBoundingClientRect();
    trim(id, ((e.clientX - r.left) / r.width) * src.duration);
  };
  handle.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    trim(id, (id === 'left' ? from : to) + (e.key === 'ArrowLeft' ? -0.1 : 0.1));
  };
}
$('resetTrim').onclick = () => {
  if (from !== 0 || to !== src.duration) clearVideoReport();
  from = 0;
  to = src.duration;
  syncScanPlan();
  updateClock();
  filmstrip();
};
function snapshot() {
  return { masks: structuredClone(masks), selected, style };
}
function remember(before = snapshot()) {
  resetReview();
  stopComparing();
  history.push(before);
  if (history.length > 80) history.shift();
  future = [];
  syncHistory();
}
function syncHistory() {
  $('undo').disabled = !history.length || streamLocked();
  $('redo').disabled = !future.length || streamLocked();
}
function restore(stack, other) {
  if (!stack.length || drag || streamLocked()) return;
  resetReview();
  other.push(snapshot());
  ({ masks, selected, style } = stack.pop());
  refresh();
}
$('undo').onclick = () => restore(history, future);
$('redo').onclick = () => restore(future, history);
const noKeys = Object.freeze([]);
function updateKeys() {
  const mask = masks[selected];
  $('motion').hidden = !src?.duration || !mask;
  if ($('motion').hidden) {
    $('dots').replaceChildren();
    $('dots')._keys = null;
    return;
  }
  const retrack = !!mask.demoPlate && src.demo === 'car' && from === 0 && to === src.duration;
  $('track').textContent = retrack ? 'Re-track' : 'Track forward';
  $('track').title = retrack
    ? 'Run the tracker on the original sample from the start'
    : 'Follow this mask to the next keyframe or trim end';
  $('track').disabled = !!mask.locked || (!retrack && to - time < 0.04);
  $('freeze').disabled = $('pin').disabled = !!mask.locked;
  const keys = mask.keys || noKeys;
  const ms = milliseconds(time);
  $('dots').classList.toggle('dense', keys.length > 24);
  $('pin').textContent = keys.some((k) => k.ms === ms) ? 'Remove keyframe' : 'Set keyframe';
  $('keyTools').hidden = $('keyHint').hidden = !keys.length;
  $('keyCount').textContent = keys.length + (keys.length === 1 ? ' point' : ' points');
  const inside = (k) => k.ms >= milliseconds(from) && k.ms <= milliseconds(to);
  $('prevKey').disabled = !keys.some((k) => inside(k) && k.ms < ms);
  $('nextKey').disabled = !keys.some((k) => inside(k) && k.ms > ms);
  if ($('dots')._keys !== keys || $('dots')._duration !== src.duration) {
    $('dots')._keys = keys;
    $('dots')._duration = src.duration;
    $('dots').replaceChildren(
      ...keys.map((k) => {
        const dot = document.createElement('i');
        dot.style.left = pct(k.ms / 1000 / src.duration);
        return dot;
      }),
    );
  }
}
function jumpKey(dir) {
  const keys = masks[selected]?.keys || [];
  const target = (dir < 0 ? [...keys].reverse() : keys).find(
    (k) =>
      k.ms >= milliseconds(from) &&
      k.ms <= milliseconds(to) &&
      (k.ms - milliseconds(time)) * dir > 0,
  );
  if (target) {
    pause();
    seek(target.ms / 1000);
  }
}
$('prevKey').onclick = () => jumpKey(-1);
$('nextKey').onclick = () => jumpKey(1);
$('pin').onclick = () => {
  const mask = masks[selected];
  if (!mask || mask.locked || !src.duration || drag || busy) return;
  pause();
  remember();
  masks[selected] = mask.keys?.some((k) => k.ms === milliseconds(time))
    ? dropKey(mask, time)
    : putKey(mask, time);
  refresh();
};
$('freeze').onclick = () => {
  if (!masks[selected]?.keys || masks[selected].locked || drag || busy) return;
  pause();
  remember();
  masks[selected] = fixedAt(masks[selected], time);
  refresh();
};
function pick(i) {
  stopComparing();
  selected = i;
  updateKeys();
  if (masks[i]) style = masks[i].style;
  syncTools();
  if (live?.feed) syncFollow();
  syncBatch();
  syncVideoReview();
  outline();
  [...$('layers').children].forEach((el, j) => el.classList.toggle('sel', i === j));
  buttons('styles').forEach((b) => b.setAttribute('aria-pressed', b.dataset.value === style));
}
function remove(i) {
  if (!masks[i] || masks[i].locked || streamLocked()) return;
  remember();
  masks.splice(i, 1);
  selected = Math.min(i, masks.length - 1);
  refresh();
}
function rename(i) {
  if (masks[i]?.locked || streamLocked()) return;
  const name = prompt('Mask name', masks[i].name)?.trim().slice(0, 40);
  if (name) {
    remember();
    masks[i].name = name;
    refresh();
  }
}
function refresh() {
  syncHistory();
  $('count').textContent = masks.length;
  $('layers').replaceChildren();
  masks.forEach((m, i) => {
    const row = document.createElement('div');
    row.className = 'layer';
    const label = document.createElement('span');
    label.textContent = m.name;
    const tile = document.createElement('i');
    tile.className = 'tile ' + m.style;
    tile.title = m.style;
    if (m.locked) tile.append(icon('lock'));
    const select = document.createElement('button');
    select.className = 'plain';
    select.append(tile, label);
    if (m.follow) {
      const badge = document.createElement('small');
      badge.className = 'followBadge';
      badge.textContent = 'Follow';
      select.append(badge);
    }
    select.onclick = () => {
      pause();
      pick(i);
    };
    select.ondblclick = () => rename(i);
    row.append(select);
    for (const action of ['edit', 'delete']) {
      const b = document.createElement('button');
      b.className = 'plain square';
      b.title = (action === 'edit' ? 'Rename ' : 'Delete ') + m.name;
      b.ariaLabel = b.title;
      b.disabled = !!m.locked;
      b.append(icon(action));
      b.onclick = () => (action === 'edit' ? rename(i) : remove(i));
      row.append(b);
    }
    $('layers').append(row);
  });
  pick(selected);
  render();
  filmstrip();
}
for (const b of buttons('styles'))
  b.onclick = () => {
    if (masks[selected]?.locked || streamLocked()) return;
    const s = b.dataset.value;
    pause();
    if (masks[selected]) {
      remember();
      masks[selected].style = s;
    }
    style = s;
    refresh();
  };
function newMask(box) {
  masks.push({ ...box, style, strength: 48, name: 'Mask ' + ++serial });
  selected = masks.length - 1;
}
$('add').onclick = () => {
  if (streamLocked()) return;
  pause();
  remember();
  newMask({ x: 0.34, y: 0.45, w: 0.32, h: 0.1 });
  refresh();
  view.focus();
  $('layers').scrollTop = $('layers').scrollHeight;
};
function point(e) {
  const r = view.getBoundingClientRect();
  return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
}
function hit(p) {
  const m = posed(masks[selected], time),
    r = view.getBoundingClientRect();
  if (m && !m.locked)
    for (const u of [0, 1])
      for (const v of [0, 1]) {
        if (
          Math.abs(p.x - m.x - u * m.w) * r.width < 10 &&
          Math.abs(p.y - m.y - v * m.h) * r.height < 10
        )
          return {
            i: selected,
            anchor: { x: m.x + (1 - u) * m.w, y: m.y + (1 - v) * m.h },
            cursor: u === v ? 'nwse-resize' : 'nesw-resize',
          };
      }
  const i = masks.findLastIndex((mask) => {
    const m = posed(mask, time);
    return p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h;
  });
  return { i, cursor: i < 0 ? 'crosshair' : masks[i].locked ? 'not-allowed' : 'move' };
}
view.onpointerdown = (e) => {
  if (drag || streamLocked() || e.button !== 0 || busy) return;
  pause();
  stopComparing();
  const p = point(e),
    { i, anchor } = hit(p);
  if (masks[i]?.locked) {
    pick(i);
    toast('Unlock this mask to edit it.');
    return;
  }
  view.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, p, i, anchor, before: snapshot() };
  pick(i);
};
view.onpointermove = (e) => {
  if (streamLocked()) return;
  const p = point(e);
  if (!drag) {
    view.style.cursor = hit(p).cursor;
    return;
  }
  if (e.pointerId !== drag.id) return;
  const { i, anchor, before } = drag;
  if (i < 0 || anchor) {
    const box = rect(anchor || drag.p, p);
    if (box.w < 0.004 || box.h < 0.004) return;
    if (selected < 0) newMask(box);
    else masks[selected] = reposition(masks[selected], box, time);
  } else
    masks[i] = reposition(
      before.masks[i],
      move(posed(before.masks[i], time), p.x - drag.p.x, p.y - drag.p.y),
      time,
    );
  drag.changed = true;
  render();
};
view.onlostpointercapture = () => {
  if (!drag) return;
  if (drag.changed) remember(drag.before);
  drag = null;
  refresh();
};
view.onpointercancel = () => {
  if (drag) {
    ({ masks, selected, style } = drag.before);
    drag = null;
    refresh();
  }
};
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || busy || streamLocked() || drag) return;
  if (e.key === 'Escape') document.body.classList.remove('wide');
  if (e.target.matches('input,select')) return;
  if ((e.key === ',' || e.key === '.') && src.duration && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    stepFrame(e.key === ',' ? -1 : 1);
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && masks[selected] && !e.shiftKey) {
    e.preventDefault();
    $('duplicate').click();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    $(e.shiftKey ? 'redo' : 'undo').click();
    return;
  }
  if (e.code === 'Space' && !e.target.matches('button')) {
    e.preventDefault();
    play();
  }
  if (!masks[selected] || masks[selected].locked) return;
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    remove(selected);
  }
  if (e.key.startsWith('Arrow') && !e.target.matches('#left,#right')) {
    e.preventDefault();
    remember();
    pause();
    const m = boundsOf(posed(masks[selected], time));
    const x = (((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')) * 3) / view.width;
    const y = (((e.key === 'ArrowDown') - (e.key === 'ArrowUp')) * 3) / view.height;
    if (e.shiftKey) {
      m.w = clamp(m.w + x, 0.004, 1 - m.x);
      m.h = clamp(m.h + y, 0.004, 1 - m.y);
    }
    masks[selected] = reposition(masks[selected], e.shiftKey ? m : move(m, x, y), time);
    refresh();
  }
});
$('help').onclick = () => {
  pause();
  $('guide').showModal();
};
$('expand').onclick = () => document.body.classList.toggle('wide');
function ready(el, event, run) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(false), 12000);
    const ok = () => finish(true),
      bad = () => finish(false);
    function finish(worked) {
      clearTimeout(timer);
      el.removeEventListener(event, ok);
      el.removeEventListener('error', bad);
      if (worked) resolve();
      else reject(new Error('Cannot decode this clip. Try a seekable WebM or MP4.'));
    }
    el.addEventListener(event, ok);
    el.addEventListener('error', bad);
    try {
      run();
    } catch {
      bad();
    }
  });
}
async function frameAt(v, t) {
  if (!v.seeking && Math.abs(v.currentTime - t) < 0.0001 && v.readyState >= 2) return;
  await ready(v, 'seeked', () => (v.currentTime = t));
}
function player() {
  return Object.assign(document.createElement('video'), {
    muted: true,
    playsInline: true,
    preload: 'auto',
  });
}
async function loadThumbs(source) {
  const v = (source.copy = player());
  try {
    await ready(v, 'loadeddata', () => (v.src = source.url));
    for (let i = 0; i < 12; i++) {
      if (src !== source) return;
      await frameAt(v, (i / 12) * source.duration);
      if (src !== source) return;
      const tile = canvas(...fit(source.w, source.h, 224));
      tile.getContext('2d').drawImage(v, 0, 0, tile.width, tile.height);
      thumbnails[i] = tile;
    }
    filmstrip();
  } catch {
    /* Keep the first-frame strip when a decoder cannot seek in parallel. */
  } finally {
    v.removeAttribute('src');
    v.load();
    source.copy = null;
  }
}
function setSource(next) {
  pause();
  resetZoom();
  strengthStart = null;
  if (src) {
    if (src.video) {
      src.video.onseeked = null;
      src.video.removeAttribute('src');
      src.video.load();
    }
    if (src.copy) {
      src.copy.removeAttribute('src');
      src.copy.load();
    }
    if (src.url) URL.revokeObjectURL(src.url);
  }
  stopComparing();
  $('speed').value = '1';
  $('coords').hidden = true;
  $('adjust').setAttribute('aria-expanded', 'false');
  $('compare').hidden = !next.demo;
  clearTimeout(toastTimer);
  $('toast').hidden = true;
  $('toast').textContent = '';
  clearVideoReport();
  src = next;
  if (!next.batchItem) batch = null;
  thumbnails = [];
  history = [];
  future = [];
  drag = null;
  from = 0;
  to = src.duration;
  time = src.demo === 'terminal' ? 2.1 : 0;
  masks = structuredClone(src.initial || []);
  serial = masks.length;
  selected = masks.length ? 0 : -1;
  style = defaultMaskStyle;
  if (next.batchItem) {
    ({ masks, selected, style, serial, history, future } = batch.items[batch.index]);
  }
  const [w, h] = next.batchItem ? [src.w, src.h] : fit(src.w, src.h, 1920);
  view.width = w;
  view.height = h;
  $('surface').style.width =
    'min(100%, ' + (h / w > 0.65 ? Math.round((70 * w) / h) + 'vh' : '100%') + ')';
  $('name').textContent = src.name;
  $('size').textContent =
    src.w +
    ' × ' +
    src.h +
    (src.excerpt ? '  ·  Redacted text' : src.sealed ? '  ·  Baked-in masks' : '');
  $('demoTag').hidden = $('examples').hidden = !src.demo;
  for (const button of buttons('examples'))
    button.setAttribute('aria-pressed', button.id === src.demo + 'Demo');
  $('scan').hidden = !!src.duration || !!live || !hasOCR;
  $('scan').disabled = false;
  $('videoTools').hidden = !src.duration || !!live || !hasOCR;
  syncScanPlan();
  $('transport').hidden = !src.duration;
  $('scrub').max = src.duration;
  $('ticks').replaceChildren();
  for (let i = 0; i <= 6; i++) {
    const tick = document.createElement('span');
    tick.textContent = Number(((i * src.duration) / 6).toFixed(1)) + 's';
    $('ticks').append(tick);
  }
  if (src.video) {
    src.video.onseeked = () => {
      if (src === next) render();
    };
    loadThumbs(src);
  }
  if (src.duration) updateClock();
  syncLive();
  refresh();
  selectFormat(src.duration ? (src.sealed && hasVideo ? 'webm' : 'gif') : 'png');
}
new ResizeObserver(() => {
  if (src?.duration) filmstrip();
}).observe(strip);
function demo() {
  setSource({
    demo: 'terminal',
    scene: sample,
    initial: sampleMasks,
    name: 'deploy-preview.webm',
    w: 1440,
    h: 810,
    duration: 6,
  });
}
function replaceOK() {
  return (
    !live &&
    !busy &&
    !drag &&
    (src.demo ||
      confirm(
        batch
          ? 'Replace this batch? Unsaved edits to all images will be lost.'
          : 'Replace this clip? Unsaved edits will be lost.',
      ))
  );
}
$('example').onclick = () => {
  if (batch) {
    if (!busy && !drag && confirm('Close this batch? Unsaved edits to all images will be lost.'))
      openCar(false);
    return;
  }
  if (!src.demo) {
    if (replaceOK()) openCar();
  } else $(src.demo + 'Demo').click();
};
$('terminalDemo').onclick = () => {
  if (replaceOK()) demo();
};
$('motionDemo').onclick = () => {
  if (replaceOK())
    setSource({
      demo: 'motion',
      scene: movingSample,
      initial: [badgeMask],
      name: 'moving-badge.webm',
      w: 1440,
      h: 810,
      duration: 5,
    });
};
$('imageDemo').onclick = () => {
  if (replaceOK())
    setSource({
      demo: 'image',
      el: exampleSheet(),
      name: 'support-ticket.png',
      w: 1440,
      h: 810,
      duration: 0,
    });
};
async function ingest(file, sealed = false, softBaked = false) {
  if (!file || (!sealed && !replaceOK())) return;
  pause();
  busy = true;
  const url = URL.createObjectURL(file);
  try {
    if (/^image\/(png|webp|jpeg)$/.test(file.type)) {
      const el = new Image();
      el.src = url;
      await el.decode();
      setSource({
        el,
        url,
        name: file.name || 'screenshot.png',
        w: el.naturalWidth,
        h: el.naturalHeight,
        duration: 0,
      });
    } else {
      const v = player();
      await ready(v, 'loadeddata', () => (v.src = url));
      if (v.duration === Infinity) {
        await ready(v, 'seeked', () => (v.currentTime = 1e9));
        await frameAt(v, 0);
      }
      if (!Number.isFinite(v.duration) || v.duration <= 0 || !v.videoWidth)
        throw new Error('Choose a video with a known duration, or a PNG, JPG or WebP image.');
      setSource({
        video: v,
        el: v,
        url,
        name: file.name || 'recording.webm',
        w: v.videoWidth,
        h: v.videoHeight,
        duration: v.duration,
        sealed,
        softBaked,
      });
      if (sealed) toast('Recording ready. Original masks are baked in. Add more or trim the clip.');
    }
  } catch (e) {
    URL.revokeObjectURL(url);
    toast(e.message);
  } finally {
    busy = false;
  }
}
$('open').onclick = () => {
  if (!busy && !live) {
    pause();
    $('file').click();
  }
};
$('file').onchange = (e) => {
  importSelection(e.target.files);
  e.target.value = '';
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (!document.querySelector('dialog[open]')) importSelection(e.dataTransfer.files);
};
document.onpaste = (e) => {
  if (!document.querySelector('dialog[open]')) importSelection(e.clipboardData.files);
};

function previewExcerpt() {
  const raw = $('rawText').value;
  const tooLong = raw.length > 3500;
  const clean = tooLong ? { count: 0, text: '' } : cleanExcerpt(raw);
  $('matches').textContent = tooLong ? 'Limit 3,500 characters' : clean.count + ' replaced';
  $('cleanText').textContent = clean.text;
  $('useText').disabled = !clean.text.trim() || tooLong;
}
$('log').onclick = () => {
  if (!replaceOK()) return;
  pause();
  previewExcerpt();
  $('excerpt').showModal();
  $('rawText').focus();
};
$('rawText').oninput = previewExcerpt;
$('excerpt').onclose = () => {
  $('rawText').value = '';
  previewExcerpt();
};
$('cancelText').onclick = () => $('excerpt').close();
$('useText').onclick = () => {
  const text = $('cleanText').textContent;
  const sheet = canvas(1500, 100);
  const pen = sheet.getContext('2d');
  const font = '28px "DejaVu Sans Mono",Consolas,monospace';
  pen.font = font;
  const lines = [];
  for (const line of text.replace(/\t/g, '    ').split('\n')) {
    let part = '';
    for (const ch of line) {
      if (pen.measureText(part + ch).width > 1360) {
        lines.push(part);
        part = '';
      }
      part += ch;
    }
    lines.push(part);
  }
  if (lines.length > 40) {
    $('matches').textContent = 'Shorten to 40 wrapped lines';
    return;
  }
  sheet.height = 118 + lines.length * 43;
  pen.fillStyle = '#191923';
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.font = font;
  pen.fillStyle = '#f4f5fa';
  lines.forEach((line, n) => pen.fillText(line, 66, 90 + n * 43));
  $('excerpt').close();
  setSource({
    name: 'excerpt.png',
    el: sheet,
    w: sheet.width,
    h: sheet.height,
    duration: 0,
    excerpt: true,
    sealed: true,
  });
  $('edge').value = '1920';
  selectFormat('png');
};
function syncLive() {
  const active = !!live,
    recording = streamLocked();
  for (const id of ['open', 'log', 'capture', 'example', 'export', 'batchOpen', 'stream'])
    $(id).disabled = active;
  $('live').hidden = !active || !!live?.feed;
  $('start').textContent = recording ? 'Stop recording' : 'Start recording';
  $('discard').hidden = recording;
  $('timer').textContent = 'Live preview';
  $('hint').textContent =
    src.demo === 'scan' && hasOCR
      ? 'Choose Scan video, then click a timestamp to inspect the frame.'
      : src.demo === 'car'
        ? 'Compare the plate with Original or try Re-track.'
        : src.demo === 'motion'
          ? 'Track the badge from the start, then play the clip.'
          : !$('scan').hidden
            ? 'Look for emails, IPv4 addresses and long numbers. Check for missed text.'
            : recording
              ? 'Masks are locked until recording stops.'
              : active
                ? 'Cover private areas before starting. Keep the window layout fixed.'
                : 'Drag on the preview to cover private details.';
  for (const id of ['add', 'styles', 'layers', 'power', 'tools', 'coords', 'solidify'])
    $(id).inert = recording;
  $('add').disabled = recording;
  syncOutput();
  syncTools();
  syncHistory();
  outline();
}
function stopTracks(session) {
  clearTimeout(session.settle);
  session.pending = null;
  endOutput(session);
  session.stream?.getTracks().forEach((t) => {
    t.onended = t.onmute = null;
    t.stop();
  });
  session.reader?.cancel().catch(() => {});
}
async function finishLive(warning = '') {
  if (!live) return;
  const session = live;
  if (drag) view.onpointercancel();
  live = null;
  busy = true;
  stopTracks(session);
  try {
    if (!session.movie || !session.wrote) {
      if (session.raw) {
        if (session.feed) openCar(false);
        else demo();
      }
      if (warning) toast(warning);
      else if (session.feed) toast('Output ended. Stop your broadcast separately in OBS.');
      return;
    }
    const duration = Math.min(60, Math.max(0.1, (performance.now() - session.begin) / 1000));
    const blob = await session.movie.finish(duration);
    demo();
    await ingest(blob, true, session.softBaked);
    if (warning) toast(warning);
  } catch (e) {
    demo();
    toast('Recording failed. ' + e.message);
  } finally {
    session.movie?.close();
    busy = false;
  }
}
async function readScreen(session) {
  try {
    while (live === session) {
      const { done, value: frame } = await session.reader.read();
      if (done || live !== session) {
        frame?.close();
        break;
      }
      try {
        if (!session.raw) {
          // Some browsers deliver a frame before the sharing controls resize
          // the source. Buffer the newest frame until its size has settled.
          // Once visible, never rescale placed covers onto a changed source.
          const w = frame.displayWidth,
            h = frame.displayHeight;
          if (!session.pending || w !== session.pending.w || h !== session.pending.h) {
            clearTimeout(session.settle);
            session.pending = { w, h, el: canvas(...fit(w, h, 1920)) };
            session.settle = setTimeout(() => {
              if (live !== session || !session.pending) return;
              const { w, h, el } = session.pending;
              session.raw = el;
              session.pending = null;
              setSource({ name: 'Screen capture', el, w, h, duration: 0 });
              if (session.feed) initOutput(session);
              busy = false;
            }, 750);
          }
          const pen = session.pending.el;
          pen.getContext('2d').drawImage(frame, 0, 0, pen.width, pen.height);
          continue;
        }
        if (frame.displayWidth !== src.w || frame.displayHeight !== src.h) {
          finishLive(
            'Capture stopped because the frame changed from ' +
              src.w +
              ' × ' +
              src.h +
              ' to ' +
              frame.displayWidth +
              ' × ' +
              frame.displayHeight +
              (session.feed
                ? '. Restart Stream and check your masks.'
                : '. Review the clip before sharing.'),
          );
          return;
        }
        const raw = session.raw;
        raw.getContext('2d').drawImage(frame, 0, 0, raw.width, raw.height);
        if (session.feed) renderOutputSource(session);
        else render();
        if (session.movie) {
          const s = (performance.now() - session.begin) / 1000;
          if (s >= 60) {
            finishLive();
            return;
          }
          if (s - session.last >= 1 / 30 && session.movie.encoder.encodeQueueSize < 5) {
            session.movie.write(view, s);
            session.last = s;
          }
        }
      } finally {
        frame.close();
      }
    }
    if (live === session) finishLive();
  } catch (e) {
    if (live === session) finishLive('Screen stream ended. ' + e.message);
  }
}
$('capture').onclick = () => captureSource(false);
async function captureSource(streaming) {
  if (
    (!streaming && !hasVideo) ||
    !navigator.mediaDevices?.getDisplayMedia ||
    typeof MediaStreamTrackProcessor === 'undefined'
  ) {
    toast(
      'For screen capture, open the file in desktop Chrome or Edge. You can also import a clip.',
    );
    return;
  }
  if (!replaceOK()) return;
  pause();
  busy = true;
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 24, max: 30 } },
      audio: false,
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'exclude',
    });
    const track = stream.getVideoTracks()[0];
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const session = (live = { stream, reader, feed: streaming ? newOutput() : null });
    if (streaming)
      track.onmute = () => {
        if (live === session && session.raw) {
          session.feed.interrupted = true;
          session.feed.matches = new WeakMap();
          hideOutput(session.feed);
          toast('Source interrupted. Check the preview before showing the feed again.');
        }
      };
    toast('Preparing screen preview…');
    track.onended = () => {
      if (live === session) finishLive();
    };
    setTimeout(() => {
      if (live === session && !session.raw) {
        stopTracks(session);
        live = null;
        busy = false;
        toast('No stable screen preview. Select a different window.');
      }
    }, 10000);
    readScreen(session);
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    busy = false;
    toast(
      e.name === 'NotAllowedError'
        ? 'Screen selection cancelled or blocked.'
        : 'Cannot capture here. Try desktop Chrome or Edge.',
    );
  }
}
$('discard').onclick = () => finishLive();
$('start').onclick = () => {
  if (!live || live.feed || drag || busy) return;
  if (live.movie) {
    finishLive();
    return;
  }
  if (
    masks.some(cosmetic) &&
    !confirm(
      'Blur and mosaic can leave details recognizable. They will be fixed in the recording. Start recording with these effects?',
    )
  )
    return;
  if (!masks.length && !confirm('No masks are set. Record the visible window without covers?'))
    return;
  try {
    render();
    live.softBaked = masks.some(cosmetic);
    live.movie = new Movie(view.width, view.height, 30);
    live.begin = performance.now();
    live.last = 0;
    live.movie.write(view, 0);
    live.wrote = true;
    syncLive();
  } catch (e) {
    finishLive('Cannot start recording. ' + e.message);
  }
};
setInterval(() => {
  if (live?.movie) {
    const seconds = (performance.now() - live.begin) / 1000;
    $('timer').textContent = '● ' + clock(seconds) + ' / 1:00';
    if (seconds >= 60) finishLive();
    else if (live.movie.failure) finishLive('Video encoding stopped.');
  }
}, 150);
window.addEventListener('pagehide', () => {
  if (live?.feed) finishLive();
  else if (live) stopTracks(live);
});
function selectFormat(f) {
  format = f;
  buttons('formats').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.value === format);
    b.disabled =
      (b.dataset.value !== 'png' && !src.duration) || (b.dataset.value === 'webm' && !hasVideo);
  });
  $('rateBox').hidden = f === 'png';
  $('budgetBox').hidden = f !== 'gif';
  $('exportText').textContent = 'Export ' + (f === 'webm' ? 'WebM' : f.toUpperCase());
  $('export').style.marginTop = f === 'gif' ? '0' : '20px';
  $('outSize').textContent = fit(view.width, view.height, +$('edge').value).join(' × ');
  $('note').textContent =
    f === 'png'
      ? 'Saves the current frame without handles.'
      : 'Review moving details throughout the clip.';
}
buttons('formats').forEach((b) => (b.onclick = () => selectFormat(b.dataset.value)));
$('edge').onchange = () => selectFormat(format);
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0));
async function encode(task, edge, rate, limit) {
  const [w, h] = fit(view.width, view.height, edge);
  const out = canvas(w, h),
    p = out.getContext('2d', { alpha: false, willReadFrequently: format === 'gif' });
  const seconds = to - from;
  const gif = format === 'gif' ? new GifWriter(w, h) : null;
  const movie = format === 'webm' ? new Movie(w, h, rate) : null;
  const frames = format === 'png' ? [{ time: time - from }] : plan(seconds, rate);
  $('status').textContent =
    w +
    ' × ' +
    h +
    (format === 'png' ? '' : '  ·  ' + rate + ' fps') +
    (task.pass > 1 ? '  ·  Fitting under 10 MB' : '');
  try {
    for (const [i, frame] of frames.entries()) {
      if (task.cancelled) throw new Error('Cancelled');
      if (src.video) await frameAt(src.video, from + frame.time);
      if (src.video && (src.video.videoWidth !== src.w || src.video.videoHeight !== src.h))
        throw new Error(
          'Frame dimensions changed. Split the source clip and check mask positions.',
        );
      if (src.scene) src.scene(ctx, from + frame.time);
      else {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, view.width, view.height);
        ctx.drawImage(src.el, 0, 0, view.width, view.height);
      }
      // First composite, then scale. Re-cover rounded edges at the output size.
      const atFrame = activeMasks(from + frame.time);
      cover(ctx, atFrame);
      p.drawImage(view, 0, 0, w, h);
      coverOpaque(
        p,
        atFrame.filter((m) => !cosmetic(m)),
      );
      if (gif) {
        gif.add(p.getImageData(0, 0, w, h).data, frame.delay);
        if (gif.length + 1 >= limit) return null;
        if (gif.length > 150000000)
          throw new Error('Large GIF. Reduce resolution or trim the clip.');
      } else if (movie) {
        movie.write(out, frame.time);
        if (movie.encoder.encodeQueueSize > 8) await movie.encoder.flush();
      } else
        return await new Promise((resolve, reject) =>
          out.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed.')))),
        );
      progress.value = (i + 1) / frames.length;
      if (i % 3 === 0) await breathe();
    }
    return gif ? gif.finish() : await movie.finish(seconds);
  } finally {
    movie?.close();
  }
}
let clipboardPNG = null;
$('copyImage').onclick = async () => {
  const png = clipboardPNG;
  if (!png) return;
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    if (png === clipboardPNG) $('status').textContent = 'Edited PNG copied.';
  } catch {
    if (png === clipboardPNG) $('status').textContent = 'Clipboard unavailable. Use Save file.';
  }
};
function clearResult() {
  clipboardPNG = null;
  $('copyImage').hidden = true;
  const media = $('output').querySelector('video');
  if (media) {
    media.pause();
    media.removeAttribute('src');
    media.load();
  }
  $('output').replaceChildren();
  if (outputURL) URL.revokeObjectURL(outputURL);
  outputURL = null;
  $('save').removeAttribute('href');
}
function closeDialog() {
  if (job) {
    job.cancelled = true;
    $('status').textContent = 'Cancelling…';
    return;
  }
  clearResult();
  $('result').close();
}
$('close').onclick = closeDialog;
$('result').oncancel = (e) => {
  e.preventDefault();
  closeDialog();
};
$('export').onclick = async () => {
  if (live || busy || drag) return;
  pause();
  stopComparing();
  const limit = format === 'gif' && $('budget').checked ? 10000000 : Infinity;
  const max = format === 'gif' ? 30 : 120;
  if (format !== 'png' && to - from > max + 0.0001) {
    toast('Trim the clip to ' + max + ' seconds or less using the timeline handles.');
    return;
  }
  const task = (job = { cancelled: false, pass: 0 });
  busy = true;
  $('resultTitle').textContent = 'Rendering ' + (format === 'webm' ? 'WebM' : format.toUpperCase());
  $('close').textContent = 'Cancel';
  $('save').hidden = true;
  $('review').textContent = '';
  clearResult();
  progress.hidden = false;
  progress.value = 0;
  $('result').showModal();
  const sizes = attempts(+$('edge').value, +$('rate').value);
  try {
    for (const [edge, rate] of sizes) {
      task.pass++;
      const blob = await encode(task, edge, rate, limit);
      if (task.cancelled) break;
      if (!blob) continue;
      outputURL = URL.createObjectURL(blob);
      const preview = document.createElement(format === 'webm' ? 'video' : 'img');
      if (format === 'webm') {
        preview.controls = true;
        preview.loop = true;
        preview.muted = true;
      }
      preview.alt = 'Export preview';
      preview.src = outputURL;
      $('output').append(preview);
      if (format === 'png' && navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        clipboardPNG = blob;
        $('copyImage').hidden = false;
      }
      $('save').href = outputURL;
      $('save').download = 'masktake.' + format;
      $('save').hidden = false;
      $('resultTitle').textContent = 'Review your export';
      $('status').textContent =
        fit(view.width, view.height, edge).join(' × ') +
        '  ·  ' +
        (format === 'png' ? 'PNG  ·  ' : rate + ' fps  ·  ') +
        (blob.size / 1e6).toFixed(3) +
        ' MB' +
        (task.pass > 1 ? '  ·  Resized to fit' : '');
      $('review').textContent =
        'Check the ' +
        (format === 'png' ? 'image' : 'entire clip') +
        ' before sharing. ' +
        (videoReport?.groups.some((group) =>
          group.hits.some((hit) => hitState(hit) === 'uncovered'),
        )
          ? 'Some scan findings are still uncovered. '
          : '') +
        (masks.some(cosmetic) || src.softBaked
          ? 'Blur and mosaic can leave details recognizable. Use opaque masks for sensitive information.'
          : !masks.length && !src.sealed
            ? 'No masks applied.'
            : '');
      break;
    }
    if (!outputURL && !task.cancelled)
      throw new Error('The GIF is still too large. Trim the clip or turn off the size limit.');
  } catch (e) {
    $('resultTitle').textContent = 'Export stopped';
    $('status').textContent = e.message;
  } finally {
    if (src.video) {
      try {
        await frameAt(src.video, time);
      } catch {
        toast('Could not restore playback position.');
      }
    }
    render();
    progress.hidden = true;
    $('close').textContent = 'Back to editor';
    busy = false;
    job = null;
    if (task.cancelled) closeDialog();
  }
};
