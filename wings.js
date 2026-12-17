// Distances in metres. Only the two gallery thresholds meet flat ground.
// Split the floor mesh at every change of gradient, including the landings.
export function elevation(x, z) {
  if (z < 76.8 || x > -12) return 0;
  return 1.32 * Math.max(0, Math.min(1, (x + 67.2) / 9.6, (-21.6 - x) / 9.6));
}

export function wings({ room, block, column, side, row, rnd }) {
  const beams = [],
    furniture = [];
  const solid = (x0, z0, x1, z1) => furniture.push({ x0, z0, x1, z1 });
  const doorX = (x, a, b, top, lintel = 2.4) => beams.push([x, (a + b) / 2, 0.32, b - a, lintel, top]);
  const doorZ = (z, a, b, top, lintel = 2.4) => beams.push([(a + b) / 2, z, b - a, 0.32, lintel, top]);

  // A line of sight to the second receiver crosses the reception glass.
  room(34.8, 0, 52.8, 21.6, 3.06, 'reception');
  room(52.8, 0, 63.6, 21.6, 3.06, 'exchange');
  room(63.6, 0, 94.8, 21.6, 3.54, 'records');
  side(34.8, 0, 6);
  side(34.8, 10.2, 16.2);
  side(34.8, 19.8, 21.6);
  doorX(34.8, 6, 10.2, 4.92, 2.7);
  doorX(34.8, 16.2, 19.8, 4.92, 2.7);
  row(34.8, 95, 0);
  side(94.8, 0, 40.8);
  side(52.8, 0, 5.4);
  side(52.8, 10.2, 21.6);
  solid(52.74, 5.4, 52.86, 6.6);
  solid(52.74, 9, 52.86, 10.2);
  const gate = { x0: 52.74, z0: 6.6, x1: 52.86, z1: 9 };
  side(63.6, 0, 14.4);
  side(63.6, 18.6, 21.6);
  doorX(63.6, 14.4, 18.6, 3.54);
  column(46.2, 11.4, 1.8);
  column(39.6, 3.6);
  block(35, 12.6, 39.6, 13.2);
  block(48.6, 15, 52.8, 16.8);
  solid(41.64, 9.16, 42.36, 9.52);
  solid(50.51, 14.62, 51.09, 15);
  solid(40.2, 9.5, 43.8, 10.34);
  solid(43, 10.34, 43.8, 11.8);
  column(58.8, 3, 1.2, 2.4);
  row(52.8, 59.4, 12.6);
  for (const x of [68.4, 75.6, 82.8, 90])
    for (const z of [4.2, 10.8, 17.4]) {
      if (x === 75.6 && z === 10.8) continue;
      column(x, z, rnd() < 0.45 ? 3.6 : 1.2, rnd() < 0.5 ? 2.4 : 1.2);
    }
  block(86.4, 9.6, 87, 18);
  row(69.6, 78, 13.8);
  solid(70, 13.96, 77.32, 14.62);
  row(34.8, 42, 21.6);
  row(46.2, 81, 21.6);
  row(85.2, 94.8, 21.6);
  doorZ(21.6, 42, 46.2, 3.06);
  doorZ(21.6, 81, 85.2, 3.54);
  room(34.8, 21.6, 52.8, 40.8, 2.94, 'waiting');
  room(52.8, 21.6, 76.8, 40.8, 2.46, 'bypass');
  room(76.8, 21.6, 94.8, 40.8, 2.94, 'waiting');
  row(34.8, 95, 40.8);
  for (const x of [52.8, 76.8]) {
    side(x, 21.6, 33);
    side(x, 36.6, 40.8);
    doorX(x, 33, 36.6, 2.94, 2.3);
  }
  for (const x of [43.8, 85.8]) {
    row(x - 9, x + 1.8, 28.8);
    side(x + 1.8, 28.8, 31.2);
    column(x - 5.4, 34.8, 1.2, 2.4);
    column(x + 5.4, 25.2);
    for (const i of [-1, 0, 1])
      if (x === 43.8 || i !== 0) solid(x + i * 1.12 - 0.299, 39.99, x + i * 1.12 + 0.299, 40.68);
  }
  side(58.8, 27, 40.8);
  row(58.8, 63.6, 27);
  side(66, 21.6, 33);
  side(72, 26.4, 37.2);
  row(69, 72, 26.4);
  column(62.4, 34.8, 1.2, 3.6);
  const faultLamp = { x: 63, z: 24.6, h: 2.46, p: 0, voice: 2 };

  // West: a broad, high space with a single stairless return above it.
  room(-76.8, 45.6, -12, 76.8, 5.64, 'colonnade');
  side(-12, 45.6, 65.4);
  side(-12, 69, 86.4);
  doorX(-12, 65.4, 69, 5.64, 2.64);
  side(-76.8, 45.6, 86.4);
  row(-76.98, -11.84, 45.6);
  side(-62.4, 53.4, 76.8);
  row(-62.4, -57.6, 53.4);
  for (const x of [-55.2, -48, -40.8, -33.6, -26.4, -19.2]) {
    for (const z of [55.2, 62.4, 69.6]) {
      if ((x === -40.8 || x === -33.6) && z === 62.4) continue;
      column(x, z, 1.8, rnd() < 0.25 ? 3.6 : 1.8);
    }
  }
  block(-23.4, 45.6, -22.8, 54);
  block(-69.6, 52.2, -69, 64.8);
  block(-69, 60, -65.4, 60.6);
  column(-69.6, 70.2, 1.8);
  // Raised viewing recess. The low section blocks walking, but not light.
  solid(-48, 45.6, -30, 48.6);
  const cuts = [-76.8, -67.2, -57.6, -31.2, -21.6, -12];
  for (let i = 1; i < cuts.length; i++) room(cuts[i - 1], 76.8, cuts[i], 86.4, 4.38, 'gallery');
  row(-76.98, -11.84, 86.4);
  row(-76.8, -74.4, 76.8);
  row(-69.6, -57.6, 76.8);
  row(-31.2, -19.2, 76.8);
  row(-14.4, -8.4, 76.8);
  doorZ(76.8, -74.4, -69.6, 5.64, 3.54);
  doorZ(76.8, -19.2, -14.4, 5.64, 3.54);
  solid(-57.6, 76.64, -31.2, 76.96);
  beams.push([-44.4, 76.8, 26.4, 0.32, 4.14, 5.64]);

  // A pair of new ways out of the annex and an almost empty last bay.
  room(-12, 76.8, 18, 106.8, 3.12, 'return');
  side(-12, 86.4, 106.8);
  side(18, 76.8, 106.8);
  row(-4.8, 12, 76.8);
  row(15.6, 18.16, 76.8);
  doorZ(76.8, -8.4, -4.8, 3.12);
  doorZ(76.8, 12, 15.6, 3.12);
  row(-12.2, 18.2, 106.8);
  row(-8.4, 15, 83.4);
  block(-2.4, 83.4, 1.2, 93);
  block(-12, 96, -8.4, 97.2);
  column(-4.8, 97.2, 1.8);
  block(6.6, 87, 7.8, 94.2);
  row(7.8, 18, 94.2);
  for (const x of [3.6, 10.8]) column(x, 100.2, 1.2, 2.4);
  return { beams, furniture, gate, faultLamp };
}

export function wingLights(lamp, rnd, fault) {
  function grid(x0, z0, x1, z1, dx, dz, cool) {
    for (let x = x0; x < x1; x += dx)
      for (let z = z0; z < z1; z += dz)
        lamp(x, z, rnd() < 0.047 ? 0 : 0.76 + rnd() * 0.28, 1, cool + rnd() * 0.16);
  }
  grid(37.8, 3, 94, 21, 4.8, 4.8, 0.14);
  grid(37.8, 24.6, 52, 40, 4.8, 4.8, 0.04);
  grid(79.8, 24.6, 94, 40, 4.8, 4.8, 0.04);
  for (const x of [55.8, 63, 68.4, 74.4])
    for (const z of [24.6, 29.4, 34.2, 39])
      lamp(x, z, x === fault.x && z === fault.z ? 0 : 0.72, 0, 0.55);
  grid(-73.8, 49.8, -12, 76, 4.8, 4.8, 0.31);
  grid(-73.8, 79.8, -12, 86, 4.8, 4.8, 0.04);
  grid(-9, 79.8, 18, 106, 4.8, 4.8, 0.09);
}
