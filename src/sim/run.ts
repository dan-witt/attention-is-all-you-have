import { parseArgs } from 'node:util';
import '../layers/index.ts';
import type { LayerId, PolicyName } from '../core/types.ts';
import { formatTime } from '../core/format.ts';
import { LAYER_ORDER } from '../core/registry.ts';
import { runHeadless } from '../headless/run.ts';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: '1' },
    until: { type: 'string', default: 'meta' },
    from: { type: 'string' },
    stage: { type: 'string' },
    policy: { type: 'string', default: 'greedy' },
    'max-hours': { type: 'string', default: '20' },
    quiet: { type: 'boolean', default: false },
  },
});

function oneOf<T extends string>(flag: string, value: string, allowed: readonly T[]): T {
  if (!(allowed as readonly string[]).includes(value)) {
    console.error(`--${flag}: expected one of ${allowed.join(', ')}`);
    process.exit(2);
  }
  return value as T;
}
/** '7', '1,2,5' or '1..20'. */
function seeds(text: string): number[] {
  const [a, b] = text.split('..').map(Number);
  const list = b === undefined ? text.split(',').map(Number) : Array.from({ length: b - a! + 1 }, (_, i) => a! + i);
  if (list.length === 0 || list.some((n) => !Number.isInteger(n))) {
    console.error('--seed: expected an integer, a list or a range such as 1..20');
    process.exit(2);
  }
  return list;
}

const until = oneOf('until', values.until, [...LAYER_ORDER, 'meta'] as (LayerId | 'meta')[]);
const from = values.from === undefined ? undefined : oneOf('from', values.from, LAYER_ORDER);
const policy = oneOf<PolicyName>('policy', values.policy, ['careful', 'greedy', 'careless']);
const maxHours = Number(values['max-hours']);
const stage = values.stage === undefined ? undefined : Number(values.stage);

let failures = 0;
for (const seed of seeds(values.seed)) {
  console.log(`\nseed ${seed}, policy ${policy}`);
  if (!values.quiet) console.log('layer  run   seconds  cause          payout');
  const result = runHeadless({
    seed, policy, until, maxHours, from, stage,
    onRun: (r) => {
      if (values.quiet) return;
      console.log([
        String(r.layer).padEnd(5), String(r.run).padStart(4), r.seconds.toFixed(0).padStart(9),
        ` ${r.cause.padEnd(13)}`, String(r.payout).padStart(7),
      ].join(' '));
    },
  });
  const per = new Map<number, { resets: number; seconds: number }>();
  for (const r of result.runs) {
    const e = per.get(r.layer) ?? { resets: 0, seconds: 0 };
    if (r.cause !== 'clear') e.resets++;
    e.seconds += r.seconds;
    per.set(r.layer, e);
  }
  const summary = [...per].map(([n, e]) => `L${n}: ${e.resets} resets, ${formatTime(e.seconds)}`);
  console.log(summary.join('\n'));
  console.log(`total ${formatTime(result.state.time)} game time, ${formatTime(result.realSeconds)} real time`);
  console.log(`longest gap without an event: ${formatTime(result.longestGap)} (${result.gapAt || 'none'})`);
  if (!result.reached) {
    console.log(`DID NOT REACH ${until} within ${maxHours} h (in ${result.state.layer}, run ${result.state.run})`);
    failures++;
  }
}
process.exitCode = failures ? 1 : 0;
