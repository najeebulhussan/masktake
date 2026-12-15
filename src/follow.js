// Only the Follow intent is part of undo history. Pixel samples belong to
// the current session. Restoring or repositioning a mask invalidates its
// reference, so stale positions must be checked before showing the feed.
const maxFollowers = 3;
function lostFollower(feed) {
  return masks.find((m) => m.follow && !feed.matches.has(m));
}
function sampleSource(session) {
  const { feed, raw } = session;
  const pen = (feed.sample ??= canvas(...fit(raw.width, raw.height, 480)).getContext('2d', {
    alpha: false,
    willReadFrequently: true,
  }));
  if (pen.isContextLost()) throw Error('Tracking preview unavailable.');
  pen.drawImage(raw, 0, 0, pen.canvas.width, pen.canvas.height);
  const data = luminance(pen);
  pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
  return data;
}
function startFollowing(mask) {
  const feed = live.feed;
  if (feed.interrupted || mask.locked || feed.showing) return;
  if (!mask.follow && masks.filter((m) => m.follow).length >= maxFollowers) return;
  let seed;
  try {
    const data = sampleSource(live);
    const { width, height } = feed.sample.canvas;
    seed = liveReference(data, width, height, boundsOf(mask));
  } catch {
    return finishLive('Tracking unavailable. Check your source and reopen Stream.');
  }
  if (!mask.follow) {
    remember();
    mask.follow = true;
  }
  if (seed) feed.matches.set(mask, seed);
  else {
    feed.matches.delete(mask);
    toast('No unique match. Include more distinct edges or choose Make fixed.');
  }
  refresh();
}
function renderOutputSource(session) {
  const { feed } = session;
  if (feed.interrupted && !session.stream.getVideoTracks()[0].muted) {
    feed.interrupted = false;
    syncOutput();
  }
  let data, lost;
  for (const mask of masks) {
    if (!mask.follow) continue;
    const seed = feed.matches.get(mask);
    if (!seed) continue;
    data ??= sampleSource(session);
    const box = followPatch(seed, data, true);
    if (box) Object.assign(mask, box);
    else {
      feed.matches.delete(mask);
      lost ??= mask;
    }
  }
  // Decide on this exact raw frame before compositing and mirroring it.
  // Never send a frame at the last known location after a rejected match.
  if (lost) {
    hideOutput(feed);
    if (!drag) pick(masks.indexOf(lost));
  }
  render();
  sendOutputFrame(session);
}
function positionFollowers() {
  for (const mark of $('followMarks').children) {
    const m = masks[Number(mark.dataset.index)];
    if (!m?.follow) continue;
    Object.assign(mark.style, { left: pct(m.x), top: pct(m.y), width: pct(m.w), height: pct(m.h) });
    mark.classList.toggle('below', m.y < 0.12);
  }
}
function followHint(feed, current, lost, retry, full) {
  if (feed.interrupted) return 'Wait for a fresh frame, then check your masks.';
  if (lost)
    return retry
      ? 'Align the mask with the target and reacquire it. Output stays hidden.'
      : 'Select a mask marked Check to resume tracking.';
  if (feed.showing) return 'Only the editor shows tracking guides. Press Esc to hide the feed.';
  if (!current) return 'Draw a mask around a distinctive detail while it is still.';
  if (current.locked) return 'Unlock this mask to follow motion.';
  if (full) return 'Three masks are following. Make one fixed to add another.';
  if (!current.follow)
    return 'Follow the selected detail as it moves. If the match fails, the shield returns.';
  if (feed.practice)
    return 'Open output and show the feed, then test what happens if the plate disappears.';
  return 'Watch for drift. If a match fails, the shield returns.';
}
function syncFollow() {
  const feed = live?.feed;
  const panel = $('followPanel');
  panel.hidden = !feed;
  const marks = $('followMarks');
  marks.replaceChildren();
  if (!feed) return;
  const current = masks[selected];
  const lost = lostFollower(feed);
  let count = 0;
  masks.forEach((m, i) => {
    if (!m.follow) return;
    count++;
    const mark = document.createElement('div');
    mark.dataset.index = i;
    const label = document.createElement('span');
    const missing = !feed.matches.has(m);
    mark.classList.toggle('lost', missing);
    label.textContent = missing ? 'Check mask' : 'Tracking';
    mark.append(label);
    marks.append(mark);
    const badge = $('layers').children[i]?.querySelector('.followBadge');
    if (badge) {
      badge.textContent = missing ? 'Check' : 'Follow';
      badge.classList.toggle('lost', missing);
    }
  });
  positionFollowers();
  const full = count >= maxFollowers && !current?.follow;
  const retry = current?.follow && !feed.matches.has(current);
  const state = feed.interrupted
    ? 'Source paused'
    : lost
      ? 'Tracking lost'
      : count
        ? 'Following ' + count + (count === 1 ? ' mask' : ' masks')
        : 'Live Follow';
  panel.classList.toggle('lost', !!lost || !!feed.interrupted);
  panel.classList.toggle('following', count > 0);
  $('followStatus').textContent = state;
  $('followHint').textContent = followHint(feed, current, lost, retry, full);
  $('followToggle').hidden = feed.showing || !current;
  $('followToggle').disabled = !!current?.locked || full || !!feed.interrupted;
  $('followToggle').textContent = current?.follow ? 'Make fixed' : 'Follow motion';
  $('retryFollow').hidden = !retry || feed.showing || !!feed.interrupted;
  $('testLoss').hidden = !feed.practice || !count || !!lost;
  $('feedToggle').disabled = !outputReady(feed) || !!lost || !!feed.interrupted;
  $('hint').textContent = lost
    ? 'Check each flagged mask before showing the feed again.'
    : feed.showing
      ? 'Hide the feed to edit masks.'
      : 'Draw a mask, then use Follow motion for moving details.';
}
$('followToggle').onclick = () => {
  const m = masks[selected];
  if (!live?.feed || !m || m.locked || drag || busy || streamLocked()) return;
  if (!m.follow) return startFollowing(m);
  remember();
  live.feed.matches.delete(m);
  delete m.follow;
  refresh();
};
$('retryFollow').onclick = () => {
  const m = masks[selected];
  if (live?.feed && m?.follow && !drag && !busy && !streamLocked()) startFollowing(m);
};

