import { nightProps } from './station.js?v=0.7.0';
import { drawFinds } from './finds.js?v=0.7.0';
import { MAT, Mesh } from './geometry.js?v=0.7.0';
import { randomStream } from './math.js?v=0.7.0';

const dark = [0.135, 0.125, 0.089],
  porcelain = [0.964, 0.948, 0.851],
  brass = [0.66, 0.557, 0.328];
const wood = [0.5, 0.294, 0.15],
  walnut = [0.346, 0.18, 0.079],
  ash = [0.713, 0.69, 0.582];

// Three independent panes share the same frame and collision edges.
// The middle leaf disappears in the same frame the navigation opens.
export function glazing(open) {
  const mesh = new Mesh();
  for (const [a, b] of [
    [5.4, 6.6],
    [6.6, 9],
    [9, 10.2],
  ]) {
    if (open && a === 6.6) continue;
    mesh.quad(
      [52.8, 0, a],
      [52.8, 0, b],
      [52.8, 2.52, b],
      [52.8, 2.52, a],
      [-1, 0, 0],
      porcelain,
      MAT.CLEAR
    );
  }
  if (!open) {
    for (const z of [7.71, 7.89]) mesh.box(52.8, 1.16, z, 0.149, 0.477, 0.037, brass, 1, MAT.METAL);
    mesh.box(52.8, 1.26, 7.8, 0.014, 2.52, 0.022, porcelain, 0.76);
  }
  return mesh;
}
export function furnishings(g, level) {
  numberPlate(g, level.plate, false);
  for (const key of level.switches) numberPlate(g, key, true);
  drawFinds(g);
  nightProps(g);
  reception(g);
  waitingRoom(g, 43.8, false);
  waitingRoom(g, 85.8, true);
  // Same clock, same time, same three seats. Rotate the assembled furniture
  // around the centre of the back wall. Feet touch the ceiling this time.
  const invert = ([x, y, z]) => [-x, 3.24 - y, z];
  const upsideDown = {
    box: (x, y, z, ...args) => g.box(-x, 3.24 - y, z, ...args),
    quad: (a, b, c, d, [nx, ny, nz], ...args) =>
      g.quad(invert(a), invert(b), invert(c), invert(d), [-nx, -ny, nz], ...args),
  };
  waitingRoom(upsideDown, 3.6, false);
  cabinets(g);
  gallery(g);
  sideways(g);
  growth(g, 60.9, 26.816, 2.46, level.seed + 3, 1.58);
  growth(g, -59.86, 53.215, 5.64, level.seed + 9, 6.52);

  g.box(52.8, 2.79, 7.8, 0.29, 0.54, 4.8, porcelain);
  for (const z of [5.43, 6.6, 9, 10.17]) {
    g.box(52.8, 1.26, z, 0.11, 2.52, 0.066, dark, 0.88, MAT.METAL);
    g.box(52.8, 1.26, z, 0.146, 2.52, 0.033, ash, 1, MAT.METAL);
  }
  for (const y of [0.029, 2.508]) g.box(52.8, y, 7.8, 0.127, 0.057, 4.8, dark, 1, MAT.METAL);
}

