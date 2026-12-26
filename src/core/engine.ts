import type { GameAction, GameState, PrefValue, Settings } from './types.ts';
import { REGARD } from '../config/meta.ts';
import { checkAchievements, grantAchievement } from './achievements.ts';
import { placePip, prunePosts, refreshAttention, tickAttention } from './attention.ts';
import { getCtx, getTransient } from './ctx.ts';
import { debugAction } from './debug.ts';
import { answerDecision, tickDecisions } from './decisions.ts';
import { findUpgrade, getModule } from './registry.ts';
import { completeLayer, metaReset, openReset, resetLayer, unlockVariation, type MetaChoices } from './reset.ts';
import { buyUpgrade } from './upgrades.ts';

/** Advances the simulation. Normal play uses dt = TICK; offline catch-up uses coarser steps. */
export function step(state: GameState, dt: number, offline = false): void {
  const slice = state.slices[state.layer];
  if (state.pending || !slice || (state.child && state.completed.length)) return;
  const m = getModule(state.layer);
  const ctx = getCtx(state);
  const tr = getTransient(state);
  tr.dt = dt;
  tr.offline = offline;

  state.time += dt;
  tickAttention(state, dt);
  m.tick(slice, dt, ctx);
  if (!offline) tickDecisions(state, dt);
  if (ctx.every(1)) {
    prunePosts(state);
    checkAchievements(state);
  }
  tr.offline = false;
  if (offline) return;

  if (m.complete(slice, ctx)) {
    completeLayer(state);
    return;
  }
  const fail = m.fail(slice, ctx);
  if (fail && fail.eta <= 0) openReset(state, fail.cause, fail.label, false);
}

type EngineHandler = (state: GameState, arg: any) => boolean;

const engineActions: Record<string, EngineHandler> = {
  placePip: (s, a: { post: string; delta: number }) => placePip(s, a.post, a.delta),
  clearPips: (s) => { s.attention.posts = {}; s.attention.transit = []; return true; },
  buy: (s, a: { id: string; count?: number | 'max' }) =>
    buyUpgrade(s, a.id, a.count === 'max' ? Infinity : a.count ?? 1) > 0,
  decide: (s, a: { id: string; index: number; text?: string }) => answerDecision(s, a.id, a.index, a.text),
  requestReset: (s) => {
    const v = getModule(s.layer).voluntary(s.slices[s.layer]!, getCtx(s));
    if (v) openReset(s, v.cause, v.label, true);
    return v !== null;
  },
};

/** Allowed while a reset or meta screen is open. */
const alwaysActions: Record<string, EngineHandler> = {
  cancelReset: (s) => {
    if (s.pending?.kind !== 'reset' || !s.pending.voluntary) return false;
    s.pending = null;
    return true;
  },
  confirmReset: (s, a?: { buy?: string[]; challenge?: string | null }) => {
    if (s.pending?.kind !== 'reset') return false;
    resetLayer(s, a?.buy, a?.challenge ?? null);
    return true;
  },
  buyGift: (s, a: { id: string }) => findUpgrade(a.id)?.def.currency === 'regard' && buyUpgrade(s, a.id) > 0,
  confirmMeta: (s, a?: MetaChoices) => {
    if (s.pending?.kind !== 'meta') return false;
    metaReset(s, a);
    return true;
  },
  unlockVariation: (s, a: { id: string }) => unlockVariation(s, a.id),
  setting: (s, a: { key: keyof Settings; value: boolean }) => {
    if (!(a.key in s.settings)) return false;
    s.settings[a.key] = a.value;
    return true;
  },
  pref: (s, a: { key: string; value: PrefValue }) => {
    s.prefs[a.key] = a.value;
    return true;
  },
  useBank: (s, a: { active: boolean }) => {
    s.bank.active = a.active && s.bank.seconds > 0;
    return true;
  },
  lookBack: (s, a: { text: string }) => {
    if (s.meta.regardEarned < REGARD.lookBack) return false;
    const text = a.text.trim().slice(0, 200);
    if (text) s.meta.prayers.push(text);
    grantAchievement(s, 'meta.look-back', 'Look Back');
    return true;
  },
};

/** The only input path. Returns false if the action was refused. */
export function dispatch(state: GameState, a: GameAction): boolean {
  if (a.layer === 'debug') return debugAction(state, a.action, a.arg);
  if (a.layer === 'engine') {
    const always = alwaysActions[a.action];
    if (always) return always(state, a.arg);
    const handler = engineActions[a.action];
    if (!handler) throw new Error(`unknown engine action: ${a.action}`);
    if (state.pending) return false;
    const ok = handler(state, a.arg);
    refreshAttention(state);
    return ok;
  }
  const slice = state.slices[a.layer];
  if (a.layer !== state.layer || state.pending || !slice) return false;
  const handler = getModule(a.layer).actions[a.action];
  if (!handler) throw new Error(`unknown action: ${a.layer}.${a.action}`);
  handler(slice, a.arg, getCtx(state));
  return true;
}
