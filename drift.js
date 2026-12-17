import { frame } from './solids.js?v=0.7.0';
import { MAT, Mesh } from './geometry.js?v=0.7.0';

const dark = [0.109, 0.077, 0.055],
  chestnut = [0.377, 0.168, 0.104],
  oak = [0.516, 0.289, 0.151],
  light = [0.807, 0.608, 0.389],
  gold = [0.845, 0.692, 0.437],
  ink = [0.115, 0.121, 0.113];
const W = MAT.WOOD,
  M = MAT.METAL;

function chair(f, cover = [0.468, 0.225, 0.129], padded = false) {
  const { box, oval, path } = f;
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      const x = 0.217 * s,
        v = z * 0.21;
      box(x, 0.218, v, 0.04, 0.447, 0.041, chestnut, W);
      box(x, 0.018, v, 0.041, 0.035, 0.042, dark, M);
      box(x, 0.373, v, 0.048, 0.067, 0.048, oak, W);
      box(x, 0.329, v, 0.047, 0.012, 0.048, gold, M);
    }
    box(0.217 * s, 0.236, 0, 0.026, 0.021, 0.418, chestnut, W);
    box(0.215 * s, 0.653, 0.222, 0.037, 0.619, 0.046, chestnut, W);
    if (padded) {
      box(0.246 * s, 0.53, -0.147, 0.038, 0.236, 0.053, chestnut, W);
      box(0.246 * s, 0.652, 0.018, 0.068, 0.04, 0.48, chestnut, W);
      oval(0.246 * s, 0.673, 0.018, 0.05, 0.043, 0.249, cover, MAT.FABRIC);
    }
  }
  box(0, 0.419, 0, 0.497, 0.056, 0.486, chestnut, W);
  if (padded) {
    oval(0, 0.47, 0, 0.303, 0.098, 0.275, cover, MAT.FABRIC, 1.18, 14, 7);
    oval(0, 0.774, 0.209, 0.321, 0.343, 0.098, cover, MAT.FABRIC, 1.12, 16, 8);
    for (const side of [-1, 1]) oval(side * 0.105, 0.765, 0.118, 0.016, 0.018, 0.01, chestnut);
  } else {
    box(0, 0.459, 0.007, 0.465, 0.05, 0.447, cover, MAT.FABRIC, 1.12);
    box(0, 0.888, 0.217, 0.483, 0.11, 0.041, oak, W);
    box(0, 0.957, 0.217, 0.494, 0.036, 0.053, chestnut, W);
    box(0, 0.596, 0.219, 0.455, 0.039, 0.037, chestnut, W);
    for (let i = -2; i < 3; i++)
      path(
        [
          [i * 0.069, 0.612, 0.219],
          [i * 0.075, 0.837, 0.219],
        ],
        0.014,
        chestnut,
        W,
        0.92,
        6
      );
  }
  box(0, 0.203, 0, 0.426, 0.022, 0.021, chestnut, W);
}
function drawer({ box, path }, x, y, z, w, h, color, offset) {
  box(x, y, z - offset, w, h, 0.032, color, W);
  box(x, y, z - 0.018 - offset, w - 0.058, h - 0.051, 0.012, color, W, 1.15);
  for (const k of [-1, 1]) {
    box(x + k * 0.107, y, z - 0.043 - offset, 0.051, 0.041, 0.024, dark, M);
    if (offset > 0.04)
      box(
        x + k * (w / 2 - 0.022),
        y - 0.012,
        z - offset * 0.475,
        0.025,
        h - 0.045,
        1.05 * offset,
        light,
        W,
        0.87
      );
  }
  if (offset > 0.04) box(x, y - h * 0.45, z - offset * 0.475, w - 0.04, 0.019, 1.05 * offset, oak, W);
  path(
    [
      [x - 0.107, y, z - 0.046 - offset],
      [x - 0.102, y - 0.015, z - 0.091 - offset],
      [x + 0.102, y - 0.015, z - 0.091 - offset],
      [x + 0.107, y, z - 0.046 - offset],
    ],
    0.013,
    gold,
    M,
    1.1,
    7
  );
}
function cabinet(f, w, h, d, n, color, protruding = -1) {
  const { box } = f;
  const step = (h - 0.102) / n;
  box(0, 0, 0.015, w - 0.026, h - 0.056, d - 0.04, dark, W, 0.53);
  box(0, 0, d * 0.5, w - 0.02, h - 0.052, 0.02, color, W);
  for (const s of [-1, 1]) {
    box((s * (w - 0.036)) / 2, 0, 0, 0.035, h - 0.05, d, color, W);
    box(0, (s * (h - 0.039)) / 2, -0.01, w + 0.04, 0.04, d + 0.052, color, W);
  }
  for (let i = 0; i < n; i++)
    drawer(
      f,
      0,
      (i - (n - 1) * 0.5) * step,
      -d * 0.5,
      w - 0.092,
      step - 0.013,
      color,
      i === protruding ? 0.322 : 0.003
    );
}
function lamp({ path, face, oval }) {
  path(
    [
      [0, 0, 0, 0.17],
      [0, 0.027, 0, 0.166],
      [0, 0.051, 0, 0.088],
      [0, 0.067, 0, 0.055],
      [0, 0.572, 0, 0.019],
    ],
    0.03,
    gold,
    M,
    1.12,
    14
  );
  oval(0, 0.212, 0, 0.098, 0.158, 0.098, [0.642, 0.436, 0.222], M, 1.35);
  const p = (j, y, r) => [Math.cos((j * Math.PI) / 16) * r, y, Math.sin((j * Math.PI) / 16) * r];
  for (let j = 0; j < 32; j++) {
    face(
      p(j, 0.386, 0.283),
      p(j + 1, 0.386, 0.283),
      p(j + 1, 0.706, 0.176),
      p(j, 0.706, 0.176),
      [1, 0.76, 0.421],
      MAT.SHADE,
      j % 2 ? 1.08 : 1.24
    );
    for (const [h, r] of [
      [0.386, 0.284],
      [0.699, 0.179],
    ]) {
      face(p(j, h, r), p(j + 1, h, r), p(j + 1, h + 0.012, r), p(j, h + 0.012, r), oak, W, 1.9);
    }
  }
  oval(0, 0.732, 0, 0.029, 0.035, 0.029, gold, M);
  oval(0, 0.476, 0, 0.081, 0.11, 0.081, [1, 0.92, 0.72], MAT.SHADE, 1.8);
}

