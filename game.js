export const VERSION = '0.7.0';
export const settings = {
  volume: [72, 0, 100],
  sensitivity: [90, 15, 180],
  brightness: [100, 65, 145],
  film: [40, 0, 100],
  bob: [70, 0, 100],
  quality: [1, 0, 3],
  fov: [67, 52, 90],
  metrics: false,
  developer: false,
  eventRate: [100, 0, 300],
  minimap: true,
  scale: [100, 60, 120],
  autoScale: true,
  gentle: false,
  leftDead: [15, 0, 40],
  rightDead: [12, 0, 40],
  lookSpeed: [100, 25, 200],
  invertX: false,
  invertY: false,
  layout: [0, 0, 3],
  rightStick: true,
};
export const textures = {
  wall: new URL('./wall.jpg?v=0.7.0', import.meta.url).href,
  carpet: new URL('./carpet.jpg?v=0.7.0', import.meta.url).href,
  tile: new URL('./tile.jpg?v=0.7.0', import.meta.url).href,
  dirt: new URL('./dirt.jpg?v=0.7.0', import.meta.url).href,
};
export const graphics = [
  { pixels: 700000, filter: 1 },
  { pixels: 1570000, filter: 2 },
  { pixels: 2600000, filter: 4 },
  { pixels: 4350000, filter: 8 },
];
