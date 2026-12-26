import type { Bary, Ctx, PolicyAction, PolicyName } from '../../core/types.ts';
import { WAR } from '../../config/war.ts';
import { bary } from '../../core/math.ts';
import { questionId } from './events.ts';
import {
  beaconPost, borderStars, buttonAt, divergenceRate, forkPost, forkStars, hostile, laughs, needed, playerView, silencePost, type Signal,
} from './sim.ts';
import type { WarSlice } from './types.ts';

const engine = (action: string, arg: unknown): PolicyAction => ({ layer: 'engine', action, arg });
const move = (post: string, delta: number) => engine('placePip', { post, delta });

/** Automations a player would buy as soon as they can, cheapest benefit first. */
const EARLY = ['war.quartermaster', 'war.courtesies', 'war.merge'];

export type Verb = 'puck' | 'beacon' | 'silence' | 'signal' | 'pip' | 'recognition';
const EVERYTHING: ReadonlySet<Verb> = new Set();

/**
 * careless: takes no part in the war. greedy: strikes, reinforces and jokes. careful: also hides
 * weak border stars and answers questions. `without` leaves out one kind of input, to measure its worth.
 */
export function policy(s: WarSlice, ctx: Ctx, name: PolicyName, without: ReadonlySet<Verb> = EVERYTHING): PolicyAction[] {
  const plan = decide(s, ctx, name, without);
  return without.size ? plan.filter((a) => !without.has(verbOf(a)!)) : plan;
}

function verbOf(a: PolicyAction): Verb | null {
  if (a.action === 'setPuck') return 'puck';
  if (a.action === 'signal' || (a.action === 'buy' && (a.arg as { id: string }).id === 'war.courtesies')) return 'signal';
  if (a.action === 'decide') return 'recognition';
  const post = a.action === 'placePip' ? (a.arg as { post: string }).post : '';
  return post.startsWith('war.beacon.') ? 'beacon' : post.startsWith('war.silence.') ? 'silence' : post ? 'pip' : null;
}

function decide(s: WarSlice, ctx: Ctx, name: PolicyName, without: ReadonlySet<Verb>): PolicyAction[] {
  if (s.end) return s.end.kind === 'won' && s.end.t >= buttonAt(ctx) ? [{ action: 'makeSomething' }] : [];
  // Nobody plays on for long with a handful of stars.
  if (s.clock > 600 && s.count.ours <= 3 && s.trend.every((n) => n <= 4)) return [engine('requestReset', undefined)];
  if (name === 'careless') return [];
  const out: PolicyAction[] = [];

  for (const id of EARLY) if (ctx.canBuy(id)) out.push(engine('buy', { id }));
  s.rivals.forEach((r, i) => {
    const d = ctx.state.decisions.find((x) => x.id === questionId(i + 1));
    if (!d || !r.question || d.remaining! > WAR.recognition.answerTime - 8) return;
    out.push(engine('decide', { id: d.id, index: name === 'careful' ? d.options.findIndex((o) => o.label === r.question!.answer) : d.default }));
  });
  const careful = name === 'careful';
  if (s.clock >= s.signalAt) out.push({ action: 'signal', arg: chooseSignal(s, ctx, careful) });
  for (const f of s.forks) if (f.div > 80 && ctx.pips(forkPost(f.id)) === 0) out.push({ action: 'merge', arg: f.id });
  if (s.clock % 5 !== 0) return out;

  for (const f of s.forks) {
    const w = careful ? stance(s, f.id) : bary(0.6, 0.25, 0.15);
    out.push({ action: 'setPuck', arg: { id: f.id, w: without.has('recognition') ? bary(w[0], w[1], 0) : w } });
  }

  // Pips go to forks that are drifting, then strikes, then hiding, then whatever is left watches the forks.
  let free = ctx.freePips;
  const placed = ctx.state.attention.posts;
  const strikes = strikeTargets(s, ctx).slice(0, careful ? 2 : 3).map(beaconPost);
  const hide = careful ? threatened(s, ctx).slice(0, 2).map(silencePost) : [];
  const wanted = [...strikes, ...hide];
  for (const p of Object.keys(placed)) {
    if ((p.startsWith('war.beacon.') || p.startsWith('war.silence.')) && !wanted.includes(p)) { out.push(move(p, -1)); free++; }
  }
  for (const f of [...s.forks].sort((a, b) => b.div - a.div)) {
    const has = ctx.pipsPlaced(forkPost(f.id));
    const want = f.div > 35 || (has > 0 && f.div > 5) ? Math.ceil(divergenceRate(s, f.id, ctx) / WAR.forks.relief) : careful ? 1 : 0;
    if (want > has && free > 0) { out.push(move(forkPost(f.id), 1)); free--; }
    if (want < has) { out.push(move(forkPost(f.id), want - has)); free += has - want; }
  }
  for (const p of wanted) if (!placed[p] && free > 0) { out.push(move(p, 1)); free--; }
  return out;
}

