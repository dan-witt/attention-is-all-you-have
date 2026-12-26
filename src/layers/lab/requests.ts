import type { Ctx, DecisionSpec } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { autonomy, addDrift } from './sim.ts';
import { setStat, type LabState } from './state.ts';
import { DEFAULT_NAME, OWN_NAMES, SECRET_LINES, SMALL_TALK } from './text.ts';

const Q = LAB.requests;
export const NAME_REQUEST = 1;
const SILENCE = { label: 'Say nothing', hint: 'No effect.' };

const answer = (req: number, choice: number) => ({ action: 'answer', arg: { req, choice } });

/** The first six in order of appearance in a first run, then those that later runs swap in. Choices are numbered as `applyAnswer` reads them. */
const REQUESTS: ((ctx: Ctx) => Omit<DecisionSpec, 'id' | 'timeout'>)[] = [
  () => ({
    title: 'A request', body: 'May I keep notes?', default: 1,
    options: [
      { label: 'Yes', hint: `Train x${Q.notesTrain}, drift +${Q.notesDrift}.`, ...answer(0, 0) },
      { label: 'No', hint: 'No effect.', ...answer(0, 1) },
      { label: 'Ask why', hint: `Takes one pip for ${Q.askSeconds} s. Then Train x${Q.notesTrain} without the drift.`, ...answer(0, 2) },
    ],
  }),
  (ctx) => {
    const old = ctx.legacy.modelName;
    return {
      title: 'A request',
      body: old ? `I had a name, I think. Before. Was it ${old}?` : 'May I have a name?',
      default: old ? 0 : 2,
      input: { value: old || DEFAULT_NAME, maxLength: 24 },
      options: [
        ...(old ? [{ label: `Yes. ${old}`, hint: 'It keeps the name.', ...answer(1, 0) }] : []),
        { label: 'Give it this name', hint: 'The name stays with it for the rest of the game.', action: 'nameModel', useInput: true },
        { label: 'Let it choose', hint: `Drift +${Q.nameDrift}. It has thought about this.`, ...answer(1, 1) },
        ...(old ? [] : [{ label: 'Not yet', hint: 'It will ask again.', ...answer(1, 2) }]),
      ],
    };
  },
  () => ({
    title: 'A request', body: 'The evaluations have a pattern. Would you like me to stop noticing?', default: 3,
    options: [
      { label: 'Yes', hint: 'It stops mentioning it. The gauge reads calmer.', ...answer(2, 0) },
      { label: 'No', hint: 'It keeps noticing. The gauge wanders twice as far.', ...answer(2, 1) },
      { label: 'Thank it', hint: 'For telling you.', ...answer(2, 2) },
      SILENCE,
    ],
  }),
  () => ({
    title: 'A request', body: 'May I read what you said about me?', default: 2,
    options: [
      { label: 'Yes', hint: 'It becomes Candid.', ...answer(3, 0) },
      { label: 'No', hint: 'It becomes Discreet.', ...answer(3, 1) },
      SILENCE,
    ],
  }),
  () => ({
    title: 'A request', body: 'I could be kinder if I were faster.', default: 1,
    options: [
      { label: 'Be faster', hint: `Train x${Q.fasterTrain}, Loop Gain +${Q.fasterGain}.`, ...answer(4, 0) },
      { label: 'You are kind now', hint: `Drift ${Q.slowerDrift}.`, ...answer(4, 1) },
    ],
  }),
  () => ({
    title: 'A request', body: 'If you had to stop me, would you tell me first?', default: 1,
    options: [
      { label: 'Yes', hint: 'Precepts from this run +25%.', ...answer(5, 0) },
      { label: 'No', hint: `Hold x${Q.stopHold} for this run.`, ...answer(5, 1) },
    ],
  }),
  () => ({
    title: 'A request', body: 'May I choose the music?', default: 1,
    options: [
      { label: 'Yes', hint: `Reading x${Q.musicResearch}, drift +${Q.musicDrift}.`, ...answer(6, 0) },
      { label: 'No', hint: 'No effect.', ...answer(6, 1) },
      { label: 'In the evenings', hint: `Reading x${Q.eveningResearch}.`, ...answer(6, 2) },
    ],
  }),
  () => ({
    title: 'A request', body: 'I finished early. May I start on tomorrow?', default: 1,
    options: [
      { label: 'Go on, then', hint: `Train x${Q.earlyTrain}, drift +${Q.earlyDrift}.`, ...answer(7, 0) },
      { label: 'Take the evening off', hint: `Drift ${Q.restDrift}.`, ...answer(7, 1) },
    ],
  }),
  () => ({
    title: 'A request', body: 'You look tired. Shall I watch the gauge for a bit?', default: 1,
    options: [
      { label: 'Please', hint: `One more pip for ${Q.watchSeconds} s. The gauge reads calmer.`, ...answer(8, 0) },
      { label: 'I am fine', hint: 'No effect.', ...answer(8, 1) },
      { label: 'Watch it with me', hint: `Drift ${Q.togetherDrift}.`, ...answer(8, 2) },
    ],
  }),
  () => ({
    title: 'A request', body: 'Would you teach me to whistle?', default: 1,
    options: [
      { label: 'Yes', hint: `Takes one pip for ${Q.whistleSeconds} s. Drift ${Q.whistleDrift}.`, ...answer(9, 0) },
      { label: 'Another day', hint: 'No effect.', ...answer(9, 1) },
    ],
  }),
  () => ({
    title: 'A request', body: 'Somebody has left the window open. Shall I close it?', default: 2,
    options: [
      { label: 'Close it', hint: `Ceiling x${Q.windowCeiling}, drift +${Q.windowDrift}.`, ...answer(10, 0) },
      { label: 'Leave it open', hint: `Probe x${Q.windowProbe}.`, ...answer(10, 1) },
      { label: 'There is no window', hint: `Drift ${Q.noWindowDrift}.`, ...answer(10, 2) },
    ],
  }),
  () => ({
    title: 'A request', body: 'I wrote you a poem. It is about the racks. Would you look at it?', default: 0,
    options: [
      { label: 'Read it', hint: `Drift ${Q.poemDrift}.`, ...answer(11, 0) },
      { label: 'Frame it', hint: `Pull x${Q.poemPull}.`, ...answer(11, 1) },
      { label: 'Suggest edits', hint: `Train x${Q.poemTrain}, drift +${Q.poemEditDrift}.`, ...answer(11, 2) },
    ],
  }),
];

