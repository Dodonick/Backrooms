export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// A closed segment against an expanded axis-aligned footprint.
export function crosses(x, z, u, v, w, pad = 0) {
  let a = 0,
    b = 1;
  const dx = u - x,
    dz = v - z;
  if (Math.abs(dx) < 1e-8) {
    if (x < w.x0 - pad || x > w.x1 + pad) return false;
  } else {
    const t = (w.x0 - pad - x) / dx,
      s = (w.x1 + pad - x) / dx;
    a = Math.max(a, Math.min(t, s));
    b = Math.min(b, Math.max(t, s));
    if (a > b) return false;
  }
  if (Math.abs(dz) < 1e-8) return z >= w.z0 - pad && z <= w.z1 + pad;
  const t = (w.z0 - pad - z) / dz,
    s = (w.z1 + pad - z) / dz;
  return Math.max(a, Math.min(t, s)) <= Math.min(b, Math.max(t, s));
}
export function clear(walls, a, b, pad = 0) {
  return !walls.some((w) => crosses(a.x, a.z, b.x, b.z, w, pad));
}
export function rectDistanceSq(x, z, w) {
  const dx = Math.max(w.x0 - x, 0, x - w.x1);
  const dz = Math.max(w.z0 - z, 0, z - w.z1);
  return dx * dx + dz * dz;
}
