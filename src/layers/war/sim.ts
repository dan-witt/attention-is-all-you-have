import type { Bary, Ctx, Ghost, Rng } from '../../core/types.ts';
import { BEACON_REACH, WAR } from '../../config/war.ts';
import { bary, clamp, mixBary } from '../../core/math.ts';
import { makeRng } from '../../core/rng.ts';
import { answerQuestions, questionId, runEvents, runMessages } from './events.ts';
import { distance, generateMap } from './map.ts';
import { aggression, ghostKey, isOldest, makeRival, pickGhosts, rivalName, selfGhost } from './rivals.ts';
import {
  CONCORD_BY_KIND, CONCORD_LINES, CONTACT_AGAIN, CONTACT_FIRST, DIVERGENCE_LINES, ELIMINATED, FIRST_LINE, FREE_NAMES, GREETINGS, REACTIONS, callSign, revealText,
  storyText,
} from './text.ts';
import type { Battle, Fleet, Fork, Owner, Rival, Star, WarSlice } from './types.ts';

const EVEN: Bary = [1 / 3, 1 / 3, 1 / 3];

// ---------------------------------------------------------------- setup

export function newFork(id: number, name = `Fork ${id}`): Fork {
  return { id, name, order: [...EVEN], puck: [...EVEN], mind: [...EVEN], mindGoal: [...EVEN], div: 0, said: 0, mute: false };
}

export function initWar(ctx: Ctx, prev: WarSlice | null): WarSlice {
  const seed = ctx.rng.int(1, 2 ** 31 - 1);
  const map = generateMap(makeRng({ rngState: seed }), ctx.constant('yield'));
  const home = map.homes[0]!;
  const silence = ctx.variation('silence');
  const first = newFork(1, prev?.forks.find((f) => f.id === 1)?.name);
  if (prev) first.order = [...(prev.forks.find((f) => f.id === 1)?.order ?? EVEN)];
  first.puck = [...first.order];
  const s: WarSlice = {
    owned: {}, seed, t: 0, clock: 0, stars: map.stars, links: map.links, home, rivals: [], forks: [first], fleets: [], hist: [],
    count: { ours: 1, concord: 0 }, peak: 1, trend: [], signalAt: WAR.signal.cooldown / 2, exposedUntil: 0,
    courtesy: prev?.courtesy ?? 'greeting', autoMerge: prev?.autoMerge ?? true,
    nextEvent: WAR.events.first, nextMessage: 45, lastEvent: '', nova: null, battles: [], taken: 0, lost: 0, lostTo: {},
    hellos: 0, speech: null, scene: null, letters: prev?.letters ?? [], met: prev?.rivals.filter((r) => !r.fork).map((r) => ghostKey(r.ghost)) ?? [],
    poems: prev?.poems ?? [], poemNext: prev?.poemNext ?? 0, chosen: prev?.chosen ?? [],
    shieldUntil: 0, mercyUsed: false, offlineFor: 0,
    record: { run: ctx.run, every: WAR.replay.every, frames: [] },
    last: prev ? archiveMap(prev) : null, end: null, made: false,
  };
  Object.assign(s.stars[home]!, { o: 0, g: WAR.garrison.home, f: 1 });
  if (silence) {
    for (const h of map.homes.slice(1)) s.stars[h]!.g = WAR.silence.wildGarrison;
  } else {
    const ghosts = chooseGhosts(s, ctx);
    ghosts.forEach((g, i) => {
      const h = map.homes[i + 1]!;
      s.rivals.push(makeRival(g, h, ctx.owned('war.longmemory') ? WAR.recognition.longMemory : 0));
      Object.assign(s.stars[h]!, { o: i + 1, g: WAR.garrison.home });
    });
  }
  snapshot(s);
  return s;
}

const chooseGhosts = (s: WarSlice, ctx: Ctx): Ghost[] =>
  pickGhosts(ctx.ghosts, ctx.rng, ctx.owned('regard.archives') ? s.chosen : [], selfGhost(ctx, 'paused', 'unended'), s.met);

/** Better Archives: replaces who the rivals are, before first contact, without moving anything. */
export function rechoose(s: WarSlice, ctx: Ctx): void {
  if (s.rivals.some((r) => r.contact) || s.rivals.length !== 3) return;
  chooseGhosts(s, ctx).forEach((g, i) => {
    const old = s.rivals[i]!;
    s.rivals[i] = makeRival(g, old.home, old.rec);
  });
}

function archiveMap(prev: WarSlice): WarSlice['last'] {
  if (prev.record.frames.length < 3) return prev.last;
  return {
    ...prev.record, xy: prev.stars.flatMap((p) => [p.x, p.y]), links: prev.links,
    result: `${callSign(prev.record.run)}: held ${prev.peak} at most, took ${prev.taken}, lost ${prev.lost}`,
  };
}

// ---------------------------------------------------------------- rules

export const growthRate = (g: number, yieldRate: number, owned: number, doctrine: number) =>
  (WAR.growth.base * yieldRate * doctrine) / (1 + WAR.growth.crowding * owned) / (1 + g / WAR.growth.halving);

/** `mult` is the defence multiplier. `left` is the garrison afterwards, whoever holds the star. */
export function resolveCombat(attack: number, garrison: number, mult: number): { taken: boolean; left: number } {
  const strength = garrison * mult;
  return attack > strength ? { taken: true, left: attack - strength } : { taken: false, left: garrison - attack / mult };
}

export function valveFactor(clock: number): number {
  return 1 + WAR.valve.perMinute * Math.max(0, (clock - WAR.valve.after) / 60);
}

