// Target IDs are links, never level numbers to increment. A stub destination
// terminates the current recording until its builder is registered.
export const routes = {
  line: {
    to: '1',
    title: 'Kein Signal',
    epilogue: 'Alle drei Anrufe kamen von deinem Anschluss.',
    ready: (r) => r.stage === 4,
  },
  clock: {
    to: '37',
    title: '03.18 Uhr',
    epilogue: 'Die Uhr geht weiter. Unter der Tür zieht feuchte Luft hindurch.',
    ready: (r) => r.field.wound && r.nav.passage && r.bag.has('key'),
  },
};
export function leave(run, id) {
  const route = run.level.exits[id];
  if (!route?.ready(run) || run.state !== 'play') return false;
  run.exitId = id;
  run.state = 'leaving';
  run.transition = 0;
  run.player.vx = run.player.vz = 0;
  if (id === 'clock') {
    run.audio.drip({ x: -3.6, z: 40.37, h: 1.04 });
    run.silenceUntil = run.clock + 4.5;
    run.later(0.69, () => run.audio.distant(-0.3));
  } else run.audio.door();
  return true;
}
export function lineGoal(run) {
  if (run.stage === 1 && !run.connected) return run.codeRead ? run.correct : run.level.plate;
  return run.level.targets[run.stage];
}
