let videoReport = null,
  focusedHit = null;

function reviewFocus() {
  const ring = $('scanFocus');
  ring.hidden =
    !focusedHit || playing || comparing || !!drag || Math.abs(time - focusedHit.time) > 0.0001;
  if (!ring.hidden) {
    const { x, y, w, h } = focusedHit;
    Object.assign(ring.style, { left: pct(x), top: pct(y), width: pct(w), height: pct(h) });
  }
}
function jumpToHit(hit) {
  pause();
  stopComparing();
  if (+$('zoom').value > 1) resetZoom();
  focusedHit = hit;
  seek(hit.time);
  reviewFocus();
}
function hitState(hit) {
  return scanMaskState(activeMasks(hit.time), hit);
}
function applyLocations(groups) {
  if (!videoReport || busy || live || drag) return;
  const open = groups.filter((g) => g.hits.some((hit) => needsScanMask(hitState(hit), style)));
  if (!open.length) return;
  pause();
  stopComparing();
  remember();
  focusedHit = null;
  for (const { kind, box } of open) {
    newMask(box);
    masks[selected].name = scanLabels[kind] + ' · ' + serial;
  }
  refresh();
}
function clearVideoReport() {
  videoReport = null;
  focusedHit = null;
  $('scanFocus').hidden = true;
  $('videoReview').hidden = true;
  $('locations').replaceChildren();
  $('scanMarks').replaceChildren();
  $('scanSummary').textContent = '';
}
function scanPlan() {
  return scanTimes(from, to, +$('scanDensity').value);
}
function syncScanPlan() {
  if ($('videoTools').hidden) return;
  const n = scanPlan().length;
  $('videoScan').title =
    'Sample ' +
    n +
    ' frame' +
    (n === 1 ? '' : 's') +
    ' evenly across the trim (24 maximum). Brief text can be missed.';
}
function syncVideoReview() {
  if (!videoReport) return;
  const { groups, partial, count } = videoReport;
  const rail = $('locations');
  const scroll = rail.scrollLeft;
  rail.replaceChildren();
  $('scanMarks').replaceChildren();
  $('videoReview').hidden = false;
  const markers = new Map();
  let covered = 0,
    softened = 0,
    remaining = 0;
  const action = style === 'blur' ? 'Blur' : style === 'mosaic' ? 'Pixelate' : 'Cover';
  const descriptions = {
    covered: 'Covered',
    blur: 'Blurred',
    mosaic: 'Pixelated',
    uncovered: 'Check this frame',
  };
  const frames = new Map();
  let hasMosaic = false;

  for (const group of groups) {
    const label = scanLabels[group.kind];
    const item = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = label;
    item.append(title);
    let pending = false,
      allSolid = true,
      allMasked = true;
    for (const hit of group.hits) {
      if (!frames.has(hit.time)) frames.set(hit.time, activeMasks(hit.time));
      const state = scanMaskState(frames.get(hit.time), hit);
      hasMosaic ||= state === 'mosaic';
      pending ||= needsScanMask(state, style);
      allSolid &&= state === 'covered';
      allMasked &&= state !== 'uncovered';
      // If several findings share a frame, flag any missing mask first.
      const prior = markers.get(hit.time) ?? 'covered';
      if (prior === 'covered' || state === 'uncovered') markers.set(hit.time, state);
      const stamp = document.createElement('button');
      stamp.textContent = clock(hit.time);
      stamp.title = label + ' at ' + clock(hit.time) + ' · ' + descriptions[state];
      stamp.ariaLabel = stamp.title;
      stamp.className = state === 'blur' || state === 'mosaic' ? 'soft' : state;
      if (state === 'covered') stamp.prepend(icon('check'));
      stamp.onclick = () => jumpToHit(hit);
      item.append(stamp);
    }
    if (allSolid) covered++;
    else if (allMasked) softened++;
    if (pending) {
      remaining++;
      const add = document.createElement('button');
      add.title = add.ariaLabel = action + ' ' + label + ' across the whole clip';
      add.append(icon('plus'));
      add.onclick = () => applyLocations([group]);
      item.append(add);
    }
    rail.append(item);
  }
  rail.scrollLeft = scroll;
  for (const [t, state] of markers) {
    const mark = document.createElement('i');
    mark.style.left = pct(t / src.duration);
    mark.className = state === 'blur' || state === 'mosaic' ? 'soft' : state;
    $('scanMarks').append(mark);
  }
  const tally = groups.length
    ? covered +
      ' of ' +
      groups.length +
      (groups.length === 1 ? ' location covered' : ' locations covered')
    : 'No matches found';
  $('scanSummary').textContent =
    (softened
      ? covered +
        ' solid · ' +
        softened +
        (hasMosaic ? ' with effects · ' : ' blurred · ') +
        (groups.length - covered - softened) +
        ' unmasked'
      : tally) +
    ' · ' +
    count +
    ' frame' +
    (count === 1 ? '' : 's') +
    ' sampled';
  $('scanNotice').textContent =
    (partial ? 'Partial results. Narrow the trim and rescan. ' : '') +
    'Sampling can miss text. Check the full clip.' +
    (groups.length ? ' Covers stay in place throughout.' : '');
  $('coverAll').hidden = !groups.length;
  $('coverAll').disabled = !remaining;
  $('coverAll').textContent = action + ' all';
  $('coverAll').title = action + ' detected areas throughout the clip';
}
$('coverAll').onclick = () => applyLocations(videoReport.groups);
$('clearScan').onclick = clearVideoReport;
$('scanDensity').onchange = syncScanPlan;

async function scanClip(signal) {
  const times = scanPlan(),
    frames = [];
  // Decode separately to keep playback, the user's edits and earlier findings
  // intact even if decoding fails or the user cancels halfway through.
  const copy = src.video ? player() : null;
  const scene = copy ? null : canvas(src.w, src.h);
  const reader = openTextReader(signal);
  try {
    if (copy) await ready(copy, 'loadeddata', () => (copy.src = src.url));
    for (const at of times) {
      signal.throwIfAborted();
      $('analysisStatus').textContent =
        'Frame ' +
        (frames.length + 1) +
        ' of ' +
        times.length +
        ' · ' +
        clock(at) +
        ' · Local English OCR. Short appearances may be missed.';
      if (copy) {
        await frameAt(copy, at);
        if (copy.videoWidth !== src.w || copy.videoHeight !== src.h)
          throw Error('Video dimensions changed. Check this clip manually.');
      } else src.scene(scene.getContext('2d'), at);
      const { boxes, partial } = await findScreenshotBoxes(
        copy || scene,
        src.w,
        src.h,
        [],
        signal,
        reader,
      );
      frames.push({ time: at, boxes, partial });
      $('analysisProgress').value = frames.length / times.length;
    }
    signal.throwIfAborted();
    videoReport = scanLocations(frames);
    focusedHit = null;
    $('locations').scrollLeft = 0;
    const first = videoReport.groups[0]?.hits[0];
    if (first) jumpToHit(first);
    return first
      ? 'Choose a timestamp to review it. + applies the current style.'
      : 'No matches in sampled frames. Check the whole clip.';
  } finally {
    reader.close();
    if (copy) {
      copy.removeAttribute('src');
      copy.load();
    }
  }
}
$('videoScan').onclick = () => {
  if (src.duration && hasOCR)
    analyze('Scanning video on this device', 'Preparing frames…', scanClip);
};
$('scanDemo').onclick = () => {
  if (!replaceOK()) return;
  setSource({
    demo: 'scan',
    scene: dispatchScene,
    name: 'dispatch.webm',
    w: 1440,
    h: 810,
    duration: 6,
  });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play();
};
