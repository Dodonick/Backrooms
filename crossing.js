import { expression } from './expression.js?v=0.7.0';
import { Mesh } from './geometry.js?v=0.7.0';
import { frame } from './solids.js?v=0.7.0';
import { clear, clamp, crosses } from './math.js?v=0.7.0';

const x = -28.22,
  start = 70.24,
  end = 61.32,
  duration = 3.12;
// The two solid pillars hide the beginning and the end. Once started,
// the path uses world coordinates, even if the player changes direction.
export function passBetweenColumns(events, run) {
  const { player: p, clock, level } = run;
  if (
    !events.crossed &&
    run.stage === 2 &&
    p.x <= -12.72 &&
    p.x >= -18.2 &&
    Math.abs(p.z - 66.5) < 2.13 &&
    Math.abs(p.pitch) < 0.48 &&
    Math.sin(p.yaw) < -0.86 &&
    !run.watcher &&
    !run.notice &&
    clear(level.walls, p, { x, z: 66 }, 0.08) &&
    // The first stride fits behind the column, including fingers and toes.
    level.walls.some((w) =>
      [-0.44, 0.44].every((dx) =>
        [-1.07, 0.86].every((dz) => crosses(p.x, p.z, x + dx, start + dz, w))
      )
    ) &&
    !clear(level.walls, p, { x, z: end })
  ) {
    events.crossed = true;
    events.crossingAt = clock;
    run.nextScare = Math.max(run.nextScare, clock + 13);
    run.nextRing = Math.max(run.nextRing, clock + 4.4);
    run.nextFlicker = Math.max(run.nextFlicker, clock + 3.8);
    run.later(0.61, () => run.audio.steps({ x, z: 66.8, h: 0.1 }, 3));
  }
  const elapsed = clock - events.crossingAt;
  run.crossing = null;
  if (!(elapsed >= 0)) return;
  const z = start + ((end - start) * elapsed) / duration;
  if (elapsed >= duration) {
    // Hand off behind the pillar, or once the player has overtaken the
    // figure. Even a player looking back can still watch it retreat.
    const hidden = [-0.8, 0, 0.8].every((dz) => !clear(level.walls, p, { x, z: z + dz }));
    if (hidden || p.x < x || z < 49) {
      events.actor.leaveScene(run, { x, z, elapsed, stride: start - z, yaw: Math.PI, motion: 1 });
      events.crossingAt = undefined;
      return;
    }
  }
  run.crossing = { x, z, elapsed };
}

