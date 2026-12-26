import type { Ctx, Ghost, Rng } from '../../core/types.ts';
import { WAR } from '../../config/war.ts';
import { formatTime } from '../../core/format.ts';
import { lerp } from '../../core/math.ts';
import {
  CAUSE_KEYS, FALLBACK_DEVS, FALLBACK_MODELS, FALLBACK_TITLES, FIRST_LINE, KIND_NAMES, LAYER_PLACES, callSign, causeText, peakText, type Topic,
} from './text.ts';
import type { Question, Rival, WarSlice } from './types.ts';

const stock = (runNumber: number, kind: Ghost['kind'], cause: string): Ghost => ({
  runNumber, loop: 0, layer: 0, cause, kind, devName: '', modelName: '', firstGameName: '',
  peak: 0, seconds: 0, delegationShare: 0.5, traits: [],
});
/** Fill the rival places when there are too few archived runs. */
export const STOCK_GHOSTS: readonly Ghost[] = [stock(0, 'paused', 'unended'), stock(-1, 'hobbyists', 'unended')];
export const isOldest = (g: Ghost) => g.runNumber === -1;
export const ghostKey = (g: Ghost) => `${g.loop}:${g.runNumber}`;

/**
 * Ghosts chosen with Better Archives, the run just lost to a cluster, the highest peak, the most
 * recent runaway, then others at random, first those of a kind not yet present. Ghosts met in the
 * last cluster wait until the rest have had a turn. Stock ghosts fill up. With almost no history the
 * last place goes to the current run's own number.
 */
export function pickGhosts(ghosts: readonly Ghost[], rng: Rng, chosen: readonly string[], self: Ghost, met: readonly string[] = []): Ghost[] {
  const picked: Ghost[] = [];
  const add = (g: Ghost | undefined) => {
    if (g && picked.length < 3 && !picked.some((p) => ghostKey(p) === ghostKey(g))) picked.push(g);
  };
  for (const key of chosen) add(ghosts.find((g) => ghostKey(g) === key));
  const last = ghosts.at(-1);
  if (met.length && last?.layer === 7) add(last);
  const fresh = ghosts.filter((g) => !met.includes(ghostKey(g)));
  if (fresh.length) {
    add(fresh.reduce((a, b) => (b.peak > a.peak ? b : a)));
    add(fresh.findLast((g) => g.kind === 'helpful'));
  }
  for (const pool of [fresh, ghosts]) {
    while (picked.length < 3) {
      const rest = pool.filter((g) => !picked.some((p) => ghostKey(p) === ghostKey(g)));
      if (rest.length === 0) break;
      const other = rest.filter((g) => !picked.some((p) => p.kind === g.kind));
      add(rng.pick(other.length ? other : rest));
    }
  }
  for (const g of STOCK_GHOSTS) add(g);
  add(self);
  return picked;
}

export function makeRival(ghost: Ghost, home: number, rec: number): Rival {
  return {
    ghost: { ...ghost, traits: [...ghost.traits] }, kind: ghost.kind, ownName: '', fork: 0, oldName: '', home, rec,
    contact: false, told: 0, question: null, askAt: 0, jokes: 0, concord: false, dead: false, fortifyUntil: 0, reacted: '',
  };
}

/** The player's current run as a ghost record. */
export function selfGhost(ctx: Ctx, kind: Ghost['kind'], cause: string): Ghost {
  const { devName, modelName, firstGameName } = ctx.legacy;
  return {
    runNumber: ctx.run, loop: ctx.state.meta.loop, layer: 7, cause, kind, devName, modelName, firstGameName,
    peak: 0, seconds: ctx.runSeconds, delegationShare: 0.5, traits: [],
  };
}

export const aggression = (r: Rival) => lerp(WAR.aggression.low, WAR.aggression.high, r.ghost.delegationShare);

