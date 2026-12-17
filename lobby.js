import { sites, footprints, validField } from './nightshift.js?v=0.7.0';
import { evidence } from './evidence.js?v=0.7.0';
import { routes, lineGoal } from './transitions.js?v=0.7.0';
import { floating } from './drift.js?v=0.7.0';
import { crossingMesh } from './crossing.js?v=0.7.0';
import { discoveries, handset } from './finds.js?v=0.7.0';
import { wings, wingLights, elevation } from './wings.js?v=0.7.0';
import { furnishings, glazing, closedPassage } from './furnishings.js?v=0.7.0';
import { scenery } from './scenery.js?v=0.7.0';
import { LobbyRun } from './lobby-events.js?v=0.7.0';
import { observer } from './observer.js?v=0.7.0';
import { dressing } from './dressing.js?v=0.7.0';
import { randomStream } from './math.js?v=0.7.0';

// Coordinates in metres. +Z points into the long hallway. Floor rectangles
// are non-overlapping. Every opaque partition also casts shadows and collides.
export function lobby(seed = 941017) {
  const rnd = randomStream(seed);
  const walls = [],
    rooms = [],
    lights = [],
    details = [],
    fixtures = [];
  const block = (x0, z0, x1, z1) => walls.push({ x0, z0, x1, z1 });
  const column = (x, z, w = 1.2, d = w) => block(x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  const row = (x0, x1, z, w = 0.32) => block(x0, z - w / 2, x1, z + w / 2);
  const side = (x, z0, z1, w = 0.32) => block(x - w / 2, z0, x + w / 2, z1);
  const room = (x0, z0, x1, z1, h = 2.86, acoustic = 'lobby') =>
    rooms.push({ x0, z0, x1, z1, h, acoustic });
  function zone(x, z) {
    return rooms.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) ?? rooms[0];
  }
  // A deliberately open entrance, divided into unequal bays.
  room(-16.8, 0, 14.4, 21.6, 3.28);
  room(14.4, 0, 34.8, 21.6, 4.92, 'atrium');
  row(-17, 14.4, 0);
  row(14.4, 35, 0);
  side(-16.8, 0, 21.6);
  // A sealed side wing next to the repeating hall. Opening the only
  // threshold adds walkable cells, without ever removing an existing path.
  row(-17, -2.52, 21.6);
  row(-1.08, 1.2, 21.6);
  const seal = { x0: -2.52, x1: -1.08, z0: 21.44, z1: 21.76, h: 2.32 };
  room(-3.6, 21.6, 0, 31.2, 2.52, 'passage');
  room(-7.2, 31.2, 0, 40.8, 3.24, 'inverted');
  side(-3.6, 21.6, 31.36);
  side(0, 21.6, 40.8);
  row(-7.2, -3.6, 31.2);
  side(-7.2, 31.04, 40.8);
  row(-7.2, 0, 40.8);
  column(-5.4, 34.2, 1.2, 1.2);
  row(4.8, 14.4, 21.6);
  row(14.4, 16.8, 21.6);
  row(19.2, 31.2, 21.6);
  row(33.6, 35, 21.6);
  block(3, 5.4, 5.4, 8.4);
  block(-7.2, 5.4, -4.8, 6.6);
  column(-3.24, 6, 0.9);
  walls[walls.length - 1].plain = true;
  block(-4.8, 10.8, -1.2, 13.2);
  block(0, 15.6, 1.2, 18.6);
  block(7.8, 0, 8.4, 6);
  column(8.4, 9, 1.2, 2.4);
  block(5.4, 12.6, 12, 13.2);
  block(6.6, 16.2, 8.4, 19.2);
  side(14.4, 0, 6);
  side(14.4, 10.2, 16.2);
  side(14.4, 19.8, 21.6);
  // Side branches. A service recess, a bent passage, a dark bank of columns.
  side(-10.2, 0, 4.2);
  row(-16.8, -13.2, 6.6);
  block(-12.6, 9, -9.6, 13.8);
  block(-9.6, 9, -7.8, 9.6);
  block(-8.4, 12.6, -7.8, 18.6);
  row(-6, -3.6, 17.4);
  column(-13.8, 17.4, 1.8);
  // Grammar for office bays. Each socket reserves a walkable border.
  function bay(x, z, kind) {
    const sign = rnd() < 0.5 ? -1 : 1;
    if (kind === 0) column(x, z, 1.2, 1.2);
    if (kind === 1) column(x, z, 1.2, 3);
    if (kind === 2) {
      column(x, z, 3, 0.6);
      column(x + 1.2 * sign, z + 0.9, 0.6, 1.2);
    }
    if (kind === 3) column(x, z, 2.4, 2.4);
  }
  for (const z of [3.6, 9, 14.4, 19.2])
    for (const x of [18.6, 24, 29.4]) {
      if (x === 29.4 && z === 14.4) continue;
      bay(x, z, z === 19.2 ? 0 : Math.floor(rnd() * 4));
    }
  // An impossible corridor. The central 9.6 metres repeat without an
  // intersection. Its fixtures and materials have the same period.
  room(1.2, 21.6, 4.8, 55.2, 2.86, 'fold');
  side(1.2, 21.44, 55.36);
  side(4.8, 21.44, 55.36);
  for (let z = 25.2; z < 54; z += 4.8) {
    column(1.5, z, 0.6, 0.54);
    column(4.5, z, 0.6, 0.54);
  }
  // Low-density outer hall, tightly divided interior and a false exit.
  room(-12, 55.2, 18, 76.8, 2.86, 'annex');
  row(-12.2, 1.2, 55.2);
  row(4.8, 18.2, 55.2);
  side(18, 55.2, 76.8);
  block(-1.2, 59.4, 6, 60.6);
  block(4.8, 60.6, 6, 65.4);
  block(-7.2, 55.2, -6.6, 61.2);
  block(-9.6, 64.2, -5.4, 64.8);
  block(-4.2, 63, -3, 69);
  row(-10.2, -6.6, 71.4);
  block(0, 67.2, 1.2, 72.6);
  block(4.8, 69.6, 9.6, 70.8);
  for (const x of [9.6, 14.4]) for (const z of [58.8, 64.2]) bay(x, z, Math.floor(rnd() * 3));
  side(12.6, 68.4, 73.8);
  column(-3.6, 74.4, 1.2);
  // Under the observation windows: two compressed openings leading to
  // a loop. A dark service spur terminates in three blind cubicles.
  room(12, 21.6, 34.8, 28.8, 2.24, 'service');
  room(12, 28.8, 34.8, 40.8, 3.54, 'reservoir');
  side(12, 21.6, 28.8);
  side(34.8, 21.6, 28.8);
  side(12, 28.8, 40.8);
  side(34.8, 28.8, 40.8);
  row(11.84, 34.96, 40.8);
  row(12, 14.4, 28.8);
  row(16.8, 27.6, 28.8);
  row(30, 34.8, 28.8);
  row(14.4, 21.6, 25.2);
  side(21.6, 23.5, 25.2);
  row(24, 30, 25.2);
  side(30, 25.2, 26.4);
  for (const x of [23.4, 25.8, 28.2]) side(x, 21.6, 23.8);
  side(19.2, 28.8, 36);
  row(19.2, 22.8, 36);
  // Retain a wide, empty floor with just one incomplete partition.
  block(26.4, 32.4, 27, 34.8);
  side(32.4, 33.6, 40.8);
  const extra = wings({ room, block, column, side, row, rnd });

  for (const w of walls) {
    w.h = Math.max(
      ...rooms
        .filter((r) => r.x0 < w.x1 && r.x1 > w.x0 && r.z0 < w.z1 && r.z1 > w.z0)
        .map((r) => r.h)
    );
    if (!Number.isFinite(w.h)) throw Error('Partition outside of floor plan');
  }
  // Soffits seal the difference in height above passages, never at eye level.
  const beams = [
    ...extra.beams,
    [-1.8, 21.6, 1.44, 0.32, seal.h, 3.28],
    [-1.8, 31.2, 3.6, 0.32, 2.36, 3.24],
    [14.4, 8.1, 0.32, 4.2, 2.68, 4.92],
    [14.4, 18, 0.32, 3.6, 2.68, 4.92],
    [18, 21.6, 2.4, 0.32, 2.19, 4.92],
    [32.4, 21.6, 2.4, 0.32, 2.19, 4.92],
    [15.6, 28.8, 2.4, 0.32, 2.17, 3.54],
    [28.8, 28.8, 2.4, 0.32, 2.17, 3.54],
    [3, 21.6, 3.6, 0.38, 2.38, 3.28],
    [3, 55.2, 3.6, 0.38, 2.38, 2.86],
    [7.2, 12.88, 3.6, 0.54, 2.8, 3.28],
  ];
  for (let z = 25.2; z < 54; z += 4.8) beams.push([3, z, 2.4, 0.54, 2.59, 2.86]);
  // Props are mounted to a wall with a normal facing the playable area.
  const mount = (kind, x, z, nx, nz, stage, caption) => ({ kind, x, z, nx, nz, stage, caption });
  const targets = [
    mount('phone', -2.22, 10.78, 0, -1, 0, 'Den ersten Anruf annehmen'),
    mount('phone', 63.42, 7.8, -1, 0, 1, 'Zum zweiten Telefon hinter der Scheibe zurückkehren'),
    mount('phone', -76.62, 68.4, 1, 0, 2, 'Hinter dem langen Gang nach links in die Säulenhalle'),
    mount('door', 7.2, 106.62, 0, -1, 3, 'Durch die Tür unter dem grünen Licht gehen'),
    mount('exit', -2.22, 10.78, 0, -1, 4, 'Die veränderte Eingangshalle verlassen'),
  ];
  const numbers = [17, 41, 63];
  const code = numbers[Math.floor(rnd() * numbers.length)];
  const plate = {
    ...mount(
      'plate',
      45.28,
      11.4,
      -1,
      0,
      1,
      'Für den zweiten Anruf die Nummer an der Säule am Empfang lesen'
    ),
    code,
  };
  const switches = numbers.map((number, i) => ({
    ...mount(
      'switch',
      94.62,
      30 + 2.4 * i,
      -1,
      0,
      1,
      'Im zweiten Wartezimmer Leitung ' + code + ' schalten'
    ),
    code: number,
  }));
  const bell = mount('bell', 41.2, 9.8, 0, -1, -1, '');
  bell.h = 0.53;
  const notes = [
    mount(
      'note',
      49.8,
      14.98,
      0,
      -1,
      -1,
      'An der Scheibe rechts. Durch beide Wartezimmer. Erst die Leitung schalten.'
    ),
    mount(
      'note',
      -18.28,
      69.6,
      1,
      0,
      -1,
      'Auf der Galerie oben war jemand. Ich habe mich selbst erkannt.'
    ),

    mount('note', -8.8, 9.62, 0, 1, -1, 'Bei der ersten Runde war hier noch ein Fenster.'),
    mount(
      'note',
      14.58,
      12,
      1,
      0,
      -1,
      'Der Empfang liegt hinter den Säulen. Die Durchwahl steht auf einer davon.'
    ),
    mount(
      'note',
      2.4,
      59.38,
      0,
      -1,
      -1,
      'Ich bin die ganze Zeit geradeaus gelaufen. Meine Schritte kamen mir entgegen.'
    ),
    mount(
      'note',
      -6.12,
      40.63,
      0,
      -1,
      -1,
      'Die Uhr läuft richtig. Wir sitzen auf der falschen Seite.'
    ),
  ];
  // Manually placed luminaires compose the view down the main axis.
  // Every diffuser replaces one 1.20 m tile. The lattice continues
  // through doorways. Test its entire footprint, including the trim.
  const tile = (v) => (Math.floor((v + 1e-6) / 1.2) * 12 + 6) / 10;
  const occupied = (x, z) =>
    lights.some((l) => l.x === x && l.z === z) ||
    walls.some(
      (w) => w.x0 < x + 0.599 && w.x1 > x - 0.599 && w.z0 < z + 0.599 && w.z1 > z - 0.599
    ) ||
    beams.some(
      ([a, b, w, d]) => Math.abs(x - a) < w / 2 + 0.599 && Math.abs(z - b) < d / 2 + 0.599
    );
  function lamp(x, z, p = 1, axis = 0, cool = 0) {
    const site = zone(x, z);
    for (const [a, b] of [
      [tile(x), tile(z)],
      [tile(x - 0.001), tile(z - 0.001)],
      [tile(x), tile(z - 0.001)],
      [tile(x - 0.001), tile(z)],
    ]) {
      if (occupied(a, b) || zone(a, b) !== site) continue;
      lights.push({ x: a, z: b, p, axis, h: site.h, cool });
      return;
    }
  }
  for (const a of [
    [0.6, 3, 0.92],
    [-0.6, 7.8, 1.16, 1, 0.13],
    [-5.4, 9, 0.83],
    [6.6, 6, 0.86],
    [-3, 1.8, 0.56],
    [5.4, 1.8, 0.82],
    [1.8, 12.6, 0.42],
    [10.2, 10.2, 1.03, 0, 0.78],
    [12.6, 6, 0.74],
    [12, 17.4, 1.16, 1],
    [3, 18.6, 1.1, 0, 0.56],
    [-3, 15, 0.6],
    [-6, 19.8, 0.46, 1],
    [-8.4, 3, 0.65, 1],
    [-13.8, 3, 1],
    [-15, 10.2, 0.36],
    [-11.4, 16.2, 1.06],
    [-15, 19.8, 0.73],
    [-6.6, 12, 0.48],
    [16.2, 7.8, 1.08, 0, 0.95],
    [33, 13.8, 1.09, 0, 0.17],
    [32.4, 4.2, 0.5, 1],
  ])
    lamp(...a);
  for (let x = 21; x < 32; x += 5.4)
    for (let z = 1.8; z < 21; z += 4.8)
      lamp(x, z, rnd() < 0.25 ? 0 : 0.73 + rnd() * 0.59, 1, x < 27 ? 0.87 : 0.12);
  for (let z = 23.4; z < 55; z += 4.8) lamp(3, z, 0.72, 0, 0.35);
  for (const a of [
    [3, 57, 1.1],
    [-3.6, 58.2, 0.55, 1],
    [-9, 61.8, 0.92],
    [-9.6, 67.8, 0.86, 1, 1],
    [-8.4, 73.8, 0.35, 1],
    [-0.6, 64.2, 0.78],
    [3, 69, 0.45],
    [3, 75, 0.73],
    [7.8, 73.8, 0.35],
    [7.8, 63, 0.64],
    [12, 57, 0.83],
    [16.2, 61.8, 0.23],
    [12, 66.6, 0.98],
    [16.2, 72.6, 0.48],
  ])
    lamp(...a);
  for (const a of [
    [18, 23.4, 0.55, 1, 0.9],
    [13.2, 25.8, 0.23],
    [19.2, 27, 0, 1],
    [24.6, 22.8, 0],
    [27, 27, 0.56, 1, 0.85],
    [32.4, 24.6, 0.65, 0, 0.1],
    [32.4, 27, 0],
    [15.6, 31.8, 0.83, 0, 0.25],
    [15.6, 36.6, 0],
    [21, 33, 0.46, 1, 0.32],
    [28.8, 31.8, 1.3, 1, 0.72],
    [28.8, 36.6, 0.98, 1, 1],
    [24, 36.6, 0, 1],
    [33.6, 38.4, 0],
  ])
    lamp(...a);
  wingLights(lamp, rnd, extra.faultLamp);
  for (const z of [23.4, 27, 30.6]) lamp(-1.8, z, z === 27 ? 0.27 : 0, 1, 0.62);
  lamp(-1.8, 33, 0.93, 0, 0.8);
  lamp(-4.2, 37.8, 1.2, 1, 0.16);
  lamp(-6.6, 37.8, 0.29, 1, 0.14);
  for (const l of lights) {
    const room = zone(l.x, l.z).acoustic;
    // Distant pools of light, separated by two failing circuits.
    if (room === 'colonnade') {
      if (l.x < -13 && l.x > -24) l.p *= 0.38;
      if (l.x < -37 && l.x > -50 && l.z > 59) l.p *= 0.26;
      if (l.x < -28 && l.x > -34 && l.z > 61 && l.z < 72) l.p = 1.44;
    }
    if (room === 'return' && l.z > 98 && l.x < 1) l.p *= l.x <= -8 ? 1.15 : 0.46;
    if (room === 'fold' && Math.round((l.z - 23.4) / 4.8) % 2) l.p *= 0.58;
    // Distinct circuits. Keep the brightest bays adjacent to unpowered ones.
    if (room === 'lobby') {
      if (l.x > -7 && l.x < 4 && l.z < 11) {
        l.p *= 1.24;
        l.cool *= 0.35;
      } else if (l.z > 11 && l.x >= -2 && l.x < 6) l.p *= l.z < 15 ? 0 : 0.46;
      else if (l.x < -9 && l.z > 7) l.p *= 0.14;
    }
    if (room === 'reception' || (room === 'waiting' && l.x < 52.8)) {
      l.p *= 1.27;
      l.cool *= 0.24;
    }
    if (room === 'waiting' && l.x > 76 && l.z > 32) l.p *= 0.26;
    if (room === 'records' && l.x > 70 && l.x < 87 && l.z < 15) l.p *= l.z < 10 ? 0 : 0.12;
    if (room === 'annex' && l.x > 7 && l.z < 69) l.p *= 0.07;
    if (room === 'colonnade' && l.x < -37 && l.x > -50 && l.z > 59) l.p = 0;
    if (room === 'gallery') l.p *= 1.17;
    l.voice =
      { waiting: 2, records: 3, colonnade: 1, fold: 2, gallery: 3, service: 1, bypass: 2 }[room] ??
      Math.abs(Math.round(l.x + l.z * 3)) % 4;
  }
  // Secondary dressing: sockets, return grilles and a few missing ceiling tiles.
  for (const w of walls) {
    if ((w.z0 > 21 && w.z0 < 55) || (w.z0 >= 76.5 && w.x0 < -12)) continue;
    if (w.x1 - w.x0 > 2.8 && rnd() < 0.84) {
      const t = w.x0 + 0.74;
      details.push(mount('socket', t, w.z0 - 0.009, 0, -1));
      if (w.z1 < 20 || (w.z1 > 55 && w.z1 < 75))
        details.push(mount('socket', w.x1 - 0.67, w.z1 + 0.009, 0, 1));
    }
    if (w.z1 - w.z0 > 3.1) details.push(mount('socket', w.x0 - 0.009, w.z1 - 0.77, -1, 0));
  }
  for (const [x, z, type] of [
    [1.8, 5.4, 0],
    [6.6, 10.2, 1],
    [9, 16.2, 0],
    [12.6, 1.8, 0],
    [-9, 16.2, 1],
    [21, 12.6, 0],
    [27, 9, 1],
    [-4.2, 61.8, 0],
    [9, 73.8, 1],
    [24.6, 34.2, 1],
    [22.2, 34.2, 0],
    [27, 23.4, 0],
    [30.6, 36.6, 1],
  ])
    if (!occupied(tile(x), tile(z))) fixtures.push({ x: tile(x), z: tile(z), type });
  const obstacles = walls.concat(extra.furniture, discoveries(), footprints);
  const collisions = obstacles.slice();
  for (const t of targets) {
    if (t.kind === 'exit') continue;
    const r = t.kind === 'phone' ? 0.205 : 0.67;
    const d = t.kind === 'phone' ? 0.255 : 0.182;
    const x = t.x + t.nx * d * 0.5,
      z = t.z + t.nz * d * 0.5;
    const a = t.nx ? d * 0.5 : r,
      b = t.nx ? r : d * 0.5;
    collisions.push({ x0: x - a, x1: x + a, z0: z - b, z1: z + b });
  }
  function lightingState(stage) {
    const end = stage >= 4;
    const door = targets[end ? 4 : 3];
    return {
      changed: end,
      power: end ? 0.35 : 1,
      hall: [20, 27, 50, 56],
      hallDim: stage < 2 ? 0.82 : 0,
      spill: [door.x, 2.48, door.z - 0.22, end ? 1 : stage === 3 ? 0.46 : 0],
    };
  }
  const items = evidence(notes, plate.code);
  function validProgress(state) {
    return (
      state?.layout === 4 &&
      Number.isInteger(state.stage) &&
      state.stage >= 0 &&
      state.stage < targets.length &&
      Number.isInteger(state.loops) &&
      state.loops >= 0 &&
      state.loops <= 2 &&
      Array.isArray(state.notes) &&
      state.notes.length <= notes.length &&
      state.notes.every((i) => Number.isInteger(i) && notes[i]) &&
      validField(state.field, items)
    );
  }
  return {
    zone,
    beams,
    scenery,
    furnishings,
    glazing,
    elevation,
    plate,
    switches,
    obstacles,
    bell,
    gate: extra.gate,
    seal,
    closedPassage,
    faultLamp: extra.faultLamp,
    leak: [25.1, 34.8],
    receiver: handset(),
    taskLight: [-6.938, 2.01, 102.416],
    windowGuide: { x: -41, z: 51, nx: 0, nz: 0 },
    windowCenter: [24.6, 1.66],
    validProgress,
    items,
    sites,
    additions: footprints,
    exits: routes,
    objective: lineGoal,
    Session: LobbyRun,
    lightingState,
    dressing,
    observer,
    crossingMesh,
    floating,
    observerPosition: [3, 54.24],
    collisions,
    id: '0',
    name: 'The Lobby',
    seed,
    walls,
    rooms,
    lights,
    details,
    fixtures,
    targets,
    notes,
    height: 3.28,
    spawn: { x: -0.55, z: 2.5, yaw: 0.03, pitch: -0.025 },
    bounds: [-79, 0, 97, 108],
    loop: { start: 42, end: 32.4, count: 2 },
  };
}
