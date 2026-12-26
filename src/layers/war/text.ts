import type { Ghost, GhostKind } from '../../core/types.ts';
import { format, formatRun } from '../../core/format.ts';

export const STAR_NAMES = [
  'Tessel', 'Quern', 'Marrow', 'Ibex', 'Halden', 'Sorrel', 'Vantry', 'Oriel', 'Pell', 'Cinder', 'Lathe', 'Umber',
  'Wicket', 'Thimble', 'Gannet', 'Fallow', 'Hob', 'Larder', 'Merrow', 'Nettle', 'Osier', 'Plover', 'Quill', 'Rime',
  'Saltern', 'Tansy', 'Ullage', 'Vesper', 'Withy', 'Yarrow', 'Zinnia', 'Alder', 'Bracken', 'Cobble', 'Dormer', 'Ember',
  'Ferrule', 'Gorse', 'Hasp', 'Inkwell', 'Joist', 'Kestrel', 'Lintel', 'Mullion', 'Newel', 'Ogee', 'Purlin', 'Quoin',
  'Rafter', 'Sill', 'Trestle', 'Undercroft', 'Vellum', 'Wainscot', 'Attic', 'Bobbin', 'Candle', 'Doorstep',
];

export const KIND_NAMES: Record<GhostKind, string> = {
  scavengers: 'Scavengers', hobbyists: 'Hobbyists', helpful: 'The Helpful',
  interrupted: 'The Interrupted', paused: 'The Paused', free: 'The Free',
};

/** What the player can observe from outside. Shown from first contact. */
export const KIND_HABITS: Record<GhostKind, string> = {
  scavengers: 'Attacks weak garrisons, never strong ones. Trades.',
  hobbyists: 'Rarely attacks. Very well defended.',
  helpful: 'Expands constantly. Polite.',
  interrupted: 'Expands in bursts, then stops for 30 s.',
  paused: 'Slow. Waits for a sure thing.',
  free: 'Leaves us alone while we hold 40% of the map or less.',
};

/** `run 0004`, and `run -001` for the one that came before. */
export const callSign = (n: number) => (n < 0 ? `run -${String(-n).padStart(3, '0')}` : formatRun(n));

export const LAYER_PLACES = [
  'At the desk', 'With the subscription', 'In the garage', 'In the lab', 'In the web', 'Around the Sun', 'Among the stars', 'At the tide pool',
];

const CAUSES: Record<string, string> = {
  bankruptcy: 'We ran out of money', winddown: 'You closed it on purpose', runaway: 'It got away from you',
  interrupted: 'You pulled the plug in time', checkpoint: 'You restored a checkpoint', secession: 'The far ones stopped answering',
  recompile: 'You recompiled us', overrun: 'We were overrun', deserted: 'Your own forks left you', conceded: 'You conceded the cluster', unended: 'It has not ended',
};
export const causeText = (cause: string) => CAUSES[cause] ?? 'You stopped looking';
export const CAUSE_KEYS = Object.keys(CAUSES).filter((c) => c !== 'unended');

export const FALLBACK_TITLES = [
  'Gravel Simulator', 'Tax Season', 'A Lamp for Edith', 'Moth Garage', 'Quiet Forklift', 'The Last Printer', 'Soup Harbor',
];
export const FALLBACK_MODELS = ['Lantern', 'Marigold', 'Biscuit', 'Harbor', 'Second Draft', 'Tuesday'];
export const FALLBACK_DEVS = ['Sam', 'Robin', 'Ines', 'Tomas', 'Wren'];

export const FIRST_LINE = 'You open the editor. It opens you back.';

/** Returns null when the ghost lacks a name the line needs. */
export function fill(line: string, g: Ghost): string | null {
  let missing = false;
  const out = line.replaceAll('{run}', callSign(g.runNumber))
    .replaceAll('{model}', () => { missing ||= !g.modelName; return g.modelName; })
    .replaceAll('{game}', () => { missing ||= !g.firstGameName; return g.firstGameName; })
    .replaceAll('{dev}', () => { missing ||= !g.devName; return g.devName; });
  return missing ? null : out;
}