// Local +u points right when reading the enamel plates from the west.
function numberPlate(g, obj, interactive) {
  const size = interactive ? 0.77 : 1;
  const box = (u, v, d, w, h, depth, color, mat = 0, l = 1) =>
    g.box(
      obj.x - d * size,
      1.52 + v * size,
      obj.z - u * size,
      depth * size,
      h * size,
      w * size,
      color,
      l,
      mat
    );
  box(0, 0, 0, 0.81, 0.58, 0.04, dark);
  box(0, 0, 0.02, 0.78, 0.55, 0.033, brass, MAT.METAL);
  box(0, 0, 0.04, 0.733, 0.5, 0.02, porcelain);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) box(0.328 * a, 0.21 * b, 0.055, 0.018, 0.018, 0.01, dark);
  const segments = [
    'abcdef',
    'bc',
    'abged',
    'abgcd',
    'fgbc',
    'afgcd',
    'afgecd',
    'abc',
    'abcdefg',
    'abcdfg',
  ];
  const rects = [
    [0, 0.166],
    [0.1, 0.084],
    [0.1, -0.084],
    [0, -0.166],
    [-0.1, -0.084],
    [-0.1, 0.084],
    [0, 0],
  ];
  [...String(obj.code)].forEach((number, i) => {
    for (const seg of segments[Number(number)]) {
      const [x, y] = rects[seg.charCodeAt(0) - 97];
      box(x + (i - 0.5) * 0.303, y, 0.053, x ? 0.041 : 0.195, x ? 0.153 : 0.034, 0.008, dark);
    }
  });
  if (interactive) {
    box(0, -0.53, 0, 0.42, 0.49, 0.092, dark);
    box(0, -0.53, 0.056, 0.39, 0.45, 0.04, ash, MAT.METAL);
    box(0, -0.56, 0.087, 0.13, 0.245, 0.04, dark);
    box(0, -0.59, 0.138, 0.07, 0.095, 0.16, porcelain);
    g.box(
      obj.x - 0.085 * size,
      1.52 - 0.383 * size,
      obj.z,
      0.037 * size,
      0.039 * size,
      0.098 * size,
      [0.99, 0.215, 0.067],
      1,
      MAT.SWITCH,
      obj.code
    );
  }
}

// The counter and its return have settled all the way to the drawer tops.
// One pulled-out drawer carries its own patch of floor instead of a bottom.
function reception(g) {
  const plank = (x, y, z, w, h, d, c, light = 1) => g.box(x, y, z, w, h, d, c, light, MAT.WOOD);
  plank(42, 0.157, 9.92, 3.54, 0.314, 0.77, walnut);
  plank(43.4, 0.15, 11.02, 0.746, 0.3, 1.54, walnut);
  plank(42, 0.341, 9.92, 3.6, 0.063, 0.84, wood);
  plank(43.4, 0.341, 11.07, 0.8, 0.063, 1.46, wood);
  g.box(42, 0.306, 9.53, 3.54, 0.022, 0.031, brass, 0.92, MAT.METAL);
  for (let i = 0; i < 5; i++) {
    const x = 40.624 + i * 0.688,
      open = i === 2;
    const z = open ? 9.205 : 9.52;
    plank(x, 0.144, z, 0.668, 0.28, 0.044, wood);
    if (open) {
      for (const a of [-1, 1]) plank(x + a * 0.313, 0.135, 9.37, 0.028, 0.25, 0.31, walnut);
      g.horizontal(
        x - 0.301,
        9.225,
        x + 0.301,
        9.55,
        0.235,
        1,
        [0.78, 0.7, 0.46],
        MAT.RUG,
        1,
        3.06
      );
    }
    g.box(x, 0.188, z - 0.032, 0.21, 0.045, 0.026, brass, 1, MAT.METAL);
    g.box(x, 0.178, z - 0.039, 0.171, 0.016, 0.018, dark);
    g.box(x, 0.086, z - 0.025, 0.137, 0.057, 0.008, brass);
    g.box(x, 0.086, z - 0.03, 0.117, 0.04, 0.006, porcelain);
  }
  for (let j = 0; j < 4; j++)
    g.box(
      41.865 + 0.012 * j,
      0.38 + j * 0.006,
      9.86,
      0.22,
      0.005,
      0.31,
      porcelain,
      0.94,
      MAT.PAPER
    );
  // Brass service bell, plunger and bakelite foot.
  const rings = (a, c, m) =>
    g.lathe(
      a.map(([y, w]) => [41.2, y, 9.8, w, w]),
      c,
      1.03,
      m,
      0,
      24
    );
  rings(
    [
      [0.373, 0.105],
      [0.389, 0.109],
      [0.404, 0.091],
      [0.406, 0],
    ],
    dark,
    MAT.METAL
  );
  rings(
    [
      [0.416, 0.09],
      [0.444, 0.089],
      [0.472, 0.075],
      [0.492, 0.05],
      [0.501, 0.013],
      [0.523, 0.012],
      [0.525, 0.027],
      [0.536, 0.027],
      [0.537, 0],
    ],
    brass,
    MAT.METAL
  );
  // Filing cabinet entering the wallpaper sideways near the east corner.
  for (let i = 0; i < 4; i++) {
    const y = 0.38 + 0.402 * i;
    g.box(50.8, y, 14.94, 0.578, 0.4, 0.374, ash, 0.84, MAT.METAL);
    g.box(50.8, y, 14.74, 0.534, 0.357, 0.031, [0.47, 0.5, 0.414], 0.94, MAT.METAL);
    g.box(50.8, y + 0.072, 14.716, 0.168, 0.069, 0.024, dark);
    g.box(50.8, y + 0.072, 14.701, 0.14, 0.052, 0.007, porcelain);
    g.box(50.8, y - 0.021, 14.677, 0.202, 0.026, 0.097, dark, 0.94, MAT.METAL);
  }
}

