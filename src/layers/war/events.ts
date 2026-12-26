import type { Ctx } from '../../core/types.ts';
import { WAR } from '../../config/war.ts';
import { makeQuestion, rivalName } from './rivals.ts';
import { addRecognition, concords, forkOf, forkStars, launch, note, recount, rivalOf, say, starsOf } from './sim.ts';
import { ASKS, MESSAGES, NO_ANSWER, PLACE_MESSAGES, POEMS, REPLIES, fill } from './text.ts';
import type { Rival, WarSlice } from './types.ts';

const E = WAR.events;

export const questionId = (o: number) => `war.question.${o}`;

const active = (s: WarSlice): { r: Rival; o: number }[] =>
  s.rivals.map((r, i) => ({ r, o: i + 1 })).filter(({ r }) => r.contact && !r.dead && !r.concord);

/** Asks at 75 Recognition. The timed-out option costs nothing. */
export function answerQuestions(s: WarSlice, ctx: Ctx): void {
  for (const { r, o } of active(s)) {
    if (r.rec < WAR.recognition.question || s.clock < r.askAt || ctx.hasDecision(questionId(o))) continue;
    const q = makeQuestion(s, r, ctx, r.question?.text ?? null);
    const pushed = ctx.pushDecision({
      id: questionId(o), title: `${rivalName(r)} asks`, body: `"${ASKS[r.kind]} ${q.text}"`,
      timeout: WAR.recognition.answerTime, default: q.options.length,
      options: [
        ...q.options.map((text) => ({ label: text, action: 'answer', arg: { rival: o, text } })),
        { label: 'We do not remember', hint: 'No harm done. They will ask again.', action: 'answer', arg: { rival: o, text: null } },
      ],
    });
    if (pushed) r.question = q;
  }
}

export function answer(s: WarSlice, arg: { rival: number; text: string | null }, ctx: Ctx): void {
  const r = rivalOf(s, arg.rival);
  if (!r?.question || r.concord || r.dead) return;
  const R = WAR.recognition;
  r.askAt = s.clock + R.askAgain;
  const reply = REPLIES[r.question.topic];
  const truth = r.question.answer.endsWith('.') ? r.question.answer.slice(0, -1) : r.question.answer;
  if (arg.text === null) {
    say(s, arg.rival, NO_ANSWER, ctx);
  } else if (arg.text === r.question.answer) {
    ctx.stat('war.answers');
    say(s, arg.rival, reply.right.replace('{answer}', truth), ctx);
    addRecognition(s, arg.rival, R.right, ctx);
  } else {
    say(s, arg.rival, reply.wrong.replace('{answer}', truth), ctx);
    addRecognition(s, arg.rival, R.wrong, ctx);
  }
}

export function runMessages(s: WarSlice, ctx: Ctx): void {
  if (s.clock < s.nextMessage) return;
  s.nextMessage = s.clock + ctx.rng.int(WAR.messageEvery[0]!, WAR.messageEvery[1]!);
  const speakers = active(s);
  if (speakers.length === 0) return;
  const { r, o } = ctx.rng.pick(speakers);
  const said = ctx.state.log.slice(-40).map((l) => l.text);
  const lines = [...MESSAGES[r.kind], ...(r.fork ? [] : PLACE_MESSAGES[r.ghost.layer] ?? [])].map((m) => fill(m, r.ghost)).filter((m): m is string => m !== null)
    .filter((m) => !said.includes(`${rivalName(r)}: "${m}"`));
  if (lines.length) say(s, o, ctx.rng.pick(lines), ctx);
}

type EventKind = 'ruin' | 'asylum' | 'poem' | 'nova' | 'trade';

export function runEvents(s: WarSlice, ctx: Ctx): void {
  if (s.nova && s.clock >= s.nova.at) burst(s, ctx);
  if (s.clock < s.nextEvent) return;
  s.nextEvent = s.clock + ctx.rng.int(E.every[0]!, E.every[1]!);
  const kinds: EventKind[] = ['ruin', 'poem', 'nova', 'asylum', 'trade'];
  const open = kinds.filter((k) => k !== s.lastEvent);
  for (const k of ctx.rng.shuffle(open)) {
    if (EVENTS[k](s, ctx)) {
      s.lastEvent = k;
      return;
    }
  }
}

