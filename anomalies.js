import { passBetweenColumns } from './crossing.js?v=0.7.0';
import { clear, distance } from './math.js?v=0.7.0';

import { Director } from './director.js?v=0.7.0';

export class Anomalies extends Director {
  constructor(seed) {
    super(seed);
    this.visits = new Set();
    this.zone = '';
  }
  tick(run, dt) {
    const { clock: t, player: p, level } = run;
    const zone = level.zone(p.x, p.z).acoustic;
    const busy = this.actor.active || t < this.busy || t < this.resting;
    if (!busy || run.crossing) passBetweenColumns(this, run);
    const radio = level.receiver;
    if (
      !busy &&
      !this.radioUsed &&
      zone === 'reservoir' &&
      distance(p, radio) < 3.15 &&
      clear(level.walls, p, radio)
    ) {
      this.radioUsed = true;
      run.nextScare = Math.max(run.nextScare, t + 11);
      run.nextRing = Math.max(run.nextRing, t + 2.7);
      run.silenceUntil = Math.max(run.silenceUntil, t + 1.79);
      run.audio.receiver(radio);
    }
    // The failed fixture hums through the corner until the player sees it.
    const fault = level.faultLamp;
    if (!busy && !run.lampHeard && zone === 'bypass') {
      const d = distance(p, fault);
      run.stray = d < 11 ? fault : null;
      if (run.stray) run.nextScare = Math.max(run.nextScare, t + 9);
      if (d < 3.25 && clear(level.walls, p, fault)) {
        run.stray = null;
        run.lampHeard = true;
        run.silenceUntil = t + 3.16;
        run.nextRing = Math.max(run.nextRing, t + 3.24);
        run.audio.click(false);
        run.later(1.09, () => run.audio.steps({ x: 57.4, z: 26.3, h: 0.1 }, 1));
      }
    } else run.stray = null;
    // A brief noise cues the high window. The movement itself only
    // happens when the viewer could actually see it.
    if (!busy && !this.seenUpper && zone === 'colonnade') {
      const pane = { x: -39, z: 48.6, h: 3.47 };
      const d = distance(p, pane);
      if (d < 9.5 && p.z > 49.5 && clear(level.walls, p, pane)) {
        if (!this.cuedUpper) {
          this.cuedUpper = true;
          run.audio.distant(pane);
        }
        const dot = Math.sin(p.yaw) * (pane.x - p.x) + Math.cos(p.yaw) * (pane.z - p.z);
        if (dot > 0.8 * d && Math.abs(Math.atan2(1.9, d + 2) - p.pitch) < 0.5) {
          this.seenUpper = true;
          this.upperAt = t;
          run.nextScare = Math.max(run.nextScare, t + 12);
          run.later(1.62, () => run.audio.steps({ x: -42, z: 47, h: 3.52 }, 2));
        }
      }
    }
    const upper = (t - this.upperAt) / 1.88;
    run.upper = upper >= 0 && upper <= 1 ? upper : -1;
    // A one-time extra for players investigating the sealed windows.
    // Wait until the player could actually see the pane, then let it pass.
    if (!busy && zone === 'reservoir' && this.passingAt === undefined && !run.notice) {
      const x = level.windowCenter[0] - p.x,
        z = 40.5 - p.z,
        dist = Math.hypot(x, z);
      if (dist < 7 && z > 1 && p.z > 35.3 && x * Math.sin(p.yaw) + z * Math.cos(p.yaw) > dist * 0.78) {
        this.passingAt = t;
        run.nextScare = t + 19;
        run.silenceUntil = t + 3.6;
        run.later(1.46, () => run.audio.steps({ x: 24.6, z: 41.8, h: 0.15 }, 3));
      }
    }
    const progress = (t - this.passingAt) / 2.58;
    run.shade = progress >= 0 && progress <= 1 ? progress : -1;
    if (run.wave) {
      run.wave[2] += dt * 5.45;
      if (run.wave[2] > 35) run.wave = null;
    }
    if (this.zone !== zone) {
      const first = !this.visits.has(zone);
      this.visits.add(zone);
      this.zone = zone;
      if (zone === 'inverted' && !run.visitedThird && !busy) {
        run.visitedThird = true;
        run.nextScare = Math.max(t + 28, run.nextScare);
        run.nextRing = Math.max(t + 10, run.nextRing);
        run.silenceUntil = t + 6.5;
        run.later(1.7, () => run.audio.steps({ x: -3.6, z: 39.7, h: 3.21 }, 3));
      }
      if (!busy && first && zone === 'reservoir') {
        run.audio.drip({ x: 24.6, z: 34.2, h: 0.05 });
        run.silenceUntil = t + 3.1;
        run.nextScare = Math.max(run.nextScare, t + 11);
      }
    }
    this.advance(run, dt, zone);
  }
}
