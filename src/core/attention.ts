import type { GameState, PostDef } from './types.ts';
import { SOCIAL_PIP_THRESHOLD, START_PIPS } from '../config/meta.ts';
import { pipUpgradeIds } from './meta.ts';
import { getModule } from './registry.ts';
import { getCtx } from './ctx.ts';

export function postDefs(state: GameState): PostDef[] {
  const slice = state.slices[state.layer];
  return slice ? getModule(state.layer).posts(slice, getCtx(state)) : [];
}

export function usedPips(state: Readonly<GameState>): number {
  let n = 0;
  for (const k in state.attention.posts) n += state.attention.posts[k]!;
  return n;
}

export const placed = (state: GameState, post: string) => state.attention.posts[post] ?? 0;
export const arrived = (state: GameState, post: string) =>
  placed(state, post) - state.attention.transit.filter((t) => t.post === post).length;

function computeMax(state: GameState): number {
  let max = START_PIPS + (state.meta.owned['regard.room'] ?? 0);
  for (const id of pipUpgradeIds) max += state.prestige.owned[id] ?? 0;
  if (state.meta.devTraits.sociality >= SOCIAL_PIP_THRESHOLD) max += 1;
  for (const h of state.attention.holds) max -= h.count;
  return Math.max(0, max);
}

function fullestPost(state: GameState): string | null {
  let best: string | null = null;
  for (const [k, n] of Object.entries(state.attention.posts)) {
    if (n > 0 && (best === null || n > state.attention.posts[best]!)) best = k;
  }
  return best;
}

function takeFrom(state: GameState, post: string): void {
  const a = state.attention;
  a.posts[post] = (a.posts[post] ?? 0) - 1;
  if (a.posts[post]! <= 0) delete a.posts[post];
  const i = a.transit.findLastIndex((t) => t.post === post);
  if (i >= 0) a.transit.splice(i, 1);
}

/** Recomputes the maximum and returns pips to the header if posts hold too many. */
export function refreshAttention(state: GameState): void {
  state.attention.max = computeMax(state);
  while (usedPips(state) > state.attention.max) takeFrom(state, fullestPost(state)!);
}

/** Returns pips from posts the layer no longer declares and trims posts above their limit. */
export function prunePosts(state: GameState): void {
  const defs = new Map(postDefs(state).map((d) => [d.id, d]));
  for (const id of Object.keys(state.attention.posts)) {
    const limit = defs.has(id) ? defs.get(id)!.max ?? Infinity : 0;
    while (placed(state, id) > limit) takeFrom(state, id);
  }
}

export function placePip(state: GameState, post: string, delta: number): boolean {
  const def = postDefs(state).find((d) => d.id === post);
  if (!def || !Number.isInteger(delta) || delta === 0) return false;
  let moved = false;
  for (let i = 0; i < Math.abs(delta); i++) {
    if (delta < 0) {
      if (placed(state, post) <= 0) break;
      takeFrom(state, post);
    } else {
      if (usedPips(state) >= state.attention.max || placed(state, post) >= (def.max ?? Infinity)) break;
      state.attention.posts[post] = placed(state, post) + 1;
      if (def.delay) state.attention.transit.push({ post, remaining: def.delay });
    }
    moved = true;
  }
  return moved;
}

export function holdPips(state: GameState, seconds: number, label: string, count: number, from?: string): boolean {
  if (count > state.attention.max) return false;
  const origins: string[] = [];
  for (let i = 0; i < count; i++) {
    const free = usedPips(state) < state.attention.max - i;
    const source = from && placed(state, from) > 0 ? from : free ? null : fullestPost(state);
    if (source !== null) {
      takeFrom(state, source);
      origins.push(source);
    }
  }
  state.attention.holds.push({ label, remaining: seconds, count, from: origins });
  refreshAttention(state);
  return true;
}

export function tickAttention(state: GameState, dt: number): void {
  const a = state.attention;
  if (a.transit.length) {
    for (const t of a.transit) t.remaining -= dt;
    a.transit = a.transit.filter((t) => t.remaining > 1e-9);
  }
  if (a.holds.length) {
    for (const h of a.holds) h.remaining -= dt;
    const done = a.holds.filter((h) => h.remaining <= 1e-9);
    if (done.length) {
      a.holds = a.holds.filter((h) => h.remaining > 1e-9);
      refreshAttention(state);
      for (const h of done) for (const post of h.from) placePip(state, post, 1);
    }
  }
}
