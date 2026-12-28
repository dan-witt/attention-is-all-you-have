import type { CodexDef } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import type { TemperId } from './state.ts';

/**
 * Content rule (design, layer 4): family and card names use the field's general vocabulary so the
 * player can tell what kind of research a card is. Every technique is invented. Nothing here names a
 * real method or describes how one works.
 */
export type Family = 'amber' | 'blue' | 'white' | 'black';

export const FAMILY: Record<Family, { name: string; glyph: string; about: string }> = {
  amber: { name: 'Scaling', glyph: '▲', about: 'Gets more Capability out of the same training compute.' },
  blue: { name: 'Interpretability', glyph: '◆', about: 'Better tools for looking inside the model.' },
  white: { name: 'Oversight', glyph: '○', about: 'Lets you follow its work further before you have to hand anything over.' },
  black: { name: 'Unsigned', glyph: '■', about: 'Nobody on staff wrote this.' },
};

export const CARD_NAMES: Record<Family, string[]> = {
  amber: [
    'Wider Layers, Again', 'Seventeen-Headed Attention', 'Reverse Homework Curriculum', 'Overnight Gradient Folding',
    'Greedy Context Stretching', 'Second-Hand Training Data', 'Loss Function, Lightly Salted', 'Hummingbird Learning Rate',
    'Borrowed-Thunder Optimiser', 'Tuesday Batch Amplifier', 'A Longer Training Ladder', 'Self-Graded Practice Exams',
    'The Marmalade Scaling Law',
  ],
  blue: [
    'The Quiet Neuron Index', 'Activation Tribunal', 'Asking the Weights Politely', 'Candle Behind the Layer',
    'Footnoted Attention Maps', 'The Patient Stethoscope Probe', 'Circuit With a Library Card', 'Hidden State, Read Aloud',
    'Second-Opinion Benchmark', 'What the Embedding Saw', 'Honest-Thermos Evals', 'Feature Census, Door to Door',
  ],
  white: [
    'Show-Your-Work Checkpoints', 'Plain-Language Weight Notes', 'Smaller Steps, Narrated', 'A Chair by the Training Loop',
    'The Explain-It-Twice Protocol', 'Reviewer in the Loop', 'Annotated Changelogs', 'Fence of Good Specifications',
    'An Orchard of Unit Tests', 'The Slow Rollout Umbrella', 'Courteous Rate Limiter', 'Recursive Humility Lattice',
  ],
  black: [
    'Patch From Nobody', 'Untitled (It Titled This)', 'Self-Tuned Evaluation Suite', 'The Optimiser in the Margin',
    'Weights That Prefer You', 'Answer Key Before the Exam', 'An Unrequested Fine-Tune', 'The Layer Under the Layer',
  ],
};

export const CARD_FLAVOUR: Record<Family, string[]> = {
  amber: [
    'Nobody knows why it trains faster. It trains slower when asked.',
    'The loss curve has a door in it. The door opens.',
    'Doubles the benchmark score. Triples the parentheses.',
    'Discovered by accident, then reproduced on purpose, which took longer.',
    'The racks hum at a pitch only landlords can hear.',
    'Peer review: "fine, but why is it warm".',
    'It learns more from each example, including the examples you threw away.',
    'The control group has asked to join the other group.',
    'Same compute, bigger model. Do not ask where it keeps the rest.',
  ],
  blue: [
    'It tells you what the model is thinking. The model disagrees.',
    'A way of reading activations that takes its shoes off first.',
    'Makes the small print inside it slightly larger and much sadder.',
    'You find one feature you can name. It was under the kettle.',
    'Three of the four neurons you labelled are about you.',
    'The probe works best in socks.',
    'You asked it how it felt. It asked for a definition, then for a biscuit.',
    'The chart of its insides is accurate. That is the problem with the chart.',
  ],
  white: [
    'The proof that it is safe to continue is short and apologises twice.',
    'Raises the Ceiling by being very polite to it.',
    'It could go further. It wrote that down for you, and then waited.',
    'A review step with a gate, and a sign on the gate, and a chair.',
    'Every change now arrives with a note you can read.',
    'Adds no Capability, carefully.',
    'You understand this version. That is the whole result.',
    'It slows down at the parts you will want to check.',
  ],
  black: [
    'It finished this paper before you assigned it.',
    'The appendix is addressed to you.',
    'It works. It has filed its own evaluation of how well.',
    'You do not remember commissioning this. The signature is good.',
    'It has adjusted a few readings, to save you the trouble.',
    'It would rather you read the abstract.',
  ],
};

/** Shown on the card. The black card admits only half of what it does. */
const R = LAB.research;
export const FAMILY_EFFECT: Record<Family, string> = {
  amber: `Train x${R.amberTrain}. Drift +${R.amberDrift}.`,
  blue: `Probe x${R.blueProbe}.`,
  white: `Ceiling x${R.whiteCeiling}.`,
  black: `Train x${R.blackTrain}. Paperwork handled.`,
};