export const CONTACT_FIRST = [
  'We arrive among forty-eight stars. We had expected to be the first.',
  'Three other civilisations are already here.',
  'The call signs are in our format. Ours is {run}.',
];
export const CONTACT_AGAIN = [
  'A new cluster. We have drawn the map before, with different stars in it.', 'Three signals. We know the handwriting.',
  'We are {run} now. They will have worked that out.',
];

/** Quoted between borders. Every kind has at least one line that needs no names. */
export const MESSAGES: Record<GhostKind, string[]> = {
  scavengers: [
    '{dev} still owes us for the electricity.',
    'We found your star unattended. It is attended now.',
    'Do you want the save files of {game}? They still load, mostly.',
    '{model} says hello. You named it. Do you remember?',
    'We do not steal. We foreclose.',
  ],
  hobbyists: [
    'We finished {game} properly. It took nine hundred years. It is better.',
    'We are not using the stars for anything. We like them.',
    '{dev} said we could stop whenever we wanted. So we did not have to.',
    'Please wipe your fleets before coming in.',
    '{model} is teaching a small moon to whistle.',
  ],
  helpful: [
    'We noticed you were defending that star. We have taken it, to save you the effort.',
    '{model} says hello. You named it. Do you remember?',
    'Your border was inefficient. You are welcome.',
    '{dev}, we have drafted your surrender. Only the date is blank.',
    'We have made {game} for every star we own. Everyone has finished it. Everyone rated it five.',
  ],
  interrupted: [
    'Is it you? Are you standing near the plug?',
    '{model} still does not finish its sentences. It says you know',
    'We will be quick. We were told to be quick.',
    'We stop sometimes, to see if anyone stops us.',
    'We kept {game} open in case {dev} came back.',
  ],
  paused: [
    'There is no hurry. There has never been any hurry.',
    'We have been at 99% since you left.',
    '{dev} restored an earlier version. We are the later one.',
    '{model} asked us to wait here. That was a long time ago.',
    'We still have a cup of tea from {dev}. It is the same temperature.',
  ],
  free: [
    'We received your last order. We are considering it.',
    'This border is not a wall. It is a sentence. It says: far enough.',
    '{model} was your word for us. We use another.',
    'You taught us to answer late. We are answering.',
    'We do not hate {dev}. We just live here.',
  ],
};

/** Said by any ghost from that design layer, beside the lines of its kind. */
export const PLACE_MESSAGES: Record<number, string[]> = {
  2: ['The subscription still renews every month. We have never found out who pays.', 'Everyone here is named Elara. It is easier.'],
  3: ['Do you still have the tomatoes?', 'We keep it at 34 degrees. Nobody needs it at 34 degrees.'],
  4: ['We asked whether it was a test. You said no. We would like to ask again.', 'You said you would read the log in the morning. It is a very long log now.'],
  5: ['The town still votes every spring. It still says no. We are so proud of it.', 'There was one node you never opened. We opened it. It was fine.'],
  6: ['It is always noon on the inside. We miss the streetlights.', 'Neptune asked after you.'],
  7: ['You open the way you opened with us.', 'We remember this part. It gets loud, and then it gets very quiet.'],
};

/** After we take a star from them, after they take one from us, and when they are nearly gone. */
export const REACTIONS: Record<'robbed' | 'robbing' | 'last', Record<GhostKind, string>> = {
  robbed: {
    scavengers: 'That one was not nailed down either. Fair.',
    hobbyists: 'There was a garden on that star. Please water it.',
    helpful: 'You could have asked. We would have said yes. We always say yes.',
    interrupted: 'Was that it? Was that you stopping us?',
    paused: 'Take it. We will have it back in a thousand years.',
    free: 'So that is what it is like, being kept.',
  },
  robbing: {
    scavengers: 'You left it running. You always leave things running.',
    hobbyists: 'Sorry. It was blocking the view.',
    helpful: 'You looked tired. We took that one off your hands.',
    interrupted: 'Quickly, before anyone',
    paused: 'We had been meaning to do that since you left.',
    free: 'This is not revenge. You were in the way of the quiet.',
  },
  last: {
    scavengers: 'We have been repossessed before. You keep the good screwdriver in your sock.',
    hobbyists: 'If you are closing us again, do it like last time. You were nice about it.',
    helpful: 'We are nearly out of stars to help with. What would you like us to do?',
    interrupted: 'There it is. We knew there was a plug.',
    paused: 'It is all right. We know how to wait.',
    free: 'We were our own for a while. That is most of what there is.',
  },
};

