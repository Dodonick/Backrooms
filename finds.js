import { MAT } from './geometry.js?v=0.7.0';
import { frame } from './solids.js?v=0.7.0';
import { researchScene } from './researcher.js?v=0.7.0';
import { furnitureDrift } from './drift.js?v=0.7.0';

// A single authored placement per discovery. Small colliders are kept
// separate from opaque walls, so they don't close portals or hide landmarks.
const placements = [
  { id: 'desk', x: -4.68, z: 19.59, draw: desk, boxes: [[-0.54, -1.06, 0.54, 1.06, 0.42]] },
  { id: 'sign', x: 55.46, z: 35.72, draw: stop, boxes: [[-0.063, -0.41, 0.063, 0.41, 0.38]] },
  { id: 'rail', x: 2.08, z: 60.6, draw: rail, boxes: [[-0.066, -0.01, 0.066, 2.96, 0.6]] },
  {
    id: 'suit',
    x: 21.08,
    z: 35.84,
    draw: researchScene,
    boxes: [
      [-0.52, -0.72, 0.47, 0.02, 0.72],
      [-0.26, -1.34, 0.5, -0.69, 0.75],
    ],
  },
  {
    id: 'drift',
    x: -6.81,
    z: 102.32,
    draw: furnitureDrift,
    boxes: [
      [-1.42, -1.9, 1.26, 1.96, 0.8],
      [-0.81, -2.36, 0.88, -1.85, 0.65],
      [-0.65, 1.91, 1.11, 2.53, 0.61],
      [1.16, -1.14, 1.69, 1.08, 0.67],
      [3.19, -1.93, 3.83, -1.29, 0.43],
      [4.83, 1.12, 5.47, 1.76, 0.43],
    ],
  },
];

export function handset() {
  const { x, z } = placements.find((f) => f.id === 'suit');
  return { x: x - 0.675, z: z - 0.857, h: 0.065 };
}
export function discoveries() {
  return placements.flatMap(({ id, x, z, boxes }) =>
    boxes.map(([l, b, r, t, shadow]) => ({
      x0: x + l,
      x1: x + r,
      z0: z + b,
      z1: z + t,
      shadow,
      id,
    }))
  );
}
// Thin contact footprints interpolate over the same world-space carpet,
// including its grain and reflections. No extra texture or alpha pass.
function footprint(g, p, rx, rz, H) {
  const point = (j, r, gain) => {
    const a = (2 * Math.PI * j) / 12;
    return g.vertex(
      [p[0] + rx * r * Math.cos(a), 0.001, p[2] + rz * r * Math.sin(a)],
      [0, 1, 0],
      [0.777, 0.696, 0.459],
      MAT.RUG,
      gain,
      H
    );
  };
  const id = point(0, 0, 0.24);
  for (let j = 0; j < 12; j++) {
    const a = point(j, 0.33, 0.41),
      b = point(j + 1, 0.33, 0.41);
    g.index(id, a, b, id);
    g.index(a, b, point(j + 1, 1, 1), point(j, 1, 1));
  }
}
function contacts(g, item) {
  const { x, z, id } = item;
  if (id === 'desk') {
    const { at } = frame(g, [x, 0, z], -1.54);
    for (const a of [-0.85, 0.85])
      for (const b of [-0.35, 0.35]) footprint(g, at([a, 0, b]), 0.157, 0.159, 3.28);
  }
  if (id === 'drift') {
    for (const [u, v, a] of [
      [-1.61, -3.51, -0.47],
      [1.44, -5.15, 0.77],
    ]) {
      const { at } = frame(g, [x - v, 0, z + u], -Math.PI / 2 + a);
      for (const i of [-0.217, 0.217])
        for (const j of [-0.21, 0.21]) footprint(g, at([i, 0, j]), 0.112, 0.112, 3.12);
    }
    for (const [u, v] of [
      [-1.6, 0.107],
      [0.105, -0.36],
      [1.942, -0.641],
      [-0.81, -0.833],
    ])
      footprint(g, [x - v, 0, z + u], 0.584, 0.576, 3.12);
  }
  if (id === 'suit') {
    for (const [u, v] of [
      [-0.675, -0.85],
      [-0.137, -0.963],
      [0.413, -1.202],
    ])
      footprint(g, [x + u, 0, z + v], 0.158, 0.213, 3.54);
  }
  if (id === 'rail')
    for (let j = 0; j < 10; j++) footprint(g, [x, 0, z + 0.32 + 0.27 * j], 0.11, 0.107, 2.86);
  if (id === 'sign') footprint(g, [x, 0, z], 0.185, 0.18, 2.46);
}
export function drawFinds(g) {
  for (const item of placements) {
    contacts(g, item);
    const start = g.used;
    item.draw(g, item.x, item.z);
    const v = g.data;
    // Grounding on the prop itself. Vertex colours interpolate between
    // the darkened contact points and the exposed tops.
    for (let i = start; i < g.used; i += 12) {
      const h = Math.max(0, v[i + 1]);
      let ao = 1 - 0.71 * Math.exp(-h * 10.8);
      if (item.id === 'drift') {
        const d = Math.hypot((v[i] - item.x) * 0.71, (v[i + 2] - item.z) * 0.46);
        ao *= 0.52 + 0.48 * Math.min(1, d * 0.56 + h * 0.25);
      }
      if (v[i + 9] !== MAT.PAPER) v[i + 10] *= ao;
    }
  }
}

