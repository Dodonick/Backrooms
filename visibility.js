// A radial depth buffer for sealed, floor-to-ceiling partitions. A wall
// must cover a whole angular bin to become an occluder. Even a sliver of
// an uncovered bin keeps the entire intersecting batch in the draw list.
const N = 256;
const unit = N / (Math.PI * 2);
function span(x0, z0, x1, z1, out) {
  // If the rectangle crosses the negative X axis, unwrap around +PI.
  const wrap = x1 < 0 && z0 < 0 && z1 >= 0;
  let a = unit * Math.atan2(z0, x0),
    b = unit * Math.atan2(z0, x1);
  const c = unit * Math.atan2(z1, x1),
    d = unit * Math.atan2(z1, x0);
  if (wrap) {
    a += N;
    b += N;
  }
  out[0] = Math.min(a, b, c, d);
  out[1] = Math.max(a, b, c, d);
}
export class Visibility {
  depth = new Float64Array(N);
  slope = new Float64Array(N);
  range = [0, 0];
  update(cam, walls) {
    this.depth.fill(Infinity);
    this.x = cam.x;
    this.z = cam.z;
    this.y = cam.y;
    for (const w of walls) {
      const x0 = w.x0 - cam.x,
        x1 = w.x1 - cam.x,
        z0 = w.z0 - cam.z,
        z1 = w.z1 - cam.z;
      if (w.h <= cam.y || (x0 <= 0 && x1 >= 0 && z0 <= 0 && z1 >= 0)) continue;
      span(x0, z0, x1, z1, this.range);
      const far = Math.sqrt(Math.max(x0 * x0, x1 * x1) + Math.max(z0 * z0, z1 * z1)) + 0.025;
      for (let j = Math.ceil(this.range[0] + 1e-6); j + 1 < this.range[1] - 1e-6; j++) {
        const k = j & (N - 1);
        if (far < this.depth[k]) {
          this.depth[k] = far;
          this.slope[k] = (w.h - cam.y - 0.01) / far;
        }
      }
    }
  }
  hidden(lo, hi, near) {
    if (near < 0.1) return false;
    span(lo[0] - this.x, lo[2] - this.z, hi[0] - this.x, hi[2] - this.z, this.range);
    const top = (hi[1] - this.y + 0.01) / near;
    for (let j = Math.floor(this.range[0]); j <= this.range[1]; j++) {
      const k = j & (N - 1);
      if (this.depth[k] >= near || this.slope[k] < top) return false;
    }
    return true;
  }
}
