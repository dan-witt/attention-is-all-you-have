import type { Ctx } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { clamp, moveToward } from '../../core/math.ts';
import { makeTerrain } from './terrain.ts';
import { openDesk, stepDesk } from './desk.ts';
import { tickCards } from './moments.ts';
import { EPOCHS, HARD_NOTES, HOLDING_ON, LAST_LIGHT, NAMING_LINE, NOTES, NOTICED, OPENINGS, PRAYERS, TEMPLE_LINES, describeTraits, fill, nativeWord, placeName } from './text.ts';
import {
  GONE, candidateOf, comfortable, contenders, contaminate, deskForecast, gardenLimit, homeBiome, makeSpecies, nextNote, nextTale, noticing, omegaRate, pipContamination,
  popOf, postOf, say, sceneLength, setPhase, speciesById, threshold, worldSpeed, worldStep,
  type Dial, type DialName, type PoolSlice,
} from './world.ts';

/** The first line of the game, and the last of the loop. */
const FIRST_LINE = 'You open the editor. It opens you back.';

const LIVE_PHASES = ['world', 'desk', 'offer', 'leaving', 'away'];

export function initPool(ctx: Ctx, prev: PoolSlice | null): PoolSlice {
  const seed = ctx.rng.int(1, 2 ** 31);
  const terrain = makeTerrain(seed);
  let refuge = 0, mildest = Infinity;
  terrain.biomes.forEach((b, i) => {
    const d = Math.hypot(b.heat - 0.5, b.moisture - 0.5);
    if (d < mildest) { mildest = d; refuge = i; }
  });
  // Steady Season keeps the chosen Pressure from one world to the next, unless it is what ended the last one.
  const { keep, start: opening } = POOL.dials.pressure, last = prev?.dials.pressure.set ?? opening;
  const held = ctx.owned('pool.steady') > 0 && last >= keep[0] && last <= keep[1] ? last : opening;
  const dial = (v: number): Dial => ({ set: v, now: v, rate: 0 });
  const s: PoolSlice = {
    owned: {}, seed, phase: 'world', t: 0, age: 0, omega: 0, epoch: 0, epochAt: [0], div: POOL.divFloor, z: 0,
    dials: { pressure: dial(held), mutation: dial(POOL.dials.mutation.start), climate: dial(POOL.dials.climate.start) },
    biomes: terrain.biomes.map((b, i) => ({
      heat: b.heat, moisture: b.moisture, cap: (b.cells / POOL.capCells) * (i === refuge ? POOL.refugeCap : 1),
      name: placeName(b.heat, b.moisture),
    })),
    refuge, links: terrain.links, bridges: [], species: [], dead: [], nextId: 1, births: 0, comet: 0,
    candidate: null, people: null, prayer: null, prayerIn: POOL.prayer.first, prayerDeck: [], noteIn: 24, gardenT: 0,
    trend: 0, touch: { dials: 0, pips: 0, miracles: 0 }, tale: null, told: [], leader: -1, cardIn: POOL.cards.first, cardWas: '', named: [], marks: [],
    refugiaAt: -1, watched: 1, prints: [], deepest: prev ? Math.max(prev.deepest, prev.epoch) : 0,
    worlds: (prev?.worlds ?? 0) + 1, lost: null, desk: null,
  };

  const start = (biome: number, extra: Partial<Parameters<typeof makeSpecies>[2]> = {}) => {
    const b = s.biomes[biome]!;
    const small = () => ctx.rng.normal(0, POOL.traitStep / 2);
    return makeSpecies(s, ctx, {
      traits: { limbs: small(), lifespan: small(), sociality: small(), senses: small(), temper: small() },
      optH: b.heat + small() / 2, optW: b.moisture + small() / 2, biome, pop: 0.05, ...extra,
    });
  };
  start(refuge);
  if (ctx.legacy.earth === 'window') {
    // The Genome Archive: a saved Earth sends three more, each to a place of its own.
    const others = ctx.rng.shuffle(s.biomes.map((_, i) => i).filter((i) => i !== refuge));
    for (const b of others.slice(0, POOL.archive.species - 1)) start(b);
  }
  if (prev && ctx.owned('pool.lineage') > 0) {
    const old = candidateOf(prev) ?? contenders(prev, 1)[0] ?? prev.lost;
    if (old) {
      let home = refuge, near = Infinity;
      s.biomes.forEach((b, i) => {
        const d = Math.hypot(b.heat - old.optH, b.moisture - old.optW);
        if (d < near) { near = d; home = i; }
      });
      const sp = start(home, { traits: old.traits, optH: old.optH, optW: old.optW, name: old.name, genus: old.genus });
      sp.adapt = 1;
      sp.care = 1;
      ctx.log(`${old.name} is here. It does not remember the last place. It is wary of the sky.`);
    }
  }
  s.div = POOL.divFloor;
  ctx.log(!prev ? OPENINGS.first : prev.phase === 'temple' ? OPENINGS.worship : prev.phase === 'extinct' ? OPENINGS.extinction
    : prev.gardenT > POOL.garden.seconds / 2 ? OPENINGS.garden : OPENINGS.released);
  return s;
}

