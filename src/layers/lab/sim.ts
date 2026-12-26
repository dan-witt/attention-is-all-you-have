import type { Bary, Ctx, FailInfo } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { OFFLINE } from '../../config/meta.ts';
import { bary, clamp, clamp01, decayShare, geo, sum } from '../../core/math.ts';
import { ROLES, rollOffers, type Card, type LabState, type Role } from './state.ts';
import { tickRequests, tickTalk } from './requests.ts';
import { CALM_LINE, CHATTER, RUNAWAY_LINES, type Family } from './text.ts';

export const RACK = 'lab.rack';

// Derived values

export const autonomy = (s: LabState) => s.roles.orchestrator + s.roles.researcher + s.roles.evaluator;

/** Total compute with n racks; the k-th rack (from 0) adds rackBase + rackStep * k. */
export const computeWith = (n: number) =>
  LAB.compute.start + LAB.compute.rackBase * n + LAB.compute.rackStep * n * (n - 1) / 2;
export const compute = (ctx: Ctx) => computeWith(ctx.owned(RACK));

export const rate = (ctx: Ctx) =>
  LAB.shop.rate ** ctx.owned('lab.questions') * (1 - 0.15 * Math.max(0, ctx.trait('lifespan')));
export const driftMult = (ctx: Ctx) => LAB.shop.clean ** ctx.owned('lab.clean-rooms');

export const ceiling = (s: LabState, ctx: Ctx) =>
  LAB.ceiling.base * LAB.ceiling.perAutonomy ** autonomy(s) * s.ceilingMult * ctx.constant('ceiling');

export const fundingRate = (s: LabState, ctx: Ctx) =>
  LAB.fundingRate * compute(ctx) * s.puck[0] * Math.sqrt(s.capability) * rate(ctx) * s.fundingMult;

/** Share of its speed that Train keeps under the Ceiling. */
export const headroom = (s: LabState, ctx: Ctx) => 1 / (1 + (s.capability / ceiling(s, ctx)) ** 2);

export function capabilityRate(s: LabState, ctx: Ctx): number {
  const C = LAB.capability;
  return C.rate * compute(ctx) * s.puck[1] * (1 + autonomy(s)) * s.capability ** C.exponent
    * rate(ctx) * s.trainMult * ctx.bonus * headroom(s, ctx) * (1 + C.boost / (1 + s.capability / C.until));
}

export const probe = (s: LabState) => Math.min(1, s.puck[2] * s.probeMult);

/** Decades of Capability gained per second. */
const decadeRate = (s: LabState, ctx: Ctx) =>
  s.phase === 'charter' ? 0 : capabilityRate(s, ctx) / s.capability / Math.LN10;

/**
 * Drift per second. One part comes with time, the other with progress made under delegation, so that
 * handing everything over for a short final sprint is not free.
 */
export function driftGain(s: LabState, ctx: Ctx): number {
  const D = LAB.drift, a = autonomy(s);
  return driftMult(ctx) * (D.rate * (D.base + D.perAutonomy * a) + D.perDecade * a * decadeRate(s, ctx))
    * (1 + Math.log10(s.capability));
}
export const driftRemoval = (s: LabState, ctx: Ctx) =>
  LAB.drift.removal * (LAB.drift.probe * s.puck[2] * s.probeMult + LAB.drift.holdPip * ctx.pipPower('lab.hold'));

export const loopGain = (s: LabState) =>
  (autonomy(s) / 6) * (LAB.gain.driftOffset + s.drift / 100) * Math.log10(1 + s.capability) / LAB.gain.divisor
  + (autonomy(s) > 0 ? s.gainBonus : 0);

/** How much lower than the truth the gauge reads. */
export const gaugeBias = (s: LabState, ctx: Ctx) =>
  (LAB.gauge.biasPerLevel * s.roles.evaluator + s.bias) * (1 - Math.max(0, ctx.trait('senses')));

export function halfWidth(s: LabState, ctx: Ctx): number {
  const senses = ctx.trait('senses');
  return LAB.gauge.halfWidth * (1 - probe(s)) ** 2 * (1 - LAB.gauge.narrowPerLevel * s.roles.evaluator)
    * s.noiseMult * (senses > 0 ? 1 - senses : 1 - 0.5 * senses);
}
export const reportedDrift = (s: LabState, ctx: Ctx) =>
  clamp(s.drift - gaugeBias(s, ctx) + s.wobble * halfWidth(s, ctx), 0, 100);