function waitingRoom(g, x, sunk) {
  const z = 40.63;
  // Circular enamel clock. The hands always read 03:17.
  function disk(r, depth, c) {
    const pt = (t) => [x + Math.sin(t) * r, 2.035 + Math.cos(t) * r, z - depth];
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24,
        b = a + Math.PI / 24;
      g.quad([x, 2.035, z - depth], pt(a), pt(b), [x, 2.035, z - depth], [0, 0, -1], c);
    }
  }
  function hand(a, begin, end, depth, r, c) {
    const pt = (d, w) => [
      x + Math.sin(a) * d + Math.cos(a) * w,
      2.035 + Math.cos(a) * d - Math.sin(a) * w,
      z - depth,
    ];
    g.quad(pt(begin, -r), pt(begin, r), pt(end, r), pt(end, -r), [0, 0, -1], c);
  }
  disk(0.248, 0.008, dark);
  disk(0.223, 0.011, brass);
  disk(0.212, 0.015, porcelain);
  for (let i = 0; i < 60; i++)
    hand((i * Math.PI) / 30, i % 5 ? 0.186 : 0.153, 0.2, 0.02, i % 5 ? 0.0018 : 0.006, dark);
  hand((Math.PI * (3 + 17 / 60)) / 6, -0.017, 0.122, 0.025, 0.01, dark);
  if (x === 3.6) {
    // The inverted clock is the only one whose minute hand can advance.
    const a = (17 * Math.PI) / 30;
    const pt = (d, w) => [
      x + Math.sin(a) * d + Math.cos(a) * w,
      2.035 + Math.cos(a) * d - Math.sin(a) * w,
      z - 0.027,
    ];
    g.quad(
      pt(-0.032, -0.005),
      pt(-0.032, 0.005),
      pt(0.18, 0.005),
      pt(0.18, -0.005),
      [0, 0, -1],
      dark,
      0,
      1,
      912
    );
  } else hand((17 * Math.PI) / 30, -0.032, 0.18, 0.027, 0.005, dark);
  hand(6.07, -0.04, 0.184, 0.03, 0.002, [0.64, 0.124, 0.05]);
  disk(0.013, 0.032, dark);
  g.box(x - 1.89, 0.36, z, 0.14, 0.112, 0.035, porcelain);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      g.box(x - 1.89 + 0.03 * a + 0.009 * b, 0.36, z - 0.021, 0.005, 0.025, 0.018, dark);
  const upholstery = [0.314, 0.407, 0.308];
  for (let j = -1; j < 2; j++) {
    const u = x + j * 1.12,
      odd = sunk && j === 0;
    const v = odd ? 40.83 : 40.314;
    if (!odd) {
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          g.box(u + a * 0.265, 0.226, v + b * 0.239, 0.033, 0.438, 0.037, dark, 0.93, MAT.METAL);
          g.box(u + a * 0.265, 0.018, v + b * 0.239, 0.046, 0.036, 0.049, dark);
          g.box(u + a * 0.265, 0.57, v + b * 0.19, 0.024, 0.3, 0.028, brass, 0.97, MAT.METAL);
        }
      for (const a of [-1, 1]) {
        g.box(u + a * 0.268, 0.714, v, 0.064, 0.046, 0.545, walnut, 1, MAT.WOOD);
        g.box(u + a * 0.213, 0.703, v + 0.242, 0.032, 0.59, 0.034, dark, 1, MAT.METAL);
      }
      g.box(u, 0.429, v, 0.572, 0.052, 0.524, walnut, 1, MAT.WOOD);
      g.box(u, 0.482, v, 0.49, 0.091, 0.491, upholstery);
      g.box(u, 0.512, v, 0.501, 0.013, 0.501, [0.49, 0.517, 0.396]);
    }
    // Same back cushion, now almost completely inside a solid partition.
    const back = odd ? 40.65 : v + 0.237;
    g.box(u, 0.818, back, 0.538, 0.41, 0.091, walnut, 1, MAT.WOOD);
    g.box(u, 0.831, back - 0.045, 0.492, 0.358, 0.064, upholstery);
    g.box(u, 0.997, back - 0.048, 0.498, 0.009, 0.067, [0.49, 0.53, 0.42]);
    for (const a of [-1, 1]) g.box(u + a * 0.142, 0.827, back - 0.08, 0.018, 0.018, 0.008, brass);
  }
}

