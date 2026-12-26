import type { BaseSlice, LayerId, LayerModule, PrestigeCurrency } from '../core/types.ts';
import { clamp01, geo } from '../core/math.ts';
import { format } from '../core/format.ts';
import { h } from '../ui/dom.ts';
import { createProgressBar } from '../ui/widgets.ts';

/**
 * Minimal working layer. Engine tests use it as a fixture, and it stands in for layers that are
 * not written yet. Units accumulate; the run fails after `runLength` seconds and clears at `target`.
 */
export interface StubSlice extends BaseSlice {
  stage: number;
  units: number;
  stress: number;
}

export interface StubSpec {
  id: LayerId;
  number: number;
  title: string;
  currency: PrestigeCurrency;
  /** Design layers covered by this module. */
  stages?: number;
  target?: number;
  runLength?: number;
  cause?: string;
}

export function makeStub(spec: StubSpec): LayerModule<StubSlice> {
  const { id, number, target = 120, runLength = 40, cause = 'debug', stages = 1 } = spec;
  const primary = `${id}.primary`;
  return {
    id,
    number: (s) => number + s.stage - 1,
    title: (s) => (stages > 1 ? `${spec.title}, stage ${s.stage}` : spec.title),
    currency: spec.currency,
    primary,
    resources: { units: { label: 'Units' } },
    init: (_ctx, prev) => ({ owned: {}, stage: prev?.stage ?? 1, units: 0, stress: 0 }),
    tick(s, dt, ctx) {
      s.units += (1 + ctx.pipPower(`${id}.work`)) * (1 + ctx.owned(`${id}.tool`)) * 1.5 ** ctx.owned(primary) * ctx.bonus * dt;
      s.stress += dt;
      if (ctx.every(15)) {
        ctx.pushDecision({
          id: `${id}.offer`, title: 'An offer', body: 'Ten units, no questions.', timeout: 15, default: 1,
          options: [{ label: 'Accept', action: 'gift', arg: 10 }, { label: 'Decline' }],
        });
      }
      if (s.units >= target && s.stage < stages) {
        ctx.advanceStage(2);
        s.stage++;
        s.units = 0;
        s.stress = 0;
      }
    },
    actions: {
      work: (s) => { s.units += 1; },
      gift: (s, n: number) => { s.units += n; },
    },
    posts: () => [
      { id: `${id}.work`, label: 'Work', glyph: '✋' },
      { id: `${id}.rest`, label: 'Rest', glyph: '☕', max: 2 },
    ],
    upgrades: [
      { id: `${id}.tool`, name: 'Tool', description: '+1 to the base rate.', kind: 'run', currency: 'units', cost: geo(10, 2) },
      { id: primary, name: 'Primary', description: 'Rate x1.5.', kind: 'prestige', currency: spec.currency, cost: geo(2, 1.6) },
      { id: `${id}.auto`, name: 'Automation', description: 'Buys tools.', kind: 'automation', currency: spec.currency, cost: () => 1, max: 1 },
    ],
    fail: (s) => ({ cause, label: 'The stub gives out', eta: runLength - s.stress }),
    voluntary: () => ({ cause: 'winddown', label: 'Wind Down' }),
    payout: () => 4,
    complete: (s) => s.stage >= stages && s.units >= target,
    goal: (s) => ({ label: 'Next layer', progress: clamp01(s.units / target), detail: `${format(s.units)} / ${target}` }),
    headline: (s) => ({ label: 'Units', text: format(s.units) }),
    legacyLine: (s) => `${id}: ${format(s.units)} units`,
    legacyGlyph: (t) => '◐◓◑◒'[Math.floor(t) % 4]!,
    ghost: (s) => ({ peak: s.units, delegationShare: 0.5 }),
    offlineSafe: (s) => runLength - s.stress > 15,
    achievements: [{ id: `${id}.first`, name: 'Placeholder', description: 'Reach 10 units.', check: (s) => s.units >= 10 }],
    codex: [],
    policy: (_s, ctx) => [
      ...(ctx.freePips > 0 ? [{ layer: 'engine' as const, action: 'placePip', arg: { post: `${id}.work`, delta: 1 } }] : []),
      ...(ctx.canBuy(`${id}.tool`) ? [{ layer: 'engine' as const, action: 'buy', arg: { id: `${id}.tool` } }] : []),
    ],
    fixture: { owned: { [primary]: 2 } },
    debugStage: (s, stage) => { s.stage = stage; },
    mount(root, api) {
      const label = h('div', { class: 'num big' });
      const bar = createProgressBar();
      root.append(h('div', { class: 'stub' },
        h('p', { class: 'serif' }, `${spec.title} is not written yet.`), label, bar.el,
        h('button', { onclick: () => api.dispatch('work') }, 'Work')));
      return {
        render(s) {
          label.textContent = format(s.units);
          bar.set(s.units / target);
        },
        destroy() { root.replaceChildren(); },
      };
    },
  };
}