// The demonstration supplies only the first rectangle. Every subsequent
// location comes from the same image matcher used for a real screen.
function followRehearsal() {
  if (src && !replaceOK()) return;
  const raw = canvas(1440, 810);
  const pen = raw.getContext('2d');
  const session = (live = { raw, feed: newOutput(true) });
  const feed = session.feed;
  let phase = 0;
  const draw = () => coastScene(pen, 3 + 3 * Math.sin(phase));
  feed.practice = draw;
  draw();
  setSource({
    el: raw,
    w: 1440,
    h: 810,
    duration: 0,
    name: 'Coastal drive · live demo',
    initial: [{ ...plateAt(3), name: 'License plate', style: defaultMaskStyle, strength: 48 }],
  });
  initOutput(session);
  startFollowing(masks[0]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  feed.animation = setInterval(() => {
    if (live !== session || lostFollower(feed) || drag || (reduced.matches && !feed.showing))
      return;
    try {
      phase += 0.025;
      draw();
      renderOutputSource(session);
    } catch {
      finishLive('Rehearsal stopped.');
    }
  }, 50);
}
$('followTry').onclick = () => {
  $('streamSetup').close();
  followRehearsal();
};
$('testLoss').onclick = () => {
  const session = live;
  if (!session?.feed?.practice || drag || busy) return;
  // Obstruct the demo pixels. The normal matcher must independently reject
  // the frame. Restore the same scene for a deliberate, private retry.
  const pen = session.raw.getContext('2d');
  pen.fillStyle = '#151b30';
  pen.fillRect(0, 0, session.raw.width, session.raw.height);
  renderOutputSource(session);
  session.feed.practice();
  renderOutputSource(session);
};