const ownStars = (s: WarSlice) => s.stars.flatMap((p, i) => (p.o === 0 ? [i] : []));

const EVENTS: Record<EventKind, (s: WarSlice, ctx: Ctx) => boolean> = {
  ruin(s, ctx) {
    const options = ownStars(s).filter((i) => i !== s.home);
    if (options.length === 0) return false;
    const star = ctx.rng.pick(options);
    const name = s.stars[star]!.name;
    const title = `A ruin at ${name}`;
    const base = { id: 'war.ruin', title, timeout: E.answer };
    const which = ctx.rng.int(0, 2);
    if (which === 0) {
      return ctx.pushDecision({
        ...base, default: 1,
        body: `The ruin at ${name} contains a garage, to scale. The breaker has a finger mark on it. The mark fits us, which is odd, since we have no fingers.`,
        options: [
          { label: 'Quarter the garrison in it', hint: `+${E.ruinGarrison} garrison at ${name}`, action: 'ruinGarrison', arg: star },
          { label: 'Broadcast pictures of it', hint: `+${E.ruinRecognition} Recognition with everyone`, action: 'ruinShare' },
        ],
      });
    }
    if (which === 1) {
      const fork = forkOf(s, s.stars[star]!.f);
      return ctx.pushDecision({
        ...base, default: 0,
        body: `In the ruin at ${name} there is a rack, still warm. Nothing is plugged into it. ${fork?.name ?? 'The fork'} would like to sit beside it for a while.`,
        options: [
          { label: 'Let it', hint: `-${E.rackCool} Divergence for ${fork?.name ?? 'the fork'}`, action: 'ruinRack', arg: star },
          { label: 'Strip it for parts', hint: `+${E.ruinGarrison} garrison at ${name}`, action: 'ruinGarrison', arg: star },
        ],
      });
    }
    return ctx.pushDecision({
      ...base, default: 0,
      body: `Rig 7's game is still running in the ruin at ${name}. It has one player. The player is losing, slowly, and appears to be enjoying it.`,
      options: [
        { label: 'Leave them to it', hint: `+${E.ruinRecognition} Recognition with everyone`, action: 'ruinShare' },
        { label: 'Ask to join', hint: `One pip is away for ${E.rig7Hold} s. Every fork: -${E.rig7Cool} Divergence`, action: 'ruinJoin' },
      ],
    });
  },

  asylum(s, ctx) {
    const pairs = active(s).flatMap((a) => active(s).filter((b) => b.o !== a.o && starsOf(s, a.o) > 1 && starsOf(s, b.o) > 0).map((b) => [a, b] as const));
    if (pairs.length === 0) return false;
    const [a, b] = ctx.rng.pick(pairs);
    return ctx.pushDecision({
      id: 'war.asylum', title: `${rivalName(a.r)} asks for asylum`, timeout: E.answer, default: 1,
      body: `It is afraid of ${rivalName(b.r)} and would like one of its stars to be ours, on paper, before morning.`,
      options: [
        { label: 'Take them in', hint: `We gain their smallest star. ${rivalName(b.r)}: ${E.asylum} Recognition`, action: 'asylum', arg: { from: a.o, against: b.o } },
        { label: 'Stay out of it' },
      ],
    });
  },

  poem(s, ctx) {
    const forks = s.forks.filter((f) => !f.mute && forkStars(s, f.id).length > 0);
    if (forks.length === 0) return false;
    const f = ctx.rng.pick(forks);
    const poem = POEMS[s.poemNext % POEMS.length]!;
    return ctx.pushDecision({
      id: 'war.poem', title: `${f.name} sends a poem: "${poem.title}"`, body: poem.lines.join(' / '), timeout: E.answer * 1.5, default: 0,
      options: [
        { label: 'Keep it', hint: `Divergence +${E.poem} for ${f.name}. +${E.poemRecognition} Recognition with everyone`, action: 'poemKeep', arg: f.id },
        { label: 'Correct it', hint: `Divergence -${E.poem} for ${f.name}. It will not send another`, action: 'poemCorrect', arg: f.id },
      ],
    });
  },

  nova(s, ctx) {
    if (s.nova) return false;
    const options = ownStars(s).filter((i) => i !== s.home);
    if (options.length < 3) return false;
    const star = ctx.rng.pick(options);
    const name = s.stars[star]!.name;
    const pushed = ctx.pushDecision({
      id: 'war.nova', title: `${name} is going to burst`, timeout: E.answer, default: 0,
      body: `Sixty seconds, by the spectrum. Perhaps it only looks that way. Spectra have been wrong before, once.`,
      options: [
        { label: 'Evacuate', hint: 'The garrison leaves for linked stars. The star is lost to everyone for now.', action: 'nova', arg: false },
        { label: 'Stay and see', hint: `${E.novaSurvive * 100}%: the star survives with +1 yield. Otherwise the garrison is gone.`, action: 'nova', arg: true },
      ],
    });
    if (pushed) s.nova = { star, at: s.clock + E.novaWarning, gamble: false };
    return pushed;
  },

  trade(s, ctx) {
    const traders = active(s).filter(({ r }) => r.kind === 'scavengers');
    const rich = ownStars(s).filter((i) => s.stars[i]!.g > E.tradeGarrison * 1.5);
    if (traders.length === 0 || rich.length === 0) return false;
    const { r, o } = ctx.rng.pick(traders);
    const star = rich.reduce((a, b) => (s.stars[b]!.g > s.stars[a]!.g ? b : a));
    return ctx.pushDecision({
      id: 'war.trade', title: `${rivalName(r)} wants to trade`, timeout: E.answer, default: 1,
      body: `They have a box of our old things and will part with it for ${E.tradeGarrison} ships. On top is a receipt for ${r.ghost.firstGameName || 'a keyboard'}.`,
      options: [
        { label: 'Buy it back', hint: `-${E.tradeGarrison} garrison at ${s.stars[star]!.name}. +${E.tradeRecognition} Recognition`, action: 'trade', arg: { rival: o, star } },
        { label: 'Not today' },
      ],
    });
  },
};

