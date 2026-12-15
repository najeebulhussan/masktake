// Synthetic demo. The entire scene is drawn locally and contains no real data.
export const sampleMasks = [
  {
    x: 498 / 1440,
    y: 352 / 810,
    w: 314 / 1440,
    h: 48 / 810,
    style: 'stripe',
    name: 'Email address',
  },
  { x: 498 / 1440, y: 417 / 810, w: 434 / 1440, h: 48 / 810, style: 'ink', name: 'Access token' },
];
let still;
export function sample(c, t) {
  const { width, height } = c.canvas;
  c.save();
  c.scale(width / 1440, height / 810);
  if (!still) {
    still = document.createElement('canvas');
    still.width = 1440;
    still.height = 810;
    const p = still.getContext('2d');
    const wash = (x, y, r, stops) => {
      const g = p.createRadialGradient(x, y, 0, x, y, r);
      stops.forEach(([at, color]) => g.addColorStop(at, color));
      return g;
    };
    const fill = (paint) => {
      p.fillStyle = paint;
      p.fillRect(0, 0, 1440, 810);
    };
    fill('#241451');
    fill(
      wash(700, 750, 1260, [
        [0, '#ff987d'],
        [0.36, '#fd95ae'],
        [0.62, '#bd87ff'],
        [0.85, '#7356f9'],
        [1, '#33249d'],
      ]),
    );
    function ribbon(a, b, hue, edge, dir) {
      p.save();
      const path = new Path2D(
        'M -10 ' +
          a +
          ' C 385 ' +
          (a - 480 * dir) +
          ' 980 ' +
          (b + 226 * dir) +
          ' 1450 ' +
          b +
          ' L 1450 ' +
          (dir > 0 ? 830 : -20) +
          ' L -10 ' +
          (dir > 0 ? 830 : -20) +
          ' Z',
      );
      p.clip(path);
      fill(
        wash(dir > 0 ? 280 : 1220, dir > 0 ? 550 : 90, 1110, [
          [0, edge],
          [0.44, hue],
          [1, '#170e4a'],
        ]),
      );
      p.lineWidth = 4;
      p.strokeStyle = '#ffd2ef';
      p.shadowColor = edge;
      p.shadowBlur = 44;
      p.stroke(path);
      p.restore();
    }
    ribbon(456, -86, '#4733c4', '#997bff', -1);
    ribbon(323, -190, '#271298', '#8462ff', -1);
    ribbon(90, -290, '#150b56', '#7561ff', -1);
    ribbon(884, 276, '#5142ed', '#f5acff', 1);
    ribbon(1020, 373, '#3028c7', '#a492ff', 1);
    ribbon(1099, 544, '#170c63', '#7056fe', 1);
    // Seeded, static film grain so GIF deltas stay small.
    let seed = 32;
    const img = p.getImageData(0, 0, 1440, 810);
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const noise = (seed / 4294967296 - 0.5) * 10;
      for (let j = 0; j < 3; j++) img.data[i + j] += noise;
    }
    p.putImageData(img, 0, 0);
    const box = (x, y, w, h, r, color) => {
      p.fillStyle = color;
      p.beginPath();
      p.roundRect(x, y, w, h, r);
      p.fill();
    };
    p.shadowColor = '#13083599';
    p.shadowOffsetY = 36;
    p.shadowBlur = 90;
    box(207, 112, 1026, 586, 26, '#14131d');
    p.shadowColor = 'transparent';
    p.lineWidth = 2;
    p.strokeStyle = '#ffffff4d';
    p.stroke();
    box(208, 113, 1024, 74, [25, 25, 0, 0], '#23222f');
    ['#ff6862', '#ffcc54', '#56d684'].forEach((color, i) =>
      box(246 + i * 34, 143, 19, 19, 10, color),
    );
    p.fillStyle = '#c8c6d7';
    p.textAlign = 'center';
    p.font = '500 23px system-ui, sans-serif';
    p.fillText('orbit-api  —  zsh', 720, 160);
    p.textAlign = 'left';
    const text = (x, y, value, color) => {
      p.fillStyle = color;
      p.fillText(value, x, y);
    };
    p.font = 'bold 32px "DejaVu Sans Mono",Consolas,monospace';
    text(262, 270, '❯', '#bcff65');
    text(303, 270, 'orbit', '#bcff65');
    text(420, 270, 'deploy', '#fbfbff');
    text(558, 270, '--preview', '#c2a8ff');
    p.font = '28px "DejaVu Sans Mono",Consolas,monospace';
    for (const [i, label] of ['Account', 'Token', 'Branch'].entries())
      text(266, 386 + i * 65, label, '#a7a3ba');
    text(511, 386, 'sam@example.test', '#fcfaff');
    text(511, 451, 'orbit_demo_7q9_fake_62', '#fcfaff');
    text(511, 516, 'feat/dark-mode', '#e0d2ff');
    box(265, 562, 904, 2, 0, '#31313c');
  }
  c.drawImage(still, 0, 0);
  c.font = 'bold 27px "DejaVu Sans Mono",Consolas,monospace';
  const progress = clamp((t + 0.3) / 4.9);
  const ready = progress === 1;
  c.fillStyle = '#bcff65';
  c.fillText(
    ready ? '✓ Preview ready' : 'Building' + '.'.repeat(1 + (Math.floor(t * 3) % 3)),
    266,
    642,
  );
  c.beginPath();
  c.roundRect(600, 623, 451, 13, 8);
  c.fillStyle = '#343343';
  c.fill();
  c.beginPath();
  c.roundRect(600, 623, 451 * progress, 13, 8);
  c.fillStyle = '#bcff65';
  c.fill();
  c.fillStyle = '#f0effb';
  c.fillText(Math.round(progress * 100) + '%', 1099, 642);
  c.restore();
}

