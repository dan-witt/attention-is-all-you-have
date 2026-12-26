import { POOL } from '../../config/pool.ts';
import { clamp, lerp } from '../../core/math.ts';
import { makeRng } from '../../core/rng.ts';

export interface Terrain {
  /** Per cell, row by row, 0..1. */
  heat: number[];
  moisture: number[];
  /** Biome index per cell. */
  biome: number[];
  biomes: { heat: number; moisture: number; cells: number; x: number; y: number }[];
  /** Pairs of neighbouring biomes, lower index first. */
  links: [number, number][];
}

const { w: W, h: H } = POOL.grid;

/** Two octaves of value noise, rescaled to fill 0..1. */
function noiseField(next: () => number): number[] {
  const octave = (period: number) => {
    const cols = Math.ceil(W / period) + 2, rows = Math.ceil(H / period) + 2;
    const lattice = Array.from({ length: cols * rows }, next);
    const smooth = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
      const gx = Math.floor(x / period), gy = Math.floor(y / period);
      const tx = smooth(x / period - gx), ty = smooth(y / period - gy);
      const at = (i: number, j: number) => lattice[(gy + j) * cols + gx + i]!;
      return lerp(lerp(at(0, 0), at(1, 0), tx), lerp(at(0, 1), at(1, 1), tx), ty);
    };
  };
  const coarse = octave(10), fine = octave(4);
  const raw = Array.from({ length: W * H }, (_, i) => {
    const x = i % W, y = Math.floor(i / W);
    return coarse(x, y) * 0.7 + fine(x, y) * 0.3;
  });
  const lo = Math.min(...raw), hi = Math.max(...raw);
  return raw.map((v) => clamp((v - lo) / (hi - lo || 1), 0, 1));
}

/** Terrain is a pure function of its seed, so only the seed is saved. */
export function makeTerrain(seed: number): Terrain {
  const rng = makeRng({ rngState: seed >>> 0 });
  const heat = noiseField(rng.next), moisture = noiseField(rng.next);
  const s = POOL.spatialWeight;
  const points = heat.map((h, i) => [h, moisture[i]!, (s * (i % W)) / W, (s * Math.floor(i / W)) / H]);
  const dist = (a: number[], b: number[]) => a.reduce((d, v, k) => d + (v - b[k]!) ** 2, 0);

  // k-means, started from points that are far from each other.
  const centres = [points[rng.int(0, points.length - 1)]!];
  while (centres.length < POOL.biomes) {
    let best = 0, far = -1;
    points.forEach((p, i) => {
      const d = Math.min(...centres.map((c) => dist(p, c)));
      if (d > far) { far = d; best = i; }
    });
    centres.push(points[best]!);
  }
  const biome = new Array<number>(points.length).fill(0);
  for (let pass = 0; pass < 12; pass++) {
    points.forEach((p, i) => {
      let best = 0, near = Infinity;
      centres.forEach((c, k) => {
        const d = dist(p, c);
        if (d < near) { near = d; best = k; }
      });
      biome[i] = best;
    });
    for (let k = 0; k < centres.length; k++) {
      const own = points.filter((_, i) => biome[i] === k);
      if (own.length) centres[k] = centres[k]!.map((_, d) => own.reduce((a, p) => a + p[d]!, 0) / own.length);
    }
  }

  const biomes = centres.map((c, k) => {
    const cells = biome.flatMap((b, i) => (b === k ? [i] : []));
    // The label goes on the cell nearest to the middle, so that it always lies inside the biome.
    const mx = cells.reduce((a, i) => a + (i % W), 0) / cells.length;
    const my = cells.reduce((a, i) => a + Math.floor(i / W), 0) / cells.length;
    let at = cells[0] ?? 0, near = Infinity;
    for (const i of cells) {
      const d = (i % W - mx) ** 2 + (Math.floor(i / W) - my) ** 2;
      if (d < near) { near = d; at = i; }
    }
    return { heat: c[0]!, moisture: c[1]!, cells: cells.length, x: (at % W) + 0.5, y: Math.floor(at / W) + 0.5 };
  });

  const borders = new Map<number, number>();
  const touch = (a: number, b: number) => {
    if (a === b) return;
    const key = Math.min(a, b) * 100 + Math.max(a, b);
    borders.set(key, (borders.get(key) ?? 0) + 1);
  };
  biome.forEach((b, i) => {
    if (i % W < W - 1) touch(b, biome[i + 1]!);
    if (i + W < biome.length) touch(b, biome[i + W]!);
  });
  const links = [...borders].filter(([, n]) => n >= POOL.minBorder)
    .map(([key]): [number, number] => [Math.floor(key / 100), key % 100]);
  return { heat, moisture, biome, biomes, links };
}
