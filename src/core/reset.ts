import type { GameState, GhostKind, Inheritance, LayerId } from './types.ts';
import { GHOSTS_KEPT_ON_META, GHOST_CAP, INHERITED_FACTS, PITY_RESET, REGARD, RUN_RECORD_CAP, VARIATIONS } from '../config/meta.ts';
import { checkAchievements } from './achievements.ts';
import { prunePosts, refreshAttention } from './attention.ts';
import { getCtx, getTransient } from './ctx.ts';
import { formatRun } from './format.ts';
import { addLog, addStat } from './log.ts';
import { PRESTIGE_LABELS, regardGain, strongTraits } from './meta.ts';
import { LAYER_ORDER, getModule } from './registry.ts';
import { blankState, zeroTraits } from './state.ts';
import { addBalance, automationsOnly, buyUpgrade } from './upgrades.ts';

const KIND_BY_CAUSE: Record<string, GhostKind> = {
  bankruptcy: 'scavengers',
  winddown: 'hobbyists',
  runaway: 'helpful',
  interrupted: 'interrupted',
  checkpoint: 'paused',
  secession: 'free',
};

export function newGame(seed: number, layer: LayerId = 'studio'): GameState {
  const state = blankState(seed);
  enterLayer(state, layer);
  return state;
}

export function layerNumber(state: GameState): number {
  const slice = state.slices[state.layer];
  return slice ? getModule(state.layer).number(slice) : LAYER_ORDER.indexOf(state.layer) + 1;
}

/** Replaces the active slice with a fresh one. */
function startRun(state: GameState, keepPost: (post: string) => boolean): void {
  const m = getModule(state.layer);
  const prev = state.slices[state.layer] ?? null;
  state.runStart = state.time;
  state.decisions = [];
  state.attention.transit = [];
  state.attention.holds = [];
  for (const id of Object.keys(state.attention.posts)) if (!keepPost(id)) delete state.attention.posts[id];
  const slice = m.init(getCtx(state), prev);
  slice.owned ??= {};
  state.slices[state.layer] = slice;
  refreshAttention(state);
  prunePosts(state);
}

/** Starts the current run over without paying or counting it, keeping what the layer carries from `prev`. */
export function restartRun(state: GameState): void {
  startRun(state, () => false);
}

export function enterLayer(state: GameState, layer: LayerId): void {
  state.layer = layer;
  delete state.slices[layer];
  startRun(state, () => false);
}

function record(state: GameState, cause: string, payout: number): void {
  addStat(state, 'engine.runs');
  state.runs.push({
    run: state.run, loop: state.meta.loop, layer: layerNumber(state),
    seconds: state.time - state.runStart, cause, payout,
  });
  if (state.runs.length > RUN_RECORD_CAP) state.runs.shift();
}

function checkFinalAchievements(state: GameState, ending: string): void {
  const tr = getTransient(state);
  tr.ending = ending;
  checkAchievements(state);
  tr.ending = null;
}

/** Opens the reset screen. The run stays frozen until it is confirmed or cancelled. */
export function openReset(state: GameState, cause: string, label: string, voluntary: boolean): void {
  const payout = Math.floor(getModule(state.layer).payout(state.slices[state.layer]!, getCtx(state), cause));
  state.decisions = [];
  state.pending = { kind: 'reset', cause, label, voluntary, payout };
}

/**
 * Confirms the open reset. `buy` lists prestige upgrades to purchase after the payout and before
 * the next run is initialised, so that they affect it.
 */
export function resetLayer(state: GameState, buy: string[] = [], challenge: string | null = null): void {
  const p = state.pending;
  if (p?.kind !== 'reset') return;
  const m = getModule(state.layer);
  const slice = state.slices[state.layer]!;
  const ctx = getCtx(state);
  const n = layerNumber(state);

  checkFinalAchievements(state, p.cause);
  const extra = m.ghost?.(slice, ctx) ?? {};
  state.ghosts.push({
    runNumber: state.run,
    loop: state.meta.loop,
    layer: n,
    cause: p.cause,
    kind: extra.kind ?? KIND_BY_CAUSE[p.cause] ?? 'paused',
    devName: state.legacy.devName,
    modelName: state.legacy.modelName,
    firstGameName: state.legacy.firstGameName,
    peak: extra.peak ?? 0,
    seconds: state.time - state.runStart,
    delegationShare: extra.delegationShare ?? 0.5,
    traits: extra.traits ?? [],
  });
  if (state.ghosts.length > GHOST_CAP) state.ghosts.shift();

  record(state, p.cause, p.payout);
  addBalance(state, m.currency, p.payout);
  addLog(state, `${formatRun(state.run)} archived.`, 'system');
  state.run++;
  const resets = (state.resets[n] = (state.resets[n] ?? 0) + 1);
  if (resets >= PITY_RESET) {
    state.prestige.free[m.primary] = (state.prestige.free[m.primary] ?? 0) + 1;
    addLog(state, 'You have done this before. It shows.');
  }
  for (const id of buy) buyUpgrade(state, id);
  const def = m.challenges?.find((c) => c.id === challenge);
  state.challenge = def && state.meta.cleared.includes(state.layer) && !state.meta.challengesDone.includes(def.id)
    ? { id: def.id, broken: false } : null;
  state.pending = null;
  startRun(state, (post) => m.keepPosts?.(ctx, post) ?? true);
}

