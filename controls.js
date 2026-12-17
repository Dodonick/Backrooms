import { Gamepads, radial } from './gamepad.js?v=0.7.0';
import { pointers } from './pointers.js?v=0.7.0';

const keyboardActions = {
  KeyI: 'bag',
  KeyM: 'atlas',
  KeyE: 'use',
  KeyF: 'torch',
  KeyP: 'pause',
  KeyQ: 'guide',
};
const padActions = {
  up: 'atlas',
  right: 'bag',
  cross: 'use',
  square: 'torch',
  r1: 'torch',
  triangle: 'guide',
  l1: 'guide',
  r3: 'center',
};

export function controls(canvas, config, api) {
  const keys = new Set(),
    pads = new Gamepads();
  let device =
    navigator.maxTouchPoints > 1 || matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
  const pointer = pointers(canvas, { ...api, use, device: () => device });
  function clear() {
    pointer.clear();
    keys.clear();
    pads.reset();
  }
  function use(next) {
    if (next !== device) {
      clear();
      device = next;
      if (document.pointerLockElement && next !== 'keys') document.exitPointerLock();
    }
    if (document.body.dataset.input !== device) {
      document.body.dataset.input = device;
      document.body.classList.toggle('touch', device === 'touch');
      api.deviceChange(device);
    }
  }
  use(device);
  document.addEventListener(
    'pointerdown',
    (e) => {
      use(e.pointerType === 'mouse' ? 'keys' : 'touch');
      api.unlock();
    },
    true
  );
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    use('keys');
    api.unlock();
    if (e.code === 'Escape') {
      api.action('escape');
      return;
    }
    if (!api.playing()) {
      if (
        (api.mode() === 'book' && e.code === 'KeyI') ||
        (api.mode() === 'atlas' && e.code === 'KeyM')
      )
        api.action('escape');
      if (e.code === 'KeyP' && api.mode() === 'pause') api.action('resume');
      if (e.code === 'Enter' && document.activeElement === document.body) api.menu('accept');
      return;
    }
    keys.add(e.code);
    const name = keyboardActions[e.code];
    if (name) {
      api.action(name);
      e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  function suspend() {
    clear();
    if (api.playing()) api.action('pause');
  }
  addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend();
  });
  function poll(ms, dt) {
    const sample = pads.sample(config, ms);
    const { edges, state } = sample;
    if (sample.lost) {
      if (device === 'pad') {
        suspend();
        use(navigator.maxTouchPoints ? 'touch' : 'keys');
      }
      api.disconnect();
    }
    if (sample.active && !sample.lost) use('pad');
    api.padInfo(pads);
    if (device === 'pad' && state && !sample.lost) {
      if (api.testing()) {
        if (edges.includes('options') || edges.includes('share')) api.stopTest();
      } else if (!api.playing()) {
        if (edges.includes('circle')) api.action('escape');
        else if (edges.includes('options') && api.mode() === 'pause') api.action('resume');
        else if (edges.includes('cross')) api.menu('accept');
        else if (sample.navigate) api.menu(sample.navigate);
        else if (edges.includes('l1')) api.menu('pageUp');
        else if (edges.includes('r1')) api.menu('pageDown');
      } else if (edges.includes('options') || edges.includes('down')) api.action('pause');
      else {
        if (edges.includes('l3')) pads.boost = !pads.boost;
        for (const action of new Set(edges.map((key) => padActions[key]).filter(Boolean)))
          api.action(action);
      }
    }
    const a = pointer.axes;
    let speed = 0,
      focus = 0,
      lower = false,
      x = 0,
      z = 0,
      rx = 0,
      ry = 0;
    if (device === 'pad' && state) {
      const { values, left, right } = state;
      x = left[0];
      z = -left[1];
      rx = right[0] * (config.invertX ? -1 : 1);
      ry = right[1] * (config.invertY ? -1 : 1);
      speed = pads.boost ? 1 : values.r2;
      focus = values.l2;
      lower = values.circle > 0.5;
    } else if (device === 'touch') {
      x = a.x;
      z = a.z;
      speed = Number(a.sprint);
      lower = a.lower;
      [rx, ry] = radial(a.rx, a.ry, 7, 1.3);
    } else {
      x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
      z = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
      speed = Number(keys.has('ShiftLeft') || keys.has('ShiftRight'));
      lower = keys.has('KeyC');
      focus = Number(keys.has('KeyZ'));
    }
    if (api.playing() && (rx || ry)) {
      const sensitivity = device === 'pad' ? config.lookSpeed : config.sensitivity;
      const rate = dt * sensitivity * 0.033 * (1 - 0.55 * focus);
      api.turn(rx * rate, ry * rate * 0.74);
    }
    return { x, z, speed, focus, lower, sprint: speed > 0.45 };
  }
  return { poll, clear, device: () => device };
}
