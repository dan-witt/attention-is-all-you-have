import type { Bary } from './types.ts';

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const clamp01 = (x: number) => clamp(x, 0, 1);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const remap = (x: number, a: number, b: number, c: number, d: number) =>
  lerp(c, d, clamp01((x - a) / (b - a)));
export const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/** Cost curve base * growth^n. */
export const geo = (base: number, growth: number) => (n: number) => base * growth ** n;

/** Fraction of an exponential decay with time constant tau that happens in dt. Safe for large dt. */
export const decayShare = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);
/** Moves x toward target with time constant tau. */
export const approach = (x: number, target: number, dt: number, tau: number) =>
  x + (target - x) * decayShare(dt, tau);
/** Moves x toward target by at most `step`. */
export const moveToward = (x: number, target: number, step: number) =>
  Math.abs(target - x) <= step ? target : x + Math.sign(target - x) * step;

/** Shannon entropy (natural log) of non-negative shares. Need not be normalised. */
export function entropy(xs: readonly number[]): number {
  const total = sum(xs);
  if (total <= 0) return 0;
  let h = 0;
  for (const x of xs) if (x > 0) h -= (x / total) * Math.log(x / total);
  return h;
}

/** Clamps negatives and rescales to sum 1. */
export function bary(a: number, b: number, c: number): Bary {
  const x = Math.max(0, a), y = Math.max(0, b), z = Math.max(0, c);
  const t = x + y + z;
  return t > 0 ? [x / t, y / t, z / t] : [1 / 3, 1 / 3, 1 / 3];
}
export const mixBary = (p: Bary, q: Bary, t: number): Bary =>
  bary(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t));
