import type { BaseSlice, Bary, Ctx, FailInfo } from '../../core/types.ts';
import { ARCHITECTURES, BODIES, EARTH_ORBIT, JUPITER, LUNA, MARS, MERCURY, ORRERY as K, type ArchId } from '../../config/orrery.ts';
import { clamp, clamp01 } from '../../core/math.ts';
import { format } from '../../core/format.ts';
import * as T from './text.ts';

const TAU = Math.PI * 2;

/** A puck position on its way to the outer system. */
export interface Command { left: number; total: number; w: Bary }
export interface Flight {
  id: number;
  body: number;
  mass: number;
  /** Seconds since launch, and total. */
  t: number;
  total: number;
  /** `clock` at launch, from which the view derives the geometry. */
  at: number;
  window: number;
  convoy: number;
  size: number;
}
export type Answer = 'grant' | 'envoy' | 'refuse';
export type EarthChoice = 'window' | 'inside' | 'used';
export type EventId = 'comet' | 'flare' | 'jupiter' | 'radio' | 'remark';

export interface OrrerySlice extends BaseSlice {
  mass: number;
  /** Mass received this run. */
  total: number;
  clock: number;
  arch: ArchId | null;
  offer: [ArchId, ArchId] | null;
  puck: Bary;
  /** What the outer system believes the puck to be. */
  shadow: Bary;
  sent: Bary;
  sinceSent: number;
  commands: Command[];
  buffers: number[];
  flights: Flight[];
  nextFlight: number;
  convoy: { id: number; age: number; size: number };
  bestConvoy: number;
  dissent: number;
  /** Per body, used by Choir only. */
  bodyDissent: number[];
  petitioned: boolean[];
  autonomous: boolean[];
  /** Seconds of spite left per body. */
  spite: number[];
  /** `clock` when a body left or was lost, -1 while it is present. */
  goneAt: number[];
  lost: boolean[];
  /** Bodies Seed Pattern leaves alone. */
  hold: boolean[];
  dug: boolean[];
  hinted: Record<string, boolean>;
  embassy: Answer | 'ask';
  flare: number;
  /** `clock` of the last comet, for the view. -1000 when there was none. */
  cometAt: number;
  eventIn: number;
  lastEvent: EventId | '';
  jupiterNamed: boolean;
  /** Lines still to be spoken, one every few seconds. */
  speech: string[];
  speechIn: number;
  earth: EarthChoice | null;
  shellAt: number;
  /** Seconds left of the delay before the first failure. -1 until it starts. */
  grace: number;
  scene: { t: number; total: number; said: number } | null;
  ship: { t: number; total: number; said: number } | null;
  /** Diggers beyond Mars were present after shell 6 (Hermitage). */
  farDiggers: boolean;
}

export const SHELL = 'orrery.shell';
export const COLLECTOR = 'orrery.collector';
export const TIMER = 'orrery.timer';
export const FOREMAN = 'orrery.foreman';
export const BIND = 'orrery.bind';
const DIGGERS = BODIES.map((_, i) => `orrery.digger.${i}`);
const POSTS = BODIES.map((_, i) => `orrery.body.${i}`);
export const diggerId = (i: number) => DIGGERS[i]!;
export const bodyPost = (i: number) => POSTS[i]!;

export const shells = (s: OrrerySlice) => s.owned[SHELL] ?? 0;
export const diggers = (s: OrrerySlice, i: number) => s.owned[DIGGERS[i]!] ?? 0;
export const collectors = (s: OrrerySlice) => s.owned[COLLECTOR] ?? 0;

export function isOpen(s: OrrerySlice, i: number, ctx?: Ctx): boolean {
  if (s.goneAt[i]! >= 0) return false;
  if (s.arch === 'hermit' && i > MARS) return false;
  const early = ctx?.variation('red-giant') ? 1 : 0;
  return shells(s) >= BODIES[i]!.opensAt - early;
}

/** Multiplier on every light-lag, from the Constant of Nature and the Long Lag challenge. */
export const lagScale = (ctx: Ctx) => ctx.constant('lag') * (ctx.challenge('orrery.long-lag') ? K.longLag : 1);
export const lagOf = (i: number, ctx: Ctx) => BODIES[i]!.lag * lagScale(ctx);

