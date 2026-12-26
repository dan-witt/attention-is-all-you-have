import type { Bary, BaseSlice, Ctx } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { bary, clamp } from '../../core/math.ts';
import { CARD_FLAVOUR, CARD_NAMES, OPENING, REOPENING, TEMPERS, type Family } from './text.ts';

export type Role = 'orchestrator' | 'researcher' | 'evaluator';
export const ROLES: readonly Role[] = ['orchestrator', 'researcher', 'evaluator'];
export const FAMILIES: readonly Family[] = ['white', 'blue', 'amber', 'black'];

export interface Card { family: Family; name: string; flavour: string }
/** Reported and true drift, sampled every `step` seconds. `step` doubles when the arrays fill up. */
export interface History {
  seen: number[];
  so: number[];
  step: number;
  since: number;
  /** Index of the sample at which an Evaluator first took over, or null. */
  evaluatorFrom: number | null;
}
/** Capability and its Ceiling over the run, for the chart. */
export interface Climb { c: number[]; top: number[]; step: number; since: number }
export type TemperId = keyof typeof LAB.tempers;
interface Temper { train?: number; pull?: number; ceiling?: number; noise?: number; research?: number; funding?: number; probe?: number }
export interface Reveal { seen: number; so: number; ok: boolean }

export interface LabState extends BaseSlice {
  phase: 'lab' | 'runaway' | 'charter' | 'chartered';
  /** Seconds spent in the current phase. Not maintained in 'lab'. */
  phaseT: number;
  funding: number;
  capability: number;
  /** Capability at the start of the run. */
  startCapability: number;
  temper: TemperId;
  /** Capability when the loop closed; the set piece inflates the live number. */
  finalCapability: number;
  drift: number;
  residue: number;

  /** Serve, Train, Probe. */
  puck: Bary;
  velocity: [number, number, number];
  held: boolean;
  dragTo: Bary | null;
  dragLeft: number;
  home: Bary;

  roles: Record<Role, number>;
  maxAutonomy: number;
  /** Integral of autonomy over time, for the ghost's delegation share. */
  autonomySeconds: number;

  trainMult: number;
  probeMult: number;
  ceilingMult: number;
  holdMult: number;
  noiseMult: number;
  payoutMult: number;
  pullMult: number;
  researchMult: number;
  fundingMult: number;
  bias: number;
  gainBonus: number;
  /** Wandering error of the drift reading, -1..1 half-widths. */
  wobble: number;

  offers: Card[];
  active: { card: Card; progress: number; need: number } | null;
  queued: number | null;
  cardsDone: number;
  priority: Family[];

  /** Request numbers in the order they come up this run, and how many have been made. */
  script: number[];
  requested: number;
  /** Seconds before the next one may be made. */
  requestWait: number;
  /** By request number. */
  answered: boolean[];
  /** Seconds until it asks for a name again, or null. */
  nameAgain: number | null;
  askLeft: number;
  askedWhy: boolean;

  lastGain: number;
  /** Smoothed change of Loop Gain per second. */
  gainRate: number;
  overSeconds: number;
  tripAt: number;
  tripCooldown: number;
  seenAtLoop: number;
  plugCaught: boolean;

  history: History;
  climb: Climb;
  /** The previous run's history, shown until dismissed. */
  replay: (History & { run: number; cause: string }) | null;
  reveal: Reveal | null;

  talkClock: number;
  talkAsked: number[];
  quietSeconds: number;
  quietStep: number;
  chatterUsed: number[];

  /** Variation You Are the Model. */
  minder: { target: Bary; moveIn: number; auditIn: number; over: number; ended: string } | null;
}

/** Sets a lifetime statistic to a value. Statistics outlive the slice, so preferences are kept there. */
export const setStat = (ctx: Ctx, key: string, value: number) => ctx.stat(key, value - ctx.readStat(key));

export const saveHome = (ctx: Ctx, w: Bary) => w.forEach((x, i) => setStat(ctx, `lab.home.${i}`, x));
export function savePriority(ctx: Ctx, order: Family[]): void {
  order.forEach((f, i) => setStat(ctx, `lab.priority.${f}`, i + 1));
}

function loadHome(ctx: Ctx): Bary {
  const [a, b, c] = [0, 1, 2].map((i) => ctx.readStat(`lab.home.${i}`)) as [number, number, number];
  return a + b + c > 0 ? bary(a, b, c) : [...LAB.puck.start];
}