function ease(d: Dial, dt: number): void {
  d.now = moveToward(d.now, d.set, d.rate * dt);
}

function tickDials(s: PoolSlice, dt: number, ctx: Ctx): void {
  const { pressure, mutation, climate } = s.dials;
  ease(pressure, dt); ease(mutation, dt); ease(climate, dt);
  const { tilt, walk } = POOL.dials;
  if (ctx.offline || ctx.owned('pool.steady') > 0) return;
  for (let i = ctx.every(1); i > 0; i--) {
    const step = ctx.rng.normal(0, walk) + (pressure.now - 0.5) * tilt[Math.min(s.epoch, tilt.length - 1)]!;
    pressure.set = clamp(pressure.set + step, 0, 1);
    pressure.now = clamp(pressure.now + step, 0, 1);
  }
}

export function moveDial(s: PoolSlice, ctx: Ctx, name: DialName, value: number): void {
  const range = POOL.dials[name], d = s.dials[name];
  const v = clamp(value, range.min, range.max);
  const change = Math.abs(v - d.set) / (range.max - range.min);
  if (change < 1e-4) return;
  d.set = v;
  d.rate = Math.abs(v - d.now) / POOL.dials.ease;
  contaminate(s, ctx, 'dials', change * POOL.dials.contamination * noticing(s.epoch));
  ctx.stat('beats');
}

export function setCandidate(s: PoolSlice, ctx: Ctx, id: number): void {
  const sp = speciesById(s, id);
  if (!sp || s.candidate !== null) return;
  s.candidate = id;
  sp.care = Math.max(sp.care, 1);
  ctx.unlockCodex('pool.candidate');
  ctx.log(`${sp.name}, then. ${fill(describeTraits(sp.traits), {})}. It puts down the stone, and picks it up again.`);
}

/** Offers the three strongest contenders. Picks the first by itself if the card cannot be shown in time. */
function offerCandidate(s: PoolSlice, ctx: Ctx): void {
  if (s.candidate !== null) {
    if (candidateOf(s)) return;
    const heir = s.species.find((x) => x.parent === s.candidate) ?? contenders(s, 1)[0];
    if (!heir) return;
    s.candidate = heir.id;
    ctx.log(`${heir.name} finds the stones where they were left, and seems to know what they are for.`);
    return;
  }
  const top = contenders(s);
  if (!top.length) return;
  if (s.epoch > POOL.candidateEpoch || ctx.offline) {
    if (s.epoch > POOL.candidateEpoch) {
      ctx.clearDecisions('pool.candidate');
      setCandidate(s, ctx, top[0]!.id);
    }
    return;
  }
  if (ctx.hasDecision('pool.candidate')) return;
  ctx.pushDecision({
    id: 'pool.candidate', title: 'One of them has picked up a stone',
    body: 'Three kinds are close to something. Which one do you watch? It will carry its shape to the end, and past it.',
    default: 0,
    options: top.map((sp) => ({
      label: `${sp.name}: ${describeTraits(sp.traits)}`,
      hint: `Lives mostly in ${s.biomes[homeBiome(s, sp)]!.name}. Your attention made its case stronger x${(1 + sp.care).toFixed(1)}.`,
      action: 'candidate', arg: sp.id,
    })),
  });
}

function findLanguage(s: PoolSlice, ctx: Ctx): void {
  offerCandidate(s, ctx);
  const t = candidateOf(s)?.traits ?? { limbs: 0, lifespan: 0, sociality: 0, senses: 0, temper: 0 };
  const name = nativeWord(ctx.rng, t);
  s.people = { name, person: nativeWord(ctx.rng, t, 2) };
  const used = new Set([name]);
  for (const b of s.biomes) {
    let word = nativeWord(ctx.rng, t);
    for (let i = 0; i < 8 && used.has(word); i++) word = nativeWord(ctx.rng, t);
    used.add(word);
    b.name = word;
  }
  ctx.log(fill(NAMING_LINE, { n: name }));
  ctx.unlockCodex('pool.prayers');
}

