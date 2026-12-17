import { MAT } from './geometry.js?v=0.7.0';

// The smile hugs the head ellipsoid and shares its bone, including the
// independent head turn. Broken slivers leave a narrow seam between teeth.
export function expression({ oval, path }, x, y, z, rx, ry, rz) {
  const pearl = [1.08, 1.05, 0.904],
    chalk = [0.91, 0.854, 0.755],
    ink = [0.008, 0.006, 0.003];
  const front = (u, v) => z - rz * Math.sqrt(Math.max(0.02, 1 - u * u - v * v));
  for (const s of [-1, 1]) {
    const u = 0.402 * s,
      v = 0.192 + 0.065 * s;
    const px = x + rx * u,
      py = y + ry * v,
      pz = front(u, v);
    oval(px, py, pz, rx * 0.236, ry * 0.215, 0.017, ink, 0, 0.4, 8, 4);
    oval(
      px,
      py,
      pz - 0.015,
      rx * 0.138,
      ry * (s > 0 ? 0.116 : 0.14),
      0.012,
      pearl,
      MAT.IVORY,
      1,
      8,
      5
    );
    oval(px - 0.002, py, pz - 0.026, rx * 0.032, ry * 0.085, 0.003, ink, 0, 0.32, 6, 3);
  }
  const arc = (t, gap = 0) => {
    const u = 0.775 * t,
      v = -0.43 + 0.388 * t * t - 0.046 * t + gap;
    return [x + rx * u, y + ry * v, front(u, v) - 0.009];
  };
  path(
    Array.from({ length: 15 }, (_, j) => {
      const t = j / 7 - 1;
      return [...arc(t), 0.004 + 0.016 * (1 - t * t)];
    }),
    0.01,
    ink,
    0,
    0.38,
    6
  );
  for (let i = 0; i < 13; i++) {
    const t = (i - 6) / 6,
      half = 0.008 * (1 - t * t) + 0.002;
    const up = arc(t, 0.012 + half / ry),
      down = arc(t, -half / ry);
    up[2] -= 0.016;
    down[2] -= 0.016;
    path([up, down], rx * (0.059 - 0.022 * t * t), i % 4 ? pearl : chalk, MAT.IVORY, 1, 5);
  }
}
