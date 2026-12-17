// A 24 m diameter, heading-up sketch. The buffer only refreshes on a
// new survey revision. No objectives or hidden geometry are plotted.
let cached,
  last = -Infinity;
function refresh(survey) {
  const { known, nav: n } = survey;
  const canvas = cached?.canvas ?? document.createElement('canvas');
  const origin = n.point(survey.last),
    side = 72;
  canvas.width = canvas.height = side * 4;
  const c = canvas.getContext('2d');
  // Draw contiguous runs at 4 px per cell, without hairline cracks.
  for (const outline of [true, false]) {
    c.fillStyle = outline ? '#eee6c3' : '#908969';
    const pad = outline ? 1.65 : 0;
    for (let y = -36; y < 36; y++) {
      const row = survey.last + y * n.w;
      for (let x = -36; x < 36; ) {
        if (!known[row + x]) {
          x++;
          continue;
        }
        const start = x;
        while (x < 36 && known[row + x]) x++;
        c.fillRect((start + 36) * 4 - pad, (35 - y) * 4 - pad, (x - start) * 4 + 2 * pad, 4 + 2 * pad);
      }
    }
  }
  return { canvas, survey, origin, revision: survey.revision };
}
export function minimap(canvas, run, enabled) {
  canvas.hidden = !enabled || !run.survey;
  if (canvas.hidden || (cached?.survey === run.survey && run.clock - last < 1 / 24)) return;
  last = run.clock;
  if (cached?.survey !== run.survey || cached.revision !== run.survey.revision)
    cached = refresh(run.survey);
  const c = canvas.getContext('2d'),
    p = run.player,
    radius = canvas.width / 2;
  const scale = radius / 12;
  c.clearRect(0, 0, radius * 2, radius * 2);
  c.save();
  c.translate(radius, radius);
  c.beginPath();
  c.arc(0, 0, radius - 3, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = 'rgba(24,22,12,.81)';
  c.fill();
  c.save();
  c.rotate(-p.yaw);
  const dx = (cached.origin.x - p.x) * scale,
    dy = (p.z - cached.origin.z) * scale;
  c.globalAlpha = 0.91;
  c.drawImage(cached.canvas, dx - 14.6 * scale, dy - 14.2 * scale, 28.8 * scale, 28.8 * scale);
  c.fillStyle = '#fff6dc';
  for (let i = 0; i < 16; i++) {
    c.fillRect(-1.5, -radius + 3, 3, i % 4 === 0 ? 11 : 5);
    c.rotate(Math.PI / 8);
  }
  c.font = 'bold 20px monospace';
  c.textAlign = 'center';
  c.shadowColor = '#080700';
  c.shadowBlur = 5;
  c.fillText('N', 0, -radius + 33);
  c.restore();
  const cone = c.createRadialGradient(0, 0, 2, 0, 0, radius * 0.7);
  cone.addColorStop(0, '#ffec91ad');
  cone.addColorStop(1, '#ffef9d00');
  c.fillStyle = cone;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-82, -84);
  c.lineTo(82, -84);
  c.fill();
  c.beginPath();
  c.moveTo(0, -17);
  c.lineTo(12, 13);
  c.lineTo(0, 8);
  c.lineTo(-12, 13);
  c.closePath();
  c.lineWidth = 3.5;
  c.strokeStyle = '#282216';
  c.stroke();
  c.fillStyle = '#ffdc70';
  c.fill();
  c.restore();
}