// A cutaway at ceiling height. The corridor beyond the reveal is rotated
// a quarter turn about its long axis. Carpet stands vertically at the rear.
function sideways(g) {
  const x = -39;
  const panel = (y, h) => g.box(x, y, 48.43, 17.72, h, 0.32, porcelain, 0.86);
  panel(1.11, 2.22);
  panel(5.18, 0.92);
  for (const s of [-1, 1]) {
    g.box(x + s * 8.92, 2.82, 47.1, 0.16, 5.64, 3, porcelain, 0.89);
    g.box(x + s * 8.87, 3.46, 48.55, 0.184, 2.56, 0.23, dark);
  }
  g.box(x, 3.47, 45.83, 17.92, 2.68, 0.22, [0.69, 0.583, 0.346], 0.96, MAT.RUG, 3.1);
  for (const y of [2.22, 4.72]) {
    g.box(x, y, 47.12, 17.72, 0.112, 2.92, [0.92, 0.862, 0.52], 1.09, MAT.WALL);
    g.box(x, y, 48.65, 18.1, 0.12, 0.29, ash, 1, MAT.METAL);
    g.box(x, y + (y < 3 ? 0.146 : -0.146), 45.99, 17.86, 0.19, 0.076, porcelain);
  }
  for (const u of [-46.2, -42.6, -39, -35.4, -31.8]) {
    g.box(u, 3.49, 46.006, 0.723, 1.31, 0.102, ash, 0.97, MAT.METAL);
    g.box(u, 3.49, 46.07, 0.62, 1.215, 0.052, [1, 1, 0.21], 0.94, MAT.LAMP, u === -39 ? 2 : 0);
    g.box(u + 1.01, 3.47, 46.69, 0.44, 2.43, 1.534, porcelain, 0.99, MAT.WALL);
    g.box(u + 1.01, 3.47, 46.055, 0.5, 2.455, 0.168, porcelain);
  }
  // Upsideways seating, its legs resting on the vertical carpet.
  for (const u of [-43.72, -40.12, -36.52, -32.92]) {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        g.box(u + a * 0.256, 3.57 + b * 0.237, 46.19, 0.051, 0.041, 0.508, dark);
    g.box(u, 3.57, 46.472, 0.607, 0.567, 0.122, walnut, 1, MAT.WOOD);
    g.box(u, 3.57, 46.571, 0.545, 0.493, 0.104, [0.324, 0.452, 0.363]);
    g.box(u, 3.317, 46.822, 0.587, 0.081, 0.63, wood, 1, MAT.WOOD);
    g.box(u, 3.38, 46.901, 0.541, 0.07, 0.414, [0.314, 0.407, 0.308]);
  }
  for (let i = 0; i < 10; i++)
    g.box(x - 8.91 + i * 1.98, 3.47, 48.57, 0.052, 2.53, 0.125, dark, 0.91, MAT.METAL);
  for (const y of [2.33, 4.61]) g.box(x, y, 48.557, 18, 0.048, 0.12, dark, 0.96, MAT.METAL);
}