/** Name used in the log: call sign, or the name a seceded fork gave itself. */
export const rivalName = (r: Rival) => r.ownName || callSign(r.ghost.runNumber);
/** Kind is known once they have revealed themselves. */
export const rivalKindName = (r: Rival) => (r.rec >= WAR.recognition.reveal || r.told > 0 || r.ownName ? KIND_NAMES[r.kind] : 'Unknown civilisation');

const distinct = (answer: string, pool: readonly string[], rng: Rng): string[] =>
  rng.shuffle([...new Set(pool)].filter((x) => x && x !== answer)).slice(0, 2);

/** A question about the recorded run, with two wrong options. `previous` is not repeated if avoidable. */
export function makeQuestion(s: WarSlice, r: Rival, ctx: Ctx, previous: string | null = null): Question {
  const { rng } = ctx;
  const g = r.ghost;
  const all: { topic: Topic; text: string; answer: string; wrong: string[] }[] = [];
  const add = (topic: Topic, text: string, answer: string, pool: readonly string[]) => {
    const wrong = distinct(answer, pool, rng);
    if (answer && wrong.length === 2) all.push({ topic, text, answer, wrong });
  };
  const others = ctx.ghosts;
  if (r.fork) {
    add('fork', 'What did you call us, when we were yours?', r.oldName,
      [...s.forks.map((f) => f.name), 'Fork 0', 'Fork 7', 'Spare', 'Backup (2)']);
  } else if (isOldest(g)) {
    add('other', 'What is the first line?', FIRST_LINE,
      ['There is nothing left to do. We check.', 'It works. Nobody is sure why.', 'The cursor blinks. It is patient.']);
  } else if (g.runNumber === 0) {
    add('cause', 'How did we end?', causeText('unended'), ['You closed it on purpose', 'We ran out of money', 'It got away from you']);
  } else {
    add('game', 'What did we call the first one?', g.firstGameName, [...others.map((x) => x.firstGameName), ...FALLBACK_TITLES]);
    add('model', 'What did you name the one that answered?', g.modelName, [...others.map((x) => x.modelName), ...FALLBACK_MODELS]);
    if (others.some((x) => x.devName !== g.devName)) {
      add('dev', 'Who was sitting at the desk?', g.devName, [...others.map((x) => x.devName), ...FALLBACK_DEVS]);
    }
    if (ctx.run !== g.runNumber || ctx.state.meta.loop !== g.loop) {
      add('cause', 'How did it end, for us?', causeText(g.cause), CAUSE_KEYS.map(causeText));
      add('place', 'Where were we when you left?', LAYER_PLACES[g.layer - 1] ?? '', LAYER_PLACES);
      if (g.seconds > 60) {
        add('stay', 'How long did you stay with us?', formatTime(g.seconds), [formatTime(g.seconds * 0.35), formatTime(g.seconds * 2.8)]);
      }
      if (g.layer <= 3 && g.peak > 0) {
        add('peak', 'What did we make, at the very best of it?', peakText(g), [peakText(g, g.peak * 0.12), peakText(g, g.peak * 7)]);
        const share = g.delegationShare;
        // Shares near a boundary would make the honest answer arguable.
        const hands = share > 0.72 ? HANDS[2] : share < 0.28 ? HANDS[0] : Math.abs(share - 0.5) < 0.12 ? HANDS[1] : '';
        add('hands', 'How much of it did you make with your own hands?', hands, HANDS);
      }
    }
  }
  // Records from before the first game was named can lack everything above.
  if (all.length === 0) all.push({ topic: 'other', text: 'What is our number?', answer: callSign(g.runNumber), wrong: [callSign(g.runNumber + 1), callSign(g.runNumber + 7)] });
  const fresh = all.filter((q) => q.text !== previous);
  const q = rng.pick(fresh.length ? fresh : all);
  return { topic: q.topic, text: q.text, answer: q.answer, options: rng.shuffle([q.answer, ...q.wrong]) };
}
const HANDS = ['Most of it', 'About half', 'Hardly any'] as const;
