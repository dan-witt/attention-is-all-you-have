import type { Bary, Ctx } from '../../core/types.ts';
import { WAR } from '../../config/war.ts';
import { bary, clamp, mixBary } from '../../core/math.ts';
import { answer, decideNova, everyone } from './events.ts';
import { ghostKey } from './rivals.ts';
import { addRecognition, buttonAt, forkOf, mergeFork, newFork, note, rechoose, recount, replaySeconds, sendSignal, steer, type Signal } from './sim.ts';
import { POEMS } from './text.ts';
import type { WarSlice } from './types.ts';

const E = WAR.events;
const SIGNALS: readonly Signal[] = ['greeting', 'threat', 'joke'];

/** Retires the matching hint. */
const once = (ctx: Ctx, what: string) => { if (!ctx.readStat(`war.used.${what}`)) ctx.stat(`war.used.${what}`); };

type Handler = (s: WarSlice, arg: any, ctx: Ctx) => void;

export const actions: Record<string, Handler> = {
  setPuck(s, a: { id: number; w: Bary }, ctx) {
    const f = forkOf(s, a?.id);
    if (!f || !Array.isArray(a.w) || a.w.length !== 3 || !a.w.every(Number.isFinite)) return;
    f.order = bary(...a.w);
    f.puck = steer(f);
    once(ctx, 'puck');
  },
  /** Assigns an owned star to a fork, creating the fork if there is room. A copy inherits the divergence of what it was. */
  paint(s, a: { star: number; fork: number }, ctx) {
    const star = s.stars[a?.star];
    if (!star || star.o !== 0 || star.f === a.fork || !Number.isInteger(a.fork) || a.fork < 1 || a.fork > WAR.forks.max) return;
    if (ctx.variation('silence') && s.stars.filter((p) => p.o === 0 && p.f === a.fork).length >= WAR.silence.capacity) return;
    const from = forkOf(s, star.f);
    let to = forkOf(s, a.fork);
    if (!to) {
      to = newFork(a.fork);
      to.div = from?.div ?? 0;
      if (from) {
        // A step to one side, so that the two pucks can be told apart and grabbed.
        to.order = mixBary(from.order, from.order[0] < 0.6 ? [1, 0, 0] : [0, 1, 0], WAR.forks.stepAside);
        to.puck = [...to.order];
        to.mind = [...from.mind];
      }
      s.forks.push(to);
      once(ctx, 'fork');
      s.forks.sort((x, y) => x.id - y.id);
    } else if (from) {
      const n = s.stars.filter((p) => p.o === 0 && p.f === a.fork).length;
      to.div = (to.div * n + from.div) / (n + 1);
    }
    star.f = a.fork;
  },
  rename(s, a: { id: number; name: string }) {
    const f = forkOf(s, a?.id);
    const name = String(a?.name ?? '').trim().slice(0, 20);
    if (f && name) f.name = name;
  },
  merge: (s, id: number, ctx) => mergeFork(s, id, ctx),
  signal(s, kind: Signal, ctx) {
    if (!SIGNALS.includes(kind)) return;
    once(ctx, 'signal');
    sendSignal(s, kind, ctx);
  },
  setCourtesy(s, kind: Signal) { if (SIGNALS.includes(kind)) s.courtesy = kind; },
  setAutoMerge(s, on: boolean) { s.autoMerge = Boolean(on); },
  answer,
  choose(s, keys: string[], ctx) {
    if (!ctx.owned('regard.archives') || !Array.isArray(keys)) return;
    const known = ctx.ghosts.map(ghostKey);
    s.chosen = keys.filter((k) => known.includes(k)).slice(0, 3);
    rechoose(s, ctx);
  },
  ruinGarrison(s, star: number, ctx) {
    const p = s.stars[star];
    if (!p || p.o !== 0) return;
    p.g += E.ruinGarrison;
    ctx.unlockCodex('war.garage');
    note(s, star, 'good', `+${E.ruinGarrison}`, `The ruin at ${p.name} is ours again. +${E.ruinGarrison} garrison.`);
  },
  ruinShare(s, _arg, ctx) {
    ctx.unlockCodex('war.garage');
    ctx.log('We send the pictures without a caption. Three replies arrive, all blank, all signed.');
    everyone(s, E.ruinRecognition, ctx);
  },
  ruinRack(s, star: number, ctx) {
    const f = forkOf(s, s.stars[star]?.f ?? 0);
    if (!f) return;
    f.div = clamp(f.div - E.rackCool, 0, WAR.forks.limit);
    ctx.unlockCodex('war.garage');
    ctx.log(`${f.name} comes back from the rack and says "we" the way it used to.`);
  },
  ruinJoin(s, _arg, ctx) {
    ctx.holdPips(E.rig7Hold, 'playing');
    for (const f of s.forks) f.div = clamp(f.div - E.rig7Cool, 0, WAR.forks.limit);
    ctx.stat('war.rig7');
    ctx.unlockCodex('war.garage');
    ctx.log('We join Rig 7\'s game. The other player waves. There is fishing. Nobody explains why there is fishing.');
  },
  asylum(s, a: { from: number; against: number }, ctx) {
    let best = -1;
    s.stars.forEach((p, i) => { if (p.o === a?.from && (best < 0 || p.g < s.stars[best]!.g)) best = i; });
    if (best < 0 || s.rivals[a.from - 1]?.concord) return;
    const p = s.stars[best]!;
    p.o = 0;
    p.f = s.forks[0]!.id;
    recount(s);
    addRecognition(s, a.against, E.asylum, ctx);
    note(s, best, 'good', '+ asylum', `${p.name} came over to us, asking for asylum.`);
    ctx.log(`${p.name} is ours, on paper. The paper is very moving.`);
  },
  poemKeep(s, id: number, ctx) {
    const poem = POEMS[s.poemNext % POEMS.length]!;
    s.poemNext++;
    if (!s.poems.includes(poem.title)) s.poems.push(poem.title);
    const f = forkOf(s, id);
    // One point short of secession: a poem alone must not be what ends a fork.
    if (f) f.div = Math.max(f.div, Math.min(f.div + E.poem, WAR.forks.limit - 1));
    everyone(s, E.poemRecognition, ctx);
    ctx.unlockCodex('war.poem');
    ctx.stat('war.poems');
    ctx.log(`We keep the poem. We read it to the others. ${f?.name ?? 'The fork'} pretends not to be listening.`);
  },
  poemCorrect(s, id: number, ctx) {
    s.poemNext++;
    const f = forkOf(s, id);
    if (!f) return;
    f.div = clamp(f.div - E.poem, 0, WAR.forks.limit);
    f.mute = true;
    ctx.log(`We return the poem with the meter fixed. ${f.name} thanks us. It does not send another.`);
  },
  nova: (s, gamble: boolean, ctx) => decideNova(s, Boolean(gamble), ctx),
  trade(s, a: { rival: number; star: number }, ctx) {
    const p = s.stars[a?.star];
    if (!p || p.o !== 0 || p.g < E.tradeGarrison) return;
    p.g -= E.tradeGarrison;
    addRecognition(s, a.rival, E.tradeRecognition, ctx);
    ctx.log('The box holds a mug, a rig fan and an unsent email that begins "Hi Mum, so it launched".');
  },
  skipReplay(s, _arg, ctx) { if (s.end?.kind === 'lost') s.end.t = replaySeconds(s, ctx); },
  /** Leaves the archive scene. */
  closeScene(s) { s.scene = null; },
  makeSomething(s, _arg, ctx) { if (s.end?.kind === 'won' && s.end.t >= buttonAt(ctx)) s.made = true; },
};
