import type { BaseSlice, Bary, Ctx } from '../../core/types.ts';
import { STUDIO as C, type PitchField } from '../../config/studio.ts';
import { clamp, clamp01, lerp } from '../../core/math.ts';

export type Stage = 1 | 2 | 3;
export type Mode = 'work' | 'lint' | 'idle';
export const MODES: Mode[] = ['work', 'lint', 'idle'];
/** Index into C.rigs, or FAN. */
export const FAN = 4;
export const CONTENT = 1, SPARK = 3;
export const YOU = 0, CLOUD = 1, LOCAL = 2;

export interface Card {
  type: number;
  work: number;
  /** Work still to do, by the pool it is assigned to. */
  todo: Bary;
  by: Bary;
  /** True slop, and the amount expected without luck. The view must not show `slop` until `seen`. */
  slop: number;
  exp: number;
  luck: number;
  seen: boolean;
}
export interface Project {
  id: number;
  name: string;
  k: number;
  S: number;
  /** Layer 1 only: work done and rough edges. */
  done: number;
  rough: number;
  cards: Card[];
  buried: number;
  elara: boolean;
  /** Seconds spent finished but unshipped. */
  waited: number;
  /** Share of the launch that is still yours after a publisher's advance. */
  deal: number;
  /** Card index the reviewer should open next, or -1. */
  pin: number;
}
export interface Release {
  id: number;
  name: string;
  k: number;
  q: number;
  /** Run clock at launch. */
  born: number;
  total: number;
  remaining: number;
  /** Tail share a Day-One Patch would destroy; 0 once resolved. */
  loss: number;
  hotfix: number;
  /** Run clock and factor of the patch, for drawing the past. */
  cutAt: number;
  cutBy: number;
}
export interface Rig { kind: number; mode: Mode; temp: number }
export interface Plan { kind: number; mode: Mode }

export interface StudioSlice extends BaseSlice {
  stage: Stage;
  /** Flood clock: seconds of play in this run. */
  t: number;
  cash: number;
  revenue: number;
  rep: number;
  shipped: number;
  peak: number;
  income: number;
  /** Smoothed cash flow for display and forecasts. */
  flow: { cloud: number; power: number };
  /** Predicted seconds until cash runs out, null when it does not. */
  runway: number | null;
  /** `runway`, ignoring the launch that is about to rescue it. */
  strictRunway: number | null;
  broke: number;
  chair: boolean;
  project: Project | null;
  nextId: number;
  releases: Release[];
  lastFormat: number;
  firstFormat: number;
  typing: boolean;
  keys: number;
  touched: boolean;
  idle: number;
  boost: number;
  boostWhy: string;
  /** Share of all work offered to the cloud in layer 2. */
  seg: number;
  pucks: Bary[];
  pref: Bary[];
  rack: (Rig | null)[];
  plan: (Plan | null)[];
  edge: number;
  noHum: boolean;
  overclock: number;
  overclockIn: number;
  tripped: number;
  rigIdle: number;
  outage: number;
  nextEvent: number;
  tide: number;
  montage: number;
  closing: number;
  lastReview: { n: number; text: string; release: number };
  prefs: { minQ: number; reserve: number; buy: boolean; ship: boolean; scope: boolean; rack: boolean };
  /** Which kind of studio this run is, '' for none, and the choice while it is open. */
  pitch: string;
  offer: string[] | null;
  offerLeft: number;
  /** Seconds left to ship for the festival, 0 when there is none. */
  festival: number;
  remastered: boolean;
  /** The last few events, which are not repeated at once. */
  lately: string[];
  /** Run clock of the last "account is empty" line. */
  brokeAt: number;
  /** Latest reviews, so that they are not repeated at once. */
  heard: string[];
  /** Work made this run by pool, for the ghost and achievements. */
  made: Bary;
  linted: boolean;
  usedSeats: boolean;
}

/** A multiplier of the current pitch; 1 when it says nothing about `field`. */
export const pitched = (s: StudioSlice, field: PitchField) => C.pitches[s.pitch]?.[field] ?? 1;
export const tailTau = (s: StudioSlice) => C.tailTau * pitched(s, 'tau');

