import { clamp, clear, distance } from './math.js?v=0.7.0';

import { ballast, energize } from './ballast.js?v=0.7.0';

// No downloaded recordings. Sounds share a dry bus and a stereo impulse
// response. AudioContext time freezes together with the simulation on pause.
export class Sound {
  start(volume) {
    if (!this.ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const c = (this.ctx = new Audio());
      this.master = c.createGain();
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 5;
      comp.attack.value = 0.012;
      this.master.connect(comp);
      comp.connect(c.destination);
      this.room = c.createConvolver();
      const ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.72), c.sampleRate);
      for (let j = 0; j < 2; j++) {
        const data = ir.getChannelData(j);
        for (let i = 0; i < data.length; i++) {
          const t = i / c.sampleRate;
          data[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.35) * (t < 0.023 ? 0 : 1);
        }
      }
      this.room.buffer = ir;
      const wet = (this.wet = c.createGain());
      wet.gain.value = 0.29;
      this.room.connect(wet);
      wet.connect(this.master);
      this.noiseBuf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const n = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
      this.lamps = c.createGain();
      this.lamps.gain.value = 0.05;
      this.spatial = new Set();
      this.voices = [];
      this.lastMix = -1;
      this.buffers = [0, 1, 2, 3].map((i) => ballast(c, i));
      for (let i = 0; i < 4; i++) {
        const bus = this.emitter(null, Infinity);
        bus.input.gain.value = 0;
        bus.slot = i;
        this.voices.push(bus);
      }
      this.pan = c.createStereoPanner();
      this.lamps.connect(this.pan);
      this.pan.connect(this.master);
      // A low, diffuse component survives between fixtures. The nearby
      // sources provide the directional, harsher part of the spectrum.
      const building = c.createBufferSource(),
        dull = c.createBiquadFilter();
      building.buffer = this.buffers[1];
      dull.type = 'lowpass';
      dull.frequency.value = 1460;
      dull.Q.value = -4;
      building.connect(dull);
      dull.connect(this.lamps);
      energize(building, c.currentTime, 5);
    }
    this.volume(volume);
    this.ctx?.resume().catch(() => {});
  }
  tune(bus, profile) {
    if (bus.profile === profile) return;
    const c = this.ctx,
      now = c.currentTime;
    if (bus.source) {
      bus.blend.gain.setTargetAtTime(0, now, 0.022);
      bus.source.stop(now + 0.15);
    }
    const source = c.createBufferSource(),
      blend = c.createGain();
    source.buffer = this.buffers[profile];
    source.connect(blend);
    blend.connect(bus.input);
    blend.gain.value = 0;
    blend.gain.setTargetAtTime(1, now, 0.039);
    source.onended = () => {
      source.disconnect();
      blend.disconnect();
    };
    energize(source, now, bus.slot + 1);
    Object.assign(bus, { source, blend, profile });
  }
  resumeContext() {
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  pause() {
    this.ctx?.suspend().catch(() => {});
  }
  dispose() {
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.listener = null;
    this.level = null;
    this.spatial?.clear();
    this.voices = [];
  }
  volume(n) {
    if (this.ctx) this.master.gain.setTargetAtTime(n / 100, this.ctx.currentTime, 0.025);
  }
  emitter(point, duration) {
    const c = this.ctx;
    if (!c) return 0;
    const input = c.createGain(),
      filter = c.createBiquadFilter(),
      pan = c.createPanner(),
      send = c.createGain();
    filter.type = 'lowpass';
    filter.frequency.value = 12000;
    pan.panningModel = 'equalpower';
    pan.distanceModel = 'inverse';
    pan.refDistance = 1;
    pan.rolloffFactor = duration === Infinity ? 0.46 : 0.048;
    input.connect(filter);
    filter.connect(pan);
    pan.connect(this.master);
    send.gain.value = duration === Infinity ? 0.25 : 1.55;
    pan.connect(send);
    send.connect(this.room);
    const bus = { input, filter, pan, send, point, until: c.currentTime + duration };
    this.spatial.add(bus);
    if (point && this.listener) this.place(bus, this.listener, this.level);
    return bus;
  }
  // World +Z is forward, Web Audio looks along -Z. Express positions
  // in the listener basis so even a ringing phone stays put on a turn.
  place(bus, p, level) {
    const q = bus.point,
      c = this.ctx,
      dx = q.x - p.x,
      dz = q.z - p.z,
      dy = (q.h ?? 1.38) - 1.59 - (level.elevation?.(p.x, p.z) ?? 0);
    const sn = Math.sin(p.yaw),
      cs = Math.cos(p.yaw),
      pitch = p.pitch;
    const ahead = sn * dx + cs * dz,
      blocked = !clear(level.walls, p, q);
    const values = [
      cs * dx - sn * dz,
      dy * Math.cos(pitch) - ahead * Math.sin(pitch),
      -ahead * Math.cos(pitch) - dy * Math.sin(pitch),
    ];
    const { pan, filter } = bus;
    if (pan.positionX)
      [pan.positionX, pan.positionY, pan.positionZ].forEach((a, i) =>
        a.setTargetAtTime(values[i], c.currentTime, 0.028)
      );
    else pan.setPosition(...values);
    filter.frequency.setTargetAtTime(
      blocked
        ? 625
        : bus.until === Infinity
          ? 590 + 5800 / (1 + 0.21 * distance(p, q) ** 2)
          : Math.max(1700, 13200 / (1 + 0.08 * distance(p, q))),
      c.currentTime,
      0.047
    );
    return blocked;
  }
  ambient(p, level, power, stage, time, fx = {}) {
    const c = this.ctx;
    if (!c) return;
    this.listener = p;
    this.level = level;
    if (time >= this.lastMix && time - this.lastMix < 0.05) return;
    this.lastMix = time;
    const room = level.zone?.(p.x, p.z)?.acoustic;
    const wet =
      {
        atrium: 0.58,
        fold: 0.39,
        service: 0.14,
        reservoir: 0.49,
        annex: 0.32,
        colonnade: 0.72,
        gallery: 0.53,
        waiting: 0.174,
        bypass: 0.14,
        records: 0.38,
        reception: 0.3,
      }[room] ?? 0.225;
    this.wet.gain.setTargetAtTime(wet, c.currentTime, 0.55);
    const local = level.lights
      .filter((l) => l.p > 0.1 && distance(l, p) < 9)
      .sort((a, b) => distance(a, p) - distance(b, p))
      .slice(0, 4);
    if (fx.stray && distance(p, fx.stray) < 11) {
      local.unshift(fx.stray);
      local.length = Math.min(4, local.length);
    }
    // Keep ownership stable when two lights trade places by distance.
    for (const bus of this.voices) if (!local.includes(bus.point)) bus.point = null;
    for (const q of local)
      if (!this.voices.some((b) => b.point === q)) this.voices.find((b) => !b.point).point = q;
    const gain = fx.silent
      ? 0
      : power * (stage >= 4 ? 0.14 : room === 'fold' && stage < 2 ? 0.23 : 1);
    let sum = 0;
    for (const bus of this.spatial) {
      if (bus.until < c.currentTime) {
        for (const node of [bus.input, bus.filter, bus.pan, bus.send]) node.disconnect();
        this.spatial.delete(bus);
        continue;
      }
      const q = bus.point;
      const blocked = q && this.place(bus, p, level);
      if (bus.until !== Infinity) continue;
      let strength = 0;
      if (q) {
        this.tune(bus, q.voice ?? 0);
        const dist = distance(q, p);
        strength = Math.min(1.2, q.p) * (blocked ? 0.14 : 1) * Math.max(0, 1 - dist / 9);
        if (q === fx.stray) strength = (blocked ? 1.52 : 2.17) * Math.max(0, 1 - dist / 11);
        if (fx.fault && q.x === fx.fault[0] && q.z === fx.fault[1]) strength *= 1 - fx.fault[2];
        if (fx.drift?.[3] === 1)
          strength *=
            1 -
            fx.drift[2] * clamp((8 - Math.hypot(q.x - fx.drift[0], q.z - fx.drift[1])) / 4, 0, 1);
        if (fx.wave) {
          const [x, z, r, amount] = fx.wave;
          const delta = r - Math.hypot(q.x - x, q.z - z);
          if (delta > 0 && delta < 9) strength *= 1 - 0.97 * amount;
        }
        sum += strength;
      }
      bus.input.gain.setTargetAtTime(strength * gain, c.currentTime, 0.052);
    }
    this.lamps.gain.setTargetAtTime(
      (0.27 + Math.min(0.33, sum * 0.19)) * gain,
      c.currentTime,
      0.091
    );
  }
  sound(freq, end, duration, amp, pan = 0, delay = 0, attack = 0.008, kind = 'sine', air = 0.65) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const out = c.createGain(),
      spatial = typeof pan === 'object';
    let src;
    if (kind === 'noise') {
      src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = end;
      src.connect(filter);
      filter.connect(out);
    } else {
      src = c.createOscillator();
      src.type = kind;
      src.frequency.setValueAtTime(freq, t);
      src.frequency.exponentialRampToValueAtTime(end, t + duration);
      src.connect(out);
    }
    out.gain.setValueAtTime(0.00001, t);
    out.gain.linearRampToValueAtTime(amp, t + attack);
    out.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    if (spatial) out.connect(pan.input);
    else {
      const st = c.createStereoPanner(),
        fx = c.createGain();
      st.pan.value = pan;
      out.connect(st);
      st.connect(this.master);
      fx.gain.value = air;
      st.connect(fx);
      fx.connect(this.room);
    }
    if (kind === 'noise') src.start(t, Math.random() * 0.4);
    else src.start(t);
    src.stop(t + duration + 0.01);
  }
  walk(run, pan, wet = false, crouch = 0) {
    const gain = 1 - 0.71 * crouch;
    if (wet) {
      const offset = Math.random() * 0.06;
      this.sound(690, 1.3, 0.28, 0.078 * gain, pan, 0.018, 0.02, 'noise', 0.8);
      this.sound(1840, 2.1, 0.19, 0.037 * gain, pan, 0.11 + offset, 0.025, 'noise', 0.7);
      this.sound(316, 144, 0.099, 0.016 * gain, pan, 0.13 + offset, 0.024);
    }
    const power = (run ? 1.73 : 1.29) * gain;
    this.sound(95 + Math.random() * 14, 44, 0.26, 0.061 * power, pan);
    this.sound(355 + Math.random() * 185, 0.61, 0.26, 0.072 * power, pan, 0, 0.026, 'noise');
    this.sound(1430, 0.68, 0.21, 0.019 * power, pan, 0.063, 0.034, 'noise');
  }
  scrape(point) {
    const bus = this.emitter(point, 3.54);
    for (const [t, hz, len] of [
      [0, 615, 0.52],
      [0.53, 800, 0.44],
      [1.17, 386, 1.97],
    ]) {
      this.sound(hz, 4, len, 0.18, bus, t, 0.092, 'noise');
      this.sound(hz * 2.7, 1.4, len * 0.76, 0.062, bus, t + 0.036, 0.132, 'noise');
      this.sound(hz * 0.31, 2.1, len, 0.24, bus, t, 0.13, 'noise');
    }
  }
  whisper(point) {
    const bus = this.emitter(point, 3.76);
    for (const [time, a, b, d] of [
      [0, 590, 1790, 0.36],
      [0.31, 346, 1410, 0.66],
      [1.25, 722, 2140, 0.32],
      [1.56, 405, 1260, 1.42],
    ]) {
      this.sound(a, 5, d, 0.145, bus, time, 0.086, 'noise');
      this.sound(b, 6, d, 0.065, bus, time, 0.052, 'noise');
      this.sound(3790, 1.7, d * 0.64, 0.049, bus, time + 0.11, 0.13, 'noise');
    }
  }
  steps(pan, n) {
    if (typeof pan === 'object') pan = this.emitter(pan, n * 0.55 + 0.6);
    for (let i = 0; i < n; i++) {
      const time = i * 0.495 + Math.random() * 0.042,
        v = 0.034 + i * 0.006;
      this.sound(158, 58, 0.47, v, pan, time, 0.017, 'sine', 2.4);
      this.sound(540, 1, 0.41, v, pan, time, 0.023, 'noise', 2.7);
    }
  }
  ring(d, point, blocked) {
    const pan = this.emitter(point, 1.1);
    const v = (0.019 + 0.057 / (1 + d * 0.14)) * (blocked ? 0.73 : 1);
    for (const delay of [0, 0.38])
      for (let n = 0; n < 5; n++) {
        const time = delay + n * 0.046;
        this.sound(820, 818, 0.22, v, pan, time, 0.006, 'sine', 1.45);
        this.sound(1169, 1161, 0.18, v * 0.52, pan, time);
        this.sound(2330, 2310, 0.186, v * (blocked ? 0.09 : 0.31), pan, time);
      }
  }
  answer(i) {
    this.click(true);
    this.static(0.19);
    for (let j = 0; j <= i; j++)
      this.sound(431, 428, 0.41, 0.035, 0, 0.26 + j * 0.26, 0.025, 'triangle');
    this.sound(285, 117, 1.9, 0.021, 0, 0.47, 0.3, 'triangle', 2);
    this.sound(1820, 1.4, 1.46, 0.047, -0.13, 0.53, 0.2, 'noise');
  }
  click(on) {
    this.sound(on ? 960 : 630, 0.71, 0.12, 0.126, 0, 0, 0.004, 'noise');
    this.sound(313, 145, 0.13, 0.057, 0, 0.01);
  }
  cabinet(point, metal, opening) {
    const bus = this.emitter(point, 1.3);
    const duration = metal ? 0.375 : 0.22;
    this.sound(metal ? 1390 : 665, 1.6, duration, 0.066, bus, 0, 0.048, 'noise');
    if (metal)
      for (let i = 0; i < 6; i++)
        this.sound(1120 + i * 43, 2.1, 0.063, 0.029, bus, 0.05 * i, 0.004, 'noise');
    this.sound(opening ? 202 : 129, 73, 0.23, 0.073, bus, duration - 0.05);
    this.sound(525, 2.1, 0.129, 0.084, bus, duration, 0.002, 'noise');
  }
  wind(point) {
    const bus = this.emitter(point, 2.3);
    for (let i = 0; i < 5; i++) {
      const at = 0.047 * i + 0.018 * i * i;
      this.sound(2220, 0.91, 0.085, 0.081, bus, at, 0.002, 'noise');
      this.sound(680 + i * 58, 213, 0.073, 0.035, bus, at + 0.013, 0.002, 'triangle');
    }
    this.sound(170, 69, 1.15, 0.048, bus, 0.71, 0.033);
  }
  bell(point) {
    const pan = this.emitter(point, 2.4);
    for (const [f, v] of [
      [928, 0.085],
      [1667, 0.022],
      [2441, 0.024],
      [3107, 0.016],
    ])
      this.sound(f, f * 0.999, 0.27, v * 0.75, pan, 0, 0.002);
    this.sound(402, 100, 0.07, 0.07, pan);
    this.sound(1840, 0.8, 0.105, 0.146, pan, 0, 0.001, 'noise');
    this.sound(820, 1.7, 0.09, 0.11, pan, 0.145, 0.003, 'noise');
  }
  paper() {
    this.sound(2550, 1, 0.36, 0.056, 0, 0, 0.058, 'noise');
  }
  static(v) {
    this.sound(2100, 0.5, 0.49, v * 0.4, 0.04, 0.02, 0.025, 'noise');
  }
  buzz(lamp) {
    this.sound(1730, 2.6, 0.23, 0.075, this.emitter(lamp, 0.6), 0, 0.005, 'noise');
  }
  drip(point) {
    const pan = this.emitter(point, 1.84);
    this.sound(1210, 680, 0.093, 0.027, pan, 0, 0.002, 'sine', 1.8);
    this.sound(660, 794, 0.57, 0.018, pan, 0.028, 0.052, 'sine', 2.4);
    this.sound(982, 516, 0.13, 0.017, pan, 1.22, 0.004);
  }
  receiver(point) {
    const pan = this.emitter(point, 1.58);
    this.sound(780, 0.84, 0.16, 0.29, pan, 0, 0.002, 'noise');
    this.sound(2450, 1.43, 0.93, 0.091, pan, 0.04, 0.05, 'noise');
    this.sound(533, 2.1, 0.64, 0.132, pan, 0.216, 0.093, 'noise');
    this.sound(1480, 0.56, 0.11, 0.26, pan, 0.711, 0.002, 'noise');
  }
  distant(pan) {
    if (typeof pan === 'object') pan = this.emitter(pan, 2.8);
    this.sound(182, 0.88, 1.94, 0.165, pan, 0.08, 0.23, 'noise', 2.45);
    this.sound(1243, 2.2, 0.43, 0.04, pan, 0.38, 0.07, 'noise', 1.52);
    this.sound(324, 1.6, 0.48, 0.19, pan, 1.07, 0.004, 'noise', 1.7);
  }
  knock(pan) {
    if (typeof pan === 'object') pan = this.emitter(pan, 1.5);
    for (const delay of [0, 0.181]) {
      this.sound(131, 44, 0.79, 0.184, pan, delay, 0.005, 'sine', 2.35);
      this.sound(610, 0.57, 0.45, 0.121, pan, delay, 0.002, 'noise', 2.87);
    }
  }
  unlock() {
    this.sound(754, 517, 0.51, 0.027, 0.69, 0, 0.026, 'triangle');
    this.knock(0.6);
  }
  door() {
    this.click(false);
    this.sound(269, 63, 1.05, 0.05, -0.27, 0.1, 0.125, 'triangle', 1.8);
    this.sound(117, 43, 0.74, 0.24, 0.1, 0.52, 0.014, 'sine', 2);
    this.sound(372, 0.5, 0.54, 0.2, 0.1, 0.52, 0.017, 'noise');
  }
}
