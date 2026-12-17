import { clear, crosses, distance, rectDistanceSq } from './math.js?v=0.7.0';

// Deliberately stricter than a camera frustum. The same opaque wall must
// cover the entire footprint, even if the player is looking the other way.
export function covered(run, q) {
  const { player: p, level: l } = run;
  const r = 1.15;
  return l.walls.some(
    (w) =>
      crosses(p.x, p.z, q.x, q.z, w) &&
      crosses(p.x, p.z, q.x - r, q.z - r, w) &&
      crosses(p.x, p.z, q.x - r, q.z + r, w) &&
      crosses(p.x, p.z, q.x + r, q.z - r, w) &&
      crosses(p.x, p.z, q.x + r, q.z + r, w)
  );
}
export function line(run, a, b) {
  return clear(run.nav.sight, a, b);
}
// Reuse the compass grid, never its active target or search buffers.
// The nav grid already excludes furniture. Also exclude wall-mounted fittings.
export class Routes {
  constructor(nav) {
    this.nav = nav;
    this.queue = new Int32Array(6000);
    this.prev = new Int32Array(nav.cells.length);
    this.block = new Uint8Array(nav.cells.length);
    const props = nav.level.collisions.slice(nav.level.obstacles.length);
    for (const w of props) {
      const k = nav.closest({ x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2 });
      for (let j = -5; j <= 5; j++)
        for (let i = -5; i <= 5; i++) {
          const id = k + j * nav.w + i,
            p = nav.point(id);
          if (rectDistanceSq(p.x, p.z, w) < 0.34 ** 2) this.block[id] = 1;
        }
    }
  }
  flood(from, end = -1) {
    const { nav, prev, queue, block } = this;
    const root = nav.closest(from);
    prev.fill(-1);
    if (root < 0) return 0;
    let count = 1;
    prev[root] = root;
    queue[0] = root;
    const delta = [1, -1, nav.w, -nav.w];
    for (let i = 0; i < count && count <= queue.length - 4; i++) {
      const k = queue[i];
      if (k === end) break;
      for (const d of delta) {
        const j = k + d;
        if (nav.cells[j] && prev[j] === -1 && !block[j]) {
          queue[count++] = j;
          prev[j] = k;
        }
      }
    }
    return count;
  }
  steer(from, to) {
    const nav = this.nav;
    if (clear(nav.collision, from, to, 0.32)) return to;
    const end = nav.closest(to);
    if (end < 0 || !this.flood(from, end) || this.prev[end] < 0) return null;
    let k = end,
      back = [];
    while (k !== this.prev[k]) {
      back.push(k);
      k = this.prev[k];
    }
    for (let i = Math.max(0, back.length - 11); i < back.length; i++) {
      const v = nav.point(back[i]);
      if (clear(nav.collision, from, v, 0.305)) return v;
    }
    return back.length ? nav.point(back.at(-1)) : null;
  }
  // Score reachable corners. Trace back to an exposed mark on the same
  // path so a sighting starts behind masonry and walks into the room.
  corner(run, from, rnd, exit = false) {
    const p = run.player,
      { nav, prev, queue } = this;
    const count = this.flood(from);
    let best = -Infinity,
      pick = null;
    const sn = Math.sin(p.yaw),
      cs = Math.cos(p.yaw);
    for (let i = 1; i < count; i += 7) {
      const id = queue[i],
        q = nav.point(id),
        d = distance(p, q);
      if (d < 8.2 || (!exit && d > 18) || (exit && distance(q, from) < 1.8)) continue;
      const weight = exit
        ? -distance(q, from) + 0.12 * d
        : (7 * ((q.x - p.x) * sn + (q.z - p.z) * cs)) / d - 0.55 * Math.abs(d - 11);
      const score = weight + rnd() * 2.2;
      if (score <= best || !covered(run, q)) continue;
      if (exit) {
        pick = { home: q };
        best = score;
        continue;
      }
      let mark = null,
        k = id;
      for (let j = 0; j < 30 && k !== prev[k]; j++) {
        k = prev[k];
        const v = nav.point(k);
        if (distance(v, p) < 5.4) break;
        if (clear(nav.collision, p, v, 0.18)) {
          mark = v;
          break;
        }
      }
      if (!mark) continue;
      // Give priority to marks in the direction in which the player entered.
      const rating =
        score -
        0.44 * distance(mark, q) -
        2 * Math.abs(Math.min(0, (mark.x - p.x) * sn + (mark.z - p.z) * cs));
      if (rating > best) {
        best = rating;
        pick = { home: q, mark };
      }
    }
    return pick;
  }
}