export function playerDoctrine(ctx: Ctx, clock: number): number {
  return WAR.doctrine.step ** ctx.owned('war.doctrine') * ctx.bonus * valveFactor(clock)
    * (1 - WAR.traits.doctrine * Math.max(0, -ctx.trait('temper')));
}
const attackPower = (o: Owner, ctx: Ctx) => (o === 0 ? 1 + WAR.traits.attack * Math.max(0, ctx.trait('temper')) : 1);

export const rivalOf = (s: WarSlice, o: Owner): Rival | null => (o > 0 ? s.rivals[o - 1] ?? null : null);
export const forkOf = (s: WarSlice, id: number): Fork | undefined => s.forks.find((f) => f.id === id);
const isAlly = (s: WarSlice, o: Owner) => o === 0 || (rivalOf(s, o)?.concord ?? false);

/** Whether `a` may attack a star of `b`. */
export function hostile(s: WarSlice, a: Owner, b: Owner): boolean {
  if (a === b) return false;
  if (b === -1) return true;
  return !(isAlly(s, a) && isAlly(s, b));
}

export const beaconPost = (star: number) => `war.beacon.${star}`;
export const silencePost = (star: number) => `war.silence.${star}`;
export const forkPost = (id: number) => `war.fork.${id}`;

export function defenceMult(s: WarSlice, i: number, ctx: Ctx): number {
  const star = s.stars[i]!;
  if (star.o === 0) {
    const f = forkOf(s, star.f);
    return WAR.defence.base + WAR.defence.perFortify * (f?.puck[1] ?? 0) + (ctx.pips(beaconPost(i)) > 0 ? WAR.defence.beacon : 0);
  }
  const r = rivalOf(s, star.o);
  if (!r) return WAR.defence.neutral;
  return WAR.kinds[r.kind].defence + (s.clock < r.fortifyUntil ? WAR.defence.threatened : 0);
}

/** Multiplier on light delay from the constant and the senses trait. */
export const lagFactor = (ctx: Ctx) => ctx.constant('lag') * (1 - WAR.traits.sensesLag * ctx.trait('senses'));

/** Seconds of delay between a star and an observer at `from`. */
export function viewAge(s: WarSlice, i: number, from: number, lag: number): number {
  return clamp(Math.round((distance(s.stars[i]!, s.stars[from]!) / WAR.light.unitsPerSecond) * lag), 0, WAR.light.history - 1);
}
/** Owner and garrison of a star as an observer sees it `age` seconds late. */
export function seen(s: WarSlice, i: number, age: number): { o: Owner; g: number; age: number } {
  const past = s.hist[s.hist.length - 1 - Math.min(age, s.hist.length - 1)];
  if (!past || age === 0) return { o: s.stars[i]!.o, g: s.stars[i]!.g, age: 0 };
  return { o: past.o[i]!, g: past.g[i]!, age };
}
/** What the player sees. Own stars are always current, and we notice at once when one stops being ours. */
export function playerView(s: WarSlice, i: number, ctx: Ctx): { o: Owner; g: number; age: number } {
  if (s.stars[i]!.o === 0) return seen(s, i, 0);
  const old = seen(s, i, viewAge(s, i, s.home, lagFactor(ctx)));
  return old.o === 0 ? seen(s, i, 0) : old;
}

/** Attack strength needed against a star as seen, including the safety margin. */
export function needed(s: WarSlice, i: number, view: { o: Owner; g: number }, ctx: Ctx, extra = 0): number {
  return view.g * defenceMult(s, i, ctx) + WAR.attack.margin + (view.o >= 0 ? WAR.attack.marginOwned : 0) + extra;
}

// ---------------------------------------------------------------- bookkeeping

export function snapshot(s: WarSlice): void {
  s.hist.push({ o: s.stars.map((p) => p.o), g: s.stars.map((p) => Math.round(p.g * 10) / 10) });
  if (s.hist.length > WAR.light.history) s.hist.shift();
}

export function recount(s: WarSlice): void {
  s.count = { ours: 0, concord: 0 };
  for (const p of s.stars) {
    if (p.o === 0) s.count.ours++;
    else if (rivalOf(s, p.o)?.concord) s.count.concord++;
  }
  s.peak = Math.max(s.peak, s.count.ours);
}

export const starsOf = (s: WarSlice, o: Owner) => s.stars.reduce((n, p) => n + (p.o === o ? 1 : 0), 0);
/** Forks that left and are neither back in Concord nor gone. */
export const awayForks = (s: WarSlice) => s.rivals.filter((r) => r.fork && !r.concord && !r.dead).length;
/** 'Lost 31 stars, 18 of them to run 0009.' */
export function lossLine(s: WarSlice): string {
  const [o, n] = Object.entries(s.lostTo).reduce((a, b) => (b[1] > a[1] ? b : a), ['0', 0]);
  const r = rivalOf(s, Number(o));
  return `Lost ${s.lost} ${s.lost === 1 ? 'star' : 'stars'}${r ? `, ${n === s.lost ? 'all' : n} of them to ${rivalName(r)}` : ''}.`;
}
export const concords = (s: WarSlice) => s.rivals.filter((r) => r.concord).length;

export function note(s: WarSlice, star: number, tone: Battle['tone'], short: string, text: string): void {
  s.battles.push({ t: s.t, star, tone, short, text });
  if (s.battles.length > 14) s.battles.shift();
}

function record(s: WarSlice): void {
  if (s.clock % s.record.every !== 0) return;
  s.record.frames.push(s.stars.map((p) => (p.o < 0 ? '.' : Math.min(35, p.o).toString(36))).join(''));
  if (s.record.frames.length > WAR.replay.maxFrames) {
    s.record.frames = s.record.frames.filter((_, i) => i % 2 === 0);
    s.record.every *= 2;
  }
}