/** Seconds before the outer system hears a change of the puck. */
export function commandDelay(s: OrrerySlice, ctx: Ctx): number {
  let max = 0;
  for (let i = 0; i < BODIES.length; i++) if (diggers(s, i) > 0) max = Math.max(max, BODIES[i]!.lag);
  return K.lagBase + max * lagScale(ctx);
}

export const bodyAngle = (i: number, clock: number) => BODIES[i]!.phase + (TAU * clock) / BODIES[i]!.period;
export const earthAngle = (clock: number) => EARTH_ORBIT.phase + (TAU * clock) / EARTH_ORBIT.period;
/** Angle seen from the Sun. Luna's is Earth's. */
const launchAngle = (i: number, clock: number) => (i === LUNA ? earthAngle(clock) : bodyAngle(i, clock));
export const gatePeriod = (s: OrrerySlice) => K.window.gatePeriod / (s.arch === 'rosette' ? K.rosette.gateSpeed : 1);
export const gateAngle = (s: OrrerySlice, clock: number) => K.window.gatePhase - (TAU * clock) / gatePeriod(s);
export const windowRange = (s: OrrerySlice) => (s.arch === 'rosette' ? K.rosette.range : K.window.range);
/** Launch window of a body right now: 0.7 to 1.3, wider for Rosette. */
export const windowOf = (s: OrrerySlice, i: number, clock = s.clock) =>
  1 + windowRange(s) * Math.cos(launchAngle(i, clock) - gateAngle(s, clock));

const puckFactor = (w: number) => K.puck.floor + K.puck.slope * w;
/** Bodies beyond Mars act on the shadow. */
export const beliefOf = (s: OrrerySlice, i: number): Bary => (i > MARS ? s.shadow : s.puck);

export interface Rates {
  industry: number;
  energy: number;
  need: number;
  /** Share of diggers that have power, 0..1. */
  power: number;
  /** Mass per second dug at each body, before window and overflow. */
  bodies: number[];
  /** Without the temporary stop of a flare. Sizes the buffer. */
  steady: number[];
  /** Direct income from the inner works. */
  base: number;
  total: number;
}

export function rates(s: OrrerySlice, ctx: Ctx): Rates {
  const industry = K.baseOutput * K.industry.effect ** ctx.owned('orrery.industry') * K.industryPerShell ** shells(s) * ctx.bonus;
  const lens = s.arch === 'lens';
  const energy = K.baseEnergy + collectors(s) * (lens ? K.lens.collector : K.collector.energy) * puckFactor(s.puck[1]);
  let count = 0;
  for (let i = 0; i < BODIES.length; i++) count += diggers(s, i);
  const need = count * (lens ? K.lens.digger : K.digger.energy);
  const power = need > 0 ? Math.min(1, energy / need) : 1;
  const steady = BODIES.map((b, i) => {
    const n = diggers(s, i);
    if (n === 0) return 0;
    return industry * n * b.richness * power * puckFactor(beliefOf(s, i)[0])
      * (1 + K.pipYield * ctx.pipPower(POSTS[i]!))
      * (s.autonomous[i] ? K.grant.yield : 1) * (s.spite[i]! > 0 ? K.refuse.yield : 1)
      * (s.arch === 'hermit' ? K.hermit.yield : lens ? K.lens.yield : 1);
  });
  const bodies = s.flare > 0 ? steady.map((r, i) => (i === MERCURY ? 0 : r)) : steady;
  return { industry, energy, need, power, bodies, steady, base: industry, total: industry + bodies.reduce((a, b) => a + b, 0) };
}

export function relay(s: OrrerySlice, ctx: Ctx): number {
  return (1 + K.relay.effect * ctx.owned('orrery.relay')) * (1 + s.shadow[2]) * (1 + K.dissent.pipOnBind * ctx.pipPower(BIND));
}

/** Dissent per second caused by one body, before decay. */
export function bodyPull(s: OrrerySlice, i: number, ctx: Ctx): number {
  const n = diggers(s, i);
  if (n === 0) return 0;
  return K.dissent.perLag * n * lagOf(i, ctx) * (1 + s.clock / K.dissent.habit) * K.dissent.pipOnBody ** ctx.pipPower(POSTS[i]!)
    * (1 + K.temper.dissent * Math.max(0, ctx.trait('temper'))) * (s.arch === 'hermit' ? K.hermit.dissent : 1) / relay(s, ctx);
}

/** At twelve shells there is nowhere left to go. */
const settled = (s: OrrerySlice) => shells(s) >= K.shells;

