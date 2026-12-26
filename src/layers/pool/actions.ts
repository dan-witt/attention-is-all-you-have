import type { Ctx, TraitName } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { clamp } from '../../core/math.ts';
import { buyCopy } from './desk.ts';
import { answerCard, nameSpecies, type CardAnswer } from './moments.ts';
import { letGo, moveDial, setCandidate } from './sim.ts';
import { TRAIT_TEXT } from './text.ts';
import {
  candidateOf, contaminate, fadingSpecies, homeBiome, isTrait, setPhase, spare, speciesById,
  type DialName, type PoolSlice, type Species,
} from './world.ts';

export type Miracle = keyof typeof POOL.miracles;

export function bridgeOptions(s: PoolSlice): [number, number][] {
  const has = new Set([...s.links, ...s.bridges].map(([a, b]) => a * 100 + b));
  const out: [number, number][] = [];
  for (let a = 0; a < s.biomes.length; a++) {
    for (let b = a + 1; b < s.biomes.length; b++) if (!has.has(a * 100 + b)) out.push([a, b]);
  }
  return out;
}

export function spareTarget(s: PoolSlice, id?: number): Species | null {
  if (s.phase === 'extinct') return s.lost;
  const asked = id === undefined ? undefined : speciesById(s, id);
  return asked && asked.pop.reduce((a, b) => a + b, 0) < POOL.fading ? asked : fadingSpecies(s);
}

/** Why a miracle cannot happen now, or null. The view shows the reason in the tooltip. */
export function miracleBlocked(s: PoolSlice, m: Miracle): string | null {
  if (m === 'spare') return spareTarget(s) ? null : 'Nothing is close to disappearing.';
  if (s.phase !== 'world') return 'Not now.';
  if (m === 'comet') return s.comet > 0 ? 'The dust has not settled.' : null;
  if (m === 'bridge') return bridgeOptions(s).length ? null : 'Everything already touches everything.';
  if (m === 'dream') return s.epoch < POOL.languageEpoch || !candidateOf(s) ? 'Nobody down there dreams in words yet.' : null;
  return s.prayer ? null : 'Nobody is asking.';
}

function perform(s: PoolSlice, ctx: Ctx, m: Miracle, biome: number | null): void {
  contaminate(s, ctx, 'miracles', POOL.miracles[m].cost, biome);
  s.marks.push({ age: s.age, kind: m });
  if (s.marks.length > 40) s.marks.shift();
  ctx.stat('pool.miracles');
  ctx.stat('beats');
  if (ctx.challenge('pool.no-miracles')) ctx.breakChallenge();
}

