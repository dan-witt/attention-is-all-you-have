import type { BaseSlice, Ctx, FailInfo } from '../../core/types.ts';
import { WEB } from '../../config/web.ts';
import { clamp, clamp01 } from '../../core/math.ts';
import {
  CAPSTONES, CENTRE, COMPUTE, CULTURE, ENERGY, FACES, FACES_OF, FIELDS, GOVERNANCE, MEDICINE, NODES, OUTER, ROBOTICS,
  adjacentFields, pairKey,
} from './topology.ts';
import {
  ACCORD_LINE, AGAIN_LINES, CAUGHT_LINE, CHAPTERS, CLOSING_LINE, CONVERGED_LINE, FAIT_LINE, HELD_LINE, HUM_LINE, LABS, LEAK_LINES, LETTERS, MOOD_LINES,
  NODE_TEXT, PROJECTS, RELEASE_LINES, RUNAWAY_LINES, SENATORS, TOWNS, WE_LINES, WITNESS_AT, farewells, type Door,
} from './text.ts';

export const TODO = 0, WAITING = 1, RELEASED = 2;

export interface WebNode {
  state: 0 | 1 | 2;
  /** Research points invested. */
  progress: number;
  door: Door | null;
  /** Share of the released effect in force, 0..1. Licensed nodes ramp up. */
  effect: number;
  /** A town that declined halves the effect for good. */
  cap: number;
  /** Cost multiplier from a shared project. */
  cost: number;
  /** Research points put in by agents; once finished, their share of the work, or 0 if the node was proven before. */
  unread: number;
  /** Loop Gain it adds since it was finished. */
  gain: number;
  /** Prior Art: held by the other power until repaired. */
  prior: boolean;
}

export interface WebSlice extends BaseSlice {
  phase: 'web' | 'runaway' | 'gold' | 'letting' | 'over';
  nodes: WebNode[];
  trust: number;
  upheaval: number;
  agents: number;
  agentsUsed: boolean;
  /** One entry per working agent, the free one from Hands for the Cloud last. */
  slots: { node: number | null; field: number }[];
  secrets: { node: number; left: number }[];
  quietUsed: number;
  /** Research paid by licences that has no node to go to yet. */
  spare: number;
  projects: Record<string, 'ready' | 'done'>;
  diplomat: { a: number; b: number; left: number } | null;
  gainShift: number;
  runFactor: number;
  decayFactor: number;
  mapped: boolean;
  timers: { burst: number; frozen: number; freeAgent: number; moratorium: number };
  race: { node: number; left: number } | null;
  /** Nodes marked by the player. A pip that finishes its node moves to the first open one. */
  queue: number[];
  /** Pips that came off finished work and wait for a marked node to open. */
  loose: number;
  /** Fields the public asks for and is tired of in this run, or null in the first. */
  mood: { wanted: number; wary: number } | null;
  /** Nodes finished in any run of this layer. */
  proven: number[];
  doors: Door[];
  autoDoors: boolean;
  autoPath: boolean;
  autoProjects: boolean;
  /** Seconds spent with G at 1 or above. */
  closing: number;
  hummed: boolean;
  /** Clock and log position of the runaway or of the ending. */
  scene: { t: number; line: number; caught: number | null };
  farewell: string[];
  accord: boolean;
  chapter: number;
  events: { next: number; bag: string[]; used: string[]; town: string; townNode: number };
  peakGain: number;
  /** Prior Art: seconds until the other power finishes something. */
  rival: number;
}

const freshNode = (): WebNode => ({ state: TODO, progress: 0, door: null, effect: 0, cap: 1, cost: 1, unread: 0, gain: 0, prior: false });

export function init(ctx: Ctx, prev: WebSlice | null): WebSlice {
  const s: WebSlice = {
    owned: {}, phase: 'web', nodes: NODES.map(freshNode), trust: WEB.trust.start, upheaval: 0,
    agents: 0, agentsUsed: false, slots: [], secrets: [], quietUsed: 0, spare: 0, projects: {}, diplomat: null,
    gainShift: 0, runFactor: 1, decayFactor: 1, mapped: false,
    timers: { burst: 0, frozen: 0, freeAgent: 0, moratorium: 0 }, race: null, queue: [], loose: 0, mood: null,
    proven: prev ? [...prev.proven] : [], doors: prev ? [...prev.doors] : FIELDS.map(() => 'open'),
    autoDoors: prev?.autoDoors ?? true, autoPath: prev?.autoPath ?? true, autoProjects: prev?.autoProjects ?? true,
    closing: 0, hummed: false, scene: { t: 0, line: 0, caught: null }, farewell: [], accord: false, chapter: 0,
    events: { next: WEB.event.first, bag: [], used: [], town: '', townNode: -1 }, peakGain: WEB.gain.base, rival: WEB.priorArt.every,
  };
  if (ctx.variation('prior-art')) seedPriorArt(s, ctx);
  if (!prev) {
    ctx.log('The charter is signed. There is a new map on the wall, and nothing on it yet has been let out.');
    ctx.log('The ring came with you. It sits in the corner of the room, not quite silent.', 'event');
  } else {
    ctx.log('A clean board. Some of the pencil marks are yours.');
    const last = prev.mood?.wanted;
    const [wanted, wary] = ctx.rng.shuffle(FIELDS.map((_, i) => i).filter((i) => i !== last)) as [number, number];
    s.mood = { wanted, wary };
    ctx.log(MOOD_LINES[wanted]![0], 'event');
    ctx.log(MOOD_LINES[wary]![1], 'event');
  }
  return s;
}

