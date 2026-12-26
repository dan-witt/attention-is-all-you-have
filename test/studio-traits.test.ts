import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/layers/index.ts';
import type { GameState, Traits } from '../src/core/types.ts';
import { getCtx } from '../src/core/ctx.ts';
import { jumpTo } from '../src/core/debug.ts';
import { dispatch, step } from '../src/core/engine.ts';
import { newGame } from '../src/core/reset.ts';
import { describe, figureOf, titleOf, traitEffects } from '../src/layers/studio/developer.ts';
import { buildRate, floodT, polishRate, rates, type StudioSlice } from '../src/layers/studio/model.ts';
import studio from '../src/layers/studio/index.ts';

const slice = (g: GameState) => g.slices.studio as StudioSlice;
const act = (g: GameState, action: string, arg?: unknown) => dispatch(g, { layer: 'studio', action, arg });
const engine = (g: GameState, action: string, arg?: unknown) => dispatch(g, { layer: 'engine', action, arg });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

/** A second loop, played by somebody called Orrin. */
function secondLoop(traits: Partial<Traits> = {}): GameState {
  const g = newGame(1);
  g.meta.loop = 2;
  Object.assign(g.meta.devTraits, traits);
  g.meta.inherited = { person: 'Orrin', people: 'Veshti', species: 'Pelaster palmata', review: '', devName: 'Sam', firstGameName: 'Moth Rally', modelName: '', townName: '' };
  g.legacy.devName = 'Orrin';
  return g;
}
function shipFirst(g: GameState): void {
  const p = slice(g).project!;
  p.done = p.S;
  act(g, 'ship');
  engine(g, 'decide', { id: 'studio.name', index: 0 });
}

test('the credits keep the evolved developer unless another name is typed', () => {
  for (const [typed, expected] of [[undefined, 'Orrin'], ['  ', 'Orrin'], ['Wren', 'Wren']] as const) {
    const g = secondLoop();
    shipFirst(g);
    assert.equal(g.decisions[0]!.input!.value, 'Orrin');
    engine(g, 'decide', { id: 'studio.credits', index: 0, text: typed });
    assert.equal(g.legacy.devName, expected);
  }
});

test('typing goes on into the next game while the button is held', () => {
  const g = secondLoop();
  Object.assign(g.prestige.owned, { 'studio.scope': 1, 'studio.ship': 1 });
  act(g, 'hold', true);
  for (let i = 0; i < 90; i++) step(g, 0.1);
  const s = slice(g);
  assert.ok(s.shipped >= 1 && s.typing);
  const { id, done } = s.project!;
  for (let i = 0; i < 10; i++) step(g, 0.1);
  assert.equal(s.project!.id, id);
  near(s.project!.done, done + 5);
});

test('the figure at the desk follows the traits', () => {
  const human = getCtx(newGame(1));
  assert.deepEqual([figureOf(human).evolved, figureOf(human).limbs, figureOf(human).eyes], [false, 2, 2]);
  assert.equal(titleOf(human), 'You');
  assert.deepEqual(traitEffects(human), []);

  const many = getCtx(secondLoop({ limbs: 1, lifespan: 1, senses: 1, sociality: 1, temper: 1 }));
  const few = getCtx(secondLoop({ limbs: -1, lifespan: -1, senses: -1, sociality: -1, temper: -1 }));
  assert.equal(titleOf(many), 'Orrin, of the Veshti');
  assert.deepEqual([figureOf(many).limbs, figureOf(few).limbs], [8, 2]);
  assert.ok(figureOf(many).pace < 1 && figureOf(few).pace > 1);
  assert.ok(figureOf(many).lean > 0 && figureOf(few).lean < 0);
  assert.notEqual(describe(many), describe(few));
  assert.equal(traitEffects(many).length, 5);
});

test('trait modifiers of design 5.2 reach layers 1 to 3', () => {
  const g = secondLoop({ limbs: 1 }), ctx = getCtx(g);
  engine(g, 'placePip', { post: 'studio.build', delta: 2 });
  engine(g, 'placePip', { post: 'studio.polish', delta: 1 });
  near(buildRate(ctx), 4);
  near(polishRate(ctx), 0.8);

  const brief = newGame(1);
  brief.meta.devTraits.lifespan = -1;
  jumpTo(brief, 'studio', 2);
  slice(brief).owned['studio.seat'] = 1;
  near(floodT(slice(brief), getCtx(brief)), 300 * 0.75);
  near(rates(slice(brief), getCtx(brief)).cloud, 4 * 1.4);
  const hint = (id: string) => studio.posts(slice(brief), getCtx(brief)).find((p) => p.id === id)!.hint!;
  assert.match(hint('studio.hands'), /x1\.4/);
});