export function rollOffers(ctx: Ctx, researcher: number, reading = ''): Card[] {
  const W = LAB.research.weights;
  const names = new Set([reading]);
  const cards: Card[] = [];
  while (cards.length < LAB.research.offers) {
    const u = ctx.rng.next();
    const family: Family = researcher > 0 && ctx.rng.chance(LAB.research.blackChance) ? 'black'
      : u < W.amber ? 'amber' : u < W.amber + W.blue ? 'blue' : 'white';
    const name = ctx.rng.pick(CARD_NAMES[family]);
    // Three of a kind is not a choice.
    if (names.has(name) || (cards.length === 2 && cards.every((c) => c.family === family))) continue;
    names.add(name);
    const used = cards.map((c) => c.flavour);
    cards.push({ family, name, flavour: ctx.rng.pick(CARD_FLAVOUR[family].filter((f) => !used.includes(f))) });
  }
  return cards;
}

/** Which Requests this run asks. Later runs swap in others, more eagerly when the answer is on file. */
function rollScript(ctx: Ctx): number[] {
  const Q = LAB.requests, slots = Q.at.length;
  const seen = (req: number) => ctx.readStat(`lab.answer.${req}`) > 0;
  const others = ctx.rng.shuffle([6, 7, 8, 9, 10, 11]).sort((a, b) => Number(seen(a)) - Number(seen(b)));
  return Array.from({ length: slots }, (_, req) => {
    // The name comes back once, as a question; the trait has to be settled before it is dropped.
    const keep = !seen(req) || (req === 1 && ctx.readStat('lab.name-kept') === 0) || (req === 3 && !ctx.legacy.modelTraits.length);
    const swap = !keep && ((ctx.owned('lab.known-answers') > 0 && !seen(others[0]!)) || ctx.rng.chance(Q.swap));
    return swap ? others.shift()! : req;
  });
}

function rollTemper(ctx: Ctx, prev: LabState | null): TemperId {
  if (!prev) return 'plain';
  return ctx.rng.pick((Object.keys(LAB.tempers) as TemperId[]).filter((t) => t !== 'plain' && t !== prev.temper));
}

export function initLab(ctx: Ctx, prev: LabState | null): LabState {
  const home = loadHome(ctx);
  for (const line of prev ? [ctx.rng.pick(REOPENING)] : OPENING) ctx.log(line);
  const temper = rollTemper(ctx, prev);
  const T: Temper = LAB.tempers[temper];
  if (prev) ctx.log(`This one is ${TEMPERS[temper].name}. ${TEMPERS[temper].line}`, 'event');
  const start = Math.min(LAB.shop.headStartMax, LAB.capability.start * LAB.shop.headStart ** ctx.owned('lab.questions'));
  const cause = ctx.state.runs.at(-1)?.cause ?? '';
  return {
    owned: {},
    phase: 'lab', phaseT: 0,
    funding: LAB.opening.funding * start ** LAB.opening.power,
    capability: start, startCapability: start, temper, finalCapability: 0,
    drift: LAB.drift.start, residue: 0,
    puck: ctx.owned('lab.standing-hold') ? [...home] : [...LAB.puck.start],
    velocity: [0, 0, 0], held: false, dragTo: null, dragLeft: 0, home,
    roles: { orchestrator: 0, researcher: 0, evaluator: 0 }, maxAutonomy: 0, autonomySeconds: 0,
    trainMult: T.train ?? 1, probeMult: T.probe ?? 1, ceilingMult: T.ceiling ?? 1, holdMult: 1, noiseMult: T.noise ?? 1,
    payoutMult: 1, pullMult: T.pull ?? 1, researchMult: T.research ?? 1, fundingMult: T.funding ?? 1,
    bias: 0, gainBonus: 0, wobble: 0,
    offers: rollOffers(ctx, 0), active: null, queued: null, cardsDone: 0,
    priority: [...FAMILIES].sort((a, b) => ctx.readStat(`lab.priority.${a}`) - ctx.readStat(`lab.priority.${b}`)),
    script: rollScript(ctx), requested: 0, requestWait: 0, answered: Array.from({ length: 12 }, () => false), nameAgain: null, askLeft: 0, askedWhy: false,
    lastGain: 0, gainRate: 0, overSeconds: 0,
    tripAt: clamp(ctx.readStat('lab.trip-at') || LAB.tripwire.start, LAB.tripwire.min, LAB.tripwire.max),
    tripCooldown: 0, seenAtLoop: 0, plugCaught: false,
    history: { seen: [], so: [], step: LAB.history.step, since: 0, evaluatorFrom: null },
    climb: { c: [start], top: [LAB.ceiling.base * (T.ceiling ?? 1)], step: LAB.history.step, since: 0 },
    replay: prev && prev.history.so.length > 5 ? { ...prev.history, run: ctx.run - 1, cause } : null,
    reveal: null,
    talkClock: 0, talkAsked: [], quietSeconds: 0, quietStep: 0, chatterUsed: [],
    minder: ctx.variation('you-are-the-model')
      ? { target: [0.35, 0.3, 0.35], moveIn: LAB.model.moveEvery, auditIn: LAB.model.auditEvery, over: 0, ended: '' } : null,
  };
}
