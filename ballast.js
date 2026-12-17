// The recording has one stable comb, with prominent peaks at 240, 599,
// 1319 and 1678 Hz. All sources share one electrical clock. Change
// the casing response, never the pitch, even when panners are reassigned.
const partials = [
  [1, 0.168],
  [2, 0.51],
  [3, 0.167],
  [4, 1],
  [5, 0.042],
  [6, 0.12],
  [7, 0.155],
  [8, 0.098],
  [10, 0.462],
  [12, 0.068],
  [14, 0.195],
  [16, 0.055],
  [18, 0.272],
  [20, 0.052],
  [22, 0.448],
  [24, 0.247],
  [26, 0.09],
  [28, 0.686],
  [30, 0.068],
  [32, 0.056],
  [34, 0.083],
  [38, 0.062],
  [42, 0.035],
  [46, 0.032],
  [50, 0.023],
];
const period = 5,
  cycles = 300,
  rate = 24000;
const tick = 2 * Math.PI;
export function ballast(ctx, index) {
  // Five seconds is exactly 300 cycles at 60 Hz. Playback is locked to
  // 899/900 below to match the reference (59.93 Hz). One mono buffer
  // per profile, including a separate, non-tonal noise floor.
  const wave = ctx.createBuffer(1, rate * period, rate);
  const out = wave.getChannelData(0);
  const n = rate / 60,
    table = new Float32Array(n);
  const treble = [1, 0.94, 1.08, 0.88][index];
  for (let i = 0; i < n; i++) {
    const t = (i * tick) / n;
    for (const [h, weight] of partials) {
      const gain = weight * (h > 8 ? treble : 1);
      table[i] += gain * Math.sin(t * h + Math.sin(h * 2.83) * 1.7 + index * h * 0.003);
    }
  }
  let seed = 8147 + 2939 * index,
    low = 0,
    low2 = 0,
    low3 = 0,
    sub = 0,
    mid = 0,
    high = 0;
  // Warm up the filters using a copy of the loop tail. Seeded white
  // noise gives the buzz its rough edge without a repeating click.
  for (let i = 0; i < out.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    out[i] = seed / 2147483648 - 1;
  }
  for (let i = -2400; i < out.length; i++) {
    const v = out[i < 0 ? i + out.length : i];
    low += 0.032 * (v - low);
    // Low, broadband electrical rumble. Three poles roll off the bed
    // above the mains region to avoid masking speech-band cues.
    low2 += 0.032 * (low - low2);
    low3 += 0.032 * (low2 - low3);
    sub += 0.012 * (low3 - sub);
    mid += 0.18 * (v - mid);
    high += 0.55 * (v - high);
    if (i < 0) continue;
    const t = table[i % n];
    out[i] =
      0.031 *
      (t + 34.7 * (low3 - sub) + 1.22 * (mid - low) + (0.47 + 0.265 * Math.abs(t)) * (high - mid));
  }
  return wave;
}

export function energize(source, now, slot = 0) {
  const pitch = 899 / 900;
  source.loop = true;
  source.playbackRate.value = pitch;
  // Whole-cycle offsets decorrelate hiss without cancelling the 240 Hz peak.
  source.start(now, (now * pitch + (slot * 47 * period) / cycles) % period);
}