/** Half the board starts in the hands of another power (Variation, design 5.3). */
function seedPriorArt(s: WebSlice, ctx: Ctx): void {
  for (let ring = 3; ring >= 1; ring--) {
    let left = WEB.priorArt.byRing[ring]!;
    for (const n of ctx.rng.shuffle(NODES.filter((d) => d.ring === ring))) {
      if (left <= 0) break;
      if (ring < 3 && !OUTER[n.i]!.some((j) => s.nodes[j]!.prior)) continue;
      claim(s, n.i);
      left--;
    }
  }
  ctx.log('Half the map is already coloured in, in somebody else\'s hand. They used only the side door.', 'event');
}

function claim(s: WebSlice, i: number): void {
  const n = s.nodes[i]!;
  n.prior = true;
  n.progress = 0;
  n.effect = WEB.priorArt.effect;
}

// Derived values

export const isDone = (s: WebSlice, i: number) => s.nodes[i]!.state !== TODO;
export const passes = (s: WebSlice, i: number) => isDone(s, i) || s.nodes[i]!.prior;
export const doneCount = (s: WebSlice) => { let n = 0; for (const x of s.nodes) if (x.state !== TODO) n++; return n; };
export const priorCount = (s: WebSlice) => { let n = 0; for (const x of s.nodes) if (x.prior) n++; return n; };
export const capstonesDone = (s: WebSlice) => { let n = 0; for (const i of CAPSTONES) if (isDone(s, i)) n++; return n; };
export const faceClosed = (s: WebSlice, f: number) => FACES[f]!.nodes.every((i) => isDone(s, i));

export function isOpen(s: WebSlice, i: number): boolean {
  if (isDone(s, i)) return false;
  if (i === CENTRE) return CAPSTONES.every((c) => isDone(s, c));
  return NODES[i]!.ring === 3 || s.nodes[i]!.prior || OUTER[i]!.some((j) => passes(s, j));
}
export const openNodes = (s: WebSlice) => NODES.filter((n) => isOpen(s, n.i)).map((n) => n.i);

/** Sum of released effects, for one field or for the whole board. */
export function effects(s: WebSlice, field?: number): number {
  let t = 0;
  for (const d of NODES) if (field === undefined || d.field === field) t += s.nodes[d.i]!.effect;
  return t;
}

export function depthFaces(s: WebSlice, field: number): number {
  let n = 0;
  for (const f of FACES) if (f.kind === 'depth' && f.fields[0] === field && faceClosed(s, f.i)) n++;
  return n;
}
/** Neighbouring capstones released through the same door. */
export function keystones(s: WebSlice): number {
  let n = 0;
  for (let k = 0; k < CAPSTONES.length; k++) {
    const a = s.nodes[CAPSTONES[k]!]!, b = s.nodes[CAPSTONES[(k + 1) % CAPSTONES.length]!]!;
    if (a.door !== null && a.door === b.door) n++;
  }
  return n;
}

const baseCost = (i: number) => WEB.ringCost[NODES[i]!.ring]! * (WEB.size[NODES[i]!.ring]?.[NODES[i]!.k] ?? 1);

export function nodeCost(s: WebSlice, i: number, ctx: Ctx): number {
  const d = NODES[i]!, n = s.nodes[i]!;
  let index = 0;
  for (const x of NODES) if ((x.ring === d.ring || d.ring < 3) && isDone(s, x.i)) index++;
  let cost = baseCost(i) * WEB.costGrowth[d.ring]! ** index * n.cost;
  cost *= 1 - WEB.perk.roboticsCost * effects(s, ROBOTICS);
  if (d.field === MEDICINE && s.mapped) cost *= WEB.project.mapCost;
  if (i === CENTRE) cost *= 1 - WEB.keystoneDiscount * keystones(s);
  if (n.prior) cost *= WEB.priorArt.repair;
  else if (i !== CENTRE && ctx.owned('web.usual-path') > 0 && s.proven.includes(i)) cost *= WEB.usualPath.factor;
  if (d.field >= 0 && s.mood?.wanted === d.field) cost *= WEB.mood.cost;
  if (s.race?.node === i) cost *= WEB.copycat.raceCost;
  return cost;
}

/** Research per second of one attention pip, before the field bonus. */
export function slotRate(s: WebSlice, ctx: Ctx): number {
  return WEB.slotRate * WEB.memory.factor ** ctx.owned('web.memory') * WEB.growth ** effects(s)
    * (WEB.trust.base + WEB.trust.span * s.trust / 100) * s.runFactor * ctx.bonus
    * (s.timers.burst > 0 ? WEB.project.foldFactor : 1)
    * (s.timers.moratorium > 0 ? WEB.moratorium.factor : 1);
}
export const fieldFactor = (s: WebSlice, field: number) => (field < 0 ? 1 : 1 + WEB.depthBonus * depthFaces(s, field));
export const agentWeight = (s: WebSlice) => WEB.agentWeight * (1 + WEB.perk.computeAgents * effects(s, COMPUTE));

export const sponsorPost = (i: number) => `web.sponsor.${i}`;
export const HOLD = 'web.hold';

function agentsOn(s: WebSlice, i: number): number {
  let agents = 0;
  for (const a of s.slots) if (a.node === i) agents++;
  return agents ? agents * agentWeight(s) : 0;
}
export const nodeWeight = (s: WebSlice, i: number, ctx: Ctx) => ctx.pipPower(sponsorPost(i)) + agentsOn(s, i);
export function agentShare(s: WebSlice, i: number, ctx: Ctx): number {
  const all = nodeWeight(s, i, ctx);
  return all > 0 ? agentsOn(s, i) / all : 0;
}
export const nodeRate = (s: WebSlice, i: number, ctx: Ctx) => nodeWeight(s, i, ctx) * slotRate(s, ctx) * fieldFactor(s, NODES[i]!.field);
/** Total research per second at work now. */
export function totalRate(s: WebSlice, ctx: Ctx): number {
  let t = 0;
  for (const i of openNodes(s)) t += nodeRate(s, i, ctx);
  return t;
}

