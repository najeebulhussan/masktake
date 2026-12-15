// In-page integration suite. Only a synthetic canvas stream is used.
// Append this script to a copy of the built HTML for a local test run.
(async () => {
  const $ = (id) => document.getElementById(id);
  const assert = (pass, detail) => {
    if (!pass) throw Error(detail);
    console.log('PASS ' + detail);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn) => {
    for (let n = 0; n < 1800; n++) {
      if (fn()) return;
      await sleep(20);
    }
    throw Error(
      'timeout: ' + fn + ' / ' + $('status').textContent + ' / ' + $('toast').textContent,
    );
  };
  function click(id) {
    $(id).click();
  }
  async function save(format, tag) {
    document.querySelector('#formats [data-value="' + format + '"]').click();
    click('export');
    await until(() => !$('save').hidden || $('resultTitle').textContent === 'Export stopped');
    assert(!$('save').hidden, 'export ' + tag + ' ' + $('status').textContent);
    const media = $('output').firstElementChild;
    if (format === 'webm') {
      await until(() => media.readyState >= 2 || media.error);
      assert(
        !media.error && media.duration > 0 && isFinite(media.duration),
        'decodable WebM with duration',
      );
      media.currentTime = media.duration / 2;
      await until(() => !media.seeking);
    } else await media.decode();
    if (typeof collectOutput === 'function') await collectOutput(tag, $('save').href);
    click('close');
  }
  try {
    click('terminalDemo');
    assert($('count').value === '2', 'demo masks loaded');
    click('add');
    assert($('count').value === '3', 'add mask');
    assert($('layers').lastElementChild.querySelector('.tile.blur'), 'Add defaults to Blur');
    click('undo');
    assert($('count').value === '2', 'undo');
    click('redo');
    assert($('count').value === '3', 'redo');
    click('undo');
    await save('gif', 'GIF');
    await save('webm', 'WEBM');
    await save('png', 'PNG');
    click('back');
    click('add');
    document.querySelector('#styles [data-value=paper]').click();
    click('pin');
    click('next');
    for (let i = 0; i < 64; i++) {
      $('view').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    }
    assert($('dots').childElementCount === 2, 'editing at a later time creates one new keyframe');
    click('prevKey');
    assert(+$('scrub').value === 0, 'previous keyframe');
    click('nextKey');
    assert(+$('scrub').value === 6, 'next keyframe');
    $('scrub').value = 3;
    $('scrub').dispatchEvent(new Event('input'));
    const x = parseFloat($('selection').style.left);
    assert(Math.abs(x - 40.66667) < 0.01, 'interpolated preview position');
    await save('gif', 'MOVE');
    await save('webm', 'TRACK');
    click('freeze');
    assert($('dots').childElementCount === 0, 'make fixed clears points');
    click('undo');
    assert($('dots').childElementCount === 2, 'undo restores motion');
    click('terminalDemo');
    click('log');
    $('rawText').value = 'tester@example.test | 192.0.2.88 | +92 300 1234567';
    $('rawText').dispatchEvent(new Event('input'));
    assert($('cleanText').textContent === '[email] | [IP] | [number]', 'local text substitutions');
    click('useText');
    await until(() => $('rawText').value === '');
    assert(
      $('transport').hidden && $('name').textContent === 'excerpt.png',
      'text converted to image',
    );
    await save('png', 'TEXT');
    window.confirm = () => true;
    click('example');
    click('terminalDemo');
    const raw = document.createElement('canvas');
    raw.width = 640;
    raw.height = 410;
    const p = raw.getContext('2d');
    let tick = 0;
    const timer = setInterval(() => {
      p.fillStyle = tick++ % 2 ? '#ff0000' : '#ffeb00';
      p.fillRect(0, 0, 640, 360);
      p.fillStyle = '#fff';
      p.font = '24px monospace';
      p.fillText('PRIVATE', 270, 188);
    }, 30);
    const stream = raw.captureStream(24);
    navigator.mediaDevices.getDisplayMedia = async (options) => {
      assert(options.audio === false, 'audio disabled');
      // Simulate sharing controls changing the initial viewport before it settles.
      setTimeout(() => {
        raw.height = 360;
      }, 210);
      return stream;
    };
    click('capture');
    await until(() => !$('live').hidden);
    assert($('view').height === 360, 'ignore transient capture size before placing masks');
    click('add');
    assert(
      $('layers').querySelector('.tile.blur') && !$('power').hidden,
      'live capture starts with adjustable Blur',
    );
    document.querySelector('#styles [data-value=ink]').click();
    click('start');
    await sleep(1200);
    assert(
      $('add').disabled && $('start').textContent === 'Stop recording',
      'masks locked during capture',
    );
    click('start');
    clearInterval(timer);
    await until(() => $('size').textContent.includes('Baked-in'));
    assert(stream.getTracks()[0].readyState === 'ended', 'capture track stopped');
    assert($('count').value === '0', 'review has no removable original masks');
    const rgb = $('view').getContext('2d').getImageData(320, 180, 1, 1).data;
    assert(rgb[0] < 35 && rgb[1] < 35 && rgb[2] < 35, 'cover survives decode into editor');
    await save('webm', 'CLIP');
    // Once the preview has been presented, a changed source must still stop.
    const check = document.createElement('canvas');
    check.width = 480;
    check.height = 280;
    const pen = check.getContext('2d');
    const resized = check.captureStream(20);
    const repaint = setInterval(() => {
      pen.fillStyle = '#fea700';
      pen.fillRect(0, 0, check.width, check.height);
    }, 50);
    navigator.mediaDevices.getDisplayMedia = async () => resized;
    click('capture');
    await until(() => !$('live').hidden);
    click('add');
    click('start');
    await sleep(400);
    check.height = 330;
    await until(() => resized.getTracks()[0].readyState === 'ended');
    clearInterval(repaint);
    await until(() => $('toast').textContent.includes('Capture stopped because the frame changed'));
    assert(
      $('view').height === 280,
      'changed capture size ends recording before a resized frame is rendered',
    );
    if (typeof exercisePage === 'function') await exercisePage(assert, until);
    document.title = 'PASS – Masktake tests';
    console.log('ENDTEST OK');
  } catch (e) {
    document.title = 'FAIL – Masktake tests';
    console.error(e.stack);
    console.log('ENDTEST FAIL ' + e.message);
  }
})();