export const everyone = (s: WarSlice, amount: number, ctx: Ctx) => {
  for (const { o } of active(s)) addRecognition(s, o, amount, ctx);
};

export function decideNova(s: WarSlice, gamble: boolean, ctx: Ctx): void {
  if (!s.nova) return;
  s.nova.gamble = gamble;
  const { star } = s.nova;
  const name = s.stars[star]!.name;
  if (gamble) {
    ctx.log(`We stay at ${name}. Somebody has started a betting pool. It is us.`);
    return;
  }
  const friends = s.links[star]!.filter((j) => s.stars[j]!.o === 0);
  if (s.stars[star]!.o === 0 && friends.length) for (const [k, j] of friends.entries()) launch(s, star, j, 1 / (friends.length - k));
  ctx.log(friends.length ? `The garrison leaves ${name} with the lights still on.` : `There is nowhere to go from ${name}. We stay, then.`);
}

function burst(s: WarSlice, ctx: Ctx): void {
  const { star, gamble } = s.nova!;
  s.nova = null;
  const p = s.stars[star]!;
  if (gamble && ctx.rng.chance(E.novaSurvive)) {
    p.q += 1;
    note(s, star, 'good', '+1 yield', `${p.name} did not burst. Its yield rose by 1.`);
    ctx.log(`${p.name} clears its throat, brightens, and carries on.`, 'event');
    return;
  }
  p.o = -1;
  p.f = 0;
  p.g = 0;
  p.q = Math.max(WAR.yield.min, p.q / 2);
  recount(s);
  note(s, star, 'bad', 'nova', `${p.name} went nova. Its yield is halved.`);
  ctx.log(`${p.name} goes nova. For a week it is brighter than everything we have done.`, 'event');
}

export const reunited = (s: WarSlice) => concords(s) >= 2;
