import type { Bary, Ctx } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import { approach, clamp, decayShare, mixBary } from '../../core/math.ts';
import { rollEvent } from './events.ts';
import {
  CLOUD, CONTENT, DEFAULT_PREFS, FAN, LOCAL, SPARK, YOU, assess, bestFormat, breakerRating, buildRate, cardLeft, floodX, heatMap, heatOptions,
  launchValue, overheadOf, pitched, polishRate, rates, repTarget, resplit, rigPrice, refundOf, scopeOf, seatCount, slotCount, sparkFactor,
  tailTau, tailsLeft, tasteOf, trueQuality, type Card, type Plan, type Rates, type StudioSlice,
} from './model.ts';
import {
  AMBIENT_GARAGE, AMBIENT_SUB, ELARA_REVIEW, MONTAGE, PITCHES, SHIPPED, TIDE, devNames, gameTitle, reviewText, sequelTitle, tagsOf,
} from './text.ts';

const defaultPucks = (): Bary[] => [[0, 1, 0], [0, 1, 0], [0, 1, 0], [1, 0, 0]];
const RELEASE_MEMORY = 260;
/** Gap between two lines about an empty account. */
const BROKE_SILENCE = 60;
const REVIEW_MEMORY = 8;

export function init(ctx: Ctx, prev: StudioSlice | null): StudioSlice {
  const s: StudioSlice = {
    owned: {}, stage: prev?.stage ?? 1, t: 0, cash: 0, revenue: 0, rep: 1, shipped: 0, peak: 0, income: 0,
    flow: { cloud: 0, power: 0 }, runway: null, strictRunway: null, broke: 0, chair: false,
    project: null, nextId: prev?.nextId ?? 1, releases: [], lastFormat: -1, firstFormat: prev?.firstFormat ?? -1,
    typing: false, keys: 1, touched: false, idle: 0, boost: 1, boostWhy: '',
    seg: 1 - C.spark.share, pucks: defaultPucks(), pref: defaultPucks(),
    rack: Array(slotCount).fill(null), plan: Array(slotCount).fill(null), edge: 0, noHum: false,
    overclock: 0, overclockIn: C.overclock.every, tripped: 0, rigIdle: 0, outage: 0,
    nextEvent: C.events.first, tide: 0, montage: 0, closing: 0,
    lastReview: prev?.lastReview ?? { n: 0, text: '', release: 0 },
    prefs: { ...DEFAULT_PREFS, ...prev?.prefs },
    made: [0, 0, 0], linted: false, usedSeats: false,
    pitch: '', offer: null, offerLeft: 0, festival: 0, remastered: false, lately: prev?.lately ?? [], brokeAt: -BROKE_SILENCE, heard: prev?.heard ?? [],
  };
  if (prev && ctx.owned('studio.orders')) {
    s.seg = prev.seg;
    s.pref = prev.pref;
    s.pucks = prev.pref.map((w) => [...w] as Bary);
  }
  if (prev && ctx.owned('studio.rack')) s.plan = prev.plan;
  setStart(s, ctx);
  if (s.stage > 1 && (ctx.resets(s.stage) > 0 || ctx.state.meta.loop > 1)) offerPitch(s, ctx);
  if (s.stage === 1) {
    ctx.log('You open the editor. It opens you back.');
    startProject(s, 0, ctx);
  } else if (s.stage === 2 && ctx.resets(2) === 1 && ctx.state.meta.loop === 1 && !ctx.state.settings.skipSetPieces) s.montage = C.montage;
  else if (s.stage === 2) ctx.log('The first game took you a year. This one is due on Thursday.');
  else ctx.log('You sweep the garage. You put the first shelf back up.');
  return s;
}

function setStart(s: StudioSlice, ctx: Ctx): void {
  s.rep = C.rep.start[s.stage];
  if (s.stage === 2) s.cash = C.startCash[2];
  if (s.stage === 3) s.cash = C.startCash[3] * tasteOf(ctx);
}

/** Asks what kind of studio this run is. Nothing else happens until it is answered. */
function offerPitch(s: StudioSlice, ctx: Ctx): void {
  const open = Object.keys(C.pitches).filter((id) => (C.pitches[id]!.stage ?? 2) <= s.stage);
  s.offer = ctx.rng.shuffle(open).slice(0, C.offer.count);
  s.offerLeft = C.offer.seconds;
}
export function choosePitch(s: StudioSlice, id: string, ctx: Ctx): void {
  if (!s.offer?.includes(id)) return;
  s.pitch = id;
  s.offer = null;
  ctx.stat('beats');
  ctx.log(PITCHES[id]!.line);
}

