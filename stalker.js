import { horror as cfg } from './horror.js?v=0.7.0';
import { clamp, distance } from './math.js?v=0.7.0';
import { moveCircle } from './navigation.js?v=0.7.0';
import { Routes, covered, line } from './routes.js?v=0.7.0';

const bearing = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const here = ({ x, z }) => ({ x, z });

export class Stalker {
  constructor(director) {
    this.director = director;
    this.state = 'inactive';
    this.pose = null;
    this.hidden = 0;
  }
  get active() {
    return !!this.pose;
  }
  set(r, state, duration = Infinity) {
    this.state = state;
    this.since = r.clock;
    this.until = r.clock + duration;
    this.replan = this.thinkAt = 0;
    this.way = null;
    this.destination = null;
  }
  site(r, random = this.director.rnd) {
    if (this.active || r.crossing || r.watcher || r.stage === 4 || r.state !== 'play') return null;
    this.routes ??= new Routes(r.nav);
    return this.routes.corner(r, r.player, random);
  }
  // Transfer an already visible, scripted figure to normal navigation.
  // Never delete the asset just because its timed path has ended.
  leaveScene(r, pose) {
    this.routes ??= new Routes(r.nav);
    this.pose = { head: 0, scale: 1, ground: 0, motion: 0, stride: 0, elapsed: 0, ...pose };
    this.home = here(this.pose);
    this.origin = here(r.player);
    this.forced = this.aggressive = this.sees = false;
    this.heard = this.memory = this.hiddenSince = null;
    this.lastSeen = -Infinity;
    this.step = this.pose.stride;
    this.nextVoice = r.clock + 1;
    this.speed = 0;
    this.hidden = this.planExit = 0;
    this.set(r, 'retreat');
  }
  clear() {
    this.pose = null;
    this.hidden = 0;
    this.state = 'inactive';
  }
  start(r, kind, forced = false) {
    const site = this.site(r);
    if (!site) return false;
    this.origin = here(r.player);
    this.home = site.home;
    this.mark = site.mark;
    this.pose = {
      ...site.home,
      yaw: bearing(site.home, site.mark),
      motion: 0,
      head: 0,
      elapsed: 0,
      stride: 0,
    };
    this.speed = this.hidden = this.nextVoice = this.heardAt = this.planExit = this.step = 0;
    this.lastSeen = -Infinity;
    this.memory = null;
    this.heard = null;
    this.hiddenSince = null;
    this.sees = false;
    this.intent = kind;
    this.forced = forced;
    this.aggressive =
      kind === 'chase' ||
      (!forced && this.director.mayHunt(r) && this.director.rnd() < cfg.aggressiveChance);
    this.set(r, 'emerge', 13);
    this.destination = this.mark;
    this.fit(r);
    return true;
  }
  fit(r) {
    const q = this.pose,
      l = r.level;
    q.ground = l.elevation(q.x, q.z);
    let top = l.zone(q.x, q.z).h;
    // Leave room under lintels. Sample approaching soffits before reaching them.
    for (const [x, z, w, d, height] of l.beams) {
      const margin = Math.max(0, Math.abs(q.x - x) - w / 2, Math.abs(q.z - z) - d / 2);
      if (margin < 1.6) top = Math.min(top, height + Math.max(0, margin - 0.43) * 0.74);
    }
    if (l.zone(q.x, q.z).acoustic === 'inverted' && q.z > 38.4)
      top = Math.min(top, 2.18 + Math.max(0, 39.65 - q.z));
    q.scale = clamp((top - q.ground - 0.11) / 3.08, 0.56, 1);
  }
  hear(r, where, type) {
    if (!this.active || ['retreat', 'alert', 'chase'].includes(this.state) || r.clock < this.heardAt)
      return;
    const d = distance(this.pose, where),
      reach = cfg.hearing[type] * (line(r, this.pose, where) ? 1 : 0.52);
    if (!(d < reach)) return;
    const a = 6.28 * this.director.rnd(),
      error = 0.75 + (1.85 * d) / reach;
    const estimate = { x: where.x + Math.sin(a) * error, z: where.z + Math.cos(a) * error };
    const k = r.nav.closest(estimate);
    if (k < 0) return;
    this.heard = { ...r.nav.point(k), expires: r.clock + 5, type };
    this.heardAt = r.clock + 2.3;
  }
  react(r, kind) {
    if (kind === 'chase' || kind === 'alert') {
      this.set(r, 'alert', cfg.warning);
      this.aggressive = kind === 'chase';
      r.audio.scrape({ ...this.pose, h: 1.9 });
    } else {
      this.set(r, kind, kind === 'watch' ? 10 + this.director.rnd() * 27 : 5 + this.director.rnd() * 6);
      if (kind === 'investigate') this.destination = this.heard ?? this.mark;
      if (kind === 'roam') {
        const q = this.pose,
          a = bearing(q, this.mark);
        this.destination = this.mark;
        for (const offset of [1.32, -1.32, 0, Math.PI]) {
          const v = { x: q.x + 6 * Math.sin(a + offset), z: q.z + 6 * Math.cos(a + offset) };
          const k = r.nav.closest(v);
          if (k >= 0 && distance(v, r.player) > 4 && line(r, q, v)) {
            this.destination = r.nav.point(k);
            break;
          }
        }
      }
    }
  }
  retreat(r) {
    if (!this.active || this.state === 'retreat') return;
    if (this.state === 'chase') this.director.rest(r);
    this.set(r, 'retreat');
    this.aggressive = false;
    this.hidden = this.planExit = 0;
    this.hiddenSince = null;
  }
  decide(r) {
    const { clock: t, player: p } = r,
      q = this.pose,
      d = distance(p, q);
    const see =
      line(r, q, p) &&
      d < (r.torch ? 21 : 15 - 5 * r.lower) &&
      (d < 2.2 || Math.abs(angle(bearing(q, p) - q.yaw - q.head)) < 1.22);
    this.sees = see;
    if (see) {
      this.memory = here(p);
      this.lastSeen = t;
    }
    if (this.state === 'retreat') {
      if (this.hidden > cfg.coverTime && d > cfg.separation && covered(r, q)) {
        this.pose = null;
        this.hidden = 0;
        this.state = 'inactive';
        this.director.depart(r);
        return;
      }
      if (this.hiddenSince !== null) {
        this.destination = null;
        return;
      }
      if (t >= this.planExit) {
        this.planExit = t + 1.8;
        if (
          !this.destination ||
          distance(q, this.destination) < 0.65 ||
          !covered(r, this.destination)
        ) {
          const target = this.routes.corner(r, q, this.director.rnd, true);
          this.destination = target?.home ?? this.home;
          this.replan = 0;
        }
      }
      return;
    }
    if (this.state === 'chase') {
      if (t >= this.until || t - this.lastSeen > cfg.lostAfter || d > 23) {
        this.retreat(r);
        return;
      }
      this.destination = this.memory;
      return;
    }
    if (this.state === 'alert') {
      if (t >= this.until) {
        if (this.aggressive && see && d > 2.65 && (this.forced || this.director.mayHunt(r))) {
          this.set(r, 'chase', this.director.roll(cfg.chaseLength));
          this.destination = this.memory;
          r.audio.knock({ ...q, h: 0.3 });
          this.director.pressure = 1;
        } else this.retreat(r);
      }
      return;
    }
    if (t >= this.until || d < 2.25 || d > 24) {
      this.retreat(r);
      return;
    }
    if (this.state === 'emerge') {
      if (distance(q, this.mark) < 0.42) {
        if (this.intent === 'investigate' && !this.heard) {
          const source = { ...this.home, h: 0.45 };
          r.audio.knock(source);
          this.hear(r, source, 'world');
        }
        this.react(r, this.intent);
      }
      return;
    }
    if (
      this.aggressive &&
      see &&
      d > 5 &&
      d < 14 &&
      t - this.since > 1.7 &&
      this.director.mayHunt(r) &&
      r.speed > 1.4
    ) {
      this.react(r, 'chase');
      return;
    }
    if (this.heard?.expires > t && !see && this.state !== 'investigate' && t - this.since > 0.85) {
      this.react(r, 'investigate');
      return;
    }
    if (this.state === 'investigate' && (see || distance(q, this.destination) < 0.68)) {
      this.heard = null;
      this.react(r, 'watch');
      return;
    }
    if (this.state === 'approach' || this.state === 'follow') {
      const limit = this.state === 'approach' ? 3.45 : 7;
      this.destination = d > limit && t - this.lastSeen < 2 ? this.memory : null;
      if (d <= limit && this.state === 'approach') this.retreat(r);
    }
  }
  tick(r, dt) {
    if (!this.active) return;
    const t = r.clock,
      p = r.player,
      q = this.pose;
    if (t >= this.thinkAt) {
      const interval = this.state === 'chase' ? 0.105 : 0.21;
      this.thinkAt = t + interval;
      if (this.state === 'retreat' && distance(q, p) > cfg.separation && covered(r, q)) {
        this.hiddenSince ??= t;
        this.hidden = t - this.hiddenSince;
      } else {
        this.hiddenSince = null;
        this.hidden = 0;
      }
      this.decide(r);
      if (!this.active) return;
    }
    const chase = this.state === 'chase';
    if (chase && t - this.since > 0.45 && distance(q, p) < 0.82 && line(r, p, q)) {
      this.retreat(r);
      r.caught();
      return;
    }
    if (!this.destination || distance(this.destination, q) < 0.19) this.way = null;
    else if (t >= this.replan || (this.way && distance(q, this.way) < 0.14 && t >= this.minPlan)) {
      this.minPlan = t + 0.1;
      this.replan = t + (chase ? 0.26 : 0.48);
      this.way = this.routes.steer(q, this.destination);
    }
    const target = this.way;
    const speed = chase
      ? cfg.chaseSpeed
      : ({ retreat: 2.24, roam: 1.97, emerge: 1.8, follow: 1.99, investigate: 1.31, approach: 0.86 }[
          this.state
        ] ?? 0);
    const look =
      target ??
      (['alert', 'watch', 'approach', 'follow'].includes(this.state)
        ? (this.memory ?? this.origin)
        : null);
    if (look) {
      const turn = angle(bearing(q, look) - q.yaw);
      q.yaw += clamp(turn, -dt * 4, dt * 4);
    }
    const head =
      this.memory && t - this.lastSeen < 2 ? clamp(angle(bearing(q, this.memory) - q.yaw), -1, 1) : 0;
    q.head += (head - q.head) * (1 - Math.exp(-dt * 7));
    const turn = target ? Math.max(0, Math.cos(bearing(q, target) - q.yaw)) : 0;
    this.speed += clamp(speed * turn - this.speed, -dt * 8, dt * (chase ? 4.7 : 3.3));
    const x = q.x,
      z = q.z;
    if (this.speed > 0.002) {
      moveCircle(
        q,
        Math.sin(q.yaw) * this.speed * dt,
        Math.cos(q.yaw) * this.speed * dt,
        r.nav.collision
      );
    }
    this.fit(r);
    const ds = Math.hypot(q.x - x, q.z - z);
    q.elapsed += dt;
    q.stride += ds / q.scale;
    q.motion += (clamp((ds / dt) * 1.1, 0, 1) - q.motion) * (1 - Math.exp(-dt * 9));
    if (!q.apparition && q.stride > this.step + 0.78 && t >= this.nextVoice) {
      this.step = q.stride + 0.74;
      this.nextVoice = t + 0.3;
      r.audio.steps({ x: q.x, z: q.z, h: 0.09 + q.ground }, 1);
    }
  }
}