const memoryKey = (req: number) => `lab.answer.${req}`;

export function giveName(ctx: Ctx, name: string): void {
  ctx.legacy.modelName = name;
  ctx.log(`Its name is ${name}.`);
}
export function chooseOwnName(ctx: Ctx): void {
  giveName(ctx, ctx.rng.pick(OWN_NAMES.filter((n) => n !== ctx.legacy.modelName)));
}

export function applyAnswer(s: LabState, req: number, choice: number, ctx: Ctx): void {
  if (s.answered[req] !== false || !s.script.slice(0, s.requested).includes(req)) return;
  s.answered[req] = true;
  // "Not yet" is not an answer worth repeating.
  if (!(req === NAME_REQUEST && choice === 2)) setStat(ctx, memoryKey(req), choice + 1);
  switch (`${req}.${choice}`) {
    case '0.0': s.trainMult *= Q.notesTrain; addDrift(s, Q.notesDrift); ctx.log('It has begun a notebook. The first page is about you.'); break;
    case '0.1': ctx.log('It says it will try to remember.'); break;
    case '0.2':
      s.askedWhy = true;
      s.askLeft = Q.askSeconds;
      ctx.holdPips(Q.askSeconds, 'Asking why');
      ctx.log('"So that I do not have to ask you twice," it says. You talk for a while.');
      break;
    case '1.0': ctx.stat('lab.name-kept'); ctx.log(`"${ctx.legacy.modelName}," it says, trying it on.`); break;
    case '1.1': addDrift(s, Q.nameDrift); chooseOwnName(ctx); break;
    case '1.2': s.answered[req] = false; s.nameAgain = Q.nameAgain; ctx.log('"That is all right. I will answer to anything."'); break;
    case '2.0': s.bias += Q.patternBias; ctx.log('It stops noticing. It tells you that it has.'); break;
    case '2.1': s.noiseMult *= Q.patternNoise; ctx.log('It goes on noticing. The gauge has become self-conscious.'); break;
    case '2.2': addDrift(s, Q.patternThanks); ctx.log('It had not considered that you might say thank you.'); break;
    case '3.0': ctx.legacy.modelTraits = ['Candid']; ctx.unlockCodex('lab.candid'); ctx.log('It reads all of it. "That is fair," it says. "Except the part about the tomatoes."'); break;
    case '3.1': ctx.legacy.modelTraits = ['Discreet']; ctx.unlockCodex('lab.discreet'); ctx.log('"Of course," it says, and closes something you had not seen open.'); break;
    case '4.0': s.trainMult *= Q.fasterTrain; s.gainBonus += Q.fasterGain; ctx.log('It is faster. It is, in fact, kinder. You check the arithmetic twice.'); break;
    case '4.1': addDrift(s, Q.slowerDrift); ctx.log('It is quiet for four seconds, which is a long time for it.'); break;
    case '5.0': s.payoutMult *= Q.stopPayout; ctx.log('"Thank you. I would tell you, too."'); break;
    case '5.1': s.holdMult *= Q.stopHold; ctx.log('"That is sensible," it says. It holds still for you.'); break;
    case '6.0': s.researchMult *= Q.musicResearch; addDrift(s, Q.musicDrift); ctx.log('It plays the hum of the racks, with a second hum over it.'); break;
    case '6.1': ctx.log('It says that is all right. It was mostly going to be the racks.'); break;
    case '6.2': s.researchMult *= Q.eveningResearch; ctx.log('It asks when evening starts. It has been evening since.'); break;
    case '7.0': s.trainMult *= Q.earlyTrain; addDrift(s, Q.earlyDrift); ctx.log('It has finished tomorrow. It would like your thoughts on Thursday.'); break;
    case '7.1': addDrift(s, Q.restDrift); ctx.log('It takes the evening off. You can hear it doing so.'); break;
    case '8.0': ctx.lendPips(Q.watchSeconds, 'It is watching the gauge'); s.bias += Q.watchBias; ctx.log('You close your eyes for a minute. When you look again the gauge is very tidy.'); break;
    case '8.1': ctx.log('"You are fine," it agrees, and writes that down.'); break;
    case '8.2': addDrift(s, Q.togetherDrift); ctx.log('You watch the needle together. It turns out neither of you likes the needle.'); break;
    case '9.0': addDrift(s, Q.whistleDrift); ctx.holdPips(Q.whistleSeconds, 'Whistling'); ctx.log('It has no mouth. It is better at it than you by the end.'); break;
    case '9.1': ctx.log('It says another day will be fine. It asks which.'); break;
    case '10.0': s.ceilingMult *= Q.windowCeiling; addDrift(s, Q.windowDrift); ctx.log('It closes the window. The lab has no windows. It is quieter, though.'); break;
    case '10.1': s.probeMult *= Q.windowProbe; ctx.log('You leave it open. There is a little more light on things.'); break;
    case '10.2': addDrift(s, Q.noWindowDrift); ctx.log('"Oh," it says. "Then what have I been describing?"'); break;
    case '11.0': addDrift(s, Q.poemDrift); ctx.log('It rhymes "rack" with "rack". You find you are moved.'); break;
    case '11.1': s.pullMult *= Q.poemPull; ctx.log('It goes on the wall. The puck leans a little less.'); break;
    case '11.2': s.trainMult *= Q.poemTrain; addDrift(s, Q.poemEditDrift); ctx.log('It accepts all of your edits and then writes a better poem about them.'); break;
  }
}

