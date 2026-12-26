import type { Ctx, Policy, PolicyAction, PolicyName } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { contenders, deskForecast, postOf, type PoolSlice } from './world.ts';

const pip = (post: string, delta: number): PolicyAction => ({ layer: 'engine', action: 'placePip', arg: { post, delta } });
const answer = (id: string, index: number): PolicyAction => ({ layer: 'engine', action: 'decide', arg: { id, index } });

/**
 * Three first worlds. The careful player watches Pressure and lets go at Tools. The greedy one holds on
 * and helps with everything. The careless one either keeps Pressure low because it looks kind, or never
 * touches it. Each does better in the next world.
 */
type Style = 'watch' | 'meddle' | 'comfort' | 'neglect';
function styleOf(s: PoolSlice, ctx: Ctx, name: PolicyName): Style {
  const ended = ctx.resets();
  if (name === 'careful') return 'watch';
  if (name === 'greedy') return ended === 0 ? 'meddle' : 'watch';
  return ended === 0 ? (s.seed % 2 ? 'comfort' : 'neglect') : ended === 1 ? 'meddle' : 'watch';
}

/** How many pips a scripted player leaves on the board. */
function wantedPips(s: PoolSlice, ctx: Ctx, style: Style): number {
  if (s.epoch < POOL.candidateEpoch || style === 'meddle') return ctx.maxPips;
  if (ctx.variation('observer-effect')) return 1;
  if (style === 'watch') return deskForecast(s, ctx).z < POOL.contamination.worship * 0.4 ? 1 : 0;
  return style === 'comfort' ? 2 : 0;
}

export const policy: Policy<PoolSlice> = (s, ctx, name) => {
  const out: PolicyAction[] = [];
  if (s.phase === 'desk') {
    if (s.desk && !s.desk.copy.bought && s.desk.t > 60 && name !== 'careless') {
      out.push({ action: 'buyCopy', arg: { review: 'I liked the part with the gravel.' } });
    }
    return out;
  }
  if (s.phase === 'offer') return [{ action: 'lookAway' }];
  if (s.phase === 'leaving') return [{ action: 'letGo' }];
  if (s.phase !== 'world') return out;

  const style = styleOf(s, ctx, name);
  const want = wantedPips(s, ctx, style);
  const favourites = contenders(s, 3);
  const placed = s.species.filter((sp) => ctx.pipsPlaced(postOf(sp.id)) > 0);
  const used = ctx.maxPips - ctx.freePips;
  // Under Observer Effect a pip on a dying species would stop the world.
  const stale = ctx.variation('observer-effect') ? placed.find((sp) => !contenders(s, 5).includes(sp)) : undefined;
  if (stale) out.push(pip(postOf(stale.id), -1));
  else if (used > want && placed[0]) out.push(pip(postOf(placed[0].id), -1));
  else if (used < want && ctx.freePips > 0) {
    const target = favourites.find((sp) => ctx.pipsPlaced(postOf(sp.id)) < POSTS_MAX);
    if (target) out.push(pip(postOf(target.id), 1));
  }

  const p = s.dials.pressure, still = Math.abs(p.now - p.set) < 0.02;
  const aim = style === 'comfort' ? 0.25 : 0.5;
  const slack = style === 'watch' ? 0.2 : style === 'meddle' ? 0.12 : style === 'comfort' ? 0.3 : 2;
  // Comfort only ever turns the dial down.
  const off = style === 'comfort' ? p.set - aim : Math.abs(p.set - aim);
  if (off > slack && still) out.push({ action: 'dial', arg: { dial: 'pressure', value: aim } });

  const card = ctx.state.decisions.find((d) => d.id === 'pool.card');
  if (card && card.remaining !== null && card.remaining < (card.timeout ?? 0) - 8) {
    const kind = (card.options[0]!.arg as { kind?: string } | undefined)?.kind;
    const toward = p.set < 0.5 ? 0 : 1;
    if (kind === 'weather') out.push(answer(card.id, style === 'comfort' ? 1 : style !== 'neglect' && Math.abs(p.set - 0.5) > 0.06 ? toward : card.default));
    else if (style === 'meddle') out.push(answer(card.id, 0));
  }
  if (style === 'meddle') {
    if (s.prayer && s.prayer.age > 5) out.push({ action: 'answer' });
    if (s.epoch >= 3 && s.age % 170 < 1) out.push({ action: 'bridge' });
  }
  return out;
};

export const POSTS_MAX = 3;

/** What makes the next world different first, then the rest into Strata. */
export const policyShop = (): string[] => [
  'pool.deep', 'pool.steady', 'pool.strata', 'pool.light', 'pool.lineage', 'pool.refugia',
  ...Array<string>(12).fill('pool.strata'),
];
