import { clamp, distance, randomStream } from './math.js?v=0.7.0';
import { Navigation, moveCircle } from './navigation.js?v=0.7.0';

export class Simulation {
  constructor(level, audio) {
    this.level = level;
    this.audio = audio;
    this.nav = new Navigation(level);
    this.random = randomStream(level.seed + 17);
    this.player = { ...level.spawn, vx: 0, vz: 0 };
    this.clock = this.walk = this.speed = this.step = this.distance = 0;
    this.exposure = 1;
    this.focus = 0;
    this.lower = 0;
    this.battery = 1;
    this.torch = false;
    this.state = 'play';
    this.stage = 0;
    this.nav.seek(level.targets[0]);
    this.nextScare = 14;
    this.nextFlicker = 5;
    this.pulse = this.burst = this.flash = this.dip = this.black = this.hint = 0;
    this.failure = 1;
    this.fade = 0;
    this.fault = [0, 0, 0];
    this.notice = '';
    this.hide = 0;
    this.transition = 0;
    this.seen = new Set();
    this.events = [];
  }
  later(seconds, action) {
    this.events.push({ at: this.clock + seconds, action });
  }
  say(line, t = 4) {
    this.notice = line;
    this.hide = this.clock + t;
  }
  goal() {
    return this.level.targets[this.stage];
  }
  look(dx, dy) {
    if (this.state !== 'play') return;
    this.player.yaw += dx;
    this.player.pitch = clamp(this.player.pitch - dy, -1.34, 1.34);
  }
  toggleTorch() {
    if (this.state !== 'play') return;
    if (!this.torch && this.battery < 0.07) {
      this.say('Die Lampe lädt noch auf.', 2);
      return;
    }
    this.torch = !this.torch;
    this.audio.click(this.torch);
    this.anomalies?.noise(this, this.player, 'switch');
  }
  tick(dt, input) {
    const p = this.player,
      level = this.level;
    this.clock += dt;
    const t = this.clock;
    for (const e of this.events.filter((e) => e.at <= t)) e.action();
    this.events = this.events.filter((e) => e.at > t);
    if (t > this.hide) this.notice = '';
    this.burst = Math.max(0, this.burst - dt * 2.15);
    this.dip = Math.max(0, this.dip - dt * 1.43);
    this.black = Math.max(0, this.black - dt);
    this.pulse = Math.max(0, this.pulse - dt * 1.3);
    this.hint = Math.max(0, this.hint - dt);
    this.fade = Math.min(1, this.fade + dt * 1.65);
    this.fault[2] = Math.max(0, this.fault[2] - dt * 1.85);
    if (this.state !== 'play') {
      this.transitionTick(dt);
      return;
    }
    const u = input.x,
      v = input.z,
      n = Math.max(1, Math.hypot(u, v));
    const pressure = input.speed ?? (input.sprint ? 1 : 0);
    const focus = input.focus ?? 0;
    this.focus += (focus - this.focus) * (1 - Math.exp(-dt * 12));
    this.lower += ((input.lower ? 1 : 0) - this.lower) * (1 - Math.exp(-dt * 14));
    const s = ((2.55 + 2.2 * pressure) * (1 - 0.56 * this.focus) * (1 - 0.56 * this.lower)) / n;
    const a = 1 - Math.exp(-dt * 15.3),
      c = Math.cos(p.yaw),
      b = Math.sin(p.yaw);
    p.vx += ((u * c + v * b) * s - p.vx) * a;
    p.vz += ((v * c - u * b) * s - p.vz) * a;
    const x = p.x,
      z = p.z;
    moveCircle(p, p.vx * dt, p.vz * dt, this.nav.collision);
    const ds = Math.hypot(p.x - x, p.z - z);
    this.speed += (ds / dt - this.speed) * a;
    this.distance += ds;
    this.walk += ds / (input.sprint ? 1.38 : 1.04);
    if (Math.floor(this.walk) > this.step) {
      this.anomalies?.noise(this, p, this.lower > 0.4 ? 'sneak' : pressure > 0.5 ? 'run' : 'walk');
      this.audio.walk(
        input.sprint,
        this.step % 2 ? 0.16 : -0.16,
        level.zone?.(p.x, p.z)?.acoustic === 'reservoir',
        this.lower
      );
      this.step = Math.floor(this.walk);
    }
    if (this.torch) {
      this.battery = Math.max(0, this.battery - dt / 84);
      if (this.battery <= 0) {
        this.torch = false;
        this.say('Akku leer. Die Lampe lädt wieder auf.');
        this.audio.click(false);
      }
    } else this.battery = Math.min(1, this.battery + dt / 39);
    this.flash += ((this.torch ? 1 : 0) - this.flash) * Math.min(1, dt * 22);
    this.levelTick(dt, x, z);
    if (t >= this.nextFlicker && !this.anomalies?.actor.active && t >= (this.anomalies?.busy ?? 0)) {
      const inRange = level.lights.filter((l) => l.p > 0 && distance(l, p) < 8);
      const lamp = inRange[Math.floor(this.random() * inRange.length)];
      if (lamp) {
        this.fault = [lamp.x, lamp.z, 0.91];
        this.audio.buzz(lamp);
        this.later(0.125, () => {
          this.fault[2] = 0.12;
        });
        this.later(0.21, () => {
          this.fault[2] = 0.76;
        });
      }
      this.nextFlicker = t + 6 + this.random() * 13;
    }
    this.failure = this.black > 0 ? 0.02 : 1 - this.dip * (0.63 + 0.34 * Math.sin(40 * t));
    if (this.black > 0 && !this.gentle) this.flash = 0;
    const room = level.zone?.(p.x, p.z)?.acoustic;
    const desired = this.torch
      ? 0.92
      : ({ atrium: 0.91, service: 1.074, reservoir: 1.18, fold: 1.035 }[room] ?? 1);
    this.exposure +=
      (desired - this.exposure) * (1 - Math.exp(-dt * (desired < this.exposure ? 2.45 : 0.85)));
    this.audio.ambient(p, level, this.failure, this.stage, t, {
      wave: this.gentle ? null : this.wave,
      drift: this.gentle ? null : this.drift,
      fault: this.fault,
      silent: t < this.silenceUntil,
      stray: this.stray,
    });
  }
  camera(s) {
    const p = this.player,
      amount = (s.bob / 100) * Math.min(this.speed / 3, 1.2);
    return {
      x: p.x + 0.016 * amount * Math.sin(Math.PI * this.walk) * Math.cos(p.yaw),
      z: p.z - 0.016 * amount * Math.sin(Math.PI * this.walk) * Math.sin(p.yaw),
      y:
        (this.level.elevation?.(p.x, p.z) ?? 0) +
        1.59 -
        0.53 * this.lower +
        0.021 *
          amount *
          (Math.sin(this.walk * Math.PI * 2) - 0.18 * Math.cos(this.walk * Math.PI * 4)) +
        (0.004 * Math.sin(this.clock * 2) * s.bob) / 100,
      yaw: p.yaw,
      pitch: p.pitch + 0.002 * amount * Math.sin(this.walk * 6.28),
      roll: 0.0074 * amount * Math.cos(this.walk * Math.PI),
      fov: ((s.fov ?? 67) * Math.PI) / 180 + (0.014 * this.speed * s.bob) / 100 - 0.33 * this.focus,
    };
  }
}