export function dissentRate(s: OrrerySlice, ctx: Ctx): number {
  if (settled(s)) return -1;
  let pull = 0;
  for (let i = 0; i < BODIES.length; i++) pull += bodyPull(s, i, ctx);
  return pull - K.dissent.decay;
}
export const choirRate = (s: OrrerySlice, i: number, ctx: Ctx) =>
  settled(s) ? -1 : bodyPull(s, i, ctx) * K.dissent.choirGain - K.dissent.choirDecay;

const goneCount = (s: OrrerySlice) => s.goneAt.reduce((n, at, i) => n + (at >= 0 && !s.lost[i] ? 1 : 0), 0);
export const departed = goneCount;

export function forecast(s: OrrerySlice, ctx: Ctx): FailInfo | null {
  const label = 'Secession';
  const info = (eta: number) => ({ cause: 'secession', label, eta });
  if (s.scene) return info(s.scene.total - s.scene.t);
  if (s.ship || s.arch === null) return null;
  const wait = s.grace >= 0 ? s.grace : ctx.failDelay;
  const eta = (level: number, rate: number) => (rate > 0 ? (K.dissent.max - level) / rate : Infinity);
  let when: number;
  if (s.arch === 'choir') {
    const etas = BODIES.map((_, i) => (isOpen(s, i, ctx) ? eta(s.bodyDissent[i]!, choirRate(s, i, ctx)) : Infinity)).sort((a, b) => a - b);
    when = etas[Math.max(0, K.dissent.choirLimit - goneCount(s) - 1)] ?? Infinity;
  } else when = eta(s.dissent, dissentRate(s, ctx));
  return Number.isFinite(when) ? info(Math.max(when + wait, 0) + K.secessionSeconds) : null;
}

export const shellCost = (s: OrrerySlice, n: number) =>
  K.shell.base * K.shell.growth ** n * (K.shell.early[n] ?? 1)
  * (s.arch === 'lattice' && s.offer ? K.lattice.shellCost : 1)
  * (s.earth === 'window' ? K.earth.windowCost : 1)
  * (s.arch === 'hermit' && n >= K.hermit.lateFrom ? K.hermit.lateCost : 1);
export const diggerCost = (s: OrrerySlice, i: number, n: number) =>
  K.digger.base * BODIES[i]!.richness * (1 + K.digger.perIndex * i) * K.digger.growth ** n * K.costPerShell ** shells(s);
export const collectorCost = (s: OrrerySlice, n: number) =>
  K.collector.base * K.collector.growth ** n * K.costPerShell ** shells(s);

function drawOffer(ctx: Ctx, last: [ArchId, ArchId] | null): [ArchId, ArchId] {
  const pairs: [ArchId, ArchId][] = [];
  ARCHITECTURES.forEach((a, i) => ARCHITECTURES.slice(i + 1).forEach((b) => {
    if (!last || !(last.includes(a.id) && last.includes(b.id))) pairs.push([a.id, b.id]);
  }));
  return ctx.rng.pick(pairs);
}

export function init(ctx: Ctx, prev: OrrerySlice | null): OrrerySlice {
  const h = ctx.owned('orrery.skeleton') > 0 ? 1 : 0;
  const again = ctx.resets() > 0;
  const none = () => BODIES.map(() => 0);
  const no = () => BODIES.map(() => false);
  const puck: Bary = prev ? [...prev.puck] : [...K.puck.start];
  ctx.legacy.sun = 1 - h / K.shells;
  ctx.legacy.earth = null;
  ctx.legacy.facts['orrery.genomeArchive'] = false;
  ctx.log(again ? T.OPENING_AGAIN[ctx.resets() % T.OPENING_AGAIN.length]! : T.OPENING);
  if (h) ctx.log(T.SKELETON);
  return {
    owned: h ? { [SHELL]: h } : {},
    mass: K.startMass * K.costPerShell ** h, total: 0, clock: 0,
    arch: again ? null : 'lattice', offer: again ? drawOffer(ctx, prev?.offer ?? null) : null,
    puck, shadow: [...puck], sent: [...puck], sinceSent: 0, commands: [],
    buffers: none(), flights: [], nextFlight: 1, convoy: { id: 0, age: 1000, size: 0 }, bestConvoy: 0,
    dissent: 0, bodyDissent: none(), petitioned: K.petitions.map(() => false), autonomous: no(), spite: none(),
    goneAt: BODIES.map(() => -1), lost: no(), hold: prev ? [...prev.hold] : no(), dug: no(), hinted: prev ? { ...prev.hinted } : {},
    embassy: prev?.embassy ?? 'envoy',
    flare: 0, cometAt: -1000, eventIn: K.events.first, lastEvent: '', jupiterNamed: false, speech: [], speechIn: 0,
    earth: null, shellAt: -1000, grace: -1, scene: null, ship: null, farDiggers: false,
  };
}

