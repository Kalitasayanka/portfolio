// Only change the 3D drawing buffer after sustained pressure. Text, UI, physics
// and the display's animation cadence are independent of this scale.
export class FrameBudget {
  scale = 1;
  private frames = 0;
  private elapsed = 0;
  private slow = 0;
  private cooldown = 0;
  private healthy = 0;
  sample(ms: number) {
    if (ms <= 0 || ms > 180) {
      this.frames = this.slow = this.elapsed = this.healthy = 0;
      return false;
    }
    if (this.cooldown > 0) {
      this.cooldown -= ms;
      return false;
    }
    this.elapsed += ms;
    this.frames++;
    if (ms > 21) this.slow++;
    if (this.elapsed < 900 || this.frames < 18) return false;
    const pressure = this.slow / this.frames;
    const before = this.scale;
    if (pressure > 0.28) {
      this.scale = Math.max(0.76, this.scale - 0.12);
      this.healthy = 0;
    } else if (pressure < 0.045) {
      if (++this.healthy >= 5) {
        this.scale = Math.min(1, this.scale + 0.12);
        this.healthy = 0;
      }
    } else this.healthy = 0;
    this.frames = this.slow = this.elapsed = 0;
    if (before === this.scale) return false;
    this.cooldown = 1600;
    return true;
  }
}