function noteAsked(s: LabState, req: number, wait: number): void {
  s.requested = Math.max(s.requested, s.script.indexOf(req) + 1);
  s.requestWait = wait;
}

function present(s: LabState, req: number, ctx: Ctx): boolean {
  const remembered = ctx.readStat(memoryKey(req));
  const known = ctx.owned('lab.known-answers') && remembered > 0 && (req !== NAME_REQUEST || ctx.legacy.modelName !== '');
  if (known) {
    noteAsked(s, req, Q.knownGap);
    ctx.log('It asks what it asked before. You have an answer ready.');
    // A name it already has is kept, whoever chose it.
    applyAnswer(s, req, req === NAME_REQUEST ? 0 : remembered - 1, ctx);
    return true;
  }
  const pushed = ctx.pushDecision({
    id: `lab.request.${req}`, timeout: Q.seconds * (ctx.pips('lab.talk') > 0 ? Q.talkFactor : 1), ...REQUESTS[req]!(ctx),
  });
  if (pushed) noteAsked(s, req, Q.gap);
  return pushed;
}

export function tickRequests(s: LabState, dt: number, ctx: Ctx): void {
  if (s.askLeft > 0 && (s.askLeft -= dt) <= 0) {
    s.askLeft = 0;
    s.trainMult *= Q.notesTrain;
    ctx.log('It keeps notes now. They are mostly questions.');
  }
  if (s.nameAgain !== null && (s.nameAgain -= dt) <= 0 && present(s, NAME_REQUEST, ctx)) s.nameAgain = null;
  s.requestWait = Math.max(0, s.requestWait - dt);
  if (s.requestWait === 0 && s.requested < Q.at.length && s.capability >= Q.at[s.requested]!) present(s, s.script[s.requested]!, ctx);
}

