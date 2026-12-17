import { expression } from './expression.js?v=0.7.0';
import { frame } from './solids.js?v=0.7.0';
import { Mesh } from './geometry.js?v=0.7.0';

// A single, motionless silhouette. Its existence is tied to a spatial event.
export function observer() {
  const g = new Mesh(),
    ink = [0.016, 0.016, 0.009],
    z = 54.1;
  function form(rings) {
    g.lathe(
      rings.map(([x, y, d, w, h]) => [3 + x, y, z + d, w, h]),
      ink,
      0.22
    );
  }
  form([
    [0, 1.03, 0, 0, 0],
    [0, 1.15, 0, 0.106, 0.091],
    [-0.03, 1.44, 0.02, 0.098, 0.093],
    [-0.045, 1.8, 0.02, 0.16, 0.11],
    [-0.06, 1.95, 0, 0.21, 0.128],
    [-0.074, 2.025, -0.03, 0.12, 0.09],
    [-0.095, 2.14, -0.07, 0.052, 0.07],
    [-0.122, 2.24, -0.086, 0.092, 0.094],
    [-0.145, 2.38, -0.11, 0.107, 0.099],
    [-0.16, 2.45, -0.11, 0.068, 0.07],
    [-0.164, 2.47, -0.11, 0, 0],
  ]);
  for (const a of [-1, 1]) {
    form([
      [0.146 * a, 0, -0.013, 0.042, 0.093],
      [0.135 * a, 0.09, 0, 0.024, 0.038],
      [0.102 * a, 0.62, -0.017, 0.041, 0.046],
      [0.09 * a, 1.16, 0, 0.073, 0.065],
      [0.057 * a, 1.28, 0, 0.018, 0.032],
    ]);
    form([
      [0.305 * a, 0.65 + 0.12 * a, -0.14, 0.005, 0.009],
      [0.291 * a, 0.84 + 0.12 * a, -0.132, 0.039, 0.026],
      [0.29 * a, 1.34 + 0.1 * a, -0.08, 0.031, 0.036],
      [0.205 * a - 0.058, 1.91, 0, 0.053, 0.054],
      [0.155 * a - 0.06, 1.981, 0, 0.028, 0.036],
    ]);
  }
  // A motionless apparition that slides away after the corridor folds.
  expression(frame(g, [3, 0, z]), -0.145, 2.351, -0.105, 0.102, 0.127, 0.106);
  const rest = g.data.slice(0, g.used),
    bounds = g.groups.get(0);
  g.pose = (pose) => {
    const x = pose.x,
      d = pose.z,
      y = pose.ground ?? 0;
    for (let i = 0; i < g.used; i += 12) {
      g.data[i] = rest[i] + x - 3;
      g.data[i + 1] = rest[i + 1] + y;
      g.data[i + 2] = rest[i + 2] + d - z;
    }
    bounds.lo.splice(0, 3, x - 0.48, y - 0.1, d - 0.48);
    bounds.hi.splice(0, 3, x + 0.48, y + 2.6, d + 0.48);
  };
  return g;
}