const sceneLength = (ctx: Ctx, full: number) => (ctx.state.settings.skipSetPieces ? K.skippedSceneSeconds : full);

export function deliver(s: OrrerySlice, amount: number): void {
  s.mass += amount;
  s.total += amount;
}

/** Throws the buffers of the given bodies. Returns how many left. */
export function launch(s: OrrerySlice, bodies: readonly number[], ctx: Ctx, r = rates(s, ctx), minimum: number = K.buffer.minLaunch): number {
  let n = 0;
  for (const i of bodies) {
    const mass = s.buffers[i]!;
    if (mass <= 0 || s.goneAt[i]! >= 0 || mass < r.steady[i]! * K.buffer.seconds * minimum) continue;
    if (s.convoy.age > K.convoy.seconds) s.convoy = { id: s.nextFlight, age: 0, size: 0 };
    // A body adds to a convoy once, so repeated launches of one buffer do not count.
    const joined = s.flights.some((f) => f.convoy === s.convoy.id && f.body === i);
    if (!joined) s.convoy.size++;
    const window = windowOf(s, i);
    s.flights.push({
      id: s.nextFlight++, body: i, mass, t: 0, total: BODIES[i]!.flight, at: s.clock, window, convoy: s.convoy.id, size: 0,
    });
    s.buffers[i] = 0;
    n++;
  }
  if (n === 0) return 0;
  for (const f of s.flights) if (f.convoy === s.convoy.id) f.size = s.convoy.size;
  s.bestConvoy = Math.max(s.bestConvoy, s.convoy.size);
  ctx.stat('orrery.launches', n);
  return n;
}

export const flightValue = (s: OrrerySlice, f: Flight, ctx: Ctx) =>
  f.mass * f.window * (f.size > 1 ? 1 + K.convoy.perBody * f.size : 1) * (s.flare > 0 ? K.flare.launch : 1)
  * (1 + K.temper.launch * Math.max(0, ctx.trait('temper')));

function tickMass(s: OrrerySlice, dt: number, ctx: Ctx, r: Rates): void {
  deliver(s, r.base * dt);
  for (let i = 0; i < BODIES.length; i++) {
    if (s.goneAt[i]! >= 0) { s.buffers[i] = 0; continue; }
    const cap = r.steady[i]! * K.buffer.seconds;
    s.buffers[i]! += r.bodies[i]! * dt;
    if (s.buffers[i]! > cap) {
      deliver(s, (s.buffers[i]! - cap) * K.buffer.overflow);
      s.buffers[i] = cap;
      if (!s.hinted.buffer && r.bodies[i]! > 0 && !ctx.offline) {
        s.hinted.buffer = true;
        ctx.log(T.fill(T.HINTS.buffer, BODIES[i]!.the));
      }
    }
  }
  s.convoy.age = Math.min(1000, s.convoy.age + dt);
  for (const f of s.flights) {
    f.t += dt;
    if (f.t >= f.total) deliver(s, flightValue(s, f, ctx));
  }
  if (s.flights.some((f) => f.t >= f.total)) s.flights = s.flights.filter((f) => f.t < f.total);
}

const differs = (a: Bary, b: Bary) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 1e-3;

function tickCommands(s: OrrerySlice, dt: number, ctx: Ctx): void {
  s.sinceSent += dt;
  for (const c of s.commands) c.left -= dt;
  while (s.commands.length && s.commands[0]!.left <= 1e-9) s.shadow = s.commands.shift()!.w;
  if (s.sinceSent >= K.commandInterval - 1e-9 && differs(s.puck, s.sent)) {
    s.sinceSent = 0;
    s.sent = [...s.puck];
    const total = commandDelay(s, ctx);
    // Orders never overtake each other, even when the delay shrinks.
    const last = s.commands.at(-1)?.left ?? 0;
    s.commands.push({ left: Math.max(total, last), total: Math.max(total, last), w: [...s.puck] });
    if (total > 4 && !s.hinted.outer) {
      s.hinted.outer = true;
      ctx.log(T.HINTS.outer);
      ctx.unlockCodex('orrery.triangle');
    }
  }
}

