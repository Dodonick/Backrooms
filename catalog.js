import { lobby } from './lobby.js?v=0.7.0';

export const levels = [
  { id: '0', name: 'The Lobby', build: lobby },
  { id: '1', name: 'Habitable Zone' },
  { id: '2', name: 'Pipe Dreams' },
  { id: '37', name: 'Poolrooms' },
  { id: 'fun', name: 'Level Fun' },
  {
    id: 'dream',
    name: 'Dreamland',
    concept:
      'Klarer blauer Himmel, weite grüne Wiesen, einzelne Häuser. Mit jedem Schritt wirkt die friedliche Landschaft falscher.',
  },
];

// More than one exit may lead to the same (or an earlier) map.
export function destination(run) {
  const route = run.level.exits[run.exitId];
  if (!route || !route.ready(run)) return null;
  const entry = levels.find((l) => l.id === route.to);
  return { route, entry, playable: typeof entry?.build === 'function' };
}
