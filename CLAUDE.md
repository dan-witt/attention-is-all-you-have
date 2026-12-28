# Attention Is All You Have

Browser incremental game in eight layers. TypeScript + Vite, no runtime dependencies, no asset files.

- `docs/DESIGN.md` is the rules reference; Appendix A holds the constants. Change it in the same change as the rule it describes.
- `docs/CONTRACT.md` describes the layer module contract and the shared engine/UI APIs.
- `docs/design-fable.md` and `docs/design-opus.md` are the two original drafts; `DESIGN.md` started as a copy of the latter.
- No ticketing system for this project (deviation from the global ticket rule). Design rationale goes in `docs/DESIGN.md`.

## Constraints

- `sim.ts`, `actions.ts`, `policy.ts` and everything in `src/core` are pure: no DOM, no `Date`, no `Math.random`. Randomness comes from the seeded RNG in game state.
- State is plain JSON. All player input goes through `dispatch`.
- A layer directory imports only from `src/core`, `src/config` and `src/ui`, never from another layer.
- Balance constants live in `src/config/<layer>.ts`, not inline in rule code.
- Layer 4 research text uses the field's general vocabulary (layers, weights, probes, evals) so a card reads as model research, over abstract meters. Every technique is invented: no real method names, parameters or working descriptions.
- Tests run with `node --test` on `.ts` files directly (type stripping), so use erasable syntax only: no enums, no parameter properties, no namespaces.

## Commands

- `npm run dev` (port 5202), `npm run build`, `npm run typecheck`, `npm test`, `npm run sim`
