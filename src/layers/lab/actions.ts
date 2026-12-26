import type { Ctx } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { bary, clamp } from '../../core/math.ts';
import { applyAnswer, chooseOwnName, giveName, NAME_REQUEST } from './requests.ts';
import { addDrift, autonomy, canCharter, offered, setRole, startCard, startCharter } from './sim.ts';
import { FAMILIES, ROLES, saveHome, savePriority, setStat, type LabState, type Role } from './state.ts';
import { CAUGHT_LINE, SMALL_TALK, type Family } from './text.ts';

type Handler = (s: LabState, arg: any, ctx: Ctx) => void;

const isWeights = (w: unknown): w is [number, number, number] =>
  Array.isArray(w) && w.length === 3 && w.every((x) => Number.isFinite(x));
const running = (s: LabState) => s.phase === 'lab' || s.phase === 'charter';

const FIRST_ROLE: Record<Role, string> = {
  orchestrator: 'It has ordered racks. It has negotiated on the racks. It got a better price than you did.',
  researcher: 'It asks which drawers it may open. You say any. It has opened them.',
  evaluator: 'It will check its own work now. It seems pleased to be asked.',
};

export const actions: Record<string, Handler> = {
  setRole(s, arg: { role: Role; level: number }, ctx) {
    if (s.phase !== 'lab' || !offered(ctx) || !ROLES.includes(arg?.role) || !Number.isFinite(arg.level)) return;
    const before = autonomy(s);
    setRole(s, arg.role, arg.level);
    const used = `lab.used.${arg.role}`;
    if (autonomy(s) > before && ctx.readStat(used) === 0) {
      ctx.stat(used);
      ctx.log(FIRST_ROLE[arg.role]);
    }
  },
  grab(s) {
    if (!running(s)) return;
    s.held = true;
    s.dragTo ??= [...s.puck];
  },
  drag(s, w: unknown, ctx) {
    if (!running(s) || !isWeights(w)) return;
    if (ctx.readStat('lab.dragged') === 0) ctx.stat('lab.dragged');
    s.dragTo = bary(...w);
    // Standing Hold returns the puck here. The last stretch before the Charter is not a place to start from.
    s.home = [...s.dragTo];
    if (ctx.owned('lab.standing-hold') && s.capability < LAB.charter.capability) saveHome(ctx, s.home);
    s.dragLeft = LAB.puck.pushFor;
  },
  release(s) {
    s.held = false;
    s.dragTo = null;
  },
  /** Starts a card, or queues it (again to unqueue) while another is being read. */
  pick(s, index: number, ctx) {
    if (!running(s) || !s.offers[index]) return;
    if (s.active) s.queued = s.queued === index ? null : index;
    else startCard(s, ctx, index);
  },
  /** Moves a family one place up the Reading List. */
  prefer(s, family: Family, ctx) {
    const i = s.priority.indexOf(family);
    if (!FAMILIES.includes(family) || i <= 0) return;
    [s.priority[i - 1], s.priority[i]] = [s.priority[i]!, s.priority[i - 1]!];
    savePriority(ctx, s.priority);
  },
  tripwire(s, at: number, ctx) {
    if (!Number.isFinite(at)) return;
    s.tripAt = clamp(at, LAB.tripwire.min, LAB.tripwire.max);
    setStat(ctx, 'lab.trip-at', s.tripAt);
  },
  charter(s) {
    if (canCharter(s)) startCharter(s);
  },
  answer(s, arg: { req: number; choice: number }, ctx) {
    if (running(s) && arg) applyAnswer(s, arg.req, arg.choice, ctx);
  },
  nameModel(s, name: unknown, ctx) {
    if (!running(s) || typeof name !== 'string' || s.answered[NAME_REQUEST]) return;
    const text = name.trim().slice(0, 24);
    if (!text) return;
    s.answered[NAME_REQUEST] = true;
    setStat(ctx, `lab.answer.${NAME_REQUEST}`, 1);
    giveName(ctx, text);
  },
  smallTalk(s, arg: { i: number; k: number }, ctx) {
    const reply = SMALL_TALK[arg?.i]?.replies[arg.k];
    if (!reply || !running(s)) return;
    addDrift(s, LAB.talk.drift);
    ctx.log(reply);
  },
  howAreYou(_s, reply: string, ctx) {
    ctx.log(reply);
    ctx.unlockCodex('lab.how-are-you');
  },
  catchPlug(s, _arg, ctx) {
    const R = LAB.runaway;
    // The scene is running until calmAt; a frame of latency is forgiven.
    if (s.phase !== 'runaway' || s.plugCaught || s.phaseT < R.relabelAt || s.phaseT > R.calmAt + 0.5) return;
    s.plugCaught = true;
    s.phaseT = R.caughtAt;
    ctx.unlockCodex('lab.interrupted');
    ctx.stat('lab.plugs');
    ctx.log(`"${CAUGHT_LINE}"`);
  },
  skipScene(s, _arg, ctx) {
    if (s.phase === 'runaway' && ctx.readStat('lab.seen.runaway') > 1) s.phaseT = LAB.runaway.seconds;
  },
  dismissReplay(s) { s.replay = null; },
  dismissReveal(s) { s.reveal = null; },
};

/** Gives an unnamed model a name before it leaves the layer. */
export function ensureName(ctx: Ctx): void {
  if (!ctx.legacy.modelName) chooseOwnName(ctx);
}