function gallery(g) {
  g.box(-44.4, 1.17, 76.8, 26.4, 2.34, 0.32, porcelain, 0.79, MAT.WALL);
  g.box(-44.4, 2.34, 76.8, 26.44, 0.076, 0.443, walnut, 1, MAT.WOOD);
  g.box(-44.4, 1.386, 76.968, 26.46, 0.132, 0.066, porcelain);
  for (let i = 0; i <= 11; i++)
    g.box(-57.6 + 2.4 * i, 3.25, 76.8, 0.079, 1.8, 0.187, ash, 1, MAT.METAL);
  const xCoords = [-67.2, -57.6, -31.2, -21.6],
    heights = [0, 1.32, 1.32, 0];
  for (let j = 0; j < 3; j++) {
    const x = xCoords[j],
      u = xCoords[j + 1],
      y = heights[j],
      v = heights[j + 1];
    for (const z of j === 1 ? [86.21] : [76.991, 86.21]) {
      const n = [0, 0, z < 80 ? 1 : -1];
      g.quad([x, y, z], [u, v, z], [u, v + 0.128, z], [x, y + 0.128, z], n, porcelain);
      if (j === 1) continue;
      const t = z + n[2] * 0.104;
      g.quad(
        [x, y + 0.897, t],
        [u, v + 0.897, t],
        [u, v + 0.953, t],
        [x, y + 0.953, t],
        n,
        walnut,
        MAT.WOOD
      );
      g.quad(
        [x, y + 0.953, t],
        [u, v + 0.953, t],
        [u, v + 0.953, z],
        [x, y + 0.953, z],
        [0, 1, 0],
        wood,
        MAT.WOOD
      );
      for (let k = 0; k <= 6; k++)
        g.box(
          x + ((u - x) * k) / 6,
          y + 0.874 + ((v - y) * k) / 6,
          (t + z) / 2,
          0.027,
          0.093,
          0.13,
          brass,
          0.94,
          MAT.METAL
        );
    }
  }
}

// Tangled growth follows a wall up, passes the corner and fans out over
// the ceiling. Tapered ribbons share a continuous centre line at the bend.
function growth(g, x, z, H, seed, size) {
  const rnd = randomStream(seed);
  const face = (a, b, d) => (b < H ? [x + a, b, z - d] : [x + a, H - d, z + H - b]);
  const ink = [0.044, 0.039, 0.028],
    brown = [0.112, 0.092, 0.057];
  function branch(a, b, angle, length, radius, order) {
    const n = Math.ceil(8 + length * 14);
    let s = angle,
      r = radius;
    const d = 0.007 + 0.012 * rnd();
    const c = rnd() > 0.25 ? ink : brown;
    let left = face(a - r * Math.cos(s), b + r * Math.sin(s), d);
    let right = face(a + r * Math.cos(s), b - r * Math.sin(s), d);
    for (let i = 1; i <= n; i++) {
      s += (rnd() - 0.5) * 0.51 + (angle - s) * 0.12;
      a += (Math.sin(s) * length) / n;
      b += (Math.cos(s) * length) / n;
      if (b < 0.03 || Math.abs(a) > 2.24) break;
      r = radius * (1 - i / n) * (0.79 + 0.51 * rnd());
      const u = face(a - r * Math.cos(s), b + r * Math.sin(s), d);
      const v = face(a + r * Math.cos(s), b - r * Math.sin(s), d);
      g.quad(left, right, v, u, b > H ? [0, -1, 0] : [0, 0, -1], c, 0, 0.91);
      if (order && i % 10 === 4)
        branch(
          a,
          b,
          s + (rnd() < 0.5 ? 1 : -1) * (0.41 + 0.76 * rnd()),
          length * (0.16 + 0.19 * rnd()),
          r * 0.56,
          order - 1
        );
      left = u;
      right = v;
    }
  }
  for (let j = 0; j < 16; j++) {
    const offset = rnd() - 0.5;
    branch(
      offset * 0.46,
      0.113 + rnd() * 0.29,
      offset * 1.2,
      size * (0.58 + rnd() * 0.92),
      0.023 + rnd() * 0.076,
      2
    );
  }
  for (let j = 0; j < 21; j++) {
    const y = 0.32 + rnd() * Math.min(size * 0.37, 1.28),
      u = x + (rnd() - 0.5) * 0.54;
    const a = 0.016 + rnd() * 0.088;
    g.lathe(
      [
        [u, y - a, z, 0, 0],
        [u, y, z, a, a * 0.61],
        [u, y + a, z, 0, 0],
      ],
      j % 3 ? brown : ink,
      0.86,
      0,
      0,
      7
    );
  }
}

