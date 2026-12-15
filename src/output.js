// A live output is a local presentation surface. The broadcaster captures this
// window and handles its own audio and destination. Only the composited editor
// canvas can reach the output. Never copy the input track or preview DOM.
const program = $('program');
const programPen = program.getContext('2d', { alpha: false });
const streamLocked = () => !!(live?.movie || live?.feed?.showing);
function newOutput(rehearsal = false) {
  return { rehearsal, showing: false, target: null, started: null, matches: new WeakMap() };
}
function outputReady(feed) {
  const target = feed.target;
  try {
    return (
      !!target &&
      !target.win.closed &&
      target.win.document === target.doc &&
      target.screen.isConnected &&
      !target.pen.isContextLost()
    );
  } catch {
    return false;
  }
}
function setOutputSize() {
  const size = $('profile').value;
  const [w, h] = size === 'native' ? [view.width, view.height] : size.split('x').map(Number);
  program.width = w;
  program.height = h;
  $('outputSize').textContent = w + ' × ' + h;
}
function mirrorOutput(feed) {
  const { screen, pen } = feed.target;
  if (screen.width !== program.width || screen.height !== program.height) {
    screen.width = program.width;
    screen.height = program.height;
  }
  pen.drawImage(program, 0, 0);
}
function standby(feed) {
  feed.showing = false;
  const { width: w, height: h } = program;
  const c = programPen;
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  if ($('slate').value === 'pause') {
    const g = c.createRadialGradient(
      w * 0.5,
      h * 0.52,
      0,
      w * 0.5,
      h * 0.52,
      Math.max(w, h) * 0.62,
    );
    g.addColorStop(0, '#282846');
    g.addColorStop(1, '#101222');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h / 2);
    const scale = Math.min(w / 730, h / 410);
    c.scale(scale, scale);
    c.fillStyle = '#bcfb61';
    c.beginPath();
    c.arc(0, -49, 28, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = '#191a29';
    c.fillRect(-10, -60, 7, 22);
    c.fillRect(3, -60, 7, 22);
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.font = 'bold 42px Arial, sans-serif';
    c.fillText('Be right back', 0, 40);
    c.restore();
  }
  if (outputReady(feed)) mirrorOutput(feed);
}
function syncOutput() {
  const feed = live?.feed;
  $('streamBar').hidden = $('streamPanel').hidden = !feed;
  document.querySelector('.panel.export').hidden = !!feed || !!batch;
  $('stream').setAttribute('aria-pressed', !!feed);
  syncFollow();
  if (!feed) return;
  const ready = outputReady(feed);
  const showing = feed.showing;
  $('streamBar').classList.toggle('sending', showing);
  $('streamStatus').textContent = showing ? 'Feed live' : ready ? 'Shield on' : 'Standby';
  $('streamType').textContent = feed.rehearsal ? 'Rehearsal' : 'Screen';
  $('feedToggle').replaceChildren(
    icon(showing ? 'shield' : 'play'),
    showing ? 'Hide feed' : 'Show feed',
  );
  $('feedToggle').title = showing
    ? 'Hide the feed immediately (Esc)'
    : 'Show the edited video in Masktake Output';
  $('openOutput').replaceChildren(icon('output'), ready ? 'Focus output' : 'Open output');
  $('profile').disabled = $('slate').disabled = showing;
  $('monitorState').textContent = showing ? 'Live' : ready ? 'Hidden' : 'Preview';
  $('monitorState').classList.toggle('sending', showing);
  $('streamHelp').textContent = showing
    ? 'Esc in either Masktake window hides the feed. Stop the broadcast in OBS before ending here.'
    : ready
      ? 'Capture only “Masktake Output” in OBS or your call. Check the standby screen, then choose Show feed.'
      : 'Place masks, then open a separate window for OBS or a video call. It starts with the shield on.';
  updateUptime(feed);
}
function updateUptime(feed) {
  $('streamTime').textContent = elapsedOutput(
    feed.started === null ? 0 : (performance.now() - feed.started) / 1000,
  );
}
function hideOutput(feed) {
  if (live?.feed !== feed) return;
  standby(feed);
  syncLive();
}
function loseOutput(feed, target) {
  if (live?.feed !== feed || feed.target !== target) return;
  feed.target = null;
  feed.started = null;
  hideOutput(feed);
  toast('Output closed. Open a new window to resume.');
}
function endOutput(session) {
  const feed = session.feed;
  if (!feed) return;
  clearInterval(feed.animation);
  if (feed.sample) feed.sample.canvas.width = 1;
  feed.matches = new WeakMap();
  const target = feed.target;
  feed.target = null;
  feed.showing = false;
  // Disconnect the presentation window before releasing the source. It may
  // already be navigating away or its graphics context may have been lost.
  if (target && !target.win.closed) {
    try {
      if (target.win.document === target.doc) {
        target.screen.width = 1;
        target.win.close();
      }
    } catch {
      // The window has left our origin. Never write to its new document.
    }
  }
  program.width = program.height = 1;
}
function sendOutputFrame(session) {
  const feed = session.feed;
  if (!feed?.showing) return;
  if (lostFollower(feed) || feed.interrupted) return hideOutput(feed);
  if (!outputReady(feed)) return loseOutput(feed, feed.target);
  if (ctx.isContextLost() || programPen.isContextLost()) {
    finishLive('Output stopped because the preview was interrupted.');
    return;
  }
  const w = program.width,
    h = program.height;
  programPen.fillStyle = '#000';
  programPen.fillRect(0, 0, w, h);
  programPen.drawImage(view, ...outputBounds(view.width, view.height, w, h));
  mirrorOutput(feed);
}
function shieldShortcut(e) {
  if (e.key === 'Escape' && live?.feed?.showing) {
    e.preventDefault();
    e.stopImmediatePropagation();
    hideOutput(live.feed);
  }
}
document.addEventListener('keydown', shieldShortcut, true);
for (const surface of [view, program])
  surface.addEventListener('contextlost', () => {
    if (live?.feed) finishLive('Output stopped because the preview was interrupted.');
  });
