import type { Decision, DecisionSpec, GameState } from './types.ts';
import { DECISION_CAP } from '../config/meta.ts';
import { getCtx } from './ctx.ts';
import { addStat } from './log.ts';
import { getModule } from './registry.ts';

export function pushDecision(state: GameState, spec: DecisionSpec): boolean {
  if (state.decisions.length >= DECISION_CAP || state.decisions.some((d) => d.id === spec.id)) return false;
  state.decisions.push({ ...spec, layer: state.layer, remaining: spec.timeout ?? null });
  return true;
}

export function clearDecisions(state: GameState, filter?: string | ((d: Decision) => boolean)): number {
  const matches = typeof filter === 'function' ? filter : (d: Decision) => filter === undefined || d.id === filter;
  const before = state.decisions.length;
  state.decisions = state.decisions.filter((d) => d.layer !== state.layer || !matches(d));
  return before - state.decisions.length;
}

export function answerDecision(state: GameState, id: string, index: number, text?: string): boolean {
  const i = state.decisions.findIndex((d) => d.id === id);
  const d = state.decisions[i];
  const option = d?.options[index];
  if (!d || !option) return false;
  state.decisions.splice(i, 1);
  addStat(state, 'engine.decisions');
  const slice = state.slices[d.layer];
  if (option.action && slice && d.layer === state.layer) {
    const handler = getModule(d.layer).actions[option.action];
    if (!handler) throw new Error(`decision ${id}: no action ${option.action} in ${d.layer}`);
    const typed = (text ?? d.input?.value ?? '').trim().slice(0, d.input?.maxLength ?? 60);
    handler(slice, option.useInput ? typed || d.input?.value : option.arg, getCtx(state));
  }
  return true;
}

export function tickDecisions(state: GameState, dt: number): void {
  for (const d of [...state.decisions]) {
    if (d.remaining === null) continue;
    d.remaining -= dt;
    if (d.remaining <= 1e-9) answerDecision(state, d.id, d.default);
  }
}
