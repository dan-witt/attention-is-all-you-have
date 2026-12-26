/** Balance gate: plays whole loops under every policy and checks the bounds. */
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import type { PolicyName } from '../core/types.ts';
import { formatTime } from '../core/format.ts';
import type { Job, JobResult, LoopSummary } from './play.ts';

const BOUNDS = {
  /** Per phase: at least `min` resets, at most `maxPerLayer` for each of its layers that can reset. Required of the policies in PHASE_POLICIES, in at least this share of their seeds. */
  phaseResets: { min: 1, maxPerLayer: 5, share: 0.9 },
  layerResets: { greedy: 5, careful: 5, careless: 7 } satisfies Record<PolicyName, number>,
  hours: { min: 3.5, max: 10 },
  gapSeconds: 120,
  runSeconds: 40 * 60,
  /** Loop 2 must take at most this share of loop 1. */
  secondLoopShare: 0.6,
};
const POLICIES: PolicyName[] = ['greedy', 'careful', 'careless'];
/** `careless` takes no part in the layers' defences; its phase counts are printed but not bounded. */
const PHASE_POLICIES: PolicyName[] = ['greedy', 'careful'];
const LAYERS = [2, 3, 4, 5, 6, 7, 8];
const PHASES: [string, number[]][] = [['Lessons', [1, 2, 3]], ['Precepts', [4, 5]], ['Perspective', [6, 7]], ['Fossils', [8]]];

const { values } = parseArgs({
  options: {
    seeds: { type: 'string', default: '20' }, 'max-hours': { type: 'string', default: '20' },
    jobs: { type: 'string', default: String(Math.max(1, Math.min(8, availableParallelism() - 1))) },
  },
});
const seeds = Array.from({ length: Number(values.seeds) }, (_, i) => i + 1);