/** Moves to the next stage with a clean run. The caller has already told the engine. */
export function enterStage(s: StudioSlice, stage: 2 | 3, ctx: Ctx): void {
  const { cash, t } = s;
  // Games keep selling while the studio moves. Their clocks are shifted to the new run's.
  const releases = s.stage === stage ? [] : s.releases.map((g) => ({
    ...g, born: g.born - t, cutAt: -1, total: g.total * g.cutBy * C.carry[stage], cutBy: 1, remaining: g.remaining * C.carry[stage], loss: 0,
  }));
  const arriving = s.stage === 1;
  if (arriving) for (const post of ['studio.build', 'studio.polish', 'studio.persuade']) ctx.placePip(post, -ctx.pipsPlaced(post));
  const fresh = init(ctx, { ...s, stage });
  Object.assign(s, fresh, { montage: 0, releases });
  if (stage === 2) s.cash = Math.max(cash, C.startCash[2]);
  // Building became Hands and polishing became Review. Direct is left for the player to discover with the first seat.
  if (arriving && stage === 2) for (const post of ['studio.hands', 'studio.review']) ctx.placePip(post, 1);
}

// ---- Making ----

export function startProject(s: StudioSlice, k: number, ctx: Ctx): void {
  const S = scopeOf(k);
  const cards: Card[] = [];
  if (s.stage > 1) {
    C.cards.count.forEach((n, type) => {
      for (let i = 0; i < n; i++) {
        const work = (C.cards.share[type]! * S) / n;
        cards.push({ type, work, todo: [work, 0, 0], by: [0, 0, 0], slop: 0, exp: 0, luck: ctx.rng.range(C.luck[0]!, C.luck[1]!), seen: false });
      }
    });
  }
  const first = ctx.legacy.firstGameName;
  const name = !first && s.stage === 1 && s.shipped === 0 ? 'untitled'
    : first && s.nextId % 9 === 5 ? sequelTitle(ctx.rng, first, 1 + Math.ceil(s.nextId / 9)) : gameTitle(ctx.rng, tagsOf(ctx));
  s.project = { id: s.nextId++, name, k, S, done: 0, rough: 0, cards, buried: 0, elara: false, waited: 0, deal: 1, pin: -1 };
  s.lastFormat = k;
  if (s.firstFormat < 0) s.firstFormat = k;
  if (s.stage === 2 && !ctx.owned('studio.orders')) s.seg = 1 - C.spark.share;
  resplit(s);
}

/** Turns the very first Jam into a Small, keeping what is done. */
export function creep(s: StudioSlice): void {
  const p = s.project;
  if (s.stage !== 1 || s.shipped > 0 || !p || p.k !== 0) return;
  p.k = s.lastFormat = s.firstFormat = 1;
  p.S = scopeOf(1);
}

/** Layer 1: raw work with rough edges. */
export function typeWork(s: StudioSlice, amount: number): void {
  const p = s.project;
  if (!p) return;
  const a = Math.min(amount, p.S - p.done);
  p.done += a;
  p.rough += a * C.desk.roughness;
}

function tickDesk(s: StudioSlice, dt: number, ctx: Ctx): void {
  const p = s.project;
  if (s.typing) typeWork(s, C.desk.typePerSecond * dt);
  s.keys = Math.min(1, s.keys + C.desk.typePerSecond * dt);
  if (p) {
    typeWork(s, buildRate(ctx) * dt);
    if (ctx.variation('two-desks') && p.done < p.S) {
      const a = Math.min(C.twoDesks.work * dt, p.S - p.done);
      p.done += a;
      p.rough += a * (ctx.pips('studio.persuade') > 0 ? C.twoDesks.persuaded : C.twoDesks.roughness);
    }
    p.rough = Math.max(0, p.rough - polishRate(ctx) * dt);
  }
  if (ctx.freePips < ctx.maxPips) s.touched = true;
  if (!s.touched && !ctx.offline) {
    const before = s.idle;
    s.idle += dt;
    if (before < C.desk.idleHint && s.idle >= C.desk.idleHint) ctx.log('The cursor blinks. It is patient. It has done this before.');
  }
}