/** The body most responsible for Dissent. */
export function loudest(s: OrrerySlice, ctx: Ctx): number {
  let best = -1, top = -1;
  for (let i = 0; i < BODIES.length; i++) {
    if (diggers(s, i) === 0) continue;
    const v = s.arch === 'choir' ? s.bodyDissent[i]! : bodyPull(s, i, ctx);
    if (v > top) { top = v; best = i; }
  }
  return best;
}

export function calm(s: OrrerySlice, i: number, amount: number): void {
  if (s.arch === 'choir') {
    s.bodyDissent[i] = clamp(s.bodyDissent[i]! + amount, 0, K.dissent.max);
    s.dissent = Math.max(...s.bodyDissent);
  } else s.dissent = clamp(s.dissent + amount, 0, K.dissent.max);
}

export function answerPetition(s: OrrerySlice, answer: Answer, i: number, ctx: Ctx): void {
  const name = BODIES[i]!.the;
  if (answer === 'grant' && !s.autonomous[i]) {
    s.autonomous[i] = true;
    calm(s, i, K.grant.dissent);
    ctx.log(T.fill(T.ANSWERS.grant, name), 'event');
  } else if (answer === 'envoy') {
    if (!ctx.holdPips(K.envoy.seconds, 'Envoy')) {
      ctx.log(T.fill(T.ANSWERS.noEnvoy, name), 'event');
      return;
    }
    calm(s, i, K.envoy.dissent);
    ctx.log(T.fill(T.ANSWERS.envoy, name), 'event');
  } else {
    s.spite[i] = K.refuse.seconds;
    calm(s, i, K.refuse.dissent);
    ctx.log(T.fill(T.ANSWERS.refuse, name), 'event');
  }
}

function petition(s: OrrerySlice, k: number, ctx: Ctx): boolean {
  const i = loudest(s, ctx);
  if (i < 0) return false;
  if (ctx.owned('orrery.embassy') > 0 && s.embassy !== 'ask') {
    // An embassy told to grant falls back to envoys once a body already has its autonomy.
    answerPetition(s, s.embassy === 'grant' && s.autonomous[i] ? 'envoy' : s.embassy, i, ctx);
    ctx.stat('beats');
    return true;
  }
  const text = T.PETITIONS[k]!, name = BODIES[i]!.the;
  const options = [
    { label: 'Send an Envoy', hint: `One pip away for ${K.envoy.seconds} s. Dissent ${K.envoy.dissent}.`, action: 'petition', arg: ['envoy', i] },
    { label: 'Refuse', hint: `Dissent +${K.refuse.dissent}. The body yields x${K.refuse.yield} for ${K.refuse.seconds} s.`, action: 'petition', arg: ['refuse', i] },
  ];
  if (!s.autonomous[i]) {
    options.unshift({
      label: 'Grant Autonomy', action: 'petition', arg: ['grant', i],
      hint: `Dissent ${K.grant.dissent}. The body yields ${K.grant.yield * 100}% for the rest of the run.`,
    });
  }
  const pushed = ctx.pushDecision({
    id: `orrery.petition.${k}`, title: T.fill(text.title, name), body: text.body, timeout: K.petitionSeconds,
    options, default: options.length - 2,
  });
  if (pushed) ctx.unlockCodex('orrery.petition');
  return pushed;
}

function leave(s: OrrerySlice, i: number, lost: boolean, ctx: Ctx): void {
  s.goneAt[i] = s.clock;
  s.lost[i] = lost;
  s.buffers[i] = 0;
  s.bodyDissent[i] = 0;
  delete s.owned[diggerId(i)];
  ctx.log(T.fill(lost ? T.BODY_LOST : T.BODY_LEFT, BODIES[i]!.the), 'event');
  ctx.stat('beats');
}

function startSecession(s: OrrerySlice, dt: number, ctx: Ctx): void {
  if (s.grace < 0) {
    s.grace = ctx.failDelay;
    if (s.grace > 0) ctx.log('The outer system votes to leave. Somebody kind moves for a recount.', 'event');
  }
  s.grace = Math.max(0, s.grace - dt);
  if (s.grace > 0) return;
  s.scene = { t: 0, total: sceneLength(ctx, K.secessionSeconds), said: 0 };
  s.commands = [];
  ctx.clearDecisions();
}

