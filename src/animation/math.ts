export const clamp = (value: number, min: number, max: number): number =>
  value < min ? min : value > max ? max : value;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

export const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export const easeInOutCubic = (t: number): number =>
  clamp(t, 0, 1) < 0.5
    ? 4 * clamp(t, 0, 1) ** 3
    : 1 - Math.pow(-2 * clamp(t, 0, 1) + 2, 3) / 2;

/** Frame-rate independent exponential approach. */
export const damp = (current: number, target: number, rate: number, dt: number): number =>
  current + (target - current) * (1 - Math.exp(-rate * dt));

export const randomBetween = (min: number, max: number): number => min + Math.random() * (max - min);

export const pickWeighted = <T>(items: ReadonlyArray<{ value: T; weight: number }>): T => {
  let total = 0;
  for (const item of items) total += Math.max(0, item.weight);
  let roll = Math.random() * total;
  for (const item of items) {
    roll -= Math.max(0, item.weight);
    if (roll <= 0) return item.value;
  }
  return items[items.length - 1].value;
};

/** A smooth pulse that rises and falls across a 0..1 phase. */
export const pulse = (t: number, sharpness = 1): number => {
  const x = clamp(t, 0, 1);
  return Math.sin(Math.PI * x) ** sharpness;
};
