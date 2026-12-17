// Only sustained gameplay timing changes the scale. Startup and menus are excluded.
export class Resolution {
  factor = 1;
  seconds = 0;
  frames = 0;
  windows = 0;
  reset() {
    this.factor = 1;
    this.seconds = this.frames = this.windows = 0;
  }
  update(dt, enabled) {
    if (!enabled) {
      this.reset();
      return;
    }
    this.seconds += dt;
    this.frames++;
    if (this.seconds < 2.5) return;
    const fps = this.frames / this.seconds;
    this.frames = this.seconds = 0;
    if (fps < 36) {
      this.factor = Math.max(0.62, this.factor - 0.13);
      this.windows = 0;
    } else if (fps > 53) {
      if (++this.windows >= 3) {
        this.factor = Math.min(1, this.factor + 0.065);
        this.windows = 0;
      }
    } else this.windows = 0;
  }
}
