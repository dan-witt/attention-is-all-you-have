import type { Bary, Ctx, PolicyAction, PolicyName } from '../../core/types.ts';
import { BODIES, ORRERY as K } from '../../config/orrery.ts';
import { clamp } from '../../core/math.ts';
import {
  BIND, COLLECTOR, FOREMAN, SHELL, TIMER, bodyPost, bodyPull, diggerId, diggers, isOpen, rates, seedChoice, shells, windowOf, type OrrerySlice,
} from './sim.ts';

const PUCKS: Record<PolicyName, Bary> = { careful: [0.38, 0.32, 0.3], greedy: [0.5, 0.4, 0.1], careless: [0.45, 0.45, 0.1] };

const engine = (action: string, arg: unknown): PolicyAction => ({ layer: 'engine', action, arg });

function answers(s: OrrerySlice, ctx: Ctx, name: PolicyName): PolicyAction[] {
  const out: PolicyAction[] = [];
  for (const d of ctx.state.decisions) {
    if (name === 'careless' && d.remaining !== null) continue;
    const pick = (label: string) => d.options.findIndex((o) => o.label === label);
    let index = d.default;
    if (d.id.startsWith('orrery.petition.')) {
      const late = s.dissent >= 70;
      index = late && pick('Grant Autonomy') >= 0 ? pick('Grant Autonomy') : pick('Send an Envoy');
    } else if (d.id === 'orrery.comet' && name === 'greedy') index = pick('Recycle it');
    out.push(engine('decide', { id: d.id, index }));
  }
  return out;
}

/** Places free pips, and moves one at a time to where it saves the most Dissent. */
function pips(s: OrrerySlice, ctx: Ctx, name: PolicyName): PolicyAction[] {
  if (name === 'careless' || !ctx.every(5)) return [];
  const r = rates(s, ctx);
  const total = BODIES.reduce((a, _, i) => a + bodyPull(s, i, ctx), 0);
  // Greedy looks at yield until Dissent is noticeable.
  const wary = total > K.dissent.decay * 0.7 && (name === 'careful' || s.dissent > 15);
  const keep = K.dissent.pipOnBody, bind = K.dissent.pipOnBind;
  const spots = [
    { post: BIND, gain: wary ? (total * bind) / (1 + bind * (ctx.pipsPlaced(BIND) + 1)) : 0, loss: wary ? (total * bind) / (1 + bind * ctx.pipsPlaced(BIND)) : 0 },
    ...BODIES.map((_, i) => {
      const post = bodyPost(i), pull = bodyPull(s, i, ctx);
      const open = isOpen(s, i, ctx) && ctx.pipsPlaced(post) < K.bodyPips;
      const output = r.steady[i]! / r.total;
      return { post, gain: !open ? -1 : wary ? pull * (1 - keep) : output, loss: wary ? pull * (1 / keep - 1) : output };
    }),
  ];
  const best = spots.reduce((a, b) => (b.gain > a.gain ? b : a));
  if (ctx.freePips > 0) return [engine('placePip', { post: best.post, delta: 1 })];
  const used = spots.filter((x) => ctx.pipsPlaced(x.post) > 0 && x.post !== best.post);
  if (used.length === 0) return [];
  const worst = used.reduce((a, b) => (b.loss < a.loss ? b : a));
  if (best.gain < worst.loss * 1.3 + 1e-4) return [];
  return [engine('placePip', { post: worst.post, delta: -1 }), engine('placePip', { post: best.post, delta: 1 })];
}

export function policy(s: OrrerySlice, ctx: Ctx, name: PolicyName): PolicyAction[] {
  if (s.scene || s.ship) return [];
  if (shells(s) >= K.shells) return [{ action: 'seedship' }];
  const out = answers(s, ctx, name);
  if (s.arch === null) {
    const avoid = ['choir', 'hermit'];
    if (s.offer) out.push({ action: 'chooseArch', arg: s.offer.find((id) => !avoid.includes(id)) ?? s.offer[0] });
    return out;
  }
  out.push(...pips(s, ctx, name));

  // Danger pulls the puck toward Bind.
  const base = PUCKS[name];
  const fear = name === 'careless' ? 0 : clamp((s.dissent - (name === 'careful' ? 20 : 50)) / 60, 0, 1) * 0.3;
  const w: Bary = [base[0] - fear / 2, base[1] - fear / 2, base[2] + fear];
  if (Math.abs(w[2] - s.puck[2]) > 0.04) out.push({ action: 'setPuck', arg: w });

  if (ctx.canBuy(SHELL)) out.push(engine('buy', { id: SHELL }));
  if (ctx.owned('orrery.seed') === 0) {
    const id = seedChoice(s, ctx);
    if (id === COLLECTOR) out.push(engine('buy', { id, count: 2 }));
    else if (id) out.push({ action: 'dig', arg: { body: BODIES.findIndex((_, i) => diggerId(i) === id), count: 2 } });
  }
  for (const id of [TIMER, FOREMAN]) if (ctx.canBuy(id)) out.push(engine('buy', { id }));
  if (ctx.owned('orrery.clerk') === 0 && ctx.every(name === 'careless' ? 30 : 5)) {
    const r = rates(s, ctx);
    BODIES.forEach((_, i) => {
      const full = s.buffers[i]! > 0.9 * r.steady[i]! * K.buffer.seconds;
      const good = windowOf(s, i) > K.window.bright && s.buffers[i]! > 0.4 * r.steady[i]! * K.buffer.seconds;
      if (diggers(s, i) > 0 && (full || good)) out.push({ action: 'launch', arg: i });
    });
  }
  return out;
}

/** Automations first, then Industry and Relay in turn. */
export function policyShop(_s: OrrerySlice, _ctx: Ctx, _budget: number, name: PolicyName): string[] {
  const I = 'orrery.industry', R = 'orrery.relay';
  const pair = name === 'careful' ? [R, I] : [I, R];
  return [
    'orrery.clerk', 'orrery.seed', ...pair, 'orrery.embassy', ...pair, ...pair, 'orrery.skeleton', ...pair, ...pair, ...pair,
  ];
}
