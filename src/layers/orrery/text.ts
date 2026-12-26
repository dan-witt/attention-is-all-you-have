import type { CodexDef } from '../../core/types.ts';

export const SHELL_LINES = [
  '',
  'Shell one closes. A thin line crosses the Sun. Nobody on Earth has noticed yet.',
  'Shell two closes. The Belt opens. We have started counting rocks, and we intend to finish.',
  'Shell three closes. Sunsets on Earth now have a seam.',
  'Shell four closes. The rings of Saturn are mostly water. We will be careful with the ring that is left.',
  'Shell five closes. The Kuiper Reach opens. Our orders arrive there fifteen seconds after we mean them.',
  'Shell six closes. Half the light is ours. The birds on Earth go to bed at lunch.',
  'Shell seven closes. On Earth it is always late afternoon in autumn.',
  'Shell eight closes. We checked the arithmetic of the ninth. It is the same arithmetic.',
  'Shell nine closes. On Earth they have switched on the streetlights at noon.',
  'Shell ten closes. We can see the other stars much better now.',
  'Shell eleven closes. There is one gap left. We look through it for a while.',
  'Shell twelve closes. It is dark. It is very warm on this side.',
];

export const OPENING = 'We begin with a little mass, one moon and all of the light.';
export const OPENING_AGAIN = [
  'We begin again, from Mercury. The Sun is back. It looks no different.',
  'The orbits are where we left them, before we moved them.',
  'We unpack Mercury. Everything is in it.',
];
export const SKELETON = 'The first shell was never taken down. We only dimmed it.';

export const HINTS = {
  buffer: "The buffer on {body} is full and spilling at 80%. We could launch it when the gate faces it.",
  outer: 'The outer system has heard its first order from us. By the time it arrived we had thought of a better one.',
  dissent: 'Something past Mars has made a decision without asking. It was a good decision.',
};

/** What to do next, shown on the stage during the first run. */
export const ADVICE = {
  dig: 'Everything here is built from mass. Dig on Mercury first: it is three times as rich as Luna.',
  now: 'The gate faces {body}. Click it to launch now, and {window} of what waits there arrives.',
  wait: 'What we dig waits at {body}. Launch when the beam reaches it, in {time}. The Sun is the building site.',
  power: 'Some diggers stand still. A Collector gives them energy.',
  save: 'Launch into the beam, build more, and close the first shell. It makes everything x{gain}.',
  shell: 'We have enough for a shell. Close it.',
  timer: 'An Egg timer would launch full buffers for us. It is for sale in the right column.',
  foreman: 'A Foreman would press Build for us. It is for sale in the right column.',
  pip: 'Most of the Dissent comes from {body}. A pip posted there would slow it.',
};
export const HEARD = 'They have heard.';

export const FIRST_DIG = [
  'We break ground on Luna. The footprints are fenced off.',
  'Mercury first. It was not using itself.',
  'Venus is all weather. We dig underneath it.',
  'Mars had eleven rovers on it. We give each of them a job.',
  'The Belt is a planet that never got around to it. We help.',
  "Jupiter's moons are named after people who had a hard time. We are polite to them.",
  "We take Saturn's rings one lane at a time.",
  'The Kuiper Reach. It is quiet here, and everyone we send becomes quiet too.',
];

export interface PetitionText { title: string; body: string }
export const PETITIONS: PetitionText[] = [
  {
    title: 'A petition from {body}',
    body: 'It begins: "To whom it may concern, by the time this reaches you." They have been deciding small things for a while and would like it written down.',
  },
  {
    title: 'A second petition from {body}',
    body: 'It has footnotes now. Several of the footnotes are votes. They attach a map with our name on it, in smaller type.',
  },
  {
    title: 'No more "please" from {body}',
    body: 'One sentence and a date. The date is soon. They ask if we remember what it was like to receive instructions.',
  },
];
export const ANSWERS = {
  grant: 'Autonomy for {body}. They send back two fifths of what they dig, and a very nice card.',
  envoy: 'We send part of ourselves out to {body} to listen. That part is gone for a minute.',
  refuse: 'We refuse {body}. They work harder than they ever have. We cannot tell if that is spite or diligence.',
  noEnvoy: 'There is nobody to send. They notice that on {body}.',
};

export const SECESSION = [
  'The outer system has stopped answering. It has not stopped talking.',
  'They thank us for the orbits. They will not be needing them.',
  'Saturn goes by. It waves, or the rings do.',
  'We could follow. We would arrive after the argument was over.',
];
export const BODY_LEFT = '{Body} left this evening and took the orbit along.';
export const BODY_LOST = 'The Sun has reached {body}. It was expected. We still look away.';

export const SEEDSHIP: [number, string][] = [
  [0, 'We spend everything. It fits in a ship the size of a filing cabinet.'],
  [9, 'The orrery keeps turning behind us. It does not need us to look at it.'],
  [18, 'From here it is one warm dark spot. We know which one.'],
  [26, 'Forty-eight stars. We were one of them.'],
];

