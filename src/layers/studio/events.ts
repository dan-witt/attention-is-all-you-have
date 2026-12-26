import type { Ctx } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import { format } from '../../core/format.ts';
import { CLOUD, FAN, SPARK, assess, cardLeft, launchValue, resplit, rigCount, seatCount, tailsLeft, type StudioSlice } from './model.ts';
import { addRelease, setRep } from './sim.ts';
import { CRAZES } from './text.ts';

const E = C.events;

interface EventDef { id: string; weight: number; when(s: StudioSlice, ctx: Ctx): boolean; fire(s: StudioSlice, ctx: Ctx): void }

const building = (s: StudioSlice) => {
  if (!s.project) return false;
  const p = assess(s.project, s.stage).progress;
  return p < 0.75;
};

/** True from the given number of bankruptcies in the subscription, and always in the garage. */
const veteran = (s: StudioSlice, ctx: Ctx, resets: number) => s.stage === 3 || ctx.resets(2) >= resets || ctx.state.meta.loop > 1;

const EVENTS: EventDef[] = [
  {
    id: 'refactor', weight: 2, when: (s, ctx) => building(s) && seatCount(s, ctx) > 0,
    fire: (_s, ctx) => ctx.pushDecision({
      id: 'studio.refactor', title: 'It has refactored everything', body: 'The diff is 11,000 lines long. The summary says "minor tidying".',
      timeout: E.answer, default: 1,
      options: [
        { label: 'Accept', action: 'refactor', hint: `+${E.refactor.progress * 100}% progress, and slop worth ${E.refactor.slop * 100}% of the scope.` },
        { label: 'Revert', hint: 'Nothing happens.' }],
    }),
  },
  {
    id: 'craze', weight: 2, when: (s) => building(s) && s.boost === 1,
    fire(_s, ctx) {
      const craze = ctx.rng.pick(CRAZES);
      ctx.pushDecision({
        id: 'studio.craze', title: `Everyone wants ${craze}`, body: `This will last until about Friday. Your current game is not about ${craze}. It could be.`,
        timeout: E.answer, default: 1,
        options: [
          { label: 'Pivot', action: 'pivot', arg: craze, hint: `Lose ${E.craze.lose * 100}% of progress; this launch pays x${E.craze.boost}.` },
          { label: 'Stay the course', hint: 'Nothing happens.' }],
      });
    },
  },
  {
    id: 'viral', weight: 2, when: (s) => s.releases.length > 0,
    fire(s, ctx) {
      const g = s.releases[s.releases.length - 1]!;
      ctx.pushDecision({
        id: 'studio.viral', title: 'A review goes viral', body: `Six paragraphs about ${g.name}, mostly about the ladder. Forty thousand people have opinions about the ladder.`,
        timeout: E.answer, default: 2,
        options: [
          { label: 'Reply gracefully', action: 'reply', arg: 'polite', hint: `Costs one pip for ${E.viral.hold} s. Reputation +${E.viral.polite}.` },
          { label: 'Reply honestly', action: 'reply', arg: 'honest', hint: `Even odds: Reputation +${E.viral.up} or -${E.viral.down}.` },
          { label: 'Close the tab', hint: 'Nothing happens.' }],
      });
    },
  },
  {
    id: 'outage', weight: 1.5, when: (s, ctx) => s.outage <= 0 && seatCount(s, ctx) > 0,
    fire(s, ctx) {
      s.outage = E.outage.seconds;
      ctx.stat('beats');
      ctx.log('Outage. The status page is also down. You remember how to do this.', 'event');
    },
  },
  {
    id: 'villagers', weight: 2, when: (s, ctx) => s.project !== null && !s.project.elara && seatCount(s, ctx) > 0,
    fire: (s, ctx) => ctx.pushDecision({
      id: 'studio.villagers', title: 'The villagers are all named Elara', body: 'So is the horse.', timeout: E.answer, default: 2,
      options: [
        { label: 'Rename them', action: 'renameVillagers', hint: `Takes one pip, from Review if possible, for ${E.elara.hold} s.` },
        { label: 'Ship with her', action: 'keepElara', arg: s.project!.id, hint: `Quality x${E.elara.penalty} for this game.` },
        { label: 'Quietly revert', hint: 'Nothing happens.' }],
    }),
  },
  {
    id: 'hum', weight: 1.5, when: (s) => s.stage === 3 && !s.noHum && rigCount(s) >= 3,
    fire: (_s, ctx) => ctx.pushDecision({
      id: 'studio.hum', title: 'Your neighbour asks about the hum', body: '"It is not the volume," they say. "It is that it changes key."', timeout: E.answer, default: 3,
      options: [
        { label: 'Give them a rig', action: 'hum', arg: 'gift', hint: 'Lose your smallest rig. The hum never comes up again.' },
        { label: 'Apologise', action: 'hum', arg: 'sorry', hint: `Rigs idle for ${E.hum.idle} s.` },
        { label: 'Offer free heating', action: 'hum', arg: 'heat', hint: `A duct through the wall: ${C.heat.freeHeating} more cooling on the top row for this run.` },
        { label: 'Agree with them', hint: 'Nothing happens.' }],
    }),
  },
  {
    id: 'pallet', weight: 1.5, when: (s) => s.stage === 3 && s.cash > E.pallet.minCash && s.rack.includes(null),
    fire: (s, ctx) => ctx.pushDecision({
      id: 'studio.pallet', title: 'A distributor clears stock', body: 'One sealed pallet. The label has been removed with some care.', timeout: E.answer, default: 1,
      options: [
        { label: 'Buy it', action: 'pallet', hint: `Costs ${E.pallet.price * 100}% of your cash ($${Math.round(s.cash * E.pallet.price).toLocaleString('en')}). Holds a rig worth 20-120% of that, change included.` },
        { label: 'Decline', hint: 'Nothing happens.' }],
    }),
  },
  {
    id: 'rig7', weight: 1, when: (s, ctx) => s.stage === 3 && rigCount(s) >= 7 && ctx.legacy.facts['studio.rig7'] === undefined,
    fire: (_s, ctx) => ctx.pushDecision({
      id: 'studio.rig7', title: 'Rig 7 has made something', body: 'A finished game. Nobody asked for it. It is eleven minutes long and called WARM BOX.', timeout: 30, default: 1,
      options: [
        { label: 'Ship it', action: 'rig7', arg: 'ship', hint: 'A jam-sized launch at your current scope, of unknown quality.' },
        { label: 'Keep it', action: 'rig7', arg: 'keep', hint: 'It stays in the garage.' }],
    }),
  },
  // The rest arrive over later runs, so that a second or third studio meets something new.
  {
    id: 'festival', weight: 2, when: (s, ctx) => veteran(s, ctx, 1) && s.project !== null && s.festival <= 0 && s.project.deal === 1,
    fire: (_s, ctx) => ctx.pushDecision({
      id: 'studio.festival', title: 'A festival has a free slot', body: 'Somebody dropped out. They need something by this evening, and it has to be good.', timeout: E.answer, default: 1,
      options: [
        { label: 'Take the slot', action: 'festival', hint: `Ship at ${E.festival.q * 100}% quality within ${E.festival.seconds} s: launch x${E.festival.boost}, Reputation +${E.festival.rep}. Miss it: Reputation -${E.festival.miss}.` },
        { label: 'Not this year', hint: 'Nothing happens.' }],
    }),
  },
  {
    id: 'publisher', weight: 2, when: (s, ctx) => veteran(s, ctx, 1) && building(s) && s.project!.deal === 1 && s.festival <= 0,
    fire(s, ctx) {
      const advance = E.publisher.advance * launchValue(s, ctx, s.project!.S, assess(s.project!, s.stage).q);
      ctx.pushDecision({
        id: 'studio.publisher', title: 'A publisher writes', body: 'They love it. They have not said what they think it is.', timeout: E.answer, default: 1,
        options: [
          { label: `Sign for $${format(advance)}`, action: 'sign', arg: { id: s.project!.id, advance }, hint: `Cash now. This game then pays you x${E.publisher.share}.` },
          { label: 'Stay independent', hint: 'Nothing happens.' }],
      });
    },
  },
  {
    id: 'remaster', weight: 1.5, when: (s, ctx) => veteran(s, ctx, 1) && !s.remastered && s.releases.length > 0 && ctx.legacy.firstGameName !== '',
    fire: (_s, ctx) => ctx.pushDecision({
      id: 'studio.remaster', title: 'Somebody still plays your first game', body: `${ctx.legacy.firstGameName} has one daily player. They have sent a list of typos, sorted by how much they like them.`, timeout: E.answer, default: 1,
      options: [
        { label: 'Remaster it', action: 'remaster', hint: `Takes one pip for ${E.remaster.hold} s. Relaunches for about ${E.remaster.value * 100}% of your last launch.` },
        { label: 'Leave it alone', hint: 'Nothing happens. It is fine as it is.' }],
    }),
  },
  {
    id: 'bundle', weight: 1.5, when: (s, ctx) => veteran(s, ctx, 2) && s.releases.length >= E.bundle.releases && tailsLeft(s) > 200,
    fire: (s, ctx) => ctx.pushDecision({
      id: 'studio.bundle', title: 'A bundle wants everything', body: 'All your games, in one box, with a sock.', timeout: E.answer, default: 1,
      options: [
        { label: `Sell for about $${format(E.bundle.pay * tailsLeft(s))}`, action: 'bundle', hint: `${E.bundle.pay * 100}% of what every released game still owes you, at once. They stop paying afterwards.` },
        { label: 'Keep the tail', hint: 'Nothing happens.' }],
    }),
  },
  {
    id: 'upstairs', weight: 1.5, when: (s, ctx) => veteran(s, ctx, 2) && !ctx.challenge('studio.solo') && (s.stage === 2 || seatCount(s, ctx) < C.seat.capL3),
    fire(_s, ctx) {
      const price = E.upstairs.price * ctx.cost('studio.seat');
      ctx.pushDecision({
        id: 'studio.upstairs', title: 'The studio upstairs has folded', body: 'They made one game about a lighthouse. It was very good. You can hear them carrying the desks.', timeout: E.answer, default: 1,
        options: [
          { label: `Take over a seat, $${format(price)}`, action: 'upstairs', arg: price, hint: `One seat at half price. It still needs directing.` },
          { label: 'Carry a desk', action: 'upstairs', arg: 0, hint: `Reputation +${E.upstairs.rep}.` }],
      });
    },
  },
];