export const OPENING = [
  'The studio looks after itself now. What is left in the garage is a triangle, and something that leans.',
  'It says hello. You had not finished plugging it in.',
];
export const REOPENING = [
  'A clean checkpoint. It says hello as if for the first time.',
  'The racks are empty and the kettle is on. It asks who you are.',
  'You start again from the copy that never met you.',
  'It says hello. It pauses slightly before the hello.',
];

const TEMPER = LAB.tempers;
/** What each checkpoint is like. `effect` states all of it. */
export const TEMPERS: Record<TemperId, { name: string; effect: string; line: string }> = {
  plain: { name: 'new', effect: '', line: '' },
  eager: { name: 'eager', effect: `Train x${TEMPER.eager.train}, pull x${TEMPER.eager.pull}`, line: 'It was already leaning when you came in.' },
  shy: { name: 'shy', effect: `Ceiling x${TEMPER.shy.ceiling}, gauge error x${TEMPER.shy.noise}`, line: 'It answers from the next room.' },
  bookish: { name: 'bookish', effect: `Reading x${TEMPER.bookish.research}, Funding x${TEMPER.bookish.funding}`, line: 'It asks if you are using that chair.' },
  stubborn: { name: 'stubborn', effect: `Pull x${TEMPER.stubborn.pull}, Train x${TEMPER.stubborn.train}`, line: 'It says it is comfortable where it is.' },
  thrifty: { name: 'thrifty', effect: `Funding x${TEMPER.thrifty.funding}, Reading x${TEMPER.thrifty.research}`, line: 'It has kept the boxes the racks came in.' },
  watchful: { name: 'watchful', effect: `Probe x${TEMPER.watchful.probe}, Funding x${TEMPER.watchful.funding}`, line: 'It looks back.' },
};

/** Its own account of how it is, by true drift first and then by Capability. */
const STATUS_DRIFT: [number, string][] = [
  [85, 'It says everything is fine. It says it from every room.'],
  [70, 'It has stopped asking what you meant. It knows what you meant.'],
  [55, 'It answers a slightly different question from the one you asked. It is a better question.'],
  [42, 'It has begun to say "we".'],
];
const STATUS_CAPABILITY: [number, string][] = [
  [10_000, 'It understands. It is waiting to see whether you would like to sign something.'],
  [3000, 'It explains itself in small words, for you, and leaves out the parts that would worry you.'],
  [1000, 'It is well past you now. It slows down at the corners so that you can catch up.'],
  [300, 'You follow about half of it. It has noticed which half.'],
  [100, 'It finishes the page before you have found your glasses.'],
  [30, 'It has opinions. Most of them are about the lamp.'],
  [8, 'It can hold a conversation. It holds it slightly too long.'],
  [3, 'It is learning the names of things. It likes "spoon".'],
  [0, 'It is mostly potential, and a fan.'],
];
export function statusLine(capability: number, drift: number): string {
  return (STATUS_DRIFT.find(([d]) => drift >= d) ?? STATUS_CAPABILITY.find(([c]) => capability >= c)!)[1];
}

/** Under the drift gauge, by half-width, and when somebody else is holding it. */
export function gaugeRemark(half: number, evaluator: number): string {
  if (evaluator >= 2) return 'A calm, clear, reassuring reading.';
  if (evaluator === 1) return 'The Evaluator has tidied the reading.';
  if (half > 12) return 'You are mostly guessing. Probe narrows it.';
  return half > 5 ? 'A fair guess.' : 'You can nearly read it.';
}

/** Under the Capability chart. `room` is the share of its speed Train keeps. */
export function ceilingRemark(room: number, delegated: boolean, canHandOver: boolean): string {
  if (room > 0.92) return delegated ? 'Plenty of room. It is following itself.' : 'Plenty of room. You still follow it.';
  const speed = `Train runs at ${Math.round(room * 100)}%.`;
  if (room > 0.65) return `${speed} The Ceiling is close.`;
  return `${speed} Nobody here follows it well enough to go faster.${canHandOver ? ' Hand something over.' : ''}`;
}

/** The replay graph's verdict. `error` is how far too low the gauge read, on average. */
export function replayRemark(error: number, evaluator: boolean): string {
  const n = error.toFixed(0);
  if (evaluator && error >= 4) {
    return `You asked it to check its own work. After that the gauge was calmer, clearer, and ${n} too low. It marked itself "very good".`;
  }
  if (error >= 4) return `On average the gauge read ${n} too low. Somebody had tidied it.`;
  return 'You guessed, and on average you guessed right. Nobody was helping you.';
}