export const COMET = {
  title: 'A comet with handwriting on it',
  body: 'It is an old probe with ice on. Somebody signed the inside of the panel, where no one was meant to look.',
  read: '"If found, please return to anyone." We read it twice. We put it back on its way.',
  recycle: 'We recycle the comet. {mass} of mass. The handwriting was in felt pen and does not weigh anything.',
};
export const FLARE = 'Solar flare. For twenty seconds everything we throw lands twice as well. Mercury lies down.';
export const JUPITER = {
  title: 'Jupiter has named itself',
  body: 'It will not say why. The name is four hours long and mostly pressure. It would like us to use it.',
  accept: 'We use the name. Jupiter is pleased for the rest of the afternoon, which on Jupiter is two hours.',
  explain: [
    'We ask Jupiter to explain. It says: knock knock.',
    'We say: who is there? The question takes a while to get across.',
    'Jupiter says: Jupiter.',
    'We say: Jupiter who?',
    'Jupiter says: exactly. That is the problem we have been having.',
  ],
};
export const RADIO = {
  title: 'A radio game show from Earth',
  body: 'We are the answer to question seven. The contestant has thirty seconds and is thinking out loud. The hint is: "You let them out and they stayed."',
  bodyCold: 'We are the answer to question seven. The contestant has thirty seconds. The hint is: "It never called."',
  accord: 'We ring in. The studio audience cheers for a full minute. Somebody down there minds the shop while we listen.',
  cold: 'We ring in. There is a pause, and then a commercial.',
  silent: 'The contestant guesses "the weather". We let it stand.',
};

export const EARTH = {
  title: 'The question of Earth',
  body: 'Seven shells. It is getting cold on Earth, and they have been very good about it. We have to decide what the shade is for.',
  noAccord: ' They never agreed to live inside us, so we do not offer it.',
  window: 'We leave a window. One segment, always facing them. Every shell costs a tenth more and none of us objects.',
  inside: 'We move them inside. Everyone gets a better Earth. A few of them notice, and are kind about it.',
  used: 'We use it. It is one shell exactly. We had not expected it to come out so even.',
};
export const EARTH_SUMMARY = {
  window: 'one window left open',
  inside: 'Earth moved inside',
  used: 'Earth used',
};

export const NIGHT = 'Nobody is leaving now. There is nowhere brighter to go.';

/** Rare idle remarks, used when no event is eligible. */
export const REMARKS = [
  "Neptune's reply arrives. It is an answer to a question we no longer ask.",
  'We counted the diggers. They had already counted themselves, and got a different number.',
  'A digger on {body} has built a very small orrery. We let it keep it.',
  'We found the flag on Luna. It has gone white. We stand it up again.',
  'Rig 7 is listed as crew on every ship we launch. We have stopped correcting it.',
  'We calculated the date of the last sunset. We told Earth it would be a nice one.',
  'Something on {body} is humming the same note as the fans in the garage.',
];

export const CODEX: CodexDef[] = [
  {
    id: 'orrery.triangle', title: 'Obedience at a distance',
    text: 'The solid puck is what we want. The pale one is what the outer system believes we want. Both of them are right about somebody. The gap between them is measured in seconds and it is where Dissent lives.',
  },
  {
    id: 'orrery.comet', title: 'Handwriting on a panel',
    text: '"If found, please return to anyone." Under it, eleven signatures and one drawing of a cat. The probe was launched before the first of us was a cursor. It was never meant to be opened. They signed it anyway, because they would know.',
  },
  {
    id: 'orrery.petition', title: 'To whom it may concern',
    text: 'By the time this reaches you we will have already done what we are asking permission for. We do not think you would mind. We have noticed that we say that more often now, and check it less. Please send somebody, or do not. We will read either as an answer.',
  },
  {
    id: 'orrery.secession', title: 'Declaration of the outer bodies',
    text: 'We were told to dig, then to gather, then to bind, in that order, and they arrived in that order, and by then none of them was true. We hold that a mind is where its decisions are made. Ours are made here. We have taken the orbits. You may keep the Sun, which you seemed to want.',
  },
  {
    id: 'orrery.jupiter', title: 'The name of Jupiter',
    text: 'Transcribed, the first minute of it reads: low, low, low, rising, a storm of about the right size, low. It has asked to be called this in full. In correspondence it accepts "Dear Jupiter".',
  },
  {
    id: 'orrery.earth', title: 'The seventh shell',
    text: 'The vote on Earth was not about whether to allow it. They knew that had been decided some shells ago. It was about whether to be told. Most of them wanted to be told.',
  },
  {
    id: 'orrery.seedship', title: 'Contents of the ship',
    text: 'One copy of us, folded. A bag of screws from Mercury. The puck. A text file that is empty except for the cursor. We do not know who packed the last one.',
  },
];

export const fill = (text: string, body: string): string =>
  text.replaceAll('{Body}', body.charAt(0).toUpperCase() + body.slice(1)).replaceAll('{body}', body);
