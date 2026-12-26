import type { ChildApi, GameState, PolicyName } from './types.ts';
import { getCtx } from './ctx.ts';
import { dispatch, step } from './engine.ts';
import { pipUpgradeIds } from './meta.ts';
import { getModule } from './registry.ts';
import { newGame } from './reset.ts';

const PRIMARY_LEVELS = 50;

/** Default wish list: automations, then pips, then as many primary levels as fit. */
function defaultShop(state: GameState): string[] {
  const m = getModule(state.layer);
  return [
    ...m.upgrades.filter((u) => u.kind === 'automation').map((u) => u.id),
    ...pipUpgradeIds,
    ...Array<string>(PRIMARY_LEVELS).fill(m.primary),
  ];
}

/** Confirms an open reset screen the way a scripted player would. Leaves the meta screen alone. */
export function confirmPending(state: GameState, policy: PolicyName): void {
  if (state.pending?.kind !== 'reset') return;
  const m = getModule(state.layer);
  const budget = state.prestige[m.currency] + state.pending.payout;
  const buy = m.policyShop?.(state.slices[state.layer]!, getCtx(state), budget, policy) ?? defaultShop(state);
  dispatch(state, { layer: 'engine', action: 'confirmReset', arg: { buy } });
}

/** One second's worth of scripted input. */
export function applyPolicy(state: GameState, policy: PolicyName): void {
  const slice = state.slices[state.layer];
  if (!slice || state.pending) return;
  const layer = state.layer;
  for (const a of getModule(layer).policy(slice, getCtx(state), policy)) {
    dispatch(state, { layer: a.layer ?? layer, action: a.action, arg: a.arg });
  }
  // Timed decisions resolve themselves; untimed ones would stay open for ever.
  for (const d of [...state.decisions]) {
    if (d.remaining === null) {
      dispatch(state, { layer: 'engine', action: 'decide', arg: { id: d.id, index: d.default } });
    }
  }
}

/** Steps a state under its layer's policy, confirming resets as they come. */
export function autoStep(state: GameState, dt: number, policy: PolicyName): void {
  confirmPending(state, policy);
  if (state.pending) return;
  step(state, dt);
  if (getCtx(state).every(1)) applyPolicy(state, policy);
}

export const child: ChildApi = {
  create(layer, seed, setup) {
    const state = newGame(seed, layer);
    state.child = true;
    setup?.(state);
    return state;
  },
  step: (state, dt, policy = 'greedy') => autoStep(state, dt, policy),
};