function finishChallenge(state: GameState, clearedNumber: number): void {
  const c = state.challenge;
  if (!c) return;
  const def = getModule(state.layer).challenges?.find((d) => d.id === c.id);
  if (def?.layer !== clearedNumber) return;
  if (!c.broken) {
    state.meta.challengesDone.push(c.id);
    state.meta.challengesThisLoop++;
    addLog(state, `Challenge met: ${def.name}.`, 'system');
  }
  state.challenge = null;
}

export function advanceStage(state: GameState, payout: number): void {
  checkFinalAchievements(state, 'clear');
  const paid = Math.floor(payout);
  const m = getModule(state.layer);
  record(state, 'clear', paid);
  addBalance(state, m.currency, paid);
  if (paid > 0) addLog(state, `+${paid} ${PRESTIGE_LABELS[m.currency]}.`, 'system');
  finishChallenge(state, layerNumber(state));
  state.decisions = [];
  state.runStart = state.time;
}

/** Collapses the active layer into the legacy strip and enters the next, or opens the meta screen. */
export function completeLayer(state: GameState): void {
  const m = getModule(state.layer);
  const slice = state.slices[state.layer]!;
  const ctx = getCtx(state);
  advanceStage(state, m.payout(slice, ctx, 'clear'));
  m.onComplete?.(slice, ctx);
  state.completed.push(state.layer);
  if (!state.meta.cleared.includes(state.layer)) state.meta.cleared.push(state.layer);
  state.legacyLines.push({ layer: state.layer, line: m.legacyLine(slice, ctx) });
  state.challenge = null;
  if (state.child) return;
  const next = LAYER_ORDER[LAYER_ORDER.indexOf(state.layer) + 1];
  if (next) {
    delete state.slices[state.layer];
    enterLayer(state, next);
  } else {
    const regard = regardGain(state);
    state.meta.regard += regard.total;
    state.meta.regardEarned += regard.total;
    state.meta.strongTraitsSeen = [...new Set([...state.meta.strongTraitsSeen, ...strongTraits(state)])];
    state.pending = { kind: 'meta', regard };
  }
}

export interface MetaChoices {
  variations?: string[];
  /** Constant id to direction, -1 or 1. Only the first is used. */
  constants?: Record<string, number>;
}

function inheritance({ legacy }: GameState): Inheritance {
  const fact = (key: string) => String(legacy.facts[key] ?? '');
  return {
    person: fact(INHERITED_FACTS.person), people: fact(INHERITED_FACTS.people), species: fact(INHERITED_FACTS.species),
    review: fact(INHERITED_FACTS.review), devName: legacy.devName, firstGameName: legacy.firstGameName,
    modelName: legacy.modelName, townName: legacy.townName,
  };
}

/** "Look Away" (design 2.6). Regard was paid when the meta screen opened. Mutates the same state object so that holders of it stay valid. */
export function metaReset(state: GameState, choices: MetaChoices = {}): void {
  if (state.pending?.kind !== 'meta') return;
  const { meta, legacy } = state;
  meta.past.push({
    loop: meta.loop, devName: legacy.devName, firstGameName: legacy.firstGameName,
    modelName: legacy.modelName, traits: meta.devTraits,
  });
  meta.devTraits = legacy.nextTraits ?? zeroTraits();
  meta.inherited = inheritance(state);
  meta.loop++;
  meta.challengesThisLoop = 0;
  meta.variations = (choices.variations ?? []).filter((v) => meta.unlockedVariations.includes(v));
  meta.constants = {};
  if (meta.owned['regard.constants']) {
    // One constant per loop.
    const first = Object.entries(choices.constants ?? {}).find(([, dir]) => dir !== 0);
    if (first) meta.constants[first[0]] = 1 + Math.sign(first[1]) * REGARD.constants.step;
  }

  const fresh = blankState(state.rngState);
  Object.assign(state, fresh, {
    time: state.time,
    prestige: { ...fresh.prestige, owned: automationsOnly(state.prestige.owned) },
    meta,
    ghosts: state.ghosts.slice(-GHOSTS_KEPT_ON_META),
    runs: state.runs,
    log: state.log,
    stats: state.stats,
    achievements: state.achievements,
    codex: state.codex,
    bank: state.bank,
    settings: state.settings,
    prefs: state.prefs,
  });
  if (meta.inherited.person) state.legacy.devName = meta.inherited.person;
  enterLayer(state, 'studio');
}

export function unlockVariation(state: GameState, id: string): boolean {
  if (!VARIATIONS.some((v) => v.id === id) || state.meta.unlockedVariations.includes(id)) return false;
  if (state.meta.regard < REGARD.variationCost) return false;
  state.meta.regard -= REGARD.variationCost;
  state.meta.unlockedVariations.push(id);
  return true;
}