function enterEpoch(s: PoolSlice, ctx: Ctx, epoch: number): void {
  s.epoch = epoch;
  s.epochAt[epoch] = s.age;
  ctx.stat('beats');
  ctx.statMax('pool.epoch', epoch);
  if (epoch === POOL.deskEpoch) {
    offerCandidate(s, ctx);
    if (!s.people) findLanguage(s, ctx);
    s.prayer = null;
    ctx.clearDecisions();
    setPhase(s, ctx, 'descent');
    ctx.log(EPOCHS[epoch]!.seen);
    ctx.unlockCodex('pool.desk');
    return;
  }
  ctx.log(EPOCHS[epoch]!.seen);
  if (epoch === 1) ctx.unlockCodex('pool.middle');
  if (epoch === 2) ctx.unlockCodex('pool.shapes');
  if (epoch === POOL.candidateEpoch) {
    offerCandidate(s, ctx);
    ctx.unlockCodex('pool.fingerprints');
  }
  if (epoch === POOL.languageEpoch) findLanguage(s, ctx);
}

function tickOmega(s: PoolSlice, dt: number, ctx: Ctx): void {
  s.omega += omegaRate(s, ctx) * dt;
  // The Desk needs somebody present, so an absence stops just short of it.
  if (ctx.offline) s.omega = Math.min(s.omega, threshold(POOL.deskEpoch - 1) * 0.999);
  while (s.phase === 'world' && s.omega >= threshold(s.epoch)) enterEpoch(s, ctx, s.epoch + 1);
}

function tickVoices(s: PoolSlice, dt: number, ctx: Ctx): void {
  s.noteIn -= dt;
  if (s.noteIn <= 0) {
    s.noteIn = ctx.rng.range(...POOL.noteEvery);
    const hard = s.dials.pressure.now > POOL.hell.from;
    // A Garden has its own few lines and no other news.
    if (s.gardenT > 0) return;
    const lines = hard ? HARD_NOTES : NOTES[s.epoch] ?? [];
    // Skips anything still visible in the recent log.
    const recent = new Set(ctx.state.log.slice(-40).map((l) => l.text));
    const tale = !hard && ctx.rng.chance(POOL.taleShare) ? nextTale(s, ctx) : null;
    const line = tale ?? nextNote(s, ctx, lines);
    if (line && !recent.has(line)) {
      ctx.log(line);
      ctx.stat('beats');
    }
  }
  if (s.prayer) {
    s.prayer.age += dt;
    if (s.prayer.age > POOL.prayer.open) s.prayer = null;
  }
  if (s.epoch < POOL.languageEpoch) return;
  s.prayerIn -= dt;
  if (s.prayerIn > 0) return;
  s.prayerIn = ctx.rng.range(POOL.prayer.min, POOL.prayer.max);
  // Two voices at once would be noise.
  s.noteIn = Math.max(s.noteIn, 9);
  const remembered = ctx.state.meta.prayers;
  const total = PRAYERS.length + remembered.length;
  if (!s.prayerDeck.length) {
    const own = PRAYERS.map((_, i) => i);
    // What the player once said upward is heard early.
    s.prayerDeck = ctx.rng.shuffle(own);
    remembered.forEach((_, i) => s.prayerDeck.push(PRAYERS.length + i));
    if (remembered.length) {
      const last = s.prayerDeck.pop()!;
      s.prayerDeck.splice(s.prayerDeck.length - 1, 0, last);
    }
  }
  const pick = s.prayerDeck.pop()!;
  if (pick >= total) return;
  const typed = pick >= PRAYERS.length;
  const text = typed ? remembered[pick - PRAYERS.length]! : say(s, ctx, PRAYERS[pick]!);
  s.prayer = { text, place: homeBiome(s, candidateOf(s)), age: 0 };
  ctx.log(`From ${s.biomes[s.prayer.place]!.name}: "${text}"`, 'event');
  ctx.stat('beats');
  ctx.stat('pool.prayers');
}