export const geoCost = ([base, growth]: readonly [number, number], n: number) => base * growth ** n;
export const scopeOf = (k: number) => C.scope.base * C.scope.growth ** k;
export const quality = (fault: number, spark: number) => (1 - clamp(fault, 0, C.maxFault)) * spark;
export const sparkFactor = (handmade: number, S: number) =>
  C.spark.floor + (1 - C.spark.floor) * Math.min(1, handmade / (C.spark.share * S));
export const releaseValue = (S: number, q: number, rep: number, flood: number, taste: number) =>
  C.value.mult * S ** C.value.power * q * q * rep * flood * taste;
export const repTarget = (q: number) => Math.min(C.rep.cap, (q / C.rep.par) ** 2);

const signed = (v: number, [neg, pos]: readonly number[], negUp: boolean) =>
  v >= 0 ? 1 + (negUp ? -1 : 1) * v * pos! : 1 + (negUp ? -v : v) * neg!;

/** Trait multipliers (design 5.2). */
export const handsTrait = (ctx: Ctx) => signed(ctx.trait('limbs'), C.traits.limbs.hands, false);
export const reviewTrait = (ctx: Ctx) => signed(ctx.trait('limbs'), C.traits.limbs.review, true);
export const lifeRate = (ctx: Ctx) => signed(ctx.trait('lifespan'), C.traits.lifespan.rate, true);
export const lifeFlood = (ctx: Ctx) => signed(ctx.trait('lifespan'), C.traits.lifespan.T, false);
/** Layer 1 rates per second from pips. */
export const buildRate = (ctx: Ctx) => ctx.pipPower('studio.build') * handsTrait(ctx) * lifeRate(ctx);
export const polishRate = (ctx: Ctx) => ctx.pipPower('studio.polish') * C.desk.polish * reviewTrait(ctx);

export const floodT = (s: StudioSlice, ctx: Ctx) => C.flood.T[s.stage === 3 ? 3 : 2] * ctx.constant('floodT') * lifeFlood(ctx);
export const floodX = (s: StudioSlice, ctx: Ctx) => (s.stage === 1 ? 0 : s.t / floodT(s, ctx));
export const floodFactor = (x: number) => 1 / (1 + x * x);
export const overheadOf = (s: StudioSlice, x: number) =>
  s.stage === 1 ? (s.shipped >= C.desk.rentAfter ? C.desk.rent : 0)
    : (C.flood.base[s.stage] + C.flood.overhead * s.peak * x * x) * pitched(s, 'overhead');

/** What a launch of scope S and quality q would earn in all, before events. */
export function launchValue(s: StudioSlice, ctx: Ctx, S: number, q: number): number {
  const x = floodX(s, ctx);
  return releaseValue(S, q, s.rep, floodFactor(x), tasteOf(ctx)) * ctx.bonus * pitched(s, 'value') * pitched(s, x < C.hypeAt ? 'early' : 'late');
}
export const tasteOf = (ctx: Ctx) => C.taste ** ctx.owned('studio.taste');
export const generation = (s: StudioSlice, ctx: Ctx) => ctx.owned('studio.generation') + (s.stage === 3 ? C.startGen : 0);
export const seatCount = (s: StudioSlice, ctx: Ctx) => ctx.owned('studio.seat') + (s.stage === 3 ? C.startSeats : 0);
export const breakerRating = (ctx: Ctx) => C.breaker.base + C.breaker.step * ctx.owned('studio.breaker');

// ---- The rack ----

export const colOf = (i: number) => i % C.rack.cols;
export const rowOf = (i: number) => Math.floor(i / C.rack.cols);
const inGrid = (r: number, c: number) => r >= 0 && c >= 0 && r < C.rack.rows && c < C.rack.cols;
const at = (r: number, c: number) => r * C.rack.cols + c;
export const slotCount = C.rack.cols * C.rack.rows;

export interface HeatOptions { airflow?: number; overclock?: boolean; edge?: number; winter?: boolean; off?: boolean; heat?: number }

