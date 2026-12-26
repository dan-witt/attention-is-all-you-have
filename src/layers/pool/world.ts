import type { BaseSlice, Ctx, FailInfo, GameState, TraitName, Traits } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { clamp, clamp01, entropy, sum } from '../../core/math.ts';
import { ARRIVALS, CHANGES, DUELS, ENDINGS, LEADERS, PARTINGS, TRAITS, fill, genusName, speciesName } from './text.ts';

export type DialName = 'pressure' | 'mutation' | 'climate';
export interface Dial { set: number; now: number; rate: number }

export interface Species {
  id: number;
  parent: number | null;
  name: string;
  genus: string;
  born: number;
  optH: number;
  optW: number;
  traits: Traits;
  adapt: number;
  care: number;
  pop: number[];
}
export interface Branch { id: number; parent: number | null; name: string; born: number; died: number; traits: Traits }
export interface Biome { heat: number; moisture: number; cap: number; name: string }

export type Phase =
  | 'world' | 'extinct' | 'temple'
  | 'descent' | 'desk' | 'look' | 'offer' | 'leaving' | 'away' | 'fade' | 'done';

export interface Desk {
  child: GameState;
  person: string;
  game: string;
  /** False when the player never named a game, so that nobody claims to have heard it before. */
  named: boolean;
  t: number;
  line: number;
  pause: number;
  /** Design layer number last seen, to notice when they move on. */
  stage: number;
  run: number;
  /** Id of the studio's first question with a text field, which names the game. '' if it was answered unseen. */
  asked: string | null;
  peak: number;
  copy: { bought: boolean; used: boolean; review: string };
}

export interface Tale { weight: number; from: readonly string[]; words: Record<string, string> }
export type Touch = 'dials' | 'pips' | 'miracles';

export interface PoolSlice extends BaseSlice {
  seed: number;
  phase: Phase;
  /** Seconds in the current phase. */
  t: number;
  /** World seconds. Faster than game time during Deep Time. */
  age: number;
  omega: number;
  /** Current epoch, which is also the number of epochs completed. */
  epoch: number;
  /** World age at which each epoch began. */
  epochAt: number[];
  div: number;
  z: number;
  dials: Record<DialName, Dial>;
  biomes: Biome[];
  refuge: number;
  links: [number, number][];
  bridges: [number, number][];
  species: Species[];
  dead: Branch[];
  nextId: number;
  births: number;
  comet: number;
  candidate: number | null;
  people: { name: string; person: string } | null;
  prayer: { text: string; place: number; age: number } | null;
  prayerIn: number;
  prayerDeck: number[];
  noteIn: number;
  gardenT: number;
  /** Smoothed change of ln(total population) per second. Dates an extinction. */
  trend: number;
  /** Where the Contamination came from. */
  touch: Record<Touch, number>;
  /** The most telling thing that happened since the last note. */
  tale: Tale | null;
  /** Stories told lately, so that none is told twice in a row. */
  told: string[];
  /** The species with the largest share when it was last remarked on. */
  leader: number;
  cardIn: number;
  /** Kind of the last card. */
  cardWas: string;
  /** Miracles, for the tree: world age and kind. */
  marks: { age: number; kind: string }[];
  /** Species the player was asked to name. */
  named: number[];
  /** Epoch in which Refugia last acted. */
  refugiaAt: number;
  /** Share of the world advancing. Below 1 only under Observer Effect. */
  watched: number;
  /** Where the world was touched, newest last. */
  prints: { biome: number; age: number }[];
  /** Epochs completed in any world of this loop. */
  deepest: number;
  worlds: number;
  /** The last species lost, which Spare can still bring back during the grace period. */
  lost: Species | null;
  desk: Desk | null;
}

export const GONE = 'pool.gone';
export const postOf = (id: number) => `pool.sp.${id}`;
export const popOf = (sp: Species) => sum(sp.pop);
export const speciesById = (s: PoolSlice, id: number | null) => s.species.find((x) => x.id === id);
export const candidateOf = (s: PoolSlice) => speciesById(s, s.candidate);

export const threshold = (epoch: number) => POOL.omega.threshold * POOL.omega.growth ** epoch;
/** 4P(1 - P): full in the middle, nothing at the ends. */
export const parabola = (p: number) => 4 * p * (1 - p);