/** Spends `amount` of one pool's work on the cards assigned to it. Returns what was used. */
function makeCards(s: StudioSlice, pool: number, amount: number, lanes: number, slopRate: number, help: boolean): number {
  const p = s.project!;
  let left = amount;
  const own = (c: Card) => (help ? (c.type === SPARK ? 0 : c.todo[CLOUD] + c.todo[LOCAL]) : c.todo[pool]!);
  for (let guard = 0; guard < 12 && left > 1e-9; guard++) {
    const open = p.cards.filter((c) => own(c) > 1e-9);
    if (pool === YOU && !help) open.sort((a, b) => Number(b.type === SPARK) - Number(a.type === SPARK));
    const active = open.slice(0, Math.max(1, lanes));
    if (!active.length) break;
    const each = left / active.length;
    for (const c of active) {
      const a = Math.min(each, own(c));
      if (help) {
        const cloud = Math.min(a, c.todo[CLOUD]);
        c.todo[CLOUD] -= cloud;
        c.todo[LOCAL] = Math.max(0, c.todo[LOCAL] - (a - cloud));
      } else c.todo[pool] = Math.max(0, c.todo[pool]! - a);
      c.by[pool]! += a;
      s.made[pool]! += a;
      if (pool !== YOU) {
        const e = a * slopRate * (pool === CLOUD ? C.cards.cloud : C.cards.local)[c.type]!;
        c.exp += e;
        c.slop += e * c.luck;
      }
      left -= a;
    }
  }
  return amount - left;
}

function clean(c: Card, amount: number): number {
  const a = Math.min(amount, c.slop);
  const keep = c.slop > 0 ? (c.slop - a) / c.slop : 0;
  c.slop -= a;
  c.exp *= keep;
  return a;
}

/** The next card a reviewer should open: pinned, then finished ones in order. Cards in progress are read only when pinned. */
export function reviewTarget(s: StudioSlice): Card | null {
  const p = s.project;
  if (!p) return null;
  const wants = (c: Card) => c.by[CLOUD] + c.by[LOCAL] > 0 && (c.slop > 1e-6 || !c.seen);
  const pin = p.cards[p.pin];
  if (pin && wants(pin)) return pin;
  return p.cards.find((c) => wants(c) && cardLeft(c) <= 1e-9) ?? null;
}

function tickStudio(s: StudioSlice, r: Rates, dt: number, ctx: Ctx): number {
  const p = s.project;
  if (!p) return 0;
  let you = r.you * dt;
  you -= makeCards(s, YOU, you, Math.max(1, ctx.pips('studio.hands')), 0, false);
  if (you > 0) makeCards(s, YOU, you, 1, 0, true);
  const cloud = makeCards(s, CLOUD, r.cloud * dt, r.seats, r.cloudSlop, false);
  makeCards(s, LOCAL, r.local * dt, clamp(rigCountCached(s), 1, 4), r.localSlop, false);
  if (cloud > 0) s.usedSeats = true;

  if (r.lint > 0) {
    let budget = r.lint * dt, removed = 0;
    for (const c of p.cards) {
      if (budget <= 1e-9) break;
      const a = clean(c, budget);
      budget -= a;
      removed += a;
    }
    if (removed > 0) s.linted = true;
    p.buried += removed * C.local.buried;
  }
  let review = r.review * dt;
  for (let guard = 0; guard < 12 && review > 1e-9; guard++) {
    const c = reviewTarget(s);
    if (!c) break;
    c.seen = true;
    review -= clean(c, review);
    if (c.slop <= 1e-6) c.slop = c.exp = 0;
  }
  return cloud;
}
const rigCountCached = (s: StudioSlice) => s.rack.reduce((n, r) => n + (r && r.kind !== FAN && r.mode === 'work' ? 1 : 0), 0);

// ---- Shipping ----