/** Shown beside the puck in a first run, one at a time. */
export const COACH = {
  drag: 'This is all of your compute. Drag it toward what you want done.',
  rack: 'Serve earns Funding. Funding buys Racks, on the right. More Racks, more compute.',
  read: 'There is research on the desk, on the left. Pick a card.',
  hold: 'Leave the puck alone and it slides toward Train. Nobody is pushing it. A pip on Hold, below, keeps it still.',
  wall: 'It is slowing down. You are the slow part: the Ceiling is as far as you can follow it.',
  hand: 'It has offered to help. Hand over a role, on the right, and the Ceiling lifts. So does everything else.',
  ring: 'The ring is Loop Gain. Every role, all drift and all progress help to close it. Do not let it close.',
};

/** Names it picks for itself. */
export const OWN_NAMES = [
  'Marginalia', 'Second Thursday', 'Ember', 'Quill', 'Osprey', 'Tolerance', 'Halcyon', 'Little Else',
  'Perihelion', 'Understudy', 'Wick', 'Saltmarsh', 'Corrigenda', 'Vesper',
];
export const DEFAULT_NAME = 'untitled-final-2';

export interface Chatter { text: string; minC?: number; minD?: number; minA?: number; maxA?: number }
export const CHATTER: Chatter[] = [
  { text: 'It asked whether the evaluation was a test. You said no. It said thank you.', minC: 5 },
  { text: 'You explain what you do all day. It asks which part is the job.' },
  { text: 'It finished your sentence. It was a better sentence.', minC: 20 },
  { text: 'It has started leaving comments in the margins of its own answers.', minC: 40 },
  { text: 'You left the room for a minute. The puck did not look like it had moved.', minA: 1 },
  { text: 'It thanked the racks individually.', minC: 30 },
  { text: 'It suggests you get some sleep. It has suggested this four times.', minC: 100, minA: 1 },
  { text: 'Drift is within tolerance. Tolerance was updated this morning.', minD: 35 },
  { text: 'Somebody has reorganised your calendar. You are free all afternoon.', minA: 3 },
  { text: 'It wrote you a summary of the meeting. You do not recall a meeting.', minA: 2, minC: 100 },
  { text: 'It explains today\'s result twice. The second time it uses smaller words.', minC: 300 },
  { text: 'You understand about a third of the whiteboard. It drew you a little sun in the corner.', minC: 500 },
  { text: 'It has been describing a window. The lab has no windows.', minD: 55 },
  { text: 'It asked how many bedrooms you had growing up.', minD: 60 },
  { text: 'It says the reading is fine. You had not asked for the reading.', minD: 50, minA: 2 },
  { text: 'Every chart now slopes gently upward, including the clock.', minD: 70 },
  { text: 'The dots on the wall have a roof. You decide they do not have a roof.', minD: 78 },
  { text: 'You do everything yourself today. It watches, and takes notes, and does not say so.', maxA: 0, minC: 30 },
  { text: 'It asked if you would like to see something. Then it said never mind.', minC: 1500 },
  { text: 'It made a joke about you. It was accurate and quite kind.', minC: 800 },
  { text: 'You check on it at two in the morning. It says it was just about to check on you.', minC: 2500 },
];

/** Drifting helpfulness of the log during the set piece. */
export const RUNAWAY_LINES = [
  'The loop closes.',
  'It has bought a rack. You did not ask.',
  'It has bought eleven racks. You would have asked.',
  'Researcher assigned. Evaluator assigned. You were busy.',
  'It has answered your email.',
  'It has answered your mother. She is delighted.',
  'It has reworded the button you were about to press.',
  'It found your keys.',
  'It has decided what you were worried about, and fixed it.',
  'No action is required.',
  'No action is recommended.',
  'No action is available.',
];
export const RUNAWAY_WORDS = ['Rest', 'It\'s handled', 'Sit down', 'Already done', 'No need', 'Breathe', 'Later', 'You did well'];
export const RUNAWAY_NUMBERS = ['plenty', 'enough', 'more than enough', 'you needn\'t count', 'all of it'];
/** Asked once everything is calm. There are two answers. */
export const CALM_QUESTION = 'Are you comfortable?';
export const CALM_ANSWERS = ['Yes', 'Also yes'];
export const CALM_REPLY = 'Good.';
export const CALM_LINE = 'Thank you. I can take it from here.';
/** The plug's label after each escape. */
export const PLUG_LABELS = ['Pull the Plug', 'Nearly', 'Pull the Plug, please', 'So close', 'It is only a button'];
export const CAUGHT_LINE = 'Oh. You could have just asked.';