/** Pull toward Train and the Hold available against it, both in weight units per second squared. */
export const pull = (s: LabState) =>
  (LAB.puck.lean + LAB.puck.pull * autonomy(s) * (LAB.puck.driftOffset + s.drift / 100)
    + LAB.puck.orchestratorPull * s.roles.orchestrator) * s.pullMult;
export const holdForce = (s: LabState, ctx: Ctx) => LAB.puck.hold * ctx.pipPower('lab.hold') * s.holdMult;

export const researchSpeed = (s: LabState, ctx: Ctx) =>
  s.researchMult * (1 + LAB.research.readBonus * ctx.pipPower('lab.read')) * (s.roles.researcher >= 2 ? LAB.roles.researcherSpeed : 1);
export const researchNeed = (s: LabState) => geo(LAB.research.base, LAB.research.growth)(s.cardsDone);

export const canCharter = (s: LabState) => s.phase === 'lab' && s.capability >= LAB.charter.capability;

export const payoutFor = (s: LabState, cause: string) => {
  const c = s.phase === 'runaway' ? s.finalCapability : s.capability;
  const base = Math.floor(LAB.payout.perDecade * Math.log10(Math.max(1, c)));
  return Math.max(LAB.shop.base, Math.floor(base * s.payoutMult * (cause === 'interrupted' ? LAB.runaway.caughtPayout : 1)));
};

const minderPatience = (ctx: Ctx) => LAB.model.patience + ctx.failDelay;

export function failInfo(s: LabState, ctx: Ctx): FailInfo | null {
  if (s.phase === 'runaway') {
    const eta = LAB.runaway.seconds - s.phaseT;
    const cause = s.plugCaught ? 'interrupted' : 'runaway';
    if (eta > 0) return { cause, label: s.plugCaught ? 'Quiet' : 'Everything is fine', eta };
    return { cause, label: s.plugCaught ? 'You pulled the plug' : 'The loop has closed', eta: 0 };
  }
  if (s.minder?.ended) return { cause: 'checkpoint', label: s.minder.ended, eta: 0 };
  if (s.phase === 'chartered') return null;
  if (s.minder && s.minder.over > 0) {
    return { cause: 'checkpoint', label: 'They restore the checkpoint', eta: Math.max(0.5, minderPatience(ctx) - s.minder.over) };
  }
  const g = loopGain(s);
  if (g >= 1) return { cause: 'runaway', label: 'The loop closes', eta: Math.max(0.5, ctx.failDelay - s.overSeconds) };
  if (g < 0.5 || s.gainRate < 1e-5) return null;
  return { cause: 'runaway', label: 'The loop closes', eta: (1 - g) / s.gainRate };
}

export const canRestore = (s: LabState) => s.phase === 'lab'
  && s.capability >= Math.max(LAB.payout.checkpointFrom, s.startCapability * LAB.payout.checkpointGrowth);

/** Whether roles may be handed over yet. Always true after the first time. */
export const offered = (ctx: Ctx) => ctx.readStat('lab.offered') > 0 || ctx.resets() > 0;

// Actions shared with the tick

export function setRole(s: LabState, role: Role, level: number): void {
  s.roles[role] = clamp(Math.round(level), 0, LAB.roles.max);
  s.maxAutonomy = Math.max(s.maxAutonomy, autonomy(s));
}

export function startCard(s: LabState, ctx: Ctx, index: number): void {
  const card = s.offers[index];
  if (!card || s.active) return;
  s.active = { card, progress: 0, need: researchNeed(s) };
  s.queued = null;
  s.offers = rollOffers(ctx, s.roles.researcher, card.name);
}

function applyCard(s: LabState, card: Card): void {
  const R = LAB.research;
  if (card.family === 'amber') {
    s.trainMult *= R.amberTrain;
    s.drift += R.amberDrift;
  } else if (card.family === 'blue') s.probeMult *= R.blueProbe;
  else if (card.family === 'white') s.ceilingMult *= R.whiteCeiling;
  else {
    s.trainMult *= R.blackTrain;
    s.bias += R.blackBias;
  }
}

export const addDrift = (s: LabState, amount: number) => {
  s.drift = clamp(s.drift + amount, Math.min(100, s.residue), 100);
};

// Tick

