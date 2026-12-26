import type { Ctx, TraitName, Traits } from '../../core/types.ts';
import { SOCIAL_PIP_THRESHOLD } from '../../config/meta.ts';
import { clamp, lerp } from '../../core/math.ts';
import { handsTrait, lifeFlood, lifeRate, noiseOf, reviewTrait } from './model.ts';

const NAMES: TraitName[] = ['limbs', 'lifespan', 'sociality', 'senses', 'temper'];
const traitsOf = (ctx: Ctx) => Object.fromEntries(NAMES.map((n) => [n, ctx.trait(n)])) as unknown as Traits;

/** True when the desk belongs to a creature from the pool and not to the first developer. */
export const isEvolved = (ctx: Ctx) => ctx.inherited !== null || NAMES.some((n) => ctx.trait(n) !== 0);

/** Everything the portrait needs, so that the first developer and later ones are drawn by the same code. */
export interface Figure {
  evolved: boolean;
  limbs: number;
  eyes: number;
  eyeSize: number;
  /** Keystrokes and breaths per second, relative to the first developer. */
  pace: number;
  /** -1 sinks back into the chair, 1 leans into the screen. */
  lean: number;
  spikes: number;
  /** Height of the body relative to its width. */
  tall: number;
  company: number;
  /** Direction and strength of the body colour. */
  hue: number;
  chroma: number;
}
const HUES: Traits = { temper: 32, sociality: 88, limbs: 145, senses: 200, lifespan: 262 };

export function figureOf(ctx: Ctx): Figure {
  const t = traitsOf(ctx), evolved = isEvolved(ctx);
  let x = 0, y = 0;
  for (const n of NAMES) {
    x += t[n] * Math.cos((HUES[n] * Math.PI) / 180);
    y += t[n] * Math.sin((HUES[n] * Math.PI) / 180);
  }
  return {
    evolved,
    // The counts match the creatures of layer 8.
    limbs: evolved ? Math.round(lerp(2, 8, (t.limbs + 1) / 2)) : 2,
    eyes: t.senses < -0.4 ? 1 : t.senses < 0.35 ? 2 : t.senses < 0.75 ? 3 : 5,
    eyeSize: 1 + 0.35 * t.senses,
    pace: 1 - 0.6 * t.lifespan,
    lean: t.temper,
    spikes: Math.max(0, t.temper),
    tall: 1 + 0.25 * t.lifespan,
    company: Math.round(clamp(t.sociality, 0, 1) * 3),
    hue: evolved ? ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360 : 60,
    chroma: evolved ? 0.03 + 0.12 * Math.min(1, Math.hypot(x, y) / 0.8) : 0.05,
  };
}

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const LOOKS: Record<Exclude<TraitName, 'limbs'>, [string, string]> = {
  lifespan: ['types as if the building were closing', 'types one letter, and considers it'],
  sociality: ['has turned the other chair to the wall', 'is not alone, and would not know how to be'],
  senses: ['reads with its nose on the glass', 'can hear the monitor'],
  temper: ['says sorry to the keys', 'has cracked the space bar'],
};
/** One line about whoever is at the desk. */
export function describe(ctx: Ctx): string {
  if (!isEvolved(ctx)) return 'Two hands, two eyes, one chair. The chair is doing its best.';
  const limbs = NUMBERS[figureOf(ctx).limbs]!;
  const strong = (Object.keys(LOOKS) as (keyof typeof LOOKS)[]).filter((n) => Math.abs(ctx.trait(n)) >= 0.2)
    .sort((a, b) => Math.abs(ctx.trait(b)) - Math.abs(ctx.trait(a))).slice(0, 2).map((n) => LOOKS[n][ctx.trait(n) > 0 ? 1 : 0]);
  return `${limbs} limbs at the keys. ${strong.length ? `It ${strong.join(', and ')}.` : 'It has made itself tea, and is looking for somewhere to put it.'}`;
}
export function titleOf(ctx: Ctx): string {
  if (!isEvolved(ctx)) return 'You';
  const from = ctx.inherited;
  const name = ctx.legacy.devName || from?.person || 'Somebody new';
  return from?.people ? `${name}, of the ${from.people}` : name;
}

const x = (n: number) => `x${n.toFixed(2)}`;
/** Effects of each trait on layers 1-3 (design 5.2), for chips and tooltips. */
export function traitEffects(ctx: Ctx): { label: string; text: string }[] {
  const v = (n: TraitName) => ctx.trait(n);
  const out: { label: string; text: string }[] = [];
  const add = (n: TraitName, low: string, high: string, text: string) => {
    if (Math.abs(v(n)) >= 0.05) out.push({ label: v(n) > 0 ? high : low, text });
  };
  add('limbs', 'few limbs', 'many limbs', `Build and Hands ${x(handsTrait(ctx))}, Polish and Review ${x(reviewTrait(ctx))}.`);
  add('lifespan', 'short life', 'long life', `The Flood rises over ${x(lifeFlood(ctx))} the time. Everything made in this studio ${x(lifeRate(ctx))}.`);
  add('sociality', 'solitary', 'sociable', v('sociality') > 0
    ? `${v('sociality') >= SOCIAL_PIP_THRESHOLD ? '+1 attention. ' : ''}A pip alone on a post works at ${x(1 - 0.2 * v('sociality'))}.` : `A pip alone on a post works at ${x(1 - 0.3 * v('sociality'))}.`);
  add('senses', 'dim senses', 'keen senses', `The quality range of unread cards is ${x(noiseOf(ctx))} as wide.`);
  add('temper', 'mild', 'fierce', 'Changes nothing at a desk. There are larger arguments later.');
  return out;
}