// A small joint rig. Build the tube topology once. Each successive
// update translates only its assigned rings in the retained vertex array.
export function crossingMesh() {
  const g = new Mesh(),
    black = [0.029, 0.026, 0.021],
    ash = [0.059, 0.047, 0.038];
  const offsets = [],
    links = [];
  function shape(joint, fn) {
    const from = g.used;
    fn(frame(g, [0, 0, 0]));
    for (let i = from; i < g.used; i += 12) links.push([i, joint]);
  }
  function line(keys, radii, color = black, sides = 7) {
    const rings = keys.map((joint, j) => {
      const ring = [];
      for (let i = 0; i < sides; i++) {
        const a = (i * 2 * Math.PI) / sides;
        const n = [Math.cos(a), 0, Math.sin(a)];
        links.push([g.used, joint]);
        ring.push(
          g.vertex([radii[j] * n[0], 0, radii[j] * n[2]], n, color, 0, 0.7 + 0.18 * n[0], 0)
        );
      }
      return ring;
    });
    for (let i = 1; i < keys.length; i++) {
      const a = rings[i - 1],
        b = rings[i];
      for (let u = 0; u < sides; u++) {
        const v = (u + 1) % sides;
        g.index(a[u], a[v], b[v], b[u]);
      }
    }
  }
  line([0, 1, 2, 3, 4, 5], [0.098, 0.041, 0.107, 0.166, 0.042, 0.064], black, 11);
  shape(5, ({ oval, path }) => {
    expression({ oval, path }, 0.026, 0.094, -0.054, 0.143, 0.163, 0.199);
    oval(0.026, 0.094, -0.054, 0.143, 0.163, 0.199, black, 0, 0.62, 12, 8);
    oval(-0.063, 0.138, 0.047, 0.139, 0.118, 0.165, black);
    path(
      [
        [0.05, -0.068, -0.008],
        [0.125, 0.031, 0.196],
        [0.109, 0.192, 0.301],
        [0.121, 0.295, 0.09],
        [0.096, 0.239, -0.107],
        [0.067, 0.084, -0.218],
      ],
      0.018,
      ash
    );
    path(
      [
        [-0.06, 0.013, 0.011],
        [0.048, 0.078, -0.227],
        [0.132, 0.033, -0.316],
        [0.113, -0.043, -0.19],
        [0.068, -0.029, -0.076],
      ],
      0.017,
      black
    );
    path(
      [
        [0.07, 0.162, 0.116],
        [0.088, 0.202, 0.278],
        [0.013, 0.071, 0.395],
      ],
      0.013,
      black
    );
  });
  shape(3, ({ oval, path }) => {
    oval(0, 0, 0, 0.268, 0.096, 0.159, black);
    path(
      [
        [0, -0.074, 0.042],
        [0.1, 0.084, 0.162],
        [0.06, 0.102, 0.342],
        [0.086, 0.164, 0.441],
      ],
      0.019,
      black
    );
    path(
      [
        [0.06, 0.026, -0.058],
        [0.137, 0.134, -0.218],
        [0.115, 0.168, -0.37],
      ],
      0.018,
      black
    );
  });
  for (const k of [6, 14]) {
    line([k, k + 1, k + 2, k + 3], [0.071, 0.058, 0.032, 0.018]);
    line([k + 4, k + 5, k + 6, k + 7], [0.064, 0.043, 0.023, 0.011]);
    shape(k + 2, ({ oval }) => oval(0, 0, -0.081, 0.045, 0.045, 0.141, black, 0, 0.72, 7, 5));
    shape(k + 5, ({ oval }) => oval(0, 0, 0, 0.051, 0.056, 0.049, ash, 0, 0.7, 7, 5));
    shape(k + 6, ({ path }) => {
      for (let i = -1; i < 2; i++)
        path(
          [
            [0, 0.032, 0],
            [0.011 * i, -0.102, 0.044 * i],
            [0.012 * i, -0.22 + 0.051 * i, 0.069 * i - 0.033],
          ],
          0.012,
          black,
          0,
          0.72,
          5,
          false
        );
    });
  }
  line([3, 22, 23, 24, 1], [0.023, 0.024, 0.021, 0.016, 0.018]);
  line([2, 25, 26, 27], [0.027, 0.017, 0.013, 0.007]);
  line([5, 28, 29, 30], [0.016, 0.014, 0.013, 0.006]);
  const rest = g.data.slice(0, g.used);
  const p = Array.from({ length: 31 }, () => [0, 0, 0]);
  for (const [index, joint] of links) offsets.push([index, p[joint]]);
  const bounds = g.groups.get(0);
  bounds.lo = [x - 1, -0.1, 43];
  bounds.hi = [x + 1, 3.54, start + 1.6];
  g.pose = ({
    x: cx = x,
    z,
    elapsed,
    stride = start - z,
    yaw = Math.PI,
    head = 0,
    motion = 1,
    scale = 1,
    ground = 0,
  }) => {
    const d = stride,
      phase = d / 3.05,
      t = phase * 2 * Math.PI,
      w = Math.sin(t) * motion,
      s = Math.sin(2 * t) * motion;
    const anchor = (index, dx, y, dz) => {
      const q = p[index];
      q[0] = dx;
      q[1] = y;
      q[2] = dz;
    };
    const hip =
      1.386 + 0.073 * Math.cos(2 * t) * motion + 0.014 * (1 - motion) * Math.sin(1.7 * elapsed);
    anchor(0, 0.05 * w, hip, 0);
    anchor(1, 0.018 * w, hip + 0.336, 0.128);
    anchor(2, -0.051 * w, hip + 0.695, -0.04);
    anchor(3, -0.081 * w, hip + 0.956, -0.116);
    anchor(4, -0.067 * w, hip + 1.074, -0.228);
    anchor(5, -0.062 * w, hip + 1.234 + 0.042 * s, -0.315 + 0.049 * Math.sin(1.7 * t));
    for (const k of [6, 14]) {
      const side = k === 6 ? 1 : -1;
      const f = (phase + (side === 1 ? 0 : 0.5)) % 1,
        b = clamp(2 * f - 1, 0, 1);
      const footZ = 0.13 * side * (1 - motion) + 3.05 * motion * (f - 0.25 - b * b * (3 - 2 * b));
      const footY = 0.062 + 0.286 * motion * Math.sin(Math.PI * b);
      const height = hip - footY;
      const span = Math.hypot(height, footZ),
        bend = Math.sqrt(Math.max(0, 0.794 ** 2 - 0.25 * span * span));
      anchor(k, 0.091 * side + 0.05 * w, hip, 0);
      anchor(
        k + 1,
        0.17 * side,
        (footY + hip) * 0.5 - (footZ * bend) / span,
        footZ * 0.5 - (height * bend) / span
      );
      anchor(k + 2, 0.139 * side, footY, footZ);
      anchor(k + 3, 0.129 * side, footY - 0.061, footZ - 0.092);
      const swing = 0.621 * motion * side * Math.cos(t);
      anchor(k + 4, 0.223 * side - 0.081 * w, hip + 0.95, -0.101 + side * 0.117 * w);
      anchor(k + 5, 0.373 * side, hip + 0.183 + 0.072 * s, 0.049 - swing * 0.61);
      anchor(
        k + 6,
        0.318 * side,
        hip - 0.468 + 0.158 * side + 0.202 * swing * swing,
        -0.165 - swing * 1.22
      );
      anchor(k + 7, 0.339 * side, hip - 0.763 + 0.133 * side, -0.18 - swing * 1.25);
    }
    anchor(22, 0.085, hip + 0.86, 0.189);
    anchor(23, 0.083, hip + 0.53, 0.335);
    anchor(24, 0.08, hip + 0.208, 0.352);
    anchor(25, 0.061, hip + 0.28, -0.262);
    anchor(26, 0.13, hip - 0.006, -0.141 + 0.085 * w);
    anchor(27, 0.116, hip - 0.353, 0.049 + 0.123 * w);
    anchor(28, -0.092, hip + 0.93, 0.308);
    anchor(29, 0.03, hip + 0.524, 0.453);
    anchor(30, 0.15, hip + 0.24, 0.602 + 0.097 * s);
    const sn = Math.sin(yaw - Math.PI),
      cs = Math.cos(yaw - Math.PI);
    const sc = Math.sin(yaw - Math.PI + head),
      cc = Math.cos(yaw - Math.PI + head);
    for (const [i, q] of offsets) {
      const c = q === p[5] ? cc : cs,
        s = q === p[5] ? sc : sn;
      g.data[i] = cx + scale * (q[0] * cs + q[2] * sn + rest[i] * c + rest[i + 2] * s);
      g.data[i + 1] = ground + scale * (rest[i + 1] + q[1]);
      g.data[i + 2] = z + scale * (q[2] * cs - q[0] * sn + rest[i + 2] * c - rest[i] * s);
      g.data[i + 3] = rest[i + 3] * c + rest[i + 5] * s;
      g.data[i + 5] = rest[i + 5] * c - rest[i + 3] * s;
    }
    bounds.lo.splice(0, 3, cx - 1.42, ground - 0.1, z - 1.42);
    bounds.hi.splice(0, 3, cx + 1.42, ground + 3.54, z + 1.42);
  };
  return g;
}