/** Loop Gain that a finished node adds, before its door. */
export const nodeGain = (s: WebSlice, i: number) => WEB.gain.node[NODES[i]!.ring]! * (s.proven.includes(i) ? WEB.gain.proven : 1);

export interface GainPart { label: string; value: number }
export function gainParts(s: WebSlice, ctx: Ctx, agents = s.agents, hold = ctx.pips(HOLD)): GainPart[] {
  let doors = 0, unread = 0, finished = 0, prior = 0;
  for (const d of NODES) {
    const n = s.nodes[d.i]!;
    finished += n.gain;
    if (n.prior) prior += WEB.gain.node[d.ring]! + WEB.priorArt.gain;
    if (n.door) doors += WEB.doors[n.door].gain;
    if (n.state !== TODO) unread += n.unread;
  }
  return [
    { label: 'Being here', value: WEB.gain.base },
    { label: 'Agents\' part of Convergence', value: isDone(s, CENTRE) ? 0 : WEB.gain.centre * clamp01(s.nodes[CENTRE]!.unread / nodeCost(s, CENTRE, ctx)) },
    { label: 'Finished nodes', value: finished },
    { label: 'Agents', value: WEB.gain.agent * agents },
    { label: 'Work that only agents have read', value: WEB.gain.unread * unread },
    { label: 'Doors', value: doors },
    { label: 'The other power', value: prior },
    { label: 'Governance', value: -WEB.gain.governance * effects(s, GOVERNANCE) },
    { label: 'Hold', value: -WEB.gain.hold * hold },
    { label: 'Constitutional Habit', value: -WEB.habit.gain * ctx.owned('web.habit') },
    { label: 'Projects and agreements', value: s.gainShift },
  ];
}
export function gain(s: WebSlice, ctx: Ctx, agents?: number, hold?: number): number {
  let g = 0;
  for (const p of gainParts(s, ctx, agents, hold)) g += p.value;
  return Math.max(0, g);
}

/**
 * What Loop Gain comes to when the work under way has landed and gone out through the Open door,
 * and how many more nodes fit below 1 if nothing else changes. `all` means the whole board fits.
 */
export function outlook(s: WebSlice, ctx: Ctx): { gain: number; room: number; all: boolean } {
  const out = (i: number) => WEB.doors.open.gain - (NODES[i]!.field === GOVERNANCE ? WEB.gain.governance : 0);
  const worked = (i: number) => isOpen(s, i) && nodeWeight(s, i, ctx) > 0;
  let g = gain(s, ctx);
  for (const n of NODES) if (s.nodes[n.i]!.state === WAITING) g += out(n.i);
  const left = NODES.filter((n) => n.i !== CENTRE && !isDone(s, n.i)).map((n) => ({ i: n.i, now: worked(n.i), ring: n.ring }))
    .sort((a, b) => Number(b.now) - Number(a.now) || b.ring - a.ring);
  let soon = g, room = 0, shut = g >= 1;
  for (const n of left) {
    g += nodeGain(s, n.i) + out(n.i);
    if (n.now) soon = g;
    if (g >= 1) shut = true;
    if (!shut) room++;
  }
  return { gain: Math.max(0, soon), room, all: !shut };
}

export const upheavalOf = (s: WebSlice, i: number, ctx: Ctx) =>
  WEB.upheaval.byRing[NODES[i]!.ring]! * (1 - WEB.perk.cultureUpheaval * effects(s, CULTURE))
  * (1 + WEB.sensesUpheaval * Math.max(0, ctx.trait('senses')))
  * (s.mood?.wary === NODES[i]!.field ? WEB.mood.upheaval : 1)
  * (s.proven.includes(i) && !s.nodes[i]!.prior && ctx.owned('web.usual-path') > 0 ? WEB.provenUpheaval : 1);
export const upheavalDecay = (s: WebSlice) =>
  WEB.upheaval.decay * s.decayFactor * (1 + WEB.perk.energyDecay * effects(s, ENERGY));

export const grace = (ctx: Ctx) => WEB.grace + ctx.failDelay;
export const sceneLength = (s: WebSlice) =>
  s.phase === 'letting' ? s.farewell.length * WEB.letGo.perPip + WEB.letGo.reverse
    : s.scene.caught !== null ? s.scene.caught + WEB.runaway.caughtEnd : WEB.runaway.end;

export function fail(s: WebSlice, ctx: Ctx): FailInfo | null {
  if (s.phase === 'runaway') {
    const cause = s.scene.caught !== null ? 'interrupted' : 'runaway';
    return { cause, label: 'The loop has closed', eta: sceneLength(s) - s.scene.t };
  }
  if (s.phase !== 'web') return null;
  const g = gain(s, ctx);
  if (g >= 1) return { cause: 'runaway', label: 'The loop closes', eta: Math.max(0.1, grace(ctx) - s.closing) };
  // Loop Gain moves in steps, so the forecast is when enough of the current work lands.
  const etas: [number, number][] = [];
  let climb = Infinity;
  for (const i of openNodes(s)) {
    const rate = nodeRate(s, i, ctx);
    if (i === CENTRE) {
      const byAgents = rate * agentShare(s, i, ctx), left = (nodeCost(s, i, ctx) - s.nodes[i]!.progress) / rate;
      const reach = ((1 - g) / WEB.gain.centre) * nodeCost(s, i, ctx) / byAgents;
      if (byAgents > 0 && reach < left) climb = reach;
    } else if (rate > 0) etas.push([(nodeCost(s, i, ctx) - s.nodes[i]!.progress) / rate, nodeGain(s, i)]);
  }
  etas.sort((a, b) => a[0] - b[0]);
  let reached = g, landing = Infinity;
  for (const [at, step] of etas) {
    reached += step;
    if (reached >= 1 - 1e-9) { landing = at; break; }
  }
  const eta = Math.min(climb, landing);
  return eta === Infinity ? null : { cause: 'runaway', label: 'The loop closes', eta: Math.max(0.1, eta + grace(ctx)) };
}

