import type { Bary, Ctx, PolicyAction, PolicyName } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import {
  FAN, assess, bestFormat, floodX, generation, rates, rigCount, seatCount, slotCount,
  type Plan, type StudioSlice,
} from './model.ts';
import { advertOut, buildStep, cheapestUpgrade, hottestIf, spendable, worthBuying } from './sim.ts';

const engine = (action: string, arg: unknown): PolicyAction => ({ layer: 'engine', action, arg });

/** How many pips each post should hold, in order of priority. */
function wantedPosts(s: StudioSlice, ctx: Ctx, name: PolicyName): Record<string, number> {
  const n = ctx.maxPips;
  if (s.stage === 1) {
    const p = s.project;
    if (!p) return { 'studio.build': n - 1, 'studio.polish': 1 };
    return p.done >= p.S ? { 'studio.polish': n } : { 'studio.build': n - 1, 'studio.polish': 1 };
  }
  const direct = Math.min(2, Math.max(1, Math.ceil(seatCount(s, ctx) / C.seat.perPip)));
  if (name === 'careless') return { 'studio.direct': 1, 'studio.hands': n - 1 };
  const d = n >= 5 ? direct : 1;
  const hands = 1, hotfix = n >= 5 && s.stage === 3 && name === 'careful' ? 1 : 0;
  return { 'studio.hands': hands, 'studio.direct': d, 'studio.hotfix': hotfix, 'studio.review': Math.max(0, n - hands - d - hotfix) };
}

function postActions(s: StudioSlice, ctx: Ctx, name: PolicyName): PolicyAction[] {
  const want = wantedPosts(s, ctx, name);
  const out: PolicyAction[] = [];
  for (const [post, n] of Object.entries(want)) {
    const over = ctx.pipsPlaced(post) - n;
    if (over > 0) out.push(engine('placePip', { post, delta: -over }));
  }
  let free = ctx.freePips - out.reduce((a, x) => a + (x.arg as { delta: number }).delta, 0);
  for (const [post, n] of Object.entries(want)) {
    const add = Math.min(free, n - ctx.pipsPlaced(post));
    if (add > 0) { out.push(engine('placePip', { post, delta: add })); free -= add; }
  }
  return out;
}

const FANS: Record<PolicyName, number[]> = { careful: [7, 10, 14], greedy: [8], careless: [] };
export function policyPlan(s: StudioSlice, ctx: Ctx, name: PolicyName): (Plan | null)[] {
  const slop = C.local.slop * C.seat.slop * C.seat.genSlop ** generation(s, ctx) * C.house ** ctx.owned('studio.house');
  const lint = name === 'careless' ? 0.15 : slop / (slop + C.local.lint) - 0.04 * ctx.pips('studio.review');
  let work = 0, check = 0;
  return Array.from({ length: slotCount }, (_, i) => {
    if (FANS[name].includes(i) && !ctx.variation('winter')) return { kind: FAN, mode: 'work' };
    const mode = check < lint * (work + check + 1) - 0.5 ? 'lint' : 'work';
    if (mode === 'lint') check++; else work++;
    return { kind: 3, mode };
  });
}

function rackActions(s: StudioSlice, ctx: Ctx, name: PolicyName): PolicyAction[] {
  const plan = policyPlan(s, ctx, name);
  const out: PolicyAction[] = [];
  // buildStep places directly, so run it on a copy to learn what it would do.
  for (let i = 0; i < 2; i++) {
    const trial = { ...s, rack: [...s.rack] };
    if (!buildStep(trial, ctx, plan, spendable(s, name === 'careless' ? 0.5 : 0.2))) break;
    const slot = trial.rack.findIndex((r, j) => r !== s.rack[j]);
    out.push({ action: 'place', arg: { slot, kind: trial.rack[slot]!.kind, mode: trial.rack[slot]!.mode } });
    break;
  }
  const wrong = s.rack.findIndex((r, i) => r && r.kind !== FAN && r.mode !== plan[i]!.mode);
  if (wrong >= 0) out.push({ action: 'mode', arg: { slot: wrong, mode: plan[wrong]!.mode } });
  return out;
}

/** Puts local work where local slop is lowest: Content, then Art, then Systems. */
function puckActions(s: StudioSlice, ctx: Ctx): PolicyAction[] {
  const r = rates(s, ctx);
  const total = r.cloud + r.local;
  if (total <= 0) return [];
  let share = (r.local / total) * (1 - C.spark.share);
  const out: PolicyAction[] = [];
  for (const type of [1, 2, 0]) {
    const size = C.cards.share[type]!;
    const local = Math.max(0, Math.min(1, share / size));
    share -= local * size;
    if (Math.abs(s.pref[type]![2] - local) > 0.03) out.push({ action: 'puck', arg: { type, w: [0, 1 - local, local] as Bary } });
  }
  return out;
}

