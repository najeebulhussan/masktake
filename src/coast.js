// Fictional coastal drive. The seeded example is authored on the same clock
// as the animation. Re-track discards the seed path and matches real pixels.
export function coastPose(t) {
  return {
    x: Math.round(95 + 570 * (0.5 - 0.5 * Math.cos((Math.PI * t) / 6))),
    y: Math.round(388 - 52 * Math.sin((Math.PI * t) / 6) + 2 * Math.sin(8 * t)),
  };
}
export function plateAt(t) {
  const { x, y } = coastPose(t);
  return { x: (x + 94) / 1440, y: (y + 159) / 810, w: 192 / 1440, h: 65 / 810 };
}
export function plateExample() {
  return {
    ...plateAt(0),
    style: 'blur',
    strength: 48,
    name: 'License plate',
    keys: Array.from({ length: 73 }, (_, i) => ({
      ms: Math.round((i * 1000) / 12),
      ...plateAt(i / 12),
    })),
  };
}

let coastSky, coupe;
function art(c) {
  const path = (d, fill, stroke, w = 1) => {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke(p);
    }
  };
  const box = (x, y, w, h, r, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const ellipse = (x, y, rx, ry, fill) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  };
  const grad = (y, h, ...colors) => {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  return { path, box, ellipse, grad };
}
function backdrop() {
  const layer = canvas(1440, 810),
    c = layer.getContext('2d');
  const { box, ellipse, grad, path } = art(c);
  box(0, 0, 1440, 410, 0, grad(0, 385, '#4943a3', '#ac77c4', '#ff9b99', '#ffd88b'));
  const glow = c.createRadialGradient(990, 228, 30, 990, 228, 480);
  glow.addColorStop(0, '#ffdb86');
  glow.addColorStop(1, '#ff807400');
  box(0, 0, 1440, 400, 0, glow);
  ellipse(990, 229, 109, 109, grad(121, 206, '#fffed2', '#ffec98'));
  for (const [x, y, r] of [
    [160, 112, 125],
    [407, 144, 210],
    [1250, 175, 96],
    [870, 260, 150],
    [1100, 278, 188],
  ]) {
    path(
      'M' + (x - r) + ' ' + y + ' q' + r + ' -12 ' + r * 2 + ' -2 q-' + r + ' 6 -' + r * 2 + ' 2',
      '#ffdbb967',
    );
  }
  path(
    'M0 135L100 176 167 196 229 220 288 223 407 269 504 260 687 329 820 346 865 359H0Z',
    '#b46b9c',
  );
  path('M0 171L145 195 262 263 315 262 388 306 565 345 610 365H0Z', '#744e91');
  path('M0 201L92 238 168 246 231 297 327 334 353 364H0Z', '#493c76');
  path('M1440 202L1326 250 1271 314 1160 342 1130 365H1440Z', '#a76296');
  path('M1440 244L1326 313 1259 334 1224 365H1440Z', '#59417f');
  box(0, 360, 1440, 202, 0, grad(360, 173, '#9971a6', '#63509a', '#433b79'));
  for (let j = 0; j < 78; j++) {
    const y = 361 + j * 1.78,
      x = 990 + Math.sin(j * 153.3) * (33 + j);
    const len = (1 + Math.cos(j * 79)) * 59 + 14;
    box(x - len / 2, y, len, 1 + (j % 3), 1, j % 3 ? '#ffd398b0' : '#fa9e99d6');
    box((j * 301) % 1440, y, 16 + (j % 17) * 5, 1, 0, '#ffe1e23d');
  }
  path('M0 282L146 338 183 354 226 425 336 466 485 496V565H0Z', '#302957');
  for (const [x, y, s] of [
    [593, 150, 1],
    [660, 107, 0.7],
    [714, 151, 0.6],
    [546, 190, 0.6],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    path('M-24 -10 Q-3 -7 0 0 Q10 -11 24 -12 Q7 -5 0 5 Q-8 -5 -24 -10', '#43336c');
    c.restore();
  }
  box(0, 510, 1440, 300, 0, grad(510, 295, '#4a406a', '#302948', '#201d38'));
  box(0, 546, 1440, 5, 0, '#e59d87');
  box(0, 556, 1440, 2, 0, '#ecb292');
  box(0, 777, 1440, 9, 0, '#dd9589');
  // A repeatable grain on the static sky and road gives the gradients texture.
  const pixels = c.getImageData(0, 0, 1440, 810);
  let seed = 827;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = (seed / 4294967296 - 0.5) * 6;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  c.putImageData(pixels, 0, 0);
  return layer;
}
function drawCoupe() {
  const layer = canvas(740, 338),
    c = layer.getContext('2d');
  const { box, ellipse, grad, path } = art(c);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  path('M45 225L78 291 350 300 657 258 700 160 574 130 164 155Z', '#150f27');
  // Roofline and continuous rear quarter reflection.
  path(
    'M40 126L45 100 120 78Q168 11 231 7Q304 -1 425 12Q475 15 584 91L673 109Q703 119 707 151L713 216 701 235 664 241Q654 149 605 158Q564 163 557 258L463 273Q458 174 402 182Q350 183 341 278L66 277 18 241 15 160Z',
    grad(4, 259, '#ffcd75', '#ff8033', '#fe601d', '#c93522', '#90203b'),
    '#602240',
    3,
  );
  path(
    'M105 99L157 51Q187 22 221 20Q342 16 392 29L340 99Z',
    grad(22, 83, '#fab09c', '#724c79', '#2c2448'),
    '#431f3f',
    6,
  );
  path('M129 90L211 26H282L187 93Z', '#fff4cc39');
  path('M244 97L322 22 355 26 292 95Z', '#ffcfbb30');
  path('M135 99L345 92 336 108 96 108Z', '#281933');
  path(
    'M408 34L442 28Q488 39 568 92L370 100Z',
    grad(24, 76, '#ffbf94', '#875477', '#392c53'),
    '#47213c',
    6,
  );
  path('M448 28L459 98 472 96 461 33Z', '#2f233e');
  path('M479 45L523 66 546 88 502 83Z', '#ffe2b665');
  path('M377 107L577 99 680 115 411 146 359 144Z', '#ffad45');
  path('M430 141L698 120 705 140 500 169Z', '#ed5415');
  path('M478 164L567 150 535 230 472 250Z', '#f9691f');
  path('M472 229L545 211 521 249 471 259Z', '#a22c32');
  path('M459 270L549 255 556 264 451 280Z', '#ff8750');
  path('M565 111L552 148 528 222 473 237', null, '#aa3622', 2);
  path('M412 161L446 166Q468 185 471 259', null, '#ff9055', 4);
  box(469, 135, 33, 7, 3, '#752744');
  path('M531 104L549 80 573 77Q587 78 583 92L554 102Z', '#2b1f36');
  path('M547 86L555 78 576 76 581 84Z', '#ff9550');
  // Rear deck, light bar, diffuser and fictional registration.
  path('M26 120L59 97 343 97 407 119 350 164 19 157Z', grad(96, 60, '#ffab45', '#fc6527'));
  path('M15 155L348 151 346 274 56 275 17 242Z', grad(148, 128, '#fc5d25', '#d43c25', '#822239'));
  path('M25 125L387 119 368 167 20 170Z', '#371936');
  path('M28 131L372 125 359 156 28 161Z', '#a12639');
  for (let i = 0; i < 3; i++) {
    box(34 + i * 25, 136, 19, 20, 5, '#ff4257');
    box(34 + i * 25, 137, 18, 7, 3, '#ffd397');
    box(279 + i * 26, 131, 20, 20, 5, '#ff4052');
    box(279 + i * 26, 132, 19, 7, 3, '#ffd397');
  }
  path('M115 141L266 138', null, '#ff7957', 3);
  path('M34 109L385 104 395 113 23 122Z', '#411f38');
  path('M38 105L385 101', null, '#ffdc82', 4);
  box(94, 159, 192, 65, 8, '#452135');
  box(101, 165, 178, 53, 5, '#fff0bd');
  c.font = 'bold 36px monospace';
  c.fillStyle = '#24182f';
  c.textAlign = 'center';
  c.fillText('MT 042', 190, 204);
  path('M15 230L360 227 341 274 52 279 14 252Z', '#281b33');
  path('M21 228L355 225', null, '#f57842', 5);
  for (const x of [51, 278]) {
    ellipse(x + 14, 250, 25, 11, '#9b7086');
    ellipse(x + 14, 251, 21, 8, '#120e22');
  }
  for (let x = 102; x < 255; x += 23) path('M' + x + ' 244l-9 26h8l10-26Z', '#48304b');
  return layer;
}
function palm(c, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const { path } = art(c);
  path('M-13 0Q-2 -175 39 -329L46 -331Q11 -133 14 0Z', '#272042');
  c.translate(42, -328);
  for (const [angle, size] of [
    [-3.28, 0.81],
    [-2.64, 0.93],
    [-1.93, 0.71],
    [-1.12, 0.94],
    [-0.55, 0.93],
    [0.04, 0.83],
    [0.66, 0.75],
    [1.17, 0.64],
    [2.44, 0.94],
  ]) {
    c.save();
    c.rotate(angle);
    c.scale(size, size);
    path(
      'M0 0Q76 -62 163 35Q131 13 114 12L99 -1 104 10 83 5 67 -6 70 5 44 1 26 -5 32 2Z',
      '#272042',
    );
    c.restore();
  }
  c.restore();
}
export function coastScene(c, t) {
  coastSky ||= backdrop();
  coupe ||= drawCoupe();
  c.save();
  c.scale(c.canvas.width / 1440, c.canvas.height / 810);
  const { box, ellipse, path } = art(c);
  c.drawImage(coastSky, 0, 0);
  for (let i = 0; i < 6; i++) palm(c, 190 + 764 * i - t * 315, 532, i % 2 ? 0.81 : 1.23);
  for (let i = 0; i < 12; i++) box(194 * i - ((t * 543) % 194), 458, 17, 73, 2, '#211d3b');
  box(0, 455, 1440, 22, 0, '#32264e');
  box(0, 454, 1440, 4, 0, '#f39897');
  box(0, 509, 1440, 20, 0, '#231e40');
  for (let i = -1; i < 5; i++) box(i * 490 - ((t * 897) % 490), 708, 232, 13, 2, '#f5b998');
  const { x, y } = coastPose(t);
  c.translate(x, y);
  ellipse(347, 284, 345, 32, '#18162e99');
  ellipse(350, 280, 313, 20, '#181127');
  box(65, 224, 76, 78, 23, '#171427');
  c.drawImage(coupe, 0, 0);
  for (const [cx, cy, rx, ry] of [
    [405, 249, 57, 69],
    [608, 221, 46, 61],
  ]) {
    c.save();
    c.translate(cx, cy);
    c.scale(rx / 60, ry / 60);
    ellipse(-13, 0, 61, 61, '#120e22');
    ellipse(0, 0, 60, 60, '#211a30');
    ellipse(0, 0, 44, 44, '#a6828e');
    ellipse(0, 0, 39, 39, '#352d4b');
    c.rotate(13 * t);
    for (let i = 0; i < 7; i++) {
      c.rotate((2 * Math.PI) / 7);
      path('M-6 1L-10 -40H1L7 -1Z', '#e7b7a3');
    }
    ellipse(0, 0, 12, 12, '#291f38');
    ellipse(0, 0, 6, 6, '#ff8a49');
    c.restore();
  }
  c.restore();
}