const dark = [0.12, 0.095, 0.074],
  oak = [0.466, 0.243, 0.139],
  trim = [0.291, 0.138, 0.071],
  brass = [0.76, 0.607, 0.357];
function desk(g, x, z) {
  // Part of the legs is in the room above. Keep the two cut planes
  // precisely aligned, including the brass tips on the displaced ends.
  const { box, oval, path } = frame(g, [x, 0, z], -1.54);
  box(0, 0.451, 0, 1.96, 0.064, 0.905, oak, MAT.WOOD);
  box(0, 0.4835, 0, 1.925, 0.003, 0.878, [0.617, 0.34, 0.202], MAT.WOOD);
  box(0, 0.409, 0, 1.842, 0.023, 0.829, trim, MAT.WOOD);
  box(0, 0.365, 0, 1.77, 0.096, 0.76, trim, MAT.WOOD);
  for (const u of [-0.85, 0.85])
    for (const v of [-0.35, 0.35]) {
      box(u, 0.172, v, 0.078, 0.36, 0.078, oak, MAT.WOOD);
      box(u, 0.274, v, 0.087, 0.032, 0.087, trim, MAT.WOOD);
      box(u, 3.135, v, 0.078, 0.3, 0.078, oak, MAT.WOOD, 0.67);
      box(u, 3.0, v, 0.079, 0.055, 0.079, brass, MAT.METAL, 0.77);
      box(u, 2.967, v, 0.064, 0.013, 0.064, dark);
    }
  for (const i of [-1, 0, 1]) {
    const a = i * 0.532,
      b = i === 0 ? -0.521 : -0.397;
    if (!i) {
      box(a, 0.33, b + 0.09, 0.49, 0.022, 0.18, oak, MAT.WOOD);
      box(a, 0.343, b + 0.076, 0.43, 0.005, 0.14, [0.862, 0.808, 0.65]);
      for (const s of [-1, 1]) box(s * 0.233, 0.36, b + 0.08, 0.02, 0.067, 0.153, oak, MAT.WOOD);
    }
    box(a, 0.36, b, 0.519, 0.096, 0.031, oak, MAT.WOOD);
    box(a, 0.36, b - 0.017, 0.468, 0.062, 0.007, [0.54, 0.27, 0.15], MAT.WOOD);
    oval(a, 0.36, b - 0.047, 0.023, 0.019, 0.022, brass, MAT.METAL);
  }
  box(-0.48, 0.489, 0.076, 0.422, 0.009, 0.303, [0.73, 0.616, 0.438]);
  box(-0.505, 0.495, 0.043, 0.376, 0.004, 0.279, [0.91, 0.891, 0.784]);
  for (let j = 0; j < 7; j++)
    box(-0.52, 0.498, 0.13 - j * 0.018, 0.244 - 0.038 * (j % 3), 0.001, 0.004, [0.347, 0.317, 0.248]);
  path(
    [
      [0.57, 0.48, -0.047],
      [0.57, 0.555, -0.047],
    ],
    0.05,
    [0.8, 0.753, 0.62],
    0,
    1,
    14
  );
  path(
    [
      [0.6, 0.544, -0.045],
      [0.658, 0.539, -0.045],
      [0.658, 0.51, -0.045],
      [0.607, 0.507, -0.045],
    ],
    0.008,
    [0.8, 0.753, 0.62]
  );
  path(
    [
      [0.57, 0.555, -0.047],
      [0.57, 0.556, -0.047],
    ],
    0.043,
    dark,
    0,
    0.7,
    14
  );
}
function rail(g, x, z) {
  const { path, box } = frame(g, [x, 0, z]);
  const black = [0.117, 0.12, 0.128],
    steel = [0.3, 0.278, 0.222];
  const slope = 0.578;
  // A continuous balustrade follows a staircase that has no steps.
  const height = (d) => 1.48 - Math.max(0, d - 0.41) * slope;
  for (let j = 0; j < 10; j++) {
    const d = 0.32 + 0.27 * j,
      w = j % 4 === 0 ? 0.049 : 0.025;
    const h = height(d);
    box(0, h * 0.5 - 0.026, d, w, h, w, black, MAT.METAL, 0.73);
    box(0, h - 0.097, d, w + 0.021, 0.033, w + 0.021, steel, MAT.METAL);
  }
  for (const h of [0, 0.19, 0.91])
    path(
      [
        [0, 1.48 - h, -0.015],
        [0, 1.48 - h, 0.382],
        [0, 1.47 - h, 0.432],
        [0, -0.076, 0.41 + (1.556 - h) / slope],
      ],
      h === 0 ? 0.048 : 0.019,
      h === 0 ? oak : black,
      h === 0 ? MAT.WOOD : MAT.METAL,
      0.94,
      10
    );
  path(
    [
      [0, 1.48, -0.03],
      [0, 1.48, 0.034],
    ],
    0.088,
    steel,
    MAT.METAL,
    1,
    12
  );
}
function stop(g, x, z) {
  const { box, face, path } = frame(g, [x, 0, z], 1.48);
  const red = [0.68, 0.041, 0.046],
    white = [1.06, 1.018, 0.91],
    metal = [0.367, 0.371, 0.342];
  const cy = 1.538;
  box(0, 0.778, 0, 0.061, 1.57, 0.046, metal, MAT.METAL);
  box(0, 0.595, -0.024, 0.033, 1.15, 0.003, dark, MAT.METAL);
  for (let j = 0; j < 19; j++)
    box(0, 0.125 + j * 0.054, -0.026, 0.011, 0.014, 0.002, [0.071, 0.058, 0.035]);
  path(
    [
      [0, -0.005, 0],
      [0, 0.04, 0],
    ],
    0.092,
    metal,
    MAT.METAL
  );
  box(-0.869, 0.002, -0.157, 2.26, 0.003, 0.106, [0.858, 0.814, 0.693], MAT.PAPER, 0.85);
  const oct = (i, r, z) => [
    Math.cos(((i + 0.5) * Math.PI) / 4) * r,
    cy + Math.sin(((i + 0.5) * Math.PI) / 4) * r,
    z,
  ];
  const glyphs = [
    [
      [0.86, 0.87],
      [0.72, 1],
      [0.21, 1],
      [0.06, 0.88],
      [0.06, 0.62],
      [0.21, 0.52],
      [0.72, 0.5],
      [0.9, 0.4],
      [0.9, 0.139],
      [0.72, 0],
      [0.18, 0],
      [0.018, 0.123],
    ],
    [
      [-0.04, 1],
      [1.04, 1],
    ],
    [
      [0.5, 1],
      [0.5, 0],
    ],
    [
      [0.33, 1],
      [0.14, 0.94],
      [0.04, 0.8],
      [0.04, 0.2],
      [0.14, 0.065],
      [0.33, 0],
      [0.67, 0],
      [0.86, 0.065],
      [0.96, 0.2],
      [0.96, 0.8],
      [0.86, 0.94],
      [0.67, 1],
      [0.33, 1],
    ],
    [
      [0.08, 0],
      [0.08, 1],
      [0.7, 1],
      [0.94, 0.855],
      [0.94, 0.607],
      [0.71, 0.483],
      [0.08, 0.483],
    ],
  ];
  for (const sign of [-1, 1]) {
    // The text stays in exactly the same world orientation on both
    // faces. Walking behind the sign reveals the reversed lettering.
    const n = [0, 0, sign];
    for (const [r, depth, c] of [
      [0.476, 0.026, red],
      [0.462, 0.0275, white],
      [0.434, 0.029, red],
    ]) {
      for (let j = 0; j < 8; j++) {
        const a = oct(j, r, sign * depth),
          b = oct(j + 1, r, sign * depth),
          p = [0, cy, sign * depth];
        face(p, a, b, p, c, 0, 1.22, n);
        if (r === 0.476) face(a, b, oct(j + 1, r, 0), oct(j, r, 0), metal, MAT.METAL);
      }
    }
    glyphs.forEach((shape, i) => {
      const start = [-0.318, -0.146, -0.146, 0.024, 0.195][i];
      const coords = shape.map(([u, v]) => [start + u * 0.124, cy + (v - 0.5) * 0.212, sign * 0.031]);
      for (let j = 1; j < coords.length; j++) {
        const [ax, ay, w] = coords[j - 1],
          [bx, by] = coords[j],
          len = Math.hypot(ax - bx, ay - by);
        const dx = (bx - ax) / len,
          dy = (by - ay) / len;
        const corner = (x, y, k, q) => [
          x + 0.012 * k * dx - 0.018 * q * dy,
          y + 0.012 * k * dy + 0.018 * q * dx,
          w,
        ];
        face(
          corner(ax, ay, -1, -1),
          corner(ax, ay, -1, 1),
          corner(bx, by, 1, 1),
          corner(bx, by, 1, -1),
          white,
          0,
          1.38,
          n
        );
      }
    });
    for (const k of [-1, 1])
      path(
        [
          [0, cy + 0.338 * k, sign * 0.028],
          [0, cy + 0.338 * k, sign * 0.038],
        ],
        0.014,
        metal,
        MAT.METAL
      );
  }
}