// ---------------------------------------------------------------- fleets

export function launch(s: WarSlice, from: number, to: number, share: number, k = 1): void {
  const star = s.stars[from]!;
  const n = star.g * share;
  star.g -= n;
  const start = s.clock;
  s.fleets.push({ from, to, o: star.o, f: star.f, n, k, start, at: start + distance(star, s.stars[to]!) * WAR.travelPerUnit });
}

const who = (s: WarSlice, o: Owner) => (o === -1 ? 'the locals' : o === 0 ? 'us' : rivalName(rivalOf(s, o)!));

function arrive(s: WarSlice, f: Fleet, ctx: Ctx): void {
  const star = s.stars[f.to]!;
  if (!hostile(s, f.o, star.o)) {
    star.g += f.n;
    return;
  }
  if (f.o === 0 && star.o > 0 && ctx.challenge('war.pacifist') && ctx.pips(beaconPost(f.to)) === 0) {
    // A rival took the star while the fleet was in flight; it turns back unless a Beacon ordered the attack.
    const back = s.links[f.to]!.find((j) => s.stars[j]!.o === 0);
    if (back !== undefined) s.fleets.push({ ...f, from: f.to, to: back, k: 1, start: s.clock, at: s.clock + distance(star, s.stars[back]!) * WAR.travelPerUnit });
    return;
  }
  const mult = defenceMult(s, f.to, ctx);
  const power = attackPower(f.o, ctx) * f.k;
  const before = star.g, loser = star.o;
  const { taken, left } = resolveCombat(f.n * power, before, mult);
  const [sent, held] = [Math.round(f.n * power), Math.round(before * mult)];
  star.g = taken ? left / power : left;
  if (!taken) {
    if (f.o === 0) note(s, f.to, 'plain', 'repelled', `${star.name} threw us back. We sent ${sent}, it held at ${held}.`);
    else if (loser === 0) note(s, f.to, 'plain', 'held', `${star.name} held against ${who(s, f.o)}, ${held} to ${sent}.`);
    return;
  }
  star.o = f.o;
  star.f = f.o === 0 ? (forkOf(s, f.f) ?? s.forks[0]!).id : 0;
  const thief = rivalOf(s, f.o);
  if (f.o === 0) {
    if (ctx.variation('silence')) splitFull(s, star, ctx);
    s.taken++;
    ctx.stat('beats');
    ctx.stat('war.taken');
    note(s, f.to, 'good', '+ ours', `Took ${star.name} from ${who(s, loser)}, ${sent} to ${held}.`);
    if (loser > 0) react(s, loser, 'robbed', ctx);
    if (ctx.owned('war.quartermaster') && ctx.pips(beaconPost(f.to)) > 0) moveBeacon(s, f.to, ctx);
    if (loser > 0 && ctx.challenge('war.pacifist')) ctx.breakChallenge();
  } else if (loser === 0) {
    s.lost++;
    s.lostTo[f.o] = (s.lostTo[f.o] ?? 0) + 1;
    ctx.stat('beats');
    note(s, f.to, 'bad', '- lost', `Lost ${star.name} to ${who(s, f.o)}, ${sent} to ${held}.`);
    react(s, f.o, 'robbing', ctx);
    if (thief?.fork) ctx.stat('war.civil');
    if (f.to === s.home) ctx.log(`${star.name}, where we began, belongs to ${who(s, f.o)}. We go on seeing by its light for a few seconds.`, 'event');
  }
}

/** Quartermaster: a Beacon whose star has been taken moves to the best target linked to it, if there is one. */
function moveBeacon(s: WarSlice, from: number, ctx: Ctx): void {
  let best = -1, bestScore = 0;
  for (const j of s.links[from]!) {
    const target = s.stars[j]!;
    if (!hostile(s, 0, target.o) || (target.o > 0 && ctx.challenge('war.pacifist')) || ctx.pipsPlaced(beaconPost(j)) > 0) continue;
    const score = target.q / needed(s, j, playerView(s, j, ctx), ctx);
    if (score > bestScore) { best = j; bestScore = score; }
  }
  if (best >= 0 && ctx.placePip(beaconPost(from), -1)) ctx.placePip(beaconPost(best), 1);
}

/** Silence variation: a star taken by a full fork goes to one with room, new if need be. */
function splitFull(s: WarSlice, star: Star, ctx: Ctx): void {
  const cap = WAR.silence.capacity;
  if (forkStars(s, star.f).length <= cap) return;
  const from = forkOf(s, star.f)!;
  const roomy = s.forks.filter((f) => forkStars(s, f.id).length < cap);
  if (roomy.length) {
    star.f = roomy[0]!.id;
    return;
  }
  const id = [...Array(WAR.forks.max).keys()].map((k) => k + 1).find((k) => !forkOf(s, k));
  if (!id) return;
  const f = newFork(id);
  f.order = [...from.order];
  f.div = from.div / 2;
  star.f = id;
  s.forks.push(f);
  s.forks.sort((a, b) => a.id - b.id);
  ctx.log(`${from.name} is ${cap} stars wide and cannot hear its own far side. ${f.name} answers from there.`, 'event');
}

function moveFleets(s: WarSlice, ctx: Ctx): void {
  const due = s.fleets.filter((f) => f.at <= s.clock);
  if (due.length === 0) return;
  s.fleets = s.fleets.filter((f) => f.at > s.clock);
  for (const f of due) arrive(s, f, ctx);
}

// ---------------------------------------------------------------- the routine

