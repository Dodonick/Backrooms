import { Survey } from './survey.js?v=0.7.0';
import { Anomalies } from './anomalies.js?v=0.7.0';
import { Simulation } from './simulation.js?v=0.7.0';
import { clear, distance, rectDistanceSq } from './math.js?v=0.7.0';

import { Inventory } from './inventory.js?v=0.7.0';
import { NightShift } from './nightshift.js?v=0.7.0';
import { calls as messages } from './evidence.js?v=0.7.0';
import { leave } from './transitions.js?v=0.7.0';
export class LobbyRun extends Simulation {
  constructor(level, audio) {
    super(level, audio);
    this.anomalies = new Anomalies((Math.random() * 4294967296) >>> 0);
    this.checkpoint = { ...level.spawn };
    this.nextRing = 1.55;
    this.nextScare = 16 + this.anomalies.rnd() * 9;
    this.silenceUntil = 0;
    this.wave = null;
    this.loops = 0;
    this.watcher = this.codeRead = this.connected = this.lampHeard = false;
    this.survey = new Survey(this.nav);
    this.survey.visit(this.player);
    this.bag = new Inventory(level.items);
    this.bag.collect('torch');
    this.field = new NightShift(this);
    this.objects = [
      ...level.sites,
      ...level.targets,
      ...level.notes,
      level.bell,
      level.plate,
      ...level.switches,
    ];
    this.correct = level.switches.find((o) => o.code === level.plate.code);
  }
  goal() {
    return this.level.objective(this);
  }
  saveProgress() {
    return {
      stage: this.stage,
      loops: this.loops,
      layout: 4,
      field: this.field.save(),
      passage: this.nav.passage,
      passageQueued: !!this.passageQueued,
      visitedThird: !!this.visitedThird,
      checkpoint: this.checkpoint,
      horror: this.anomalies.save(this),
      codeRead: this.codeRead,
      connected: this.connected,
      lampHeard: this.lampHeard,
      answeredBell: !!this.answeredBell,
      radioUsed: !!this.anomalies.radioUsed,
      crossed: !!this.anomalies.crossed,
      seenUpper: !!this.anomalies.seenUpper,
      explored: this.survey.save(),
      watcher: this.watcher,
      notes: [...this.seen].map((note) => this.level.notes.indexOf(note)),
    };
  }
  restoreProgress(state) {
    this.stage = state.stage;
    this.codeRead = state.codeRead === true || this.stage >= 2;
    this.connected = (state.connected === true && this.codeRead) || this.stage >= 2;
    this.lampHeard = state.lampHeard === true;
    this.answeredBell = state.answeredBell === true;
    this.anomalies.radioUsed = state.radioUsed === true;
    this.anomalies.crossed = state.crossed === true;
    this.anomalies.seenUpper = state.seenUpper === true;
    this.nav.rebuild(this.stage >= 2, state.passage === true);
    this.field.restore(state.field);
    this.passageQueued = state.passageQueued === true && !this.nav.passage;
    this.visitedThird = state.visitedThird === true;
    const cp = state.checkpoint ?? this.player;
    if (
      [cp.x, cp.z, cp.yaw, cp.pitch].every(Number.isFinite) &&
      this.level.rooms.some((w) => rectDistanceSq(cp.x, cp.z, w) === 0) &&
      (this.nav.passage ||
        !['passage', 'inverted'].includes(this.level.zone(cp.x, cp.z).acoustic)) &&
      this.nav.closest(cp) >= 0 &&
      this.nav.collision.every((w) => rectDistanceSq(cp.x, cp.z, w) >= 0.31 ** 2)
    )
      this.remember(cp);
    this.anomalies.restore(this, state.horror);
    this.survey.restore(state.explored);
    this.survey.visit(this.player);
    this.loops = state.loops;
    this.watcher = this.stage === 2 && state.watcher === true;
    this.nextRing = this.clock + 1.25;
    for (const i of state.notes) this.bag.collect('note' + i);
    for (let i = 0; i < Math.min(this.stage, 3); i++) this.bag.collect('call' + i);
    if (this.codeRead) this.bag.collect('line');
    this.seen = new Set(state.notes.map((i) => this.level.notes[i]).filter(Boolean));
  }
  nearby() {
    if (this.state !== 'play') return null;
    const p = this.player;
    let best = null,
      score = -1;
    for (const o of this.objects) {
      if ((this.stage < 4 && o.kind === 'exit') || (this.stage === 4 && o.kind === 'phone'))
        continue;
      if (o.kind === 'plate' && (this.stage !== 1 || this.codeRead)) continue;
      if (o.kind === 'switch' && (this.stage !== 1 || this.connected)) continue;
      const x = o.x - p.x,
        z = o.z - p.z,
        d = Math.hypot(x, z);
      const blocks = o.kind === 'bell' ? this.level.walls : this.nav.walls;
      if (
        d < 0.001 ||
        d > (o.kind === 'site' ? 2.13 : 2.42) ||
        x * o.nx + z * o.nz > 0 ||
        !clear(blocks, p, o)
      )
        continue;
      const dot = (Math.sin(p.yaw) * x + Math.cos(p.yaw) * z) / d;
      if (dot < (d < 1 ? 0.48 : 0.76) || Math.abs(p.pitch) > 1.24) continue;
      if (
        o.kind === 'site' &&
        Math.abs(p.pitch - Math.atan2(o.h - 1.59 + 0.53 * this.lower, d)) > 1.26
      )
        continue;
      if (score < dot) {
        best = o;
        score = dot;
      }
    }
    return best;
  }
  remember({ x, z, yaw, pitch }) {
    this.checkpoint = { x, z, yaw, pitch };
  }
  caught() {
    this.state = 'caught';
    this.transition = 0;
    this.player.vx = this.player.vz = 0;
    this.audio.knock(-0.12);
    this.silenceUntil = this.clock + 3.8;
  }
  interact() {
    const goal = this.goal();
    this.useObject();
    if (goal !== this.goal()) {
      this.remember(this.player);
      if (this.anomalies.actor.active) this.anomalies.actor.retreat(this);
    }
  }
  useObject() {
    const o = this.nearby();
    if (!o) return;
    this.anomalies.noise(this, o, o.kind === 'bell' ? 'bell' : 'use');
    if (o.kind === 'site') return this.field.use(o);
    if (o.kind === 'bell') {
      if (this.bellUntil > this.clock) return;
      this.bellUntil = this.clock + 2;
      this.audio.bell(o);
      if (!this.answeredBell) {
        this.answeredBell = true;
        this.later(2.74, () => this.audio.bell({ x: 58.3, z: 8.1, h: 0.79 }));
      }
      return;
    }
    if (o.kind === 'note') {
      this.seen.add(o);
      this.bag.collect('note' + this.level.notes.indexOf(o));
      this.audio.paper();
      this.say('„' + o.caption + '“', 5);
      return;
    }
    if (o.kind === 'plate' || o.kind === 'switch') {
      if (o.kind === 'plate') {
        this.codeRead = true;
        this.bag.collect('line');
        this.audio.paper();
        this.say('Durchwahl ' + o.code + '. Durch beide Wartezimmer zur Schaltwand.', 6);
      } else if (!this.codeRead || o !== this.correct) {
        this.audio.click(false);
        this.say(
          !this.codeRead ? 'Die Nummer steht am Empfang.' : 'Besetzt. Versuch es noch einmal.',
          2.4
        );
        return;
      } else {
        this.connected = true;
        this.audio.unlock();
        this.nextRing = this.clock + 0.7;
        this.say('Leitung ' + o.code + ' frei. Durch das Archiv zurück zum Telefon.', 5);
      }
      this.hint = 0;
      this.nav.seek(this.goal());
      return;
    }
    if (o.stage === 1 && this.stage === 1 && !this.connected) {
      this.audio.click(false);
      this.say(this.goal().caption + '.', 4);
      return;
    }
    if (o.stage !== this.stage) {
      this.audio.click(false);
      this.say(o.kind === 'phone' ? 'Die Leitung ist tot.' : 'Die Tür ist verschlossen.', 2.6);
      return;
    }
    this.nextScare = Math.max(this.nextScare, this.clock + 13);
    this.hint = 0;
    this.notice = '';
    if (this.stage < 3) {
      this.bag.collect('call' + this.stage);
      this.audio.answer(this.stage);
      this.pulse = 0;
      this.say(messages[this.stage], 5.4);
      this.stage++;
      if (this.stage === 2) {
        this.nav.rebuild(true, this.nav.passage);
        this.anomalies.onReturn(this);
        this.audio.unlock();
      }
      this.nav.seek(this.goal());
      this.nextRing = this.clock + 5.1;
      this.later(1.45, () => {
        this.burst = 0.34;
        this.dip = 0.36;
      });
      if (this.stage === 1) this.later(7, () => this.audio.steps({ x: -6, z: 8.1, h: 0.2 }, 4));
      if (this.stage === 2)
        this.later(2.6, () => {
          this.audio.knock({ x: 52.8, z: 7.8, h: 2.3 });
          this.wave = [52.8, 7.8, 0, 1];
          this.dip = 0.87;
        });
      if (this.stage === 3) this.later(3.2, () => this.audio.unlock());
    } else {
      if (this.stage === 4) return leave(this, 'line');
      this.state = 'return';
      this.transition = 0;
      this.player.vx = this.player.vz = 0;
      this.audio.door();
    }
  }
  transitionTick(dt) {
    const p = this.player,
      level = this.level;
    if (this.state === 'caught') {
      this.transition += dt;
      this.fade = Math.max(0, 1 - this.transition * 3.4);
      if (this.transition > 1.45) {
        Object.assign(p, this.checkpoint, { vx: 0, vz: 0 });
        this.anomalies.actor.clear();
        this.anomalies.depart(this);
        this.watcher = false;
        this.battery = Math.max(0.4, this.battery);
        this.nextRing = this.clock + 4.4;
        this.nav.seek(this.goal());
        this.state = 'play';
        this.say('Aufnahme unterbrochen. Zurück am letzten Kontrollpunkt.', 4);
      }
      return;
    }
    if (this.state === 'return' || this.state === 'leaving') {
      this.transition += dt;
      const clock = this.exitId === 'clock';
      this.fade = Math.max(0, 1 - this.transition * (clock ? 1.42 : 2.3));
      if (this.transition > (clock ? 2.36 : 1.3)) {
        if (this.state === 'return') {
          this.stage = 4;
          this.anomalies.actor.clear();
          this.remember(level.spawn);
          this.nav.seek(this.goal());
          Object.assign(p, level.spawn);
          this.state = 'play';
          this.torch = false;
          this.burst = 0.84;
          this.flash = 0;
          this.watcher = false;
          this.audio.knock(-0.4);
          this.later(1.4, () => this.say('Hier hing das erste Telefon.', 3));
        } else this.state = 'ended';
      }
      return;
    }
  }
  revealPassage() {
    if (this.nav.passage) return;
    const p = this.player;
    // Keep both jambs out of view, even with a wide field of view.
    if (
      [-2.54, -1.8, -1.06].some((x) => {
        const z = 21.4;
        const front = (x - p.x) * Math.sin(p.yaw) + (z - p.z) * Math.cos(p.yaw);
        return front > -2 && clear(this.level.walls, p, { x, z });
      })
    )
      return;
    this.passageQueued = false;
    this.nav.rebuild(this.stage >= 2, true);
    this.nav.seek(this.goal());
    this.survey.last = -1;
  }
  levelTick(dt, x, z) {
    const p = this.player,
      level = this.level,
      t = this.clock;
    this.field.update(dt);
    this.anomalies.tick(this, dt);
    if (this.state !== 'play') return;
    if (this.passageQueued && !(this.probeAt > t)) {
      this.probeAt = t + 0.18;
      this.revealPassage();
    }
    // Guide the outward trip past the raised window. If the player takes
    // either ramp independently, follow their route instead of sending them back.
    if (this.stage === 2) {
      const via = p.x < -12 && p.x > -39 && p.z < 76.8 ? level.windowGuide : this.goal();
      if (this.nav.goal !== via) this.nav.seek(via);
    }
    // Folding only triggers on forward crossings. Retreat remains possible.
    const loop = level.loop;
    if (
      this.stage === 2 &&
      this.loops < loop.count &&
      level.zone(p.x, p.z).acoustic === 'fold' &&
      z < loop.start &&
      p.z >= loop.start
    ) {
      this.nextScare = t + 17;
      this.loops++;
      p.z -= loop.start - loop.end;
      this.burst = 0.64;
      this.dip = 0.86;
      if (this.loops === 1) this.audio.steps(0.35, 6);
      if (this.loops === 2) {
        this.watcher = !this.anomalies.actor.active;
        this.audio.static(0.24);
      }
    }
    if (this.watcher && (p.z > 46.5 || p.z < 26)) {
      this.watcher = false;
      this.anomalies.actor.leaveScene(this, { x: 3, z: 54.1, yaw: 0, apparition: true });
      this.black = 0.37;
      this.burst = 0.8;
      this.audio.knock(-0.7);
    }
    this.survey.visit(p);
    if (
      t >= this.nextRing &&
      this.stage < 3 &&
      !this.anomalies.actor.active &&
      t >= this.silenceUntil
    ) {
      this.pulse = 1;
      const g = level.targets[this.stage];
      this.audio.ring(distance(p, g), g, !clear(level.walls, p, g));
      this.nextRing = t + (distance(p, g) > 24 ? 10.2 : 5.85) + this.random() * 1.25;
    }
  }
}
