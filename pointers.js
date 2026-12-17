// Touch pointers are tracked independently, so walking, looking and using an
// action button can overlap. Drag-to-look works without Pointer Lock.
export function pointers(canvas, api) {
  const left = document.getElementById('stick');
  const right = document.getElementById('aim');
  const sprint = document.getElementById('tsprint');
  const sneak = document.getElementById('tsneak');
  const fingers = new Map();
  const axes = { x: 0, z: 0, rx: 0, ry: 0, sprint: false, lower: false };
  let lockTime = 0;
  function clear() {
    fingers.clear();
    Object.assign(axes, { x: 0, z: 0, rx: 0, ry: 0, sprint: false, lower: false });
    left.firstElementChild.style.transform = right.firstElementChild.style.transform = 'none';
    sprint.classList.remove('active');
    sneak.classList.remove('active');
  }
  document.addEventListener('pointerlockchange', () => {
    lockTime = performance.now();
    if (!document.pointerLockElement && api.playing() && api.device() === 'keys')
      api.action('pause');
  });
  document.addEventListener('mousemove', (e) => {
    if (!api.playing() || document.pointerLockElement !== canvas) return;
    if (
      performance.now() - lockTime < 110 ||
      Math.abs(e.movementX) > 230 ||
      Math.abs(e.movementY) > 185
    )
      return;
    if (e.movementX || e.movementY) {
      api.use('keys');
      api.look(e.movementX, e.movementY, false);
    }
  });
  function begin(e) {
    if (!api.playing()) return;
    const touch = e.pointerType !== 'mouse';
    api.use(touch ? 'touch' : 'keys');
    if (document.pointerLockElement) return;
    const stick = e.currentTarget === right ? right : e.currentTarget === left ? left : null;
    if ([...fingers.values()].some((f) => f.stick === stick)) return;
    fingers.set(e.pointerId, {
      stick,
      x: e.clientX,
      y: e.clientY,
      touch,
      box: stick?.getBoundingClientRect(),
    });
    if (e.currentTarget.hasPointerCapture?.(e.pointerId) === false)
      e.currentTarget.setPointerCapture(e.pointerId);
    if (stick) move(e);
  }
  function move(e) {
    const f = fingers.get(e.pointerId);
    if (!f || !api.playing()) return;
    if (!f.stick) {
      api.look(e.clientX - f.x, e.clientY - f.y, f.touch);
      f.x = e.clientX;
      f.y = e.clientY;
      return;
    }
    const r = f.box,
      R = r.width * 0.4;
    const x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2;
    const length = Math.max(R, Math.hypot(x, y));
    const dx = x / length,
      dy = y / length;
    if (f.stick === left) {
      axes.x = dx;
      axes.z = -dy;
    } else {
      axes.rx = dx;
      axes.ry = dy;
    }
    f.stick.firstElementChild.style.transform = 'translate(' + dx * R + 'px,' + dy * R + 'px)';
  }
  for (const el of [left, right, canvas]) el.addEventListener('pointerdown', begin);
  // Non-primary fingers need not generate a click. Dispatch once at
  // contact, regardless of which pointer currently owns a stick.
  const map = document.getElementById('map');
  map.addEventListener('pointerdown', (e) => {
    if (!api.playing() || e.button !== 0) return;
    e.preventDefault();
    api.action('atlas');
  });
  const pad = document.getElementById('touch');
  pad.addEventListener('pointerdown', (e) => {
    const button = e.target.closest('button');
    if (!button || !api.playing() || e.pointerType === 'mouse') return;
    e.preventDefault();
    if (button === sprint || button === sneak) {
      const on = button === sprint;
      axes.sprint = on && !axes.sprint;
      axes.lower = !on && !axes.lower;
      sprint.classList.toggle('active', axes.sprint);
      sneak.classList.toggle('active', axes.lower);
    } else if (button.dataset.act) api.action(button.dataset.act);
  });
  // Suppress compatibility clicks without blocking a keyboard or a
  // programmatic activation of an accessibility control.
  pad.addEventListener('click', (e) => {
    if (e.detail > 0 || e.pointerType === 'touch' || e.pointerType === 'pen') e.stopPropagation();
  });
  addEventListener('pointermove', move);
  function release(e) {
    const f = fingers.get(e.pointerId);
    if (f?.stick === left) axes.x = axes.z = 0;
    if (f?.stick === right) axes.rx = axes.ry = 0;
    if (f?.stick) f.stick.firstElementChild.style.transform = 'none';
    fingers.delete(e.pointerId);
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    addEventListener(event, release);
  for (const event of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu'])
    document.addEventListener(
      event,
      (e) => {
        if (api.playing()) e.preventDefault();
      },
      { passive: false }
    );
  return { axes, clear };
}
