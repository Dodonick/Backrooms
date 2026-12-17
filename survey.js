import { clear, rectDistanceSq } from './math.js?v=0.7.0';

// Fog of war on the navigation lattice. Check short lines of sight only
// when the player enters a new cell. Store discovered spans as [start,size].
export class Survey {
  constructor(nav) {
    this.nav = nav;
    this.known = new Uint8Array(nav.cells.length);
    this.last = -1;
    this.revision = 0;
  }
  visit(p) {
    const n = this.nav;
    const i = Math.floor((p.x - n.x0) / n.step);
    const j = Math.floor((p.z - n.z0) / n.step);
    if (i + j * n.w === this.last) return;
    this.last = i + j * n.w;
    const walls = n.walls.filter((w) => rectDistanceSq(p.x, p.z, w) <= 49);
    for (let y = Math.max(0, j - 16); y <= Math.min(j + 16, n.h - 1); y++)
      for (let x = Math.max(0, i - 16); x <= Math.min(i + 16, n.w - 1); x++) {
        const k = x + y * n.w;
        if (this.known[k] || !n.cells[k] || (x - i) ** 2 + (y - j) ** 2 > 256) continue;
        if (clear(walls, p, n.point(k))) this.known[k] = 1;
      }
    this.revision++;
  }
  save() {
    if (this.revision === this.savedRevision) return this.spans;
    const spans = [];
    for (let i = 0; i < this.known.length; ) {
      if (!this.known[i]) {
        i++;
        continue;
      }
      const start = i;
      while (this.known[i]) i++;
      spans.push(start, i - start);
    }
    this.savedRevision = this.revision;
    return (this.spans = spans);
  }
  restore(spans) {
    this.known.fill(0);
    this.last = -1;
    this.revision++;
    if (!Array.isArray(spans)) return;
    let end = 0;
    for (let i = 0; i < spans.length; i += 2) {
      const start = spans[i],
        len = spans[i + 1];
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(len) ||
        start < end ||
        len < 1 ||
        start + len > this.known.length
      )
        break;
      end = start + len;
      this.known.fill(1, start, end);
    }
  }
}
