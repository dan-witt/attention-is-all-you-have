import type { BaseSlice, GameState, LayerModule, UpgradeDef } from './types.ts';
import { getCtx } from './ctx.ts';
import { isPrestige, sharedUpgrades } from './meta.ts';
import { allModules, findUpgrade, getModule } from './registry.ts';
import { addStat } from './log.ts';
import { refreshAttention } from './attention.ts';

const BUY_LIMIT = 10_000;

function lookup(id: string) {
  const found = findUpgrade(id);
  if (!found) throw new Error(`unknown upgrade: ${id}`);
  return found;
}

const sliceOf = (state: GameState): BaseSlice | undefined => state.slices[state.layer];

function levelStore(state: GameState, def: UpgradeDef): Record<string, number> {
  if (def.kind === 'run') return sliceOf(state)?.owned ?? {};
  return def.currency === 'regard' ? state.meta.owned : state.prestige.owned;
}

/** Levels actually bought. Cost and max use this. */
export const boughtLevels = (state: GameState, def: UpgradeDef) => levelStore(state, def)[def.id] ?? 0;

/** Bought levels plus free levels from pity and Muscle Memory. */
export function ownedLevels(state: GameState, id: string): number {
  const { def, layer } = lookup(id);
  let n = boughtLevels(state, def);
  if (layer && getModule(layer).primary === id) {
    n += (state.prestige.free[id] ?? 0) + (state.meta.owned['regard.muscle'] ?? 0);
  }
  return n;
}

export function balance(state: GameState, currency: string): number {
  if (currency === 'regard') return state.meta.regard;
  if (isPrestige(currency)) return state.prestige[currency];
  const v = (sliceOf(state) as Record<string, unknown> | undefined)?.[currency];
  return typeof v === 'number' ? v : 0;
}

export function addBalance(state: GameState, currency: string, amount: number): void {
  if (currency === 'regard') state.meta.regard += amount;
  else if (isPrestige(currency)) state.prestige[currency] += amount;
  else {
    const s = sliceOf(state) as unknown as Record<string, number>;
    s[currency] = (s[currency] ?? 0) + amount;
  }
}

export const nextCost = (state: GameState, def: UpgradeDef) =>
  def.cost(boughtLevels(state, def), sliceOf(state)!, getCtx(state));

export const isMaxed = (state: GameState, def: UpgradeDef) => boughtLevels(state, def) >= (def.max ?? Infinity);

export function isVisible(state: GameState, def: UpgradeDef): boolean {
  return def.visible?.(sliceOf(state)!, getCtx(state)) ?? true;
}

/** Layer upgrades are sold only while that layer is active; shared ones always. */
export function canBuy(state: GameState, id: string): boolean {
  const { def, layer } = lookup(id);
  if (layer !== null && layer !== state.layer) return false;
  return !isMaxed(state, def) && isVisible(state, def) && balance(state, def.currency) >= nextCost(state, def);
}

export function buyUpgrade(state: GameState, id: string, count = 1): number {
  const { def } = lookup(id);
  let bought = 0;
  while (bought < Math.min(count, BUY_LIMIT) && canBuy(state, id)) {
    addBalance(state, def.currency, -nextCost(state, def));
    const store = levelStore(state, def);
    store[id] = (store[id] ?? 0) + 1;
    bought++;
    def.onBuy?.(sliceOf(state)!, getCtx(state), store[id]);
  }
  if (bought) {
    addStat(state, 'engine.purchases', bought);
    if (def.kind !== 'run') refreshAttention(state);
  }
  return bought;
}

/** Upgrades the shop shows now, in declaration order. */
export function shopList(state: GameState): UpgradeDef[] {
  const m: LayerModule = getModule(state.layer);
  const shared = sharedUpgrades.filter((d) =>
    d.currency === 'regard'
      ? state.meta.loop > 1 || state.meta.regard > 0
      : d.currency === m.currency || balance(state, d.currency) > 0);
  return [...m.upgrades, ...shared].filter((d) => isVisible(state, d));
}

/** Keeps the levels of automation upgrades only. */
export function automationsOnly(owned: Record<string, number>): Record<string, number> {
  const keep = new Set(allModules().flatMap((m) => m.upgrades.filter((u) => u.kind === 'automation').map((u) => u.id)));
  return Object.fromEntries(Object.entries(owned).filter(([id]) => keep.has(id)));
}