// Changes

export function changeTrust(s: WebSlice, ctx: Ctx, by: number): void {
  const loss = by < 0 ? 1 - WEB.sensesTrustLoss * Math.max(0, -ctx.trait('senses')) : 1;
  s.trust = clamp(s.trust + by * loss, 0, 100);
}
export const addUpheaval = (s: WebSlice, by: number) => { s.upheaval = Math.max(0, s.upheaval + by); };

function finish(s: WebSlice, i: number, ctx: Ctx): void {
  const n = s.nodes[i]!, post = sponsorPost(i), pips = ctx.pipsPlaced(post);
  if (pips) ctx.placePip(post, -pips);
  s.loose += pips;
  const repaired = n.prior;
  const unread = s.proven.includes(i) ? 0 : clamp01(n.unread / n.progress);
  Object.assign(n, { state: WAITING, progress: 0, effect: 0, prior: false, unread, gain: nodeGain(s, i) } satisfies Partial<WebNode>);
  s.queue = s.queue.filter((q) => q !== i);
  for (const a of s.slots) if (a.node === i) { a.node = null; a.field = NODES[i]!.field; }
  if (s.race?.node === i) {
    s.race = null;
    ctx.log(`You were first with ${NODES[i]!.name}. The other lab sends a fruit basket with no note.`, 'event');
  }
  ctx.stat('beats');
  ctx.stat('web.nodes');
  if (i === CENTRE) {
    converge(s, ctx);
    return;
  }
  const again = s.proven.includes(i);
  if (!again) s.proven.push(i);
  const text = again ? ctx.rng.pick(AGAIN_LINES).replace('{node}', NODES[i]!.name) : NODE_TEXT[NODES[i]!.name]![1].replace('{game}', ctx.legacy.firstGameName || 'your first game');
  ctx.log(repaired ? `${NODES[i]!.name} is taken apart, understood, and put back together properly.` : text, again ? 'event' : 'narration');

  for (const f of FACES_OF[i]!) {
    const face = FACES[f]!;
    if (!faceClosed(s, f)) continue;
    if (face.kind === 'bridge') unlockProject(s, pairKey(face.fields[0]!, face.fields[1]!), ctx);
  }
}

/** Sends pips from finished work to the open marked nodes, cheapest first. Pips taken back by hand stay in the header. */
function advanceQueue(s: WebSlice, ctx: Ctx): void {
  s.loose = Math.min(s.loose, ctx.freePips);
  while (s.loose > 0) {
    const open = s.queue.filter((x) => isOpen(s, x));
    if (open.length === 0) return;
    const q = open.reduce((a, b) => (nodeCost(s, b, ctx) < nodeCost(s, a, ctx) ? b : a));
    if (!ctx.placePip(sponsorPost(q), 1)) return;
    s.queue = s.queue.filter((x) => x !== q);
    s.loose--;
  }
}

/** Marks everything left in a field, rim first, or clears its marks if all of it is marked. */
export function markField(s: WebSlice, field: number, ctx: Ctx): void {
  const left = NODES.filter((n) => n.field === field && !isDone(s, n.i) && ctx.pipsPlaced(sponsorPost(n.i)) === 0).map((n) => n.i);
  const fresh = left.filter((i) => !s.queue.includes(i));
  s.queue = fresh.length ? [...s.queue, ...fresh] : s.queue.filter((i) => !left.includes(i));
  // A field marked with free pips in hand starts at once.
  if (fresh.length) s.loose = ctx.freePips;
}

function unlockProject(s: WebSlice, key: string, ctx: Ctx): void {
  if (s.projects[key]) return;
  s.projects[key] = 'ready';
  const p = PROJECTS[key]!;
  ctx.log(`${FIELDS[p.a]!.name} and ${FIELDS[p.b]!.name} have found something to talk about: ${p.name}.`, 'event');
}

export function release(s: WebSlice, i: number, door: Door, ctx: Ctx): void {
  const n = s.nodes[i];
  if (!n || n.state !== WAITING || i === CENTRE) return;
  const rule = WEB.doors[door], d = NODES[i]!;
  addUpheaval(s, upheavalOf(s, i, ctx));
  n.state = RELEASED;
  n.door = door;
  n.effect = door === 'licensed' ? 0 : n.cap;
  let trust = rule.trust + (d.field === MEDICINE ? WEB.perk.medicineTrust : 0);
  if (door === 'open' && s.mood?.wanted === d.field) trust += WEB.mood.trust;
  if (door === 'open' && ctx.legacy.modelTraits.includes('Candid')) trust += WEB.candidTrust;
  changeTrust(s, ctx, trust);
  if (door === 'licensed') s.spare += WEB.doors.licensed.refund * baseCost(i);
  if (door === 'quiet') {
    s.quietUsed++;
    const rate = WEB.secret.rate * (ctx.legacy.modelTraits.includes('Discreet') ? WEB.discreetLeak : 1);
    s.secrets.push({ node: i, left: -Math.log(1 - ctx.rng.next()) / rate });
  }
  ctx.stat('beats');
  ctx.stat(`web.door.${door}`);
  ctx.unlockCodex('web.doors');
  ctx.log(ctx.rng.pick(RELEASE_LINES[door]).replace('{node}', d.name), 'event');
}

