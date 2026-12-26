import type { LayerModule, UpgradeDef } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { format } from '../../core/format.ts';
import { clamp01, geo } from '../../core/math.ts';
import { actions, ensureName } from './actions.ts';
import { policy, policyShop } from './policy.ts';
import {
  canRestore, computeWith, failInfo, goalProgress, loopGain, payoutFor, RACK, reportedDrift, tickLab,
} from './sim.ts';
import { initLab, type LabState } from './state.ts';
import { CODEX, RUNAWAY_NUMBERS, RUNAWAY_WORDS } from './text.ts';
import { mountLab, styles } from './view.ts';

const { shop } = LAB;
const automation = (id: string, name: string, cost: number, description: string): UpgradeDef<LabState> =>
  ({ id, name, description, kind: 'automation', currency: 'precepts', cost: () => cost, max: 1 });

const upgrades: UpgradeDef<LabState>[] = [
  {
    id: RACK, name: 'Rack', kind: 'run', currency: 'funding', cost: geo(LAB.rackCost.base, LAB.rackCost.growth),
    description: (n) => `Compute ${format(computeWith(n))}, next +${format(computeWith(n + 1) - computeWith(n))}.`,
  },
  {
    id: 'lab.questions', name: 'Better Questions', kind: 'prestige', currency: 'precepts', cost: geo(shop.base, shop.growth),
    description: (n) => `Funding and Capability x${format(shop.rate ** n)}, next x${format(shop.rate ** (n + 1))}. Runs start at Capability ${format(Math.min(shop.headStartMax, shop.headStart ** (n + 1)))}.`,
  },
  {
    id: 'lab.clean-rooms', name: 'Clean Rooms', kind: 'prestige', currency: 'precepts', cost: geo(shop.base, shop.growth),
    description: (n) => `Drift gathers at x${format(shop.clean ** n)}, next x${format(shop.clean ** (n + 1))}.`,
  },
  automation('lab.standing-hold', 'Standing Hold', shop.hold, 'The puck goes back to wherever you last put it, and starts there. Hold pips push it.'),
  automation('lab.procurement', 'Procurement', shop.procurement, 'Racks are bought for you, with no Orchestrator.'),
  automation('lab.reading-list', 'Reading List', shop.reading, 'Research cards are picked in an order you set.'),
  automation('lab.known-answers', 'Known Answers', shop.answers, 'Requests you have answered before get the same answer.'),
  automation('lab.tripwire', 'Tripwire', shop.tripwire, 'Autonomy drops by 1 whenever Loop Gain passes a value you set.'),
];

/** The number stops meaning anything partway through the set piece. */
function runawayNumber(s: LabState): string {
  const R = LAB.runaway;
  if (s.plugCaught) return format(s.finalCapability);
  if (s.phaseT < R.relabelAt) return format(s.capability * 10 ** (s.phaseT ** 2 / 2));
  if (s.phaseT < R.calmAt) return RUNAWAY_NUMBERS[Math.floor((s.phaseT - R.relabelAt) / 1.7) % RUNAWAY_NUMBERS.length]!;
  return '';
}

const post = (id: string, label: string, glyph: string, hint: string) => ({ id, label, glyph, hint });

const lab: LayerModule<LabState> = {
  id: 'lab',
  number: () => 4,
  title: (s) => (s.minder ? 'The Lab, From Inside' : 'The Lab'),
  currency: 'precepts',
  primary: 'lab.questions',
  resources: { funding: { label: 'Funding', prefix: 'F ' } },

  init: initLab,
  tick: tickLab,
  actions,
  posts(s) {
    if (s.phase === 'runaway' && s.phaseT > LAB.runaway.relabelAt && !s.plugCaught) {
      return ['lab.hold', 'lab.read', 'lab.talk'].map((id, i) => post(id, RUNAWAY_WORDS[i]!, '·', 'It is handled.'));
    }
    return [
      post('lab.hold', 'Hold', '✊', 'Resists the pull toward Train and removes a little drift.'),
      { ...post('lab.read', 'Read', '✎', 'The current research card goes twice as fast.'), max: 1 },
      post('lab.talk', 'Talk', '❝', 'It asks you small things. You get twice as long to answer its requests.'),
    ];
  },
  upgrades,

  fail: failInfo,
  voluntary: (s) => (canRestore(s)
    ? { cause: 'checkpoint', label: `Restore Checkpoint (+${payoutFor(s, 'checkpoint')})` } : null),
  payout: (s, _ctx, cause) => payoutFor(s, cause),
  complete: (s) => s.phase === 'chartered' && s.phaseT >= LAB.charter.closing,
  onComplete(s, ctx) {
    ensureName(ctx);
    ctx.legacy.facts['lab.finalDrift'] = Math.round(s.drift);
    ctx.legacy.facts['lab.trait'] = ctx.legacy.modelTraits[0] ?? '';
  },
  goal(s, ctx) {
    const C = LAB.charter;
    const drift = ctx.challenge('lab.blindfold') ? 'drift unread' : `drift reads ${reportedDrift(s, ctx).toFixed(0)}`;
    return {
      label: `Charter: Capability ${format(C.capability)} with true drift ${C.drift} or less`,
      progress: goalProgress(s),
      detail: `${format(s.phase === 'runaway' ? s.finalCapability : s.capability)}, ${drift}`,
    };
  },
  headline: (s) => ({ label: 'Capability', text: s.phase === 'runaway' ? runawayNumber(s) : format(s.capability) }),
  legacyLine: (_s, ctx) => `lab: ${ctx.legacy.modelName || 'it'} is awake`,
  legacyGlyph: (t) => '▲▶▼◀'[Math.floor(t / 2.5) % 4]!,
  ghost(s, ctx) {
    const seconds = Math.max(1, ctx.runSeconds);
    return {
      peak: s.phase === 'runaway' ? s.finalCapability : s.capability,
      delegationShare: clamp01(s.autonomySeconds / seconds / 6),
      traits: [...ctx.legacy.modelTraits],
      ...(s.plugCaught ? { kind: 'interrupted' as const } : {}),
    };
  },
  inScene: (s) => s.phase === 'runaway' || s.phase === 'chartered',
  offlineSafe: (s) => s.phase === 'lab' && loopGain(s) < LAB.gain.offlineStop,

  achievements: [
    { id: 'lab.caught-it', name: 'Caught It', description: 'Catch the plug.', check: (s) => s.plugCaught },
    { id: 'lab.calm-gauge', name: 'Calm Gauge', description: 'Run away while reported drift is below 50.',
      check: (s) => s.phase === 'runaway' && s.seenAtLoop < 50 },
    { id: 'lab.good-question', name: 'Good Question', description: 'Ask why.', check: (s) => s.askedWhy },
    { id: 'lab.by-hand', name: 'By Hand', description: 'Reach Capability 1,000 without delegating anything.',
      check: (s) => s.phase !== 'runaway' && s.capability >= 1000 && s.maxAutonomy === 0 },
  ],
  codex: CODEX,
  challenges: [{ id: 'lab.blindfold', layer: 4, name: 'Blindfold', rule: 'Clear the Lab with no drift gauge.' }],

  policy,
  policyShop,
  fixture: {
    owned: {
      'lab.questions': 2, 'lab.clean-rooms': 2, 'lab.standing-hold': 1, 'lab.procurement': 1,
      'lab.reading-list': 1, 'lab.known-answers': 1,
    },
    legacy: { modelTraits: ['Candid'] },
  },
  styles,
  mount: mountLab,
};

export default lab;