/** Steady temperature of every slot, empty ones included (design layer 3, "The Rack"). */
export function heatMap(rack: readonly (Pick<Rig, 'kind' | 'mode'> | null)[], o: HeatOptions = {}): number[] {
  const scale = (o.heat ?? 1) * (o.winter ? C.winter.heat : 1);
  const own = rack.map((r) =>
    !r || r.kind === FAN || r.mode === 'idle' || o.off ? 0 : (C.rigs[r.kind]!.heat + (o.overclock ? C.overclock.heat : 0)) * scale);
  return rack.map((_, i) => {
    const r = rowOf(i), c = colOf(i);
    let around = 0, cooling = o.airflow ?? 0;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      if (inGrid(r + dr, c + dc)) around += own[at(r + dr, c + dc)]!;
    }
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if ((dr || dc) && inGrid(r + dr, c + dc) && rack[at(r + dr, c + dc)]?.kind === FAN) cooling += C.fan.cooling;
    }
    if (c === C.rack.doorCol) cooling += C.heat.door;
    else if (c === 0 || r === 0 || r === C.rack.rows - 1) cooling += C.heat.edge;
    if (r === 0) cooling += o.edge ?? 0;
    const ambient = o.winter ? C.winter.ambient : C.heat.ambient;
    return Math.max(ambient, ambient + own[i]! + C.heat.neighbour * around - cooling);
  });
}

export function thermalFactor(temp: number, winter = false): number {
  const H = C.heat, W = C.winter;
  if (winter) {
    if (temp < W.from) return H.coolFactor * clamp01((temp - W.dead) / (W.from - W.dead));
    if (temp <= W.to) return H.coolFactor;
    return lerp(1, H.hotFactor, clamp01((temp - W.to) / (W.hot - W.to)));
  }
  if (temp < H.cool) return H.coolFactor;
  return lerp(1, H.hotFactor, clamp01((temp - H.warm) / (H.hot - H.warm)));
}

export function heatOptions(s: StudioSlice, ctx: Ctx): HeatOptions {
  return {
    airflow: C.heat.airflow * ctx.owned('studio.airflow'), overclock: s.overclock > 0,
    edge: s.edge, winter: ctx.variation('winter'), off: s.tripped > 0 || s.rigIdle > 0,
    heat: pitched(s, 'heat'),
  };
}
export const rigCount = (s: StudioSlice, kind?: number) =>
  s.rack.reduce((n, r) => n + (r && (kind === undefined ? r.kind !== FAN : r.kind === kind) ? 1 : 0), 0);
export function rigPrice(s: StudioSlice, ctx: Ctx, kind: number, extra = 0): number {
  const n = Math.max(0, rigCount(s, kind) + extra);
  if (kind === FAN) return C.fan.cost * C.fan.growth ** n;
  return C.rigs[kind]!.cost * C.rigGrowth ** n * C.bulk ** ctx.owned('studio.bulk') * pitched(s, 'rigPrice');
}
export const refundOf = (s: StudioSlice, ctx: Ctx, i: number) =>
  s.rack[i] ? C.refund * rigPrice(s, ctx, s.rack[i]!.kind, -1) : 0;

/** Work and lint per second of a rack at the given temperatures, breaker and overclock aside. */
export function rackOutput(s: StudioSlice, ctx: Ctx, rack: readonly (Pick<Rig, 'kind' | 'mode'> | null)[], temps: readonly number[]) {
  const winter = ctx.variation('winter');
  const per = C.local.gen ** generation(s, ctx) * pitched(s, 'rigs');
  let work = 0, lint = 0;
  rack.forEach((r, i) => {
    if (!r || r.kind === FAN || r.mode === 'idle') return;
    const w = C.rigs[r.kind]!.work * per * thermalFactor(temps[i]!, winter);
    if (r.mode === 'lint') lint += w * C.local.lint; else work += w;
  });
  return { work, lint };
}

// ---- Rates ----

export interface Rates {
  you: number;
  cloud: number;
  local: number;
  review: number;
  lint: number;
  seats: number;
  directed: boolean;
  cloudSlop: number;
  localSlop: number;
  power: number;
  declined: boolean;
}