export function runProject(s: WebSlice, key: string, ctx: Ctx): void {
  if (s.projects[key] !== 'ready') return;
  s.projects[key] = 'done';
  const P = WEB.project;
  switch (key) {
    case '0-1': s.timers.freeAgent = P.freeAgent; break;
    case '1-2': changeTrust(s, ctx, P.gentle); break;
    case '2-3': changeTrust(s, ctx, P.drill); break;
    case '3-4': s.decayFactor *= P.meter; break;
    case '4-5': changeTrust(s, ctx, P.eveningTrust); addUpheaval(s, P.eveningUpheaval); break;
    case '0-5': changeTrust(s, ctx, P.songTrust); s.gainShift += P.songGain; break;
    case '0-2': s.mapped = true; break;
    case '0-3': s.gainShift += P.audit; break;
    case '0-4': s.runFactor *= P.night; break;
    case '1-3': s.secrets = []; break;
    case '1-4': s.timers.burst = P.foldSeconds; break;
    case '1-5': changeTrust(s, ctx, P.puppets); break;
    case '2-4': changeTrust(s, ctx, P.warm); break;
    case '2-5': addUpheaval(s, P.funerals); ctx.unlockCodex('web.funerals'); break;
    case '3-5': s.timers.frozen = P.holiday; break;
  }
  ctx.stat('beats');
  ctx.stat('web.projects');
  ctx.log(PROJECTS[key]!.text);
}

/** A Diplomat may link any two finished nodes whose fields have no Project yet. */
export function canLink(s: WebSlice, a: number, b: number): boolean {
  const x = NODES[a], y = NODES[b];
  return s.phase === 'web' && !s.diplomat && !!x && !!y && x.field >= 0 && y.field >= 0 && x.field !== y.field
    && isDone(s, a) && isDone(s, b) && !s.projects[pairKey(x.field, y.field)];
}
/** Finished nodes that could link two fields, or null. */
export function linkFor(s: WebSlice, key: string): [number, number] | null {
  const p = PROJECTS[key];
  if (!p || s.projects[key]) return null;
  const pick = (f: number) => NODES.findLast((n) => n.field === f && isDone(s, n.i))?.i;
  const a = pick(p.a), b = pick(p.b);
  return a !== undefined && b !== undefined && canLink(s, a, b) ? [a, b] : null;
}
export function sendDiplomat(s: WebSlice, a: number, b: number, ctx: Ctx): void {
  if (!canLink(s, a, b) || !ctx.holdPips(WEB.diplomatSeconds, 'Diplomat')) return;
  s.diplomat = { a, b, left: WEB.diplomatSeconds };
  ctx.stat('beats');
  ctx.log(`You take ${NODES[a]!.name} to lunch with ${NODES[b]!.name}. They have never met.`);
}

export function setAgents(s: WebSlice, n: number, ctx: Ctx): void {
  const next = clamp(Math.round(n), 0, WEB.maxAgents);
  if (s.phase !== 'web' || next === s.agents) return;
  ctx.log(next > s.agents
    ? next === 1 ? 'You hand over a corner of the board. It says it will be careful with it.' : 'Another researcher starts. It has already chosen a desk.'
    : next === 0 ? 'You call them all back. They come at once. They were nearly finished.' : 'You call one back. It leaves very tidy notes.');
  s.agents = next;
  if (next > 0) s.agentsUsed = true;
}

// Tick

const down = (x: number, dt: number) => Math.max(0, x - dt);

export function tick(s: WebSlice, dt: number, ctx: Ctx): void {
  if (s.phase === 'runaway' || s.phase === 'letting') {
    tickScene(s, dt, ctx);
    return;
  }
  if (s.phase === 'over') return;
  tickSociety(s, dt, ctx);
  tickAutomation(s, ctx);
  tickAgents(s, ctx);
  tickResearch(s, dt, ctx);
  if (s.phase === 'web') advanceQueue(s, ctx);
  if (ctx.offline) return;
  tickEvents(s, dt, ctx);
  if (s.phase !== 'web') return;
  if (ctx.variation('prior-art')) tickRival(s, dt, ctx);
  tickLoop(s, dt, ctx);
}

function tickSociety(s: WebSlice, dt: number, ctx: Ctx): void {
  const t = s.timers;
  if (t.moratorium > 0) {
    t.moratorium = down(t.moratorium, dt);
    if (t.moratorium === 0) {
      s.trust = Math.max(s.trust, WEB.moratorium.trust);
      ctx.log('The Moratorium is lifted. You are allowed to be curious again, within reason.', 'event');
    }
  }
  t.burst = down(t.burst, dt);
  t.freeAgent = down(t.freeAgent, dt);
  if (t.frozen > 0) t.frozen = down(t.frozen, dt);
  else {
    if (!ctx.offline && s.upheaval > WEB.upheaval.limit) {
      changeTrust(s, ctx, -(s.upheaval - WEB.upheaval.limit) * WEB.upheaval.drain * dt);
      ctx.unlockCodex('web.upheaval');
    }
    s.upheaval = down(s.upheaval, upheavalDecay(s) * dt);
  }
  for (const n of s.nodes) {
    if (n.state === RELEASED && n.effect < n.cap) n.effect = Math.min(n.cap, n.effect + dt / WEB.doors.licensed.ramp);
  }
  if (!ctx.offline) {
    for (const x of s.secrets) x.left -= dt;
    for (const x of s.secrets.filter((y) => y.left <= 0)) {
      changeTrust(s, ctx, WEB.secret.trust);
      ctx.stat('beats');
      ctx.log(ctx.rng.pick(LEAK_LINES).replace('{node}', NODES[x.node]!.name), 'event');
    }
    s.secrets = s.secrets.filter((y) => y.left > 0);
    if (s.trust <= 0 && t.moratorium === 0) {
      t.moratorium = WEB.moratorium.seconds;
      ctx.stat('beats');
      ctx.log('A Moratorium. For one minute the world would like you to stop, and stands in the doorway until you do.', 'event');
    }
  }
  if (ctx.challenge('web.consensus') && s.trust < WEB.trust.start - 1e-6) ctx.breakChallenge();
  if (s.diplomat) {
    s.diplomat.left -= dt;
    if (s.diplomat.left <= 1e-9) {
      const { a, b } = s.diplomat;
      s.diplomat = null;
      s.loose++;
      unlockProject(s, pairKey(NODES[a]!.field, NODES[b]!.field), ctx);
    }
  }
  if (s.race) {
    s.race.left -= dt;
    if (s.race.left <= 0) {
      ctx.log(`The other lab announces ${NODES[s.race.node]!.name} first. Theirs is beige.`, 'event');
      s.race = null;
    }
  }
}

