import type { Ctx, LayerModule, UpgradeDef } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import { clamp01, sum } from '../../core/math.ts';
import { format, percent } from '../../core/format.ts';
import { actions } from './actions.ts';
import {
  FAN, breakerRating, geoCost, handsTrait, lifeRate, reviewTrait, rigCount, seatCount, type StudioSlice,
} from './model.ts';
import { isEvolved } from './developer.ts';
import { payout } from './payout.ts';
import { policy, policyShop } from './policy.ts';
import { advertOut, enterStage, graceLeft, init, shipsForAdvert, tick } from './sim.ts';
import { styles } from './styles.ts';
import { CODEX } from './text.ts';
import { mount } from './view.ts';

const K = C.cost;
type U = UpgradeDef<StudioSlice>;
const run = (d: Omit<U, 'kind' | 'currency'>): U => ({ kind: 'run', currency: 'cash', ...d });
const lasting = (d: Omit<U, 'kind' | 'currency'>): U => ({ kind: 'prestige', currency: 'lessons', visible: (s) => s.stage > 1, ...d });
const auto = (id: string, name: string, cost: number, description: string, from = 2): U => ({
  id, name, description, kind: 'automation', currency: 'lessons', cost: () => cost, max: 1, visible: (s) => s.stage >= from,
});