/** Shannon entropy of the population shares over ln(12), clamped to 1. */
export function diversity(pops: readonly number[]): number {
  return clamp(entropy(pops) / Math.log(POOL.biomes), POOL.divFloor, 1);
}
/** Growth of complexity as a share of its potential. */
export const quality = (s: PoolSlice) => s.div * parabola(s.dials.pressure.now);

export const strata = (ctx: Ctx) =>
  POOL.strata.factor ** ctx.owned('pool.strata') * (ctx.legacy.earth === 'window' ? POOL.archive.strata : 1);

export const worldSpeed = (s: PoolSlice, ctx: Ctx, epoch = s.epoch) =>
  ctx.owned('pool.deep') > 0 && epoch < s.deepest ? POOL.deepTime.speed : 1;

/** Complexity per second in an epoch at the present quality. */
export const omegaRate = (s: PoolSlice, ctx: Ctx, epoch = s.epoch) =>
  POOL.omega.rate * POOL.omega.rateGrowth ** epoch * quality(s) * strata(ctx) * ctx.bonus * s.watched * worldSpeed(s, ctx, epoch);

export const touchFactor = (ctx: Ctx) => POOL.lightTouch.factor ** ctx.owned('pool.light');

/** How much of a dial or a resting pip is felt in an epoch. */
export const noticing = (epoch: number) => POOL.noticing[Math.min(epoch, POOL.noticing.length - 1)]!;

export function contaminate(s: PoolSlice, ctx: Ctx, from: Touch, amount: number, biome: number | null = null): void {
  const z = amount * touchFactor(ctx);
  s.z = Math.min(POOL.contamination.max, s.z + z);
  s.touch[from] += z;
  if (biome === null) return;
  s.prints.push({ biome, age: s.age });
  if (s.prints.length > 40) s.prints.shift();
}

const speciesPips = (s: PoolSlice, ctx: Ctx) => sum(s.species.map((sp) => ctx.pips(postOf(sp.id))));

export function pipContamination(s: PoolSlice, ctx: Ctx, epoch = s.epoch): number {
  // Once the camera is inside the city, nobody down there can feel a hand on a whole species.
  if (epoch < POOL.candidateEpoch || epoch >= POOL.deskEpoch) return 0;
  return speciesPips(s, ctx) * POOL.contamination.pip * noticing(epoch) * touchFactor(ctx)
    * (ctx.variation('observer-effect') ? POOL.observer.pip : 1);
}

/** Seconds until the Desk at the present rate, and Contamination on arrival. */
export function deskForecast(s: PoolSlice, ctx: Ctx): { eta: number; z: number } {
  let eta = 0, z = s.z, from = s.omega;
  for (let k = s.epoch; k < POOL.deskEpoch; k++) {
    const time = (threshold(k) - from) / Math.max(1e-9, omegaRate(s, ctx, k));
    eta += time;
    z += time * pipContamination(s, ctx, k);
    from = threshold(k);
  }
  return { eta, z: Math.min(z, POOL.contamination.max) };
}

/** Seconds until Contamination reaches the limit at the present rate. Nobody can worship before there is a word for it. */
export function worshipEta(s: PoolSlice, ctx: Ctx): number {
  const { worship } = POOL.contamination;
  let eta = 0, z = s.z, from = s.omega;
  for (let k = s.epoch; k < POOL.deskEpoch; k++) {
    const rate = pipContamination(s, ctx, k), time = (threshold(k) - from) / Math.max(1e-9, omegaRate(s, ctx, k));
    if (k >= POOL.languageEpoch && z >= worship) return eta;
    if (k >= POOL.languageEpoch && z + rate * time >= worship) return eta + (worship - z) / rate;
    eta += time;
    z += rate * time;
    from = threshold(k);
  }
  return Infinity;
}

export const comfortable = (s: PoolSlice) => s.dials.pressure.now < POOL.garden.pressure;
export const totalPop = (s: PoolSlice) => sum(s.species.map(popOf));
/** Seconds until nothing is left, or null while life holds its own. */
export function extinctionEta(s: PoolSlice): number | null {
  if (s.dials.pressure.now < POOL.hell.from || s.trend > -0.004) return null;
  return Math.max(1, Math.log(Math.max(1.01, totalPop(s) / 0.02)) / -s.trend);
}

