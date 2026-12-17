import { horror as cfg, labels } from './horror.js?v=0.7.0';
import { clear, distance, randomStream, clamp } from './math.js?v=0.7.0';
import { Stalker } from './stalker.js?v=0.7.0';
import { covered } from './routes.js?v=0.7.0';

function ceiling(run) {
  const { level: l, player: p } = run;
  for (const d of [4.6, 3.8, 5.6, 3.1, 6.6])
    for (const offset of [0, 0.28, -0.28, 0.53, -0.53]) {
      const x = p.x + d * Math.sin(p.yaw + offset),
        z = p.z + d * Math.cos(p.yaw + offset),
        q = { x, z };
      const room = l.zone(x, z);
      if (
        room.h > 4.5 ||
        room.h - l.elevation(x, z) < 2.78 ||
        Math.min(x - room.x0, z - room.z0, room.x1 - x, room.z1 - z) < 0.55
      )
        continue;
      if (!clear(run.nav.collision, p, q, 0.12) || !clear(run.nav.collision, q, q, 0.6)) continue;
      if (l.lights.some((a) => Math.abs(a.x - x) < 0.86 && Math.abs(a.z - z) < 0.86)) continue;
      return { x, z, h: room.h };
    }
  return null;
}

export class Director {
  constructor(seed) {
    this.rnd = randomStream(seed);
    this.actor = new Stalker(this);
    this.pressure = this.peace = this.resting = this.nextVisit = this.busy = 0;
    this.previous = '';
    this.recent = [];
    this.rate = 1;
    this.lastVisit = -Infinity;
  }
  roll([lo, hi]) {
    return lo + this.rnd() * (hi - lo);
  }
  choose(table, ok) {
    const pool = Object.entries(table).filter(
      ([id, w]) => w > 0 && !this.recent.includes(id) && ok(id)
    );
    let n = this.rnd() * pool.reduce((a, [, w]) => a + w, 0);
    return pool.find(([, w]) => (n -= w) < 0)?.[0];
  }
  mayHunt(r) {
    return (
      r.clock > this.peace &&
      r.clock > 100 &&
      r.stage > 0 &&
      r.stage < 4 &&
      !r.notice &&
      !r.nearby() &&
      distance(r.player, r.goal()) > 5 &&
      !r.watcher &&
      !this.reserved(r)
    );
  }
  reserved(r) {
    const p = r.player;
    return (
      r.level.zone(p.x, p.z).acoustic === 'fold' ||
      (r.stage === 2 && p.z >= 48 && p.x > -26 && p.x < 14)
    );
  }
  onReturn(r) {
    if (!r.nav.passage && this.rate && this.rnd() < cfg.passageChance) this.play(r, 'passage');
  }
  afterFind(r) {
    // Roll only on first discovery. Respect rest, ongoing scenes and low event settings.
    if (!this.rate || this.rnd() > 0.16 * Math.min(1, this.rate)) return;
    r.later(3.2, () => {
      if (
        r.state !== 'play' ||
        !this.rate ||
        this.actor.active ||
        r.crossing ||
        r.watcher ||
        this.busy > r.clock ||
        this.resting > r.clock ||
        this.pressure > 0.36 ||
        this.reserved(r)
      )
        return;
      this.play(r, this.previous === 'whisper' ? 'scrape' : 'whisper');
    });
  }
  noise(r, q, kind) {
    this.actor.hear(r, q, kind);
  }
  rest(r) {
    this.peace = r.clock + this.roll(cfg.peace);
    this.resting = r.clock + this.roll([62, 94]);
    this.pressure = 1;
    r.nextScare = Math.max(r.nextScare, this.resting);
  }
  depart(r) {
    this.lastVisit = r.clock;
    this.nextVisit = r.clock + this.roll(cfg.betweenVisits) / (this.rate || 1);
    r.nextScare = Math.max(r.nextScare, r.clock + this.roll([31, 54]) / (this.rate || 1));
  }
  save(r) {
    return {
      peace: Math.max(this.peace, this.actor.state === 'chase' ? r.clock + cfg.peace[0] : 0),
      resting: this.resting,
      nextVisit: Math.max(this.nextVisit, this.actor.active ? r.clock + 90 : 0),
      recent: this.recent,
      pressure: this.pressure,
      next: r.nextScare,
    };
  }
  restore(r, h) {
    if (!h) return;
    for (const key of ['peace', 'resting', 'nextVisit'])
      if (Number.isFinite(h[key])) this[key] = clamp(h[key], 0, r.clock + 900);
    if (Number.isFinite(h.next)) r.nextScare = clamp(h.next, r.clock + 10, r.clock + 720);
    if (Number.isFinite(h.pressure)) this.pressure = clamp(h.pressure, 0, 1);
    if (Array.isArray(h.recent))
      this.recent = h.recent
        .filter((id) => typeof id === 'string' && Object.hasOwn(labels, id))
        .slice(-3);
  }
  source(r) {
    const p = r.player;
    const sites = r.level.lights.filter((q) => {
      const d = distance(q, p);
      return (
        d > 3.1 &&
        d < 10 &&
        (q.x - p.x) * Math.sin(p.yaw) + (q.z - p.z) * Math.cos(p.yaw) < d * 0.48
      );
    });
    const a = sites[Math.floor(this.rnd() * sites.length)] ?? p;
    return { x: a.x, z: a.z, h: 1.26 };
  }
  play(r, id, forced = false) {
    const t = r.clock,
      p = r.player,
      a = this.actor;
    if (r.state !== 'play') return false;
    if (id === 'passage') {
      if (!r.nav.passage) {
        r.passageQueued = true;
        r.revealPassage();
      }
      return true;
    }
    if (id === 'retreat') {
      if (!a.active) return false;
      a.retreat(r);
      return true;
    }
    if (Object.hasOwn(cfg.visits, id) || id === 'alert' || id === 'chase') {
      if (a.active) {
        if (
          a.pose.apparition ||
          !forced ||
          a.state === 'emerge' ||
          a.state === 'chase' ||
          a.state === 'retreat'
        )
          return false;
        a.forced = true;
        a.aggressive = false;
        a.react(r, id);
      } else if (!a.start(r, id, forced)) return false;
      this.lastVisit = t;
      this.pressure = 0.66;
    } else {
      const q = this.source(r);
      switch (id) {
        case 'steps':
          r.audio.steps({ ...q, h: 0.16 }, 4);
          break;
        case 'motor':
          r.audio.distant(q);
          break;
        case 'silence':
          r.silenceUntil = t + this.roll([4.8, 9]);
          break;
        case 'switch':
          r.audio.knock(q);
          r.burst = 0.25;
          r.wave = [q.x, q.z, 0, 1];
          break;
        case 'drip':
          r.audio.drip(q);
          break;
        case 'whisper':
          r.audio.whisper(q);
          break;
        case 'scrape':
          r.audio.scrape(q);
          break;
        case 'echo':
          this.echo = { source: q, count: 4, next: t };
          r.nextRing = Math.max(r.nextRing, t + 21);
          break;
        case 'chair': {
          const site = ceiling(r);
          if (!site || this.furniture) return false;
          this.furniture = { ...site, start: t, length: this.roll([39, 103]), yaw: p.yaw };
          r.audio.scrape(site);
          break;
        }
        case 'outage':
        case 'tint':
        case 'shadow': {
          const mode = { outage: 1, tint: 2, shadow: 3 }[id];
          this.light = {
            mode,
            x: p.x + Math.sin(p.yaw) * 3,
            z: p.z + Math.cos(p.yaw) * 3,
            yaw: p.yaw,
            start: t,
            length: mode === 3 ? 5.8 : this.roll([9, 17]),
          };
          if (mode === 1) r.audio.click(false);
          break;
        }
        default:
          return false;
      }
      this.pressure += 0.24;
    }
    this.busy = t + (id === 'echo' ? 19 : id === 'chair' ? 15 : 9);
    r.nextFlicker = Math.max(r.nextFlicker, this.busy);
    r.nextRing = Math.max(r.nextRing, t + 4);
    this.previous = id;
    this.recent = [...this.recent.slice(-2), id];
    r.nextScare = t + this.roll(cfg.interval) / (this.rate || 1);
    return true;
  }
  animate(r) {
    const t = r.clock;
    const e = this.echo;
    if (e && e.next <= t) {
      r.audio.ring(distance(r.player, e.source) + 10, e.source, true);
      this.noise(r, e.source, 'world');
      if (!--e.count) this.echo = null;
      else e.next = t + this.roll([3.4, 4.85]);
    }
    const f = this.furniture;
    if (f) {
      const u = t - f.start,
        amount = clamp(Math.min(u, f.length - u) / 8, 0, 1);
      const smooth = amount * amount * (3 - 2 * amount);
      r.chair = {
        x: f.x,
        z: f.z,
        y: f.h + 0.03 + 1.09 * (1 - smooth) + 0.028 * Math.sin(u * 0.87),
        yaw: f.yaw - 0.22 + u * 0.118,
      };
      if (u >= f.length) {
        this.furniture = null;
        r.chair = null;
      }
    }
    const l = this.light;
    if (l) {
      const u = t - l.start,
        s = (u / l.length - 0.5) * 8;
      const gain = clamp(Math.min(u, l.length - u) / (l.mode === 2 ? 3.5 : 1.2), 0, 1);
      r.drift =
        l.mode === 3
          ? [l.x + s * Math.cos(l.yaw), l.z - s * Math.sin(l.yaw), gain, 3]
          : [l.x, l.z, gain, l.mode];
      if (u >= l.length) {
        this.light = null;
        r.drift = null;
      }
    }
  }
  advance(r, dt, zone) {
    const t = r.clock;
    this.animate(r);
    this.pressure = Math.max(0, this.pressure - dt * 0.009);
    if (this.actor.active) {
      if (
        !this.actor.forced &&
        this.actor.state !== 'retreat' &&
        (this.reserved(r) || (this.actor.state === 'chase' && r.nearby()))
      )
        this.actor.retreat(r);
      this.actor.tick(r, dt);
      return;
    }
    if (
      !this.rate ||
      this.light ||
      this.echo ||
      this.furniture ||
      t < r.nextScare ||
      t < this.busy ||
      t < this.resting ||
      r.watcher ||
      r.crossing ||
      r.stage >= 4 ||
      r.wave ||
      r.notice ||
      t < r.silenceUntil ||
      r.stray ||
      r.shade >= 0 ||
      r.upper >= 0
    )
      return;
    if (r.stage > 0 && (this.pressure > 0.51 || this.rnd() < 0.18)) {
      r.nextScare = t + this.roll(cfg.longSilence) / this.rate;
      return;
    }
    const canVisit =
      r.stage > 0 &&
      t >= cfg.firstEncounter &&
      t > this.nextVisit &&
      t - this.lastVisit > 40 &&
      !this.reserved(r) &&
      !r.nearby() &&
      !this.furniture &&
      this.pressure < 0.36;
    const id =
      canVisit && this.rnd() < 0.45
        ? this.choose(cfg.visits, () => true)
        : this.choose(cfg.effects, (k) => {
            if (k === 'drip') return ['service', 'reservoir'].includes(zone);
            if (k === 'chair') return !this.furniture && zone !== 'fold';
            if (k === 'echo') return r.stage > 0 && distance(r.player, r.goal()) > 19;
            if (k === 'outage' || k === 'tint' || k === 'switch' || k === 'shadow')
              return !r.gentle && zone !== 'fold';
            return true;
          });
    if (!id || !this.play(r, id)) r.nextScare = t + this.roll([14, 25]) / this.rate;
  }
  readout(r, lab = false) {
    const a = this.actor,
      p = a.pose,
      t = r.clock;
    const secs = (n) => Math.max(0, Math.ceil(n - t)) + ' s';
    const heard = a.heard?.expires > t;
    const title = r.watcher ? 'Am Gang' : r.crossing ? 'Säulenhalle' : labels[a.state];
    const info = p
      ? distance(p, r.player).toFixed(1) +
        ' m · ' +
        (covered(r, p) ? 'verdeckt' : 'offen') +
        ' · ' +
        (a.sees ? 'sieht dich' : heard ? 'hört etwas' : 'kein Blickkontakt')
      : 'Letztes Ereignis · ' + (labels[this.previous] ?? '–');
    const lines = [
      title + (a.state === 'chase' ? ' · ' + secs(a.until) : ''),
      info,
      'Deckung ' + a.hidden.toFixed(1) + ' s · Ruhe ' + secs(this.resting),
      'Jagdsperre ' + secs(this.peace) + ' · Prüfung ' + (this.rate ? secs(r.nextScare) : 'aus'),
    ];
    if (lab) {
      // Probing must not advance the director's random sequence.
      const site = a.site(r, randomStream(7));
      lines.push(
        p
          ? 'Rückzug braucht ' + cfg.separation + ' m Abstand und ' + cfg.coverTime + ' s Deckung.'
          : site
            ? 'Verdeckter Startpunkt · ' + distance(site.home, r.player).toFixed(1) + ' m'
            : 'Kein freier Startpunkt. Wechsle den Raum.'
      );
      lines.push(
        'Seitenflur · ' +
          (r.nav.passage ? 'offen' : r.passageQueued ? 'wartet auf Sichtschutz' : 'verschlossen')
      );
    }
    return lines.join('\n');
  }
}
