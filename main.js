import { fieldbook } from './fieldbook.js?v=0.7.0';
import { trial } from './trials.js?v=0.7.0';
import { destination } from './catalog.js?v=0.7.0';
import { horror, labels } from './horror.js?v=0.7.0';
import { Resolution } from './resolution.js?v=0.7.0';
import { LevelHost } from './level-host.js?v=0.7.0';
import { Sound } from './sound.js?v=0.7.0';
import { controls } from './controls.js?v=0.7.0';
import { clamp } from './math.js?v=0.7.0';
import { archiveRun, openProfile, restorable, restore, snapshot } from './profile.js?v=0.7.0';
import { Menu, $, toast, padReadout, bindSettings } from './menu.js?v=0.7.0';
import { timer, battery, hud, Meter } from './hud.js?v=0.7.0';

const seedParam = new URLSearchParams(location.search).get('seed');
const seed = /^[0-9]{1,9}$/.test(seedParam) ? Number(seedParam) : undefined;
const canvas = $('world'),
  host = new LevelHost(canvas),
  audio = new Sound(),
  menu = new Menu();
let storage;
try {
  storage = window.localStorage;
} catch {
  storage = null;
}
const profile = openProfile(
  storage,
  new URL('.', location.href).pathname + (seed === undefined ? '' : '#' + seed)
);
const config = profile.data.settings;
let original = null;
let run = null,
  previous = 'menu',
  now = 0,
  lastDraw = 0,
  lastSave = 0;
const resolution = new Resolution();
const meter = new Meter();
let warned = false,
  contextLost = false;
const playing = () => menu.mode === 'play';
function persist() {
  const ok = profile.write();
  if (!ok && !warned) {
    warned = true;
    toast('Speicher gesperrt. Diese Sitzung bleibt nur im Arbeitsspeicher.');
  }
  return ok;
}
function save() {
  if (!run || original || run.state !== 'play') return;
  archiveRun(profile.data, run);
  profile.data.save = snapshot(run);
  lastSave = run.clock;
  persist();
}
bindSettings(config, (key) => {
  if (['quality', 'scale', 'autoScale'].includes(key)) resolution.reset();
  if (key === 'volume') audio.volume(config.volume);
  lastDraw = 0;
  persist();
});

