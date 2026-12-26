import type { Ctx, DecisionOption, TraitName } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { clamp } from '../../core/math.ts';
import { DISPUTES, RIVALRIES, WEATHER, fill, nativeWord } from './text.ts';
import { candidateOf, contaminate, homeBiome, popOf, speciesById, touchFactor, type PoolSlice, type Species } from './world.ts';

/** Answer to a card. Ids are checked again when it arrives: the world has moved on meanwhile. */
export type CardAnswer =
  | { kind: 'weather'; dir: number }
  | { kind: 'watch'; id: number; other: number; trait: TraitName; reply: TraitName }
  | { kind: 'light'; id: number; to: number }
  | { kind: 'place'; at: number; name: string }
  | { kind: 'side'; trait: TraitName; dir: number };

interface Card { title: string; body: string; options: DecisionOption[]; default: number; input?: { value: string; maxLength: number } }

const CARD = 'pool.card';
const noticed = (s: PoolSlice) => s.epoch >= POOL.candidateEpoch;
const price = (s: PoolSlice, ctx: Ctx, amount: number) =>
  noticed(s) ? `+${(amount * touchFactor(ctx)).toFixed(1)} Contamination.` : 'Nobody down there can notice yet.';

function weather(s: PoolSlice, ctx: Ctx): Card | null {
  if (ctx.owned('pool.steady') > 0) return null;
  const w = ctx.rng.pick(WEATHER), step = Math.round(POOL.cards.weather * 100);
  return {
    title: w.title, body: fill(w.body, { p: s.biomes[homeBiome(s, ctx.rng.pick(s.species))]!.name }), default: 2,
    options: [
      { label: w.hard, hint: `Pressure +${step}. It was going to happen anyway: no fingerprint.`, action: 'card', arg: { kind: 'weather', dir: 1 } },
      { label: w.mild, hint: `Pressure -${step}. It was going to happen anyway: no fingerprint.`, action: 'card', arg: { kind: 'weather', dir: -1 } },
      { label: 'Do not have a preference' },
    ],
  };
}

/** The newest kind that has already made a life for itself. */
function naming(s: PoolSlice): Card | null {
  const sp = [...s.species].reverse().find((x) => s.age - x.born > 15 && popOf(x) > POOL.fading && x.parent !== null && !s.named.includes(x.id));
  if (!sp || s.named.length >= 3 || s.epoch >= POOL.languageEpoch) return null;
  s.named.push(sp.id);
  return {
    title: 'A kind without a history',
    body: `Something new lives in ${s.biomes[homeBiome(s, sp)]!.name}. The books would call it ${sp.name}. The books are not here.`,
    default: 1, input: { value: sp.name, maxLength: 26 },
    options: [{ label: 'Call it this', action: 'nameSpecies', useInput: true }, { label: 'Let the books have it' }],
  };
}

function rivals(s: PoolSlice, ctx: Ctx): Card | null {
  if (s.epoch < 1) return null;
  const homes = ctx.rng.shuffle(s.biomes.map((_, b) => b));
  for (const b of homes) {
    const [x, y] = s.species.filter((sp) => sp.pop[b]! > 0.06).sort((p, q) => q.pop[b]! - p.pop[b]!);
    if (!x || !y) continue;
    const r = ctx.rng.pick(RIVALRIES), words = { a: x.name, b: y.name, p: s.biomes[b]!.name };
    const cost = price(s, ctx, POOL.cards.watch);
    const watch = (sp: Species, other: Species, trait: TraitName, reply: TraitName): DecisionOption => ({
      label: `Watch ${sp.name}`, hint: `A stronger claim to be the Candidate. ${cost}`, action: 'card', arg: { kind: 'watch', id: sp.id, other: other.id, trait, reply },
    });
    return {
      title: r.title, body: fill(r.body, words), default: 2,
      options: [watch(x, y, r.first, r.second), watch(y, x, r.second, r.first), { label: 'Look at something else' }],
    };
  }
  return null;
}

function crossing(s: PoolSlice, ctx: Ctx): Card | null {
  if (s.epoch < 2) return null;
  const links = ctx.rng.shuffle([...s.links, ...s.bridges].flatMap(([a, b]) => [[a, b], [b, a]] as const));
  for (const [from, to] of links) {
    const sp = s.species.find((x) => x.pop[from]! > 0.1 && x.pop[to]! < POOL.occupied);
    if (!sp) continue;
    return {
      title: 'At the edge of somewhere',
      body: `Some of ${sp.name} have come to the edge of ${s.biomes[from]!.name} and are looking at ${s.biomes[to]!.name}. None of them has been there. None of them has turned back.`,
      default: 1,
      options: [
        { label: 'Leave a light on the far side', hint: `A few of them settle there. +${(POOL.cards.light * touchFactor(ctx)).toFixed(1)} Contamination.`, action: 'card', arg: { kind: 'light', id: sp.id, to } },
        { label: 'Let them make up their minds' },
      ],
    };
  }
  return null;
}

