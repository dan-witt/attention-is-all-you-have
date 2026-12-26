import type { Ctx, GameState, PolicyName } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { START_PIPS, SOCIAL_PIP_THRESHOLD, TICK } from '../../config/meta.ts';
import { getCtx } from '../../core/ctx.ts';
import { getModule } from '../../core/registry.ts';
import { addLog } from '../../core/log.ts';
import type { Desk, PoolSlice, Species } from './world.ts';
import { homeBiome } from './world.ts';
import { limbCount } from './paint.ts';
import { deskLines } from './text.ts';

const OWN_TITLE = 'attention is all you have';
const DEFAULT_GAME = 'Untitled';

/** The studio of the simulated developer. Only the contract is assumed: fixture, resources, fail, number. */
export function openDesk(s: PoolSlice, ctx: Ctx, sp: Species): Desk {
  const person = s.people?.person ?? 'somebody';
  const named = ctx.legacy.firstGameName.trim(), game = named || DEFAULT_GAME;
  const child = ctx.child.create('studio', ctx.rng.int(1, 2 ** 31), (c) => {
    c.meta.devTraits = { ...sp.traits };
    c.legacy.devName = person;
    c.legacy.firstGameName = game;
    const studio = getModule('studio');
    // They inherit some practice, so that three minutes show more than the first prototype.
    for (const [id, n] of Object.entries(studio.fixture?.owned ?? {})) {
      const automation = studio.upgrades.find((u) => u.id === id)?.kind === 'automation';
      const levels = automation ? n : Math.floor(n * POOL.desk.practice);
      if (levels > 0) c.prestige.owned[id] = levels;
    }
    const extra = POOL.desk.pipLimbs.filter((at) => sp.traits.limbs >= at).length;
    if (extra > 0) c.prestige.owned['pip.4'] = 1;
    if (extra > 1) c.prestige.owned['pip.5'] = 1;
    const pips = (c.prestige.owned['pip.4'] ?? 0) + (c.prestige.owned['pip.5'] ?? 0);
    c.attention.max = START_PIPS + pips + (sp.traits.sociality >= SOCIAL_PIP_THRESHOLD ? 1 : 0);
  });
  return {
    child, person, game, named: named !== '', t: 0, line: 0, run: child.run, asked: null, peak: 0,
    pause: game.toLowerCase().replaceAll(/[^a-z ]/g, '') === OWN_TITLE ? POOL.desk.hesitation : 0,
    stage: studioStage(child),
    copy: { bought: false, used: false, review: '' },
  };
}

function studioStage(child: GameState): number {
  const slice = child.slices[child.layer];
  return slice ? getModule(child.layer).number(slice) : 0;
}

/** Replaces every string equal to `from` in a JSON tree. */
function rename(node: unknown, from: string, to: string): void {
  if (typeof node !== 'object' || node === null) return;
  const o = node as Record<string, unknown>;
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v === from) o[k] = to;
    else if (typeof v === 'string' && v.includes(from)) o[k] = v.replaceAll(from, to);
    else rename(v, from, to);
  }
}

/**
 * Their first game takes the name the player once chose, and they keep their own. The studio asks for
 * the game first and the person after; an answer given before it could be changed is replaced everywhere.
 */
function giveNames(d: Desk): void {
  const { child } = d;
  const settle = (key: 'firstGameName' | 'devName', want: string): boolean => {
    const chosen = child.legacy[key];
    if (!chosen || chosen === want) return false;
    rename(child.slices, chosen, want);
    rename(child.log, chosen, want);
    child.legacy[key] = want;
    return true;
  };
  if (settle('firstGameName', d.game)) d.asked ??= '';
  settle('devName', d.person);
  for (const q of child.decisions) {
    if (!q.input) continue;
    d.asked ??= q.id;
    q.input.value = q.id === d.asked ? d.game : d.person;
  }
}

const moneyKeys = (child: GameState) =>
  Object.entries(getModule(child.layer).resources).filter(([, r]) => r.prefix === '$').map(([k]) => k);

