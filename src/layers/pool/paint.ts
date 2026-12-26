import type { Traits } from '../../core/types.ts';
import { clamp, clamp01, lerp } from '../../core/math.ts';

export type G = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
/** Hue of the positive end of each trait; the negative end is opposite. */
const HUES = { temper: 32, sociality: 88, limbs: 145, senses: 200, lifespan: 262 } as const;

/** One colour per temperament. Plain species are bone white and strong traits saturate. */
export function traitColor(t: Traits, alpha = 1, lift = 0): string {
  let x = 0, y = 0;
  for (const k of ['temper', 'sociality', 'limbs', 'senses', 'lifespan'] as const) {
    x += t[k] * Math.cos((HUES[k] * Math.PI) / 180);
    y += t[k] * Math.sin((HUES[k] * Math.PI) / 180);
  }
  const hue = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const chroma = 0.02 + 0.125 * clamp01(Math.hypot(x, y) / 0.8);
  return `oklch(${(0.8 + lift).toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(0)} / ${alpha.toFixed(3)})`;
}

/** Repeatable pseudo-random value in 0..1 for placing scenery. */
export function hash(a: number, b = 0, c = 0): number {
  let n = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n ^= n >>> 13;
  return (n >>> 0) / 4294967296;
}

export const limbCount = (t: Traits) => Math.round(lerp(2, 8, (t.limbs + 1) / 2));
export const eyeCount = (t: Traits) => (t.senses < -0.4 ? 1 : t.senses < 0.35 ? 2 : t.senses < 0.75 ? 3 : 5);

export interface Pose {
  /** Direction of travel in radians. */
  heading: number;
  /** Direction of the gaze, or null when it looks straight out of the picture. */
  gaze: number | null;
  time: number;
  /** 0 dot, 1 cell, 2 body, 3 body with eyes. */
  stage: number;
  still?: boolean;
  /** Leaves the limbs out, for a caller that draws its own. */
  bare?: boolean;
}

/** Draws a creature centred on x, y with body radius r. Every trait has a visible part. */
export function drawCreature(g: G, t: Traits, x: number, y: number, r: number, p: Pose, alpha = 1): void {
  const color = traitColor(t, alpha);
  if (p.stage === 0) {
    g.fillStyle = color;
    g.beginPath(); g.arc(x, y, r * 0.5, 0, TAU); g.fill();
    return;
  }
  if (p.stage === 1) {
    const squash = p.still ? 0 : Math.sin(p.time * 2 + x) * 0.12;
    g.beginPath(); g.ellipse(x, y, r * (1 + squash), r * (1 - squash), p.heading, 0, TAU);
    g.fillStyle = traitColor(t, alpha * 0.28); g.fill();
    g.lineWidth = Math.max(0.8, r * 0.18); g.strokeStyle = color; g.stroke();
    g.fillStyle = color;
    g.beginPath(); g.arc(x + Math.cos(p.heading) * r * 0.25, y + Math.sin(p.heading) * r * 0.25, r * 0.28, 0, TAU); g.fill();
    return;
  }

  g.save();
  g.translate(x, y);
  g.rotate(p.heading);
  // Limbs, in pairs along the body.
  const n = p.bare ? 0 : limbCount(t), pairs = Math.ceil(n / 2);
  g.strokeStyle = color;
  g.lineWidth = Math.max(0.7, r * 0.17);
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, at = pairs === 1 ? 0 : lerp(0.7, -0.7, Math.floor(i / 2) / (pairs - 1));
    const swing = p.still ? 0 : Math.sin(p.time * (7 - 2 * t.lifespan) + i * 1.9) * 0.35;
    const bx = at * r * 0.8, by = side * r * 0.55;
    g.moveTo(bx, by);
    g.quadraticCurveTo(bx + swing * r * 0.5, by + side * r * 0.7, bx + (swing + 0.15) * r * 1.2, by + side * r * 1.05);
  }
  g.stroke();
  // Body: long lives are long, fierce ones have points.
  const long = 1 + 0.25 * t.lifespan, spikes = Math.max(0, t.temper);
  g.beginPath();
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const k = 1 + (i % 2 ? 0.34 : -0.12) * spikes;
    const px = Math.cos(a) * r * long * k, py = Math.sin(a) * r * 0.78 * k;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
  if (p.stage >= 3) {
    const eyes = eyeCount(t), size = r * (0.2 + 0.07 * t.senses);
    for (let i = 0; i < eyes; i++) {
      const spread = eyes === 1 ? 0 : lerp(-0.45, 0.45, i / (eyes - 1));
      const ex = r * (0.55 * long - Math.abs(spread) * 0.35), ey = spread * r * 1.1;
      g.fillStyle = `rgb(250 248 240 / ${alpha})`;
      g.beginPath(); g.arc(ex, ey, size, 0, TAU); g.fill();
      const look = p.gaze === null ? 0 : size * 0.45, a = (p.gaze ?? 0) - p.heading;
      g.fillStyle = `rgb(12 12 18 / ${alpha})`;
      g.beginPath(); g.arc(ex + Math.cos(a) * look, ey + Math.sin(a) * look, size * 0.55, 0, TAU); g.fill();
    }
  }
  g.restore();
}

const CORNERS = {
  coldDry: [84, 92, 110], coldWet: [12, 54, 98], hotDry: [168, 122, 70], hotWet: [16, 118, 104],
} as const;

/** Ground colour for a temperature and moisture, both 0..1. */
export function groundColor(heat: number, moisture: number, shade = 1): [number, number, number] {
  const h = clamp01(heat), w = clamp01(moisture);
  return [0, 1, 2].map((i) => clamp(shade * lerp(
    lerp(CORNERS.coldDry[i]!, CORNERS.hotDry[i]!, h), lerp(CORNERS.coldWet[i]!, CORNERS.hotWet[i]!, h), w), 0, 255)) as [number, number, number];
}

export function glow(g: G, x: number, y: number, r: number, color: string, alpha: number): void {
  if (alpha <= 0.004 || r <= 0) return;
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'transparent');
  g.globalAlpha = alpha;
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
}