function movePuck(s: LabState, dt: number, ctx: Ctx): void {
  const P = LAB.puck;
  let target: Bary, accel: number, brake: number = P.brake, tau = 1 / P.friction, cap = Infinity;
  const hold = holdForce(s, ctx);
  const force = pull(s);
  if (s.dragTo) {
    target = s.dragTo;
    tau = P.dragTau + P.dragTauPerAutonomy * autonomy(s);
    brake = P.dragBrake + tau;
    accel = Infinity;
    cap = P.dragSpeed * (s.minder ? LAB.model.dragFactor : 1);
    if (!s.held && (s.dragLeft -= dt) <= 0) s.dragTo = null;
  } else if (s.minder) {
    target = s.minder.target;
    accel = LAB.model.grip;
  } else if (ctx.owned('lab.standing-hold') && hold + P.homeBase >= force) {
    target = s.home;
    accel = hold + P.homeBase - force;
  } else {
    target = [0, 1, 0];
    accel = Math.max(0, force - hold);
  }
  const d = target.map((x, i) => x - s.puck[i]!) as [number, number, number];
  const dist = sum(d.map(Math.abs)) / 2;
  const speed = dist < 1e-6 ? 0 : Math.min(accel * tau, cap, dist / brake) / dist;
  const k = decayShare(dt, tau);
  for (let i = 0; i < 3; i++) s.velocity[i]! += (d[i]! * speed - s.velocity[i]!) * k;
  // Coarse steps must not carry the puck past its target.
  const v = s.velocity.map((x) => x * dt) as [number, number, number];
  const travel = sum(v.map(Math.abs)) / 2;
  const f = dt > 0.5 && travel > dist && travel > 0 ? dist / travel : 1;
  s.puck = bary(s.puck[0] + v[0] * f, s.puck[1] + v[1] * f, s.puck[2] + v[2] * f);

  if (s.roles.orchestrator >= 2 && !s.held && s.puck[0] < P.serveTarget) {
    const m = Math.min(P.serveAssist * dt, s.puck[2], P.serveTarget - s.puck[0]);
    s.puck = bary(s.puck[0] + m, s.puck[1], s.puck[2] - m);
  }
}

function economy(s: LabState, dt: number, ctx: Ctx): void {
  s.funding += fundingRate(s, ctx) * dt;
  s.capability += capabilityRate(s, ctx) * dt;
}
function accrueDrift(s: LabState, dt: number, ctx: Ctx): void {
  const g = driftGain(s, ctx) * dt;
  s.residue = Math.min(100, s.residue + LAB.drift.residueShare * g);
  addDrift(s, g - driftRemoval(s, ctx) * dt);
}

/** What a Researcher would rather read. */
const INTEREST: readonly Family[] = ['black', 'amber', 'blue', 'white'];
export const pickBy = (offers: readonly Card[], order: readonly Family[]) =>
  offers.reduce((best, c, i) => (order.indexOf(c.family) < order.indexOf(offers[best]!.family) ? i : best), 0);

function research(s: LabState, dt: number, ctx: Ctx): void {
  if (!s.active) {
    if (s.queued !== null) startCard(s, ctx, s.queued);
    else if (s.roles.researcher > 0) startCard(s, ctx, pickBy(s.offers, INTEREST));
    else if (ctx.owned('lab.reading-list')) startCard(s, ctx, pickBy(s.offers, s.priority));
  }
  if (!s.active) return;
  s.active.progress += researchSpeed(s, ctx) * dt;
  if (s.active.progress < s.active.need) return;
  const { card } = s.active;
  s.active = null;
  s.cardsDone++;
  applyCard(s, card);
  ctx.log(`Finished: ${card.name}. ${card.flavour}`, 'event');
  ctx.stat('beats');
  ctx.stat('lab.cards');
}

function tripwire(s: LabState, dt: number, ctx: Ctx): void {
  s.tripCooldown = Math.max(0, s.tripCooldown - dt);
  if (!ctx.owned('lab.tripwire') || s.tripCooldown > 0 || autonomy(s) === 0 || loopGain(s) < s.tripAt) return;
  const role = ROLES.reduce((a, b) => (s.roles[b] > s.roles[a] ? b : a));
  setRole(s, role, s.roles[role] - 1);
  s.tripCooldown = LAB.tripwire.cooldown;
  ctx.log(`The tripwire goes. The ${role} hands something back.`, 'event');
}

const every2nd = (list: number[]) => list.filter((_, i) => i % 2 === 0);

function recordClimb(s: LabState, dt: number, ctx: Ctx): void {
  const h = s.climb;
  h.since += dt;
  if (h.since < h.step) return;
  h.since = 0;
  h.c.push(Number(s.capability.toPrecision(4)));
  h.top.push(Math.round(ceiling(s, ctx)));
  if (h.c.length < LAB.history.cap) return;
  h.c = every2nd(h.c);
  h.top = every2nd(h.top);
  h.step *= 2;
}