function naturalNames(s: PoolSlice, ctx: Ctx): Card | null {
  const c = candidateOf(s);
  if (!s.people || !c) return null;
  const lived = s.biomes.flatMap((_, b) => (c.pop[b]! > POOL.occupied ? [b] : []));
  if (!lived.length) return null;
  const at = ctx.rng.pick(lived), now = s.biomes[at]!.name;
  let other = nativeWord(ctx.rng, c.traits);
  for (let i = 0; i < 8 && s.biomes.some((b) => b.name === other); i++) other = nativeWord(ctx.rng, c.traits);
  if (s.biomes.some((b) => b.name === other)) return null;
  return {
    title: 'Two words for one place',
    body: `The old ones say ${now}. The young ones say ${other}. Both are certain. Only one will fit on the map, and somebody has left the pen near you.`,
    default: 0,
    options: [
      { label: now, hint: 'No fingerprint. It was one of them who thought of it.' },
      { label: other, hint: 'No fingerprint. It was one of them who thought of it.', action: 'card', arg: { kind: 'place', at, name: other } },
    ],
  };
}

function dispute(s: PoolSlice, ctx: Ctx): Card | null {
  const c = candidateOf(s);
  if (!s.people || !c) return null;
  const d = ctx.rng.pick(DISPUTES);
  const side = (label: string, dir: number, word: string): DecisionOption => ({
    label, hint: `The ${s.people!.name} become a little more ${word}. They would say they decided it.`, action: 'card', arg: { kind: 'side', trait: d.trait, dir },
  });
  return {
    title: d.title, body: fill(d.body, { n: s.people.name, p: s.biomes[homeBiome(s, c)]!.name }), default: 2,
    options: [side(d.high, 1, d.more), side(d.low, -1, d.less), { label: 'Listen, and say nothing' }],
  };
}

const MAKERS = { weather, naming, rivals, crossing, naturalNames, dispute };
type Maker = keyof typeof MAKERS;

/** Asks the player something small. The kind asked last is not asked again at once. */
export function tickCards(s: PoolSlice, dt: number, ctx: Ctx): void {
  s.cardIn -= dt;
  if (s.cardIn > 0 || !s.species.length || ctx.state.decisions.length) return;
  s.cardIn = ctx.rng.range(...POOL.cards.every);
  for (const k of ctx.rng.shuffle(Object.keys(MAKERS) as Maker[])) {
    if (k === s.cardWas) continue;
    const card = MAKERS[k](s, ctx);
    if (!card) continue;
    if (ctx.pushDecision({ id: CARD, timeout: POOL.cards.open, ...card })) s.cardWas = k;
    return;
  }
}

export function answerCard(s: PoolSlice, ctx: Ctx, a: CardAnswer): void {
  if (s.phase !== 'world') return;
  const { cards } = POOL;
  const nudge = (sp: Species | undefined, trait: TraitName, by: number) => {
    if (sp) sp.traits = { ...sp.traits, [trait]: clamp(sp.traits[trait] + by, -1, 1) };
  };
  switch (a.kind) {
    case 'weather': {
      const p = s.dials.pressure;
      p.set = clamp(p.set + a.dir * cards.weather, 0, 1);
      p.rate = Math.abs(p.set - p.now) / POOL.dials.ease;
      break;
    }
    case 'watch': {
      const sp = speciesById(s, a.id);
      if (!sp) return;
      sp.care = Math.min(POOL.careCap, sp.care + cards.care);
      nudge(sp, a.trait, cards.rivals);
      nudge(speciesById(s, a.other), a.reply, cards.rivals);
      if (noticed(s)) contaminate(s, ctx, 'pips', cards.watch, homeBiome(s, sp));
      break;
    }
    case 'light': {
      const sp = speciesById(s, a.id);
      if (!sp || !s.biomes[a.to]) return;
      sp.pop[a.to] = Math.max(sp.pop[a.to]!, cards.settlers);
      // It meets the new place half way, or the light would only have killed it.
      sp.optH = (sp.optH * 2 + s.biomes[a.to]!.heat) / 3;
      sp.optW = (sp.optW * 2 + s.biomes[a.to]!.moisture) / 3;
      contaminate(s, ctx, 'miracles', cards.light, a.to);
      ctx.log(`${sp.name} go toward the light. There is nothing under it but ground, which turns out to be enough.`);
      break;
    }
    case 'place':
      if (s.biomes[a.at]) s.biomes[a.at]!.name = a.name;
      break;
    case 'side':
      nudge(candidateOf(s), a.trait, a.dir * cards.trait);
      break;
  }
}

export function nameSpecies(s: PoolSlice, ctx: Ctx, text: string): void {
  const sp = speciesById(s, s.named.at(-1) ?? null), name = text.trim().slice(0, 26);
  if (!sp || !name || name === sp.name) return;
  ctx.log(`${sp.name} is ${name} now. It does not come when called. It would not have come to the other one either.`);
  sp.name = name;
}