export const actions: Record<string, (s: PoolSlice, arg: any, ctx: Ctx) => void> = {
  dial(s, arg: { dial: DialName; value: number }, ctx) {
    if (s.phase === 'world' && arg && Object.hasOwn(s.dials, arg.dial) && Number.isFinite(arg.value)) {
      moveDial(s, ctx, arg.dial, arg.value);
    }
  },
  candidate(s, id: number, ctx) {
    const fallback = s.species[0]?.id;
    const target = speciesById(s, id) ? id : fallback;
    if (target !== undefined) setCandidate(s, ctx, target);
  },
  card(s, a: CardAnswer, ctx) {
    if (a) answerCard(s, ctx, a);
  },
  nameSpecies(s, text: unknown, ctx) {
    if (typeof text === 'string') nameSpecies(s, ctx, text);
  },
  comet(s, _arg, ctx) {
    if (miracleBlocked(s, 'comet')) return;
    const { kill, seconds, pressure } = POOL.miracles.comet;
    for (const sp of s.species) sp.pop = sp.pop.map((p) => p * (1 - kill));
    s.comet = seconds;
    const p = s.dials.pressure;
    p.set = clamp(p.set + pressure, 0, 1);
    p.now = clamp(p.now + pressure, 0, 1);
    perform(s, ctx, 'comet', ctx.rng.int(0, s.biomes.length - 1));
    ctx.log('You push a small mountain, very gently. Afterwards there is a great deal of room.');
  },
  bridge(s, arg: { a: number; b: number } | undefined, ctx) {
    if (miracleBlocked(s, 'bridge')) return;
    const free = bridgeOptions(s);
    const lived = (b: number) => s.species.reduce((n, sp) => n + sp.pop[b]!, 0) / s.biomes[b]!.cap;
    // Without a choice of ends, join the fullest place to the emptiest.
    const pair = arg
      ? free.find(([a, b]) => (a === arg.a && b === arg.b) || (a === arg.b && b === arg.a))
      : [...free].sort((x, y) => Math.abs(lived(y[0]) - lived(y[1])) - Math.abs(lived(x[0]) - lived(x[1])))[0];
    if (!pair) return;
    const [a, b] = pair;
    s.bridges.push(pair);
    for (const sp of s.species) {
      const x = sp.pop[a]!, y = sp.pop[b]!, k = POOL.miracles.bridge.exchange;
      sp.pop[a] = x * (1 - k) + y * k;
      sp.pop[b] = y * (1 - k) + x * k;
    }
    perform(s, ctx, 'bridge', a);
    ctx.log(`The sea steps back between ${s.biomes[a]!.name} and ${s.biomes[b]!.name}. Somebody walks across, not looking surprised.`);
  },
  spare(s, id: number | undefined, ctx) {
    const sp = spareTarget(s, id);
    if (!sp) return;
    if (s.phase === 'extinct') {
      s.dead = s.dead.filter((d) => d.id !== sp.id);
      s.species.push(sp);
      setPhase(s, ctx, 'world');
    }
    const at = spare(s, sp);
    perform(s, ctx, 'spare', at);
    ctx.log(`The last few ${sp.name} wake up somewhere kinder. They do not look into it.`);
  },
  dream(s, arg: { trait: TraitName; dir: number }, ctx) {
    const sp = candidateOf(s);
    if (miracleBlocked(s, 'dream') || !sp || !arg || !isTrait(arg.trait)) return;
    const dir = arg.dir < 0 ? -1 : 1;
    if (sp.traits[arg.trait] * dir >= 1) return;
    sp.traits = { ...sp.traits, [arg.trait]: clamp(sp.traits[arg.trait] + dir * POOL.miracles.dream.step, -1, 1) };
    perform(s, ctx, 'dream', homeBiome(s, sp));
    const word = TRAIT_TEXT[arg.trait][dir > 0 ? 'high' : 'low'];
    ctx.log(ctx.rng.pick([
      `All of them dream the same dream, about someone ${word}. Their children are a little more so.`,
      `In the morning nobody mentions the dream. All day they are a little kinder to whoever is most ${word}.`,
      `One night, everybody is ${word}. They wake up, and it has not entirely worn off.`,
    ]));
  },
  answer(s, _arg, ctx) {
    if (miracleBlocked(s, 'answer') || !s.prayer) return;
    const { place } = s.prayer;
    s.prayer = null;
    s.omega *= 1 + POOL.miracles.answer.omega;
    perform(s, ctx, 'answer', place);
    ctx.log(ctx.rng.pick([
      'You see to it. They tell everyone. That is the difficulty with seeing to it.',
      'It is done before they have finished asking. They stay on their knees a while, working out what that means.',
      'You answer. By evening there is a small building on the spot.',
    ]));
  },
  skip(s, _arg, ctx) {
    if (['temple', 'descent', 'extinct'].includes(s.phase) && ctx.readStat(`pool.seen.${s.phase}`) > 1) s.t = 1e4;
  },
  buyCopy(s, arg: { review?: unknown } | undefined, ctx) {
    if (s.phase !== 'desk' && s.phase !== 'offer') return;
    if (buyCopy(s, ctx, typeof arg?.review === 'string' ? arg.review : '')) contaminate(s, ctx, 'miracles', POOL.desk.copy.cost);
  },
  lookAway(s, _arg, ctx) {
    if (s.phase !== 'offer') return;
    ctx.clearDecisions();
    setPhase(s, ctx, 'leaving');
  },
  letGo(s, post: unknown, ctx) {
    letGo(s, ctx, typeof post === 'string' ? post : null);
  },
};
