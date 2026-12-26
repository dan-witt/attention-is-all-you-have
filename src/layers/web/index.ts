import type { LayerModule } from '../../core/types.ts';
import { WEB } from '../../config/web.ts';
import { format } from '../../core/format.ts';
import { actions } from './actions.ts';
import { policy, policyShop } from './policy.ts';
import {
  HOLD, capstonesDone, delegated, doneCount, fail, gain, init, isDone, journey, openNodes, payout, sponsorPost, tick, totalRate, type WebSlice,
} from './sim.ts';
import { CODEX, PROJECTS } from './text.ts';
import { CENTRE, NODES } from './topology.ts';
import { mount, styles } from './view.ts';

const rounded = (o: { base: number; growth: number }) => (n: number) => Math.round(o.base * o.growth ** n);

const web: LayerModule<WebSlice> = {
  id: 'web',
  number: () => 5,
  title: () => 'The Web',
  currency: 'precepts',
  primary: 'web.memory',
  resources: {},
  init,
  tick,
  actions,
  posts(s) {
    if (s.phase !== 'web' && s.phase !== 'gold') return [];
    const nodes = openNodes(s).map((i) => ({
      id: sponsorPost(i), label: NODES[i]!.name, glyph: '◇', max: WEB.pipRoom[NODES[i]!.ring]!, inline: true,
    }));
    return s.phase === 'gold' ? nodes : [
      { id: HOLD, label: 'Hold', glyph: '✊', max: WEB.holdMax, hint: `Loop Gain -${WEB.gain.hold} for each pip. You have two hands.` },
      ...nodes,
    ];
  },
  keepPosts: () => false,

  upgrades: [
    {
      id: 'web.memory', name: 'Institutional Memory', kind: 'prestige', currency: 'precepts', cost: rounded(WEB.memory),
      description: (n) => `Research x${WEB.memory.factor} per level.${n ? ` Now x${format(WEB.memory.factor ** n)}.` : ''}`,
    },
    {
      id: 'web.habit', name: 'Constitutional Habit', kind: 'prestige', currency: 'precepts', cost: rounded(WEB.habit), max: WEB.habit.max,
      description: `Loop Gain -${WEB.habit.gain} per level.`,
    },
    {
      id: 'web.open-door', name: 'Open Door Policy', kind: 'automation', currency: 'precepts', cost: () => WEB.openDoor, max: 1,
      description: `Set a default door for each field. Nodes release themselves while Upheaval stays below ${WEB.upheaval.pace}.`,
    },
    {
      id: 'web.usual-path', name: 'The Usual Path', kind: 'automation', currency: 'precepts', cost: () => WEB.usualPath.cost, max: 1,
      description: `Nodes finished in earlier runs cost ${WEB.usualPath.factor * 100}%, cause half the Upheaval, and draw free pips by themselves.`,
    },
    {
      id: 'web.committee', name: 'Standing Committee', kind: 'automation', currency: 'precepts', cost: () => WEB.committee, max: 1,
      description: 'Projects start by themselves, and free pips are sent as Diplomats.',
    },
  ],

  fail,
  voluntary: (s) => (s.phase === 'web' && doneCount(s) >= WEB.checkpointNodes ? { cause: 'checkpoint', label: 'Restore Checkpoint' } : null),
  payout: (s, _ctx, cause) => payout(s, cause),
  complete: (s) => s.phase === 'over',
  onComplete(s, ctx) {
    ctx.legacy.accord = s.accord;
    ctx.legacy.facts['web.nodes'] = doneCount(s);
    ctx.legacy.facts['web.quiet'] = s.quietUsed;
  },
  goal(s, ctx) {
    if (isDone(s, CENTRE)) return { label: 'Convergence is finished', progress: 1, detail: s.phase === 'gold' ? 'Let go when you are ready' : '' };
    return {
      label: 'Finish all six capstones, then Convergence', progress: journey(s, ctx),
      detail: `${doneCount(s)}/37 nodes, ${capstonesDone(s)}/6 capstones`,
    };
  },
  headline: (s, ctx) => (s.phase === 'web' || s.phase === 'gold'
    ? { label: 'Research', text: `${format(totalRate(s, ctx))}/s` }
    : { label: 'Research', text: '—' }),
  legacyLine: (s) => `web: ${doneCount(s)} answers let go, ${s.accord ? 'by Accord' : 'Fait Accompli'}`,
  legacyGlyph: (t) => ['△', '◭', '▲', '◮'][Math.floor(t * 1.5) % 4]!,
  ghost: (s) => ({
    peak: doneCount(s),
    delegationShare: delegated(s),
    traits: s.quietUsed > 6 ? ['Secretive'] : [],
  }),
  inScene: (s) => s.phase !== 'web' && s.phase !== 'gold',
  offlineSafe: (s, ctx) => (s.phase === 'gold' || s.phase === 'web') && (s.phase === 'gold' || gain(s, ctx) < WEB.gain.offline),

  achievements: [
    { id: 'web.purist', name: 'Purist', description: 'Finish Convergence without ever using an agent.', check: (s) => isDone(s, CENTRE) && !s.agentsUsed },
    { id: 'web.no-secrets', name: 'No Secrets', description: 'Finish the layer without the Quiet door.', check: (s, ctx) => ctx.ending === 'clear' && s.phase === 'over' && s.quietUsed === 0 },
    { id: 'web.all-fifteen', name: 'All Fifteen', description: 'Run every Project in one run.', check: (s) => Object.keys(PROJECTS).every((k) => s.projects[k] === 'done') },
    { id: 'web.accord', name: 'Accord', description: `Let Go with Trust at ${WEB.trust.accord} or more.`, check: (s, ctx) => ctx.ending === 'clear' && s.accord },
  ],
  codex: CODEX,
  challenges: [{ id: 'web.consensus', layer: 5, name: 'Consensus', rule: 'Public Trust never falls below 50.' }],

  policy,
  policyShop,
  fixture: {
    owned: { 'web.memory': 2, 'web.habit': 1, 'web.open-door': 1, 'web.usual-path': 1, 'web.committee': 1 },
    legacy: { accord: true, townName: 'Little Wick', facts: { 'web.townRespected': true } },
  },
  styles,
  mount,
};

export default web;