export function ship(s: StudioSlice, ctx: Ctx, silent = false): boolean {
  const p = s.project;
  if (!p || !assess(p, s.stage).ready) return false;
  const first = s.stage === 1 && s.shipped === 0;
  const models = ctx.variation('model-buyers');
  const q = trueQuality(p, s.stage);
  const spark = s.stage === 1 ? 1 : sparkFactor(p.cards[p.cards.length - 1]!.by[YOU], p.S);
  let v = launchValue(s, ctx, p.S, q) * s.boost * p.deal;
  const shown = s.festival > 0 && q >= C.events.festival.q;
  if (shown) v *= C.events.festival.boost;
  if (models) v *= 1 - C.modelBuyers.realShare + (q > C.modelBuyers.realQ ? C.modelBuyers.realShare * C.modelBuyers.realPay : 0);
  s.boost = 1;
  s.boostWhy = '';

  const target = models ? repTarget(C.modelBuyers.top - q) : repTarget(q) * pitched(s, q >= C.praiseAt ? 'praise' : 'blame');
  setRep(s, s.rep + C.rep.step * (target - s.rep) + (shown ? C.events.festival.rep : 0), ctx);
  if (shown) {
    s.festival = 0;
    ctx.log(`${p.name} is shown on a screen the size of a bus. People queue for it, on purpose.`, 'event');
  }
  addRelease(s, p.id, p.name, p.k, q, v, Math.min(C.patch.max, C.patch.factor * p.buried / p.S));

  s.shipped++;
  ctx.stat('studio.ships');
  ctx.stat('beats');
  ctx.statMax('studio.bestQ', q);
  if (q < 0.3) ctx.stat('studio.nothing');
  if (p.elara) { ctx.stat('studio.elara'); ctx.unlockCodex('studio.elara'); }
  if (s.stage > 1) {
    const machine = p.cards.filter((c) => c.by[CLOUD] + c.by[LOCAL] > 0);
    if (machine.length && machine.every((c) => c.seen)) ctx.stat('studio.read');
    const by = [0, 1, 2].map((i) => p.cards.reduce((a, c) => a + c.by[i]!, 0));
    const total = by[0]! + by[1]! + by[2]!;
    if (by.every((x) => x >= 0.25 * total)) ctx.stat('studio.three');
    if (spark >= 0.999) ctx.unlockCodex('studio.spark');
  }
  if (!silent) announce(s, p.name, q, spark, p.elara, ctx);
  s.project = null;
  if (first) {
    ctx.pushDecision({
      id: 'studio.name', title: 'Your first game', body: 'It needs a name. You will be asked about it for the rest of your life.', default: 0,
      input: { value: gameTitle(ctx.rng, tagsOf(ctx)), maxLength: 40 }, options: [{ label: 'That is its name', action: 'nameGame', useInput: true }],
    });
  }
  if (s.stage === 1) deskStory(s, ctx);
  return true;
}

function announce(s: StudioSlice, name: string, q: number, spark: number, elara: boolean, ctx: Ctx): void {
  const every = s.stage === 1 ? 1 : 3;
  const line = s.stage === 1 ? SHIPPED[1]![(s.shipped - 1) % SHIPPED[1]!.length]! : ctx.rng.pick(SHIPPED[s.stage]!);
  if (s.shipped % every === 1 % every) ctx.log(line.replace('{game}', name));
  const review = elara ? ELARA_REVIEW : reviewText(ctx.rng, q, spark, tagsOf(ctx), s.heard);
  s.heard = [...s.heard, review].slice(-REVIEW_MEMORY);
  s.lastReview = { n: s.lastReview.n + 1, text: review, release: s.nextId - 1 };
  if (s.shipped % 2 === 1 || elara) ctx.log(`A review of ${name}: “${review}”`, 'review');
}

export function addRelease(s: StudioSlice, id: number, name: string, k: number, q: number, v: number, loss = 0): void {
  s.releases.push({
    id, name, k, q, born: s.t, total: v, remaining: v, loss: loss >= C.patch.minimum ? loss : 0, hotfix: 0, cutAt: -1, cutBy: 1,
  });
}

export function setRep(s: StudioSlice, rep: number, ctx: Ctx): void {
  s.rep = clamp(rep, ctx.owned('studio.thick') ? C.rep.thickFloor : C.rep.floor, C.rep.cap);
}

function deskStory(s: StudioSlice, ctx: Ctx): void {
  if (s.shipped === C.desk.rentAfter) ctx.log(`Rent is $${C.desk.rent} a second. It has always been $${C.desk.rent} a second. You had been too busy to look.`);
  if (s.shipped === C.desk.streamerShip) {
    s.boost = C.desk.streamerBoost;
    s.boostWhy = 'a streamer is waiting';
    ctx.log('A streamer plays it for eleven minutes. For nine of them they are looking for the options menu. They would like to see your next one.', 'event');
  }
  if (s.shipped === C.desk.drawingShip) {
    ctx.log('A player has emailed you a drawing. It is of the two of you: you, and the game.', 'event');
    ctx.unlockCodex('studio.drawing');
  }
}

export const shipsForAdvert = (ctx: Ctx) => (ctx.state.meta.loop > 1 ? C.unlock2.shipsLater : C.unlock2.ships);
export function advertOut(s: StudioSlice, ctx: Ctx): boolean {
  return s.stage === 1 && s.shipped > 0 && (s.shipped >= shipsForAdvert(ctx) || s.cash >= C.unlock2.cash);
}