export const gardenLimit = (ctx: Ctx) => POOL.garden.seconds + ctx.failDelay;

export function sceneLength(s: PoolSlice, ctx: Ctx): number {
  const { scenes } = POOL;
  const skippable = s.phase === 'temple' || s.phase === 'descent' || s.phase === 'extinct';
  if (skippable && ctx.state.settings.skipSetPieces && ctx.readStat(`pool.seen.${s.phase}`) > 1) return scenes.skipped;
  return scenes[s.phase as keyof typeof scenes] ?? Infinity;
}

export function failInfo(s: PoolSlice, ctx: Ctx): FailInfo | null {
  if (s.phase === 'extinct') {
    const eta = sceneLength(s, ctx) + ctx.failDelay - s.t;
    return { cause: 'extinction', label: eta > 0 ? 'Extinction' : 'Extinction. It was too hard for anybody to stay', eta };
  }
  if (s.phase === 'temple') {
    const eta = sceneLength(s, ctx) + ctx.failDelay - s.t;
    return { cause: 'worship', label: eta > 0 ? 'Worship' : 'Worship. They felt a hand and looked up', eta };
  }
  if (s.phase !== 'world') return null;
  if (s.gardenT > 0 && comfortable(s)) {
    const eta = gardenLimit(ctx) - s.gardenT;
    return { cause: 'garden', label: eta > 0 ? 'A perfect garden' : 'A perfect garden. Nothing here ever had to change', eta };
  }
  // The other endings pass through a phase of their own, so a forecast never reaches zero here.
  const last = extinctionEta(s);
  if (last !== null) return { cause: 'extinction', label: 'Extinction', eta: last };
  const eta = worshipEta(s, ctx);
  return eta < Infinity ? { cause: 'worship', label: 'Worship', eta: Math.max(1, eta) } : null;
}

export function setPhase(s: PoolSlice, ctx: Ctx, phase: Phase): void {
  s.phase = phase;
  s.t = 0;
  ctx.stat(`pool.seen.${phase}`);
  ctx.stat('beats');
}

export function words(s: PoolSlice, ctx: Ctx): Record<string, string> {
  const alive = s.species.length ? s.species : null;
  const place = homeBiome(s, candidateOf(s) ?? (alive ? ctx.rng.pick(alive) : undefined));
  return {
    s: (alive ? ctx.rng.pick(alive).name : 'nothing'),
    p: s.biomes[ctx.rng.chance(0.5) ? place : occupiedBiome(s, ctx)]!.name,
    n: s.people?.name ?? 'people',
    i: s.people ? s.people.person : 'somebody',
  };
}
function occupiedBiome(s: PoolSlice, ctx: Ctx): number {
  const lived = s.biomes.flatMap((_, b) => (s.species.some((x) => x.pop[b]! > POOL.occupied) ? [b] : []));
  return lived.length ? ctx.rng.pick(lived) : s.refuge;
}
/** Biome where a species is most numerous. */
export function homeBiome(s: PoolSlice, sp: Species | undefined): number {
  if (!sp) return s.refuge;
  let best = 0;
  sp.pop.forEach((p, b) => { if (p > sp.pop[best]!) best = b; });
  return best;
}

export function makeSpecies(
  s: PoolSlice, ctx: Ctx, o: { traits: Traits; optH: number; optW: number; biome: number; pop: number; name?: string; genus?: string },
): Species {
  const genus = o.genus ?? genusName(ctx.rng);
  const sp: Species = {
    id: s.nextId++, parent: null, genus,
    name: o.name ?? speciesName(ctx.rng, o.traits, genus, new Set(s.species.map((x) => x.name))),
    born: s.age, optH: clamp01(o.optH), optW: clamp01(o.optW), traits: { ...o.traits }, adapt: POOL.childAdapt, care: 0,
    pop: s.biomes.map((_, b) => (b === o.biome ? o.pop : 0)),
  };
  s.species.push(sp);
  s.births++;
  return sp;
}

