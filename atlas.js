// North-up survey. Only render measured spans, never the level geometry.
// Computed on open/resize; no per-frame copying on mobile.
export function atlas(canvas, run, closeUp) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1, 1750 / w);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const c = canvas.getContext('2d'),
    n = run.nav,
    p = run.player;
  c.scale(ratio, ratio);
  const spans = run.survey.save(),
    lines = [];
  let left = p.x,
    right = p.x,
    bottom = p.z,
    top = p.z;
  for (let i = 0; i < spans.length; i += 2) {
    let k = spans[i],
      remain = spans[i + 1];
    while (remain > 0) {
      const size = Math.min(n.w - (k % n.w), remain);
      const q = n.point(k);
      lines.push([q.x, q.z, size]);
      left = Math.min(left, q.x);
      right = Math.max(right, q.x + (size - 1) * n.step);
      top = Math.max(top, q.z);
      bottom = Math.min(bottom, q.z);
      remain -= size;
      k += size;
    }
  }
  const spanX = closeUp ? 34 : Math.max(right - left + 12, 55),
    spanZ = closeUp ? 24 : Math.max(top - bottom + 12, 36);
  const scale = Math.min((w - 52) / spanX, (h - 42) / spanZ);
  const mx = closeUp ? p.x : (left + right) / 2,
    mz = closeUp ? p.z : (top + bottom) / 2;
  const X = (x) => w / 2 + (x - mx) * scale,
    Y = (z) => h / 2 - (z - mz) * scale;
  c.fillStyle = '#131512';
  c.fillRect(0, 0, w, h);
  const unit = scale < 5 ? 10 : 5;
  for (let i = -42; i <= 42; i++) {
    c.fillStyle = i % 4 ? '#b9d1c214' : '#b9d1c22a';
    c.fillRect(Math.floor(X(i * unit)), 0, 1, h);
    c.fillRect(0, Math.floor(Y(i * unit)), w, 1);
  }
  const step = scale * n.step;
  for (const pad of [1.32, 0]) {
    c.fillStyle = pad ? '#cbc6a5' : '#76775d';
    for (const [x, z, count] of lines)
      c.fillRect(
        X(x) - step / 2 - pad,
        Y(z) - step / 2 - pad,
        count * step + pad * 2 + 0.45,
        step + pad * 2 + 0.45
      );
  }
  const pins = [];
  const point = (o, label) => {
    const x = X(o.x),
      y = Y(o.z);
    if (x < 8 || x > w - 8 || y < 8 || y > h - 8) return;
    c.font = 'bold 11px monospace';
    const width = c.measureText(label).width + 14;
    const px = Math.max(9, Math.min(x + 12, w - width - 8));
    let py = Math.max(7, Math.min(y - 32, h - 30));
    for (
      let i = 0;
      i < 7 && pins.some(([a, b, L]) => px + width > a && px < a + L && Math.abs(py - b) < 23);
      i++
    )
      py += 23;
    if (py > h - 22) return;
    pins.push([px, py, width]);
    c.strokeStyle = '#e3d5a277';
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(px + 4, py + 10);
    c.stroke();
    c.fillStyle = '#ead99b';
    c.fillRect(x - 2.5, y - 2.5, 5, 5);
    c.fillStyle = '#27291f';
    c.fillRect(px, py, width, 20);
    c.fillStyle = '#f6e8b6';
    c.fillText(label, px + 7, py + 14);
  };
  const labels = [
    ['diary', 'satchel', 'LAGER'],
    ['terminal', 'drawer', 'LEITSTELLE'],
    ['service', 'service', '317'],
    ['clock', 'clock', 'UHR'],
  ];
  for (const [a, b, text] of labels) {
    const place = run.level.sites.find(
      (o) => (o.id === a || o.id === b) && run.field.visited.has(o.id)
    );
    if (place) point(place, text);
  }
  for (let i = 0; i < 3; i++)
    if (run.bag.has('call' + i)) point(run.level.targets[i], 'TEL 0' + (i + 1));
  c.save();
  c.translate(X(p.x), Y(p.z));
  c.rotate(p.yaw);
  const glow = c.createRadialGradient(0, 0, 1, 0, 0, 46);
  glow.addColorStop(0, '#ffcb4fb0');
  glow.addColorStop(1, '#ffcb4f00');
  c.fillStyle = glow;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-34, -37);
  c.lineTo(34, -37);
  c.fill();
  c.beginPath();
  c.moveTo(0, -12);
  c.lineTo(8, 9);
  c.lineTo(0, 6);
  c.lineTo(-8, 9);
  c.closePath();
  c.fillStyle = '#ffda65';
  c.lineWidth = 2;
  c.strokeStyle = '#201a10';
  c.stroke();
  c.fill();
  c.restore();
  c.fillStyle = '#e2d5a7';
  c.font = 'bold 12px monospace';
  c.fillText('N', w - 29, 23);
  c.fillRect(w - 26, 30, 1, 20);
  c.fillRect(16, h - 15, unit * scale, 2);
  c.fillText(unit + ' m', 16, h - 22);
}