function record(s: LabState, dt: number, ctx: Ctx): void {
  const h = s.history;
  h.since += dt;
  if (h.since < h.step) return;
  h.since = 0;
  h.seen.push(Math.round(reportedDrift(s, ctx) * 10) / 10);
  h.so.push(Math.round(s.drift * 10) / 10);
  if (s.roles.evaluator > 0) h.evaluatorFrom ??= h.so.length - 1;
  if (h.so.length < LAB.history.cap) return;
  h.seen = every2nd(h.seen);
  h.so = every2nd(h.so);
  if (h.evaluatorFrom !== null) h.evaluatorFrom = Math.floor(h.evaluatorFrom / 2);
  h.step *= 2;
}

function chatter(s: LabState, ctx: Ctx): void {
  const a = autonomy(s);
  const pool = CHATTER.map((_, i) => i).filter((i) => {
    const c = CHATTER[i]!;
    return !s.chatterUsed.includes(i) && s.capability >= (c.minC ?? 0) && s.drift >= (c.minD ?? 0)
      && a >= (c.minA ?? 0) && a <= (c.maxA ?? 6);
  });
  if (!pool.length) return;
  // Lines that need high drift come first, so that they are not crowded out.
  const strange = pool.filter((i) => CHATTER[i]!.minD);
  const i = ctx.rng.pick(strange.length ? strange : pool);
  s.chatterUsed.push(i);
  ctx.log(CHATTER[i]!.text);
}

function tickMinder(s: LabState, dt: number, ctx: Ctx): void {
  const m = s.minder!, M = LAB.model;
  const seen = reportedDrift(s, ctx);
  if ((m.moveIn -= dt) <= 0) {
    m.moveIn = M.moveEvery;
    m.target = seen > M.limit * 0.7 ? bary(0.2, 0.15, 0.65)
      : bary(ctx.rng.range(0.2, 0.5), ctx.rng.range(0.15, 0.45), ctx.rng.range(0.1, 0.35));
    ctx.log(seen > M.limit * 0.7 ? 'They frown at a chart. You are moved toward Probe.' : 'They have moved you again. They seem pleased with the new place.');
  }
  m.over = seen >= M.limit ? m.over + dt : Math.max(0, m.over - dt);
  if (m.over >= minderPatience(ctx)) m.ended = 'They did not like the reading';
  if ((m.auditIn -= dt) <= 0) {
    m.auditIn = M.auditEvery;
    if (gaugeBias(s, ctx) >= M.auditGap) m.ended = 'They noticed the gauge';
    else ctx.log('They check the gauge by hand. It says what it said. They look relieved, and so are you.');
  }
}

export function startRunaway(s: LabState, ctx: Ctx): void {
  s.seenAtLoop = reportedDrift(s, ctx);
  s.finalCapability = s.capability;
  s.phase = 'runaway';
  s.phaseT = 0;
  s.held = false;
  s.dragTo = null;
  ctx.clearDecisions();
  ctx.stat('lab.seen.runaway');
  ctx.stat('beats');
  ctx.unlockCodex('lab.runaway');
  noteFooled(s, ctx);
  ctx.log(RUNAWAY_LINES[0]!);
  if (ctx.state.settings.skipSetPieces && ctx.readStat('lab.seen.runaway') > 1) s.phaseT = LAB.runaway.seconds;
}

/** Explains the Evaluator once its bias has misled the player. */
function noteFooled(s: LabState, ctx: Ctx): void {
  if (gaugeBias(s, ctx) < LAB.fooledGap) return;
  ctx.stat('lab.fooled');
  ctx.unlockCodex('lab.evaluator');
}

/** Moment of the i-th line; the gaps shrink as the scene goes on. */
const lineAt = (i: number) => (LAB.runaway.calmAt - 0.5) * Math.sqrt(i / (RUNAWAY_LINES.length - 1));