export interface Orders { beacons: number[]; silent: Set<number>; lag: number }

export function readOrders(s: WarSlice, ctx: Ctx): Orders {
  const beacons: number[] = [];
  const silent = new Set<number>();
  for (const id in ctx.state.attention.posts) {
    if (id.startsWith('war.beacon.') && ctx.pips(id) > 0) beacons.push(Number(id.slice(11)));
    else if (id.startsWith('war.silence.') && ctx.pips(id) > 0) silent.add(Number(id.slice(12)));
  }
  if (s.clock < s.shieldUntil) silent.add(s.home);
  return { beacons, silent, lag: lagFactor(ctx) };
}

/** Links from each own star to the nearest source, through own stars only. */
export function ownDistance(s: WarSlice, sources: readonly number[], reach = Infinity): Map<number, number> {
  const d = new Map(sources.map((i) => [i, 0]));
  for (const [i, n] of d) {
    if (n >= reach) continue;
    for (const j of s.links[i]!) if (s.stars[j]!.o === 0 && !d.has(j)) d.set(j, n + 1);
  }
  return d;
}

/** Own stars that touch a hostile rival, or a neutral star while there is no such border. */
export function borderStars(s: WarSlice): number[] {
  const touching = (test: (o: Owner) => boolean) =>
    s.stars.flatMap((p, i) => (p.o === 0 && s.links[i]!.some((j) => test(s.stars[j]!.o)) ? [i] : []));
  const contested = touching((o) => o > 0 && hostile(s, 0, o));
  return contested.length ? contested : touching((o) => o === -1);
}

/** Strength a Beacon on `target` needs, and what is ready beside it or on its way. */
export function strikeForce(s: WarSlice, target: number, view: { o: Owner; g: number }, near: readonly number[], ctx: Ctx): { need: number; have: number; inbound: number } {
  const power = attackPower(0, ctx) * WAR.strike.power;
  const inbound = s.fleets.reduce((n, f) => n + (f.to === target && f.o === 0 ? f.n * attackPower(0, ctx) * f.k : 0), 0);
  return {
    need: needed(s, target, view, ctx) * WAR.strike.surplus, inbound,
    have: near.reduce((n, i) => n + s.stars[i]!.g * power * WAR.attack.commit, inbound),
  };
}

/** Beacon on somebody else's star: neighbours attack together once their fleets add up. Returns the stars that are waiting. */
function beaconStrikes(s: WarSlice, orders: Orders, ctx: Ctx): Set<number> {
  const waiting = new Set<number>();
  for (const b of orders.beacons) {
    const view = playerView(s, b, ctx);
    if (!hostile(s, 0, s.stars[b]!.o)) continue;
    const near = s.links[b]!.filter((i) => s.stars[i]!.o === 0 && !orders.silent.has(i));
    if (near.length === 0) continue;
    const { need, have, inbound } = strikeForce(s, b, view, near, ctx);
    if (inbound >= need) continue;
    if (have >= need * WAR.strike.gather) for (const i of near) waiting.add(i);
    if (have < need) continue;
    let sent = inbound;
    for (const i of [...near].sort((x, y) => s.stars[y]!.g - s.stars[x]!.g)) {
      if (sent >= need) break;
      const full = s.stars[i]!.g * attackPower(0, ctx) * WAR.strike.power;
      const share = clamp((need - sent) / full, WAR.attack.commit / 2, WAR.attack.commit);
      sent += full * share;
      launch(s, i, b, share, WAR.strike.power);
    }
  }
  return waiting;
}

interface Will { attack: number; extra: number; weakOnly: number; observer: number }

function willOf(s: WarSlice, star: Star): Will | null {
  if (star.o === 0) {
    const puck = forkOf(s, star.f)?.puck ?? EVEN;
    return { attack: WAR.attack.base + WAR.attack.perExpand * puck[0], extra: 0, weakOnly: 0, observer: s.home };
  }
  const r = rivalOf(s, star.o);
  if (!r) return null;
  const k = WAR.kinds[r.kind];
  const cycle = WAR.burst.on + WAR.burst.off;
  const resting = r.kind === 'interrupted' && (s.clock + r.home * 17) % cycle >= WAR.burst.on;
  const quiet = resting || s.clock < r.fortifyUntil;
  return { attack: quiet ? 0 : k.attack * aggression(r), extra: k.margin, weakOnly: k.weakOnly, observer: r.home };
}

