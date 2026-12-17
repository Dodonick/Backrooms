import { minimap } from './minimap.js?v=0.7.0';
import { $, setText as textAt } from './menu.js?v=0.7.0';
export function timer(t) {
  return [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
export function battery(f) {
  [...$('battery').children].forEach(
    (item, i) => (item.style.opacity = i < Math.ceil(f * 5) ? '1' : '.08')
  );
  $('battery').style.color = f < 0.2 ? '#ff785a' : '';
}
function hints(device) {
  if (device === 'pad')
    return {
      use: '[✕] ',
      intro: 'Linker Stick gehen · Rechter Stick umsehen · ✕ benutzen',
      guide: 'L1 Richtung · R1 Lampe · Options Pause',
    };
  if (device === 'touch')
    return {
      use: '',
      intro: 'Links gehen · Rechts umsehen',
      guide: 'Kompass antippen für die Signalrichtung',
    };
  return {
    use: '[E] ',
    intro: 'WASD  Gehen · Umschalt  Sprint · E  Benutzen',
    guide: '[Q] Signalrichtung · [F] Taschenlampe',
  };
}
export function hud(run, device, config) {
  minimap($('map'), run, config.minimap);
  const tips = hints(device);
  const o = run.nearby(),
    t = run.clock;
  textAt('time', timer(t));
  battery(run.battery);
  const label = o
    ? ({
        bell: 'Klingeln',
        plate: 'Nummer lesen',
        switch: 'Leitung ' + o.code + ' schalten',
        phone: o === run.goal() ? 'Abheben' : 'Telefon prüfen',
        door: 'Tür öffnen',
        exit: 'Hinausgehen',
        note: 'Notiz lesen',
      }[o.kind] ?? run.field.label(o))
    : '';
  textAt('hint', o ? tips.use + label : '');
  let task = '';
  if (run.state === 'play') {
    if (run.hint > 0) task = run.goal().caption;
    else if (t < 3.75 && run.stage === 0) task = 'LEVEL 0   /   THE LOBBY';
    else if (t < 10 && run.stage === 0) task = 'Folge dem Klingeln.';
    else if (t < 17 && t >= 10 && run.stage <= 1) task = tips.guide;
    else if (run.torch) task = 'Licht  ' + Math.ceil(run.battery * 100) + ' %';
    if (device === 'keys' && !document.pointerLockElement && t < 7)
      task = 'Zum Umsehen mit gedrückter Maustaste ziehen.';
  }
  textAt('task', task);
  const instructions = tips.intro;
  textAt('subtitle', run.notice || (run.stage === 0 && t < 6 && !o ? instructions : ''));
  $('tuse').hidden = !o;
  $('tflash').classList.toggle('active', run.torch);
  $('tcompass').classList.toggle('active', run.hint > 0);
  $('bearing').hidden = !(run.hint > 0 && run.state === 'play');
  if (run.hint > 0) {
    const p = run.player,
      w = run.nav.steer(p);
    const a = Math.atan2(w.x - p.x, w.z - p.z) - p.yaw;
    $('bearing').firstElementChild.style.transform = 'rotate(' + a + 'rad)';
    $('bearing').lastElementChild.textContent =
      { plate: 'Empfang', switch: 'Schaltwand' }[run.goal().kind] ??
      (run.stage < 3 ? 'Anruf 0' + (run.stage + 1) : 'Ausgang');
  }
}

// Average actual RAF intervals. Simulation dt is capped on slow devices,
// so it cannot be used to report the real cadence.
export class Meter {
  reset() {
    this.start = null;
    this.frames = 0;
    $('perf').hidden = true;
  }
  frame(ms, s) {
    if (this.start === null) {
      this.start = ms;
      return;
    }
    this.frames++;
    const elapsed = ms - this.start;
    if (elapsed < 600) return;
    const dt = elapsed / this.frames;
    textAt(
      'perf',
      Math.round(1000 / dt) +
        ' FPS  ' +
        dt.toFixed(1) +
        ' ms  ' +
        s.width +
        '×' +
        s.height +
        '\n' +
        s.calls +
        ' Draw Calls  ' +
        s.triangles +
        ' Dreiecke'
    );
    $('perf').hidden = false;
    this.start = ms;
    this.frames = 0;
  }
}