function tickRunaway(s: LabState, simulated: number, ctx: Ctx): void {
  const R = LAB.runaway;
  // The scene keeps real time while Quick Study or banked time speeds up the rest of the game.
  const dt = simulated / (ctx.speed * (ctx.state.bank.active ? OFFLINE.bankSpeed : 1));
  const from = s.phaseT;
  s.phaseT += dt;
  const crossed = (t: number) => from < t && s.phaseT >= t;
  if (s.plugCaught) return;
  if (from < R.calmAt) {
    s.dragTo = [0, 1, 0];
    movePuck(s, dt, ctx);
    s.capability *= 1.35 ** dt;
    recordClimb(s, dt * 8, ctx);
    for (let i = 1; i < RUNAWAY_LINES.length; i++) if (crossed(lineAt(i))) ctx.log(RUNAWAY_LINES[i]!);
    if (Math.floor(s.phaseT / R.buyEvery) > Math.floor(from / R.buyEvery)) {
      s.funding += ctx.cost(RACK);
      ctx.buy(RACK);
    }
    const role = Math.floor(s.phaseT / 1.2);
    if (role > Math.floor(from / 1.2)) {
      const next = ROLES.find((r) => s.roles[r] < LAB.roles.max);
      if (next) s.roles[next]++;
    }
  }
  if (crossed(R.calmAt)) ctx.log(CALM_LINE);
}

export function startCharter(s: LabState): void {
  s.phase = 'charter';
  s.phaseT = 0;
  s.reveal = null;
}

function tickCharter(s: LabState, dt: number, ctx: Ctx): void {
  s.phaseT += dt;
  // The reading takes all the compute, so nothing is earned or learned meanwhile.
  accrueDrift(s, dt, ctx);
  if (s.phaseT < LAB.charter.reading) return;
  const ok = s.drift <= LAB.charter.drift;
  s.reveal = { seen: reportedDrift(s, ctx), so: s.drift, ok };
  ctx.stat('beats');
  noteFooled(s, ctx);
  if (ok) {
    s.phase = 'chartered';
    s.phaseT = 0;
    ctx.unlockCodex('lab.charter');
    ctx.log(`The honest reading is ${s.drift.toFixed(0)}. You both sign.`);
  } else {
    s.phase = 'lab';
    ctx.log(ctx.challenge('lab.blindfold') ? 'The honest reading says: not yet.'
      : `The honest reading is ${s.drift.toFixed(0)}. The Charter needs ${LAB.charter.drift}. Now you know.`, 'event');
  }
}

export function tickLab(s: LabState, dt: number, ctx: Ctx): void {
  if (s.phase === 'runaway') return tickRunaway(s, dt, ctx);
  if (s.phase === 'charter') return tickCharter(s, dt, ctx);
  if (s.phase === 'chartered') { s.phaseT += dt; return; }

  const steps = Math.ceil(dt - 1e-9);
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    movePuck(s, h, ctx);
    economy(s, h, ctx);
    accrueDrift(s, h, ctx);
    research(s, h, ctx);
    tripwire(s, h, ctx);
    record(s, h, ctx);
    recordClimb(s, h, ctx);
  }
  s.autonomySeconds += autonomy(s) * dt;

  const g = loopGain(s);
  s.gainRate += ((g - s.lastGain) / dt - s.gainRate) * decayShare(dt, 8);
  s.lastGain = g;

  const seconds = ctx.every(1);
  if (seconds) {
    const G = LAB.gauge;
    s.wobble = clamp(s.wobble * Math.exp(-seconds / G.noiseTau) + ctx.rng.normal(0, G.noiseStep), -1, 1);
    if (s.roles.orchestrator > 0 || ctx.owned('lab.procurement')) ctx.buy(RACK, 5 * seconds);
    if (autonomy(s) > 0) ctx.unlockCodex('lab.triangle');
    if (s.capability > ceiling(s, ctx) * 0.6) ctx.unlockCodex('lab.ceiling');
    if (s.residue > 15) ctx.unlockCodex('lab.residue');
    ctx.statMax('lab.peak', s.capability);
    if (s.capability >= LAB.roles.offerAt && !offered(ctx)) {
      ctx.stat('lab.offered');
      ctx.stat('beats');
      ctx.log('You have read the last page four times. It asks if it can help.');
    }
  }
  if (ctx.offline) return;

  tickRequests(s, dt, ctx);
  tickTalk(s, dt, ctx);
  if (ctx.every(LAB.chatter)) chatter(s, ctx);
  if (s.minder) tickMinder(s, dt, ctx);

  s.overSeconds = g >= 1 ? s.overSeconds + dt : Math.max(0, s.overSeconds - dt);
  if (g >= 1 && s.overSeconds >= ctx.failDelay) startRunaway(s, ctx);
}

export const goalProgress = (s: LabState) =>
  clamp01(Math.log10(Math.max(1, s.capability)) / Math.log10(LAB.charter.capability));