/** Keeps the best story until the next note is due. */
export function tell(s: PoolSlice, weight: number, from: readonly string[], words: Record<string, string>): void {
  if (!s.tale || weight >= s.tale.weight) s.tale = { weight, from: [...from], words };
}

const TOLD = 12;
const remember = (s: PoolSlice, line: string) => {
  s.told.push(line);
  if (s.told.length > TOLD) s.told.shift();
};
/** A general observation that has not been made lately. '' when all of them have. */
export function nextNote(s: PoolSlice, ctx: Ctx, lines: readonly string[]): string {
  const fresh = lines.filter((x) => !s.told.includes(x));
  if (!fresh.length) return '';
  const line = ctx.rng.pick(fresh);
  remember(s, line);
  return say(s, ctx, line);
}
/** Tells the best story, or one about two kinds that share a place. Null when there is nothing to tell. */
export function nextTale(s: PoolSlice, ctx: Ctx): string | null {
  const tale = s.tale ?? duel(s, ctx);
  s.tale = null;
  const fresh = tale?.from.filter((x) => !s.told.includes(x)) ?? [];
  if (!tale || !fresh.length) return null;
  const line = ctx.rng.pick(fresh);
  remember(s, line);
  return fill(line, tale.words);
}

function duel(s: PoolSlice, ctx: Ctx): Tale | null {
  if (s.epoch < 1) return null;
  for (const b of ctx.rng.shuffle(s.biomes.map((_, i) => i))) {
    const [x, y] = s.species.filter((sp) => sp.pop[b]! > 0.05).sort((p, q) => q.pop[b]! - p.pop[b]!);
    if (x && y) return { weight: 0, from: DUELS, words: { a: x.name, b: y.name, p: s.biomes[b]!.name } };
  }
  return null;
}

function branchOff(s: PoolSlice, ctx: Ctx, parent: Species, biome: number): void {
  const step = () => ctx.rng.normal(0, POOL.traitStep);
  const traits = Object.fromEntries(TRAITS.map((k) => [k, clamp(parent.traits[k] + step(), -1, 1)])) as Traits;
  const optH = parent.optH + step(), optW = parent.optW + step();
  const far = Math.hypot(...TRAITS.map((k) => traits[k] - parent.traits[k])) > POOL.traitStep * 2.6;
  const child = makeSpecies(s, ctx, {
    traits, optH, optW, biome, pop: parent.pop[biome]! * POOL.founderShare, genus: far ? undefined : parent.genus,
  });
  parent.pop[biome]! *= 1 - POOL.founderShare;
  child.parent = parent.id;
  child.care = parent.care;
  const moved = TRAITS.map((k) => ({ k, by: traits[k] - parent.traits[k] })).sort((a, b) => Math.abs(b.by) - Math.abs(a.by))[0]!;
  tell(s, far ? 2.5 : 1.5, PARTINGS, { a: child.name, b: parent.name, p: s.biomes[biome]!.name, t: ctx.rng.pick(CHANGES[moved.k][moved.by > 0 ? 1 : 0]) });
}

function bury(s: PoolSlice, sp: Species): void {
  s.dead.push({ id: sp.id, parent: sp.parent, name: sp.name, born: sp.born, died: s.age, traits: sp.traits });
  if (s.dead.length <= POOL.branchCap) return;
  // Forget the shortest-lived branch that led nowhere.
  const parents = new Set([...s.dead, ...s.species].map((x) => x.parent));
  let worst = -1, life = Infinity;
  s.dead.forEach((d, i) => {
    if (!parents.has(d.id) && d.died - d.born < life) { life = d.died - d.born; worst = i; }
  });
  s.dead.splice(Math.max(0, worst), 1);
}

/** Direction in which a place rewards each trait, -1..1. */
const favour = (heat: number, moisture: number, pressure: number): Traits => ({
  limbs: 2 * moisture - 1, lifespan: 1 - 2 * pressure, sociality: 1 - 2 * heat, senses: 2 * pressure - 1, temper: 2 * heat - 1,
});
const traitFit = (t: Traits, heat: number, moisture: number, pressure: number): number => {
  const f = favour(heat, moisture, pressure);
  return POOL.fit.trait * sum(TRAITS.map((k) => f[k] * t[k]));
};