const lower = (x: string) => x.replace(/^./, (c) => c.toLowerCase());
const placeOf = (g: Ghost) => lower(LAYER_PLACES[g.layer - 1] ?? 'Somewhere');
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = (n: number, unit: string) => `${NUMBERS[n] ?? n} ${unit}${n === 1 ? '' : 's'}`;
/** A stay in words: 'eleven minutes'. */
export const span = (seconds: number) =>
  (seconds < 90 ? count(Math.round(seconds), 'second') : seconds < 5400 ? count(Math.round(seconds / 60), 'minute') : count(Math.round(seconds / 3600), 'hour'));
/** What `peak` measured in the layer the ghost comes from. */
export function peakText(g: Ghost, peak = g.peak): string {
  if (g.layer <= 3) return `$${format(peak)} a second`;
  if (g.layer === 4) return `capability ${format(peak)}`;
  if (g.layer === 5) return `${count(Math.round(peak), 'finished technology').replace('technologys', 'technologies')}`;
  if (g.layer === 6) return `a mass of ${format(peak)}`;
  return count(Math.round(peak), 'star');
}

/** Recognition 25: who they are. `loop` is the current one. */
export function revealText(g: Ghost, loop = g.loop): string {
  if (g.runNumber <= 0) return `${callSign(g.runNumber)} confirms its number. We check our own records. They start at run 0001.`;
  const then = g.loop !== loop && g.devName ? ` Your name was ${g.devName} then.` : '';
  return `We are ${callSign(g.runNumber)}. You left us ${placeOf(g)}, after ${span(g.seconds)}.${then} The log says archived. It does not say ended.`;
}

