import type { Ctx, GameState, PrefValue, Rng } from './types.ts';
import { ACHIEVEMENT_BONUS, CHALLENGE_BONUS, REGARD } from '../config/meta.ts';
import { unlockCodex } from './achievements.ts';
import { arrived, holdPips, placePip, placed, refreshAttention, usedPips } from './attention.ts';
import { child } from './autoplay.ts';
import { gameSpeed } from './clock.ts';
import { clearDecisions, pushDecision } from './decisions.ts';
import { addLog, addStat } from './log.ts';
import { getModule } from './registry.ts';
import { advanceStage, layerNumber } from './reset.ts';
import { makeRng } from './rng.ts';
import { addBalance, balance, buyUpgrade, canBuy, nextCost, ownedLevels } from './upgrades.ts';
import { findUpgrade } from './registry.ts';

/** Values that exist only during a step, kept out of the saved state. */
interface Transient { dt: number; offline: boolean; ending: string | null }

const cache = new WeakMap<GameState, { ctx: Ctx; transient: Transient }>();

export const getCtx = (state: GameState): Ctx => entry(state).ctx;
export const getTransient = (state: GameState): Transient => entry(state).transient;

function entry(state: GameState) {
  let e = cache.get(state);
  if (!e) {
    const transient: Transient = { dt: 0, offline: false, ending: null };
    e = { ctx: build(state, transient), transient };
    cache.set(state, e);
  }
  return e;
}

function build(state: GameState, tr: Transient): Ctx {
  const rng: Rng = makeRng(state);
  return {
    state,
    rng,
    get time() { return state.time; },
    get run() { return state.run; },
    get runSeconds() { return state.time - state.runStart; },
    get offline() { return tr.offline; },
    get speed() { return gameSpeed(state); },
    get ending() { return tr.ending; },
    every(seconds) {
      const eps = 1e-6;
      return Math.floor((state.time + eps) / seconds) - Math.floor((state.time - tr.dt + eps) / seconds);
    },

    pips: (post) => arrived(state, post),
    pipsPlaced: (post) => placed(state, post),
    pipPower(post) {
      const n = arrived(state, post);
      const soc = state.meta.devTraits.sociality;
      return n === 1 ? (soc > 0 ? 1 - 0.2 * soc : 1 - 0.3 * soc) : n;
    },
    get freePips() { return state.attention.max - usedPips(state); },
    get maxPips() { return state.attention.max; },
    placePip: (post, delta) => placePip(state, post, delta),
    holdPips: (seconds, label, opts) => holdPips(state, seconds, label, opts?.count ?? 1, opts?.from),
    lendPips(seconds, label, count = 1) {
      state.attention.holds.push({ label, remaining: seconds, count: -count, from: [] });
      refreshAttention(state);
    },

    owned: (id) => ownedLevels(state, id),
    cost: (id) => {
      const found = findUpgrade(id);
      if (!found) throw new Error(`unknown upgrade: ${id}`);
      return nextCost(state, found.def);
    },
    canBuy: (id) => canBuy(state, id),
    buy: (id, count = 1) => buyUpgrade(state, id, count),
    wallet: (currency) => balance(state, currency),

    log: (text, kind) => addLog(state, text, kind),
    unlockCodex: (id) => unlockCodex(state, id),
    stat: (key, amount) => addStat(state, key, amount),
    statMax(key, value) { state.stats[key] = Math.max(state.stats[key] ?? -Infinity, value); },
    readStat: (key) => state.stats[key] ?? 0,

    pushDecision: (d) => !tr.offline && pushDecision(state, d),
    hasDecision: (id) => state.decisions.some((d) => d.id === id),
    clearDecisions: (filter) => clearDecisions(state, filter),

    pref: ((key: string, fallback: PrefValue) => {
      const v = state.prefs[key];
      return typeof v === typeof fallback ? v : fallback;
    }) as Ctx['pref'],
    setPref(key, value) { state.prefs[key] = value; },

    get legacy() { return state.legacy; },
    get inherited() { return state.meta.inherited; },
    get message() { return state.meta.prayers.at(-1) ?? ''; },
    get ghosts() { return state.ghosts; },
    resets: (n) => state.resets[n ?? layerNumber(state)] ?? 0,
    advanceStage: (payout) => advanceStage(state, payout),
    award: (amount) => addBalance(state, getModule(state.layer).currency, amount),

    trait: (name) => state.meta.devTraits[name],
    variation: (id) => state.meta.variations.includes(id),
    challenge: (id) => state.challenge?.id === id && !state.challenge.broken,
    breakChallenge() {
      if (state.challenge && !state.challenge.broken) {
        state.challenge.broken = true;
        addLog(state, 'The challenge is over. The run continues.', 'system');
      }
    },
    constant: (id) => state.meta.constants[id] ?? 1,
    get bonus() {
      const done = (getModule(state.layer).challenges ?? []).filter((c) => state.meta.challengesDone.includes(c.id));
      return (1 + ACHIEVEMENT_BONUS * state.achievements.length) * (1 + CHALLENGE_BONUS * done.length);
    },
    get failDelay() {
      return state.meta.owned['regard.kindness'] && !state.resets[layerNumber(state)] ? REGARD.kindness.seconds : 0;
    },
    child,
  };
}
