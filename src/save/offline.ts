import type { GameState } from '../core/types.ts';
import { OFFLINE } from '../config/meta.ts';
import { getCtx } from '../core/ctx.ts';
import { step } from '../core/engine.ts';
import { getModule } from '../core/registry.ts';

export interface OfflineReport {
  away: number;
  simulated: number;
  banked: number;
  stoppedEarly: boolean;
  lines: string[];
}

/** Simulates an absence of `seconds`. `now` returns milliseconds and only limits computation. */
export function runOffline(state: GameState, seconds: number, now: () => number): OfflineReport {
  const away = Math.min(seconds, OFFLINE.capSeconds);
  const loggedBefore = state.stats['engine.logged'] ?? 0;
  const started = now();
  const canRun = () => {
    const slice = state.slices[state.layer];
    if (!slice || state.pending) return false;
    const m = getModule(state.layer);
    const ctx = getCtx(state);
    return m.offlineSafe(slice, ctx) && !m.complete(slice, ctx) && (m.fail(slice, ctx)?.eta ?? 1) > 0;
  };

  let done = 0;
  while (away - done > 1e-6 && canRun()) {
    const size = now() - started > OFFLINE.budgetMs ? OFFLINE.budgetStep
      : done >= OFFLINE.coarseAfter ? OFFLINE.coarseStep : OFFLINE.fineStep;
    const dt = Math.min(size, away - done);
    step(state, dt, true);
    done += dt;
  }

  const stoppedEarly = away - done > 1e-6;
  const banked = Math.min(away - done, OFFLINE.bankCap - state.bank.seconds);
  state.bank.seconds += banked;
  return {
    away, simulated: done, banked, stoppedEarly,
    lines: state.log.filter((l) => l.n > loggedBefore).slice(-3).map((l) => l.text),
  };
}
