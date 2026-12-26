# Layer contract

For engineers writing a layer. Rules of play are in `DESIGN.md`. Exact types are in `src/core/types.ts`; this file explains how they are used.

## Ownership

You own `src/layers/<id>/`, `src/config/<id>.ts` and `test/<id>*.test.ts`. Do not edit anything else. If the engine lacks something, work around it inside your layer and report it.

- `src/layers/<id>/index.ts` default-exports a `LayerModule`. Replace the stub; keep the path and the default export.
- Import only from `src/core`, `src/config`, `src/ui` and your own directory. `src/layers/stub.ts` is a worked example and a test fixture; do not import it.
- Relative imports need the `.ts` extension. Erasable TypeScript only.
- `index.ts` is loaded by Node for tests and the simulator. No DOM access at module top level (inside `mount` is fine) and no CSS imports: put CSS in the `styles` string.
- Suggested files: `sim.ts`, `actions.ts`, `policy.ts`, `view.ts`, `text.ts`, `index.ts`. All but `view.ts` are pure.

| Id | Design layers | Currency | Shared pips sold in it |
|---|---|---|---|
| `studio` | 1, 2, 3 | `lessons` | `pip.4`, `pip.5` |
| `lab` | 4 | `precepts` | `pip.6` |
| `web` | 5 | `precepts` | `pip.6` |
| `orrery` | 6 | `perspective` | `pip.7`, `pip.8` |
| `war` | 7 | `perspective` | `pip.7`, `pip.8` |
| `pool` | 8 | `fossils` | none |

The engine sells the pip upgrades and all Regard gifts. Do not declare them.

## The module

`s` is your slice: plain JSON extending `BaseSlice`. Mutate it in place in `tick` and `actions`, nowhere else. Never store `Infinity`, `NaN`, `Map`, `Set` or class instances in it.

| Member | Meaning |
|---|---|
| `id`, `currency` | As in the table above |
| `number(s)`, `title(s)` | Design layer number and header title |
| `primary` | Id of your main multiplier upgrade. Pity and Muscle Memory add free levels to it |
| `init(ctx, prev)` | Fresh run. `prev` is the slice being reset, or null on first entry. Copy what must survive (stage, blueprints, saved preferences) |
| `tick(s, dt, ctx)` | `dt` is 0.1 in play, 1 to 10 offline. Must be stable at `dt = 10` |
| `actions` | `{ name(s, arg, ctx) }`. The only way a view changes state. Validate `arg` |
| `posts(s, ctx)` | Places pips can go. May change over time; pips on vanished posts return to the header |
| `keepPosts?(ctx, post)` | Whether the pips on `post` stay after a reset. Default true. Ignore `post` to answer for all |
| `upgrades` | See below |
| `resources` | `{ cash: { label: 'Cash', prefix: '$' } }`, one entry per slice key used as an in-run currency |
| `fail(s, ctx)` | See "Ending a run". Also drives the forecast chip |
| `voluntary(s, ctx)` | Cause and button label of the voluntary reset, or null to hide it |
| `payout(s, ctx, cause)` | Prestige currency if the run ended now. Floored by the engine. Also paid on completion, with cause `'clear'` |
| `complete(s, ctx)` | True once the layer is finished |
| `onComplete?(s, ctx)` | Write `ctx.legacy` here. The slice is deleted afterwards |
| `goal(s, ctx)` | Unlock condition of the next layer, `progress` 0..1. Shown from the first minute |
| `headline(s, ctx)` | Key resource in the header, already formatted |
| `legacyLine`, `legacyGlyph(t)` | One line for the finished-layer strip, and a short animated text glyph |
| `ghost?(s, ctx)` | `peak`, `delegationShare`, `traits`, and `kind` if the cause does not imply it |
| `offlineSafe(s, ctx)` | False stops offline time. See DESIGN 6.4 for each threshold |
| `inScene?(s)` | True while a set piece or ending runs. The shell hides the forecast chip and locks the shop and the voluntary reset button |
| `achievements` | `check(s, ctx)` runs once per second, and at the end of a run with `ctx.ending` set to `'clear'` or the cause. Pure |
| `codex` | Static entries, unlocked with `ctx.unlockCodex(id)` |
| `challenges?` | `{ id, layer, name, rule }`. Test with `ctx.challenge(id)`; call `ctx.breakChallenge()` on violation |
| `policy`, `policyShop?` | Scripted player, below |
| `fixture?` | Typical upgrades and legacy of a player leaving this layer. Used by debug jumps to later layers |
| `debugStage?(s, stage, ctx)` | Studio only |
| `styles?`, `mount` | View, below |

