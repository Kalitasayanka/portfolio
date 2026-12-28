// Exact solution for an underdamped spring over one frame, independent of refresh rate.
export function spring(decay: number, frequency: number) {
  let x = 0,
    velocity = 0;
  return {
    get speed() {
      return velocity;
    },
    get value() {
      return x;
    },
    step(target: number, dt: number, snap = false) {
      const delta = x - target;
      if (snap || Math.abs(delta) + Math.abs(velocity) < 0.0008) {
        x = target;
        velocity = 0;
      } else {
        const f = Math.exp(-dt * decay);
        const a = Math.cos(dt * frequency),
          b = Math.sin(dt * frequency) / frequency;
        x = target + f * (delta * a + (velocity + decay * delta) * b);
        velocity =
          f * (velocity * a - (velocity * decay + delta * (frequency ** 2 + decay ** 2)) * b);
      }
      return x;
    },
  };
}
