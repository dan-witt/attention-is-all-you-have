import type { Rng } from '../../core/types.ts';
import { WAR } from '../../config/war.ts';
import { STAR_NAMES } from './text.ts';
import type { Star } from './types.ts';

export const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export interface StarMap { stars: Star[]; links: number[][]; homes: number[] }

/** Stars 0-3 are the homes, one near each corner; `homes` is shuffled so that the player's corner varies. */
export function generateMap(rng: Rng, yieldFactor = 1): StarMap {
  const M = WAR.map;
  const points: { x: number; y: number }[] = [];
  const jitter = () => rng.range(-M.homeJitter, M.homeJitter);
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
    points.push({
      x: (cx ? M.width - M.homeInset : M.homeInset) + jitter(),
      y: (cy ? M.height - M.homeInset : M.homeInset) + jitter(),
    });
  }
  while (points.length < M.stars) {
    const p = { x: rng.range(M.margin, M.width - M.margin), y: rng.range(M.margin, M.height - M.margin) };
    if (points.every((q) => distance(p, q) >= M.spacing)) points.push(p);
  }
  const names = rng.shuffle(STAR_NAMES);
  const stars = points.map((p, i): Star => ({
    name: names[i]!, x: round(p.x), y: round(p.y),
    q: round((i < 4 ? WAR.yield.home : rng.range(WAR.yield.min, WAR.yield.max)) * yieldFactor),
    o: -1, g: rng.range(WAR.garrison.neutralMin, WAR.garrison.neutralMax), f: 0,
  }));
  const links = linkStars(stars);
  // The first conquest should follow within seconds.
  for (let i = 0; i < 4; i++) for (const j of links[i]!) stars[j]!.g = Math.min(stars[j]!.g, WAR.garrison.nearHomeMax);
  return { stars, links, homes: rng.shuffle([0, 1, 2, 3]) };
}

const round = (x: number) => Math.round(x * 100) / 100;

/** Nearest-neighbour links, made symmetric, with extra links if the graph falls apart. */
export function linkStars(stars: readonly { x: number; y: number }[]): number[][] {
  const sets = stars.map(() => new Set<number>());
  const join = (a: number, b: number) => { sets[a]!.add(b); sets[b]!.add(a); };
  stars.forEach((s, i) => {
    stars.map((t, j) => ({ j, d: distance(s, t) })).filter((e) => e.j !== i)
      .sort((a, b) => a.d - b.d).slice(0, WAR.map.links).forEach((e) => join(i, e.j));
  });
  for (;;) {
    const seen = reachable(sets.map((x) => [...x]), 0);
    if (seen.size === stars.length) break;
    let best = { d: Infinity, a: 0, b: 0 };
    for (const a of seen) {
      for (let b = 0; b < stars.length; b++) {
        const d = distance(stars[a]!, stars[b]!);
        if (!seen.has(b) && d < best.d) best = { d, a, b };
      }
    }
    join(best.a, best.b);
  }
  return sets.map((x) => [...x].sort((a, b) => a - b));
}

export function reachable(links: readonly number[][], from: number): Set<number> {
  const seen = new Set([from]);
  for (const i of seen) for (const j of links[i]!) seen.add(j);
  return seen;
}