// ---- Tails and patches ----

function tickReleases(s: StudioSlice, dt: number, ctx: Ctx): number {
  const share = decayShare(dt, tailTau(s));
  let income = 0;
  for (const g of s.releases) {
    const pay = g.remaining * share;
    g.remaining -= pay;
    income += pay;
    if (g.loss > 0) {
      const age = s.t - g.born;
      if (age >= C.patch.delay && ctx.pips('studio.hotfix') > 0) g.hotfix += dt;
      if (age >= C.patch.delay + C.patch.window) {
        const fixed = g.hotfix >= C.patch.window * 0.7;
        const cut = 1 - g.loss * (fixed ? C.patch.hotfix : 1);
        g.remaining *= cut;
        g.cutAt = s.t;
        g.cutBy = cut;
        g.loss = 0;
        ctx.stat('studio.patches');
        if (!ctx.offline && ctx.readStat('studio.patches') % 4 === 1) {
          ctx.unlockCodex('studio.buried');
          ctx.log(fixed ? `Day-One Patch for ${g.name}. It is smaller than the game, just.`
            : `Day-One Patch for ${g.name}. The checkers had reported no problems. They still do.`, 'event');
        }
      }
    }
  }
  if (s.releases.length > 1 && s.t - s.releases[0]!.born > RELEASE_MEMORY) s.releases.shift();
  s.cash += income;
  s.revenue += income;
  return income / dt;
}

// ---- The rack ----

export function place(s: StudioSlice, ctx: Ctx, i: number, kind: number, mode: Plan['mode'] = 'work'): boolean {
  if (s.stage !== 3 || !(i >= 0 && i < slotCount) || !(kind >= 0 && kind <= FAN)) return false;
  if (s.rack[i]?.kind === kind) return false;
  const cost = rigPrice(s, ctx, kind) - refundOf(s, ctx, i);
  if (s.cash < cost) return false;
  s.cash -= cost;
  if (kind !== FAN && s.rack.some((r, j) => r && j !== i && r.kind !== FAN && r.kind !== kind) && ctx.challenge('studio.onerig')) ctx.breakChallenge();
  s.rack[i] = { kind, mode: kind === FAN ? 'work' : mode, temp: s.rack[i]?.temp ?? (ctx.variation('winter') ? C.winter.ambient : C.heat.ambient) };
  if (kind !== FAN && mode === 'work' && s.pucks.every((w) => w[LOCAL] === 0)) {
    // A rig with nothing routed to it would only cost money.
    const w: Bary = [0, 1 - C.firstLocal, C.firstLocal];
    s.pucks[CONTENT] = [...w];
    s.pref[CONTENT] = [...w];
    resplit(s);
    ctx.log('The Content puck slides toward the garage. Drag any puck to change who makes what.');
  }
  ctx.stat('beats');
  return true;
}

export const rackPower = (s: StudioSlice) =>
  s.rack.reduce((a, r) => a + (r && r.kind !== FAN && r.mode !== 'idle' ? C.rigs[r.kind]!.power : 0), 0);

/** Buys the most useful affordable step toward `plan`: fill empty slots, then trade up. */
export function buildStep(s: StudioSlice, ctx: Ctx, plan: readonly (Plan | null)[], budget: number): boolean {
  let best = -1, bestKind = 0, bestScore = 0;
  const spare = breakerRating(ctx) - rackPower(s);
  const price = C.rigs.map((_, k) => rigPrice(s, ctx, k));
  const fan = rigPrice(s, ctx, FAN);
  // Under One Rig a mixed blueprint is rebuilt in a single type: the one already racked, else the blueprint's first.
  const only = ctx.challenge('studio.onerig')
    ? (s.rack.find((r) => r && r.kind !== FAN) ?? plan.find((w) => w && w.kind !== FAN))?.kind
    : undefined;
  plan.forEach((want, i) => {
    if (!want) return;
    const have = s.rack[i];
    if (want.kind === FAN) {
      if (!have && fan <= budget && rigPriceWorth(s) > fan) { if (bestScore < 1) { best = i; bestKind = FAN; bestScore = 1; } }
      return;
    }
    if (have?.kind === FAN) return;
    for (let k = only ?? 0; k <= (only ?? want.kind); k++) {
      const rig = C.rigs[k]!, old = have ? C.rigs[have.kind]! : null;
      if (old && k <= have!.kind) continue;
      const cost = price[k]! - (have ? refundOf(s, ctx, i) : 0);
      if (cost > budget || rig.power - (old?.power ?? 0) > spare) continue;
      const score = (rig.work - (old?.work ?? 0)) / Math.max(1, cost);
      if (score > bestScore) { best = i; bestKind = k; bestScore = score; }
    }
  });
  return best >= 0 && place(s, ctx, best, bestKind, plan[best]!.mode);
}
/** Rough value of the rigs in place; fans are bought once they cost less than this. */
const rigPriceWorth = (s: StudioSlice) =>
  s.rack.reduce((a, r) => a + (r && r.kind !== FAN ? C.rigs[r.kind]!.cost : 0), 0) * 0.15;

