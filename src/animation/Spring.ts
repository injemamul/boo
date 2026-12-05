/**
 * A tiny damped harmonic oscillator used for every continuous animation channel.
 * Integration is performed in fixed substeps by AnimationController for stability.
 */
export class Spring {
  value: number;
  velocity = 0;
  target: number;

  constructor(
    value = 0,
    public stiffness = 180,
    public damping = 24,
  ) {
    this.value = value;
    this.target = value;
  }

  setTarget(target: number): void {
    this.target = target;
  }

  kick(velocity: number): void {
    this.velocity += velocity;
  }

  snap(value: number): void {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  step(dt: number): void {
    const acceleration = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
    this.velocity += acceleration * dt;
    this.value += this.velocity * dt;
  }
}