/** Everything produced per second right now. */
export function rates(s: StudioSlice, ctx: Ctx): Rates {
  const life = lifeRate(ctx);
  const gen = generation(s, ctx);
  let hands = ctx.pipPower('studio.hands');
  if (s.chair) hands = Math.max(0, hands - 1);
  const you = hands * (C.hands.base + C.hands.skill * ctx.owned('studio.skill')) * C.hands.keyboard ** ctx.owned('studio.keyboard')
    * handsTrait(ctx) * life * (s.outage > 0 ? C.events.outage.hands : 1) * pitched(s, 'hands');
  const review = ctx.pipPower('studio.review') * C.review.base * C.review.monitor ** ctx.owned('studio.monitor')
    * reviewTrait(ctx);

  let seats = seatCount(s, ctx);
  if (ctx.challenge('studio.solo') && s.stage === 2 && s.shipped > 0) seats = 0;
  const directed = seats <= C.seat.perPip * ctx.pips('studio.direct');
  const declined = s.cash <= 0;
  const cloud = s.outage > 0 || declined ? 0 : seats * C.seat.work * C.seat.genWork ** gen * life * pitched(s, 'seats');
  const house = C.house ** ctx.owned('studio.house');
  const baseSlop = C.seat.slop * C.seat.genSlop ** gen * house * pitched(s, 'slop');

  let local = 0, lint = 0, power = 0, sloppy = 0;
  if (s.stage === 3) {
    const winter = ctx.variation('winter');
    const up = s.tripped <= 0 && s.rigIdle <= 0;
    const per = C.local.gen ** gen * life * (s.overclock > 0 ? C.overclock.work : 1) * pitched(s, 'rigs');
    for (const r of s.rack) {
      if (!r || r.kind === FAN || r.mode === 'idle') continue;
      const def = C.rigs[r.kind]!;
      power += def.power;
      if (!up) continue;
      const w = def.work * per * thermalFactor(r.temp, winter);
      if (r.mode === 'lint') lint += w * C.local.lint;
      else {
        local += w;
        if (r.temp > C.heat.sloppy) sloppy += w;
      }
    }
  }
  return {
    you, cloud, local, review, lint, seats, directed, power, declined,
    cloudSlop: baseSlop * (directed ? 1 : C.seat.penalty),
    localSlop: baseSlop * C.local.slop * (local > 0 ? 1 + (C.heat.sloppyFactor - 1) * sloppy / local : 1),
  };
}

// ---- Projects ----

/** Split of each card type between the pools. In layer 2 it follows from the segment. */
export function splits(s: StudioSlice): Bary[] {
  if (s.stage === 3) return s.pucks;
  const reserved = 1 - C.spark.share;
  const most = Math.min(1, s.seg / reserved), spark = clamp01((s.seg - reserved) / C.spark.share);
  return [[1 - most, most, 0], [1 - most, most, 0], [1 - most, most, 0], [1 - spark, spark, 0]];
}

export const cardLeft = (c: Card) => c.todo[0] + c.todo[1] + c.todo[2];

/** Re-assigns the unfinished work of each type to the pools in the current proportions. */
export function resplit(s: StudioSlice): void {
  const p = s.project;
  if (!p) return;
  const split = splits(s);
  for (let type = 0; type < 4; type++) {
    const cards = p.cards.filter((c) => c.type === type);
    const total = cards.reduce((a, c) => a + cardLeft(c), 0);
    if (total <= 0) continue;
    const quota = split[type]!.map((w) => w * total);
    for (const c of cards) {
      let left = cardLeft(c);
      for (let pool = 0; pool < 3; pool++) {
        const take = pool === 2 ? left : Math.min(left, quota[pool]!);
        quota[pool]! -= take;
        c.todo[pool] = take;
        left -= take;
      }
    }
  }
}

export interface Quality { q: number; lo: number; hi: number; spark: number; unseen: number; progress: number; ready: boolean }