function tickRack(s: StudioSlice, r: Rates, dt: number, ctx: Ctx): void {
  const temps = heatMap(s.rack, heatOptions(s, ctx));
  s.rack.forEach((rig, i) => { if (rig) rig.temp = approach(rig.temp, temps[i]!, dt, C.heat.tau); });
  s.overclock = Math.max(0, s.overclock - dt);
  s.rigIdle = Math.max(0, s.rigIdle - dt);
  if (s.tripped > 0) {
    s.tripped = Math.max(0, s.tripped - dt);
    if (s.tripped === 0) ctx.log('The rigs come back one at a time, each pretending it never left.', 'event');
  }
  if (ctx.offline) return;
  const rating = breakerRating(ctx);
  if (s.tripped <= 0 && r.power > rating && ctx.rng.chance(1 - Math.exp(-C.breaker.hazard * dt * (r.power / rating)))) {
    s.tripped = C.breaker.remoteReset;
    ctx.log('The breaker trips. For a moment you can hear birds.', 'event');
  }
  s.overclockIn -= dt;
  if (s.overclockIn <= 0) {
    s.overclockIn = C.overclock.every;
    if (rackPower(s) > 0 && s.tripped <= 0) {
      if (ctx.owned('studio.night')) {
        if (hottestIf(s, ctx) < C.overclock.limit) s.overclock = C.overclock.seconds;
      } else {
        ctx.pushDecision({
          id: 'studio.overclock', title: 'Cheap power', body: `The grid has more wind than it can use. Rigs at x${C.overclock.work} for ${C.overclock.seconds} s, and ${C.overclock.heat} degrees hotter.`,
          timeout: C.overclock.answer, default: 1,
          options: [{ label: 'Overclock', action: 'overclock', hint: `Hottest rig would reach ${hottestIf(s, ctx).toFixed(0)} degrees.` }, { label: 'Leave them be' }],
        });
      }
    }
  }
}
export const hottestIf = (s: StudioSlice, ctx: Ctx) => {
  const temps = heatMap(s.rack, { ...heatOptions(s, ctx), overclock: true });
  return s.rack.reduce((m, r, i) => (r && r.kind !== FAN && r.mode !== 'idle' ? Math.max(m, temps[i]!) : m), 0);
};

/** Load Balancer: lean toward the pool that will finish first, then drift home to the preference. */
function balance(s: StudioSlice, r: Rates, dt: number): void {
  const p = s.project;
  if (!p) return;
  let cloud = 0, local = 0;
  for (const c of p.cards) if (c.type !== SPARK) { cloud += c.todo[CLOUD]; local += c.todo[LOCAL]; }
  const ec = cloud / Math.max(0.01, r.cloud), el = local / Math.max(0.01, r.local);
  const from = ec > el * C.balancer.slack + 1 ? CLOUD : el > ec * C.balancer.slack + 1 ? LOCAL : -1;
  for (let type = 0; type < SPARK; type++) {
    const w = s.pucks[type]!;
    if (from < 0) s.pucks[type] = mixBary(w, s.pref[type]!, C.balancer.home * Math.min(1, dt));
    else {
      const move = Math.min(w[from === CLOUD ? 1 : 2], C.balancer.speed * Math.min(2, dt));
      const next = [...w] as Bary;
      next[from === CLOUD ? 1 : 2] -= move;
      next[from === CLOUD ? 2 : 1] += move;
      s.pucks[type] = next;
    }
  }
  resplit(s);
}

// ---- Automations ----