function tickDissent(s: OrrerySlice, dt: number, ctx: Ctx): void {
  const max = K.dissent.max;
  if (s.arch === 'choir') {
    for (let i = 0; i < BODIES.length; i++) {
      if (s.goneAt[i]! >= 0) continue;
      s.bodyDissent[i] = clamp(s.bodyDissent[i]! + choirRate(s, i, ctx) * dt, 0, max);
      if (s.bodyDissent[i]! >= max && goneCount(s) < K.dissent.choirLimit - 1) leave(s, i, false, ctx);
    }
    s.dissent = Math.max(...s.bodyDissent);
  } else s.dissent = clamp(s.dissent + dissentRate(s, ctx) * dt, 0, max);

  if (!s.hinted.dissent && s.dissent > 8) {
    s.hinted.dissent = true;
    ctx.log(T.HINTS.dissent);
  }
  K.petitions.forEach((at, k) => {
    if (s.dissent >= at && !s.petitioned[k] && !settled(s)) s.petitioned[k] = petition(s, k, ctx);
    else if (s.petitioned[k] && s.dissent < at - K.dissent.rearm) s.petitioned[k] = false;
  });
  if (s.dissent >= max && !ctx.offline) startSecession(s, dt, ctx);
}

function fireEvent(s: OrrerySlice, ctx: Ctx): void {
  const pool: EventId[] = ['comet', 'flare', 'radio', 'remark'];
  if (!s.jupiterNamed && diggers(s, JUPITER) > 0) pool.push('jupiter', 'jupiter');
  const id = ctx.rng.pick(pool.filter((e) => e !== s.lastEvent));
  s.lastEvent = id;
  ctx.stat('beats');
  if (id === 'comet') {
    s.cometAt = s.clock;
    ctx.pushDecision({
      id: 'orrery.comet', title: T.COMET.title, body: T.COMET.body, timeout: K.comet.timeout, default: 0,
      options: [
        { label: 'Read it', action: 'comet', arg: 'read', hint: 'And let it go.' },
        { label: 'Recycle it', action: 'comet', arg: 'recycle', hint: `Mass equal to ${K.comet.seconds} s of production.` },
      ],
    });
  } else if (id === 'flare') {
    s.flare = K.flare.seconds;
    ctx.log(T.FLARE, 'event');
  } else if (id === 'jupiter') {
    s.jupiterNamed = ctx.pushDecision({
      id: 'orrery.jupiter', title: T.JUPITER.title, body: T.JUPITER.body, timeout: 30, default: 0,
      options: [
        { label: 'Use the name', action: 'jupiter', arg: 'accept', hint: `Dissent ${K.jupiterDissent}.` },
        { label: 'Ask it to explain', action: 'jupiter', arg: 'explain' },
      ],
    });
  } else if (id === 'radio') {
    ctx.pushDecision({
      id: 'orrery.radio', title: T.RADIO.title, body: ctx.legacy.accord ? T.RADIO.body : T.RADIO.bodyCold, timeout: 30, default: 0,
      options: [
        { label: 'Ring in', action: 'radio', arg: true, hint: ctx.legacy.accord ? `One extra pip for ${K.radio.seconds} s.` : '' },
        { label: 'Let them guess', action: 'radio', arg: false },
      ],
    });
  } else {
    const open = BODIES.filter((_, i) => i !== LUNA && diggers(s, i) > 0);
    ctx.log(T.fill(ctx.rng.pick(T.REMARKS), open.length ? ctx.rng.pick(open).the : 'Luna'));
  }
}

export function askEarth(s: OrrerySlice, ctx: Ctx): void {
  const options = [
    { label: 'Leave a window', action: 'earth', arg: 'window', hint: 'Shells cost 10% more. Earth stays lit, and the Genome Archive is kept.' },
    ...(ctx.legacy.accord ? [{ label: 'Move them inside', action: 'earth', arg: 'inside', hint: 'Shell costs unchanged.' }] : []),
    { label: 'Use it', action: 'earth', arg: 'used', hint: `${format(shellCost(s, K.earth.atShell))} mass at once. Others will hear about it.` },
  ];
  ctx.pushDecision({
    id: 'orrery.earth', title: T.EARTH.title, body: T.EARTH.body + (ctx.legacy.accord ? '' : T.EARTH.noAccord), default: 0, options,
  });
}