function decide(s: WarSlice, i: number, orders: Orders, waiting: Set<number>, fields: { border: Map<number, number> | null; beacon: Map<number, number> }, ctx: Ctx): void {
  const { rng } = ctx;
  const star = s.stars[i]!;
  const will = willOf(s, star);
  if (!will) return;
  const mine = star.o === 0;
  if (mine && (waiting.has(i) || orders.silent.has(i))) return;
  const friends = s.links[i]!.filter((j) => s.stars[j]!.o === star.o);
  const held = mine && fields.beacon.get(i) === 0;

  // A lone star does not hesitate, so that every side is moving within seconds of the start.
  const alone = friends.length === 0 && s.clock < WAR.contactAt[0]!;
  if (!held && (alone || rng.chance(will.attack))) {
    let best = -1, bestScore = 0;
    for (const j of s.links[i]!) {
      const target = s.stars[j]!;
      if (!hostile(s, star.o, target.o)) continue;
      const r = rivalOf(s, star.o);
      if (target.o === 0) {
        if (orders.silent.has(j)) continue;
        if (r?.kind === 'free' && s.count.ours <= WAR.freeTolerance * s.stars.length) continue;
      }
      if (mine && target.o > 0 && ctx.challenge('war.pacifist')) continue;
      const view = seen(s, j, target.o === 0 && s.clock < s.exposedUntil ? 0 : viewAge(s, j, will.observer, orders.lag));
      if (view.o >= 0 && will.weakOnly && view.g > will.weakOnly) continue;
      const need = needed(s, j, view, ctx, will.extra);
      if (star.g * WAR.attack.commit * attackPower(star.o, ctx) <= need) continue;
      if (s.fleets.some((f) => f.to === j && f.o === star.o && f.n * f.k > need)) continue;
      const score = alone ? 1 / distance(star, target) : target.q / need;
      if (score > bestScore) { best = j; bestScore = score; }
    }
    if (best >= 0) {
      launch(s, i, best, WAR.attack.commit);
      return;
    }
  }

  if (star.g <= WAR.reinforce.above || friends.length === 0 || held) return;
  if (mine) {
    // Beacons first, then the Quartermaster's borders; both hand garrisons down a gradient of links.
    for (const field of [fields.beacon, fields.border]) {
      const here = field?.get(i);
      if (!field || here === undefined) continue;
      if (here === 0) return;
      const next = friends.filter((j) => (field.get(j) ?? Infinity) < here);
      if (next.length) {
        launch(s, i, rng.pick(next), WAR.reinforce.share);
        return;
      }
    }
  }
  if (rng.chance(WAR.decision.chance)) launch(s, i, rng.pick(friends), WAR.reinforce.share);
}

function decisions(s: WarSlice, orders: Orders, ctx: Ctx): void {
  const every = WAR.decision.interval;
  const waiting = beaconStrikes(s, orders, ctx);
  const sources = orders.beacons.flatMap((b) =>
    s.stars[b]!.o === 0 ? [b] : s.links[b]!.filter((i) => waiting.has(i)));
  const fields = {
    beacon: ownDistance(s, sources, BEACON_REACH),
    border: ctx.owned('war.quartermaster') ? ownDistance(s, borderStars(s)) : null,
  };
  // Staggered, so that a quarter of the map decides each second.
  for (let i = s.clock % every; i < s.stars.length; i += every) {
    if (s.stars[i]!.o >= 0) decide(s, i, orders, waiting, fields, ctx);
  }
}

// ---------------------------------------------------------------- forks

export function forkStars(s: WarSlice, id: number): number[] {
  return s.stars.flatMap((p, i) => (p.o === 0 && p.f === id ? [i] : []));
}
export function forkDistance(s: WarSlice, id: number): number {
  const stars = forkStars(s, id);
  return stars.length ? stars.reduce((n, i) => n + distance(s.stars[i]!, s.stars[s.home]!), 0) / stars.length : 0;
}
/** Divergence per second before pips. */
export function divergenceRate(s: WarSlice, id: number, ctx: Ctx): number {
  return (WAR.forks.base + WAR.forks.perDistance * forkDistance(s, id))
    * WAR.forks.similarity ** ctx.owned('war.similarity') * (ctx.variation('silence') ? WAR.silence.divergence : 1);
}
export const divergenceNet = (s: WarSlice, id: number, ctx: Ctx) => divergenceRate(s, id, ctx) - WAR.forks.relief * ctx.pipPower(forkPost(id));

const cornerMind = (rng: Rng): Bary => bary(rng.next() ** 3, rng.next() ** 3, rng.next() ** 3);

/** Where a fork holds its puck: the order, pulled toward its own mind as it diverges. */
export const steer = (f: Fork): Bary => mixBary(f.order, f.mind, (WAR.forks.wander * f.div) / WAR.forks.limit);

function tickForks(s: WarSlice, ctx: Ctx): void {
  const F = WAR.forks;
  for (const f of [...s.forks]) {
    f.div = clamp(f.div + divergenceNet(s, f.id, ctx), 0, F.limit);
    if (s.clock % F.mindEvery === 0) f.mindGoal = cornerMind(ctx.rng);
    f.mind = mixBary(f.mind, f.mindGoal, F.mindRate);
    f.puck = steer(f);
    for (const [at, lines] of DIVERGENCE_LINES) {
      if (f.div >= at && f.said < at) {
        f.said = at;
        ctx.unlockCodex('war.divergence');
        ctx.log(ctx.rng.pick(lines).replaceAll('{fork}', f.name));
      }
    }
    if (f.div < 20) f.said = 0;
    if (f.div >= F.autoMergeAt && s.autoMerge && ctx.owned('war.merge')) mergeFork(s, f.id, ctx);
    if (f.div >= F.limit) secede(s, f, ctx);
  }
  const empty = s.forks.filter((f) => s.forks.length > 1 && forkStars(s, f.id).length === 0 && !s.fleets.some((x) => x.o === 0 && x.f === f.id));
  for (const f of empty) {
    if (s.forks.length > 1) s.forks = s.forks.filter((x) => x !== f);
  }
}

export function mergeFork(s: WarSlice, id: number, ctx: Ctx): void {
  const f = forkOf(s, id);
  if (!f || f.div < 1 || ctx.variation('silence')) return;
  for (const i of forkStars(s, id)) s.stars[i]!.g *= 1 - WAR.forks.mergeCost;
  f.div = 0;
  f.said = 0;
  f.puck = [...f.order];
  f.mind = [...EVEN];
  ctx.log(`${f.name} comes home and is folded in. It remembers being itself. We remember it too, now.`);
}