/** What the player may know about the current project. Uses expected slop for unopened cards. */
export function assess(p: Project, stage: Stage, noise = 1): Quality {
  if (stage === 1) {
    const q = quality(p.rough / p.S, 1);
    return { q, lo: q, hi: q, spark: 1, unseen: 0, progress: p.done / p.S, ready: p.done >= p.S - 1e-6 };
  }
  let known = 0, hidden = 0, left = 0, unopened = 0, machine = 0;
  const spark = p.cards[p.cards.length - 1]!;
  for (const c of p.cards) {
    if (c.type !== SPARK) left += cardLeft(c);
    const made = c.by[1] + c.by[2];
    machine += made;
    if (c.seen) known += c.slop;
    else { hidden += c.exp; unopened += made; }
  }
  const factor = sparkFactor(spark.by[YOU], p.S);
  const el = p.elara ? C.events.elara.penalty : 1;
  const half = (C.luck[1]! - C.luck[0]!) / 2 * noise;
  const share = 1 - C.spark.share;
  return {
    q: quality((known + hidden) / p.S, factor) * el,
    lo: quality((known + hidden * (1 + half)) / p.S, factor) * el,
    hi: quality((known + hidden * Math.max(0, 1 - half)) / p.S, factor) * el,
    spark: factor, unseen: machine > 0 ? unopened / machine : 0,
    progress: 1 - left / (share * p.S), ready: left <= 1e-6 * p.S,
  };
}
export const noiseOf = (ctx: Ctx) => {
  const v = ctx.trait('senses');
  return v >= 0 ? 1 - v : 1 - C.traits.noise * v;
};
export function trueQuality(p: Project, stage: Stage): number {
  if (stage === 1) return quality(p.rough / p.S, 1);
  const slop = p.cards.reduce((a, c) => a + c.slop, 0);
  return quality(slop / p.S, sparkFactor(p.cards[p.cards.length - 1]!.by[YOU], p.S)) * (p.elara ? C.events.elara.penalty : 1);
}

/** Seconds to finish the non-Spark work of scope S, ignoring review. */
export function estimateSeconds(s: StudioSlice, ctx: Ctx, S: number, r: Rates): number {
  if (s.stage === 1) return S / Math.max(0.1, buildRate(ctx) + (s.typing ? C.desk.typePerSecond : 0));
  const split = splits(s);
  const need = [0, 0, 0];
  for (let type = 0; type < SPARK; type++) for (let p = 0; p < 3; p++) need[p]! += C.cards.share[type]! * split[type]![p]! * S;
  const speed = [r.you, s.outage > 0 ? r.seats : r.cloud, r.local];
  const all = (need[0]! + need[1]! + need[2]!) / Math.max(0.1, speed[0]! + speed[1]! + speed[2]!);
  // Hands take over whatever other pools leave, so only the machine pools can hold a project up.
  const slow = [CLOUD, LOCAL].map((p) => (need[p]! > 0 ? need[p]! / Math.max(0.01, speed[p]! + speed[YOU]!) : 0));
  return Math.max(all, ...slow);
}
/** Cloud bill for scope S at the current split. */
export function cloudCost(s: StudioSlice, S: number): number {
  return s.stage === 1 ? 0 : C.seat.price * S * splits(s).reduce((a, w, type) => a + w[CLOUD] * C.cards.share[type]!, 0);
}
export const tailsLeft = (s: StudioSlice) => s.releases.reduce((a, g) => a + g.remaining, 0);
/** Largest scope that fits Autoscope's time limit and the bank account. */
export function bestFormat(s: StudioSlice, ctx: Ctx, r = rates(s, ctx)): number {
  const money = C.autoscopeCash * Math.max(0, s.cash) + C.autoscopeTails * tailsLeft(s);
  let k = 0;
  while (k < 20 && estimateSeconds(s, ctx, scopeOf(k + 1), r) <= C.autoscopeSeconds && cloudCost(s, scopeOf(k + 1)) <= money) k++;
  return k;
}
/** Formats offered to a player choosing by hand. */
export function formatChoices(s: StudioSlice, ctx: Ctx, r = rates(s, ctx)): number[] {
  if (s.stage === 1) return [0, 1];
  const k = Math.max(1, bestFormat(s, ctx, r));
  return [k - 1, k, k + 1];
}

export const DEFAULT_PREFS: StudioSlice['prefs'] = { minQ: 0.7, reserve: 0.25, buy: true, ship: true, scope: true, rack: true };