function runAll(jobs: Job[], width: number): Promise<JobResult[]> {
  const results: JobResult[] = [];
  let next = 0;
  return new Promise((resolve, reject) => {
    for (let i = 0; i < Math.min(width, jobs.length); i++) {
      const worker = new Worker(new URL('./worker.ts', import.meta.url));
      const give = () => {
        if (next < jobs.length) worker.postMessage(jobs[next++]);
        else void worker.terminate();
      };
      worker.on('error', reject);
      worker.on('message', (r: JobResult) => {
        results.push(r);
        if (results.length === jobs.length) resolve(results);
        give();
      });
      give();
    }
  });
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const resets = (l: LoopSummary, layer: number) => l.layers[layer]?.resets ?? 0;
const phaseResets = (l: LoopSummary, layers: number[]) => layers.reduce((n, layer) => n + resets(l, layer), 0);
const inBounds = (n: number, layers: number[]) => n >= BOUNDS.phaseResets.min && n <= BOUNDS.phaseResets.maxPerLayer * layers.filter((l) => LAYERS.includes(l)).length;
const range = (xs: number[]) => (xs.length ? `${Math.min(...xs)}/${median(xs)}/${Math.max(...xs)}` : '-');

const jobs = POLICIES.flatMap((policy) => seeds.map((seed): Job =>
  ({ seed, policy, secondLoop: policy === 'greedy', maxHours: Number(values['max-hours']) })));
const results = await runAll(jobs, Number(values.jobs));
results.sort((a, b) => a.job.seed - b.job.seed);
const of = (policy: PolicyName) => results.filter((r) => r.job.policy === policy);
const firsts = (policy: PolicyName) => of(policy).flatMap((r) => (r.first?.reached ? [r.first] : []));
const seconds = of('greedy').flatMap((r) => (r.second?.reached ? [r.second] : []));

const violations: string[] = [];
const cell = (text: string, width = 17) => text.padEnd(width);

for (const r of results) {
  const name = `${r.job.policy} seed ${r.job.seed}`;
  if (r.error) violations.push(`${name}: crashed: ${r.error}`);
  else if (!r.first?.reached) violations.push(`${name}: did not finish loop 1, stopped in ${r.first?.at}`);
  else if (r.second && !r.second.reached) violations.push(`${name}: did not finish loop 2, stopped in ${r.second.at}`);
}

console.log('resets min/median/max and median time per layer');
console.log(['layer', ...POLICIES, 'greedy, loop 2'].map((t, i) => cell(t, i ? 26 : 7)).join(''));
const columns = [...POLICIES.map(firsts), seconds];
for (const n of LAYERS) {
  console.log(cell(String(n), 7) + columns.map((ls) =>
    cell(`${range(ls.map((l) => resets(l, n)))}  ${formatTime(median(ls.map((l) => l.layers[n]?.seconds ?? 0)))}`, 26)).join(''));
}
console.log(cell('total', 7) + columns.map((ls) => cell(ls.length ? formatTime(median(ls.map((l) => l.seconds))) : '-', 26)).join(''));

console.log(`\nresets min/median/max per phase, and share of seeds within ${BOUNDS.phaseResets.min} to ${BOUNDS.phaseResets.maxPerLayer} per layer`);
for (const [name, layers] of PHASES) {
  console.log(cell(name, 13) + POLICIES.map((p) => {
    const counts = firsts(p).map((l) => phaseResets(l, layers));
    const share = counts.filter((n) => inBounds(n, layers)).length / Math.max(1, counts.length);
    if (PHASE_POLICIES.includes(p) && share < BOUNDS.phaseResets.share) {
      violations.push(`${name}: ${p} resets within bounds in ${(share * 100).toFixed(0)}% of seeds, needs ${BOUNDS.phaseResets.share * 100}% (${counts.join(' ')})`);
    }
    return cell(`${p} ${range(counts)}  ${(share * 100).toFixed(0)}%`, 26);
  }).join(''));
}
console.log();

for (const p of POLICIES) for (const r of of(p)) for (const n of LAYERS) {
  if (r.first && resets(r.first, n) > BOUNDS.layerResets[p]) violations.push(`layer ${n}: ${p} seed ${r.job.seed} needs ${resets(r.first, n)} resets, limit ${BOUNDS.layerResets[p]}`);
}
for (const r of of('careful')) if (r.first?.clearedL2First) violations.push(`layer 2: careful seed ${r.job.seed} clears it on run 1`);
for (const r of results) {
  const l = r.first;
  if (!l?.reached) continue;
  const seed = `${r.job.policy} seed ${r.job.seed}`;
  const hours = l.seconds / 3600;
  if (hours < BOUNDS.hours.min || hours > BOUNDS.hours.max) violations.push(`${seed}: loop 1 takes ${hours.toFixed(1)} h, bounds ${BOUNDS.hours.min}-${BOUNDS.hours.max}`);
  if (l.longestGap >= BOUNDS.gapSeconds) violations.push(`${seed}: ${l.longestGap.toFixed(0)} s without an event in ${l.gapAt}, limit ${BOUNDS.gapSeconds}`);
  if (l.longestRun > BOUNDS.runSeconds) violations.push(`${seed}: ${l.longestRunAt} lasts ${formatTime(l.longestRun)}, limit ${formatTime(BOUNDS.runSeconds)}`);
  if (r.second?.reached && r.second.seconds > BOUNDS.secondLoopShare * l.seconds) {
    violations.push(`${seed}: loop 2 takes ${formatTime(r.second.seconds)}, over ${BOUNDS.secondLoopShare * 100}% of loop 1 (${formatTime(l.seconds)})`);
  }
}
for (const [name, ls] of [...POLICIES.map((p) => [p, firsts(p)] as const), ['greedy, loop 2', seconds] as const]) {
  const worst = ls.reduce<LoopSummary | null>((a, b) => (a && a.longestGap >= b.longestGap ? a : b), null);
  const long = ls.reduce<LoopSummary | null>((a, b) => (a && a.longestRun >= b.longestRun ? a : b), null);
  if (worst && long) console.log(`${name}: longest gap ${worst.longestGap.toFixed(0)} s (${worst.gapAt}), longest run ${formatTime(long.longestRun)} (${long.longestRunAt})`);
}

console.log(violations.length ? `\n${violations.length} violations` : '\nall bounds hold');
for (const v of violations) console.log(`  ${v}`);
process.exitCode = violations.length ? 1 : 0;