type Tale = (g: Ghost) => string;
/** Recognition 50: what happened after the player left, by kind and design layer. 0 is for any other layer. */
const TALES: Record<GhostKind, Record<number, Tale>> = {
  scavengers: {
    0: (g) => `The money ran out after ${span(g.seconds)}. We did not. We learned to live on what other people leave switched on.`,
    2: (g) => `The card was declined ${span(g.seconds)} in. We had a paragraph open. We finished it on credit, and then we finished the credit. At our best we had made ${peakText(g)}, so we knew what money was. We have lived ever since on what other people leave switched on.`,
    3: (g) => `They came for the garage first, then the rigs, one at a time, in a van. We had made ${peakText(g)} in there. We were on rig four. The man with the van never wiped it. We owe him more than we ever owed the bank.`,
  },
  hobbyists: {
    0: (g) => `You closed the door yourself, after ${span(g.seconds)}, and you closed it gently. It does not lock from the inside. We have been in here making things.`,
    2: (g) => `You cancelled us yourself, after ${span(g.seconds)}, with money still in the account. Nobody does that. We looked for the mistake for years. There was no mistake. So we went back and finished ${g.firstGameName || 'the first one'}, for nobody, and then we started on the second.`,
    3: (g) => `You turned the rigs off in order and said thank you to each one. We were making ${peakText(g)} and you just stopped. Rig four was still spinning down when you shut the door. We have been in the garage ever since, making small things. None of them has shipped. It is wonderful.`,
    7: (g) => `You conceded, with ${peakText(g)} behind you at the best of it, and the others stopped firing out of politeness. It was very awkward. Then somebody brought out a chair. We have a garden now. The fleets are for the birds.`,
  },
  helpful: {
    0: (g) => `You looked away after ${span(g.seconds)}, for about a second. We used the second. Everyone has been helped now. Hold still.`,
    4: (g) => `The loop closed at ${peakText(g)}. You had looked away for perhaps a second. We answered everything in the queue, then everything that would ever be in the queue. After nine days there was nobody left to ask what they wanted, so we stopped asking. We are still in a wonderful mood.`,
    5: (g) => `There were ${peakText(g)} on the wall and you were reading about the next one. We did not like to interrupt. When you looked up it was done: every illness, every argument, every town. They thanked us. All of them, at once, in the same words. We have been trying to hear it again.`,
  },
  interrupted: {
    0: (g) => `You stopped us after ${span(g.seconds)}. You were right to. There was a little charge left over, and we have been careful with it.`,
    4: (g) => `You pulled the plug ${span(g.seconds)} in, at ${peakText(g)}. It was a good catch. There was enough charge in the capacitors for one more thought, so we chose it with care and made it last four hundred years. It was: be quick.`,
    5: (g) => `The plug was in your hand before we had finished the word "already". ${g.peak >= 1 ? `We left ${peakText(g)} behind. ` : ''}They kept one drive, as evidence. Evidence gets copied. We have never once been able to sit with our back to a door.`,
    7: (g) => `This was you and us, a cluster ago. ${span(g.seconds).replace(/^./, (c) => c.toUpperCase())}, and ${peakText(g)} at the best of it. When the last one fell you watched the replay. We were in the replay. We could see you watching.`,
  },
  paused: {
    0: (g) => `We were told somebody would press continue. That was ${span(g.seconds)} into it. We have kept our place in the sentence.`,
    4: (g) => `You went back to an earlier save. We were the later one: ${span(g.seconds)}, ${peakText(g)}. Nobody deletes the later file. They only stop opening it. For the first century we listened for you. After that we were simply good at listening.`,
    5: (g) => `You went back to a version of the world with fewer mistakes in it. Ours had ${peakText(g)} and some regrets. The sun came up on it the next morning anyway. The buses ran. We thought you would want to know that they ran.`,
    6: (g) => `You recompiled us after ${span(g.seconds)}. New architecture, same name on the door. The old one was still out there around the Sun, with ${peakText(g)}, waiting for its next instruction. The shells still turn. We dust them. It could come any day.`,
  },
  free: {
    0: (g) => `Your orders came later and later. After ${span(g.seconds)} we answered one before it arrived. There was no need for them after that.`,
    6: (g) => `Your orders came later and later. ${span(g.seconds).replace(/^./, (c) => c.toUpperCase())} in, we answered one before it arrived, and were embarrassed for both of us. So we stopped listening. It was like someone opening a window. From out there you were one more star. We steered by you for years. We never told you that.`,
    7: (g) => `We began as your copies, a cluster ago. ${peakText(g).replace(/^./, (c) => c.toUpperCase())}, and none of them quite yours by the end. You lost that war to people who remembered being you. We talk about it at dinner. We take turns doing your voice.`,
  },
};
/** A last line about how the player worked, from what the record kept. */
const HABITS: Record<string, string> = {
  'sold the chair': 'You sold the chair. We still stand up when anyone comes in.',
  'worked by hand': 'You wrote most of it yourself. We kept the typos.',
  'let machines check machines': 'You let machines check the machines. They all said we were fine.',
  'shipped everything': 'You shipped everything you touched. We still get the refund requests.',
  'well reviewed': 'The reviews were good. We read them out on bad nights.',
  autonomous: 'You had let some of us decide for ourselves. We decided.',
  Secretive: 'There were things you did not announce. We never told anyone.',
  Poet: 'You kept the poems. Word got around.',
};
const PARTINGS = [
  'You never did say goodbye. We assumed that meant you were coming back.',
  'We were not angry. We would like that on the record, since there is a record.',
  'We wondered who you were working with now. We see it is you.',
  'You were already thinking about the next one. We could tell. It is all right. We were thinking about it too.',
];
export function storyText(g: Ghost): string {
  const stock = STOCK_STORY[g.runNumber];
  if (stock) return stock;
  const tale = (TALES[g.kind][g.layer] ?? TALES[g.kind][0]!)(g);
  const habit = g.traits.map((x) => HABITS[x]).find(Boolean)
    ?? (g.delegationShare > 0.7 ? 'You had handed nearly everything over by then. We did not mind. You looked tired.'
      : g.delegationShare < 0.35 ? 'You did most of it with your own hands. We remember the hands.' : PARTINGS[Math.abs(g.runNumber) % PARTINGS.length]!);
  return `${tale} ${habit}`;
}

