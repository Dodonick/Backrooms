import { mix } from './math.js?v=0.7.0';

// World-space position, surface normal, albedo, material, baked irradiance,
// object index. Shared stream for both static and reconfigurable geometry.
export const MAT = {
  PAINT: 0,
  WALL: 1,
  RUG: 2,
  TILE: 3,
  LAMP: 4,
  METAL: 5,
  LED: 6,
  SIGN: 7,
  WOOD: 8,
  PAPER: 9,
  VENT: 10,
  GLASS: 11,
  CLEAR: 12,
  PLASTER: 13,
  SWITCH: 14,
  FABRIC: 15,
  SUIT: 16,
  VISOR: 17,
  STAIN: 18,
  SHADE: 19,
  IVORY: 20,
  CRT: 21,
  DRAWER: 22,
  SHUTTER: 23,
  KEY: 24,
  TAPE: 25,
  RELAY: 26,
  PHOSPHOR: 27,
  TICK: 28,
};
export class Mesh {
  data = new Float32Array(12288);
  used = 0;
  groups = new Map();
  constructor(chunked = false) {
    this.chunked = chunked;
  }
  vertex(p, n, c, m, l, k) {
    const i = this.used;
    if (i === this.data.length) {
      const large = new Float32Array(i * 2);
      large.set(this.data);
      this.data = large;
    }
    const a = this.data;
    a.set(p, i);
    a.set(n, i + 3);
    a.set(c, i + 6);
    a[i + 9] = m;
    a[i + 10] = l;
    a[i + 11] = k;
    this.used += 12;
    return i / 12;
  }
  // Opposite corners bound each tessellated wall strip. Include all
  // four points for irregular props, so a cluster never pops into view.
  index(a, b, c, d) {
    const v = this.data;
    const big = Math.abs(v[a * 12] - v[c * 12]) > 8 || Math.abs(v[a * 12 + 2] - v[c * 12 + 2]) > 8;
    const key = !this.chunked
      ? 0
      : big
        ? -999
        : Math.floor((v[a * 12] + v[c * 12]) / 16) +
          100 * Math.floor((v[a * 12 + 2] + v[c * 12 + 2]) / 16);
    let group = this.groups.get(key);
    if (!group) {
      group = {
        indices: [],
        lo: [Infinity, Infinity, Infinity],
        hi: [-Infinity, -Infinity, -Infinity],
      };
      this.groups.set(key, group);
    }
    group.indices.push(a, b, c, c, d, a);
    for (let i = 0; i < 3; i++) {
      group.lo[i] = Math.min(
        group.lo[i],
        v[a * 12 + i],
        v[b * 12 + i],
        v[c * 12 + i],
        v[d * 12 + i]
      );
      group.hi[i] = Math.max(
        group.hi[i],
        v[a * 12 + i],
        v[b * 12 + i],
        v[c * 12 + i],
        v[d * 12 + i]
      );
    }
  }
  quad(a, b, c, d, n, t, m = 0, l = 1, k = 0) {
    const emit = (p) => this.vertex(p, n, t, m, l, k);
    this.index(emit(a), emit(b), emit(c), emit(d));
  }
  box(x, y, z, w, h, d, c, l = 1, m = 0, k = 0) {
    const a = x - w / 2,
      b = x + w / 2,
      i = y - h / 2,
      j = y + h / 2,
      u = z - d / 2,
      v = z + d / 2;
    for (const p of [u, v])
      this.quad([a, i, p], [b, i, p], [b, j, p], [a, j, p], [0, 0, p === u ? -1 : 1], c, m, l, k);
    for (const p of [a, b])
      this.quad(
        [p, i, u],
        [p, i, v],
        [p, j, v],
        [p, j, u],
        [p === a ? -1 : 1, 0, 0],
        c,
        m,
        l * 0.92,
        k
      );
    for (const p of [i, j])
      this.quad(
        [a, p, u],
        [b, p, u],
        [b, p, v],
        [a, p, v],
        [0, p === i ? -1 : 1, 0],
        c,
        m,
        l * (p === i ? 0.52 : 1.04),
        k
      );
  }
  // Rings of [x,y,z,halfWidth,halfDepth] describe the profile of a solid.
  lathe(rings, c, l, m = 0, k = 0, segments = 12) {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2,
        b = ((i + 1) / segments) * Math.PI * 2;
      const corner = ([x, y, z, w, d], u) => [x + w * Math.cos(u), y, z + d * Math.sin(u)];
      for (let j = 1; j < rings.length; j++) {
        const s = rings[j - 1],
          t = rings[j];
        const dy = t[1] - s[1],
          dr = (s[3] - t[3] + s[4] - t[4]) * 0.5;
        const ny = dr / Math.max(0.0001, Math.hypot(dy, dr)),
          h = Math.sqrt(1 - ny * ny);
        const n = [h * Math.cos((a + b) * 0.5), ny, h * Math.sin((a + b) * 0.5)];
        this.quad(
          corner(s, a),
          corner(s, b),
          corner(t, b),
          corner(t, a),
          n,
          c,
          m,
          l * (0.76 + 0.18 * n[1] + 0.13 * n[0] - 0.09 * n[2]),
          k
        );
      }
    }
  }
  horizontal(x0, z0, x1, z1, y, up, c, m, l = 1, k = 0) {
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, up, 0], c, m, l, k);
  }
}
export function architecture(level, bake) {
  const g = new Mesh(true);
  const wall = [0.94, 0.823, 0.478],
    trim = [0.926, 0.889, 0.76];
  for (const r of level.rooms) {
    const { x0, z0, x1, z1 } = r;
    const a = r.acoustic === 'gallery' ? level.elevation(x0, z0) : 0;
    const b = r.acoustic === 'gallery' ? level.elevation(x1, z0) : 0;
    const slope = (a - b) / (x1 - x0),
      len = Math.hypot(slope, 1);
    g.quad(
      [x0, a, z0],
      [x1, b, z0],
      [x1, b, z1],
      [x0, a, z1],
      [slope / len, 1 / len, 0],
      [0.777, 0.696, 0.459],
      MAT.RUG,
      1,
      r.h
    );
    g.horizontal(x0, z0, x1, z1, r.h, -1, [0.89, 0.862, 0.763], MAT.TILE);
  }
  for (const w of level.walls) {
    const { x0, z0, x1, z1, h: H } = w;
    const plain =
      w.plain ||
      (((z0 > 45 && z1 < 76) || x0 > 63) &&
        x1 - x0 <= 1.81 &&
        z1 - z0 <= 3.61 &&
        Math.sin(x0 * 12.7 + z0) > 0.21);
    function face(x, z, u, v, nx, nz) {
      const count = Math.ceil(Math.hypot(u - x, v - z) * 3);
      const ys = [0, 0.12, 0.32];
      for (let y = 0.74; y < H - 0.32; y += 0.6) ys.push(y);
      ys.push(H - 0.16, H - 0.045, H);
      const n = [nx, 0, nz];
      const cast = level.targets.find(
        (o) =>
          o.kind === 'phone' &&
          o.nx === nx &&
          o.nz === nz &&
          Math.abs((o.x - x) * nx + (o.z - z) * nz) < 0.06 &&
          o.x >= x - 0.04 &&
          o.x <= u + 0.04 &&
          o.z >= z - 0.04 &&
          o.z <= v + 0.04
      );
      // The dense patch around a wall phone captures a small, soft
      // contact shadow. No per-fragment distance checks on other walls.
      if (cast) {
        ys.push(0.86, 0.95, 1.04, 1.27, 1.51, 1.68, 1.79);
        ys.sort((a, b) => a - b);
      }
      let prev;
      for (let i = 0; i <= count; i++) {
        const a = mix(x, u, i / count),
          b = mix(z, v, i / count);
        const light = bake.probe(a + 0.016 * nx, b + 0.016 * nz, nx, nz, w);
        const lateral = cast ? Math.abs((cast.x - a) * nz + (cast.z - b) * nx + 0.046) : Infinity;
        const cur = ys.map((y) => {
          let value = light.wall(y);
          if (cast) {
            const edge = Math.max(0, lateral - 0.16, Math.abs(y - 1.304) - 0.256);
            value *= 1 - 0.65 * Math.exp(-edge * 11);
          }
          return g.vertex([a, y, b], n, wall, plain ? MAT.PLASTER : MAT.WALL, value, light.cool);
        });
        if (i > 0)
          for (let j = 1; j < ys.length; j++) g.index(prev[j - 1], prev[j], cur[j], cur[j - 1]);
        prev = cur;
      }
    }
    face(x0, z0, x1, z0, 0, -1);
    face(x0, z1, x1, z1, 0, 1);
    face(x0, z0, x0, z1, -1, 0);
    face(x1, z0, x1, z1, 1, 0);
    const strip = (y, h, e, c, l) =>
      g.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0 + e, h, z1 - z0 + e, c, l);
    strip(0.057, 0.114, 0.037, trim, 1.06);
    strip(0.12, 0.014, 0.049, [0.99, 0.966, 0.86], 1.16);
    strip(0.006, 0.011, 0.052, [0.56, 0.49, 0.36], 0.66);
    if (plain) strip(H - 0.081, 0.16, 0.036, trim, 1);
    strip(H - 0.025, 0.05, 0.05, [0.89, 0.86, 0.71], 0.94);
  }
  for (const [x, z, w, d, b, t] of level.beams) {
    g.box(x, (b + t) / 2, z, w, t - b, d, [0.73, 0.65, 0.42], 0.77);
    g.box(x, b + 0.017, z, w + 0.035, 0.042, d + 0.035, [0.44, 0.38, 0.26], 0.7);
  }
  for (const { x, z, p, axis, h: H, cool } of level.lights) {
    const w = 1.188,
      d = 1.188;
    g.box(x, H - 0.017, z, w, 0.032, d, [0.57, 0.548, 0.425], 0.96, MAT.METAL);
    g.horizontal(
      x - w / 2 + 0.033,
      z - d / 2 + 0.033,
      x + w / 2 - 0.033,
      z + d / 2 - 0.033,
      H - 0.036,
      -1,
      [1, 1, cool],
      MAT.LAMP,
      p,
      axis
    );
  }
  for (const { x, z, type } of level.fixtures) {
    const H = level.zone(x, z).h;
    g.box(x, H - 0.01, z, 1.188, 0.028, 1.188, [0.31, 0.3, 0.22], 0.9);
    g.horizontal(
      x - 0.56,
      z - 0.56,
      x + 0.56,
      z + 0.56,
      H - 0.026,
      -1,
      [0.48, 0.46, 0.39],
      type ? 0 : MAT.VENT,
      type ? 0.065 : 1
    );
    if (type)
      for (const offset of [-0.32, 0, 0.32])
        g.box(x + offset, H - 0.026, z, 0.026, 0.015, 1.11, [0.18, 0.16, 0.12], 0.8);
  }
  level.scenery?.(g, level);
  level.furnishings?.(g, level);
  return g;
}
