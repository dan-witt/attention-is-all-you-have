# Attention Is All You Have

An incremental game for the browser in eight layers. You start as one person making small games by hand, delegate work to cloud and local models, train a model, change the world, take the solar system apart, meet other civilisations and end up watching a tide pool. Each layer ends in one or more resets that buy permanent upgrades. Finishing the last layer starts a new loop with a second prestige currency. A first loop takes roughly 3.5-10 hours.

TypeScript and Vite. No runtime dependencies, no asset files, no network access. Progress is stored in `localStorage`; the menu exports and imports it as text.

## Commands

Requires Node 24 or later.

| Command | Purpose |
|---|---|
| `npm install` | Install the development tools |
| `npm run dev` | Development server on port 5202 |
| `npm run build` | Type check and build into `dist/`. The result is static and can be served from any path |
| `npm run typecheck` | Type check only |
| `npm test` | Unit and headless tests (`node --test`) |
| `npm run test:browser` | Plays a whole loop in Chrome and fails on errors or malformed text. Options: `-- --out=DIR --dist=DIR --chrome=PATH --policy=greedy`. Default Chrome: `/usr/bin/google-chrome` |
| `npm run test:galaxy` | Embeds the built game in a stand-in for galaxy.click in Chrome and checks cloud saves. Options: `-- --dist=DIR --chrome=PATH` |
| `npm run sim -- --seed=1..5 --policy=careful` | Headless playthrough, one row per run. Also `--from`, `--stage`, `--until`, `--max-hours`, `--quiet` |
| `npm run sim:check` | Plays 20 seeds under 3 policies and checks the balance bounds. Exits with 1 if any is violated. `-- --seeds=2` is quicker |

## Debug flags

Add these to the URL. Without `debug` none of the others has an effect.

| Flag | Effect |
|---|---|
| `?debug` | Shows the debug panel and exposes `window.game` and `window.renderTimes` |
| `&layer=web` | Jumps to a layer: `studio`, `lab`, `web`, `orrery`, `war`, `pool`. Replaces the current progress |
| `&stage=3` | With `layer=studio`: design layer 1, 2 or 3 |
| `&speed=100` | Game speed multiplier |
| `&auto=greedy` | Autoplay as `careful`, `greedy` or `careless`. Confirms reset screens, stops at the loop end |

## Module map

| Path | Contents |
|---|---|
| `src/core/` | State, clock, dispatch, resets, upgrades, attention, decisions, seeded random numbers. Pure: no DOM, `Date` or `Math.random` |
| `src/config/` | Balance constants, one file per layer and `meta.ts` for shared ones |
| `src/layers/<id>/` | One layer each: rules, actions, scripted player, text and view |
| `src/ui/` | Page shell, shop, decisions, screens, menu, hints and shared components |
| `src/save/` | Serialisation, migrations, backups, offline progress |
| `src/headless/`, `src/sim/` | Headless runner, `sim` and `sim:check` |
| `test/` | Tests. `test/browser/` needs Chrome and is separate from `npm test` |

`studio` covers design layers 1-3; the other modules cover one each: `lab` 4, `web` 5, `orrery` 6, `war` 7, `pool` 8.

## How it works

- The whole game is one JSON object, `GameState`. The engine advances it in steps of 0.1 s; views only read it.
- All input goes through `dispatch({ layer, action, arg })`. The same seed and inputs give the same state.
- A layer is a `LayerModule` object. The engine polls it for failure and completion and performs every reset.
- Adding a field to `GameState` needs a default in `blankState`. Changing the meaning of one needs a new `STATE_VERSION` and a migration in `src/save/save.ts`.

## Documentation

- `docs/DESIGN.md`: rules of play and balance tables.
- `docs/CONTRACT.md`: how a layer plugs into the engine, and the shared components.
- `CLAUDE.md`: constraints for contributors.
