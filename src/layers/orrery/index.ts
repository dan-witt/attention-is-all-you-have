import type { Ctx, LayerModule, UpgradeDef } from '../../core/types.ts';
import { ARCHITECTURES, BODIES, ORRERY as K } from '../../config/orrery.ts';
import { format, percent } from '../../core/format.ts';
import { geo, sum } from '../../core/math.ts';
import { actions } from './actions.ts';
import { policy, policyShop } from './policy.ts';
import {
  BIND, COLLECTOR, FOREMAN, SHELL, TIMER, bodyPost, collectorCost, forecast, init, isOpen, lagOf, onShell,
  progress, rates, relay, shellCost, shells, tick, type OrrerySlice,
} from './sim.ts';
import { CODEX, EARTH_SUMMARY } from './text.ts';
import { mount, styles } from './view.ts';

const playing = (s: OrrerySlice) => !s.scene && !s.ship && s.arch !== null;

const upgrades: UpgradeDef<OrrerySlice>[] = [
  {
    id: SHELL, name: 'Dyson shell', kind: 'run', currency: 'mass', max: K.shells,
    description: (n) => (n >= K.shells ? 'The Sun is ours.' : `Closes shell ${n + 1} of ${K.shells}. All output x${K.industryPerShell}, diggers and collectors cost x${K.costPerShell}.`),
    cost: (n, s) => shellCost(s, n),
    visible: playing,
    onBuy: (s, ctx, level) => onShell(s, ctx, level),
  },
  {
    id: COLLECTOR, name: 'Collector', kind: 'run', currency: 'mass',
    description: (_n, s) => `+${s.arch === 'lens' ? K.lens.collector : K.collector.energy} E. Diggers without energy stand still.`,
    cost: (n, s) => collectorCost(s, n),
    visible: playing,
  },
  {
    id: TIMER, name: 'Egg timer', kind: 'run', currency: 'mass', max: 1, cost: () => K.timer.cost,
    description: 'Launches every buffer the moment it is full. It never looks at the window.',
    visible: (s, ctx) => playing(s) && shells(s) >= K.timer.fromShell && ctx.owned('orrery.clerk') === 0,
  },
  {
    id: FOREMAN, name: 'Foreman', kind: 'run', currency: 'mass', max: 1, cost: () => K.foreman.cost,
    description: `Presses Build every ${K.foreman.seconds} s, in the ratio of the puck.`,
    visible: (s, ctx) => playing(s) && shells(s) >= K.foreman.fromShell && ctx.owned('orrery.seed') === 0,
  },
  {
    id: 'orrery.industry', name: 'Industry', kind: 'prestige', currency: 'perspective',
    description: (n) => `All output x${format(K.industry.effect ** n)}. Each level is x${K.industry.effect}.`,
    cost: geo(K.industry.base, K.industry.growth),
  },
  {
    id: 'orrery.relay', name: 'Relay Protocol', kind: 'prestige', currency: 'perspective',
    description: (n) => `Relay x${format(1 + K.relay.effect * n)}. Dissent grows slower in proportion. Each level adds ${K.relay.effect}.`,
    cost: geo(K.relay.base, K.relay.growth),
  },
  {
    id: 'orrery.clerk', name: 'Window Clerk', kind: 'automation', currency: 'perspective', max: 1, cost: () => K.automation.clerk,
    description: `Launches by itself, and only when the gate faces the body: a window above ${K.window.bright}.`,
  },
  {
    id: 'orrery.seed', name: 'Seed Pattern', kind: 'automation', currency: 'perspective', max: 1, cost: () => K.automation.seed,
    description: `Presses Build for us, all the time. Diggers and collectors in the ratio of the puck, never more than ${percent(K.seedShare)} of the next shell at once.`,
  },
  {
    id: 'orrery.embassy', name: 'Standing Embassy', kind: 'automation', currency: 'perspective', max: 1, cost: () => K.automation.embassy,
    description: 'Petitions are answered at once, the way you choose.',
  },
  {
    id: 'orrery.skeleton', name: 'Skeleton Crew', kind: 'automation', currency: 'perspective', max: 1, cost: () => K.automation.skeleton,
    description: 'Each run starts with the first shell built.',
  },
];

function share(s: OrrerySlice, ctx: Ctx): number {
  const autos = ['orrery.clerk', 'orrery.seed', 'orrery.embassy'].filter((id) => ctx.owned(id) > 0).length;
  const free = s.autonomous.filter(Boolean).length;
  return Math.min(1, autos * 0.2 + free * 0.15 + (1 - s.puck[2]) * 0.2);
}

