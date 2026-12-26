import type { LayerModule, PostDef, Traits, UpgradeDef } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { clamp, clamp01, geo } from '../../core/math.ts';
import { format } from '../../core/format.ts';
import { actions } from './actions.ts';
import { POSTS_MAX, policy, policyShop } from './policy.ts';
import { initPool, tickPool } from './sim.ts';
import { CODEX, EPOCHS, TRAITS, describeTraits } from './text.ts';
import { mountPool, styles } from './view.ts';
import { GONE, candidateOf, failInfo, postOf, popOf, threshold, type PoolSlice } from './world.ts';

const upgrades: UpgradeDef<PoolSlice>[] = [
  {
    id: 'pool.strata', name: 'Strata', kind: 'prestige', currency: 'fossils',
    description: (n) => `The ground remembers. Complexity grows x${POOL.strata.factor} faster. Now x${format(POOL.strata.factor ** n)}.`,
    cost: geo(POOL.strata.cost, POOL.strata.growth),
  },
  {
    id: 'pool.light', name: 'Light Touch', kind: 'prestige', currency: 'fossils',
    description: (n) => `All Contamination x${POOL.lightTouch.factor}. Now x${(POOL.lightTouch.factor ** n).toFixed(2)}.`,
    cost: geo(POOL.lightTouch.cost, POOL.lightTouch.growth), max: POOL.lightTouch.max,
  },
  {
    id: 'pool.deep', name: 'Deep Time', kind: 'prestige', currency: 'fossils',
    description: `Epochs already completed once run ${POOL.deepTime.speed}x faster.`, cost: () => POOL.deepTime.cost, max: 1,
  },
  {
    id: 'pool.lineage', name: 'Preserved Lineage', kind: 'prestige', currency: 'fossils',
    description: 'The Candidate of the last world, or its most cared-for species, is there when the next one starts.',
    cost: () => POOL.lineageCost, max: 1,
  },
  {
    id: 'pool.steady', name: 'Steady Season', kind: 'automation', currency: 'fossils',
    description: 'Pressure stays where you put it, from one world to the next.', cost: () => POOL.steadyCost, max: 1,
  },
  {
    id: 'pool.refugia', name: 'Refugia', kind: 'automation', currency: 'fossils',
    description: 'Once per epoch a vanishing species is spared by itself. No hand, no fingerprint.', cost: () => POOL.refugiaCost, max: 1,
  },
];

/** Strictly between -1 and 1 with two decimals, as the next loop reads them. */
const carried = (t: Traits): Traits =>
  Object.fromEntries(TRAITS.map((k) => [k, Math.round(clamp(t[k], -1, 1) * 100) / 100])) as Traits;

function resembles(a: Traits, b: Traits): boolean {
  const size = (t: Traits) => Math.hypot(...TRAITS.map((k) => t[k]));
  return size(b) > 0.3 && Math.hypot(...TRAITS.map((k) => a[k] - b[k])) < 0.45;
}

const epochShare = (s: PoolSlice) => {
  const from = s.epoch === 0 ? 0 : threshold(s.epoch - 1);
  return clamp01((s.omega - from) / (threshold(s.epoch) - from));
};

