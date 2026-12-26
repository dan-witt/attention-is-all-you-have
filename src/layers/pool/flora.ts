import { POOL } from '../../config/pool.ts';
import { hash, type G } from './paint.ts';
import type { Terrain } from './terrain.ts';

const { w: W, h: H } = POOL.grid;
const TAU = Math.PI * 2;
/** Moisture at which land becomes water. */
export const SHORE = 0.52;

/** Share of cells with something growing on them, by epoch. */
const COVER = [0, 0.3, 0.45, 0.6, 0.65, 0.65, 0.6, 0.55, 0.5, 0.5];

/** What grows on the ground, drawn once per epoch. Units are pixels of the target. */
export function paintFlora(g: G, t: Terrain, seed: number, epoch: number, w: number, h: number): void {
  const sx = w / W, sy = h / H, cover = COVER[epoch] ?? 0.5;
  for (let i = 0; i < t.biome.length; i++) {
    if (hash(i, 21, seed) > cover) continue;
    const x = ((i % W) + hash(i, 22, seed)) * sx, y = (Math.floor(i / W) + hash(i, 23, seed)) * sy;
    const wet = t.moisture[i]!, heat = t.heat[i]!, size = 0.7 + 0.6 * hash(i, 24, seed);
    const hue = 150 - heat * 55;
    if (wet > SHORE) {
      // Mats of algae, and weed once there are bodies to hide in it.
      g.fillStyle = `oklch(0.62 0.09 ${hue + 20} / 0.2)`;
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.ellipse(x + (hash(i, k, 1) - 0.5) * 16, y + (hash(i, k, 2) - 0.5) * 11, 7 * size, 4.4 * size, hash(i, k, 3) * TAU, 0, TAU);
        g.fill();
      }
      if (epoch < 2 || hash(i, 25, seed) > 0.55) continue;
      g.strokeStyle = `oklch(0.6 0.1 ${hue + 12} / 0.6)`;
      g.lineWidth = 1.4;
      g.beginPath();
      for (let k = -1; k <= 1; k++) {
        g.moveTo(x + k * 3, y);
        g.bezierCurveTo(x + k * 3 - 4, y - 5 * size, x + k * 4 + 4, y - 9 * size, x + k * 5, y - 14 * size);
      }
      g.stroke();
    } else if (epoch < 3 || hash(i, 26, seed) > 0.4) {
      // Lichen, then tufts of grass.
      g.fillStyle = `oklch(0.68 0.08 ${hue - 10} / 0.22)`;
      g.beginPath(); g.ellipse(x, y, 7 * size, 4.6 * size, 0, 0, TAU); g.fill();
      if (epoch < 2) continue;
      g.strokeStyle = `oklch(0.7 0.09 ${hue - 10} / 0.6)`;
      g.lineWidth = 1;
      g.beginPath();
      for (let k = -2; k <= 2; k++) { g.moveTo(x + k * 1.4, y); g.lineTo(x + k * 2.6, y - (5 - Math.abs(k)) * size); }
      g.stroke();
    } else {
      // Trees: round where it is mild, pointed where it is cold, flat where it is hot.
      const tall = 10 * size;
      g.strokeStyle = 'rgb(70 52 40 / 0.9)';
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - tall * 0.6); g.stroke();
      g.fillStyle = `oklch(${0.46 + 0.12 * hash(i, 27)} 0.085 ${hue} / 0.95)`;
      g.beginPath();
      if (heat < 0.35) { g.moveTo(x - 4.4 * size, y - tall * 0.35); g.lineTo(x, y - tall * 1.7); g.lineTo(x + 4.4 * size, y - tall * 0.35); }
      else if (heat > 0.68) g.ellipse(x, y - tall, 7.5 * size, 2.6 * size, 0, 0, TAU);
      else g.arc(x, y - tall, 5 * size, 0, TAU);
      g.fill();
    }
  }
}

/** A Garden in bloom. `full` runs from 0 to 1. */
export function drawFlowers(g: G, seed: number, w: number, h: number, full: number, now: number): void {
  const count = Math.floor(260 * full);
  for (let i = 0; i < count; i++) {
    const x = hash(i, 41, seed) * w, y = hash(i, 42, seed) * h, r = 1.6 + 1.6 * hash(i, 43);
    const nod = Math.sin(now * 0.6 + i) * 0.8;
    g.fillStyle = `oklch(0.86 0.1 ${[20, 60, 95, 330, 300][i % 5]} / 0.9)`;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + hash(i, 44);
      g.beginPath(); g.arc(x + nod + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, 0, TAU); g.fill();
    }
    g.fillStyle = 'rgb(255 236 170)';
    g.beginPath(); g.arc(x + nod, y, r * 0.55, 0, TAU); g.fill();
  }
}