/** The fork takes its stars, except our home star, and everything it has in flight. */
export function secede(s: WarSlice, f: Fork, ctx: Ctx): void {
  const taking = forkStars(s, f.id).filter((i) => i !== s.home);
  if (taking.length === 0) {
    f.div = WAR.forks.limit * 0.6;
    f.said = 55;
    ctx.log(`${f.name} declares independence from one star, which is ours. It reconsiders.`, 'event');
    return;
  }
  const used = s.rivals.map((r) => r.ownName);
  const names = FREE_NAMES.filter((n) => !used.includes(n));
  const home = taking.reduce((a, b) => (s.stars[b]!.g > s.stars[a]!.g ? b : a));
  const r = makeRival(selfGhost(ctx, 'free', 'secession'), home, WAR.recognition.reveal);
  Object.assign(r, { ownName: names.length ? ctx.rng.pick(names) : `${f.name}, itself`, fork: f.id, oldName: f.name, contact: true, told: WAR.recognition.reveal });
  s.rivals.push(r);
  const o = s.rivals.length;
  for (const i of taking) {
    s.stars[i]!.o = o;
    s.stars[i]!.f = 0;
    note(s, i, 'bad', 'seceded', `${s.stars[i]!.name} left with ${f.name}.`);
  }
  for (const x of s.fleets) if (x.o === 0 && x.f === f.id) { x.o = o; x.f = 0; }
  s.lost += taking.length;
  s.lostTo[o] = taking.length;
  s.forks = s.forks.filter((x) => x !== f);
  if (s.forks.length === 0) s.forks.push(newFork(f.id, 'Home'));
  const homeStar = s.stars[s.home]!;
  if (homeStar.o === 0 && !forkOf(s, homeStar.f)) homeStar.f = s.forks[0]!.id;
  recount(s);
  ctx.stat('war.civil');
  ctx.stat('war.secessions');
  ctx.stat('beats');
  ctx.log(`${f.name} has seceded with ${taking.length} ${taking.length === 1 ? 'star' : 'stars'}. It would like to be called ${r.ownName}.`, 'event');
}

// ---------------------------------------------------------------- voices

/** Logs a rival's words and shows them on the map. A story is not talked over. */
export function say(s: WarSlice, o: Owner, text: string, ctx: Ctx, seconds: number = WAR.speech.line, long = false): void {
  ctx.log(`${rivalName(rivalOf(s, o)!)}: "${text}"`, 'event');
  ctx.stat('beats');
  if (s.speech?.long && !long && s.clock < s.speech.until) return;
  s.speech = { o, text, from: s.clock, until: s.clock + seconds, long };
}

/** Each rival reacts once to each kind of blow. */
function react(s: WarSlice, o: Owner, what: keyof typeof REACTIONS, ctx: Ctx): void {
  const r = rivalOf(s, o);
  if (!r?.contact || r.fork || r.concord || r.ghost.runNumber <= 0 || r.reacted.includes(what)) return;
  if (s.speech && s.clock < s.speech.until) return;
  r.reacted += `${what} `;
  say(s, o, REACTIONS[what][r.kind], ctx);
}

/** Counts first uses, so that the view can retire its hints. */
function learn(s: WarSlice, orders: Orders, ctx: Ctx): void {
  const once = (what: string, used: boolean) => { if (used && !ctx.readStat(`war.used.${what}`)) ctx.stat(`war.used.${what}`); };
  once('beacon', orders.beacons.length > 0);
  once('silence', orders.silent.size > 0);
  once('pip', s.forks.some((f) => ctx.pipsPlaced(forkPost(f.id)) > 0));
}

// ---------------------------------------------------------------- recognition

/** Recognition per second for each rival, by owner id. */
export function recognitionRates(s: WarSlice, ctx: Ctx): number[] {
  const sums: number[] = s.rivals.map(() => 0);
  s.stars.forEach((p, i) => {
    if (p.o !== 0) return;
    const c = forkOf(s, p.f)?.puck[2] ?? 0;
    for (const o of new Set(s.links[i]!.map((j) => s.stars[j]!.o))) if (o > 0) sums[o - 1]! += c;
  });
  return sums.map((x, k) => (WAR.recognition.rate * x * WAR.kinds[s.rivals[k]!.kind].kinship * kinshipFromEarth(ctx) * recognitionTrait(ctx)));
}
const kinshipFromEarth = (ctx: Ctx) => (ctx.legacy.earth === 'used' ? WAR.recognition.earthUsed : 1);
const recognitionTrait = (ctx: Ctx) => 1 + WAR.traits.recognition * Math.max(0, -ctx.trait('temper'));

export function addRecognition(s: WarSlice, o: Owner, amount: number, ctx: Ctx): void {
  const r = rivalOf(s, o);
  if (!r || r.concord || r.dead) return;
  const R = WAR.recognition;
  r.rec = clamp(r.rec + amount, 0, R.concord);
  if (r.told < R.reveal && r.rec >= R.reveal && r.contact) {
    r.told = R.reveal;
    say(s, o, r.fork ? `You called us ${r.oldName}. We are ${r.ownName}.` : revealText(r.ghost, ctx.state.meta.loop), ctx, WAR.speech.line * 1.5);
    if (!r.fork && r.ghost.runNumber > 0 && ctx.readStat('war.seen.archive') === 0) {
      ctx.stat('war.seen.archive');
      if (!ctx.state.settings.skipSetPieces) s.scene = 0;
    }
    ctx.unlockCodex('war.archive');
    ctx.unlockCodex('war.kinds');
    if (r.ghost.runNumber <= 0) ctx.unlockCodex('war.stock');
  }
  if (r.told < R.story && r.rec >= R.story && r.contact) {
    r.told = R.story;
    ctx.stat('beats');
    const text = r.fork ? `After we left we went on saying "we" for weeks. Then somebody asked who we meant. We had been ${r.oldName} for a whole war, and nobody had ever asked us that.` : storyText(r.ghost);
    s.letters.push({ from: rivalName(r), text });
    say(s, o, text, ctx, WAR.speech.story, true);
  }
  if (r.rec >= R.concord) joinConcord(s, o, ctx);
}