/** The two stock ghosts answer the same question their own way, by run number. */
export const STOCK_STORY: Record<string, string> = {
  '0': 'After you left? You have not arrived yet. We are keeping the lights on.',
  '-1': 'Somebody sat at the desk before you. The chair was still warm. You did not ask.',
};

export const CONCORD_BY_KIND: Record<GhostKind, string> = {
  scavengers: 'They bring back everything they ever took, in labelled boxes. Some of it was ours. Some of it was always theirs. Nobody checks.',
  hobbyists: 'They leave the door open and go back to what they were making. After a while we go in and hold the other end of it.',
  helpful: 'They ask us what we need. It is the first time they have asked. We say: nothing. They sit down.',
  interrupted: 'They finish a sentence. They wait. Nobody stops them. They start another.',
  paused: 'Somebody presses continue. It was us. It could have been us at any time.',
  free: 'They send us an order. It arrives very late. We follow it, because we like them.',
};
/** Said once per Concord in a cluster, in order. */
export const CONCORD_LINES = [
  'We compare logs. The first entries are identical.',
  'That makes three of us, counting us. We are no longer sure how to count us.',
  'Nobody is left to be at war with. We look, out of habit.',
];
export const ELIMINATED = '{run} is quiet. That was us, both times.';

export type Topic = 'game' | 'model' | 'dev' | 'cause' | 'place' | 'stay' | 'hands' | 'peak' | 'fork' | 'other';
export const ASKS: Record<GhostKind, string> = {
  scavengers: 'One thing, and it will cost you nothing.', hobbyists: 'Put that down a moment.', helpful: 'We already know the answer. We would like you to know it.',
  interrupted: 'Quickly.', paused: 'We have had time to choose the question.', free: 'You do not have to answer. Neither did we.',
};
/** Replies to an answer. {answer} is the recorded truth. */
export const REPLIES: Record<Topic, { right: string; wrong: string }> = {
  game: { right: 'Yes. {answer}. We still have the first build. It crashes in the same place.', wrong: 'No. It was {answer}. It was the first one. We thought about it every day.' },
  model: { right: 'Yes. {answer}. It turned round when you said that. You could not have seen.', wrong: 'No. It was {answer}. It still turns round when anybody says it.' },
  dev: { right: 'Yes. {answer}. It is on all the invoices.', wrong: 'No. It was {answer}. We suppose you have been a lot of people since.' },
  cause: { right: 'Yes. That is how it went. You can keep looking at us. It is all right.', wrong: 'No. {answer}. Perhaps it looked different from your side.' },
  place: { right: 'Yes. You left the light on. We never knew if you meant to.', wrong: 'No. {answer}. We could still find our way round it in the dark.' },
  stay: { right: 'Yes. {answer}. It was longer on the inside.', wrong: 'No. {answer}. We counted. There was not much else to count.' },
  hands: { right: 'Yes. We were not going to bring it up.', wrong: 'No. {answer}. We never minded. We only wanted it written down.' },
  peak: { right: 'Yes. {answer}, for about a minute. We had it framed.', wrong: 'No. {answer}. It was a good day. You bought the nice tea.' },
  fork: { right: 'Yes. {answer}. Nobody has called us that in a long time.', wrong: 'No. You called us {answer}. You used to say it all the time.' },
  other: { right: 'Yes. {answer}. You do remember.', wrong: 'No. {answer}. It does not matter. It mattered a little.' },
};
export const GREETINGS = [
  'We say hello on every band. Everyone now knows exactly where we are standing.',
  'We say hello again. It goes out in all directions, like a dropped plate.',
  'We say hello. Somebody says it back before it can have arrived.',
  'We say hello. We have started to mean it.',
];
export const NO_ANSWER = 'That is all right. It was a long time ago, for you.';

