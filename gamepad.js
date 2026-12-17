import { clamp } from './math.js?v=0.7.0';

export const names = [
  'cross',
  'circle',
  'square',
  'triangle',
  'l1',
  'r1',
  'l2',
  'r2',
  'share',
  'options',
  'l3',
  'r3',
  'up',
  'down',
  'left',
  'right',
];
const standard = names.map((_, i) => i);
const rawSony = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 17];
const swapped = [1, 0, ...standard.slice(2)];

export function radial(x, y, percent, curve = 1) {
  const length = Math.hypot(x, y),
    dead = percent / 100;
  if (length <= dead || length < 0.0001) return [0, 0];
  const strength = Math.pow((Math.min(1, length) - dead) / (1 - dead), curve);
  return [(x / length) * strength, (y / length) * strength];
}

function profile(raw, layout) {
  if (layout !== 0) return layout;
  if (raw.mapping === 'standard') return 1;
  const sony = /dualsense|dualshock|054c|playstation/i.test(raw.id);
  return sony && raw.axes.length >= 6 ? 2 : 1;
}

export function decode(raw, options) {
  const layout = profile(raw, options.layout);
  const map = layout === 2 ? rawSony : layout === 3 ? swapped : standard;
  const axis = (i) => clamp(raw.axes[i] || 0, -1, 1);
  const values = {};
  for (let i = 0; i < names.length; i++) {
    const button = raw.buttons[map[i]];
    values[names[i]] = clamp(button?.value ?? (button?.pressed ? 1 : 0), 0, 1);
  }
  if (layout === 2) {
    // Some HID drivers expose pressure on two axes, with -1 at rest.
    if (raw.axes.length >= 6) {
      values.l2 = (axis(3) + 1) * 0.5;
      values.r2 = (axis(4) + 1) * 0.5;
    }
    if (raw.axes.length >= 10) {
      const hat = Math.round((axis(9) + 1) * 3.5);
      const valid = Math.abs(raw.axes[9]) <= 1;
      for (const [key, list] of Object.entries({
        up: [7, 0, 1],
        right: [1, 2, 3],
        down: [3, 4, 5],
        left: [5, 6, 7],
      }))
        values[key] = valid && list.includes(hat) ? 1 : 0;
    }
  }
  const left = radial(axis(0), axis(1), options.leftDead);
  const right = radial(axis(2), axis(layout === 2 ? 5 : 3), options.rightDead, 1.55);
  return { id: raw.id, index: raw.index, layout, values, left, right };
}

export class Gamepads {
  constructor() {
    this.current = null;
    this.previous = {};
    this.repeatAt = 0;
    this.direction = null;
    this.available = typeof navigator.getGamepads === 'function';
    this.boost = false;
  }
  reset() {
    this.boost = false;
    this.direction = null;
    this.repeatAt = 0;
  }
  sample(options, time) {
    let devices = [];
    try {
      if (this.available)
        devices = Array.from(navigator.getGamepads()).filter((p) => p && p.connected !== false);
    } catch {
      this.available = false;
    }
    const last = this.current;
    const raw = devices.find((p) => p.index === last?.index && p.id === last.id) || devices[0];
    const lost = !!last && (!raw || raw.index !== last.index || raw.id !== last.id);
    if (lost) {
      this.reset();
      this.previous = {};
    }
    if (!raw) {
      this.current = null;
      return { lost, active: false, edges: [] };
    }
    const state = (this.current = decode(raw, options));
    const { values, left, right } = state;
    const edges = names.filter((k) => values[k] > 0.5 && !(this.previous[k] > 0.5));
    this.previous = values;
    const active =
      edges.length > 0 ||
      Math.hypot(...left) > 0.055 ||
      Math.hypot(...right) > 0.025 ||
      values.l2 > 0.07 ||
      values.r2 > 0.07;
    let direction = null;
    if (values.up || left[1] < -0.55) direction = 'up';
    else if (values.down || left[1] > 0.55) direction = 'down';
    else if (values.left || left[0] < -0.55) direction = 'left';
    else if (values.right || left[0] > 0.55) direction = 'right';
    const repeat = direction !== this.direction;
    this.direction = direction;
    let navigate = null;
    if (direction && (repeat || time >= this.repeatAt)) {
      navigate = direction;
      this.repeatAt = time + (repeat ? 360 : 108);
    }
    return { edges, active, lost, navigate, state };
  }
}
