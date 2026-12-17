import { clamp, rectDistanceSq, clear, distance } from './math.js?v=0.7.0';

const RADIUS = 0.315;
export function moveCircle(p, dx, dz, walls) {
  // Substeps also keep fast diagonal motion against a corner from tunnelling.
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.105));
  for (let j = 0; j < n; j++) {
    p.x += dx / n;
    p.z += dz / n;
    for (const w of walls) {
      const x = p.x - clamp(p.x, w.x0, w.x1),
        z = p.z - clamp(p.z, w.z0, w.z1);
      const d = x * x + z * z;
      if (d > 0 && d < RADIUS * RADIUS) {
        const push = RADIUS / Math.sqrt(d) - 1;
        p.x += x * push;
        p.z += z * push;
      }
    }
  }
}

// A reverse flood from the current sound source is shared by the directional
// aid and path-based tests. It can later drive a roaming entity.
export class Navigation {
  constructor(level) {
    this.level = level;
    this.step = 0.4;
    const [x0, z0, x1, z1] = level.bounds;
    this.w = Math.ceil((x1 - x0) / this.step);
    this.h = Math.ceil((z1 - z0) / this.step);
    this.x0 = x0;
    this.z0 = z0;
    this.cells = new Uint8Array(this.w * this.h);
    this.next = new Int32Array(this.cells.length);
    this.rebuild(false);
  }
  rebuild(open, passage = false) {
    const level = this.level;
    const barriers = [];
    if (level.gate && !open) barriers.push(level.gate);
    if (level.seal && !passage) barriers.push(level.seal);
    const include = (v) => (barriers.length ? v.concat(barriers) : v);
    this.open = !!open;
    this.passage = passage;
    this.sight = include(level.walls);
    this.walls = include(level.obstacles ?? level.walls);
    this.collision = include(level.collisions);
    this.cells.fill(0);
    // Rasterise only the projected rectangles, not all walls at every cell.
    const stamp = (r, value, margin) => {
      const col = (x) => Math.floor((x - this.x0) / this.step);
      const row = (z) => Math.floor((z - this.z0) / this.step);
      const endX = Math.min(this.w - 1, col(r.x1 + margin));
      const endZ = Math.min(this.h - 1, row(r.z1 + margin));
      for (let y = Math.max(0, row(r.z0 - margin)); y <= endZ; y++)
        for (let x = Math.max(0, col(r.x0 - margin)); x <= endX; x++) {
          const i = y * this.w + x,
            p = this.point(i);
          if (rectDistanceSq(p.x, p.z, r) <= margin * margin) this.cells[i] = value;
        }
    };
    for (const r of level.rooms) {
      if (!passage && ['passage', 'inverted'].includes(r.acoustic)) continue;
      stamp(r, 1, 0);
    }
    this.walls.forEach((r) => stamp(r, 0, 0.39));
  }
  point(i) {
    return {
      x: this.x0 + ((i % this.w) + 0.5) * this.step,
      z: this.z0 + (Math.floor(i / this.w) + 0.5) * this.step,
    };
  }
  closest(p) {
    const x = Math.floor((p.x - this.x0) / this.step),
      z = Math.floor((p.z - this.z0) / this.step);
    let best = -1,
      min = Infinity;
    for (let i = x - 3; i <= x + 3; i++)
      for (let j = z - 3; j <= z + 3; j++) {
        const k = i + j * this.w;
        if (!this.cells[k]) continue;
        const d = distance(p, this.point(k));
        if (d < min) {
          min = d;
          best = k;
        }
      }
    return best;
  }
  seek(goal) {
    this.goal = goal;
    const q = [this.closest({ x: goal.x + goal.nx * 0.85, z: goal.z + goal.nz * 0.85 })];
    this.next.fill(-1);
    this.next[q[0]] = q[0];
    for (let head = 0; head < q.length; head++) {
      const i = q[head];
      for (const j of [i + 1, i - 1, i + this.w, i - this.w]) {
        if (this.cells[j] && this.next[j] === -1) {
          this.next[j] = i;
          q.push(j);
        }
      }
    }
  }
  steer(p) {
    const w = this.walls;
    if (clear(w, p, this.goal) && distance(p, this.goal) < 2.1) return this.goal;
    let i = this.closest(p),
      out = this.point(i);
    for (let j = 0; j < 18 && i >= 0; j++) {
      const t = this.point(i);
      if (clear(w, p, t, 0.31)) out = t;
      if (this.next[i] === i) break;
      i = this.next[i];
    }
    return out;
  }
}
