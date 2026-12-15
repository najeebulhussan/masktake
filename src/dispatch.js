// A fictional courier dashboard. The scanner reads the rendered pixels just
// like an imported clip. No recognition results are bundled with the demo.
function dispatchScene(c, t) {
  const white = '#f5f9ff',
    mint = '#6ef4cb',
    blue = '#9b94ff';
  const phase = Math.min(2, Math.floor(t / 2));
  function box(x, y, w, h, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function text(s, x, y, size, color = white, weight = 600) {
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px Arial, sans-serif';
    c.fillText(s, x, y);
  }
  function dot(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function line(points, width, color) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  c.save();
  c.scale(c.canvas.width / 1440, c.canvas.height / 810);
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#0e1429';
  c.fillRect(0, 0, 1440, 810);
  c.save();
  c.translate(1010, 364);
  c.rotate(-0.38);
  for (let i = -13; i < 9; i++)
    for (let j = -10; j < 11; j++) {
      const x = i * 118,
        y = j * 76;
      const k = Math.abs(i * 7 + j * 11) % 9;
      box(x, y, 110, 68, 6, k === 1 ? '#174241' : k === 6 ? '#283256' : '#202b49');
      box(x + 6, y + 6, 26 + k * 4, 56, 4, '#ffffff09');
      box(x + 42 + k * 4, y + 6, 62 - k * 4, 22, 3, '#ffffff09');
      box(x + 42 + k * 4, y + 34, 62 - k * 4, 28, 3, '#ffffff09');
    }
  const river = [
    [-520, -700],
    [-325, -180],
    [-325, 210],
    [-142, 390],
    [-142, 720],
  ];
  line(river, 104, '#364d70');
  line(river, 95, '#12446b');
  line(river, 74, '#11385f');
  for (const y of [-144, 84, 160]) {
    line(
      [
        [-420, y],
        [-236, y],
      ],
      20,
      '#0e1429',
    );
    line(
      [
        [-420, y],
        [-236, y],
      ],
      10,
      '#455275',
    );
  }
  c.restore();
  const tint = c.createLinearGradient(0, 0, 950, 0);
  tint.addColorStop(0, '#0b1022');
  tint.addColorStop(0.46, '#0b1022ef');
  tint.addColorStop(1, '#0b102200');
  c.fillStyle = tint;
  c.fillRect(0, 0, 1440, 810);
  text('N O R T H   Q U A Y', 847, 172, 19, '#adb9db');
  text('E A S T   B A Y', 1166, 542, 18, '#adb9db');
  text('O L D   P O R T', 733, 693, 18, '#adb9db');
  const route = [
    [678, 558],
    [830, 497],
    [886, 636],
    [1105, 549],
    [1049, 408],
    [1214, 343],
    [1157, 202],
    [1266, 158],
  ];
  const lengths = route.slice(1).map(([x, y], i) => Math.hypot(x - route[i][0], y - route[i][1]));
  let remain = (lengths.reduce((a, b) => a + b, 0) * t) / 6;
  const path = [route[0]];
  let heading = 0;
  for (let i = 0; i < lengths.length; i++) {
    const [x, y] = route[i],
      [u, v] = route[i + 1];
    const f = Math.min(1, remain / lengths[i]);
    heading = Math.atan2(v - y, u - x);
    path.push([x + (u - x) * f, y + (v - y) * f]);
    remain -= lengths[i];
    if (remain <= 0) break;
  }
  line(route, 19, '#10172f');
  line(route, 9, blue);
  c.shadowColor = mint;
  c.shadowBlur = 18;
  line(path, 9, mint);
  c.shadowBlur = 0;
  for (const [x, y] of [route[0], route[3], route[5], route[7]]) {
    dot(x, y, 15, '#191d37');
    dot(x, y, 10, white);
    dot(x, y, 5, '#595cac');
  }
  const [px, py] = path.at(-1);
  dot(px, py, 46 + 9 * Math.sin(t * 5), '#70ffe335');
  dot(px, py, 31, mint);
  c.save();
  c.translate(px, py);
  c.rotate(heading);
  c.fillStyle = '#122a3d';
  c.beginPath();
  c.moveTo(18, 0);
  c.lineTo(-13, 14);
  c.lineTo(-7, 0);
  c.lineTo(-13, -14);
  c.fill();
  c.restore();
  box(1116, 684, 260, 70, 35, '#0a1226ed');
  dot(1153, 719, 10, mint);
  text('On the move', 1180, 729, 27);
  line(
    [
      [65, 83],
      [84, 53],
      [105, 83],
      [125, 53],
    ],
    10,
    mint,
  );
  text('Dispatch', 149, 86, 46);
  text('DELIVERY ACTIVITY', 67, 151, 19, '#b2c1da');
  const stages = ['Recipient email', 'Check-in IP address', 'Parcel number'];
  const data = ['nina@example.test', '192.0.2.44', '1234567890123'];
  for (let i = 0; i < 3; i++) {
    const y = 186 + i * 188,
      active = i === phase;
    box(64, y, 548, 166, 22, active ? white : '#202944');
    const color = active ? '#171d34' : '#afbed7';
    dot(102, y + 45, 10, active ? '#5a49e0' : i < phase ? mint : '#596681');
    text(stages[i], 128, y + 54, 27, active ? '#5347be' : color);
    if (active) text(data[i], 93, y + 123, 46, color, 400);
    else
      text(
        i < phase ? 'Confirmed' : 'Waiting for update',
        94,
        y + 119,
        33,
        i < phase ? mint : color,
        500,
      );
  }
  box(64, 762, 548, 5, 2, '#343c59');
  if (t > 0) box(64, 762, (548 * t) / 6, 5, 2, mint);
  c.restore();
}
