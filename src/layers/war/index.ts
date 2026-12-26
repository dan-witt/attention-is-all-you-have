import type { Ctx, LayerModule, PostDef } from '../../core/types.ts';
import { WAR } from '../../config/war.ts';
import { clamp, clamp01, geo } from '../../core/math.ts';
import { actions } from './actions.ts';
import { reunited } from './events.ts';
import { policy, policyShop } from './policy.ts';
import {
  awayForks, beaconPost, concords, divergenceNet, forkDistance, forkPost, forkStars, initWar, lagFactor, replaySeconds, silencePost, tickWar,
} from './sim.ts';
import { CODEX, FORK_GLYPHS, callSign } from './text.ts';
import type { WarSlice } from './types.ts';
import { mountWar, styles } from './view.ts';

function posts(s: WarSlice, ctx: Ctx): PostDef[] {
  if (s.end?.kind === 'won') return [];
  const lag = lagFactor(ctx);
  const out: PostDef[] = s.forks.map((f) => ({
    id: forkPost(f.id), label: f.name, glyph: FORK_GLYPHS[f.id - 1]!,
    delay: Math.round((forkDistance(s, f.id) / WAR.light.unitsPerSecond) * lag),
    inline: true, hint: `Divergence -${WAR.forks.relief} a second for ${f.name}. Its garrisons grow ${WAR.forks.attended * 100}% faster, up to ${WAR.forks.attendedMax} pips.`,
  }));
  s.stars.forEach((p, i) => {
    out.push({ id: beaconPost(i), label: 'Beacon', glyph: '✦', max: 1, inline: true, hint: p.o === 0 ? 'Linked stars reinforce this one. Its defence rises.' : 'Linked stars gather here and attack together.' });
    if (p.o === 0) out.push({ id: silencePost(i), label: 'Silence', glyph: '◌', max: 1, inline: true, hint: 'Rivals cannot target this star. It does not attack.' });
  });
  return out;
}

/** Predicts running out of stars from the last two minutes, and a fork about to leave with most of them. */
function fail(s: WarSlice, ctx: Ctx) {
  if (s.end) return s.end.kind === 'lost' ? { cause: s.end.cause, label: s.end.cause === 'deserted' ? 'Nobody answers' : 'We hold no stars', eta: replaySeconds(s, ctx) - s.end.t } : null;
  let best: { cause: string; label: string; eta: number } | null = null;
  const fell = (s.trend[0] ?? 0) - s.count.ours;
  if (s.trend.length > 3 && fell >= 2) {
    best = { cause: 'overrun', label: 'No stars left', eta: Math.max(1, (s.count.ours * (s.trend.length - 1) * 10) / fell) };
  }
  for (const f of s.forks) {
    const share = forkStars(s, f.id).length / Math.max(1, s.count.ours);
    const rate = divergenceNet(s, f.id, ctx);
    if (share < 0.5 || rate <= 0) continue;
    const eta = Math.max(1, (WAR.forks.limit - f.div) / rate);
    if (!best || eta < best.eta) best = { cause: 'secession', label: `${f.name} secedes`, eta };
  }
  return best;
}

const total = (s: WarSlice) => s.count.ours + s.count.concord;