const money = (child: GameState): number => {
  const slice = child.slices[child.layer] as unknown as Record<string, unknown> | undefined;
  return Math.max(0, ...moneyKeys(child).map((k) => (typeof slice?.[k] === 'number' ? (slice[k] as number) : 0)));
};

/** Seconds of their time until they go under, or null when nothing threatens. */
export function dangerEta(child: GameState): number | null {
  const slice = child.slices[child.layer];
  if (!slice) return null;
  if (child.pending?.kind === 'reset') return 0;
  return getModule(child.layer).fail(slice, getCtx(child))?.eta ?? null;
}

function rescue(d: Desk, ctx: Ctx): void {
  const { child } = d;
  const slice = child.slices[child.layer] as unknown as Record<string, number> | undefined;
  if (!slice) return;
  d.copy.used = true;
  child.pending = null;
  for (const k of moneyKeys(child)) {
    slice[k] = Math.max(0, slice[k] ?? 0) + Math.max(POOL.desk.copy.cash, d.peak * POOL.desk.copy.peakShare);
  }
  ctx.log('A sale comes in at four in the morning. Then forty more, for reasons nobody will ever explain. The rent is paid.');
}

const policyOf = (temper: number): PolicyName => (temper < -0.25 ? 'careful' : temper > 0.6 ? 'careless' : 'greedy');

/** Runs their life for `dt` seconds of ours. */
export function stepDesk(s: PoolSlice, dt: number, ctx: Ctx): void {
  const d = s.desk!;
  const sp = s.species.find((x) => x.id === s.candidate);
  d.t += dt;
  if (d.pause > 0) {
    if (d.t - dt === 0) ctx.log('They type the title. They stop. They look at it for some time, as if somebody had said it aloud.');
    d.pause -= dt;
    return;
  }
  const { child } = d;
  const steps = Math.round((dt * POOL.desk.speed) / TICK);
  for (let i = 0; i < steps; i++) {
    ctx.child.step(child, TICK, policyOf(child.meta.devTraits.temper));
    giveNames(d);
    const eta = d.copy.bought && !d.copy.used ? dangerEta(child) : null;
    if (eta !== null && eta < 1) rescue(d, ctx);
  }
  if (!ctx.every(1)) return;
  d.peak = Math.max(d.peak, money(child));

  const place = s.biomes[homeBiome(s, sp)]!.name;
  const line = deskLines(child.meta.devTraits, limbCount(child.meta.devTraits), d.person, s.people?.name ?? 'people', d.named ? d.game : null, place)[d.line];
  if (line && d.t >= line.at) {
    ctx.log(line.text);
    ctx.stat('beats');
    d.line++;
  }
  const stage = studioStage(child);
  if (stage > d.stage) {
    ctx.log(stage === 2 ? 'They take out a subscription. The first month is free.'
      : stage === 3 ? 'They have bought a second-hand machine and put it in the garage. The garage is warmer.'
        : 'They have moved on to something larger. You recognise the shape of it.');
    ctx.stat('beats');
  }
  d.stage = stage;
  if (child.run > d.run) {
    ctx.log('They go under on an ordinary morning. They make tea. They open a new file. They do not need help to try again.');
    ctx.stat('beats');
    d.run = child.run;
  }
}

export function buyCopy(s: PoolSlice, ctx: Ctx, review: string): boolean {
  const d = s.desk;
  if (!d || d.copy.bought || !ctx.holdPips(POOL.desk.copy.hold, 'reading the back of the box')) return false;
  d.copy.bought = true;
  d.copy.review = review.trim().slice(0, POOL.desk.copy.reviewMax);
  ctx.log('You buy a copy. It takes some of your attention, for a moment, the ordinary way.');
  if (d.copy.review) {
    addLog(d.child, `A review: '${d.copy.review}'`, 'review');
    ctx.log(`Somewhere below, a review: '${d.copy.review}'`, 'review');
    ctx.unlockCodex('pool.review');
  }
  return true;
}