$('openOutput').onclick = () => {
  const feed = live?.feed;
  if (!feed || drag || busy) return;
  if (outputReady(feed)) return feed.target.win.focus();
  standby(feed);
  const scale = Math.min(
    1,
    (window.screen.availWidth * 0.82) / program.width,
    (window.screen.availHeight * 0.78) / program.height,
  );
  let win;
  try {
    win = window.open(
      '',
      '_blank',
      'popup,width=' +
        Math.round(program.width * scale) +
        ',height=' +
        Math.round(program.height * scale),
    );
    if (!win) throw Error();
    win.opener = null;
    const doc = win.document;
    doc.title = 'Masktake Output';
    const screen = doc.createElement('canvas');
    Object.assign(doc.body.style, {
      margin: '0',
      background: '#000',
      overflow: 'hidden',
      cursor: 'none',
    });
    Object.assign(screen.style, {
      width: '100vw',
      height: '100vh',
      objectFit: 'contain',
      display: 'block',
    });
    doc.body.replaceChildren(screen);
    const target = (feed.target = {
      win,
      doc,
      screen,
      pen: screen.getContext('2d', { alpha: false }),
    });
    win.addEventListener('keydown', shieldShortcut, true);
    win.addEventListener('pagehide', () => loseOutput(feed, target), { once: true });
    screen.addEventListener('contextlost', () => loseOutput(feed, target), { once: true });
    doc.addEventListener('fullscreenchange', () => {
      if (!doc.fullscreenElement && feed.target === target && feed.showing) hideOutput(feed);
    });
    screen.ondblclick = () => {
      if (doc.fullscreenElement) doc.exitFullscreen().catch(() => {});
      else screen.requestFullscreen?.().catch(() => {});
    };
    standby(feed);
    syncLive();
  } catch {
    feed.target = null;
    win?.close();
    syncLive();
    toast('Allow pop-ups for Masktake, then open the output again.');
  }
};
$('feedToggle').onclick = () => {
  const session = live,
    feed = session?.feed;
  if (!feed || busy || drag) return;
  if (feed.showing) return hideOutput(feed);
  if (lostFollower(feed) || feed.interrupted) return;
  if (!outputReady(feed)) return loseOutput(feed, feed.target);
  if (!feed.rehearsal) {
    const track = session.stream.getVideoTracks()[0];
    if (track.muted || track.readyState !== 'live')
      return toast('Wait for the screen source to resume.');
    if (
      !masks.length &&
      !confirm('No masks are set. Show the entire visible source in the output window?')
    )
      return;
    if (
      masks.some(cosmetic) &&
      !confirm('Blur and mosaic can leave details recognizable. Show the feed with these effects?')
    )
      return;
  }
  if (live !== session || !outputReady(feed)) return;
  try {
    render();
    feed.showing = true;
    feed.started ??= performance.now();
    sendOutputFrame(session);
    syncLive();
  } catch {
    finishLive('Output stopped. Reopen Stream and check the source.');
  }
};
$('stopOutput').onclick = () => {
  if (live?.feed) finishLive();
};
$('profile').onchange = $('slate').onchange = () => {
  if (!live?.feed || live.feed.showing) return;
  setOutputSize();
  standby(live.feed);
};
function initOutput(session) {
  $('profile').value = '1280x720';
  $('slate').value = 'pause';
  setOutputSize();
  standby(session.feed);
  syncLive();
}
setInterval(() => {
  const feed = live?.feed;
  if (!feed) return;
  if (feed.target && !outputReady(feed)) return loseOutput(feed, feed.target);
  if (feed.started !== null) updateUptime(feed);
}, 500);
function streamRehearsal() {
  if (src && !replaceOK()) return;
  const el = canvas(1280, 720),
    pen = el.getContext('2d');
  const start = performance.now();
  const session = (live = { feed: newOutput(true), raw: el });
  const draw = () => dispatchScene(pen, ((performance.now() - start) / 1000) % 6);
  draw();
  const initial = ['Email', 'IP address', 'Parcel number'].map((name, i) => ({
    name,
    x: 80 / 1440,
    y: (252 + i * 188) / 810,
    w: [440, 355, 365][i] / 1440,
    h: 76 / 810,
    style: defaultMaskStyle,
    strength: 48,
  }));
  setSource({ el, w: el.width, h: el.height, duration: 0, name: 'Dispatch · live demo', initial });
  initOutput(session);
  session.feed.animation = setInterval(() => {
    if (live !== session) return;
    if (!session.feed.showing && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      draw();
      renderOutputSource(session);
    } catch {
      finishLive('Rehearsal stopped.');
    }
  }, 1000 / 20);
}
$('stream').onclick = () => {
  if (busy || drag || live) return;
  pause();
  $('streamSetup').showModal();
};
$('streamCancel').onclick = () => $('streamSetup').close();
$('streamTry').onclick = () => {
  $('streamSetup').close();
  streamRehearsal();
};
$('streamChoose').onclick = () => {
  $('streamSetup').close();
  captureSource(true);
};