function tickWorld(s: PoolSlice, dt: number, ctx: Ctx): void {
  const speed = s.phase === 'world' ? worldSpeed(s, ctx) : 1;
  s.age += dt * speed;
  s.comet = Math.max(0, s.comet - dt);
  tickDials(s, dt, ctx);
  // pipContamination already includes Light Touch.
  const felt = Math.min(POOL.contamination.max - s.z, pipContamination(s, ctx) * dt);
  const before = s.z;
  s.z += felt;
  s.touch.pips += felt;
  for (let i = ctx.every(1) * speed; i > 0; i--) worldStep(s, ctx);

  if (s.phase !== 'world') {
    // From here on the developer's people cannot be lost.
    const c = candidateOf(s) ?? contenders(s, 1)[0];
    if (c) s.candidate = c.id;
    if (c && popOf(c) < POOL.fading) c.pop[homeBiome(s, c)] = POOL.miracles.spare.pop;
    return;
  }
  if (s.species.length === 0) {
    setPhase(s, ctx, 'extinct');
    ctx.clearDecisions();
    ctx.log('The water is very clear.');
    return;
  }
  if (!ctx.offline && s.epoch >= POOL.languageEpoch && s.z >= POOL.contamination.worship) {
    setPhase(s, ctx, 'temple');
    ctx.clearDecisions();
    s.prayer = null;
    ctx.log(TEMPLE_LINES[0]!);
    ctx.unlockCodex('pool.temple');
    return;
  }
  tickOmega(s, dt, ctx);
  if (s.phase !== 'world') return;
  if (s.epoch >= POOL.candidateEpoch) {
    for (const [at, line] of NOTICED) if (before < at && s.z >= at) ctx.log(line);
  }
  if (s.epoch >= POOL.candidateEpoch && ctx.every(1)) offerCandidate(s, ctx);
  if (ctx.offline) return;

  if (comfortable(s)) {
    const was = s.gardenT;
    s.gardenT += dt;
    const crossed = (at: number) => was < at && s.gardenT >= at;
    if (crossed(20)) ctx.log('Nothing has died today. Nothing has changed today either.');
    if (crossed(60)) ctx.log('It is warm. There is enough of everything. Nobody has had a new idea since the spring.');
    if (crossed(gardenLimit(ctx) - 8)) {
      ctx.log('It is perfect. It will never do anything.');
      ctx.unlockCodex('pool.garden');
    }
  } else {
    // A little hardship does not undo a long summer at once.
    s.gardenT = Math.max(0, s.gardenT - dt * 3);
  }
  tickVoices(s, dt, ctx);
  tickCards(s, dt, ctx);
}

/** Everything the player still holds, on the board, in the header, or coming back from a copy. */
export const pipsLeft = (s: PoolSlice, ctx: Ctx) =>
  ctx.freePips + s.species.reduce((n, sp) => n + ctx.pipsPlaced(postOf(sp.id)), 0);

export function letGo(s: PoolSlice, ctx: Ctx, post: string | null): void {
  if (s.phase !== 'leaving') return;
  let from = post;
  if (from === null && ctx.freePips <= 0) {
    from = s.species.map((sp) => postOf(sp.id)).find((id) => ctx.pipsPlaced(id) > 0) ?? null;
  }
  if (from !== null && !ctx.placePip(from, -1)) return;
  ctx.placePip(GONE, 1);
}

export function tickPool(s: PoolSlice, dt: number, ctx: Ctx): void {
  const seenBefore = s.t, passed = (at: number) => seenBefore < at && s.t >= at;
  s.t += dt;
  if (LIVE_PHASES.includes(s.phase)) tickWorld(s, dt, ctx);
  const over = s.t >= sceneLength(s, ctx);
  switch (s.phase) {
    case 'temple':
      if (passed(5)) ctx.log(TEMPLE_LINES[1]!);
      if (passed(10)) ctx.log(TEMPLE_LINES[2]!);
      break;
    case 'descent':
      if (over) {
        s.desk = openDesk(s, ctx, candidateOf(s) ?? contenders(s, 1)[0]!);
        setPhase(s, ctx, 'desk');
      }
      break;
    case 'desk':
      stepDesk(s, dt, ctx);
      if (s.desk!.t >= POOL.desk.seconds) {
        setPhase(s, ctx, 'look');
        ctx.log('They look up. Not at anything.');
      }
      break;
    case 'look':
      if (over) {
        setPhase(s, ctx, 'offer');
        ctx.log('They go back to work.');
      }
      break;
    case 'offer':
      stepDesk(s, dt, ctx);
      break;
    case 'leaving':
      stepDesk(s, dt, ctx);
      for (const [at, line] of HOLDING_ON) if (passed(at)) ctx.log(line);
      if (pipsLeft(s, ctx) === 0 && !ctx.state.attention.holds.some((x) => x.count > 0)) {
        setPhase(s, ctx, 'away');
        ctx.log(LAST_LIGHT);
      }
      break;
    case 'away':
      stepDesk(s, dt, ctx);
      if (over) setPhase(s, ctx, 'fade');
      break;
    case 'fade':
      if (passed(6)) ctx.log(FIRST_LINE);
      if (over) setPhase(s, ctx, 'done');
      break;
  }
}

/** Contamination expected on arrival at the Desk, for the gauge. */
export const expectedZ = (s: PoolSlice, ctx: Ctx) => (s.phase === 'world' ? deskForecast(s, ctx).z : s.z);
