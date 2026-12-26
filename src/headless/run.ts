import type { GameState, LayerId, PolicyName, RunRecord } from '../core/types.ts';
import { TICK } from '../config/meta.ts';
import { autoStep } from '../core/autoplay.ts';
import { gameSpeed } from '../core/clock.ts';
import { jumpTo } from '../core/debug.ts';
import { newGame } from '../core/reset.ts';

export interface HeadlessOptions {
  /** Continue this game instead of starting one from `seed`. */
  state?: GameState;
  seed: number;
  policy: PolicyName;
  /** Stop when this layer completes, or at the first meta reset screen. */
  until: LayerId | 'meta';
  maxHours: number;
  from?: LayerId;
  stage?: number;
  onRun?(r: RunRecord): void;
}

export interface HeadlessResult {
  state: GameState;
  reached: boolean;
  runs: RunRecord[];
  /** Real-time seconds, accounting for game speed. */
  realSeconds: number;
  /** Longest stretch without a purchase, decision, achievement, run end or `beats` stat. */
  longestGap: number;
  gapAt: string;
}

export function runHeadless(o: HeadlessOptions): HeadlessResult {
  const state = o.state ?? newGame(o.seed);
  const start = state.time;
  if (o.from) jumpTo(state, o.from, o.stage);
  const runs: RunRecord[] = [];
  let recorded = state.stats['engine.runs'] ?? 0, real = 0, beat = '', beatAt = state.time, longestGap = 0, gapAt = '';
  const reached = () => (o.until === 'meta' ? state.pending?.kind === 'meta' : state.completed.includes(o.until));

  while (!reached() && state.time - start < o.maxHours * 3600) {
    const layer = state.layer;
    const speed = gameSpeed(state);
    const before = state.time;
    autoStep(state, TICK, o.policy);
    real += (state.time - before) / speed;

    const total = state.stats['engine.runs'] ?? 0;
    if (total > recorded) {
      for (const r of state.runs.slice(recorded - total)) {
        runs.push(r);
        o.onRun?.(r);
      }
      recorded = total;
    }
    const s = state.stats;
    const key = [s['engine.purchases'], s['engine.decisions'], s.beats, state.achievements.length, total, layer].join();
    if (key !== beat) {
      beat = key;
      beatAt = state.time;
    } else if (state.time - beatAt > longestGap) {
      longestGap = state.time - beatAt;
      gapAt = `${layer} run ${state.run}`;
    }
  }
  return { state, reached: reached(), runs, realSeconds: real, longestGap, gapAt };
}