for (const group of ['visits', 'effects']) {
  const names = Object.keys(horror[group]);
  if (group === 'visits') names.push('alert', 'chase', 'retreat');
  else names.push('passage');
  for (const name of names) {
    const button = document.createElement('button');
    button.dataset.act = 'probe-' + name;
    button.textContent = labels[name];
    $(group).append(button);
  }
}
const pages = fieldbook({
  profile,
  host,
  menu,
  current: () => run,
  show,
  resume,
  save,
  isTrial: () => !!original,
});
function show(name) {
  $('undoTrial').disabled = !original;
  if (name === 'menu') original = null;
  if (name === 'lab') $('labInfo').textContent = run.anomalies.readout(run, true);
  if (name === 'pause') {
    $('devEntry').hidden = !config.developer;
    $('pause').querySelector('[data-act=quit]').lastChild.textContent = original
      ? 'Testkopie verlassen'
      : 'Zum Hauptmenü';
  }

  if (name === 'menu') {
    const canContinue = restorable(host.level, profile.data.save);
    $('menu').querySelector('[data-act=load]').hidden = !canContinue;
    const button = $('menu').querySelector('[data-act=start]');
    button.classList.toggle('primary', !canContinue);
    button.lastChild.textContent = canContinue ? 'Neues Spiel' : 'Spiel starten';
    $('time').textContent = '00:00:00';
    battery(1);
  }
  meter.reset();
  menu.show(name);
  if (name !== 'play') {
    input.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    audio.pause();
    $('soundGate').hidden = true;
  }
  if (name === 'menu' || name === 'end') audio.dispose();
  if (name === 'pause') {
    save();
    $('objective').textContent = (original ? 'TESTKOPIE  /  ' : '') + run.goal().caption + '.';
  }
  if (name === 'quit')
    $('quitText').textContent = original
      ? 'Die Testkopie wird verworfen. Dein regulärer Stand bleibt im Hauptmenü.'
      : warned
        ? 'Der Durchlauf bleibt bis zum Schließen dieser Seite verfügbar.'
        : 'Du kannst die Aufnahme später im Hauptmenü fortsetzen.';
  if (name === 'end') {
    const next = destination(run);
    if (!original) {
      // Resume at the last threshold. Snapshot serializes the stable world and
      // position only, never the transient fade or the 'ended' simulation state.
      profile.data.save = snapshot(run);
      archiveRun(profile.data, run);
      if (!profile.data.completed.includes(run.level.id)) profile.data.completed.push(run.level.id);
      if (!profile.data.endings.includes(run.exitId)) profile.data.endings.push(run.exitId);
      if (next?.playable && !profile.data.unlocked.includes(next.entry.id))
        profile.data.unlocked.push(next.entry.id);
      persist();
    }
    $('end').querySelector('[data-act=load]').hidden = !!original;
    $('end').querySelector('[data-act=start]').hidden = !!original;
    $('end').querySelector('h2').textContent = next?.route.title ?? 'Kein Signal';
    $('endingText').textContent = next?.route.epilogue ?? '';
    $('endingTag').textContent = original
      ? 'TESTKOPIE · SPIELSTAND UNVERÄNDERT'
      : 'LEVEL 0 · VORLÄUFIGES ENDE';
    $('stats').textContent =
      timer(run.clock) +
      '  /  ' +
      Math.round(run.distance) +
      ' m  /  Notizen ' +
      run.seen.size +
      ' von ' +
      run.level.notes.length;
  }
  lastDraw = 0;
}
function resume() {
  show('play');
  now = 0;
  try {
    audio.start(config.volume);
  } catch (error) {
    console.warn('Audio konnte nicht starten', error);
    audio.dispose();
    toast('Ton konnte nicht gestartet werden.');
  }
  if (input.device() === 'keys' && canvas.requestPointerLock) {
    try {
      canvas.requestPointerLock()?.catch(() => {});
    } catch {}
  }
}
function start(load) {
  original = null;
  run = new host.level.Session(host.level, audio);
  if (load && !restore(run, profile.data.save)) {
    run = null;
    show('menu');
    toast('Spielstand passt nicht zu dieser Version.');
    return;
  }
  save();
  resume();
}
function action(name) {
  if (menu.mode === 'boot' || contextLost) return;
  if (name === 'escape') {
    if (playing()) name = 'pause';
    else if (menu.mode === 'pause') name = 'resume';
    else if (menu.mode === 'quit') name = 'pause';
    else if (menu.mode === 'restart' || menu.mode === 'end') name = 'home';
    else name = 'back';
  }
  if (pages(name)) return;
  if (menu.mode === 'lab' && config.developer && name.startsWith('try-')) {
    const id = name.slice(4);
    if (id === 'stop' && original) {
      run = original;
      original = null;
      show('pause');
      return;
    }
    const copy = trial(run, id);
    if (!copy) {
      toast('Test zurzeit nicht verfügbar.');
      return;
    }
    original ??= run;
    run = copy;
    resume();
    toast(
      id === 'restore'
        ? 'Testkopie aus der Sicherung gelesen.'
        : 'Testkopie aktiv. Im Testlabor beenden.'
    );
    return;
  }
  if (name === 'lab' && config.developer && run) {
    show('lab');
    return;
  }
  if (menu.mode === 'lab' && name === 'back') {
    show('pause');
    return;
  }
  if (menu.mode === 'lab' && name.startsWith('probe-') && config.developer) {
    const id = name.slice(6);
    if (config.gentle && ['outage', 'tint', 'shadow', 'switch'].includes(id)) {
      toast('Für diesen Test „Lichtflackern reduzieren“ ausschalten.');
      return;
    }
    resume();
    const d = run.anomalies;
    if (id === 'passage') {
      d.play(run, id, true);
      toast(
        run.nav.passage
          ? 'Links vom langen Gang ist die Tür verschwunden.'
          : 'Geh außer Sicht der Doppeltür links vom langen Gang.'
      );
    } else if (!d.play(run, id, true)) {
      toast(
        id === 'chair'
          ? 'Stuhl aktiv oder keine freie Decke. Im Startraum erneut versuchen.'
          : id === 'retreat'
            ? 'Keine aktive Begegnung.'
            : d.actor.active
              ? 'Erst die Bewegung abwarten oder Rückzug wählen.'
              : 'Kein sicherer Auftritt. Geh in einen offeneren Raum.'
      );
    }
    return;
  }
  if (
    name === 'start' &&
    (menu.mode === 'menu' || (menu.mode === 'end' && original)) &&
    restorable(host.level, profile.data.save)
  )
    show('restart');
  else if (['start', 'fresh', 'load'].includes(name)) start(name === 'load');
  else if (name === 'resume' && run) resume();
  else if (name === 'pause' && run) show('pause');
  else if (name === 'quit') show('quit');
  else if (['settings', 'help', 'pad'].includes(name)) {
    previous = menu.mode;
    show(name);
  } else if (name === 'back' && ['settings', 'help', 'pad'].includes(menu.mode)) show(previous);
  else if (name === 'home') {
    run = null;
    show('menu');
  } else if (playing()) {
    if (name === 'torch') run.toggleTorch();
    if (name === 'use') {
      run.interact();
      save();
    }
    if (name === 'guide') run.hint = run.hint > 0 ? 0 : 9;
    if (name === 'center') run.player.pitch = 0;
  }
}
const input = controls(canvas, config, {
  testing: () => menu.testing,
  stopTest: () => {
    menu.testing = false;
  },
  action,
  playing,
  mode: () => menu.mode,
  menu: (cmd) => menu.move(cmd),
  deviceChange: () => menu.focus(),
  unlock: () => {
    if (playing()) audio.resumeContext();
  },
  disconnect: () => toast('Controller getrennt. Zum Wechseln tippen oder eine Taste drücken.'),
  padInfo: (pads) => {
    if (menu.mode === 'pad') padReadout(pads);
  },
  turn: (x, y) => run.look(x, y),
  look: (dx, dy, finger) => {
    const scale =
      (config.sensitivity / 100) * (finger ? 3.2 / Math.min(innerWidth, innerHeight) : 0.00255);
    run.look(dx * scale, dy * scale);
  },
});
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-act]');
  if (button) action(button.dataset.act);
});
$('testKeys').onclick = () => {
  menu.testing = !menu.testing;
};
$('soundGate').onclick = () => audio.resumeContext();
function simulate(dt, axes) {
  const previousStage = run.stage,
    wasCaught = run.state === 'caught';
  run.gentle = config.gentle;
  const director = run.anomalies;
  const rate = config.developer ? config.eventRate / 100 : 1;
  if (rate !== director.rate) {
    if (rate > 0)
      run.nextScare =
        run.clock + (Math.max(3, run.nextScare - run.clock) * (director.rate || 1)) / rate;
    director.rate = rate;
  }
  $('devMeter').hidden = !config.developer;
  if (config.developer && !(director.sampleAt > run.clock)) {
    director.sampleAt = run.clock + 0.2;
    $('devMeter').textContent = director.readout(run);
  }
  let left = dt;
  while (left > 0.000001) {
    const step = Math.min(left, 1 / 60);
    run.tick(step, axes);
    left -= step;
  }
  if (run.state === 'ended') {
    show('end');
    return;
  }
  if (
    (wasCaught && run.state === 'play') ||
    run.stage !== previousStage ||
    run.clock - lastSave >= 5
  )
    save();
  hud(run, input.device(), config);
  $('soundGate').hidden = !audio.ctx || audio.ctx.state === 'running' || config.volume === 0;
}
function draw(t) {
  let cam, fx;
  if (run) {
    cam = run.camera(config);
    fx = {
      clock: run.clock,
      stage: run.stage,
      wave: config.gentle ? null : run.wave,
      shade: run.shade,
      upper: run.upper,
      crossing: run.anomalies.actor.pose ?? run.crossing,
      passage: run.nav.passage,
      shift: run.field?.anim,
      key: run.bag?.has('key'),
      tape: run.bag?.has('tapeB'),
      wound: run.field?.wound,
      chair: run.chair,
      drift: config.gentle ? null : run.drift,
      connectedLine: run.connected ? run.level.plate.code : -1,
      exposure: config.gentle ? 1 : run.exposure,
      flash: run.flash,
      failure: run.failure,
      fade: run.fade,
      watcher: run.watcher,
      fault: run.fault,
      pulse: run.pulse,
      burst: (run.burst * config.film) / 100,
    };
    if (config.gentle) {
      fx.failure = 1;
      fx.fault = [0, 0, 0];
      fx.burst = 0;
    }
  } else {
    const k = (Math.sin(t * 0.078) * config.bob) / 100;
    cam = {
      x: 1 + 0.075 * k,
      y: 1.55,
      z: 3.8,
      yaw: -0.81 + 0.022 * k,
      pitch: 0.052 + (0.005 * Math.cos(t * 0.14) * config.bob) / 100,
      roll: -0.009,
      fov: 1.13,
    };
    cam.yaw += Math.max(0, 1.58 - innerWidth / innerHeight) * 0.265;
    fx = {
      stage: 0,
      clock: t,
      flash: 0,
      burst: 0,
      fade: 1,
      failure: 0.93,
      pulse: 0.5 + 0.5 * Math.sin(t * 2),
      fault: [
        0,
        7.8,
        config.gentle
          ? 0
          : 0.012 + 0.025 * Math.sin(t * 7) + 0.09 * Math.pow(Math.max(0, Math.sin(t * 1.08)), 63),
      ],
    };
  }
  host.view.draw(cam, fx, config, resolution.factor);
}
function frame(ms) {
  if (!contextLost && !document.hidden && host.view) {
    const dt = now ? clamp((ms - now) / 1000, 0.001, 0.12) : 0.016;
    now = ms;
    const axes = input.poll(ms, dt);
    if (playing()) {
      resolution.update(dt, config.autoScale);
      simulate(dt, axes);
    }
    if (playing() || (menu.mode === 'menu' && ms - lastDraw > 55) || lastDraw === 0) {
      draw(ms / 1000);
      if (playing() && config.metrics) meter.frame(ms, host.view.stats);
      lastDraw = ms;
    }
  }
  requestAnimationFrame(frame);
}
function fail(error) {
  console.error(error);
  $('boot').hidden = false;
  $('boot').classList.add('failed');
  $('boot').textContent = error.message || 'Die Aufnahme kann nicht wiedergegeben werden.';
}
addEventListener('resize', () => {
  lastDraw = 0;
});
addEventListener('pagehide', () => {
  if (playing()) action('pause');
  else save();
});
addEventListener('pageshow', () => {
  lastDraw = 0;
});
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  if (playing()) action('pause');
  contextLost = true;
  $('boot').hidden = false;
  $('boot').textContent = 'Grafik wird wiederhergestellt …';
});
canvas.addEventListener('webglcontextrestored', async () => {
  try {
    await host.load('0', seed);
    contextLost = false;
    if (run?.state === 'ended') run = null;
    show(run ? 'pause' : 'menu');
  } catch (error) {
    fail(error);
  }
});
host
  .load('0', seed)
  .then((ready) => {
    if (!ready) return;
    if (
      profile.data.save &&
      profile.data.save.progress?.field === undefined &&
      restorable(host.level, profile.data.save)
    ) {
      const migrated = new host.level.Session(host.level, audio);
      if (restore(migrated, profile.data.save)) {
        profile.data.save = snapshot(migrated);
        archiveRun(profile.data, migrated);
      }
    }
    show('menu');
    if (profile.readOnly) persist();
    requestAnimationFrame(frame);
  })
  .catch(fail);
