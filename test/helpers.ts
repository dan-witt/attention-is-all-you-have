import type { GameAction, GameState } from '../src/core/types.ts';
import { TICK } from '../src/config/meta.ts';
import { dispatch, step } from '../src/core/engine.ts';
import { register } from '../src/core/registry.ts';
import { makeStub, type StubSlice } from '../src/layers/stub.ts';

/** Installs stub layers so that engine tests do not depend on real ones. */
export function installStubs(): void {
  register(makeStub({ id: 'studio', number: 1, title: 'Studio', currency: 'lessons', stages: 3, cause: 'bankruptcy' }));
  register(makeStub({ id: 'lab', number: 4, title: 'Lab', currency: 'precepts', cause: 'runaway' }));
  register(makeStub({ id: 'web', number: 5, title: 'Web', currency: 'precepts', cause: 'runaway' }));
  register(makeStub({ id: 'orrery', number: 6, title: 'Orrery', currency: 'perspective', cause: 'secession' }));
  register(makeStub({ id: 'war', number: 7, title: 'War', currency: 'perspective' }));
  register(makeStub({ id: 'pool', number: 8, title: 'Pool', currency: 'fossils' }));
}

export function run(state: GameState, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / TICK); i++) step(state, TICK);
}

export const act = (state: GameState, layer: GameAction['layer'], action: string, arg?: unknown) =>
  dispatch(state, { layer, action, arg });

export const slice = (state: GameState) => state.slices[state.layer] as StubSlice;

/** First path holding a number that JSON cannot store. */
export function badNumber(value: unknown, path = 'state'): string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? null : path;
  if (typeof value !== 'object' || value === null) return null;
  for (const [k, v] of Object.entries(value)) {
    const bad = badNumber(v, `${path}.${k}`);
    if (bad) return bad;
  }
  return null;
}