export const AUTO_BUY = ['studio.keyboard', 'studio.monitor', 'studio.generation', 'studio.seat', 'studio.breaker'];
export const unlockPrice = (s: StudioSlice) => (s.stage === 2 ? C.unlock3 : C.unlock4);
export const isSaving = (s: StudioSlice) => s.stage > 1 && s.cash >= C.saveFrom * unlockPrice(s);
/** Cash an automatic buyer may spend now. */
export function spendable(s: StudioSlice, reserve: number): number {
  if (isSaving(s)) return 0;
  const bill = s.project ? s.project.cards.reduce((a, c) => a + c.todo[CLOUD], 0) * C.seat.price : 0;
  return s.cash * (1 - reserve) - Math.max(0, bill - 0.5 * tailsLeft(s)) - C.workingSeconds * s.flow.power;
}
/** Whether a pip setup can use another of this upgrade. */
export function worthBuying(s: StudioSlice, ctx: Ctx, id: string): boolean {
  if (id === 'studio.seat') return !ctx.challenge('studio.solo') && seatCount(s, ctx) < C.seat.perPip * Math.max(1, ctx.pipsPlaced('studio.direct'));
  if (id === 'studio.breaker') return rackPower(s) > breakerRating(ctx) * 0.8;
  if (id === 'studio.keyboard') return ctx.pipsPlaced('studio.hands') > 0;
  if (id === 'studio.monitor') return ctx.pipsPlaced('studio.review') > 0;
  return true;
}
export function cheapestUpgrade(s: StudioSlice, ctx: Ctx, budget: number): string | null {
  let best: string | null = null, price = budget;
  for (const id of AUTO_BUY) {
    if (!ctx.canBuy(id) || !worthBuying(s, ctx, id)) continue;
    const c = ctx.cost(id);
    if (c <= price) { best = id; price = c; }
  }
  return best;
}

function automate(s: StudioSlice, r: Rates, dt: number, ctx: Ctx): void {
  if (ctx.owned('studio.scope') && s.prefs.scope && !s.project) startProject(s, s.stage === 1 ? 1 : bestFormat(s, ctx, r), ctx);
  if (s.project && ctx.owned('studio.ship') && s.prefs.ship) {
    const a = assess(s.project, s.stage);
    if (a.ready) {
      const improving = r.review + r.lint > 0 || a.spark < 0.999;
      const want = s.festival > 0 ? Math.max(s.prefs.minQ, C.events.festival.q) : s.prefs.minQ;
      if (a.q >= want || s.project.waited >= C.shipPatience || !improving) ship(s, ctx);
    }
  }
  if (!ctx.every(1)) return;
  if (ctx.owned('studio.purchasing') && s.prefs.buy && s.stage > 1) {
    const id = cheapestUpgrade(s, ctx, spendable(s, s.prefs.reserve));
    if (id) ctx.buy(id);
  }
  if (ctx.owned('studio.rack') && s.prefs.rack !== false && s.stage === 3) {
    for (let i = 0; i < Math.max(1, Math.min(4, dt)); i++) if (!buildStep(s, ctx, s.plan, spendable(s, s.prefs.reserve))) break;
  }
}

// ---- Forecast ----

function forecast(s: StudioSlice, r: Rates, ctx: Ctx, overhead: number): void {
  s.runway = s.strictRunway = null;
  if (s.stage === 1) return;
  const tails = s.releases.reduce((a, g) => a + g.remaining, 0) / tailTau(s);
  const cloud = s.project ? r.cloud * C.seat.price : 0;
  const burn = overhead + s.flow.power + Math.max(s.flow.cloud, cloud * 0.5) - Math.min(s.income, tails);
  if (s.cash <= 0) { s.runway = s.strictRunway = 0; return; }
  if (burn <= 0) return;
  const eta = s.cash / burn;
  if (eta > 3600) return;
  s.strictRunway = eta;
  const p = s.project;
  if (p) {
    // A launch that is close and large enough keeps the lights on.
    const a = assess(p, s.stage);
    const wait = (1 - a.progress) * p.S / Math.max(0.1, r.you + r.cloud + r.local);
    if (wait < eta && launchValue(s, ctx, p.S, a.q) * p.deal > burn * (wait + tailTau(s))) return;
  }
  // Every run opens by spending money it has not earned yet.
  if (s.t < C.calm.until && eta > C.calm.above) return;
  s.runway = eta;
}

// ---- Tick ----

/** Fields added after the first saves were written. */
function adoptOldSave(s: StudioSlice): void {
  Object.assign(s, { pitch: '', offer: null, offerLeft: 0, festival: 0, remastered: false, lately: [], brokeAt: -BROKE_SILENCE, heard: [] });
  if (s.project) s.project.deal = 1;
}

