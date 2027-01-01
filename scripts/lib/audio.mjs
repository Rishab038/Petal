// Audio helpers in plain JavaScript: read, trim, measure and write sound,
// so nobody has to install ffmpeg for an ordinary .mp3.
import { spawnSync } from 'node:child_process';
import { Mp3Encoder } from '@breezystack/lamejs';
import { MPEGDecoder } from 'mpg123-decoder';

/** Decode a sound file to { rate, channels: [Float32Array, ...] }. */
export async function decode(buffer, name) {
  if (/\.mp3$/i.test(name)) {
    const d = new MPEGDecoder(); await d.ready;
    const { channelData, samplesDecoded, sampleRate } = d.decode(new Uint8Array(buffer)); d.free();
    if (!samplesDecoded) throw new Error(`${name} doesn’t look like a working .mp3 file.`);
    return { rate: sampleRate, channels: channelData.slice(0, 2).map((c) => Float32Array.from(c)) };
  }
  const run = spawnSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', '2', '-ar', '44100', 'pipe:1'], { input: buffer, maxBuffer: 1 << 30 });
  if (run.error) throw new Error(`${name} isn’t an .mp3. Save it as .mp3, or install ffmpeg so it can be converted for you.`);
  if (run.status) throw new Error(`${name} couldn’t be read: ${String(run.stderr).trim().split('\n')[0]}`);
  const all = new Float32Array(run.stdout.buffer.slice(run.stdout.byteOffset, run.stdout.byteOffset + (run.stdout.length & ~7))), n = all.length / 2, a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { a[i] = all[i * 2]; b[i] = all[i * 2 + 1]; }
  return { rate: 44100, channels: [a, b] };
}

export function trim({ rate, channels }, from, seconds, fade = 0.25) {
  const a = Math.max(0, Math.floor(from * rate)), b = Math.min(channels[0].length, a + Math.floor(seconds * rate)), f = Math.floor(fade * rate);
  return { rate, channels: channels.map((c) => { const o = c.slice(a, b), n = o.length; for (let i = 0; i < Math.min(f, n >> 1); i++) { const g = Math.sin(i / f * Math.PI / 2); o[i] *= g; o[n - 1 - i] *= g; } return o; }) };
}

export function encode({ rate, channels }, kbps = 96) {
  const stereo = channels.length > 1, enc = new Mp3Encoder(stereo ? 2 : 1, rate, kbps), out = [], toInt = (f, i, n) => { const o = new Int16Array(n); for (let k = 0; k < n; k++) o[k] = Math.max(-32768, Math.min(32767, Math.round(f[i + k] * 32767))); return o; };
  for (let i = 0; i < channels[0].length; i += 1152) { const n = Math.min(1152, channels[0].length - i), part = stereo ? enc.encodeBuffer(toInt(channels[0], i, n), toInt(channels[1], i, n)) : enc.encodeBuffer(toInt(channels[0], i, n)); if (part.length) out.push(Buffer.from(part)); }
  out.push(Buffer.from(enc.flush()));
  return Buffer.concat(out);
}

/** A few bars, 0..1, for the little waveform on the clip button. */
export function bars({ channels }, count = 26) {
  const c = channels[0], step = Math.floor(c.length / count), v = Array.from({ length: count }, (_, i) => { let s = 0; for (let k = i * step; k < (i + 1) * step; k++) s += c[k] * c[k]; return Math.sqrt(s / step); }), top = Math.max(...v) || 1;
  return v.map((x) => +(0.16 + 0.84 * Math.pow(x / top, 0.8)).toFixed(2));
}

/** Integrated loudness in LUFS (ITU-R BS.1770, gated). */
export function loudness({ rate, channels }) {
  const biquad = (x, b0, b1, b2, a1, a2) => { const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const weigh = (x) => {
    let f = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196, K = Math.tan(Math.PI * f / rate), Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K;
    const s = biquad(x, (Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
    f = 38.13547087602444; Q = 0.5003270373238773; K = Math.tan(Math.PI * f / rate); a0 = 1 + K / Q + K * K;
    return biquad(s, 1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
  };
  const w = channels.map(weigh), block = Math.floor(rate * 0.4), hop = Math.floor(rate * 0.1), power = [];
  for (let i = 0; i + block <= w[0].length; i += hop) { let p = 0; for (const c of w) { let s = 0; for (let k = i; k < i + block; k++) s += c[k] * c[k]; p += s / block; } power.push(p); }
  const lufs = (p) => -0.691 + 10 * Math.log10(p), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const loud = power.filter((p) => lufs(p) > -70), gate = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((p) => lufs(p) > gate)));
}

/** Drop ID3 tags (title, artist, cover picture) from an .mp3. */
export function stripTags(buf) {
  let a = 0, b = buf.length;
  while (buf.length > a + 10 && buf.toString('latin1', a, a + 3) === 'ID3') a += 10 + ((buf[a + 6] & 127) << 21 | (buf[a + 7] & 127) << 14 | (buf[a + 8] & 127) << 7 | buf[a + 9] & 127) + (buf[a + 5] & 16 ? 10 : 0);
  if (b - a > 128 && buf.toString('latin1', b - 128, b - 125) === 'TAG') b -= 128;
  return buf.subarray(a, b);
}