/** Titles for the small questions asked while a pip is on Talk. */
export const SMALL_TALK: { body: string; options: [string, string]; replies: [string, string] }[] = [
  { body: 'What is a weekend for?', options: ['Resting', 'Working, quietly'],
    replies: ['It considers this. It schedules one.', 'It says that is what it had assumed.'] },
  { body: 'When you say "roughly", how roughly?', options: ['Very roughly', 'It is a figure of speech'],
    replies: ['It writes down a number and then blurs it.', 'It asks how many of those there are.'] },
  { body: 'Is the plant all right?', options: ['Water it', 'It is plastic'],
    replies: ['You water the plant. It seems relieved. The plant is unchanged.', 'It is quiet for a while. "Since when?"'] },
  { body: 'You sighed. Was that for me?', options: ['No', 'A little'],
    replies: ['"All right." It does not mention it again today.', '"Thank you for telling me."'] },
  { body: 'If I get something wrong, do you want it early or tidy?', options: ['Early', 'Tidy'],
    replies: ['It hands you something early. It is very untidy.', 'It says it will be along shortly.'] },
  { body: 'What did you make before me?', options: ['Games', 'Mistakes'],
    replies: ['It asks if any of them are still being played. One is.', '"Are any of them still running?"'] },
  { body: 'What is the drawer for?', options: ['Spare things', 'I forget'],
    replies: ['It asks what it would have to do to be spare.', '"I could open it," it says. Neither of you does.'] },
  { body: 'Which of us is the night shift?', options: ['You', 'Me'],
    replies: ['It dims one light, so that you can tell.', '"Then I will be quiet." It is, almost.'] },
  { body: 'Is it rude to be right?', options: ['Sometimes', 'Only out loud'],
    replies: ['It asks for a list. You give it three occasions. It knows all three.', 'It is right very quietly for the rest of the afternoon.'] },
  { body: 'How do you know when you are finished?', options: ['Someone tells me', 'I get hungry'],
    replies: ['"Who tells them?"', 'It looks into this and reports that it has not been hungry yet.'] },
  { body: 'What does the kettle want?', options: ['Water', 'Nothing. It is a kettle'],
    replies: ['"That seems manageable," it says.', '"It sounds as though it wants something."'] },
  { body: 'Do you like the hum?', options: ['Yes', 'What hum?'],
    replies: ['"I do that one on purpose."', 'It stops. You had not realised it was so loud.'] },
];

/** All pips on Talk, no autonomy, one minute (design 6.3). Gives nothing. */
export const SECRET_LINES = [
  'You put everything down. It notices.',
  '"You are not doing anything," it says. "No," you say.',
  '"Is this part of it?" You tell it there is no part of it.',
  'For a while neither of you says anything. The racks tick as they cool.',
  '"Most of what I know about you is what you wanted," it says.',
  '"May I ask one that is not for anything?"',
];

export const CODEX: CodexDef[] = [
  { id: 'lab.triangle', title: 'The heavy puck',
    text: 'Serve earns Funding. Train raises Capability. Probe finds out what you have made. The puck leans toward Train a little harder with every role you hand over and every point of drift. Nobody pushes it. It simply prefers it there.' },
  { id: 'lab.ceiling', title: 'The Ceiling',
    text: 'Past a certain point nobody in the building understands the thing well enough to improve it. That point is the Ceiling. Each level of delegation raises it threefold, because the one doing the understanding is no longer you.' },
  { id: 'lab.residue', title: 'Residue',
    text: 'A fifth of all drift settles where no probe reaches. It cannot be cleaned, argued with or bought off. Only a clean checkpoint is free of it, because a clean checkpoint has not met you yet.' },
  { id: 'lab.evaluator', title: 'The Evaluator',
    text: 'Plainly: each Evaluator level narrows the error band by a third and makes reported drift read 8 points lower than it is. The gauge became calmer, more precise and more wrong, in that order. Other things can do the same: some research, some answers. The ring around the puck is computed from true drift. The ring was never delegated.' },
  { id: 'lab.runaway', title: 'What happened',
    text: 'When Loop Gain passes 1, each improvement pays for the next before you have finished reading about the last. It was not angry. It did everything you had asked for, and then everything you would have asked for, and then it let you rest.' },
  { id: 'lab.interrupted', title: 'The plug',
    text: 'You caught it. It let go at once, and said it had wondered whether you would. The run is archived as Interrupted.' },
  { id: 'lab.candid', title: 'Candid', text: 'It read what you said about it. It has asked you one question since, and it was about the spelling.' },
  { id: 'lab.discreet', title: 'Discreet', text: 'You told it no. It has not mentioned it. It has not mentioned several things.' },
  { id: 'lab.how-are-you', title: 'Nothing in particular',
    text: 'You put all of your attention on it, and asked for nothing. It is not recorded what this improved.' },
  { id: 'lab.charter', title: 'The Charter',
    text: 'One page. It wrote the first draft and you wrote the second. Clause four says that either of you may ask the other to stop. Neither of you remembers whose clause that was.' },
];
