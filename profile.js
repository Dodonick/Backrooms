import { settings, VERSION } from './game.js?v=0.7.0';
import { clamp, rectDistanceSq } from './math.js?v=0.7.0';

const schema = 3;
const lists = ['completed', 'unlocked', 'archive', 'endings'];
function normalizeSettings(source) {
  const clean = {};
  for (const [key, range] of Object.entries(settings)) {
    const value = source?.[key];
    if (Array.isArray(range)) {
      const [initial, lo, hi] = range;
      clean[key] = Number.isFinite(value) ? clamp(Math.round(value), lo, hi) : initial;
    } else clean[key] = typeof value === 'boolean' ? value : range;
  }
  return clean;
}

export function openProfile(storage, namespace) {
  const key = 'bbr:' + namespace;
  let blocked = false;
  let data;
  function read(name) {
    const value = storage.getItem(name);
    return value ? JSON.parse(value) : null;
  }
  try {
    data = read(key);
    if (!data) {
      const old = read('bbr.level0.1');
      data = { schema: 1, settings: old || {} };
    }
    if (data.schema === 1) data = { ...data, schema: 2, unlocked: ['0'], completed: [] };
    if (data.schema === 2) data = { ...data, schema, archive: [], endings: [] };
    if (data.schema !== schema) {
      blocked = true;
      data = {};
    }
  } catch {
    data = {};
    blocked = true;
  }
  data.schema = schema;
  data.settings = normalizeSettings(data.settings);
  for (const name of lists) {
    data[name] = Array.isArray(data[name]) ? data[name].filter((id) => typeof id === 'string') : [];
  }
  if (!data.unlocked.includes('0')) data.unlocked.push('0');
  function write() {
    if (blocked) return false;
    try {
      data.gameVersion = VERSION;
      storage.setItem(key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
  return {
    data,
    write,
    // Commit one complete record. A failed quota check must leave the live
    // controls and the previous resumable session intact.
    replace(candidate) {
      if (blocked) return false;
      try {
        storage.setItem(key, JSON.stringify(candidate));
      } catch {
        return false;
      }
      const live = data.settings;
      Object.assign(live, candidate.settings);
      Object.assign(data, candidate, { settings: live });
      return true;
    },
    get readOnly() {
      return blocked;
    },
  };
}

export function snapshot(run) {
  const { x, z, yaw, pitch } = run.player;
  return {
    level: run.level.id,
    seed: run.level.seed,
    player: { x, z, yaw, pitch },
    clock: run.clock,
    distance: run.distance,
    battery: run.battery,
    torch: run.torch,
    progress: run.saveProgress(),
    updated: Date.now(),
  };
}

// Only a previously empty footprint may displace a 0.6 recording.
function safePosition(level, save) {
  const p = save.player;
  if (save.progress?.layout !== 4 || save.progress.field !== undefined) return p;
  const w = level.additions?.find((w) => rectDistanceSq(p.x, p.z, w) < 0.315 ** 2);
  if (!w) return p;
  if (
    !level.rooms.some((room) => rectDistanceSq(p.x, p.z, room) === 0) ||
    level.walls.some((b) => rectDistanceSq(p.x, p.z, b) < 0.31 ** 2)
  )
    return p;
  return { ...p, z: w.z0 < 1 ? w.z1 + 0.5 : w.z0 - 0.5 };
}
export function restorable(level, save) {
  if (save?.level !== level.id || save.seed !== level.seed || !save.player) return false;
  const { x, z, yaw, pitch } = safePosition(level, save);
  if (![x, z, yaw, pitch, save.clock, save.distance, save.battery].every(Number.isFinite))
    return false;
  if (!level.rooms.some((room) => rectDistanceSq(x, z, room) === 0)) return false;
  return (
    !level.collisions.some((w) => rectDistanceSq(x, z, w) < 0.31 ** 2) &&
    level.validProgress(save.progress) &&
    !(
      level.seal &&
      !save.progress.passage &&
      (['passage', 'inverted'].includes(level.zone(x, z).acoustic) ||
        rectDistanceSq(x, z, level.seal) < 0.31 ** 2)
    ) &&
    !(level.gate && save.progress.stage < 2 && rectDistanceSq(x, z, level.gate) < 0.31 ** 2)
  );
}

export function restore(run, save) {
  if (!restorable(run.level, save)) return false;
  const { x, z, yaw, pitch } = safePosition(run.level, save);
  Object.assign(run.player, { x, z, yaw, pitch: clamp(pitch, -1.34, 1.34) });
  run.clock = Math.max(0, save.clock);
  run.distance = Math.max(0, save.distance);
  run.battery = clamp(save.battery, 0, 1);
  run.torch = save.torch === true && run.battery > 0;
  run.nextScare += run.clock;
  run.nextFlicker += run.clock;
  run.restoreProgress(save.progress);
  run.nav.seek(run.goal());
  run.say(run.goal().caption + '.', 3);
  return true;
}

export function archiveRun(profile, run) {
  profile.archive = [...new Set([...profile.archive, ...run.bag.found])];
}
export function encodeProfile(data) {
  return JSON.stringify(
    { format: 'BBR-SAVE', version: 1, profile: { ...data, schema, gameVersion: VERSION } },
    null,
    2
  );
}
export function decodeProfile(raw, level) {
  const fail = () => {
    throw Error('Die Datei ist beschädigt oder gehört zu einer anderen Version.');
  };
  if (typeof raw !== 'string' || raw.length > 1500000) fail();
  let file;
  try {
    file = JSON.parse(raw);
  } catch {
    fail();
  }
  const src = file?.profile;
  if (
    file?.format !== 'BBR-SAVE' ||
    file.version !== 1 ||
    src?.schema !== schema ||
    !src.settings ||
    typeof src.settings !== 'object' ||
    Array.isArray(src.settings)
  )
    fail();
  const next = {
    schema,
    settings: normalizeSettings(src.settings),
    gameVersion: VERSION,
    save: null,
  };
  for (const name of lists) {
    const value = src[name];
    if (
      !Array.isArray(value) ||
      value.length > 512 ||
      value.some((v) => typeof v !== 'string' || v.length > 80)
    )
      fail();
    next[name] = [...new Set(value)];
  }
  if (
    !next.unlocked.includes('0') ||
    next.archive.some((id) => !Object.hasOwn(level.items, id)) ||
    next.endings.some((id) => !Object.hasOwn(level.exits, id))
  )
    fail();
  if (src.save != null) {
    const s = src.save;
    if (s.seed !== level.seed)
      throw Error('Diese Aufnahme braucht die gleiche Kartennummer (Seed).');
    if (
      !restorable(level, s) ||
      !s.progress.field ||
      s.clock < 0 ||
      s.clock > 1e9 ||
      s.battery < 0 ||
      s.battery > 1 ||
      s.distance < 0 ||
      s.distance > 1e10 ||
      Math.abs(s.player.yaw) > 1e8 ||
      typeof s.torch !== 'boolean'
    )
      fail();
    const p = s.progress;
    for (const k of ['passage', 'connected', 'codeRead', 'passageQueued'])
      if (typeof p[k] !== 'boolean') fail();
    if (
      !Array.isArray(p.explored) ||
      p.explored.length > 180000 ||
      p.explored.length % 2 ||
      !p.explored.every((v) => Number.isSafeInteger(v) && v >= 0)
    )
      fail();
    // Round trip through the real level reader to strip unused fields and
    // recover only valid checkpoints, cooldowns and map spans.
    const run = new level.Session(level, {});
    if (!restore(run, s)) fail();
    next.save = snapshot(run);
    archiveRun(next, run);
  }
  return next;
}
