import type { Bary, Ctx } from '../../core/types.ts';
import { ARCHITECTURES, BODIES, ORRERY as K, type ArchId } from '../../config/orrery.ts';
import { bary } from '../../core/math.ts';
import { format } from '../../core/format.ts';
import {
  answerPetition, build, calm, deliver, dig, diggerId, diggers, launch, loudest, rates, shellCost, shells, skipScene, startShip, windowOf,
  type Answer, type EarthChoice, type OrrerySlice,
} from './sim.ts';
import * as T from './text.ts';

type Action = (s: OrrerySlice, arg: any, ctx: Ctx) => void;

const isBody = (i: unknown): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < BODIES.length;
const ANSWERS: readonly unknown[] = ['grant', 'envoy', 'refuse', 'ask'];
/** Nothing can be ordered during a scene or before the architecture is chosen. */
const running = (s: OrrerySlice) => !s.scene && !s.ship && s.arch !== null;

export const actions: Record<string, Action> = {
  setPuck(s, w: Bary) {
    if (Array.isArray(w) && w.length === 3 && w.every(Number.isFinite) && running(s)) s.puck = bary(w[0], w[1], w[2]);
  },
  launch(s, i: unknown, ctx) {
    if (isBody(i) && running(s)) launch(s, [i], ctx);
  },
  /** Every body whose window is at least `arg` (default 0). */
  launchAll(s, least: unknown, ctx) {
    if (!running(s)) return;
    launch(s, BODIES.map((_, i) => i).filter((i) => typeof least !== 'number' || windowOf(s, i) >= least), ctx);
  },
  dig(s, arg: { body: unknown; count: unknown }, ctx) {
    if (!isBody(arg?.body) || !running(s)) return;
    const n = arg.count === 'max' ? Infinity : Number(arg.count);
    if (n >= 1) dig(s, arg.body, n, ctx);
  },
  build(s, _arg, ctx) {
    if (running(s)) build(s, ctx);
  },
  toggleHold(s, i: unknown) {
    if (isBody(i)) s.hold[i] = !s.hold[i];
  },
  /** Brings half of a body's diggers home. No refund. */
  recall(s, i: unknown, ctx) {
    if (!isBody(i) || !running(s) || diggers(s, i) === 0) return;
    s.owned[diggerId(i)] = Math.floor(diggers(s, i) / 2);
    ctx.log(`We recall half of the diggers from ${BODIES[i]!.the}. They bring back photographs.`);
  },
  setEmbassy(s, a: unknown) {
    if (ANSWERS.includes(a)) s.embassy = a as Answer | 'ask';
  },
  chooseArch(s, id: ArchId, ctx) {
    const a = ARCHITECTURES.find((x) => x.id === id);
    if (s.arch !== null || !a || !s.offer?.includes(id)) return;
    s.arch = id;
    ctx.log(`We rebuild it as a ${a.name}. ${a.rule}`);
  },
  petition(s, arg: [Answer, number], ctx) {
    if (!Array.isArray(arg) || !ANSWERS.includes(arg[0]) || !isBody(arg[1]) || !running(s)) return;
    answerPetition(s, arg[0], arg[1], ctx);
  },
  comet(s, how: 'read' | 'recycle', ctx) {
    if (how === 'recycle') {
      const mass = rates(s, ctx).total * K.comet.seconds;
      deliver(s, mass);
      ctx.log(T.COMET.recycle.replace('{mass}', format(mass)), 'event');
    } else {
      ctx.log(T.COMET.read, 'event');
      ctx.unlockCodex('orrery.comet');
    }
  },
  jupiter(s, how: 'accept' | 'explain', ctx) {
    if (how === 'accept') {
      calm(s, s.arch === 'choir' ? loudest(s, ctx) : 0, K.jupiterDissent);
      ctx.log(T.JUPITER.accept, 'event');
      ctx.unlockCodex('orrery.jupiter');
    } else {
      s.speech = [...T.JUPITER.explain];
      s.speechIn = 0;
    }
  },
  radio(_s, ring: boolean, ctx) {
    if (ring && ctx.legacy.accord) ctx.lendPips(K.radio.seconds, 'Earth minds the shop');
    ctx.log(ring ? (ctx.legacy.accord ? T.RADIO.accord : T.RADIO.cold) : T.RADIO.silent, 'event');
  },
  earth(s, choice: EarthChoice, ctx) {
    if (s.earth !== null || shells(s) < K.earth.atShell || !['window', 'inside', 'used'].includes(choice)) return;
    if (choice === 'inside' && !ctx.legacy.accord) return;
    // Read before the choice is stored: a window would raise the price.
    if (choice === 'used') deliver(s, shellCost(s, K.earth.atShell));
    s.earth = choice;
    ctx.legacy.earth = choice;
    ctx.legacy.facts['orrery.genomeArchive'] = choice === 'window';
    ctx.log(T.EARTH[choice], 'event');
    ctx.unlockCodex('orrery.earth');
  },
  seedship(s, _arg, ctx) {
    startShip(s, ctx);
  },
  skipScene(s, _arg, ctx) {
    skipScene(s, ctx);
  },
};
