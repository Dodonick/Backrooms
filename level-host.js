import { levels } from './catalog.js?v=0.7.0';
import { makeRenderer } from './renderer.js?v=0.7.0';
import { textures } from './game.js?v=0.7.0';

export class LevelHost {
  constructor(canvas) {
    this.canvas = canvas;
    this.generation = 0;
  }
  async load(id, seed) {
    const entry = levels.find((l) => l.id === id);
    if (!entry?.build) throw Error('Dieses Level ist noch nicht verfügbar.');
    this.unload();
    const started = this.generation;
    const level = entry.build(seed);
    const view = await makeRenderer(this.canvas, level, entry.textures || textures);
    if (started !== this.generation) {
      view.dispose();
      return false;
    }
    this.level = level;
    this.view = view;
    return true;
  }
  unload() {
    this.generation++;
    this.view?.dispose();
    this.view = null;
    this.level = null;
  }
}
