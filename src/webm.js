// A single-track WebM muxer for VP8 from WebCodecs. Millisecond time base.
// Blob parts keep the encoded video out of large temporary JS arrays.
function uint(n) {
  const a = [];
  do {
    a.unshift(n % 256);
    n = Math.floor(n / 256);
  } while (n > 0);
  return Uint8Array.from(a);
}
function vint(n) {
  let width = 1;
  while (n >= 2 ** (7 * width) - 1) width++;
  return uint(n + 2 ** (7 * width));
}
function elem(id, ...parts) {
  const bytes = new Blob(parts);
  return new Blob([uint(id), vint(bytes.size), bytes]);
}
export function webm(width, height, frames, duration) {
  if (!frames.length || !frames[0].key) throw new Error('No video keyframe. Try recording again.');
  const header = elem(
    0x1a45dfa3,
    elem(0x4286, uint(1)),
    elem(0x42f7, uint(1)),
    elem(0x42f2, uint(4)),
    elem(0x42f3, uint(8)),
    elem(0x4282, 'webm'),
    elem(0x4287, uint(2)),
    elem(0x4285, uint(2)),
  );
  const d = new DataView(new ArrayBuffer(8));
  d.setFloat64(0, Math.max(1, duration));
  const info = elem(
    0x1549a966,
    elem(0x2ad7b1, uint(1000000)),
    elem(0x4d80, 'Masktake'),
    elem(0x5741, 'Masktake'),
    elem(0x4489, d),
  );
  const track = elem(
    0x1654ae6b,
    elem(
      0xae,
      elem(0xd7, uint(1)),
      elem(0x73c5, uint(1)),
      elem(0x83, uint(1)),
      elem(0x86, 'V_VP8'),
      elem(0xe0, elem(0xb0, uint(width)), elem(0xba, uint(height))),
    ),
  );
  const groups = [];
  for (const f of frames) {
    if (f.key) groups.push({ time: f.time, parts: [] });
    const group = groups.at(-1),
      offset = f.time - group.time;
    if (offset < 0 || offset > 32767) throw new Error('Frame timing out of bounds');
    group.parts.push(
      elem(0xa3, new Uint8Array([129, offset >> 8, offset & 255, f.key ? 128 : 0]), f.data),
    );
  }
  const clusters = [],
    cues = [];
  let pos = info.size + track.size;
  for (const { time, parts } of groups) {
    cues.push(
      elem(0xbb, elem(0xb3, uint(time)), elem(0xb7, elem(0xf7, uint(1)), elem(0xf1, uint(pos)))),
    );
    const cluster = elem(0x1f43b675, elem(0xe7, uint(time)), ...parts);
    clusters.push(cluster);
    pos += cluster.size;
  }
  return new Blob([header, elem(0x18538067, info, track, ...clusters, elem(0x1c53bb6b, ...cues))], {
    type: 'video/webm',
  });
}
export class Movie {
  constructor(width, height, fps) {
    this.width = width;
    this.height = height;
    this.frames = [];
    this.lastKey = -Infinity;
    this.encoder = new VideoEncoder({
      error: (e) => {
        this.failure = e;
      },
      output: (chunk) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        this.frames.push({
          key: chunk.type === 'key',
          time: Math.round(chunk.timestamp / 1000),
          data,
        });
      },
    });
    this.encoder.configure({
      codec: 'vp8',
      width,
      height,
      framerate: fps,
      bitrate: Math.round(Math.min(6000000, Math.max(550000, width * height * fps * 0.24))),
      latencyMode: 'realtime',
    });
  }
  write(canvas, seconds) {
    if (this.failure) throw this.failure;
    const keyFrame = seconds - this.lastKey >= 2;
    if (keyFrame) this.lastKey = seconds;
    const frame = new VideoFrame(canvas, { timestamp: Math.round(seconds * 1e6) });
    try {
      this.encoder.encode(frame, { keyFrame });
    } finally {
      frame.close();
    }
  }
  close() {
    if (this.encoder.state !== 'closed') this.encoder.close();
  }
  async finish(seconds) {
    await this.encoder.flush();
    this.close();
    return webm(this.width, this.height, this.frames, seconds * 1000);
  }
}