export function tick(s: StudioSlice, dt: number, ctx: Ctx): void {
  if (s.heard === undefined) adoptOldSave(s);
  if (s.montage > 0) {
    const before = Math.ceil(s.montage);
    s.montage = Math.max(0, s.montage - dt);
    for (let i = Math.ceil(s.montage); i < before; i++) ctx.log(MONTAGE[MONTAGE.length - 1 - i] ?? MONTAGE[0]!);
    return;
  }
  if (s.offer) {
    s.offerLeft -= dt;
    if (s.offerLeft <= 0 || ctx.offline) choosePitch(s, s.offer[0]!, ctx);
    return;
  }
  if (s.closing > 0) {
    s.closing = Math.max(1e-3, s.closing - dt);
    return;
  }
  s.t += dt;
  if (s.stage === 1) tickDesk(s, dt, ctx);
  const r = rates(s, ctx);
  let cloudBill = 0;
  if (s.stage > 1) {
    if (s.stage === 3) {
      tickRack(s, r, dt, ctx);
      if (ctx.owned('studio.balancer')) balance(s, r, dt);
    }
    const used = tickStudio(s, r, dt, ctx);
    const free = s.stage === 2 && s.t < C.freeMonth && ctx.resets(2) === 0;
    cloudBill = free ? 0 : used * C.seat.price;
  }
  if (s.project && assess(s.project, s.stage).ready) s.project.waited += dt;

  const income = tickReleases(s, dt, ctx);
  s.income = approach(s.income, income, dt, C.incomeTau);
  s.peak = Math.max(s.peak, s.income);
  ctx.statMax('studio.peak', s.peak);
  const overhead = overheadOf(s, floodX(s, ctx));
  const power = r.power * C.local.electricity;
  s.cash -= cloudBill + (overhead + power) * dt;
  if (s.stage === 1) s.cash = Math.max(0, s.cash);
  s.flow.cloud = approach(s.flow.cloud, cloudBill / dt, dt, C.incomeTau);
  s.flow.power = power;
  s.outage = Math.max(0, s.outage - dt);

  automate(s, r, dt, ctx);
  forecast(s, r, ctx, overhead);
  if (s.stage > 1) {
    if (s.cash < 0) {
      if (s.broke === 0) {
        ctx.clearDecisions();
        if (s.t - s.brokeAt >= BROKE_SILENCE) ctx.log('The account is empty. The seats stop mid-sentence.', 'event');
        s.brokeAt = s.t;
      }
      s.broke += dt;
    } else {
      // Hovering around zero must not restart the grace period.
      s.broke = s.cash > C.solvent * overhead ? 0 : Math.max(0, s.broke - dt);
    }
    const x = floodX(s, ctx);
    const next = TIDE[s.stage]![s.tide];
    if (next && x >= next[0]) {
      s.tide++;
      ctx.log(next[1]);
      ctx.stat('beats');
      if (s.tide === 2) ctx.unlockCodex('studio.flood');
    }
  }
  if (s.festival > 0) {
    s.festival = Math.max(0, s.festival - dt);
    if (s.festival === 0) {
      setRep(s, s.rep - C.events.festival.miss, ctx);
      ctx.log('The festival fills your slot with a talk about pipelines. The talk is well attended.', 'event');
    }
  }
  if (!ctx.offline && s.stage > 1 && s.cash >= 0) {
    s.nextEvent -= dt;
    if (s.nextEvent <= 0) {
      const remark = ctx.rng.chance(C.events.remark);
      s.nextEvent = remark || !rollEvent(s, ctx) ? C.events.retry : ctx.rng.range(C.events.gap[0]!, C.events.gap[1]!);
      if (remark) ctx.log(ctx.rng.pick(s.stage === 3 ? AMBIENT_GARAGE : AMBIENT_SUB));
    }
  }
}

export const graceLeft = (s: StudioSlice, ctx: Ctx) => C.grace + ctx.failDelay - s.broke;

export function nameGame(s: StudioSlice, name: string, ctx: Ctx): void {
  const clean = String(name ?? '').trim().slice(0, 40) || 'Untitled';
  ctx.legacy.firstGameName = clean;
  const g = s.releases[0];
  if (g) g.name = clean;
  ctx.log(`It is called ${clean} now. It was always called ${clean}.`);
  ctx.pushDecision({
    id: 'studio.credits', title: 'The credits', body: 'There is room for one name. Everyone will assume it is a team.', default: 0,
    input: { value: ctx.inherited?.person || ctx.rng.pick(devNames(tagsOf(ctx))), maxLength: 24 }, options: [{ label: 'Roll them', action: 'nameDev', useInput: true }],
  });
}