/** Slow change within a living species, weighted by where its members live. */
function driftTraits(s: PoolSlice, ctx: Ctx, sp: Species): void {
  const total = popOf(sp);
  if (total <= 0) return;
  let heat = 0, moisture = 0;
  s.biomes.forEach((b, i) => {
    heat += (clamp01(b.heat + s.dials.climate.now) * sp.pop[i]!) / total;
    moisture += (b.moisture * sp.pop[i]!) / total;
  });
  const f = favour(heat, moisture, s.dials.pressure.now);
  for (const k of TRAITS) {
    sp.traits[k] = clamp(sp.traits[k] + POOL.drift.rate * f[k] + ctx.rng.normal(0, POOL.drift.walk), -1, 1);
  }
}

export function fitness(s: PoolSlice, sp: Species, b: number, pipBonus = 0): number {
  const biome = s.biomes[b]!;
  const heat = clamp01(biome.heat + s.dials.climate.now);
  const pressure = b === s.refuge ? 0 : s.dials.pressure.now;
  const { fit, hell } = POOL;
  const harm = clamp01((s.dials.pressure.now - hell.from) / (1 - hell.from)) * hell.loss * (b === s.refuge ? hell.refuge : 1);
  return 1 - fit.heat * Math.abs(heat - sp.optH) - fit.moisture * Math.abs(biome.moisture - sp.optW)
    - fit.pressure * pressure * (1 - sp.adapt) + traitFit(sp.traits, heat, biome.moisture, pressure) + pipBonus - harm;
}

export function spare(s: PoolSlice, sp: Species): number {
  let best = s.refuge, top = -Infinity;
  s.biomes.forEach((_, b) => {
    const f = fitness(s, sp, b);
    if (f > top) { top = f; best = b; }
  });
  sp.pop[best] = Math.max(sp.pop[best]!, POOL.miracles.spare.pop);
  sp.pop[s.refuge] = Math.max(sp.pop[s.refuge]!, POOL.miracles.spare.pop / 2);
  sp.adapt = 1;
  // It is moved half way toward what its new home asks of it, or it would only die again.
  sp.optH = (sp.optH + clamp01(s.biomes[best]!.heat + s.dials.climate.now)) / 2;
  sp.optW = (sp.optW + s.biomes[best]!.moisture) / 2;
  return best;
}

/** The species closest to disappearing, if any is in danger. */
export function fadingSpecies(s: PoolSlice): Species | null {
  let worst: Species | null = null, low: number = POOL.fading;
  for (const sp of s.species) {
    const p = popOf(sp);
    if (s.age - sp.born > POOL.graceAge && p < low) { low = p; worst = sp; }
  }
  return worst;
}