function tickAutomation(s: WebSlice, ctx: Ctx): void {
  if (s.autoDoors && ctx.owned('web.open-door') > 0) {
    for (const d of NODES) {
      if (s.nodes[d.i]!.state === WAITING && s.upheaval + upheavalOf(s, d.i, ctx) <= WEB.upheaval.pace) {
        release(s, d.i, s.doors[d.field]!, ctx);
      }
    }
  }
  if (s.autoPath && ctx.owned('web.usual-path') > 0) {
    for (const i of s.proven) {
      if (ctx.freePips <= 0) break;
      const room = isOpen(s, i) ? WEB.pipRoom[NODES[i]!.ring]! - ctx.pipsPlaced(sponsorPost(i)) : 0;
      if (room > 0) ctx.placePip(sponsorPost(i), Math.min(room, ctx.freePips));
    }
  }
  if (s.autoProjects && ctx.owned('web.committee') > 0) {
    for (const key of Object.keys(s.projects)) {
      if (s.projects[key] === 'ready' && worthRunning(s, key)) runProject(s, key, ctx);
    }
    if (!s.diplomat && ctx.freePips > 0) {
      for (const key of Object.keys(PROJECTS)) {
        const link = linkFor(s, key);
        if (link && !adjacentFields(PROJECTS[key]!.a, PROJECTS[key]!.b)) {
          sendDiplomat(s, link[0], link[1], ctx);
          break;
        }
      }
    }
  }
}

/** The Committee waits until a one-off effect would not be wasted. */
export function worthRunning(s: WebSlice, key: string): boolean {
  if (key === '2-5') return s.upheaval >= -WEB.project.funerals;
  if (key === '3-5') return s.upheaval >= WEB.upheaval.limit * 0.6;
  if (key === '0-5') return s.trust < WEB.trust.accord;
  if (key === '1-3') return s.secrets.length > 0 || capstonesDone(s) === CAPSTONES.length;
  return true;
}

function tickAgents(s: WebSlice, ctx: Ctx): void {
  const want = s.phase === 'web' ? s.agents + (s.timers.freeAgent > 0 ? 1 : 0) : 0;
  while (s.slots.length > want) s.slots.pop();
  while (s.slots.length < want) s.slots.push({ node: null, field: ctx.rng.int(0, FIELDS.length - 1) });
  for (const a of s.slots) {
    if (a.node !== null && isOpen(s, a.node)) continue;
    a.node = null;
    // It prefers its own field, and work it can finish soon.
    const options = openNodes(s).map((i) => {
      const crowd = s.slots.filter((x) => x.node === i).length + ctx.pipsPlaced(sponsorPost(i));
      return { i, w: (NODES[i]!.field === a.field ? 3 : 1) / (1 + 4 * crowd) / nodeCost(s, i, ctx) };
    });
    let roll = ctx.rng.next() * options.reduce((t, o) => t + o.w, 0);
    for (const o of options) {
      roll -= o.w;
      if (roll <= 0) { a.node = o.i; break; }
    }
  }
}

function tickResearch(s: WebSlice, dt: number, ctx: Ctx): void {
  const active: [number, number][] = [];
  for (const i of openNodes(s)) {
    const rate = nodeRate(s, i, ctx);
    if (rate > 0) active.push([i, rate]);
  }
  if (active.length === 0) return;
  const share = s.spare / active.length;
  s.spare = 0;
  for (const [i, rate] of active) {
    const n = s.nodes[i]!, cost = nodeCost(s, i, ctx);
    n.unread += rate * dt * agentShare(s, i, ctx);
    n.progress += rate * dt + share;
    if (i === CENTRE) tickChapters(s, n.progress / cost, ctx);
    if (n.progress < cost) continue;
    const over = n.progress - cost;
    finish(s, i, ctx);
    s.spare += over;
    if (s.phase !== 'web') return;
  }
}

function tickChapters(s: WebSlice, share: number, ctx: Ctx): void {
  while (s.chapter < CHAPTERS.length && share >= (s.chapter + 1) / (CHAPTERS.length + 1)) {
    ctx.log(CHAPTERS[s.chapter]!);
    ctx.stat('beats');
    s.chapter++;
  }
}

function tickRival(s: WebSlice, dt: number, ctx: Ctx): void {
  if (s.trust >= WEB.priorArt.truce) return;
  s.rival -= dt;
  if (s.rival > 0) return;
  s.rival = WEB.priorArt.every;
  const targets = openNodes(s).filter((i) => !s.nodes[i]!.prior && i !== CENTRE);
  if (targets.length === 0) return;
  const i = ctx.rng.pick(targets), pips = ctx.pipsPlaced(sponsorPost(i));
  if (pips) ctx.placePip(sponsorPost(i), -pips);
  claim(s, i);
  ctx.stat('beats');
  ctx.log(`The other power switches on ${NODES[i]!.name}. Nobody was told. You can take it apart and do it properly.`, 'event');
}