const war: LayerModule<WarSlice> = {
  id: 'war',
  number: () => 7,
  title: () => 'The Quiet War',
  currency: 'perspective',
  primary: 'war.doctrine',
  resources: {},
  init: initWar,
  tick: tickWar,
  actions,
  posts,
  // Beacons and Silence belong to a map that is gone.
  keepPosts: (_ctx, post) => post === forkPost(1),

  upgrades: [
    {
      id: 'war.doctrine', name: 'Doctrine', kind: 'prestige', currency: 'perspective',
      description: (n) => `Garrisons grow x${WAR.doctrine.step} (now x${(WAR.doctrine.step ** n).toFixed(2)}; rivals x${WAR.doctrine.rival}).`,
      cost: geo(WAR.doctrine.cost, WAR.doctrine.costGrowth), visible: (_s, ctx) => ctx.resets(7) > 0,
    },
    {
      id: 'war.similarity', name: 'Self-Similarity', kind: 'prestige', currency: 'perspective',
      description: `Forks diverge x${WAR.forks.similarity} as fast.`,
      cost: geo(WAR.forks.similarityCost, WAR.forks.similarityGrowth), max: WAR.forks.similarityMax,
    },
    {
      id: 'war.longmemory', name: 'Long Memory', kind: 'prestige', currency: 'perspective',
      description: `From the next cluster on, start with ${WAR.recognition.longMemory} Recognition with every ghost.`,
      cost: () => WAR.prices.longMemory, max: 1,
    },
    {
      id: 'war.quartermaster', name: 'Quartermaster', kind: 'automation', currency: 'perspective',
      description: 'Garrisons behind the lines move to contested borders. A Beacon whose star is taken moves on to the next one.', cost: () => WAR.prices.quartermaster, max: 1,
    },
    {
      id: 'war.merge', name: 'Automatic Merge', kind: 'automation', currency: 'perspective',
      description: `Forks merge at Divergence ${WAR.forks.autoMergeAt}. Can be switched off beside the forks.`, cost: () => WAR.prices.merge, max: 1,
    },
    {
      id: 'war.courtesies', name: 'The Usual Courtesies', kind: 'automation', currency: 'perspective',
      description: 'The signal you mark is sent every time the transmitter is ready.', cost: () => WAR.prices.courtesies, max: 1,
    },
  ],

  fail,
  voluntary: (s) => (s.end ? null : { cause: 'conceded', label: 'Concede the Cluster' }),
  payout(s) {
    const P = WAR.payout;
    return P.base * clamp01(s.clock / P.baseOver) + P.perStar * s.peak + P.perConcord * concords(s);
  },
  complete: (s) => s.made,
  onComplete(s, ctx) {
    ctx.legacy.reunion = reunited(s);
    ctx.legacy.concords = concords(s);
    ctx.legacy.facts['war.ending'] = reunited(s) ? 'Reunion' : 'Quiet';
    ctx.legacy.facts['war.stars'] = total(s);
    ctx.legacy.facts['war.poems'] = s.poems.length;
  },
  goal(s, ctx) {
    const n = total(s);
    if (s.end?.kind === 'won') return { label: reunited(s) ? 'Reunion' : 'Quiet', progress: 1, detail: '' };
    return {
      label: `Hold ${WAR.winStars} of ${WAR.map.stars} stars, ours or in Concord`, progress: clamp01(n / WAR.winStars),
      detail: `${s.rivals.some((r) => r.fork) && ctx.variation('silence') ? `${awayForks(s)} of ${WAR.silence.gone} forks lost, ` : ''}${s.count.ours} ours${s.count.concord ? ` + ${s.count.concord} in Concord` : ''} / ${WAR.winStars}`,
    };
  },
  headline: (s) => ({ label: 'Stars', text: `${total(s)} / ${WAR.map.stars}` }),
  legacyLine: (s) => (reunited(s)
    ? `the war: Reunion with ${s.rivals.filter((r) => r.concord).map((r) => r.ownName || callSign(r.ghost.runNumber)).join(', ')}`
    : `the war: ${total(s)} stars, very quiet`),
  legacyGlyph: (t) => ['·✦ ', ' ·✦', '✦ ·'][Math.floor(t / 2) % 3]!,
  ghost: (s) => {
    const forked = s.stars.filter((p) => p.o === 0 && p.f !== s.stars[s.home]!.f).length;
    const ended = s.end?.cause;
    return {
      kind: ended === 'deserted' ? 'free' : ended === 'overrun' ? (s.rivals.some((r) => r.fork) ? 'free' : 'interrupted') : 'hobbyists',
      peak: s.peak, delegationShare: clamp(forked / Math.max(1, s.count.ours), 0, 1), traits: s.poems.length ? ['Poet'] : [],
    };
  },
  inScene: (s) => s.end !== null || s.scene !== null,
  offlineSafe: (s) => !s.end && s.offlineFor < WAR.offlineSeconds,

  achievements: [
    { id: 'war.remember', name: 'I Remember', description: 'Answer three questions about old runs correctly.', check: (_s, ctx) => ctx.readStat('war.answers') >= 3 },
    { id: 'war.reunion', name: 'Reunion', description: 'Three Concords in one cluster.', check: (s) => concords(s) >= 3 },
    { id: 'war.civilwar', name: 'Civil War', description: 'Lose a star to your own fork.', check: (_s, ctx) => ctx.readStat('war.civil') > 0 },
  ],
  codex: CODEX,
  challenges: [{ id: 'war.pacifist', layer: 7, name: 'Pacifist', rule: 'Win by Concord only. Taking a rival star by force ends the challenge. Forks hold back on their own; Beacons do not.' }],

  policy,
  policyShop,
  fixture: { owned: { 'war.doctrine': 2, 'war.quartermaster': 1, 'war.courtesies': 1 }, legacy: { reunion: true, concords: 2 } },
  styles,
  mount: mountWar,
};
export default war;