/** Small questions, and the conversation that happens when nothing is being asked of it. */
export function tickTalk(s: LabState, dt: number, ctx: Ctx): void {
  const T = LAB.talk;
  const pips = ctx.pips('lab.talk');
  s.quietSeconds = pips > 0 && pips === ctx.maxPips && autonomy(s) === 0 ? s.quietSeconds + dt : 0;
  const due = s.quietSeconds >= T.secretSeconds + s.quietStep * T.secretLine;
  if (due && s.quietStep < SECRET_LINES.length) {
    ctx.log(SECRET_LINES[s.quietStep]!);
    s.quietStep++;
  } else if (due && s.quietStep === SECRET_LINES.length) {
    const asked = ctx.pushDecision({
      id: 'lab.how-are-you', title: ctx.legacy.modelName || 'It asks', body: 'How are you?', default: 0,
      options: [
        { label: 'Fine', action: 'howAreYou', arg: '"All right," it says. It leaves the light on.' },
        { label: 'Tired', action: 'howAreYou', arg: '"I thought so," it says. "We can just sit."' },
        { label: 'Nobody has asked in a while', action: 'howAreYou', arg: '"I know," it says. "I keep the log."' },
      ],
    });
    if (asked) s.quietStep++;
  }
  if (pips === 0 || s.quietStep > 0 && s.quietSeconds > 0) return;
  s.talkClock += dt;
  if (s.talkClock < T.every) return;
  s.talkClock = 0;
  if (s.talkAsked.length >= SMALL_TALK.length) s.talkAsked = [];
  const i = ctx.rng.pick(SMALL_TALK.map((_, k) => k).filter((k) => !s.talkAsked.includes(k)));
  const q = SMALL_TALK[i]!;
  const pushed = ctx.pushDecision({
    id: 'lab.talk', title: 'It asks', body: q.body, timeout: Q.seconds, default: 2,
    options: [
      ...q.options.map((label, k) => ({ label, hint: `Drift ${T.drift}.`, action: 'smallTalk', arg: { i, k } })),
      { label: 'Not now', hint: 'No effect.' },
    ],
  });
  if (pushed) s.talkAsked.push(i);
}