`posts`, `fail`, `goal`, `headline`, `voluntary`, `payout`, `complete`, `offlineSafe` and `visible`/`cost` of upgrades are called often, some every frame. Keep them cheap and never write or draw random numbers in them.

## Upgrades

```ts
const upgrades: UpgradeDef<LabState>[] = [
  { id: 'lab.rack', name: 'Rack', description: 'More compute.', kind: 'run', currency: 'funding',
    cost: geo(LAB.rackCost, LAB.rackGrowth) },
  { id: 'lab.questions', name: 'Better Questions', description: (n) => `Rate x${1.5 ** n}`,
    kind: 'prestige', currency: 'precepts', cost: geo(5, 1.4) },
  { id: 'lab.tripwire', name: 'Tripwire', description: '...', kind: 'automation',
    currency: 'precepts', cost: () => 3, max: 1 },
];
```

- **Ids of upgrades, posts, achievements, codex entries, challenges, decisions, stats and `legacy.facts` start with the layer id and a dot.**
- `kind: 'run'` spends a numeric key of your slice; levels are in `s.owned` and a reset clears them. `'prestige'` is lost at the meta reset. `'automation'` is kept for ever.
- Read levels with `ctx.owned(id)`, which includes free levels. Do not read `prestige.owned`.
- `visible(s, ctx)` hides an item. The engine handles affordability, limits, buying 10 or the maximum, and rendering.
- `onBuy(s, ctx, level)` is for side effects. Anything `init` depends on needs none: the reset screen buys before `init` runs.
- Automations act in `tick` using `ctx.canBuy(id)` and `ctx.buy(id, count)`.

## ctx

Same object in ticks, actions, policies and (for reading) views.

| Group | Members |
|---|---|
| Time | `time`, `run`, `runSeconds`, `offline`, `speed`, `every(seconds)`: how many periods elapsed this tick; use it for once-per-second work, in `tick` only |
| Random | `rng.next() range(a,b) int(a,b) chance(p) pick(list) shuffle(list) normal(mean, sd)` |
| Attention | `pips(post)` arrived; `pipsPlaced(post)` including in transit; `pipPower(post)` arrived, adjusted by the sociality trait, use it for rates; `freePips`, `maxPips`, `placePip(post, delta)` |
| Attention costs | `holdPips(seconds, label, { count, from })` takes pips away and returns them later; `lendPips(seconds, label, count)` |
| Upgrades | `owned(id)`, `cost(id)`, `canBuy(id)`, `buy(id, count)`, `wallet(currency)`, `award(amount)` |
| Text | `log(text, kind)` with kind `narration`, `event`, `review` or `system`; `unlockCodex(id)` |
| Stats | `stat(key, amount)`, `statMax(key, value)`, `readStat(key)`. Lifetime values. Per-run counters belong in the slice |
| Decisions | `pushDecision(spec)`, `hasDecision(id)`, `clearDecisions(filter?)` |
| Preferences | `pref(key, fallback)`, `setPref(key, value)`. Strings, numbers and booleans that survive resets, layers and loops, such as a saved layout or priority. Keys start with the layer id |
| Previous loop | `inherited`: names of the evolved developer (`person`, `people`, `species`, `review`) and of the last loop (`devName`, `firstGameName`, `modelName`, `townName`), or null in loop 1; `message`: the last text typed at Look Back. `legacy.devName` starts as `inherited.person` |
| Other layers | `legacy` (read and write), `ghosts`, `resets(layerNumber?)`, `state` (read only) |
| Meta | `trait(name)` -1..1, `variation(id)`, `challenge(id)`, `constant(id)`, `bonus`, `failDelay` |
| Stages | `advanceStage(payout)` |
| Child games | `child.create(layer, seed, setup?)`, `child.step(child, dt, policy?)` |

