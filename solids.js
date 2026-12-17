// A local coordinate frame for small, assembled objects. Static shapes
// write directly into the same opaque chunks as the walls.
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a) => mul(a, 1 / Math.max(0.0000001, Math.hypot(...a)));

export function frame(g, origin, yaw = 0, roll = 0, pitch = 0) {
  const u = Math.cos(yaw),
    v = Math.sin(yaw),
    a = Math.cos(roll),
    b = Math.sin(roll),
    s = Math.sin(pitch),
    t = Math.cos(pitch);
  const rotate = ([x, y, z]) => {
    const j = y * t - z * s,
      k = y * s + z * t,
      h = x * a - j * b;
    return [h * u + k * v, x * b + j * a, k * u - h * v];
  };
  const at = (p) => plus(origin, rotate(p));
  function face(A, B, C, D, color, material = 0, light = 1, normal = null) {
    const n = rotate(normal ?? norm(cross(minus(B, A), minus(C, A))));
    const sh = 0.795 + 0.27 * n[1] + 0.1 * n[0] - 0.072 * n[2];
    g.quad(at(A), at(B), at(C), at(D), n, color, material, light * sh);
  }
  function box(x, y, z, w, h, d, c, m = 0, l = 1) {
    const p = x - w * 0.5,
      q = x + w * 0.5,
      r = y - h * 0.5,
      k = y + h * 0.5,
      o = z - d * 0.5,
      f = z + d * 0.5;
    for (const i of [-1, 1]) {
      const X = i > 0 ? q : p,
        Y = i > 0 ? k : r,
        Z = i > 0 ? f : o;
      face([X, r, o], [X, r, f], [X, k, f], [X, k, o], c, m, l, [i, 0, 0]);
      face([p, Y, o], [p, Y, f], [q, Y, f], [q, Y, o], c, m, l, [0, i, 0]);
      face([p, r, Z], [p, k, Z], [q, k, Z], [q, r, Z], c, m, l, [0, 0, i]);
    }
  }
  // Tubular path, with an optional radius per joint. Parallel transport
  // avoids a twisted seam where a cable turns past the vertical.
  function path(points, r, c, m = 0, l = 1, sides = 8, caps = true) {
    let last, axis;
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        n = norm(minus(points[Math.min(i + 1, points.length - 1)], points[Math.max(0, i - 1)]));
      axis = norm(cross(n, axis ? cross(axis, n) : Math.abs(n[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0]));
      const up = cross(n, axis),
        ring = [];
      const radius = p[3] ?? r;
      for (let j = 0; j < sides; j++) {
        const angle = (j * 6.28318530718) / sides;
        ring.push(
          plus(p, plus(mul(axis, Math.cos(angle) * radius), mul(up, Math.sin(angle) * radius)))
        );
      }
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides;
        if (last) face(last[j], last[k], ring[k], ring[j], c, m, l);
        if (caps && (i === 0 || i === points.length - 1))
          face(p, ring[j], ring[k], p, c, m, l, i ? n : mul(n, -1));
      }
      last = ring;
    }
  }
  function oval(x, y, z, w, h, d, c, m = 0, l = 1, sides = 10, rings = 6) {
    const point = (u, j) => {
      const v = Math.PI * (j / rings - 0.5),
        f = Math.cos(v);
      return [x + w * f * Math.cos(u), y + h * Math.sin(v), z + d * f * Math.sin(u)];
    };
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * Math.PI) / sides,
        b = ((i + 1) * 2 * Math.PI) / sides;
      for (let j = 0; j < rings; j++) {
        const mid = (a + b) * 0.5,
          v = Math.PI * ((j + 0.5) / rings - 0.5);
        face(
          point(a, j),
          point(a, j + 1),
          point(b, j + 1),
          point(b, j),
          c,
          m,
          l,
          norm([(Math.cos(mid) * Math.cos(v)) / w, Math.sin(v) / h, (Math.sin(mid) * Math.cos(v)) / d])
        );
      }
    }
  }
  return { at, box, path, face, oval };
}
