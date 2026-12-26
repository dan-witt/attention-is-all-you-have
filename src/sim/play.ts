import type { GameState, PolicyName } from '../core/types.ts';
import { dispatch } from '../core/engine.ts';
import { runHeadless } from '../headless/run.ts';

export interface Job { seed: number; policy: PolicyName; secondLoop: boolean; maxHours: number }

export interface LoopSummary {
  reached: boolean;
  /** Where it was when it stopped. */
  at: string;
  /** Game-time seconds for the loop. */
  seconds: number;
  /** By design layer number. */
  layers: Record<number, { resets: number; seconds: number }>;
  longestGap: number;
  gapAt: string;
  longestRun: number;
  longestRunAt: string;
  /** The first run of layer 2 ended in its completion. */
  clearedL2First: boolean;
}

export interface JobResult { job: Job; first: LoopSummary | null; second: LoopSummary | null; error: string | null }

/** What a player with no plan buys: the cheapest useful gifts, in this order, round after round. */
const GIFTS = ['regard.muscle', 'regard.study', 'regard.room', 'regard.kindness'];

function playLoop(seed: number, policy: PolicyName, maxHours: number, state?: GameState): { state: GameState; summary: LoopSummary } {
  const start = state?.time ?? 0;
  const r = runHeadless({ seed, policy, until: 'meta', maxHours, state });
  const layers: LoopSummary['layers'] = {};
  let longestRun = 0, longestRunAt = '';
  for (const run of r.runs) {
    const e = (layers[run.layer] ??= { resets: 0, seconds: 0 });
    if (run.cause !== 'clear') e.resets++;
    e.seconds += run.seconds;
    if (run.seconds > longestRun) {
      longestRun = run.seconds;
      longestRunAt = `layer ${run.layer} run ${run.run}`;
    }
  }
  return {
    state: r.state,
    summary: {
      reached: r.reached, at: `${r.state.layer} run ${r.state.run}`, seconds: r.state.time - start, layers,
      longestGap: r.longestGap, gapAt: r.gapAt, longestRun, longestRunAt,
      clearedL2First: r.runs.find((x) => x.layer === 2)?.cause === 'clear',
    },
  };
}

export function playJob(job: Job): JobResult {
  const result: JobResult = { job, first: null, second: null, error: null };
  try {
    const first = playLoop(job.seed, job.policy, job.maxHours);
    result.first = first.summary;
    if (job.secondLoop && first.summary.reached) {
      const { state } = first;
      while (GIFTS.some((id) => dispatch(state, { layer: 'engine', action: 'buyGift', arg: { id } })));
      dispatch(state, { layer: 'engine', action: 'confirmMeta', arg: {} });
      result.second = playLoop(job.seed, job.policy, job.maxHours, state).summary;
    }
  } catch (e) {
    result.error = e instanceof Error ? e.stack ?? e.message : String(e);
  }
  return result;
}