// Two extra synthetic fixtures make the automation usable without importing a file.
export function exampleSheet(ticket) {
  const sheet = document.createElement('canvas');
  sheet.width = 1440;
  sheet.height = 810;
  const p = sheet.getContext('2d');
  p.fillStyle = ticket?.color || '#35345e';
  p.fillRect(0, 0, 1440, 810);
  p.fillStyle = '#f6f6fb';
  p.beginPath();
  p.roundRect(180, 85, 1080, 640, 26);
  p.fill();
  p.fillStyle = '#201f33';
  p.font = 'bold 46px system-ui';
  p.fillText(ticket?.title || 'Support ticket', 247, 186);
  p.fillStyle = '#deddf1';
  p.beginPath();
  p.roundRect(943, 136, 250, 64, 30);
  p.fill();
  p.fillStyle = '#49468d';
  p.font = 'bold 26px system-ui';
  p.fillText('SAMPLE DATA', 976, 177);
  for (const [i, label] of ['Contact email', 'Client IP', 'Order number'].entries()) {
    const y = 341 + 140 * i;
    p.fillStyle = '#dddce6';
    p.fillRect(248, y - 83, 942, 2);
    p.fillStyle = '#635e78';
    p.font = '30px system-ui';
    p.fillText(label, 250, y);
    p.fillStyle = '#141224';
    p.font = '40px Arial, sans-serif';
    p.fillText((ticket?.fields || ['nina@example.test', '192.0.2.44', '1234567890123'])[i], 630, y);
  }
  return sheet;
}
export const badgeMask = {
  x: 140 / 1440,
  y: 350 / 810,
  w: 348 / 1440,
  h: 106 / 810,
  style: 'stripe',
  name: 'Moving badge',
};
export function movingSample(c, t) {
  const { width, height } = c.canvas;
  c.save();
  c.scale(width / 1440, height / 810);
  const bg = c.createLinearGradient(0, 0, 1440, 810);
  bg.addColorStop(0, '#20124c');
  bg.addColorStop(1, '#4641a7');
  c.fillStyle = bg;
  c.fillRect(0, 0, 1440, 810);
  c.fillStyle = '#c4bffb';
  c.font = 'bold 24px system-ui';
  c.fillText('MOTION STUDY    /    01', 100, 113);
  c.fillStyle = '#fff';
  c.font = 'bold 51px system-ui';
  c.fillText('Keep the badge covered.', 96, 199);
  c.strokeStyle = '#ffffff42';
  c.lineWidth = 2;
  c.setLineDash([8, 14]);
  c.beginPath();
  c.moveTo(95, 403);
  c.lineTo(1345, 403);
  c.stroke();
  const x = 155 + 800 * (0.5 - 0.5 * Math.cos((Math.PI * t) / 5));
  c.fillStyle = '#cbfa66';
  c.beginPath();
  c.roundRect(x, 365, 318, 76, 14);
  c.fill();
  c.fillStyle = '#1a1f2a';
  c.font = 'bold 32px monospace';
  c.fillText('ID 0284-5921', x + 39, 415);
  c.fillStyle = '#d6d3ff';
  c.font = '30px system-ui';
  c.fillText('Choose Track forward, then press Play to check the result.', 98, 682);
  c.restore();
}