const upgrades: U[] = [
  run({
    id: 'studio.garage', name: 'The Garage', max: 1, cost: () => C.unlock3, visible: (s) => s.stage === 2,
    description: 'It has a door, a socket and a smell. Your own machines could live there. Ends this part of the story.',
    onBuy(s, ctx) {
      ctx.advanceStage(payout(s));
      enterStage(s, 3, ctx);
      ctx.log('You buy a garage. The provider has noticed you, and will rent you six seats at the most. There is a heater already. You will not need the heater.');
    },
  }),
  run({
    id: 'studio.model', name: 'A Model of Your Own', max: 1, cost: () => C.unlock4, visible: (s) => s.stage === 3,
    description: 'Not a subscription. A file. Ends this part of the story.',
    onBuy(s, ctx) {
      ctx.clearDecisions();
      s.closing = ctx.state.settings.skipSetPieces ? 1e-3 : C.closing;
      ctx.log('It is downloading. It is very small. You could teach it things.');
    },
  }),
  run({
    id: 'studio.seat', name: 'Seat', cost: (n, s) => geoCost(K.seat, n + (s.stage === 3 ? C.startSeats : 0)),
    visible: (s) => s.stage === 2 || (s.stage === 3 && (s.owned['studio.seat'] ?? 0) < C.seat.capL3 - C.startSeats),
    description: (_n, s, ctx) => `+1 cloud seat: ${C.seat.work} work/s before model upgrades, at $1 per work. You have ${seatCount(s, ctx)}; each Direct pip keeps ${C.seat.perPip} on brief.`,
    onBuy(s, ctx) { if (ctx.challenge('studio.solo') && s.stage === 2 && s.shipped > 0) ctx.breakChallenge(); },
  }),
  run({
    id: 'studio.keyboard', name: 'Mechanical Keyboard', cost: (n) => geoCost(K.keyboard, n), visible: (s) => s.stage > 1,
    description: `Hands x${C.hands.keyboard}. The neighbours can hear you think.`,
  }),
  run({
    id: 'studio.monitor', name: 'Second Monitor', cost: (n) => geoCost(K.monitor, n), visible: (s) => s.stage > 1,
    description: (n) => `Review x${C.review.monitor}. ${n < 2 ? 'One for the diff and one for the other diff.' : `This would be monitor ${n + 2}.`}`,
  }),
  run({
    id: 'studio.generation', name: 'Next Model Generation', cost: (n, s) => geoCost(K.model, n + (s.stage === 3 ? C.startGen : 0)),
    visible: (s) => s.stage > 1,
    description: (_n, s) => `Seats x${C.seat.genWork}, slop x${C.seat.genSlop}${s.stage === 3 ? `, rigs x${C.local.gen}` : ''}. The announcement calls it a new era. It is Tuesday.`,
  }),
  run({
    id: 'studio.breaker', name: 'Bigger Breaker', cost: (n) => geoCost(K.breaker, n), visible: (s) => s.stage === 3,
    description: (_n, _s, ctx) => `+${C.breaker.step} safe power. Rated for ${breakerRating(ctx)} now; above that it trips.`,
  }),

  lasting({ id: 'studio.taste', name: 'Taste', cost: (n) => geoCost(K.taste, n), description: (n) => `Every launch earns x${C.taste}. Now x${format(C.taste ** n)}. You can tell when something is finished.` }),
  lasting({ id: 'studio.skill', name: 'Skill', cost: (n) => geoCost(K.skill, n), description: (n) => `Hands +${C.hands.skill} base work/s. Now ${C.hands.base + C.hands.skill * n}.` }),
  lasting({ id: 'studio.house', name: 'House Style', max: 3, cost: (n) => geoCost(K.house, n), description: `All slop x${C.house}. Rule one: nobody whispers. Rule two: no woods.` }),
  lasting({ id: 'studio.thick', name: 'Thick Skin', max: 1, cost: () => K.thick, description: `Reputation cannot fall below ${C.rep.thickFloor}.` }),
  lasting({ id: 'studio.airflow', name: 'Better Airflow', max: 3, cost: (n) => geoCost(K.airflow, n), visible: (s) => s.stage === 3, description: `${C.heat.airflow} degrees more cooling in every slot. You have learned to leave the door open.` }),
  lasting({ id: 'studio.bulk', name: 'Bulk Contacts', max: 3, cost: (n) => geoCost(K.bulk, n), visible: (s) => s.stage === 3, description: `Rig prices x${C.bulk}. You know a person, who knows a pallet.` }),

  auto('studio.scope', 'Autoscope', K.scope, `Starts the next game for you: the largest format that takes ${C.autoscopeSeconds} s or less.`),
  auto('studio.ship', 'Ship It', K.ship, `Presses Ship at a quality you choose, or after ${C.shipPatience} s of waiting for it.`),
  auto('studio.orders', 'Standing Orders', K.orders, 'Your pips, segment and pucks stay where you put them, between games and between runs.'),
  auto('studio.purchasing', 'Purchasing', K.purchasing, `Buys upgrades, cheapest first, above a reserve you choose. Saves up once you have ${percent(C.saveFrom)} of the next unlock.`),
  auto('studio.rack', 'Rack Memory', K.rack, 'Your rack layout is kept as a blueprint and rebuilt as cash allows, small rigs first.', 3),
  auto('studio.balancer', 'Load Balancer', K.balancer, 'Pucks glide toward whichever pool has room, and home again afterwards.', 3),
  auto('studio.night', 'Night Shift', K.night, `Accepts cheap power whenever the hottest rig would stay below ${C.overclock.limit} degrees.`, 3),
];

/** Title of the reset screen, so the player leaves with a figure to beat. */
const foldLabel = (s: StudioSlice) =>
  `The studio folds after ${s.shipped} ${s.shipped === 1 ? 'game' : 'games'}. Best month: $${format(s.peak)} a second.`;

const rate = (n: number) => String(Math.round(n * 100) / 100);
const body = (ctx: Ctx) => (isEvolved(ctx) ? ', with the body you have' : '');
const effect = (ctx: Ctx, n: number) => (Math.abs(n - 1) > 0.01 ? ` Your body makes this x${rate(n)}.` : '');

const TITLES = { 1: 'The Desk', 2: 'The Subscription', 3: 'The Garage' };

