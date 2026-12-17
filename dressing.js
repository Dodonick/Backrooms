import { MAT, Mesh } from './geometry.js?v=0.7.0';

// Furniture in a wall-local basis. X runs to the right as seen by the player.
export function dressing(level, bake, returned = false) {
  const mesh = new Mesh(true);
  const black = [0.095, 0.079, 0.062],
    brass = [0.64, 0.52, 0.31],
    enamel = [0.78, 0.74, 0.58],
    iron = [0.39, 0.395, 0.36];
  function mount(o) {
    const { x, z, nx, nz, stage, kind } = o;
    const l = Math.max(0.35, bake.probe(x + nx * 0.12, z + nz * 0.12).floor * 1.25);
    function box(u, y, v, w, h, d, c, mat = 0, strength = 1) {
      mesh.box(
        x - u * nz + v * nx,
        y,
        z + u * nx + v * nz,
        nx ? d : w,
        h,
        nx ? w : d,
        c,
        l * strength,
        mat,
        stage ?? -1
      );
    }
    if (kind === 'socket') {
      box(0, 0.35, 0.006, 0.152, 0.096, 0.018, enamel);
      for (const b of [-0.035, 0.035]) {
        box(b, 0.35, 0.017, 0.057, 0.067, 0.007, [0.56, 0.52, 0.4]);
        for (const a of [-0.01, 0.01]) box(b + a, 0.353, 0.023, 0.005, 0.015, 0.006, black);
        box(b, 0.333, 0.023, 0.005, 0.006, 0.004, black);
      }
    } else if (kind === 'phone') {
      const red = [0.72, 0.092, 0.044],
        rubber = [0.147, 0.036, 0.014];
      const profile = (rings, c, light = 1) =>
        mesh.lathe(
          rings.map(([u, y, v, w, d]) => [
            x - u * nz + v * nx,
            y,
            z + u * nx + v * nz,
            nx ? d : w,
            nx ? w : d,
          ]),
          c,
          l * light,
          MAT.METAL,
          stage,
          16
        );
      box(0.015, 1.37, 0.013, 0.419, 0.618, 0.022, black, 0, 0.7);
      box(0, 1.38, 0.078, 0.395, 0.59, 0.131, rubber);
      box(0, 1.38, 0.12, 0.376, 0.556, 0.128, red, MAT.METAL);
      box(0.058, 1.396, 0.192, 0.172, 0.252, 0.023, black);
      const digits = [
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
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 3; i++) {
          const u = 0.005 + i * 0.053,
            y = 1.48 - j * 0.056,
            digit = digits[(j * 3 + i + 1) % 10];
          box(u, y, 0.211, 0.041, 0.039, 0.023, enamel, MAT.METAL);
          if (j === 3 && i !== 1) {
            box(u, y, 0.224, 0.017, 0.003, 0.003, black);
            if (!i) box(u, y, 0.224, 0.003, 0.017, 0.003, black);
            continue;
          }
          for (const [code, a, b] of [
            ['a', 0, 1],
            ['b', 1, 0.5],
            ['c', 1, -0.5],
            ['d', 0, -1],
            ['e', -1, -0.5],
            ['f', -1, 0.5],
            ['g', 0, 0],
          ]) {
            if (digit.includes(code))
              box(
                u + a * 0.005,
                y + b * 0.009,
                0.224,
                a ? 0.002 : 0.011,
                a ? 0.009 : 0.002,
                0.002,
                black
              );
          }
        }
      box(0.058, 1.206, 0.189, 0.146, 0.039, 0.017, enamel);
      for (let b = 0; b <= stage; b++)
        box(0.058 + (b - stage / 2) * 0.024, 1.206, 0.2, 0.01, 0.024, 0.004, black);
      box(-0.126, 1.39, 0.203, 0.115, 0.44, 0.05, rubber);
      profile(
        [
          [-0.126, 1.18, 0.255, 0, 0],
          [-0.126, 1.22, 0.25, 0.058, 0.063],
          [-0.126, 1.285, 0.285, 0.044, 0.036],
          [-0.126, 1.35, 0.299, 0.037, 0.031],
          [-0.126, 1.47, 0.299, 0.037, 0.031],
          [-0.126, 1.525, 0.285, 0.046, 0.039],
          [-0.126, 1.57, 0.25, 0.059, 0.065],
          [-0.126, 1.594, 0.25, 0, 0],
        ],
        red,
        1.02
      );
      for (const y of [1.209, 1.571]) {
        box(-0.126, y, 0.223, 0.118, 0.098, 0.104, rubber);
        profile(
          [
            [-0.126, y - 0.066, 0.261, 0, 0],
            [-0.126, y - 0.057, 0.261, 0.052, 0.059],
            [-0.126, y - 0.046, 0.261, 0.066, 0.071],
            [-0.126, y + 0.046, 0.261, 0.066, 0.071],
            [-0.126, y + 0.057, 0.261, 0.052, 0.059],
            [-0.126, y + 0.066, 0.261, 0, 0],
          ],
          red,
          1.03
        );
      }
      box(0.061, 1.585, 0.19, 0.119, 0.047, 0.018, rubber);
      box(0.061, 1.585, 0.202, 0.095, 0.028, 0.012, [1, 0.44, 0.12], MAT.LED);
      // Slack handset coil and the metal conduit up to the drop ceiling.
      for (let j = 0; j < 124; j++) {
        const a = j / 123;
        box(
          -0.125 + 0.177 * a + 0.004 * Math.cos(j * 2.7),
          0.68 + 1.716 * (a - 0.53) ** 2,
          0.249 - 0.126 * a + 0.006 * Math.sin(j * 2.7),
          0.013,
          0.028,
          0.014,
          black
        );
      }
      const top = level.zone(x, z).h;
      box(0.099, (top + 1.64) / 2, 0.023, 0.024, top - 1.64, 0.029, iron, MAT.METAL);
      for (const y of [1.79, 2.58]) box(0.099, y, 0.024, 0.064, 0.026, 0.046, brass, MAT.METAL);
    } else if (kind === 'note') {
      box(0.01, 1.413, 0.004, 0.224, 0.3, 0.007, black);
      box(0, 1.424, 0.011, 0.222, 0.296, 0.009, [0.979, 0.93, 0.73], MAT.PAPER, 1.35);
      box(0, 1.571, 0.02, 0.106, 0.041, 0.006, [0.6, 0.47, 0.246]);
      for (let j = 0; j < 8; j++)
        box(-0.012, 1.506 - 0.022 * j, 0.018, 0.13 + Math.sin(j) * 0.029, 0.005, 0.004, iron);
    } else {
      const exit = kind === 'exit';
      box(0, 1.123, 0.042, 1.42, 2.246, 0.086, black);
      box(
        0,
        1.084,
        0.093,
        1.166,
        2.168,
        0.041,
        exit ? [0.21, 0.231, 0.188] : [0.4, 0.245, 0.134],
        MAT.WOOD
      );
      box(0, 2.23, 0.116, 1.39, 0.097, 0.097, iron, MAT.METAL);
      for (const s of [-1, 1]) box(s * 0.651, 1.1, 0.116, 0.099, 2.2, 0.097, iron, MAT.METAL);
      box(0, 0.154, 0.124, 1.14, 0.28, 0.022, iron, MAT.METAL);
      box(0.45, 1.06, 0.139, 0.108, 0.295, 0.042, brass, MAT.METAL);
      box(0.45, 1.085, 0.2, 0.05, 0.058, 0.103, black);
      box(0.376, 1.085, 0.26, 0.205, 0.048, 0.045, brass, MAT.METAL, 1.37);
      box(0, 2.488, 0.099, 0.654, 0.25, 0.18, black);
      box(0, 2.488, 0.194, 0.597, 0.196, 0.019, [0.14, 1, 0.617], MAT.SIGN);
      // Exit pictogram, arrow and door frame.
      for (const u of [-0.218, -0.116]) box(u, 2.478, 0.209, 0.017, 0.126, 0.012, enamel, MAT.SIGN, 2);
      box(-0.167, 2.545, 0.209, 0.116, 0.018, 0.012, enamel, MAT.SIGN, 2);
      box(0.094, 2.49, 0.208, 0.207, 0.019, 0.012, enamel, MAT.SIGN, 2);
      for (let i = 0; i < 6; i++)
        for (const s of [-1, 1])
          box(0.193 - i * 0.011, 2.49 + s * i * 0.01, 0.209, 0.018, 0.018, 0.011, enamel, MAT.SIGN, 2);
    }
  }
  for (const o of [...level.details, ...level.notes, ...level.targets]) {
    if ((returned && o.kind === 'phone') || (!returned && o.kind === 'exit')) continue;
    mount(o);
  }
  return mesh;
}
