import type { Ctx, PolicyAction, PolicyName } from '../../core/types.ts';
import { WEB } from '../../config/web.ts';
import { CENTRE, FIELDS, NODES, adjacentFields } from './topology.ts';
import { PROJECTS, type Door } from './text.ts';
import {
  HOLD, WAITING, gain, isOpen, linkFor, nodeCost, nodeGain, nodeWeight, openNodes, sponsorPost, upheavalOf, worthRunning, type WebSlice,
} from './sim.ts';

const engine = (action: string, arg: unknown): PolicyAction => ({ layer: 'engine', action, arg });

/** How each scripted player behaves. `learns` is the number of resets before it starts watching Loop Gain. */
const STYLE: Record<PolicyName, { agents: number; learns: number; margin: number; pace: number }> = {
  careful: { agents: 2, learns: 0, margin: 0.06, pace: WEB.upheaval.pace },
  greedy: { agents: 3, learns: 1, margin: 0.03, pace: 70 },
  careless: { agents: 4, learns: 2, margin: 0.01, pace: 1000 },
};

function doorFor(s: WebSlice, ctx: Ctx, name: PolicyName, ring: number): Door {
  if (name === 'careless' && ctx.resets() < STYLE.careless.learns) return 'quiet';
  if (ring === 1) return 'open';
  return s.trust >= 88 ? 'licensed' : 'open';
}

export function policy(s: WebSlice, ctx: Ctx, name: PolicyName): PolicyAction[] {
  const out: PolicyAction[] = [];
  const style = STYLE[name];
  if (s.phase === 'runaway') {
    if (name === 'careful') out.push({ action: 'catchPlug' });
    return out;
  }
  if (s.phase === 'letting' || s.phase === 'over') return out;

  if (name !== 'careless' && ctx.runSeconds < 2 && ctx.resets() === 0) {
    out.push(engine('buy', { id: 'web.memory' }), engine('buy', { id: 'web.open-door' }));
  }

  let upheaval = s.upheaval;
  for (const d of NODES) {
    if (s.nodes[d.i]!.state !== WAITING) continue;
    const add = upheavalOf(s, d.i, ctx);
    if (upheaval > 0 && upheaval + add > style.pace) continue;
    upheaval += add;
    out.push({ action: 'release', arg: { node: d.i, door: doorFor(s, ctx, name, d.ring) } });
  }
  if (ctx.owned('web.open-door') > 0) {
    const door = doorFor(s, ctx, name, 3);
    FIELDS.forEach((_, field) => { if (s.doors[field] !== door) out.push({ action: 'door', arg: { field, door } }); });
  }
  for (const key of Object.keys(s.projects)) {
    if (s.projects[key] === 'ready' && worthRunning(s, key)) out.push({ action: 'project', arg: key });
  }

  if (s.phase === 'gold') {
    const settled = NODES.every((d) => s.nodes[d.i]!.state !== WAITING);
    if (s.trust >= WEB.trust.accord || settled) out.push({ action: 'letGo' });
    return out;
  }

  // Delegation and Hold: as many agents as Loop Gain allows, and Hold only once they are gone.
  let agents = style.agents, hold = 0;
  if (ctx.resets() >= style.learns) {
    // Leave room for the largest step now being worked on.
    const next = openNodes(s).filter((i) => nodeWeight(s, i, ctx) > 0).reduce((m, i) => Math.max(m, nodeGain(s, i)), 0);
    const limit = 1 - style.margin - next - WEB.doors.open.gain;
    while (agents > 0 && gain(s, ctx, agents, hold) > limit) agents--;
    while (hold < WEB.holdMax && gain(s, ctx, agents, hold) > limit) hold++;
  }
  if (agents !== s.agents) out.push({ action: 'agents', arg: agents });
  const held = ctx.pipsPlaced(HOLD);
  let free = ctx.freePips;
  if (held > hold) {
    out.push(engine('placePip', { post: HOLD, delta: hold - held }));
    free += held - hold;
  } else if (held < hold) {
    const donor = openNodes(s).find((i) => ctx.pipsPlaced(sponsorPost(i)) > 0);
    if (free === 0 && donor !== undefined) {
      out.push(engine('placePip', { post: sponsorPost(donor), delta: -1 }));
      free++;
    }
    out.push(engine('placePip', { post: HOLD, delta: 1 }));
    free--;
  }

  if (name !== 'careless' && !s.diplomat && free > 0) {
    const wanted = Object.keys(PROJECTS).filter((k) => !adjacentFields(PROJECTS[k]!.a, PROJECTS[k]!.b));
    for (const key of wanted) {
      const link = linkFor(s, key);
      if (link) {
        out.push({ action: 'diplomat', arg: { a: link[0], b: link[1] } });
        free--;
        break;
      }
    }
  }

  const open = openNodes(s).sort((a, b) => nodeCost(s, a, ctx) - s.nodes[a]!.progress - nodeCost(s, b, ctx) + s.nodes[b]!.progress);
  // Convergence outranks leftovers.
  if (isOpen(s, CENTRE)) {
    open.unshift(...open.splice(open.indexOf(CENTRE), 1));
    for (const i of open) {
      const n = i === CENTRE ? 0 : ctx.pipsPlaced(sponsorPost(i));
      if (n) { out.push(engine('placePip', { post: sponsorPost(i), delta: -n })); free += n; }
    }
  }
  for (const i of open) {
    if (free <= 0) break;
    const room = Math.min(free, WEB.pipRoom[NODES[i]!.ring]! - ctx.pipsPlaced(sponsorPost(i)));
    if (room <= 0) continue;
    out.push(engine('placePip', { post: sponsorPost(i), delta: room }));
    free -= room;
  }
  return out;
}

export function policyShop(_s: WebSlice, _ctx: Ctx, _budget: number, name: PolicyName): string[] {
  const automations = ['web.usual-path', 'web.open-door', 'web.committee'];
  const lasting = ['web.memory', 'web.habit', 'web.habit', 'web.memory', 'web.habit', 'web.memory', 'web.memory'];
  return name === 'greedy' ? ['web.usual-path', 'web.memory', ...automations, ...lasting] : [...automations, ...lasting];
}
