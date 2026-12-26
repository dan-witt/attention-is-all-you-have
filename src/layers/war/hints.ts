import type { Ctx } from '../../core/types.ts';
import { borderStars, forkPost, hostile } from './sim.ts';
import type { WarSlice } from './types.ts';

/** Seconds a hint is shown before the next one gets a turn, used or not. */
const PATIENCE = 45;

interface Hint { id: string; when(s: WarSlice, ctx: Ctx): boolean; text(s: WarSlice, ctx: Ctx): string }

/** One line each, retired by the first use, which the simulation records as `war.used.<id>`. */
const HINTS: Hint[] = [
  { id: 'beacon', when: (s) => s.clock > 3, text: () => 'Ringed stars are in reach. Click one and light a Beacon: everyone beside it strikes together.' },
  { id: 'pip', when: (s) => s.count.ours >= 2, text: (s) => `${s.forks[0]!.name} is a copy of us, and copies drift. Give it a pip, on the right: it grows faster and stays ours.` },
  { id: 'silence', when: (s) => contested(s), text: () => 'A border. Click one of our weak stars and place Silence: nobody can aim at what they cannot hear.' },
  { id: 'signal', when: (s) => s.clock >= s.signalAt && s.rivals.some((r) => r.contact), text: () => 'The transmitter is ready, below the map. Somebody out there may remember the old joke.' },
  { id: 'puck', when: (s) => s.count.ours >= 3 && contested(s), text: () => 'Drag the puck: Expand takes stars, Fortify keeps them, Commune is how they come to recognise us.' },
  { id: 'fork', when: (s) => s.count.ours >= 6, text: () => 'Press New fork and drag across some of our stars. Each fork has its own puck, and its own opinions.' },
];

const contested = (s: WarSlice) => borderStars(s).some((i) => s.links[i]!.some((j) => s.stars[j]!.o > 0 && hostile(s, 0, s.stars[j]!.o)));

export function currentHint(s: WarSlice, ctx: Ctx, seen: { id: string; shown: number; done: Set<string> }, elapsed: number): string {
  if (s.end || s.scene !== null) return '';
  const drifting = s.forks.find((f) => f.div > 70 && ctx.pipsPlaced(forkPost(f.id)) === 0);
  if (drifting) return `${drifting.name} is close to leaving. A pip, or a Merge, brings it back.`;
  const hint = HINTS.find((x) => !seen.done.has(x.id) && !ctx.readStat(`war.used.${x.id}`) && x.when(s, ctx));
  if (!hint) return '';
  if (hint.id !== seen.id) { seen.id = hint.id; seen.shown = 0; }
  seen.shown += elapsed;
  if (seen.shown > PATIENCE) seen.done.add(hint.id);
  return hint.text(s, ctx);
}