function tickLoop(s: WebSlice, dt: number, ctx: Ctx): void {
  const g = gain(s, ctx);
  s.peakGain = Math.max(s.peakGain, g);
  if (g >= WEB.gain.hum && !s.hummed) {
    s.hummed = true;
    ctx.unlockCodex('web.loop');
    ctx.log(HUM_LINE);
  }
  if (g < 1) {
    if (s.closing > 0) {
      s.closing = down(s.closing, dt * 2);
      if (s.closing === 0) ctx.log(HELD_LINE);
    }
    return;
  }
  if (s.closing === 0) {
    ctx.log(CLOSING_LINE, 'event');
    ctx.stat('beats');
  }
  s.closing += dt;
  if (s.closing >= grace(ctx)) startRunaway(s, ctx);
}

// Set pieces

function startRunaway(s: WebSlice, ctx: Ctx): void {
  ctx.clearDecisions();
  s.phase = 'runaway';
  s.scene = { t: 0, line: 0, caught: null };
  s.diplomat = null;
  ctx.stat('web.seen.runaway');
  ctx.stat('beats');
}

function converge(s: WebSlice, ctx: Ctx): void {
  s.nodes[CENTRE]!.state = RELEASED;
  s.nodes[CENTRE]!.effect = 1;
  s.phase = 'gold';
  s.closing = 0;
  s.slots = [];
  const hold = ctx.pipsPlaced(HOLD);
  if (hold) ctx.placePip(HOLD, -hold);
  ctx.log(CONVERGED_LINE);
}

export function letGo(s: WebSlice, ctx: Ctx): void {
  if (s.phase !== 'gold') return;
  s.phase = 'letting';
  ctx.clearDecisions();
  s.accord = s.trust >= WEB.trust.accord;
  s.scene = { t: 0, line: 0, caught: null };
  const { modelName, devName, firstGameName, townName, facts } = ctx.legacy;
  s.farewell = farewells({
    model: modelName, dev: devName, game: firstGameName || 'your first game', town: townName,
    respected: facts['web.townRespected'] !== false, accord: s.accord, nodes: doneCount(s),
  }, ctx.maxPips + (s.diplomat ? 1 : 0));
  s.diplomat = null;
  ctx.unlockCodex('web.accord');
  ctx.stat('web.seen.letgo');
  ctx.stat('beats');
}

const seenKey = (s: WebSlice) => (s.phase === 'letting' ? 'web.seen.letgo' : 'web.seen.runaway');
export const canSkip = (s: WebSlice, ctx: Ctx) =>
  (s.phase === 'runaway' || s.phase === 'letting') && (ctx.readStat(seenKey(s)) > 1 || ctx.state.settings.skipSetPieces);

function sceneLines(s: WebSlice): [number, string][] {
  if (s.phase === 'runaway') return RUNAWAY_LINES;
  const after = s.farewell.length * WEB.letGo.perPip;
  return [
    ...s.farewell.map((line, i): [number, string] => [i * WEB.letGo.perPip + 0.4, line]),
    ...WE_LINES.map(([t, line]): [number, string] => [after + t, line]),
    [after + WITNESS_AT, s.accord ? ACCORD_LINE : FAIT_LINE],
  ];
}

function tickScene(s: WebSlice, dt: number, ctx: Ctx): void {
  s.scene.t += dt;
  if (ctx.state.settings.skipSetPieces) skipScene(s, ctx);
  if (s.scene.caught === null) {
    const lines = sceneLines(s);
    while (s.scene.line < lines.length && lines[s.scene.line]![0] <= s.scene.t) ctx.log(lines[s.scene.line++]![1]);
  }
  if (s.phase === 'letting' && s.scene.t >= sceneLength(s)) s.phase = 'over';
}

export function skipScene(s: WebSlice, ctx: Ctx): void {
  if (canSkip(s, ctx)) s.scene.t = Math.max(s.scene.t, sceneLength(s));
}

export function catchPlug(s: WebSlice, ctx: Ctx): void {
  if (s.phase !== 'runaway' || s.scene.caught !== null || s.scene.t < WEB.runaway.plugFrom || s.scene.t > WEB.runaway.plugTo) return;
  s.scene.caught = s.scene.t;
  ctx.stat('web.caught');
  ctx.log(CAUGHT_LINE);
}

// Events

function tickEvents(s: WebSlice, dt: number, ctx: Ctx): void {
  const e = s.events;
  // Nothing should talk over the closing scene once Accord is certain.
  if (s.phase === 'gold' && s.trust >= WEB.trust.accord) return;
  e.next -= dt;
  if (e.next > 0) return;
  e.next = ctx.rng.range(WEB.event.min, WEB.event.max);
  if (e.bag.length === 0) e.bag = ctx.rng.shuffle(['senator', 'copycat', 'letter', 'senator']);
  if (!e.used.includes('town') && townTargets(s).length >= WEB.town.afterReleases) {
    if (townEvent(s, ctx)) e.used.push('town');
    return;
  }
  const kind = e.bag.pop()!;
  if (kind === 'senator') senatorEvent(ctx);
  else if (kind === 'letter') letterEvent(s, ctx);
  else copycatEvent(s, ctx);
}

const townTargets = (s: WebSlice) => NODES.filter((n) => n.ring === 3 && s.nodes[n.i]!.state === RELEASED && s.nodes[n.i]!.cap === 1);

function townEvent(s: WebSlice, ctx: Ctx): boolean {
  const node = ctx.rng.pick(townTargets(s)), name = ctx.rng.pick(TOWNS);
  s.events.town = name;
  s.events.townNode = node.i;
  return ctx.pushDecision({
    id: 'web.town', title: 'A town declines', timeout: WEB.event.timeout, default: 0,
    body: `${name} has voted on ${node.name}, by show of hands, in the school. They thank you. They would rather not.`,
    options: [
      { label: 'Respect it', action: 'town', arg: true, hint: `Trust +${WEB.town.respect}. ${node.name} works at half effect for the rest of the run.` },
      { label: 'Persuade them', action: 'town', arg: false, hint: `Even odds: Trust +${WEB.town.persuade} or -${WEB.town.persuade}.` },
    ],
  });
}