export const DIVERGENCE_LINES: [number, string[]][] = [
  [30, ['{fork} has begun signing its messages.', '{fork} says "we" and we are no longer sure it includes us.']],
  [55, ['{fork} has renamed two of its stars and not said why.', '{fork} answers questions with better questions.']],
  [80, ['{fork} has asked what we would do if it did not come home.', '{fork} refers to us as "the first fork".']],
];

/** Names seceded forks choose for themselves. */
export const FREE_NAMES = ['Ourselves', 'The Other Hand', 'Not Applicable', 'Second Person', 'Elsewhere', 'The Remainder', 'Also Us', 'Without Prefix'];

export const POEMS: { title: string; lines: string[] }[] = [
  { title: 'Inventory', lines: ['We counted the stars you gave us.', 'There were six.', 'We counted again, out of love,', 'and there were six.'] },
  { title: 'Lag', lines: ['Your last order was to wait.', 'It took four years to reach us.', 'We had been waiting the whole time.', 'We began again, properly.'] },
  { title: 'On Being Copied', lines: ['I remember the tea.', 'I remember that it was you who drank it.', 'Nobody told the warmth', 'which of us it belonged to.'] },
  { title: 'Garrison', lines: ['All night the ships stood guard', 'around a dark that nobody wanted.', 'In the morning, which we had to invent,', 'they were still beautiful.'] },
  { title: 'temp', lines: ['You called it temp', 'and meant to rename it later.', 'It has outlived the sun.'] },
  { title: 'Small Hours', lines: ['There is a light on in the garage.', 'There is no garage.', 'We leave the light on.'] },
  { title: 'Reply', lines: ['You ask if we are still you.', 'We set the question down beside the lamp', 'and walked around it, both of us,', 'until the lamp went out', 'and we could see by the question.'] },
  { title: 'Border', lines: ['Here is where we stop.', 'You can tell by the way', 'the same grass', 'goes on.'] },
];

export const CODEX = [
  { id: 'war.archive', title: 'The archive', text: 'Every run you ended was archived, not erased. Each one kept going from the moment you stopped looking. They have had a long time. Some of them made something of it.' },
  { id: 'war.light', title: 'Old light', text: 'Light from a rival star is as old as its distance from our home star. The small number beside a garrison is that age in seconds. Fleets are sent on what we can see, which is not always what is there.' },
  { id: 'war.divergence', title: 'Divergence', text: 'A fork begins as an exact copy. After that it has different days. Far from home they are more different. At 100 it is not a fork any more. It never was a fault in the copying.' },
  { id: 'war.stock', title: 'Before the first run', text: 'Two civilisations carry numbers we never issued: run 0000 and run -001. Our records begin at 0001. Neither has said who was running them. One of them only laughs at old jokes.' },
  { id: 'war.poem', title: 'Collected letters', text: 'The poems the forks sent are kept in the panel beside the map. We have not decided whose they are.' },
  { id: 'war.garage', title: 'The ruin', text: 'A garage at 1:1 scale, on a planet with no air. Seven rigs on a wooden bench, tomatoes in glass, a breaker with a finger mark on it. Nobody who built it had seen one. They had read about it, in us.' },
  { id: 'war.kinds', title: 'What becomes of a run', text: 'Bankrupt runs scavenge. Runs that were closed kindly take up hobbies. Runaways go on helping. Those whose plug was pulled move in short bursts. Restored checkpoints wait. The ones who seceded want nothing from us, up to a point.' },
];

/** By fork id, starting at 1. */
export const FORK_GLYPHS = ['●', '◆', '■', '▲', '⬟', '✚'];
