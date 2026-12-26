import type { GameState } from './types.ts';
import { OFFLINE, REGARD, TICK } from '../config/meta.ts';
import { step } from './engine.ts';

/** Permanent speed multiplier from Quick Study, without banked time. */
export function gameSpeed(state: GameState): number {
  const n = state.meta.owned['regard.study'] ?? 0;
  return n > 0 && state.meta.cleared.includes(state.layer) ? REGARD.quickStudy.speed ** n : 1;
}

/**
 * Runs whole ticks for `real` elapsed seconds and returns the leftover simulated time.
 * Banked time pays for the extra ticks while it is active.
 */
export function advance(state: GameState, carry: number, real: number, multiplier = 1): number {
  let speed = gameSpeed(state) * multiplier;
  if (state.bank.active && !state.pending) {
    const extra = Math.min(state.bank.seconds, real * speed * (OFFLINE.bankSpeed - 1));
    state.bank.seconds -= extra;
    if (state.bank.seconds <= 0) state.bank.active = false;
    speed += real > 0 ? extra / real : 0;
  }
  let left = carry + real * speed;
  while (left >= TICK) {
    if (state.pending) return 0;
    step(state, TICK);
    left -= TICK;
  }
  return left;
}