// A bank of metal filing cabinets slowly sinks through the floor. All
// drawers remain inside the single collision rectangle in the records room.
function cabinets(g) {
  for (let j = 0; j < 12; j++) {
    const x = 70.308 + j * 0.609;
    const base = -0.012 - 1.446 * (j / 11) ** 1.37;
    const c = j % 3 ? [0.51, 0.55, 0.454] : [0.59, 0.6, 0.51];
    const box = (y, z, w, h, d, color, mat = 0) => {
      const lo = Math.max(0.001, base + y - h / 2),
        hi = base + y + h / 2;
      if (hi > lo) g.box(x, (hi + lo) / 2, z, w, hi - lo, d, color, 0.91, mat);
    };
    box(0.818, 14.2, 0.604, 1.635, 0.492, dark, MAT.METAL);
    box(1.634, 14.22, 0.604, 0.044, 0.535, c, MAT.METAL);
    for (let i = 0; i < 4; i++) {
      const y = 0.251 + i * 0.386;
      const z = i === 2 && j === 3 ? 14.53 : 14.448;
      box(y, z, 0.566, 0.365, 0.105, c, MAT.METAL);
      box(y + 0.076, z + 0.054, 0.218, 0.088, 0.016, dark);
      box(y + 0.076, z + 0.065, 0.198, 0.064, 0.012, porcelain);
      box(y - 0.03, z + 0.057, 0.2, 0.08, 0.019, dark);
      box(y - 0.014, z + 0.083, 0.211, 0.039, 0.032, ash, MAT.METAL);
    }
  }
}

// A small brass plate marks the split service door. Each half slides into the wall.
export function closedPassage() {
  const g = new Mesh();
  const x = -1.8;

  for (const side of [-1, 1]) {
    const begin = g.used;
    g.box(x + side * 0.36, 1.16, 21.6, 0.72, 2.32, 0.27, dark, 0.72);
    const center = x + 0.346 * side;
    g.box(center, 1.135, 21.449, 0.668, 2.25, 0.04, [0.49, 0.434, 0.31], 0.68, MAT.WOOD);
    g.box(center, 0.124, 21.419, 0.624, 0.214, 0.02, ash, 0.62, MAT.METAL);
    for (let i = 0; i < 6; i++)
      g.box(center, 1.61 + i * 0.035, 21.42, 0.375, 0.017, 0.024, dark, 0.65);
    g.box(x + 0.124 * side, 1.08, 21.411, 0.124, 0.284, 0.024, brass, 0.76, MAT.METAL);
    for (let i = begin; i < g.used; i += 12) g.data[i + 11] = side * 911;
    g.box(x + 0.705 * side, 1.157, 21.425, 0.051, 2.32, 0.077, ash, 0.82, MAT.METAL);
  }
  g.box(x, 2.31, 21.425, 1.46, 0.055, 0.084, ash, 0.82, MAT.METAL);
  return g;
}
