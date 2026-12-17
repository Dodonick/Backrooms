import { MAT as M } from './geometry.js?v=0.7.0';
import { frame } from './solids.js?v=0.7.0';
const dark = [0.104, 0.097, 0.081],
  steel = [0.43, 0.46, 0.424],
  ivory = [0.926, 0.886, 0.751],
  tea = [0.592, 0.382, 0.207],
  brass = [1, 0.77, 0.317],
  olive = [0.349, 0.368, 0.246],
  amber = [1, 0.434, 0.084];
const glyphs = { 0: 'abcdef', 1: 'bc', 3: 'abcdg', 7: 'abc' };
function digits(box, txt, x, y, z, u, material, color) {
  for (const [j, v] of [...txt].entries()) {
    const X = x + (j - (txt.length - 1) / 2) * u * 1.52;
    const bar = (a, b, h = false) =>
      box(
        X + a * u,
        y + b * u,
        z,
        u * (h ? 0.81 : 0.144),
        u * (h ? 0.14 : 0.88),
        0.003,
        color,
        material,
        1.22
      );
    if (v === ':') {
      for (const b of [-0.38, 0.38]) box(X, y + b * u, z, u * 0.2, u * 0.2, 0.003, color, material);
      continue;
    }
    const points = [
      [0, 1, true],
      [0.45, 0.5],
      [0.45, -0.5],
      [0, -1, true],
      [-0.45, -0.5],
      [-0.45, 0.5],
      [0, 0, true],
    ];
    for (const c of glyphs[v]) bar(...points['abcdefg'.indexOf(c)]);
  }
}
function camp(g) {
  const { box, oval, path } = frame(g, [-14.3, 0, 0.68]);
  for (const side of [-1, 1]) {
    for (const s of [-1, 1])
      path(
        [
          [side * 0.87, 0.013, s * 0.34],
          [side * 0.76, 0.286, s * 0.34],
          [side * 0.76, 0.286, -s * 0.34],
        ],
        0.019,
        steel,
        M.METAL
      );
    box(0, 0.307, 0.36 * side, 2.035, 0.051, 0.035, steel, M.METAL);
  }
  box(0, 0.327, 0, 2, 0.085, 0.718, olive, M.FABRIC);
  oval(-0.727, 0.415, -0.078, 0.238, 0.082, 0.313, ivory, M.FABRIC, 1, 16, 6);
  // Overlapping padded folds, stitched selvage and two retaining straps.
  for (let i = 0; i < 9; i++) {
    const x = -0.19 + i * 0.126;
    oval(
      x,
      0.368,
      0.008,
      0.123,
      0.082 + Math.sin(i * 1.4) * 0.009,
      0.361,
      [0.395, 0.432, 0.418],
      M.FABRIC
    );
    path(
      [
        [x - 0.036, 0.413, 0.303],
        [x, 0.418, 0.04],
        [x + 0.01, 0.398, -0.32],
      ],
      0.006,
      olive
    );
  }
  for (const x of [-0.2, 0.73]) box(x, 0.45, 0, 0.035, 0.013, 0.62, tea);
  const paper = frame(g, [-14.94, 0.497, 0.83], -0.23);
  paper.box(0, 0, 0, 0.22, 0.006, 0.294, ivory, M.PAPER, 1.35);
  for (let i = 0; i < 8; i++)
    paper.box(0.023, 0.004, -0.11 + 0.018 * i, 0.133 - (i % 3) * 0.016, 0.002, 0.003, dark);
  paper.box(0.082, 0.005, 0.107, 0.041, 0.002, 0.02, [0.53, 0.129, 0.054]);
  // Tool bag and field recorder with two thumb wheels.
  box(1.17, 0.146, 0.119, 0.351, 0.286, 0.449, tea, M.FABRIC);
  box(1.17, 0.298, 0.119, 0.371, 0.038, 0.462, olive, M.FABRIC);
  for (const x of [1.052, 1.276]) box(x, 0.17, 0.354, 0.032, 0.222, 0.025, dark);
  box(0.84, 0.507, 0.064, 0.3, 0.116, 0.23, dark, M.METAL);
  box(0.84, 0.567, 0.064, 0.246, 0.012, 0.191, steel, M.METAL);
  for (const x of [0.785, 0.895]) oval(x, 0.578, 0.038, 0.035, 0.008, 0.035, dark);
  for (let i = 0; i < 6; i++)
    box(0.74 + 0.039 * i, 0.585, 0.126, 0.03, 0.021, 0.036, i ? ivory : amber);
  box(0.949, 0.528, 0.18, 0.016, 0.018, 0.009, amber, M.IVORY);
  path(
    [
      [0.7, 0.526, 0.049],
      [0.54, 0.48, 0.12],
      [0.451, 0.449, 0.321],
      [0.414, 0.389, 0.39],
      [0.405, 0.071, 0.413],
      [0.442, 0.014, 0.451],
      [0.65, 0.014, 0.448],
      [0.8, 0.028, 0.37],
    ],
    0.007,
    dark
  );
}
function desk(g) {
  const { box, path, oval } = frame(g, [16.2, 0, 40.171]);
  // Veneer writing desk, recessed pedestal and magnetically locked drawer.
  box(0, 0.751, 0, 2.25, 0.072, 0.777, tea, M.WOOD);
  box(0, 0.714, -0.38, 2.25, 0.012, 0.029, brass, M.METAL);
  for (const x of [-1.035, 0.253, 1.036]) box(x, 0.36, 0, 0.054, 0.72, 0.675, tea, M.WOOD);
  box(0, 0.49, 0.254, 2.047, 0.424, 0.028, dark);
  box(0.643, 0.207, 0, 0.715, 0.414, 0.644, tea, M.WOOD);
  for (const y of [0.137, 0.33]) {
    box(0.643, y, -0.33, 0.689, 0.168, 0.034, tea, M.WOOD);
    box(0.643, y, -0.36, 0.175, 0.038, 0.038, steel, M.METAL);
  }
  box(0.643, 0.533, -0.336, 0.717, 0.196, 0.035, tea, M.DRAWER, 1.38);
  box(0.643, 0.515, -0.369, 0.178, 0.044, 0.036, brass, M.DRAWER, 1.73);
  box(0.643, 0.456, -0.023, 0.668, 0.021, 0.617, olive, M.DRAWER);
  for (const x of [0.315, 0.973]) box(x, 0.515, -0.02, 0.024, 0.145, 0.594, tea, M.DRAWER);
  oval(0.73, 0.484, -0.211, 0.047, 0.013, 0.047, brass, M.KEY, 2);
  box(0.63, 0.489, -0.211, 0.153, 0.016, 0.017, brass, M.KEY, 2);
  for (const x of [0.561, 0.591]) box(x, 0.486, -0.193, 0.012, 0.019, 0.042, brass, M.KEY, 2);
  box(0.824, 0.48, -0.226, 0.115, 0.013, 0.083, [0.664, 0.164, 0.042], M.KEY, 0.94);
  const X = -0.433;
  box(X, 0.839, 0.113, 0.532, 0.101, 0.406, steel, M.METAL);
  box(X, 1.163, 0.086, 0.706, 0.548, 0.563, ivory);
  box(X, 1.163, -0.198, 0.652, 0.483, 0.017, steel, M.METAL);
  box(X, 1.19, -0.21, 0.599, 0.401, 0.016, dark);
  box(X, 1.19, -0.222, 0.552, 0.351, 0.021, [0.048, 0.25, 0.143], M.CRT);
  digits(box, '03:17', X, 1.207, -0.235, 0.052, M.PHOSPHOR, [0.527, 1.16, 0.728]);
  box(X - 0.2, 1.089, -0.235, 0.046, 0.006, 0.003, [0.66, 0.979, 0.809], M.PHOSPHOR);
  for (let i = 0; i < 11; i++) box(X - 0.281 + 0.018 * i, 0.963, -0.212, 0.008, 0.032, 0.014, dark);
  for (const x of [X + 0.206, X + 0.257]) box(x, 0.959, -0.218, 0.026, 0.027, 0.028, dark);
  box(X + 0.136, 0.962, -0.216, 0.026, 0.015, 0.022, [0.12, 1, 0.52], M.PHOSPHOR);
  box(X, 0.813, -0.306, 0.642, 0.041, 0.196, ivory);
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 4; j++)
      box(
        X - 0.268 + 0.048 * i,
        0.841,
        -0.366 + j * 0.042,
        0.041,
        0.02,
        0.036,
        (i + j) % 9 ? ivory : steel
      );
  path(
    [
      [X + 0.27, 0.816, -0.321],
      [0.13, 0.808, -0.255],
      [0.241, 0.807, -0.03],
      [0.198, 0.805, 0.23],
      [-0.161, 0.817, 0.239],
    ],
    0.009,
    dark
  );
  const C = 1.81;
  box(C, 0.98, 0.061, 1.103, 1.959, 0.626, steel, M.METAL);
  box(C, 1.156, -0.27, 0.932, 0.591, 0.049, dark);
  for (const x of [C - 0.5, C + 0.5]) box(x, 1.09, -0.321, 0.05, 1.417, 0.136, steel, M.METAL);
  for (const y of [0.844, 1.48]) box(C, y, -0.331, 0.935, 0.027, 0.135, ivory, M.METAL);
  box(C, 1.113, -0.375, 0.192, 0.121, 0.032, ivory, M.TAPE, 1.65);
  box(C, 1.11, -0.393, 0.152, 0.073, 0.012, tea, M.TAPE);
  for (const x of [C - 0.042, C + 0.042]) oval(x, 1.112, -0.4, 0.016, 0.016, 0.012, dark, M.TAPE);
  box(C, 1.01, -0.365, 0.29, 0.075, 0.088, steel, M.METAL);
  for (let j = 0; j < 12; j++)
    box(C, 0.897 + j * 0.048, -0.424, 0.947, 0.045, 0.02, [0.579, 0.583, 0.491], M.SHUTTER);
  box(C, 0.968, -0.457, 0.197, 0.038, 0.067, brass, M.SHUTTER, 1.7);
  for (let j = 0; j < 6; j++) box(C, 0.35 + 0.043 * j, -0.258, 0.42, 0.015, 0.024, dark);
}
export function nightProps(g) {
  camp(g);
  desk(g);
  const { box, path } = frame(g, [0, 0, 0]);
  path(
    [
      [12.253, 1.56, 36.5],
      [12.253, 2.341, 36.5],
      [12.253, 2.44, 36.65],
      [12.253, 2.44, 40.42],
      [12.343, 2.44, 40.542],
      [15.737, 2.44, 40.542],
      [15.737, 0.69, 40.542],
    ],
    0.019,
    dark
  );
  box(12.23, 1.36, 36.5, 0.143, 0.569, 0.36, steel, M.METAL);
  box(12.306, 1.36, 36.5, 0.023, 0.274, 0.193, dark);
  box(12.339, 1.309, 36.5, 0.095, 0.113, 0.141, amber, M.RELAY, 1.54);
  box(12.315, 1.555, 36.5, 0.038, 0.032, 0.047, amber, M.IVORY);
  box(-1.8, 2.496, 21.418, 0.442, 0.184, 0.023, dark);
  digits(box, '317', -1.8, 2.496, 21.402, 0.059, M.IVORY, ivory);
  box(-3.6, 1.205, 40.584, 0.033, 0.033, 0.034, [1, 0.83, 0.353], M.TICK);
}