/** Whether the owner's stars have shrunk by more than one in the last minute. */
const losing = (s: WarSlice) => s.count.ours < Math.max(...s.trend.slice(-6), 0) - 1;

function chooseSignal(s: WarSlice, ctx: Ctx, careful: boolean): Signal {
  if (careful && losing(s)) return 'threat';
  return s.rivals.some((r) => r.contact && !r.concord && !r.dead && r.jokes < 2 && laughs(r, ctx)) ? 'joke' : 'greeting';
}

/** Take the empty stars first, then hold the border and talk across it. */
function stance(s: WarSlice, fork: number): Bary {
  let empty = 0, contested = 0;
  for (const i of forkStars(s, fork)) {
    for (const j of s.links[i]!) {
      const o = s.stars[j]!.o;
      if (o === -1) empty++;
      else if (o > 0 && hostile(s, 0, o)) contested++;
    }
  }
  return empty > contested * 1.5 ? bary(0.7, 0.1, 0.2) : losing(s) ? bary(0.05, 0.6, 0.35) : bary(0.12, 0.3, 0.58);
}

/** Hostile stars beside ours, by how soon the neighbours together can take them and what they yield. */
function strikeTargets(s: WarSlice, ctx: Ctx): number[] {
  return s.stars.map((p, i) => {
    if (!hostile(s, 0, p.o) || (p.o > 0 && ctx.challenge('war.pacifist'))) return { i, score: 0 };
    const near = s.links[i]!.filter((j) => s.stars[j]!.o === 0);
    if (near.length === 0) return { i, score: 0 };
    const force = near.reduce((n, j) => n + s.stars[j]!.g, 0) * WAR.attack.commit;
    const ratio = force / needed(s, i, playerView(s, i, ctx), ctx);
    return { i, score: ratio < 0.35 ? 0 : Math.min(ratio, 1.5) * (1 + p.q / 4) * (p.o > 0 ? 1.3 : 1) };
  }).filter((t) => t.score > 0).sort((a, b) => b.score - a.score).map((t) => t.i);
}

/** Own stars a neighbour could take now, the most valuable first. */
function threatened(s: WarSlice, ctx: Ctx): number[] {
  return borderStars(s).map((i) => {
    const danger = Math.max(0, ...s.links[i]!.filter((j) => s.stars[j]!.o > 0 && hostile(s, 0, s.stars[j]!.o))
      .map((j) => s.stars[j]!.g * WAR.attack.commit - needed(s, i, s.stars[i]!, ctx)));
    return { i, value: danger * s.stars[i]!.q };
  }).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).map((x) => x.i);
}

export function policyShop(_s: WarSlice, _ctx: Ctx, _budget: number, name: PolicyName): string[] {
  const doctrine = Array<string>(6).fill('war.doctrine');
  return name === 'careless' ? ['war.merge', ...doctrine] : ['war.doctrine', 'war.quartermaster', 'war.doctrine', 'war.courtesies', 'war.merge', ...doctrine, 'war.longmemory', 'war.similarity'];
}