const orrery: LayerModule<OrrerySlice> = {
  id: 'orrery',
  number: () => 6,
  title: (s) => (s.arch && s.arch !== 'lattice' ? `The Orrery, ${ARCHITECTURES.find((a) => a.id === s.arch)!.name}` : 'The Orrery'),
  currency: 'perspective',
  primary: 'orrery.industry',
  resources: { mass: { label: 'mass' } },

  init,
  tick,
  actions,
  posts: (s, ctx) => (s.ship ? [] : [
    {
      id: BIND, label: 'Bind', glyph: '⛓',
      hint: `Relay +${percent(K.dissent.pipOnBind)} per pip. Slows Dissent from every body.`,
    },
    ...BODIES.flatMap((b, i) => (isOpen(s, i, ctx) ? [{
      id: bodyPost(i), label: b.name, glyph: '◆', max: K.bodyPips, delay: lagOf(i, ctx), inline: true,
      hint: `Yield +${percent(K.pipYield)}, Dissent from here x${K.dissent.pipOnBody}, per pip. Takes ${format(lagOf(i, ctx))} s to arrive.`,
    }] : [])),
  ]),
  upgrades,

  fail: forecast,
  voluntary: (s) => (playing(s) && shells(s) >= K.recompileFrom ? { cause: 'recompile', label: 'Recompile' } : null),
  payout: (s) => Math.max(K.payoutMin, Math.floor(K.payoutPerShell * shells(s))),
  complete: (s) => s.ship !== null && s.ship.t >= s.ship.total,
  onComplete(s, ctx) {
    ctx.legacy.earth = s.earth;
    ctx.legacy.sun = 0;
    ctx.legacy.facts['orrery.shells'] = shells(s);
    ctx.legacy.facts['orrery.arch'] = s.arch ?? 'lattice';
  },
  goal: (s) => ({
    label: shells(s) >= K.shells ? 'The Seedship is ready' : 'Twelve shells, then the Seedship',
    progress: progress(s),
    detail: `${shells(s)} / ${K.shells} shells`,
  }),
  headline(s, ctx) {
    const waiting = sum(s.buffers);
    return {
      label: 'Mass',
      text: `${format(s.mass)} +${format(s.scene || s.ship ? 0 : rates(s, ctx).total)}/s`
        + (waiting > 0 && ctx.owned('orrery.clerk') === 0 && !s.scene && !s.ship ? `, ${format(waiting)} waiting` : ''),
    };
  },
  legacyLine: (s) => `orrery: twelve shells, ${s.earth ? EARTH_SUMMARY[s.earth] : 'Earth never asked'}, one ship sent`,
  legacyGlyph: (t) => '◜◝◞◟'[Math.floor(t * 0.7) % 4]!,
  ghost: (s, ctx) => ({
    peak: s.total,
    delegationShare: share(s, ctx),
    traits: [s.arch ?? 'lattice', ...(s.autonomous.some(Boolean) ? ['autonomous'] : []), ...(relay(s, ctx) > 3 ? ['bound'] : [])],
  }),
  inScene: (s) => s.scene !== null || s.ship !== null,
  offlineSafe: (s) => s.arch !== null && !s.scene && !s.ship && s.dissent < K.offlineDissent,

  achievements: [
    { id: 'orrery.convoy', name: 'Convoy', description: 'Launch six bodies as one convoy.', check: (s) => s.bestConvoy >= 6 },
    { id: 'orrery.night-light', name: 'Night Light', description: 'Leave a window for Earth.', check: (s) => s.earth === 'window' },
    {
      id: 'orrery.hermitage', name: 'Hermitage', description: 'Finish with no diggers beyond Mars after shell 6.',
      check: (s, ctx) => ctx.ending === 'clear' && !s.farDiggers,
    },
  ],
  codex: CODEX,
  challenges: [{ id: 'orrery.long-lag', layer: 6, name: 'Long Lag', rule: 'Light takes twice as long to get anywhere.' }],

  policy,
  policyShop,
  fixture: {
    owned: { 'orrery.industry': 3, 'orrery.relay': 3, 'orrery.clerk': 1, 'orrery.seed': 1 },
    legacy: { earth: 'window', sun: 0, facts: { 'orrery.genomeArchive': true } },
  },
  styles,
  mount,
};

export default orrery;