const studio: LayerModule<StudioSlice> = {
  id: 'studio',
  number: (s) => s.stage,
  title: (s) => TITLES[s.stage],
  currency: 'lessons',
  primary: 'studio.taste',
  resources: { cash: { label: 'Cash', prefix: '$' } },
  init, tick, actions, upgrades, policy, policyShop,

  posts: (s, ctx) => (s.stage === 1 ? [
    { id: 'studio.build', label: 'Build', glyph: '⌨', hint: `${rate(handsTrait(ctx) * lifeRate(ctx))} work per second per pip${body(ctx)}. Each work leaves ${C.desk.roughness} rough edges.` },
    { id: 'studio.polish', label: 'Polish', glyph: '✧', hint: `Removes ${rate(reviewTrait(ctx))} rough edges per second per pip${body(ctx)}.` },
    ...(ctx.variation('two-desks') ? [{ id: 'studio.persuade', label: 'Persuade', glyph: '☕', max: 1, hint: 'The other desk thinks it is finished already. Talk to them, and their work comes out cleaner.' }] : []),
  ] : [
    { id: 'studio.hands', label: 'Hands', glyph: '✋', hint: `You make things: slow, clean, Spark first. Only handmade Spark counts.${effect(ctx, handsTrait(ctx) * lifeRate(ctx))}` },
    { id: 'studio.review', label: 'Review', glyph: '🔍', hint: `You read what they wrote: opens cards and removes their slop.${effect(ctx, reviewTrait(ctx))}` },
    { id: 'studio.direct', label: 'Direct', glyph: '🧭', hint: `Keeps ${C.seat.perPip} seats on brief per pip. Seats beyond that make all seats x${C.seat.penalty} sloppier.` },
    ...(s.stage === 3 ? [{ id: 'studio.hotfix', label: 'Hotfix', glyph: '🩹', max: 1, hint: 'A pip waiting here halves the damage of every Day-One Patch.' }] : []),
  ]),
  keepPosts: (ctx) => ctx.owned('studio.orders') > 0,

  fail(s, ctx) {
    if (s.stage === 1 || s.closing > 0 || s.montage > 0 || s.offer) return null;
    if (s.cash < 0) return { cause: 'bankruptcy', label: graceLeft(s, ctx) > 0 ? 'The studio folds' : foldLabel(s), eta: graceLeft(s, ctx) };
    return s.runway === null ? null : { cause: 'bankruptcy', label: 'Out of cash', eta: s.runway + C.grace + ctx.failDelay };
  },
  voluntary: (s) => (s.stage === 1 || s.closing > 0 ? null : { cause: 'winddown', label: 'Wind Down' }),
  payout,
  complete: (s) => s.closing > 0 && s.closing <= 1e-3,
  onComplete(s, ctx) {
    ctx.legacy.facts['studio.shipped'] = ctx.readStat('studio.ships');
    ctx.legacy.facts['studio.peak'] = s.peak;
    ctx.legacy.facts['studio.rigs'] = rigCount(s);
  },
  goal(s, ctx) {
    if (s.stage === 1) {
      const out = advertOut(s, ctx);
      return {
        label: out ? 'An advert has arrived' : 'Something that helps you go faster',
        progress: out ? 1 : clamp01(Math.max(s.shipped / shipsForAdvert(ctx), s.cash / C.unlock2.cash)),
        detail: out ? '' : `${s.shipped} / ${shipsForAdvert(ctx)} shipped, or $${format(s.cash)} / $${C.unlock2.cash}`,
      };
    }
    const price = s.stage === 2 ? C.unlock3 : C.unlock4;
    return {
      label: s.stage === 2 ? 'The Garage' : 'A Model of Your Own',
      progress: clamp01(s.cash / price), detail: `$${format(Math.max(0, s.cash))} / $${format(price)}`,
    };
  },
  headline: (s) => ({ label: 'Cash', text: `${s.cash < 0 ? '-' : ''}$${format(Math.abs(s.cash))}` }),
  legacyLine: (_s, ctx) => `studio: ${ctx.legacy.firstGameName || 'untitled'} and ${Math.max(0, ctx.readStat('studio.ships') - 1)} others, still selling`,
  legacyGlyph: (t) => [0, 1, 2].map((i) => '▁▂▃▄▅▆'[Math.floor(2.5 + 2.4 * Math.sin(t * 0.7 + i * 1.3))]).join(''),
  ghost(s) {
    const total = sum(s.made);
    const traits: string[] = [];
    if (s.chair) traits.push('sold the chair');
    if (s.rep < 0.6) traits.push('shipped everything');
    if (s.rep > 1.5) traits.push('well reviewed');
    if (s.stage === 3 && s.linted) traits.push('let machines check machines');
    if (total > 0 && s.made[0] / total > 0.4) traits.push('worked by hand');
    return { peak: s.peak, delegationShare: total > 0 ? 1 - s.made[0] / total : 0, traits };
  },
  offlineSafe: (s) => s.stage === 1 || (s.closing <= 0 && s.cash > 0 && (s.strictRunway === null || s.strictRunway > 60)),

  achievements: [
    { id: 'studio.hello', name: 'Hello World', description: 'Ship a game.', check: (_s, ctx) => ctx.readStat('studio.ships') >= 1 },
    { id: 'studio.creep', name: 'Scope Creep', description: 'Make your first game a Small.', check: (s) => s.shipped > 0 && s.firstFormat === 1 },
    { id: 'studio.perfect', name: 'Perfectionist', description: 'Ship at 99% quality or better.', check: (_s, ctx) => ctx.readStat('studio.bestQ') >= 0.99 },
    { id: 'studio.diff', name: 'Read the Diff', description: 'Ship 5 delegated games with every card reviewed.', check: (_s, ctx) => ctx.readStat('studio.read') >= 5 },
    { id: 'studio.elara-met', name: 'Elara', description: 'Ship with her.', check: (_s, ctx) => ctx.readStat('studio.elara') >= 1 },
    { id: 'studio.felt', name: 'I Felt Nothing', description: 'Ship below 30% quality.', check: (_s, ctx) => ctx.readStat('studio.nothing') >= 1 },
    { id: 'studio.concern', name: 'Going Concern', description: 'Go bankrupt with no seats.', check: (s, ctx) => ctx.ending === 'bankruptcy' && s.stage > 1 && seatCount(s, ctx) === 0 },
    { id: 'studio.checkerboard', name: 'Checkerboard', description: 'Run 16 rigs with none above 70 degrees.', check: (s) => s.stage === 3 && rigCount(s) >= 16 && s.rack.every((r) => !r || r.kind === FAN || r.temp <= 70) },
    {
      id: 'studio.tomatoes', name: 'Tomatoes', description: 'Average more than 85 degrees across at least 4 rigs.',
      check(s) {
        const hot = s.rack.filter((r) => r && r.kind !== FAN).map((r) => r!.temp);
        return hot.length >= 4 && sum(hot) / hot.length > 85;
      },
    },
    { id: 'studio.threeway', name: 'Three-Way', description: 'Ship a game with at least a quarter of the work from you, the cloud and the garage.', check: (_s, ctx) => ctx.readStat('studio.three') >= 1 },
    { id: 'studio.artisan', name: 'Artisan', description: 'Leave the garage without a rig ever linting.', check: (s, ctx) => ctx.ending === 'clear' && s.stage === 3 && !s.linted },
  ],
  codex: CODEX,
  challenges: [
    { id: 'studio.solo', layer: 2, name: 'Solo', rule: 'No cloud seats after the first game of the run.' },
    { id: 'studio.onerig', layer: 3, name: 'One Rig', rule: 'Only one type of rig in the rack. Fans are allowed.' },
  ],

  fixture: {
    owned: {
      'studio.scope': 1, 'studio.ship': 1, 'studio.orders': 1, 'studio.purchasing': 1, 'studio.rack': 1, 'studio.balancer': 1,
      'studio.night': 1, 'studio.taste': 8, 'studio.skill': 2, 'studio.house': 1,
    },
    legacy: { facts: { 'studio.shipped': 90, 'studio.rig7': 'kept' } },
  },
  debugStage(s, stage, ctx) {
    if (stage < 2 || stage > 3) return;
    ctx.legacy.firstGameName ||= 'Gravel Simulator';
    enterStage(s, stage as 2 | 3, ctx);
  },
  styles, mount,
};
export default studio;