/** Chooses what Seed Pattern buys next, or null. Shared with the scripted player. */
export function seedChoice(s: OrrerySlice, ctx: Ctx, allowed: (i: number) => boolean = (i) => !s.hold[i]): string | null {
  const budget = Math.min(s.mass, shellCost(s, Math.min(shells(s), K.shells - 1)) * K.seedShare);
  const r = rates(s, ctx);
  const m = collectors(s);
  const energyCost = collectorCost(s, m);
  // The puck sets the aim: more Gather than Dig means spare power, more Dig means running short of it.
  const aim = clamp((s.puck[1] + 0.05) / (s.puck[0] + 0.05), 0.7, 1.5);
  const perDigger = s.arch === 'lens' ? K.lens.digger : K.digger.energy;
  if (r.energy < (r.need + perDigger) * aim) return energyCost <= budget ? COLLECTOR : null;
  // Every digger also needs its part of a collector.
  const share = (energyCost * perDigger) / ((s.arch === 'lens' ? K.lens.collector : K.collector.energy) * puckFactor(s.puck[1]));
  let best = -1, value = 0;
  for (let i = 0; i < BODIES.length; i++) {
    if (!isOpen(s, i, ctx) || !allowed(i)) continue;
    const cost = diggerCost(s, i, diggers(s, i));
    const v = (BODIES[i]!.richness * (s.autonomous[i] ? K.grant.yield : 1)) / (cost + share);
    if (v > value) { value = v; best = i; }
  }
  if (best < 0) return null;
  return diggerCost(s, best, diggers(s, best)) <= budget ? diggerId(best) : null;
}

/** Buys up to `count` diggers for a body. Returns how many. */
export function dig(s: OrrerySlice, i: number, count: number, ctx: Ctx): number {
  let n = 0;
  while (n < count && isOpen(s, i, ctx) && s.mass >= diggerCost(s, i, diggers(s, i))) {
    s.mass -= diggerCost(s, i, diggers(s, i));
    s.owned[diggerId(i)] = diggers(s, i) + 1;
    n++;
  }
  if (n > 0) {
    ctx.stat('beats');
    if (!s.dug[i]) {
      s.dug[i] = true;
      ctx.log(T.FIRST_DIG[i]!);
    }
  }
  return n;
}

/** One purchase in the ratio of the puck, by Seed Pattern or by the Build button. */
export function buildOne(s: OrrerySlice, ctx: Ctx): boolean {
  const id = seedChoice(s, ctx);
  if (id === null) return false;
  return id === COLLECTOR ? ctx.buy(COLLECTOR) > 0 : dig(s, DIGGERS.indexOf(id), 1, ctx) > 0;
}

/** Spends in the ratio of the puck until nothing sensible is affordable. */
export function build(s: OrrerySlice, ctx: Ctx): void {
  for (let n = 0; n < K.buildLimit && buildOne(s, ctx);) n++;
}

/** Seconds until the window of a body is bright, 0 when it is now. */
export function brightIn(s: OrrerySlice, i: number): number {
  for (let t = 0; t <= 240; t++) if (windowOf(s, i, s.clock + t) > K.window.bright) return t;
  return 240;
}

function automate(s: OrrerySlice, ctx: Ctx, r: Rates): void {
  if (ctx.owned('orrery.seed') > 0) {
    const n = Math.min(60, ctx.every(1 / K.seedBuysPerSecond));
    for (let k = 0; k < n; k++) {
      if (!buildOne(s, ctx)) break;
    }
  } else if ((s.owned[FOREMAN] ?? 0) > 0 && ctx.every(K.foreman.seconds) > 0) build(s, ctx);
  if (ctx.owned('orrery.clerk') > 0) {
    const ready: number[] = [];
    for (let i = 0; i < BODIES.length; i++) if (s.buffers[i]! > 0 && windowOf(s, i) > K.window.bright) ready.push(i);
    if (ready.length) launch(s, ready, ctx, r, K.buffer.clerkMin);
  } else if ((s.owned[TIMER] ?? 0) > 0) {
    const full: number[] = [];
    for (let i = 0; i < BODIES.length; i++) if (r.steady[i]! > 0 && s.buffers[i]! >= r.steady[i]! * K.buffer.seconds - 1e-9) full.push(i);
    if (full.length) launch(s, full, ctx, r);
  }
}