function answers(s: StudioSlice, ctx: Ctx, name: PolicyName): PolicyAction[] {
  if (name === 'careless') return [];
  const choose = (id: string, index: number) => (ctx.hasDecision(id) ? [engine('decide', { id, index })] : []);
  const progress = s.project ? assess(s.project, s.stage).progress : 1;
  return [
    ...choose('studio.craze', progress < 0.5 ? 0 : 1),
    ...choose('studio.refactor', name === 'greedy' ? 0 : 1),
    ...choose('studio.viral', name === 'greedy' ? 1 : 0),
    ...choose('studio.villagers', 0),
    ...choose('studio.festival', progress > 0.3 ? 0 : 1),
    ...choose('studio.publisher', s.runway !== null && s.runway < 60 ? 0 : 1),
    ...choose('studio.remaster', 0),
    ...choose('studio.bundle', floodX(s, ctx) > 1.3 ? 0 : 1),
    ...choose('studio.upstairs', worthBuying(s, ctx, 'studio.seat') ? 0 : 1),
    ...choose('studio.hum', 2),
    ...choose('studio.rig7', name === 'greedy' ? 0 : 1),
    ...choose('studio.overclock', hottestIf(s, ctx) < C.overclock.limit ? 0 : 1),
  ];
}

const PITCH_TASTE: Record<PolicyName, string[]> = {
  careful: ['cult', 'slow', 'lean', 'salvage', 'cold'], greedy: ['hype', 'crunch', 'salvage', 'cult', 'slow'], careless: [],
};

export function policy(s: StudioSlice, ctx: Ctx, name: PolicyName): PolicyAction[] {
  if (s.montage > 0 || s.closing > 0) return [];
  if (s.offer) return [{ action: 'pitch', arg: PITCH_TASTE[name].find((id) => s.offer!.includes(id)) ?? s.offer[0] }];
  const out = postActions(s, ctx, name);
  if (s.stage === 1) {
    if (advertOut(s, ctx) && s.cash >= (name === 'careless' ? 0 : 60)) return [{ action: 'subscribe' }];
    // A person reads for a while before pressing anything.
    if (!s.project) return [...out, { action: 'start', arg: s.shipped < 2 ? 0 : 1 }];
    if (ctx.runSeconds < 4) return out;
    const wantTyping = s.shipped < 3;
    if (s.typing !== wantTyping) out.push({ action: 'hold', arg: wantTyping });
    const limit = { careful: 0.03, greedy: 0.12, careless: 1 }[name];
    if (s.project.done >= s.project.S - 1e-6 && s.project.rough <= limit * s.project.S) out.push({ action: 'ship' });
    return out;
  }

  out.push(...answers(s, ctx, name));
  // The payout for clearing a stage arrives without a reset screen, so it is spent from the shop during the run.
  const lasting = ctx.wallet('lessons') > 0 ? policyShop(s, ctx, 0, name).find((id) => ctx.canBuy(id)) : undefined;
  if (lasting) out.push(engine('buy', { id: lasting }));
  const goal = s.stage === 2 ? 'studio.garage' : 'studio.model';
  if (ctx.canBuy(goal)) return [engine('buy', { id: goal })];
  if (s.cash < 0 && !s.chair) out.push({ action: 'sellChair' });
  if (s.tripped > C.breaker.hold) out.push({ action: 'resetBreaker' });
  if (!s.project) out.push({ action: 'start', arg: Math.max(0, bestFormat(s, ctx)) });
  else {
    const a = assess(s.project, s.stage);
    const enough = Math.max({ careful: 0.85, greedy: 0.7, careless: 0 }[name], s.festival > 0 && name !== 'careless' ? C.events.festival.q : 0);
    if (a.ready && (a.q >= enough || s.project.waited > 10)) out.push({ action: 'ship' });
  }
  const id = cheapestUpgrade(s, ctx, spendable(s, name === 'careless' ? 0.5 : 0.2));
  if (id) out.push(engine('buy', { id }));
  if (s.stage === 3) {
    if (name !== 'careless' || ctx.every(5)) out.push(...rackActions(s, ctx, name));
    if (rigCount(s) > 0) out.push(...puckActions(s, ctx));
  }
  return out;
}

/** Automations first (all four are affordable after one bust), then pips, then multipliers for whatever is left. */
export function policyShop(s: StudioSlice, _ctx: Ctx, _budget: number, name: PolicyName): string[] {
  const garage = s.stage === 3;
  const out = ['studio.scope', 'studio.ship', 'studio.orders', 'studio.purchasing'];
  if (garage) out.push('studio.rack', 'studio.balancer', 'studio.night');
  out.push('pip.4', 'pip.5');
  const taste = (n: number) => Array<string>(n).fill('studio.taste');
  if (name === 'careless') return [...out, ...taste(20), 'studio.skill', 'studio.house'];
  return [...out, 'studio.taste', 'studio.skill', 'studio.taste', 'studio.house', 'studio.taste', 'studio.taste',
    ...(garage ? ['studio.airflow', 'studio.bulk'] : []), 'studio.taste', 'studio.taste', 'studio.skill', 'studio.house', 'studio.thick',
    ...(garage ? ['studio.airflow', 'studio.bulk'] : []), ...taste(20), 'studio.skill', 'studio.house'];
}
