import { settings, VERSION } from './game.js?v=0.7.0';
export const $ = (id) => document.getElementById(id);
export function setText(id, text) {
  const el = $(id);
  if (el.textContent !== text) el.textContent = text;
}
let messageTimer;
export function toast(text) {
  setText('status', text);
  $('status').hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => {
    $('status').hidden = true;
  }, 3200);
}
export function bindSettings(config, onChange) {
  setText('version', 'v' + VERSION);
  for (const key of Object.keys(settings)) {
    const control = $(key);
    if (control.type === 'checkbox') control.checked = config[key];
    else control.value = config[key];
    const refresh = () => {
      const value = control.type === 'checkbox' ? control.checked : Number(control.value);
      config[key] = value;
      if (control.nextElementSibling)
        control.nextElementSibling.value = value + (key === 'fov' ? '°' : '%');
      if (key === 'film') $('scan').style.opacity = value * 0.007;
      if (key === 'rightStick') $('aim').hidden = !value;
    };
    refresh();
    control.addEventListener('input', () => {
      refresh();
      onChange(key);
    });
  }
}

const labels = {
  cross: '✕',
  circle: '○',
  square: '□',
  triangle: '△',
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
};
const meters = [...document.querySelectorAll('#tester meter')];
export function padReadout(pads) {
  const pad = pads.current;
  const layout = ['', 'Standard', 'Sony HID', 'A / B getauscht'];
  let line = 'Controller koppeln und eine Taste drücken.';
  if (!pads.available) line = 'Controllerzugriff fehlt. Öffne die HTTPS-Spieladresse in Safari.';
  if (pad) line = pad.id.slice(0, 52) + ' · ' + layout[pad.layout];
  setText('connected', line);
  for (const [id, pos] of [
    ['ls', pad?.left],
    ['rs', pad?.right],
  ]) {
    $(id).firstElementChild.style.transform =
      'translate(' + (pos?.[0] || 0) * 255 + '%,' + (pos?.[1] || 0) * 255 + '%)';
  }
  const values = pad?.values || {};
  for (const [index, key] of ['l2', 'r2'].entries()) {
    const value = values[key] || 0;
    meters[index].value = value;
    meters[index].nextElementSibling.value = Math.round(value * 100) + ' %';
  }
  const down = Object.keys(values).filter((k) => values[k] > 0.5);
  setText(
    'held',
    down.map((k) => labels[k] || k.toUpperCase()).join('  ') || 'Keine Taste gedrückt'
  );
}

const panels = [
  'boot',
  'menu',
  'pause',
  'settings',
  'help',
  'quit',
  'restart',
  'end',
  'pad',
  'lab',
  'storage',
  'book',
  'atlas',
  'confirmFile',
];
export class Menu {
  mode = 'boot';
  index = 0;
  selected = null;
  show(name) {
    this.testing = false;
    this.mode = name;
    this.index = 0;
    document.activeElement?.blur();
    document.body.dataset.mode = name;
    for (const key of panels) $(key).hidden = key !== name;
    if ($(name)) $(name).scrollTop = 0;
    this.focus();
  }
  set testing(on) {
    $('testKeys').textContent = on ? 'Test beenden · Options' : 'Alle Tasten testen';
    $('pad').classList.toggle('testing', on);
    $('padNav').textContent = on
      ? 'Options · Test beenden'
      : '↑ ↓ Auswahl　← → Wert　✕ OK　○ Zurück';
  }
  get testing() {
    return $('pad').classList.contains('testing');
  }
  rows() {
    const panel = $(this.mode);
    return panel
      ? [...panel.querySelectorAll('button,input,select')].filter(
          (el) => !el.closest('[hidden]') && !el.disabled
        )
      : [];
  }
  focus() {
    this.selected?.classList.remove('padFocus');
    this.selected = null;
    const pad = document.body.dataset.input === 'pad';
    $('padNav').hidden = !pad || this.mode === 'play' || this.mode === 'boot';
    if (!pad) return;
    const rows = this.rows();
    const el = rows[this.index] || rows[0];
    if (!el) return;
    this.selected = el;
    el.classList.add('padFocus');
    if (this.mode !== 'help') el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  move(command) {
    const rows = this.rows();
    if (!rows.length) return;
    if (command.startsWith('page') || (this.mode === 'help' && ['up', 'down'].includes(command))) {
      const dir = command === 'pageUp' || command === 'up' ? -1 : 1;
      $(this.mode).scrollTop += dir * $(this.mode).clientHeight * 0.65;
      return;
    }
    if (command === 'up' || command === 'down') {
      this.index = (this.index + (command === 'up' ? -1 : 1) + rows.length) % rows.length;
      this.focus();
      return;
    }
    const el = rows[this.index];
    if (!el) return;
    if (el.tagName === 'BUTTON') {
      if (command === 'accept') el.click();
      return;
    }
    if (el.type === 'checkbox') {
      el.checked = command === 'accept' ? !el.checked : command === 'right';
    } else if (el.tagName === 'SELECT') {
      const n = el.options.length;
      el.selectedIndex = (el.selectedIndex + (command === 'left' ? -1 : 1) + n) % n;
    } else if (command === 'right') el.stepUp();
    else if (command === 'left') el.stepDown();
    else return;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