You must apply these yourself:

- `ctx.bonus` multiplies your primary production.
- `ctx.failDelay` seconds are added to your grace period before the first failure.
- Your trait effects (DESIGN 5.2), your variation (ids in `src/config/meta.ts`) and your constant (`floodT`, `ceiling`, `lag`, `yield`). The +1 pip and `pipPower` parts of sociality are done.
- `ctx.offline` means no events and nothing hostile. `pushDecision` already refuses offline.
- `state.settings.skipSetPieces` and `reducedMotion`. Count views of a scene with a stat such as `lab.seen.runaway`; scenes over 5 s are skippable after the first.

Legacy fields: `devName`, `firstGameName` (studio), `modelName`, `modelTraits` (lab), `accord`, `townName` (web), `earth`, `sun` (orrery), `reunion`, `concords` (war), `contamination`, `nextTraits` (pool), and `facts` for anything else. `legacy.sun` runs from 1 to 0 and dims the whole UI; it stays where you leave it for later layers. `state.meta.past` lists earlier developers and `state.meta.prayers` holds texts typed at the final ending.

### Posts

```ts
posts: (s) => [
  { id: 'lab.hold', label: 'Hold', glyph: '✊', hint: 'Resists the pull.' },
  { id: 'orrery.body.7', label: 'Kuiper Reach', max: 2, delay: 15, inline: true },
]
```

`delay` is the travel time before a pip counts. `inline: true` leaves the post out of the shell's post bar; draw it in your stage with `createPipPost`, or dispatch `placePip` yourself.

### Decisions

```ts
ctx.pushDecision({
  id: 'lab.name', title: 'A request', body: 'May I have a name?', timeout: 30, default: 1,
  input: { value: '', maxLength: 24 },
  options: [{ label: 'Give it this name', action: 'nameModel', useInput: true },
            { label: 'Let it choose', action: 'nameModel', arg: null }],
});
```

The chosen option dispatches your action with `arg`, or with the typed text if `useInput` is set. On timeout the option at index `default` is applied, so it must be harmless. Omit `timeout` for no limit; headless play then answers with the default at once. At most 4 are open; a duplicate id or a full queue returns false. 

`clearDecisions()` withdraws your open decisions without applying any option. Pass an id or a predicate `(d) => boolean` to withdraw some of them. Call it when a set piece or ending scene starts. The engine does it for all decisions when a reset screen opens, at a reset and when a stage or layer completes.

## Ending a run

The engine polls; you never call a reset.

1. After each tick it calls `complete`, then `fail`.
2. `fail` returns null when there is no danger. Otherwise it returns `{ cause, label, eta }`. While `eta > 0` the shell shows a chip below 300 s. At `eta <= 0` the engine freezes the game and opens the reset screen.
3. Grace periods and set pieces (bankruptcy grace, runaway) happen inside your layer first: keep `eta` positive until the scene is over.
4. On confirmation the engine pays `payout(s, ctx, cause)`, archives a ghost, logs `run 000N archived.`, increments the run, applies pity, buys the upgrades picked on the screen, then calls `init(ctx, prev)`.
5. Voluntary resets follow the same path with the cause from `voluntary`, and can be cancelled.

Causes with a ghost kind: `bankruptcy`, `winddown`, `runaway`, `interrupted`, `checkpoint`, `secession`. Any other cause gives `paused` unless `ghost()` sets `kind`.

When `complete` is true the engine pays `payout(..., 'clear')`, calls `onComplete`, records the legacy line and enters the next layer at once. Finish any closing scene before `complete` returns true. After `pool` completes it opens the loop-end screen, which computes Regard from `legacy.contamination`, `legacy.concords` and `legacy.nextTraits`.

