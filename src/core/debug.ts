import type { GameState, LayerId, PrestigeCurrency } from './types.ts';
import { getCtx } from './ctx.ts';
import { LAYER_ORDER, getModule } from './registry.ts';
import { completeLayer, enterLayer, openReset } from './reset.ts';
import { refreshAttention } from './attention.ts';
import { addBalance } from './upgrades.ts';
import { blankLegacy, blankState } from './state.ts';

const FIXTURE_LEGACY = {
  devName: 'Sam', firstGameName: 'Gravel Simulator', modelName: 'Lantern', townName: 'Little Wick',
  accord: true, modelTraits: ['Candid'],
};
/** Pips and spare currency a player typically has on entering each layer. */
const FIXTURE_ENTRY: Record<LayerId, { pips: string[]; wallet: Partial<Record<PrestigeCurrency, number>> }> = {
  studio: { pips: [], wallet: {} },
  lab: { pips: ['pip.4', 'pip.5'], wallet: {} },
  web: { pips: ['pip.4', 'pip.5', 'pip.6'], wallet: { precepts: 16 } },
  orrery: { pips: ['pip.4', 'pip.5', 'pip.6'], wallet: {} },
  war: { pips: ['pip.4', 'pip.5', 'pip.6', 'pip.7'], wallet: { perspective: 30 } },
  pool: { pips: ['pip.4', 'pip.5', 'pip.6', 'pip.7'], wallet: {} },
};

/** Replaces progress with a plausible state at the start of a layer. Keeps settings and meta progress. */
export function jumpTo(state: GameState, layer: LayerId, stage?: number): void {
  const fresh = blankState(state.rngState);
  const { settings, prefs, meta, stats, achievements, codex, ghosts, run, time } = state;
  Object.assign(state, fresh, { settings, prefs, meta, stats, achievements, codex, ghosts, run, time });
  const before = LAYER_ORDER.slice(0, LAYER_ORDER.indexOf(layer));
  state.legacy = { ...blankLegacy(), ...(before.length ? FIXTURE_LEGACY : {}) };
  state.completed = [...before];
  for (const id of before) {
    const f = getModule(id).fixture;
    Object.assign(state.prestige.owned, f?.owned);
    Object.assign(state.legacy, f?.legacy);
    state.legacyLines.push({ layer: id, line: `${id}: skipped by the debug panel` });
  }
  const entry = FIXTURE_ENTRY[layer];
  for (const id of entry.pips) state.prestige.owned[id] = 1;
  Object.assign(state.prestige, entry.wallet);
  enterLayer(state, layer);
  if (stage !== undefined) getModule(layer).debugStage?.(state.slices[layer]!, stage, getCtx(state));
  refreshAttention(state);
}

export function debugAction(state: GameState, action: string, arg: any): boolean {
  switch (action) {
    case 'jump':
      jumpTo(state, arg.layer, arg.stage);
      return true;
    case 'grant':
      addBalance(state, arg.currency, arg.amount);
      if (arg.currency === 'regard') state.meta.regardEarned += arg.amount;
      return true;
    case 'fail': {
      if (state.pending) return false;
      const m = getModule(state.layer);
      const slice = state.slices[state.layer]!;
      const f = m.fail(slice, getCtx(state)) ?? m.voluntary(slice, getCtx(state));
      openReset(state, arg?.cause ?? f?.cause ?? 'debug', f?.label ?? 'Debug reset', false);
      return true;
    }
    case 'complete':
      if (state.pending) return false;
      completeLayer(state);
      return true;
    default:
      throw new Error(`unknown debug action: ${action}`);
  }
}