/** Fires one random eligible event, preferring those the player has not just seen. */
export function rollEvent(s: StudioSlice, ctx: Ctx): boolean {
  if (ctx.state.decisions.length > 1) return false;
  const able = EVENTS.filter((e) => e.when(s, ctx));
  const fresh = able.filter((e) => !s.lately.includes(e.id));
  const open = fresh.length > 0 ? fresh : able;
  let roll = ctx.rng.next() * open.reduce((a, e) => a + e.weight, 0);
  for (const e of open) {
    roll -= e.weight;
    if (roll > 0) continue;
    e.fire(s, ctx);
    s.lately = [...s.lately, e.id].slice(-E.memory);
    return true;
  }
  return false;
}

export const eventActions = {
  refactor(s: StudioSlice, _a: unknown, _ctx: Ctx) {
    const p = s.project;
    if (!p) return;
    const open = p.cards.filter((c) => c.type !== SPARK);
    let gift = E.refactor.progress * p.S;
    for (const c of open) {
      const a = Math.min(gift, cardLeft(c));
      const keep = cardLeft(c) > 0 ? 1 - a / cardLeft(c) : 0;
      c.todo = [c.todo[0] * keep, c.todo[1] * keep, c.todo[2] * keep];
      c.by[CLOUD] += a;
      gift -= a;
    }
    for (const c of open) {
      const e = (E.refactor.slop * p.S) / open.length;
      c.exp += e;
      c.slop += e * c.luck;
      c.seen = false;
    }
  },
  pivot(s: StudioSlice, craze: unknown, ctx: Ctx) {
    const p = s.project;
    if (p) {
      for (const c of p.cards) {
        const undo = E.craze.lose;
        c.todo = [c.todo[0] + c.by[0] * undo, c.todo[1] + c.by[1] * undo, c.todo[2] + c.by[2] * undo];
        c.by = [c.by[0] * (1 - undo), c.by[1] * (1 - undo), c.by[2] * (1 - undo)];
        c.slop *= 1 - undo;
        c.exp *= 1 - undo;
      }
      resplit(s);
    }
    s.boost = E.craze.boost;
    s.boostWhy = String(craze);
    ctx.log(`It is about ${String(craze)} now. It was surprisingly easy to change, which worries you.`, 'event');
  },
  reply(s: StudioSlice, how: unknown, ctx: Ctx) {
    if (how === 'polite') {
      ctx.holdPips(E.viral.hold, 'replying');
      setRep(s, s.rep + E.viral.polite, ctx);
      ctx.log('You thank them for the ladder notes. The ladder notes are good.', 'event');
    } else if (how === 'honest') {
      const good = ctx.rng.chance(0.5);
      setRep(s, s.rep + (good ? E.viral.up : -E.viral.down), ctx);
      ctx.log(good ? 'You explain the ladder. People are moved by the ladder.' : 'You explain the ladder. There is now a second review, about your reply.', 'event');
    }
  },
  renameVillagers(_s: StudioSlice, _a: unknown, ctx: Ctx) {
    ctx.holdPips(E.elara.hold, 'renaming', { from: 'studio.review' });
    ctx.log('You rename them one by one. You leave one Elara, by the well. She was first.', 'event');
  },
  keepElara(s: StudioSlice, id: unknown) {
    if (s.project?.id === id) s.project!.elara = true;
  },
  overclock(s: StudioSlice) {
    if (s.stage === 3) s.overclock = C.overclock.seconds;
  },
  hum(s: StudioSlice, how: unknown, ctx: Ctx) {
    if (how === 'gift') {
      let i = -1;
      s.rack.forEach((r, j) => { if (r && r.kind !== FAN && (i < 0 || r.kind < s.rack[i]!.kind)) i = j; });
      if (i >= 0) s.rack[i] = null;
      s.noHum = true;
      ctx.log('They carry it home under one arm. By evening there is a hum from their side, in thirds with yours.', 'event');
    } else if (how === 'sorry') {
      s.rigIdle = E.hum.idle;
      ctx.log('You switch everything off to show goodwill. The silence is enormous and slightly rude.', 'event');
    } else if (how === 'heat') {
      s.edge = C.heat.freeHeating;
      s.noHum = true;
      ctx.log('You cut a neat hole in the wall. Their conservatory is now subtropical.', 'event');
    }
  },
  festival(s: StudioSlice, _a: unknown, ctx: Ctx) {
    s.festival = E.festival.seconds;
    ctx.log('You are on the programme between a keynote and a sandwich.', 'event');
  },
  sign(s: StudioSlice, a: { id: number; advance: number }, ctx: Ctx) {
    const p = s.project;
    if (!p || p.id !== a?.id || p.deal !== 1 || !(a.advance > 0)) return;
    p.deal = E.publisher.share;
    s.cash += a.advance;
    ctx.log(`You sign. ${p.name} has a logo in front of it now, and then another logo.`, 'event');
  },
  remaster(s: StudioSlice, _a: unknown, ctx: Ctx) {
    if (s.remastered || !ctx.holdPips(E.remaster.hold, 'remastering')) return;
    s.remastered = true;
    const last = s.releases[s.releases.length - 1];
    addRelease(s, s.nextId++, `${ctx.legacy.firstGameName} Remastered`, 1, E.remaster.q, E.remaster.value * (last?.total ?? 0));
    ctx.log(`${ctx.legacy.firstGameName} is out again. You left three of the typos in. They noticed. They are delighted.`, 'event');
  },
  bundle(s: StudioSlice, _a: unknown, ctx: Ctx) {
    const paid = E.bundle.pay * tailsLeft(s);
    for (const g of s.releases) {
      g.cutAt = s.t;
      g.cutBy = 0;
      g.remaining = g.loss = 0;
    }
    s.cash += paid;
    s.revenue += paid;
    ctx.log('You sell the back catalogue. The sock is, by all accounts, excellent.', 'event');
  },
  upstairs(s: StudioSlice, price: unknown, ctx: Ctx) {
    if (typeof price === 'number' && price > 0) {
      if (s.cash < price) { ctx.log('You have not got it. You carry a desk instead, for nothing.', 'event'); return; }
      s.cash -= price;
      s.owned['studio.seat'] = (s.owned['studio.seat'] ?? 0) + 1;
      ctx.log('The seat arrives still warm. It asks what happened to the lighthouse.', 'event');
      return;
    }
    setRep(s, s.rep + E.upstairs.rep, ctx);
    ctx.log('You carry a desk down two flights with someone whose game you loved. Neither of you mentions it.', 'event');
  },
  pallet(s: StudioSlice, _a: unknown, ctx: Ctx) {
    const slot = s.rack.indexOf(null);
    if (s.stage !== 3 || slot < 0 || s.cash <= 0) return;
    const paid = E.pallet.price * s.cash;
    let worth = paid * ctx.rng.range(E.pallet.worth[0]!, E.pallet.worth[1]!);
    s.cash -= paid;
    let kind = -1;
    C.rigs.forEach((rig, k) => { if (rig.cost <= worth) kind = k; });
    if (kind < 0) {
      s.cash += worth;
      ctx.log('The pallet contains packing material and an apology voucher. You use the voucher.', 'event');
      return;
    }
    s.rack[slot] = { kind, mode: 'work', temp: C.heat.ambient };
    worth -= C.rigs[kind]!.cost;
    s.cash += worth;
    ctx.log(`The pallet contains a ${C.rigs[kind]!.name}${worth > 100 ? ' and some change' : ''}. It smells faintly of an office you never worked in.`, 'event');
  },
  rig7(s: StudioSlice, how: unknown, ctx: Ctx) {
    if (ctx.legacy.facts['studio.rig7'] !== undefined) return;
    ctx.legacy.facts['studio.rig7'] = how === 'ship' ? 'shipped' : 'kept';
    if (how !== 'ship') {
      ctx.unlockCodex('studio.rig7');
      ctx.log('You keep it. You open the port on its case so that it can hear the room.', 'event');
      return;
    }
    const q = ctx.rng.range(E.rig7.q[0]!, E.rig7.q[1]!);
    const last = s.releases[s.releases.length - 1];
    addRelease(s, s.nextId++, 'WARM BOX', 0, q, (last?.total ?? 1000) * q * q);
    ctx.log('WARM BOX is out. The first review says only "ready".', 'review');
  },
  sellChair(s: StudioSlice, _a: unknown, ctx: Ctx) {
    if (s.stage === 1 || s.chair || s.cash >= 0) return;
    s.chair = true;
    s.cash += C.chairSeconds * s.peak;
    ctx.stat('studio.chairs');
    ctx.stat('beats');
    ctx.unlockCodex('studio.chair');
    ctx.log('You sell the chair. You had been too busy to notice whether it was comfortable.', 'event');
  },
};
