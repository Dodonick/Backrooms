import { restore, snapshot } from './profile.js?v=0.7.0';

// Test a clone of the recording. Only the normal run may update localStorage.
export function trial(source, id) {
  const copy = new source.level.Session(source.level, source.audio);
  if (!restore(copy, JSON.parse(JSON.stringify(snapshot(source))))) return null;
  if (id === 'restore') return copy;
  if (id === 'kit') {
    for (const item of ['diary', 'key', 'tapeA', 'tapeB', 'cell']) copy.bag.collect(item);
    copy.battery = 0.3;
    return copy;
  }
  let o = copy.level.sites.find((o) => o.id === id);
  if (id === 'clock') {
    copy.bag.collect('key');
    copy.nav.rebuild(copy.stage >= 2, true);
    copy.passageQueued = false;
  }
  if (id === 'line' || id === 'end') {
    copy.stage = id === 'line' ? 1 : 4;
    copy.codeRead = copy.connected = id === 'end';
    copy.nav.rebuild(copy.stage >= 2, copy.nav.passage);
    o = copy.goal();
  }
  if (!o) return null;
  const d = o.kind === 'plate' ? 0.92 : 1.23;
  Object.assign(copy.player, {
    x: o.x + d * o.nx,
    z: o.z + d * o.nz,
    yaw: Math.atan2(-o.nx, -o.nz),
    pitch: Math.atan2((o.h ?? 1.4) - 1.59, 1.23),
  });
  copy.watcher = false;
  copy.survey.visit(copy.player);
  copy.field.update(1);
  copy.remember(copy.player);
  copy.nav.seek(copy.goal());
  copy.fade = 1;
  copy.notice = '';
  return copy.nearby() === o ? copy : null;
}