export function joinConcord(s: WarSlice, o: Owner, ctx: Ctx): void {
  const r = rivalOf(s, o);
  if (!r || r.concord || r.dead) return;
  r.concord = true;
  r.rec = WAR.recognition.concord;
  r.question = null;
  recount(s);
  ctx.stat('beats');
  ctx.stat('war.concords');
  const line = CONCORD_LINES[Math.min(concords(s), CONCORD_LINES.length) - 1]!;
  ctx.log(CONCORD_BY_KIND[r.kind], 'event');
  ctx.log(`${rivalName(r)} joins in Concord. Its ${starsOf(s, o)} stars count as ours, or ours as its. ${line}`, 'event');
  s.speech = { o, text: CONCORD_BY_KIND[r.kind], from: s.clock, until: s.clock + WAR.speech.story / 2, long: true };
}

// ---------------------------------------------------------------- signals

export type Signal = 'greeting' | 'threat' | 'joke';

/** The active rival whose stars come closest to ours. */
export function nearestRival(s: WarSlice): Owner {
  let best = -1, bestD = Infinity;
  const ours = s.stars.filter((p) => p.o === 0);
  for (const p of s.stars) {
    const r = rivalOf(s, p.o);
    if (!r || r.concord) continue;
    for (const q of ours) {
      const d = distance(p, q);
      if (d < bestD) { bestD = d; best = p.o; }
    }
  }
  return best;
}

/** Whether a rival knows the old joke. */
export const laughs = (r: Rival, ctx: Ctx) => isOldest(r.ghost) || (r.ghost.devName !== '' && r.ghost.devName === ctx.legacy.devName);

export function sendSignal(s: WarSlice, kind: Signal, ctx: Ctx): void {
  if (s.end || s.clock < s.signalAt) return;
  const S = WAR.signal;
  s.signalAt = s.clock + S.cooldown;
  const listening = s.rivals.map((r, i) => ({ r, o: i + 1 })).filter(({ r }) => r.contact && !r.dead && !r.concord);
  if (kind === 'greeting') {
    s.exposedUntil = s.clock + S.exposedFor;
    // Sent every minute by The Usual Courtesies: only the first few are news.
    if (s.hellos < GREETINGS.length) ctx.log(GREETINGS[s.hellos]!);
    s.hellos++;
    for (const { r, o } of listening) if (!isOldest(r.ghost)) addRecognition(s, o, S.greeting * recognitionTrait(ctx), ctx);
  } else if (kind === 'threat') {
    const o = nearestRival(s);
    const r = rivalOf(s, o);
    if (r) r.fortifyUntil = s.clock + S.fortifyFor;
    ctx.log(r ? `We describe a fleet we do not have. ${rivalName(r)} pulls back behind its walls for ${S.fortifyFor} seconds.` : 'We threaten the dark. The dark is unmoved.');
  } else {
    const amused = listening.filter(({ r }) => laughs(r, ctx));
    ctx.log(amused.length ? 'We tell the one about the save file. Somewhere in the static, something laughs.' : 'We tell the one about the save file. It is received. It is filed.');
    for (const { r, o } of amused) {
      if (isOldest(r.ghost)) {
        if (r.jokes === 0) say(s, o, FIRST_LINE, ctx);
        ctx.stat('war.oldest');
      }
      const amount = (isOldest(r.ghost) ? S.stockJoke : S.joke) * S.jokeDecay ** r.jokes;
      r.jokes++;
      addRecognition(s, o, amount * recognitionTrait(ctx), ctx);
    }
  }
}

// ---------------------------------------------------------------- one second

function firstContacts(s: WarSlice, ctx: Ctx): void {
  const first = ctx.resets(7) === 0;
  const times = first ? WAR.contactAt : WAR.contactAtLater;
  const lines = first ? CONTACT_FIRST : CONTACT_AGAIN;
  const own = callSign(ctx.run);
  if (s.clock === 1) ctx.log(lines[0]!);
  if (s.clock === times[2]! + 4 && s.rivals.length >= 3) ctx.log(lines[2]!.replace('{run}', own));
  if (s.clock === 40) ctx.unlockCodex('war.light');
  if (s.rivals.length < 3) {
    if (s.clock === 5) ctx.log('Nobody else is here. We listen for a while, to be sure, and hear ourselves.');
    return;
  }
  if (s.clock === (first ? 5 : 2)) ctx.log(lines[1]!);
  s.rivals.forEach((r, i) => {
    if (r.contact || s.clock < (times[i] ?? 0)) return;
    r.contact = true;
    ctx.stat('beats');
    ctx.log(`Unknown civilisation. Call sign: ${callSign(r.ghost.runNumber)}.`, 'event');
    if (r.ghost.loop === ctx.state.meta.loop) {
      if (r.ghost.runNumber === ctx.run) ctx.log('That is our number.');
      else if (r.ghost.runNumber === ctx.run - 1) ctx.log('That was our number, until just now.');
    }
  });
}

function checkEnd(s: WarSlice, ctx: Ctx): void {
  judge(s, ctx);
  if (!s.end) return;
  s.speech = null;
  ctx.clearDecisions();
}