// +u runs across the heap, -v faces the last aisle. Each piece keeps
// its own local vertical. The two outliers point at the same lamp.
export function furnitureDrift(g, x, z) {
  const f = (u, y, v, a = 0, b = 0, c = 0) => frame(g, [x - v, y, z + u], -Math.PI / 2 + a, b, c);
  chair(f(-1.61, 0, -3.51, -0.47));
  chair(f(1.44, 0, -5.15, 0.77));
  cabinet(f(-1.52, 0.379, 0.107, 0.4, 0.136), 1.132, 0.835, 0.695, 3, chestnut, 2);
  cabinet(f(-1.14, 1.067, 0.432, 0.163, 0.498, -0.19), 0.766, 1.879, 0.73, 5, [0.298, 0.162, 0.116], 3);
  cabinet(f(-0.09, 0.472, 0.599, 0.031), 1.348, 0.947, 0.72, 3, chestnut);
  cabinet(f(1.513, 0.956, 0.156, -0.62, -0.646, 0.12), 0.867, 1.731, 0.73, 4, [0.472, 0.301, 0.214], 2);
  cabinet(f(0.574, 0.774, 0.837, -0.276, 0.082), 0.92, 1.514, 0.708, 3, oak);
  cabinet(f(0.105, 0.254, -0.36, 0.018, -0.033), 1.476, 0.57, 0.694, 2, oak);
  cabinet(f(0.838, 0.58, -0.369, -0.27, 0.52, -0.092), 0.61, 1.24, 0.631, 3, chestnut, 1);
  chair(f(-0.561, 0.867, 0.21, 0.36, 0.069, 0.061), [0.694, 0.355, 0.223]);
  chair(f(0.561, 1.625, 0.693, 0.695, 0.519, 1.52), [0.418, 0.199, 0.14]);
  chair(f(-0.84, 0.094, -0.929, 0.37, -0.43, -0.252), [0.76, 0.592, 0.438], true);
  chair(f(-1.84, 0.141, -0.41, 0.63, 1.28, -0.35), [0.338, 0.405, 0.311]);
  cabinet(f(1.942, 0.318, -0.641, -0.19), 0.675, 0.699, 0.626, 2, chestnut);
  drawer(f(0.31, 0.179, -1.128, 0.083, 0.153, 0.427), 0, 0, 0, 1.065, 0.219, oak, 0.294);
  drawer(f(-0.51, 0.85, -0.563, -0.319, -0.601), 0, 0, 0, 0.751, 0.223, chestnut, 0.576);
  // A forgotten CRT is bearing the weight of the lamp. The room's
  // ceiling shows up in the curved, powered-off glass.
  const crt = f(0.056, 1.228, 0.161, 0.065);
  const plastic = [0.743, 0.698, 0.57];
  crt.box(0, 0, 0, 0.59, 0.526, 0.47, plastic);
  crt.box(0, -0.249, 0, 0.493, 0.069, 0.421, dark);
  crt.box(0, 0.026, -0.234, 0.538, 0.416, 0.037, ink);
  crt.oval(0, 0.026, -0.24, 0.267, 0.203, 0.073, [0.115, 0.151, 0.139], MAT.VISOR, 0.8, 18, 10);
  crt.box(0.176, -0.218, -0.244, 0.057, 0.024, 0.021, ink);
  for (let i = 0; i < 9; i++) {
    crt.box(-0.199 + i * 0.021, -0.211, -0.239, 0.011, 0.036, 0.012, dark);
    crt.box(-0.156 + i * 0.036, 0.265, 0.11, 0.015, 0.006, 0.173, ink);
  }
  lamp(f(0.07, 1.488, 0.128, -0.08, -0.06));
  const { path } = f(0.07, 1.497, 0.128);
  path(
    [
      [0, 0, 0],
      [-0.201, -0.024, -0.15],
      [-0.27, -0.23, -0.279],
      [-0.301, -0.437, -0.29],
      [-0.3, -0.48, -0.41],
    ],
    0.009,
    ink
  );
}

// Ceiling only. This piece never changes the navigation or collision map.
export function floating() {
  const g = new Mesh();
  chair(frame(g, [0, 0, 0], 0, Math.PI), [0.14, 0.255, 0.18], false);
  const rest = g.data.slice(0, g.used),
    bounds = g.groups.get(0);
  g.pose = ({ x, y, z, yaw }) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (let i = 0; i < g.used; i += 12) {
      g.data[i] = x + c * rest[i] + s * rest[i + 2];
      g.data[i + 1] = y + rest[i + 1];
      g.data[i + 10] = rest[i + 10] * 0.68;
      g.data[i + 2] = z + c * rest[i + 2] - s * rest[i];
      g.data[i + 3] = c * rest[i + 3] + s * rest[i + 5];
      g.data[i + 5] = c * rest[i + 5] - s * rest[i + 3];
    }
    bounds.lo.splice(0, 3, x - 0.6, y - 1.2, z - 0.6);
    bounds.hi.splice(0, 3, x + 0.6, y + 0.1, z + 0.6);
  };
  return g;
}