### Studio stages

`studio` covers design layers 1, 2 and 3 in one slice with `stage: 1 | 2 | 3`.

- `number(s)` returns `s.stage`; the header, reset counts, pity and run records use it. `state.layer` stays `'studio'`.
- `init(ctx, prev)` keeps `prev.stage`, so a reset returns to the start of the current stage.
- To leave stage 1 or 2, call `ctx.advanceStage(payout)` **before** changing `s.stage`, then set up the new stage yourself, clearing `s.owned` if the stage starts clean. It pays, records a clear and restarts the run clock.
- `complete` is true only when leaving stage 3. The legacy strip gets one studio line.

### A second studio inside the pool

`ctx.child.create('studio', seed, setup)` returns a complete private `GameState`. Store it in your slice; it is plain JSON. `ctx.child.step(child, dt, policy)` plays it under the studio's own policy and confirms its resets. It stops when `child.completed` is non-empty. In a view, `api.mountChild(root, () => s.desk)` mounts the studio's view read-only and returns `{ render(frame), destroy() }`. Scale it with CSS on the parent. Studio code must therefore keep no module-level state and take everything from `s`, `ctx` and `api`.

## View

```ts
mount(root, api) {
  const stage = createCanvas(root);
  const pad = createTernaryPad({ ... });
  api.instrument.append(pad.el);
  return {
    render(s, frame) { if (stage.begin()) draw(stage, s); pad.update({ weights: { main: s.puck } }); },
    destroy() { stage.destroy(); },
  };
}
```

- `mount` is called once when the layer becomes active, and again after a load, import, debug jump to it from elsewhere or new loop. It is **not** called again after a reset, so do not cache the slice: use the `s` passed to `render`.
- `render(s, { now, dt })` runs every animation frame, with real seconds. Read only. Build DOM once; use `setText`, `setAttr` and `show` from `ui/dom.ts`, which write only on change. Target under 4 ms.
- `Math.random` is allowed for visual effects.
- `root` is a scrolling, absolutely positioned box with class `layer-<id>`. Prefix your CSS with it.
- Clean up timers, observers and document listeners in `destroy`. The shell empties `instrument` and `panel` itself.

`api`: `dispatch(action, arg)`, `engine(action, arg)`, `state()`, `ctx()`, `instrument` (top of the right column), `panel` (between instrument and shop), `readOnly`, `reducedMotion()`, `relabel(words | null)` (replaces shop item names and the voluntary reset label, for the runaway scene), `mountChild`.

Engine actions: `placePip {post, delta}`, `clearPips`, `buy {id, count: n | 'max'}`, `decide {id, index, text?}`, `requestReset`, `cancelReset`, `confirmReset {buy: ids}`, `useBank {active}`, `setting {key, value}`, `pref {key, value}` (what `ctx.setPref` does, for views).

The shell already draws: header, forecast chip, goal bar, post bar, decisions, shop, voluntary reset button, log, reset screen. Do not repeat them.

## Components

```ts
import { createTernaryPad, toXY, fromXY } from '../../ui/ternary.ts';
const pad = createTernaryPad({
  corners: ['You', 'Cloud', 'Local'],            // top, left, right; a segment has two, a dot one
  mode: 'triangle',                              // or 'segment', 'dot'
  pucks: [{ id: 'art', label: 'Art', color: 'var(--c2)', shape: 'diamond' }],
  onChange: (id, w) => api.dispatch('route', { id, w }),   // drag and arrow keys
  onGrab, onRelease,                             // optional
});
pad.update({ weights: { art: s.art }, shadows: { art: s.believed }, ring: s.gain, readOnly: false });
```

Weights are `[a, b, c]` summing to 1; in a segment `c` is 0. The pad only reports input: the puck moves when you pass new weights. `ring` draws a 0..1 arc around the first puck. `pad.under` is an SVG group beneath the pucks for trails or fog, in the coordinates of `toXY` (200 x 180). Helpers `bary` and `mixBary` are in `core/math.ts`.

