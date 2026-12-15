// Comparison applies only to fictional demos. The export path never reads it.
let comparing = false;
function compare(on) {
  comparing = !!(on && src?.demo && !live);
  $('compare').setAttribute('aria-pressed', comparing);
  $('compare').querySelector('span').textContent = comparing ? 'Show edits' : 'Original';
  $('compare').setAttribute('aria-label', comparing ? 'Show edits' : 'Show original demo');
  $('beforeTag').hidden = !comparing;
  render();
}
function stopComparing() {
  if (comparing) compare(false);
}
$('compare').onclick = () => {
  if (!busy && !drag && src.demo) compare(!comparing);
};
function stepFrame(direction) {
  if (!src.duration || busy || live || drag) return;
  pause();
  seek(time + direction / Number($('rate').value));
}
$('stepBack').onclick = () => stepFrame(-1);
$('stepNext').onclick = () => stepFrame(1);
$('speed').onchange = () => {
  if (playing) {
    pause();
    play();
  }
};
const dimensions = ['x', 'y', 'w', 'h'];
const fieldFor = (axis) => $('box' + axis.toUpperCase());
function syncNumbers(m) {
  for (const axis of dimensions) {
    const field = fieldFor(axis);
    const length = axis === 'x' || axis === 'w' ? view.width : view.height;
    if (field !== document.activeElement || playing) field.value = Math.round(m[axis] * length);
    field.max = length;
    field.disabled = !!m.locked;
  }
  $('canvasSize').textContent = 'Editor pixels · ' + view.width + ' × ' + view.height;
}
function syncTools() {
  const mask = masks[selected];
  const locked = !!mask?.locked;
  $('tools').hidden = !mask;
  $('lockMask').disabled = !!mask?.follow;
  $('lockMask').title = mask?.follow ? 'Make fixed before locking this mask' : '';
  $('coords').hidden = !mask || $('adjust').getAttribute('aria-expanded') !== 'true';
  $('lockMask').replaceChildren(icon(locked ? 'unlock' : 'lock'), locked ? 'Unlock' : 'Lock');
  $('lockMask').setAttribute('aria-pressed', locked);
  $('power').hidden = !cosmetic(mask);
  $('strength').disabled = locked;
  $('strength').value = $('powerValue').value = mask?.strength ?? 48;
  for (const button of buttons('styles')) button.disabled = locked;
  const soft = masks.some(cosmetic);
  $('caution').hidden = !soft && !src.softBaked;
  $('risk').textContent = src.softBaked
    ? 'This recording contains blur or mosaic. Cover sensitive areas with ink.'
    : 'Blur and mosaic can leave details recognizable.';
  $('solidify').hidden = !soft || streamLocked();
  $('solidify').disabled = !masks.some((m) => cosmetic(m) && !m.locked);
  $('solidify').title = 'Convert unlocked effects to opaque Ink';
  if (soft && $('solidify').disabled)
    $('risk').textContent = 'Unlock blur or mosaic layers to convert them to ink.';
  if (mask && !$('coords').hidden) syncNumbers(posed(mask, time));
}
$('adjust').onclick = () => {
  pause();
  $('adjust').setAttribute('aria-expanded', String($('coords').hidden));
  syncTools();
};
for (const axis of dimensions) {
  const field = fieldFor(axis);
  field.onfocus = pause;
  field.onchange = () => {
    const m = masks[selected];
    if (!m || m.locked || streamLocked() || busy || drag) return;
    const box = exactBox(posed(m, time), axis, field.value, view.width, view.height);
    remember();
    masks[selected] = reposition(m, box, time);
    field.value = Math.round(box[axis] * (axis === 'x' || axis === 'w' ? view.width : view.height));
    refresh();
  };
}
$('lockMask').onclick = () => {
  if (!masks[selected] || streamLocked() || busy || drag) return;
  pause();
  remember();
  masks[selected].locked = !masks[selected].locked;
  refresh();
};
$('duplicate').onclick = () => {
  if (!masks[selected] || streamLocked() || busy || drag) return;
  pause();
  remember();
  const copy = duplicateMask(
    masks[selected],
    masks[selected].name.slice(0, 30) + ' copy ' + ++serial,
  );
  delete copy.demoPlate;
  delete copy.follow;
  masks.push(copy);
  selected = masks.length - 1;
  refresh();
  $('layers').scrollTop = $('layers').scrollHeight;
};
$('solidify').onclick = () => {
  if (streamLocked() || busy || drag) return;
  pause();
  remember();
  for (const m of masks) if (cosmetic(m) && !m.locked) m.style = 'ink';
  if (masks.some(cosmetic)) toast('Locked masks kept their original effects.');
  refresh();
};
let strengthStart = null;
$('strength').oninput = () => {
  const mask = masks[selected];
  if (!cosmetic(mask) || mask.locked || streamLocked() || busy || drag) return;
  pause();
  stopComparing();
  if (!strengthStart || strengthStart.mask !== mask) strengthStart = { mask, before: snapshot() };
  mask.strength = +$('strength').value;
  if (batch) {
    resetReview();
    syncBatch();
  }
  $('powerValue').value = mask.strength;
  render();
};
$('strength').onchange = () => {
  if (strengthStart && strengthStart.mask === masks[selected]) {
    remember(strengthStart.before);
    filmstrip();
  }
  strengthStart = null;
};
// The canvas keeps its working resolution. Only the preview surface scales.
let naturalWidth = '100%';
function resetZoom() {
  if ($('stage').classList.contains('zoomed')) $('surface').style.width = naturalWidth;
  $('zoom').value = '1';
  $('stage').classList.remove('zoomed');
  $('stage').style.height = '';
  $('stage').scrollTo(0, 0);
}
function updateZoom() {
  const stage = $('stage'),
    surface = $('surface');
  const factor = +$('zoom').value;
  if (factor === 1) {
    resetZoom();
    return;
  }
  if (!stage.classList.contains('zoomed')) naturalWidth = surface.style.width;
  stage.classList.remove('zoomed');
  stage.style.height = '';
  surface.style.width = naturalWidth;
  const { width, height } = surface.getBoundingClientRect();
  stage.style.height = height + 'px';
  stage.classList.add('zoomed');
  surface.style.width = width * factor + 'px';
  const focus = posed(masks[selected], time) || { x: 0.5, y: 0.5, w: 0, h: 0 };
  stage.scrollLeft = (focus.x + focus.w / 2) * surface.offsetWidth - stage.clientWidth / 2;
  stage.scrollTop = (focus.y + focus.h / 2) * surface.offsetHeight - stage.clientHeight / 2;
}
$('zoom').onchange = () => {
  pause();
  updateZoom();
};
new ResizeObserver(() => {
  if (+$('zoom').value > 1) updateZoom();
}).observe(document.querySelector('.editor'));
function openCar(autoplay = true) {
  setSource({
    demo: 'car',
    scene: coastScene,
    initial: [{ ...plateExample(), demoPlate: true }],
    name: 'coastal-drive.webm',
    w: 1440,
    h: 810,
    duration: 6,
  });
  if (autoplay && !matchMedia('(prefers-reduced-motion: reduce)').matches) play();
  else seek(3);
}
$('carDemo').onclick = () => {
  if (replaceOK()) openCar();
};
const sampleLinks = {
  '#terminal': 'terminalDemo',
  '#screenshot': 'imageDemo',
  '#scan': 'scanDemo',
  '#badge': 'motionDemo',
};
function startStudio() {
  // The fragment is a fixed sample selector. It is never interpreted as input.
  if (location.hash === '#follow') return followRehearsal();
  if (location.hash === '#stream') return streamRehearsal();
  if (location.hash === '#batch') return startBatchDemo();
  if (location.hash === '#batch-import') {
    openCar(false);
    $('batchOpen').click();
    return;
  }
  if (sampleLinks[location.hash]) {
    demo();
    $(sampleLinks[location.hash]).click();
  } else openCar();
}
startStudio();