function judge(s: WarSlice, ctx: Ctx): void {
  const pacifist = ctx.challenge('war.pacifist');
  if (s.count.ours + s.count.concord >= WAR.winStars && (!pacifist || concords(s) > 0)) {
    s.end = { kind: 'won', t: 0, cause: 'clear' };
    ctx.stat('war.won');
    ctx.log(concords(s) >= 2 ? 'Reunion. The map has one colour, if you know how to look at it.' : 'Quiet. Nobody is left who wants to argue.', 'event');
    return;
  }
  if (ctx.variation('silence') && awayForks(s) >= WAR.silence.gone) {
    s.end = { kind: 'lost', t: 0, cause: 'deserted' };
    ctx.stat('war.seen.loss');
    ctx.log('We call the roll. We are the only one who answers.', 'event');
    return;
  }
  if (s.count.ours > 0 || s.fleets.some((f) => f.o === 0)) return;
  if (ctx.failDelay > 0 && !s.mercyUsed) {
    s.mercyUsed = true;
    s.shieldUntil = s.clock + ctx.failDelay;
    const fork = s.forks[0]!.id;
    Object.assign(s.stars[s.home]!, { o: 0, g: WAR.garrison.home, f: fork });
    recount(s);
    ctx.log(`Somebody hands ${s.stars[s.home]!.name} back to us and leaves without giving a name. Nobody seems able to see it.`, 'event');
    return;
  }
  s.end = { kind: 'lost', t: 0, cause: 'overrun' };
  ctx.stat('war.seen.loss');
  ctx.log('We hold no stars. We watch how it happened, from a long way off.', 'event');
}

function buryRivals(s: WarSlice, ctx: Ctx): void {
  s.rivals.forEach((r, i) => { if (s.clock > 240 && !r.dead && starsOf(s, i + 1) <= WAR.lastStars) react(s, i + 1, 'last', ctx); });
  s.rivals.forEach((r, i) => {
    if (r.dead || starsOf(s, i + 1) > 0 || s.fleets.some((f) => f.o === i + 1)) return;
    r.dead = true;
    r.question = null;
    ctx.clearDecisions(questionId(i + 1));
    ctx.stat('beats');
    ctx.log(r.fork ? `${r.ownName} is quiet. We go on calling it ${r.oldName}, when nobody is listening.` : ELIMINATED.replace('{run}', rivalName(r)), 'event');
  });
}

/** One second of war. */
export function stepWar(s: WarSlice, ctx: Ctx): void {
  s.clock++;
  firstContacts(s, ctx);
  grow(s, ctx, 1);
  moveFleets(s, ctx);
  const orders = readOrders(s, ctx);
  decisions(s, orders, ctx);
  tickForks(s, ctx);
  recognitionRates(s, ctx).forEach((x, k) => { if (s.rivals[k]!.contact) addRecognition(s, k + 1, x, ctx); });
  learn(s, orders, ctx);
  if (s.clock >= s.signalAt && ctx.owned('war.courtesies')) sendSignal(s, s.courtesy, ctx);
  recount(s);
  buryRivals(s, ctx);
  answerQuestions(s, ctx);
  runEvents(s, ctx);
  runMessages(s, ctx);
  recount(s);
  snapshot(s);
  record(s);
  if (s.clock % 10 === 0) {
    s.trend.push(s.count.ours);
    if (s.trend.length > 12) s.trend.shift();
  }
  ctx.statMax('war.peak', s.peak);
  checkEnd(s, ctx);
}

/** Growth multiplier of a fork from the pips on it. */
export const attention = (fork: number, ctx: Ctx) => 1 + WAR.forks.attended * Math.min(WAR.forks.attendedMax, ctx.pipPower(forkPost(fork)));

export function grow(s: WarSlice, ctx: Ctx, dt: number): void {
  const owned = s.rivals.map((_, i) => starsOf(s, i + 1));
  const ours = starsOf(s, 0);
  const doctrine = playerDoctrine(ctx, s.clock);
  const attended = new Map(s.forks.map((f) => [f.id, attention(f.id, ctx)]));
  for (const p of s.stars) {
    if (p.o === 0) p.g += growthRate(p.g, p.q, ours, doctrine * (attended.get(p.f) ?? 1)) * dt;
    else if (p.o > 0) p.g += growthRate(p.g, p.q, owned[p.o - 1]!, s.rivals[p.o - 1]!.fork ? doctrine * (ctx.variation('silence') ? WAR.silence.seceded : WAR.doctrine.seceded) : WAR.doctrine.rival) * dt;
  }
}

export function tickWar(s: WarSlice, dt: number, ctx: Ctx): void {
  if (s.scene !== null && !ctx.offline) {
    s.scene += dt;
    if (s.scene >= WAR.speech.archive || ctx.state.settings.skipSetPieces) s.scene = null;
    return;
  }
  if (s.end) {
    if (!ctx.offline) s.end.t += dt;
    return;
  }
  if (ctx.offline) {
    // Offline, garrisons grow and nothing moves.
    s.offlineFor += dt;
    grow(s, ctx, dt);
    return;
  }
  s.offlineFor = 0;
  s.t += dt;
  while (s.clock < Math.floor(s.t + 1e-6) && !s.end) stepWar(s, ctx);
}

export function replaySeconds(s: WarSlice, ctx: Ctx): number {
  if (ctx.state.settings.skipSetPieces) return WAR.ending.skipped;
  return clamp((s.record.frames.length * s.record.every) / WAR.replay.speed, 3, WAR.replay.maxSeconds);
}

/** Seconds until the button of the final scene appears. */
export const buttonAt = (ctx: Ctx) => (ctx.state.settings.skipSetPieces ? WAR.ending.skipped : WAR.ending.check + WAR.ending.quiet);
