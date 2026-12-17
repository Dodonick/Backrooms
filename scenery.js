import { MAT } from './geometry.js?v=0.7.0';

// Lobby-only set pieces. Every horizontal intrusion is above the player's
// head or inside the same clearance as a wall-mounted socket.
export function scenery(g, level) {
  const dark = [0.12, 0.116, 0.093],
    ivory = [0.8, 0.74, 0.58],
    steel = [0.43, 0.41, 0.35];
  // Sealed surveillance gallery above the reception entrances. The glazing,
  // tilted blinds, deep sill and mullions never extend across a passage.
  for (const z of [4.8, 10.8, 16.8]) {
    g.box(34.56, 3.54, z, 0.15, 1.43, 5.46, dark, 0.72);
    g.box(34.43, 2.81, z, 0.38, 0.087, 5.64, ivory, 0.82);
    g.box(34.43, 4.27, z, 0.38, 0.086, 5.64, steel, 0.74);
    for (let j = -2; j <= 2; j++) {
      g.box(
        34.46,
        3.54,
        z + j * 1.07,
        0.08,
        1.29,
        1.016,
        [0.67, 0.75, 0.66],
        1,
        MAT.GLASS,
        z === 10.8 && j === 1 ? 1 : z === 4.8 && j < 0 ? 0.46 : 0
      );
      g.box(34.385, 3.54, z + j * 1.07 + 0.534, 0.13, 1.4, 0.046, steel, 0.85);
    }
    for (let i = 0; i < 6; i++) g.box(34.395, 4.15 - i * 0.082, z, 0.061, 0.034, 5.3, steel, 0.74);
  }
  // Sagging lengths of insulated wire under open service tiles.
  for (const [x, z, h, drop] of [
    [6.6, 10.2, 3.28, 0.52],
    [-9, 16.2, 3.28, 0.71],
    [24.6, 34.2, 3.54, 1.34],
    [30.6, 36.6, 3.54, 0.63],
    [9, 73.8, 2.86, 0.69],
  ]) {
    if (!level.fixtures.some((f) => f.type && f.x === x && f.z === z)) continue;
    for (const k of [-1, 1]) {
      const rings = [];
      for (let j = 0; j <= 16; j++) {
        const t = j / 16;
        rings.push([
          x + k * (0.08 + 0.105 * Math.sin(Math.PI * t) + 0.042 * Math.sin(6.28 * t)),
          h - 0.023 - t * drop * (k < 0 ? 0.74 : 1),
          z + 0.104 * Math.cos(4 * t),
          0.009,
          0.009,
        ]);
      }
      g.lathe(rings, k < 0 ? steel : dark, 0.88, MAT.METAL, 0, 6);
    }
  }
  // The low return has disused pipework leading into a blank wall.
  for (const x of [31.74, 32.06]) {
    g.box(x, 2.095, 25.2, 0.087, 0.086, 7.2, steel, 0.87, MAT.METAL);
    for (const z of [22.2, 24.6, 27.15]) g.box(x, 2.13, z, 0.124, 0.206, 0.055, dark);
  }
  for (const z of [26.4, 36, 45.6]) {
    // Thin cable tray recurs at the precise interval of the fold.
    g.box(1.465, 2.43, z, 0.19, 0.068, 9.6, steel, 0.73, MAT.METAL);
    for (let i = -4; i <= 4; i += 2) g.box(1.466, 2.452, z + i, 0.221, 0.153, 0.045, dark);
  }
  // Recessed windows at the closed end of the service wing.
  for (const x of [16.2, 24.6, 30]) {
    g.box(x, 1.63, 40.575, 2.57, 1.41, 0.138, dark);
    for (const j of [-1, 0, 1])
      g.box(
        x + j * 0.815,
        1.63,
        40.495,
        0.778,
        1.263,
        0.043,
        [0.58, 0.69, 0.66],
        0.7,
        MAT.GLASS,
        x === 24.6 && j === 0 ? 0.34 : 0
      );
    g.box(x, 0.934, 40.48, 2.66, 0.08, 0.28, ivory, 0.76);
  }
}