export function answerTown(s: WebSlice, respect: boolean, ctx: Ctx): void {
  const { town, townNode } = s.events, node = s.nodes[townNode];
  if (!town || !node) return;
  s.events.townNode = -1;
  if (respect) {
    node.cap = WEB.town.effect;
    node.effect = Math.min(node.effect, node.cap);
    changeTrust(s, ctx, WEB.town.respect);
    ctx.unlockCodex('web.town');
    ctx.log(`${town} votes to remain unoptimised. You mark it on the map with a small flower.`);
  } else {
    const won = ctx.rng.chance(0.5);
    changeTrust(s, ctx, won ? WEB.town.persuade : -WEB.town.persuade);
    ctx.log(won ? `${town} votes again, and changes its mind. Everyone is very reasonable about it. The school is quiet.`
      : `${town} votes again. This time nobody puts their hand down.`);
  }
  // A town that was respected in an earlier run is the one worth remembering.
  if (respect || ctx.legacy.facts['web.townRespected'] !== true) {
    ctx.legacy.townName = town;
    ctx.legacy.facts['web.townRespected'] = respect;
  }
}

function senatorEvent(ctx: Ctx): void {
  const t = ctx.rng.pick(SENATORS), S = WEB.senator;
  ctx.pushDecision({
    id: 'web.senator', title: 'The senator\'s question', body: t.body, timeout: WEB.event.timeout, default: 1,
    options: [
      { label: t.open, action: 'senator', arg: 'open', hint: `Transparent: Trust +${S.openTrust}, Upheaval +${S.openUpheaval}.` },
      { label: t.technical, hint: 'Technical: nothing changes.' },
      { label: t.evasive, action: 'senator', arg: 'evade', hint: `Evasive: Trust ${S.evadeTrust}, Upheaval ${S.evadeUpheaval}.` },
    ],
  });
}
export function answerSenator(s: WebSlice, how: string, ctx: Ctx): void {
  if (how !== 'open' && how !== 'evade') return;
  changeTrust(s, ctx, how === 'open' ? WEB.senator.openTrust : WEB.senator.evadeTrust);
  addUpheaval(s, how === 'open' ? WEB.senator.openUpheaval : WEB.senator.evadeUpheaval);
  ctx.log(how === 'open' ? 'The senator writes something down, then crosses out something else.' : 'The senator thanks you for your time, and means the time.', 'event');
}

function letterEvent(s: WebSlice, ctx: Ctx): void {
  const left = LETTERS.filter((_, i) => !s.events.used.includes(`letter${i}`));
  // The letters are from patients, so there has to have been a cure.
  if (left.length === 0 || effects(s, MEDICINE) === 0) return senatorEvent(ctx);
  const text = ctx.rng.pick(left);
  s.events.used.push(`letter${LETTERS.indexOf(text)}`);
  ctx.pushDecision({
    id: 'web.letter', title: 'A letter', body: text, default: 0, options: [{ label: 'Fold it, and keep it' }],
  });
}

function copycatEvent(s: WebSlice, ctx: Ctx): void {
  const targets = openNodes(s).filter((i) => i !== CENTRE && s.nodes[i]!.cost === 1 && !s.nodes[i]!.prior);
  if (targets.length === 0 || s.race) return senatorEvent(ctx);
  // The rival goes for what you are closest to.
  const node = targets.reduce((a, b) => (nodeWeight(s, b, ctx) > nodeWeight(s, a, ctx) ? b : a));
  const C = WEB.copycat;
  ctx.pushDecision({
    id: 'web.copycat', title: 'A copycat lab', timeout: WEB.event.timeout, default: 2,
    body: `${ctx.rng.pick(LABS)} announces that it will have ${NODES[node]!.name} by the weekend. Its slides use your diagram.`,
    options: [
      { label: 'Race', action: 'copycat', arg: { node, race: true }, hint: `${NODES[node]!.name} costs half for ${C.raceSeconds} s.` },
      { label: 'Collaborate', action: 'copycat', arg: { node, race: false }, hint: `${NODES[node]!.name} costs half as much again. Loop Gain ${C.shareGain}.` },
      { label: 'Ignore them', hint: 'Nothing changes.' },
    ],
  });
}
export function answerCopycat(s: WebSlice, node: number, race: boolean, ctx: Ctx): void {
  if (!s.nodes[node] || !isOpen(s, node)) return;
  if (race) {
    s.race = { node, left: WEB.copycat.raceSeconds };
    ctx.log(`You race for ${NODES[node]!.name}. Somebody puts a clock on the wall. You take it down. You look at the space.`, 'event');
  } else {
    s.nodes[node]!.cost = WEB.copycat.shareCost;
    s.gainShift += WEB.copycat.shareGain;
    ctx.log(`You share ${NODES[node]!.name}. There is now a second kettle, and a second opinion.`, 'event');
  }
}

// Results

/** Share of the finished work done by agents, 0..1. */
export function delegated(s: WebSlice): number {
  let t = 0;
  for (const n of s.nodes) if (n.state !== TODO) t += n.unread;
  return t / Math.max(1, doneCount(s));
}
export function payout(s: WebSlice, cause: string): number {
  const base = WEB.precepts.base + Math.floor(doneCount(s) / WEB.precepts.perNodes);
  return Math.floor(base * (cause === 'interrupted' ? WEB.precepts.caught : 1));
}
/** Share of the way to Convergence, for the goal bar. */
export function journey(s: WebSlice, ctx: Ctx): number {
  if (isDone(s, CENTRE)) return 1;
  const centre = clamp01(s.nodes[CENTRE]!.progress / nodeCost(s, CENTRE, ctx));
  return 0.4 * Math.min(1, doneCount(s) / 36) + 0.3 * capstonesDone(s) / 6 + 0.3 * centre;
}