```ts
import { createPipPost, createProgressBar, createGauge } from '../../ui/widgets.ts';
const post = createPipPost(api, 'web.sponsor.12');   // el, update() each frame
const bar = createProgressBar();                      // el, set(fraction, label?)
const drift = createGauge({ label: 'Drift', max: 100, marks: [{ at: 80, label: 'Danger' }] });
drift.set(reported, halfWidth);                       // band of uncertainty

import { createCanvas } from '../../ui/canvas.ts';    // el, g, width, height, begin(), destroy()
import { drawLine, drawStacked, pushSample } from '../../ui/charts.ts';
drawLine(g, { x, y, w, h }, samples, { color, fill, min, max, dash });
drawStacked(g, rect, [{ data, color }], max);         // returns the y maximum

import { themeColor, SERIES } from '../../ui/theme.ts';
g.fillStyle = themeColor('--accent');                 // resolves CSS variables for canvas

import { h, svg, setText, setAttr, show } from '../../ui/dom.ts';
h('button', { class: 'x', onclick: fn, tip: 'Tooltip text' }, 'Label');
import { openDialog } from '../../ui/screens.ts';     // openDialog(cssClass, ...children)
```

`createCanvas` fills its parent, which needs a definite size and `position` other than static. Any element with a `data-tip` attribute (or `tip` in `h`) gets a tooltip.

Theme variables: `--bg --surface --raised --line --text --dim --accent --danger --good`, `--c1` to `--c6`, `--mono --serif --sans`, `--sun`. Classes: `num`, `serif`, `dim`, `big`, `row`, `primary`. Do not hard-code page backgrounds or text colours; they change with `--sun`. Pair every colour with a shape or label.

Formatting is in `core/format.ts`: `format`, `formatInt`, `percent`, `formatTime`, `formatRun`. Maths is in `core/math.ts`: `clamp`, `clamp01`, `lerp`, `remap`, `sum`, `geo`, `approach`, `decayShare`, `moveToward`, `entropy`, `bary`, `mixBary`.

## Policies and headless runs

`policy(s, ctx, name)` is called once per simulated second and returns actions; `layer` defaults to yours.

```ts
policy: (s, ctx, name) => [
  ...(ctx.freePips > 0 ? [{ layer: 'engine', action: 'placePip', arg: { post: 'lab.hold', delta: 1 } }] : []),
  { action: 'setPuck', arg: name === 'careful' ? [0.3, 0.3, 0.4] : [0.35, 0.55, 0.1] },
]
```

Support `careful`, `greedy` and `careless`. A policy must also press the button that ends the layer. Reset screens are confirmed for you, with purchases from `policyShop(s, ctx, budget, name)`: a priority list of prestige ids, repeats allowed, unaffordable ones skipped. Without it the order is automations, pips, then the primary. It runs before the payout, so `ctx.wallet` excludes it; `budget` includes it.

To keep the "longest gap" figure honest, call `ctx.stat('beats')` at moments that count as an event but are not a purchase, decision, achievement or run end.

```
npm run sim -- --from=web --until=web --seed=1..5 --policy=careful --max-hours=3
npm run sim -- --from=studio --stage=3 --until=studio --quiet
node --test 'test/<id>*.test.ts'
npx vite --port 52xx          # pick your own port; 5202 is npm run dev
http://localhost:52xx/?debug&layer=web&speed=10
http://localhost:52xx/?debug&layer=studio&stage=3
```

`?debug` adds a panel (speed, autoplay under a policy, layer jumps, currency grants, reset, complete) and exposes `window.game`; `game.state` is live. `&auto=greedy` starts autoplay. Jumps use the `fixture` of earlier layers, so results change as those layers land. `npm run typecheck` covers everybody's files: check that the errors in yours are gone.

`test/smoke.test.ts` plays each registered layer for ten simulated minutes under all three policies, checks for non-finite numbers and checks id prefixes. Keep it passing.