const pool: LayerModule<PoolSlice> = {
  id: 'pool',
  number: () => 8,
  title: () => 'The Tide Pool',
  currency: 'fossils',
  primary: 'pool.strata',
  resources: {},
  init: initPool,
  tick: tickPool,
  actions,
  upgrades,

  posts(s) {
    const list: PostDef[] = s.species.map((sp) => ({
      id: postOf(sp.id), label: sp.name, inline: true, max: POSTS_MAX,
      hint: `Fit +${POOL.fit.pip}, and a stronger claim to be the Candidate.`,
    }));
    if (['leaving', 'away', 'fade', 'done'].includes(s.phase)) list.push({ id: GONE, label: 'Let go', inline: true });
    return list;
  },
  keepPosts: () => false,

  fail: failInfo,
  voluntary: (s) => (s.phase === 'world' && s.epoch > 0 ? { cause: 'released', label: 'Let This World Go' } : null),
  // Fossils do not outlast the loop, so finishing pays none and the last line of the log stays the last.
  payout: (s, _ctx, cause) => (cause === 'clear' ? 0 : POOL.fossils.base + POOL.fossils.perEpoch * s.epoch),
  complete: (s) => s.phase === 'done',
  onComplete(s, ctx) {
    const sp = candidateOf(s);
    ctx.legacy.contamination = Math.round(s.z * 10) / 10;
    ctx.legacy.nextTraits = sp ? carried(sp.traits) : null;
    if (s.people) {
      ctx.legacy.facts['pool.people'] = s.people.name;
      ctx.legacy.facts['pool.person'] = s.people.person;
    }
    if (sp) ctx.legacy.facts['pool.species'] = sp.name;
    if (s.desk?.copy.review) ctx.legacy.facts['pool.review'] = s.desk.copy.review;
    if (sp && ctx.state.meta.loop > 1 && resembles(sp.traits, ctx.state.meta.devTraits)) ctx.unlockCodex('pool.again');
  },
  goal(s) {
    const at = s.epoch >= POOL.deskEpoch ? POOL.deskEpoch : s.epoch + epochShare(s);
    return {
      label: s.epoch >= POOL.deskEpoch ? 'Look away' : 'Let them get as far as a desk',
      progress: at / POOL.deskEpoch,
      detail: `${EPOCHS[s.epoch]!.name}, ${s.epoch} of ${POOL.deskEpoch} epochs complete`,
    };
  },
  headline: (s) => ({ label: 'Complexity', text: format(s.omega) }),
  legacyLine: (s) => `pool: ${s.births} kinds of thing, one of them at a desk`,
  legacyGlyph: (t) => ['·  ', '·· ', '···', ' ··', '  ·', ' ··', '···', '·· '][Math.floor(t * 1.2) % 8]!,
  ghost(s) {
    const sp = candidateOf(s);
    return { peak: s.omega, delegationShare: 0, traits: sp ? describeTraits(sp.traits).split(', ') : [] };
  },
  inScene: (s) => s.phase !== 'world',
  offlineSafe: (s) =>
    s.phase === 'world' && s.z < POOL.contamination.offline && s.gardenT < POOL.garden.seconds / 2
    && !(s.epoch === POOL.deskEpoch - 1 && epochShare(s) > 0.98) && s.species.some((sp) => popOf(sp) > POOL.fading),

  achievements: [
    { id: 'pool.hands-off', name: 'Hands Off', description: 'Reach the Desk with Contamination below 10.',
      check: (s) => s.epoch >= POOL.deskEpoch && s.phase !== 'temple' && s.z < 10 },
    { id: 'pool.paradise', name: 'Paradise', description: 'End a world as a Garden.', check: (_s, ctx) => ctx.ending === 'garden' },
    { id: 'pool.patron', name: 'Patron', description: 'Buy a copy.', check: (s) => s.desk?.copy.bought === true },
    { id: 'pool.family-tree', name: 'Family Tree', description: '100 species in one world.', check: (s) => s.births >= 100 },
  ],
  codex: CODEX.map((c) => ({ ...c })),
  challenges: [{
    id: 'pool.no-miracles', layer: 8, name: 'No Miracles',
    rule: 'No comet, bridge, sparing, dream or answer. Refugia does not count.',
  }],

  policy,
  policyShop,
  fixture: {
    owned: { 'pool.strata': 1, 'pool.deep': 1, 'pool.steady': 1, 'pool.light': 1, 'pool.refugia': 1 },
    legacy: { contamination: 20, nextTraits: { limbs: 0.6, lifespan: -0.2, sociality: 0.1, senses: 0.3, temper: -0.4 } },
  },
  styles,
  mount: mountPool,
};
export default pool;