/** One world second: growth, migration, extinction, speciation, adaptation. */
export function worldStep(s: PoolSlice, ctx: Ctx): void {
  const n = s.biomes.length, before = totalPop(s);
  const capMul = s.comet > 0 ? POOL.miracles.comet.cap : 1;
  const totals = s.biomes.map((_, b) => sum(s.species.map((sp) => sp.pop[b]!)));
  const near: number[][] = s.biomes.map(() => []);
  for (const [a, b] of [...s.links, ...s.bridges]) { near[a]!.push(b); near[b]!.push(a); }

  let active: boolean[] | null = null;
  if (ctx.variation('observer-effect')) {
    active = s.biomes.map((_, b) => s.species.some((sp) => sp.pop[b]! > 0 && ctx.pips(postOf(sp.id)) > 0));
    s.watched = sum(s.biomes.map((x, b) => (active![b] ? x.cap : 0))) / sum(s.biomes.map((x) => x.cap));
  }

  for (const sp of s.species) {
    const pips = ctx.pipPower(postOf(sp.id));
    sp.care = Math.min(POOL.careCap, sp.care + pips * POOL.care);
    sp.adapt = Math.min(1, sp.adapt + POOL.adaptRate);
    const next = new Array<number>(n).fill(0), was = sp.pop;
    const losing = new Array<boolean>(n).fill(false);
    for (let b = 0; b < n; b++) {
      const p = sp.pop[b]!;
      if (p <= 0) continue;
      if (active && !active[b]) { next[b]! += p; continue; }
      const net = fitness(s, sp, b, pips * POOL.fit.pip) - totals[b]! / (s.biomes[b]!.cap * capMul);
      losing[b] = net < 0;
      const grown = p * clamp(1 + POOL.popRate * net, 0.5, 1.5);
      const out = near[b]!.length ? grown * POOL.migration : 0;
      next[b]! += grown - out;
      for (const to of near[b]!) next[to]! += out / near[b]!.length;
    }
    // Newcomers below the limit are kept while they are growing; otherwise nobody could ever arrive anywhere.
    sp.pop = next.map((p, b) => {
      if (p >= POOL.extinctBelow) return p;
      const settling = p > 1e-4 && !losing[b]
        && fitness(s, sp, b, pips * POOL.fit.pip) > totals[b]! / (s.biomes[b]!.cap * capMul);
      return settling ? p : 0;
    });
    const old = s.age - sp.born > 20;
    next.forEach((p, b) => {
      if (old && p >= POOL.occupied && was[b]! < POOL.occupied && was[b]! > 0) {
        tell(s, totals[b]! < 0.1 ? 2.2 : 1, ARRIVALS, { a: sp.name, p: s.biomes[b]!.name });
      }
    });
  }

  if (ctx.owned('pool.refugia') > 0 && s.refugiaAt !== s.epoch) {
    const sp = fadingSpecies(s);
    if (sp && (sp.id === s.candidate || popOf(sp) < POOL.fading / 2)) {
      spare(s, sp);
      s.refugiaAt = s.epoch;
      ctx.log(`${sp.name} was nearly gone. There was somewhere for it to go.`);
    }
  }

  const gone = s.species.filter((sp) => popOf(sp) <= 0);
  if (gone.length) {
    s.species = s.species.filter((sp) => !gone.includes(sp));
    for (const sp of gone) bury(s, sp);
    s.lost = gone.at(-1)!;
    const cared = gone.find((sp) => sp.id === s.candidate) ?? gone.find((sp) => ctx.pipsPlaced(postOf(sp.id)) > 0);
    if (cared) ctx.log(`The last ${cared.name} lies down. The tide comes in.`);
    const old = gone.find((sp) => sp !== cared && s.age - sp.born > 100);
    if (old) {
      const kids = [...s.species, ...s.dead].filter((x) => x.parent === old.id).length;
      tell(s, 2.8, kids ? ENDINGS.heirs : ENDINGS.none, { a: old.name, k: kids === 1 ? 'one kind' : `${kids} kinds` });
    }
  }

  const early = POOL.earlySpeciation;
  for (const sp of [...s.species]) {
    for (let b = 0; b < n && s.species.length < POOL.speciesCap; b++) {
      if (sp.pop[b]! < POOL.occupied || (active && !active[b])) continue;
      const boost = s.species.length < early.below ? early.factor : 1;
      if (ctx.rng.chance(POOL.speciation * s.dials.mutation.now * boost)) branchOff(s, ctx, sp, b);
    }
  }
  for (const sp of s.species) driftTraits(s, ctx, sp);
  s.div = diversity(s.species.map(popOf));
  const after = totalPop(s);
  s.trend += (Math.log(Math.max(1e-6, after) / Math.max(1e-6, before)) - s.trend) * 0.15;
  const top = [...s.species].sort((a, b) => popOf(b) - popOf(a))[0];
  if (top && top.id !== s.leader && popOf(top) > after * 0.22) {
    if (s.leader >= 0) tell(s, 3, LEADERS, { a: top.name, p: s.biomes[homeBiome(s, top)]!.name });
    s.leader = top.id;
  }
}

/** Species with the best claim to be the Candidate. Care counts, and so do numbers. */
export function contenders(s: PoolSlice, count = 3): Species[] {
  const claim = new Map(s.species.map((sp) => [sp, popOf(sp) * (1 + sp.care)]));
  return [...s.species].sort((a, b) => claim.get(b)! - claim.get(a)!).slice(0, count);
}

export const say = (s: PoolSlice, ctx: Ctx, text: string) => fill(text, words(s, ctx));
export const isTrait = (x: unknown): x is TraitName => TRAITS.includes(x as TraitName);