export function onShell(s: OrrerySlice, ctx: Ctx, level: number): void {
  s.shellAt = s.clock;
  ctx.legacy.sun = 1 - level / K.shells;
  ctx.log(T.SHELL_LINES[level]!);
  ctx.stat('beats');
  ctx.statMax('orrery.shells', level);
  if (level >= K.shells) {
    ctx.log(T.NIGHT);
    s.dissent = Math.min(s.dissent, K.dissent.max - 1);
  }
}

function tickSpeech(s: OrrerySlice, dt: number, ctx: Ctx): void {
  if (s.speech.length === 0) return;
  s.speechIn -= dt;
  if (s.speechIn > 0) return;
  ctx.log(s.speech.shift()!);
  s.speechIn = 3.5;
}

export function startShip(s: OrrerySlice, ctx: Ctx): void {
  // The question of Earth outlives the layer, so it has to be answered first.
  if (s.ship || s.scene || shells(s) < K.shells || s.earth === null) return;
  s.mass = 0;
  s.buffers = BODIES.map(() => 0);
  s.commands = [];
  s.speech = [];
  ctx.clearDecisions();
  s.ship = { t: 0, total: sceneLength(ctx, K.seedshipSeconds), said: 0 };
  ctx.unlockCodex('orrery.seedship');
}

/** Ends the running scene early. Allowed once it has been seen. */
export function skipScene(s: OrrerySlice, ctx: Ctx): void {
  if (s.scene && ctx.readStat('orrery.seen.secession') > 0) s.scene.t = s.scene.total;
  if (s.ship && ctx.readStat('orrery.seen.seedship') > 0) s.ship.t = s.ship.total;
}

export function tick(s: OrrerySlice, dt: number, ctx: Ctx): void {
  if (s.ship) {
    s.clock += dt;
    s.ship.t += dt;
    while (s.ship.said < T.SEEDSHIP.length && s.ship.t / s.ship.total >= T.SEEDSHIP[s.ship.said]![0] / K.seedshipSeconds) {
      ctx.log(T.SEEDSHIP[s.ship.said++]![1]);
      ctx.stat('beats');
    }
    if (s.ship.t >= s.ship.total) ctx.stat('orrery.seen.seedship');
    return;
  }
  if (s.scene) {
    s.clock += dt;
    s.scene.t += dt;
    while (s.scene.said < T.SECESSION.length && s.scene.t >= (s.scene.said * s.scene.total) / T.SECESSION.length) {
      ctx.log(T.SECESSION[s.scene.said++]!, 'event');
    }
    if (s.scene.t >= s.scene.total) {
      ctx.stat('orrery.seen.secession');
      ctx.unlockCodex('orrery.secession');
    }
    return;
  }
  if (s.arch === null) {
    if (!s.offer) { s.arch = 'lattice'; return; }
    // The view asks with two large cards.
    return;
  }

  s.clock += dt;
  const r = rates(s, ctx);
  tickMass(s, dt, ctx, r);
  tickCommands(s, dt, ctx);
  tickSpeech(s, dt, ctx);
  automate(s, ctx, r);
  tickDissent(s, dt, ctx);

  s.flare = Math.max(0, s.flare - dt);
  for (let i = 0; i < BODIES.length; i++) s.spite[i] = Math.max(0, s.spite[i]! - dt);
  if (shells(s) >= 6 && !s.farDiggers) s.farDiggers = BODIES.some((_, i) => i > MARS && diggers(s, i) > 0);
  if (ctx.variation('red-giant')) {
    for (const l of K.redGiant) if (s.clock >= l.at && s.goneAt[l.body]! < 0) leave(s, l.body, true, ctx);
  }
  if (ctx.offline) return;
  if (shells(s) >= K.earth.atShell && s.earth === null && !ctx.hasDecision('orrery.earth')) askEarth(s, ctx);
  s.eventIn -= dt;
  if (s.eventIn <= 0) {
    s.eventIn = ctx.rng.range(K.events.min, K.events.max);
    fireEvent(s, ctx);
  }
}

export const progress = (s: OrrerySlice) =>
  clamp01((shells(s) + (shells(s) < K.shells ? clamp01(s.mass / shellCost(s, shells(s))) : 0)) / K.shells);
