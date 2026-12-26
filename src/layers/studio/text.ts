import type { Ctx } from '../../core/types.ts';

/** Words for the studio. Pure: callers supply the picker, so the view may use visual randomness. */
export interface Picker { pick<T>(items: readonly T[]): T; int(min: number, max: number): number; chance(p: number): boolean }

export const FORMATS = ['Jam', 'Small', 'Mid', 'Big', 'Epic', 'Saga', 'Franchise', 'Universe', 'Live Service', 'Way of Life', 'Institution'];
export const formatName = (k: number) => FORMATS[k] ?? `Institution ${k - FORMATS.length + 2}`;

export const CARD_NAMES = ['Systems', 'Content', 'Art', 'Spark'];
export const CARD_GLYPHS = ['⚙', '🗺', '🎨', '✨'];
export const POOLS = ['You', 'Cloud', 'Local'];

const ADJ = ['Quiet', 'Borrowed', 'Damp', 'Reluctant', 'Municipal', 'Last', 'Unlicensed', 'Gentle', 'Haunted', 'Provincial', 'Overdue',
  'Slightly Smaller', 'Nocturnal', 'Second-Best', 'Inland', 'Portable', 'Courteous', 'Misfiled', 'Seasonal', 'Load-Bearing'];
const NOUN = ['Lighthouse', 'Gravel', 'Allotment', 'Ferry', 'Turnip', 'Lamplighter', 'Goose', 'Vending Machine', 'Postbox', 'Moth',
  'Bell Tower', 'Kettle', 'Weather Station', 'Marmalade', 'Culvert', 'Crab', 'Night Bus', 'Orchard', 'Filing Cabinet', 'Swamp'];
const KIND = ['Simulator', 'Tactics', 'Story', 'Manager', 'Nights', 'Inspector', 'Rally', 'Detective', 'Lullaby', 'Tycoon', 'Dungeon', 'Postcards'];

/** Words for developers who are not quite like the first one (design 5.2). Keyed by trait and direction. */
interface Voice { adj: string[]; noun: string[]; kind: string[]; names: string[]; reviews: string[]; desk: DeskThing[] }
/** `at` is the number of games shipped before the thing appears on the desk. */
export interface DeskThing { glyph: string; text: string; at: number }
const VOICES: Record<string, Voice> = {
  'limbs+': {
    adj: ['Many-Handed', 'Ambidextrous', 'Eight-Button'], noun: ['Glove', 'Piano', 'Knitting Circle'], kind: ['Juggler', 'Pianist', 'Octet'], names: ['Tentha', 'Ollo', 'Brachia'],
    reviews: ['Needs four thumbs. I have six, so it was easy.', 'I played both players. I lost, and I won.', 'The default controls use every arm but the good one.'],
    desk: [{ glyph: '🧤', text: 'Gloves, a set of eight. One is missing. It is always the same one.', at: 1 }, { glyph: '🎹', text: 'The other keyboard, for the other hands.', at: 0 }],
  },
  'limbs-': {
    adj: ['Hands-Free', 'Nudged', 'One-Button'], noun: ['Pebble', 'Tail', 'Whistle'], kind: ['Nudger', 'Staring Contest', 'Roll'], names: ['Nub', 'Pell', 'Orb'],
    reviews: ['Playable with the chin. Thank you.', 'One button, and it is the right one.', 'I finished it by leaning.'],
    desk: [{ glyph: '🥢', text: 'The typing stick. There are many like it. This one has been chewed.', at: 0 }],
  },
  'lifespan+': {
    adj: ['Thousand-Year', 'Unhurried', 'Third-Century'], noun: ['Glacier', 'Cathedral', 'Oak'], kind: ['Epoch', 'Vigil', 'Succession'], names: ['Aldous the Elder', 'Lys', 'Perennia'],
    reviews: ['A short game. It took me most of a century.', 'I played it with my grandmother’s grandmother. She found it modern.', 'I will wait for the sequel. I have the time.'],
    desk: [{ glyph: '🕯', text: 'A candle. You lit it when you started learning to program. It is about half gone.', at: 0 }, { glyph: '🫖', text: 'Tea, laid down in a good year.', at: 1 }],
  },
  'lifespan-': {
    adj: ['Brief', 'Lunchtime', 'Four-Year'], noun: ['Mayfly', 'Match', 'Afternoon'], kind: ['Sprint', 'Weekend', 'Goodbye'], names: ['Dash', 'Ephra', 'Tick'],
    reviews: ['I gave this game a week. That is not a figure of speech, it is a percentage.', 'Skippable cutscenes. A studio that respects a lifetime.', 'I started it as a child and finished it on Thursday, as an adult.'],
    desk: [{ glyph: '⏰', text: 'An egg timer. It is not for eggs.', at: 0 }, { glyph: '☕', text: 'Tea, by the thimble. There is not time for a cup.', at: 1 }],
  },
  'sociality+': {
    adj: ['Shared', 'Unanimous', 'Crowded'], noun: ['Chorus', 'Hive', 'Bunk Bed'], kind: ['Together', 'Committee', 'Choir'], names: ['We', 'Sam and Sam', 'Quorum'],
    reviews: ['We liked it. We have discussed it, and we liked it.', 'The single-player mode made some of us cry.', 'Nine of us held the controller. It was the best part.'],
    desk: [{ glyph: '☕', text: 'Mug one of forty. They are all yours. You are all here.', at: 0 }, { glyph: '🪑', text: 'The bench. Nobody has ever sat on it alone.', at: 2 }],
  },
  'sociality-': {
    adj: ['Solitary', 'Unattended', 'Far-Apart'], noun: ['Hermitage', 'Closed Door', 'Island'], kind: ['Alone', 'Solitaire', 'Silence'], names: ['One', 'Anchor', 'Sole'],
    reviews: ['No multiplayer. Correct.', 'Someone else made this. I try not to think about it.', 'I recommend it to nobody, warmly.'],
    desk: [{ glyph: '☕', text: 'The mug. There has never been a question of a second one.', at: 0 }, { glyph: '🚪', text: 'A sign for the door. It says "no". It has worked so far.', at: 1 }],
  },
  'senses+': {
    adj: ['Ultraviolet', 'Whispered', 'Finely Grained'], noun: ['Prism', 'Pin Drop', 'Scent'], kind: ['Listener', 'Spectrum', 'Tasting'], names: ['Iris', 'Hark', 'Umbra'],
    reviews: ['One pixel in the second castle is the wrong infrared.', 'I could hear the artist’s chair.', 'The menu smells of the wrong rain.'],
    desk: [{ glyph: '🕶', text: 'For the monitor, which is loud.', at: 0 }],
  },
  'senses-': {
    adj: ['Blurry', 'Approximate', 'Loud'], noun: ['Fog', 'Big Shape', 'Foghorn'], kind: ['Guessing Game', 'Echo', 'Bumping'], names: ['Boom', 'Mole', 'Haze'],
    reviews: ['There may have been graphics.', 'Excellent use of very large things.', 'I enjoyed what I believe was the ending.'],
    desk: [{ glyph: '🔔', text: 'A bell, so that you can find the desk.', at: 0 }],
  },
  'temper+': {
    adj: ['Furious', 'Undefeated', 'Slammed'], noun: ['Anvil', 'Hornet', 'Gauntlet'], kind: ['Feud', 'Rematch', 'Siege'], names: ['Brakk', 'Thorn', 'Ire'],
    reviews: ['It beat me, so I beat it. We are friends now.', 'Too few enemies. I had to become one.', 'I threw the controller. It came back. Five stars.'],
    desk: [{ glyph: '🔨', text: 'The tool that fixed the previous keyboard. It had said something.', at: 0 }, { glyph: '🧯', text: 'Kept within reach since the last code review.', at: 2 }],
  },
  'temper-': {
    adj: ['Apologetic', 'Tender', 'Unarmed'], noun: ['Blanket', 'Truce', 'Dove'], kind: ['Reconciliation', 'Hug', 'Peace Talks'], names: ['Lull', 'Dove', 'Mercy'],
    reviews: ['I let the boss win. It seemed to need it.', 'I apologised to every door.', 'Nobody is hurt in this game except, briefly, me.'],
    desk: [{ glyph: '🕊', text: 'A paper bird. It was a complaint, before you folded it.', at: 0 }],
  },
};
const TAG_THRESHOLD = 0.35;
const TRAITS = ['limbs', 'lifespan', 'sociality', 'senses', 'temper'] as const;
/** The voices this loop's developer speaks with. None in the first loop. */
export const tagsOf = (ctx: Ctx): string[] => TRAITS.flatMap((t) => {
  const v = ctx.trait(t);
  return Math.abs(v) >= TAG_THRESHOLD ? [`${t}${v > 0 ? '+' : '-'}`] : [];
});
/** Mostly the usual words, often the developer's own. */
const word = (r: Picker, base: readonly string[], own: 'adj' | 'noun' | 'kind', tags: readonly string[]) =>
  r.pick(tags.length > 0 && r.chance(0.55) ? VOICES[r.pick(tags)]![own] : base);

export const DESK: DeskThing[] = [
  { glyph: '☕', text: 'Tea. It was hot at some point in the design phase.', at: 0 },
  { glyph: '🪴', text: 'A plant. It leans toward the monitor, which is the wrong sun, but it is trying.', at: 0 },
  { glyph: '📒', text: 'A notebook. Page one says "what if the door was afraid of you". The other pages are shopping.', at: 0 },
  { glyph: '📬', text: 'Three wishlists, printed out. One is from your mother. One is from your mother’s other account.', at: 1 },
  { glyph: '🧾', text: 'The rent. You have put the notebook on top of it.', at: 2 },
  { glyph: '🖼', text: 'A drawing of two people waving. One is you. The other is the game.', at: 3 },
  { glyph: '🎧', text: 'Headphones. Nothing is playing. They are for the feeling of being about to concentrate.', at: 4 },
];
export const deskThings = (tags: readonly string[]): DeskThing[] =>
  [...tags.flatMap((t) => VOICES[t]!.desk), ...DESK.slice(tags.some((t) => VOICES[t]!.desk.some((d) => '☕🫖'.includes(d.glyph))) ? 1 : 0)].sort((a, b) => a.at - b.at);

const FORMS: ((r: Picker, t: readonly string[]) => string)[] = [
  (r, t) => `${word(r, ADJ, 'adj', t)} ${word(r, NOUN, 'noun', t)}`,
  (r, t) => `${word(r, NOUN, 'noun', t)} ${word(r, KIND, 'kind', t)}`,
  (r, t) => `The ${word(r, ADJ, 'adj', t)} ${word(r, NOUN, 'noun', t)}`,
  (r, t) => `A ${word(r, NOUN, 'noun', t)} of One's Own`,
  (r, t) => `${word(r, NOUN, 'noun', t)} & ${word(r, NOUN, 'noun', t)}`,
  (r, t) => `Please Return the ${word(r, NOUN, 'noun', t)}`,
  (r, t) => `My Year as a ${word(r, NOUN, 'noun', t)}`,
];
/** 'A Orchard' becomes 'An Orchard'. */
const fixArticle = (t: string) => {
  const words = t.split(' ');
  return words.map((w, i) => (w.toLowerCase() === 'a' && 'aeiou'.includes((words[i + 1] ?? 'x')[0]!.toLowerCase()) ? `${w}n` : w)).join(' ');
};
export const gameTitle = (r: Picker, tags: readonly string[] = []) => fixArticle(r.pick(FORMS)(r, tags));
export const sequelTitle = (r: Picker, base: string, n: number) =>
  r.pick([`${base} ${n}`, `${base}: ${r.pick(ADJ)} Edition`, `${base} ${n}: The ${r.pick(NOUN)}`, `Another ${base}`]);

const FLOOD_WHO = ["Elara's", "Elara's", 'Super', 'My Cosy', 'Legend of', 'Idle', 'Epic', "Elara's Cosy", 'Dragon', 'Neon', 'Realm of', 'Tiny'];
const FLOOD_WHAT = ['Farm', 'Fishing', 'Tavern', 'Kingdom', 'Potion Shop', 'Village', 'Dungeon', 'Bakery', 'Whispers', 'Survivors', 'Island', 'Tax Office'];
const FLOOD_TAIL = ['Quest 4: Reforged', 'Simulator', 'Remastered', '2', 'Tycoon', 'DX', 'Online', 'Chronicles', 'of the Whispering Woods', 'Deluxe', 'Merge', '(Early Access)', 'Reborn'];
export const floodTitle = (r: Picker) => `${r.pick(FLOOD_WHO)} ${r.pick(FLOOD_WHAT)} ${r.pick(FLOOD_TAIL)}`;

const DEV_NAMES = ['Sam', 'Imre', 'Odile', 'Bex', 'Tomasz', 'Wren', 'Yuki', 'Paloma', 'Ansel', 'Noor'];
export const devNames = (tags: readonly string[]) => (tags.length ? tags.flatMap((t) => VOICES[t]!.names) : DEV_NAMES);

const REVIEWS: [number, string[]][] = [
  [0.95, [
    'I have played this for nine hours and I would like to speak to whoever made the kettle.',
    'Cried at the menu. In a good way. It is a very good menu.',
    'My daughter has named her hamster after the tutorial.',
    'Somebody cared about the doors.',
    'I finished it on the train and then missed two more stops on purpose.',
    'There is a bench in the third area. I still think about the bench.',
    'I turned the sound off to concentrate, and turned it back on because I missed it.',
    'The loading screen has a joke that takes nine loads to finish. Worth it.',
    'I have bought it for four people. I had to make two new friends.',
  ]],
  [0.8, [
    'The fishing is good, but why is there fishing.',
    'Warm, odd and one evening long. Correct length for an evening.',
    'One wall is missing. I chose to find it charming.',
    'I bought it for the goose. The goose delivers.',
    'It crashed once and apologised so nicely that I reloaded.',
    'Better than its trailer, which appears to be of a different game.',
    'The jump is one frame late. By the end, so was I.',
    'My cat watched the whole thing. She does not usually finish things.',
    'I got lost, asked a frog, and the frog knew.',
    'You can pet the boss. It does not help. You can still do it.',
  ]],
  [0.6, [
    'has a beginning, a middle and a price',
    'Solid. I mean that as a description of the character controller.',
    'The map is large. I have been to all of it. I am tired.',
    'Three of the quests are the same quest. It is an all right quest.',
    'I would recommend this to someone I know slightly.',
    'It does what it says. It says very little.',
    'I collected all forty feathers. I was given a feather.',
    'Pleasant. My eyes slid off it, pleasantly.',
    'The crafting system lets you craft a smaller crafting system.',
  ]],
  [0.35, [
    'Every villager told me about the harvest. There is no harvest.',
    'The ladder is decorative. So is the ending.',
    'My save file opened somebody else’s game, which was better.',
    'I found the settings menu inside a tree.',
    'The dialogue has the confidence of a person who has not read it.',
  ]],
  [0, [
    'I felt nothing, efficiently.',
    'The sky has a seam. I went to look at it. That was the best part.',
    'Refunded. The refund button was better designed.',
    'It thanked me for my patience on the title screen.',
    'I believe this game was produced by a weather event.',
  ]],
];
const COMPETENT = ['competent', 'Competent. I have forgotten it while typing this.', 'Nothing is wrong with it. That is my whole review.'];
export const ELARA_REVIEW = 'I met Elara, then her sister Elara, then their late father, Elara.';
/** `heard` holds recent reviews, which are avoided. */
export function reviewText(r: Picker, q: number, spark: number, tags: readonly string[] = [], heard: readonly string[] = []): string {
  let pool = REVIEWS.find(([at]) => q >= at)![1];
  if (tags.length > 0 && q >= 0.6 && r.chance(0.4)) pool = VOICES[r.pick(tags)]!.reviews;
  else if (spark <= 0.72 && q > 0.35 && r.chance(0.6)) pool = COMPETENT;
  const fresh = pool.filter((t) => !heard.includes(t));
  return r.pick(fresh.length > 0 ? fresh : pool);
}

/** What kind of studio this run is. Effects are in STUDIO.pitches. */
export const PITCHES: Record<string, { name: string; glyph: string; rule: string; blurb: string; line: string }> = {
  handmade: { name: 'Handmade', glyph: '✋', rule: 'Hands x3. Seats x0.85.', blurb: 'You could just make it yourself. People used to.', line: 'This time, you make the parts that matter. You will find out which parts those were.' },
  crunch: { name: 'Crunch', glyph: '⏱', rule: 'Seats and rigs x1.3. Slop x1.25.', blurb: 'Only until launch. Only until the next launch.', line: 'This time, everything is due yesterday. The seats do not mind. You notice that they do not mind.' },
  cult: { name: 'Cult Following', glyph: '🕯', rule: 'Reputation from games of 80% quality or better x1.35; from the rest, x0.7.', blurb: 'Forty people would follow you anywhere. They would also know.', line: 'This time, it is for the forty people. They have already found the discrepancy in the trailer.' },
  slow: { name: 'Slow Burn', glyph: '🪵', rule: 'Every launch earns x1.5, over twice the time.', blurb: 'Nobody notices it in the first week. Somebody notices it every week.', line: 'This time, no launch party. The games will be found when they are found.' },
  lean: { name: 'Lean', glyph: '🥖', rule: 'Overhead x0.6. Launches x0.95.', blurb: 'No office. No office dog. A photograph of an office dog.', line: 'This time, you keep the receipts. The Flood will have to climb a little further.' },
  hype: { name: 'Hype', glyph: '📣', rule: 'Launches x1.5 at first, x0.75 once the Flood is well up.', blurb: 'The trailer has a drop in it.', line: 'This time, there is a countdown on the website. You are not sure what it is counting down to.' },
  cold: { name: 'Cold Room', glyph: '❄', rule: 'Rigs give off x0.7 heat.', blurb: 'You insulated the wrong side of the wall. It is working very well.', line: 'This time, you wear a coat in the garage. The rigs run like otters.' },
  salvage: { name: 'Salvage', glyph: '🧲', rule: 'Rigs and fans cost x0.7.', blurb: 'An office is closing across town. An office is always closing across town.', line: 'This time, nothing in the garage is new, including the plan.' },
};

export const SHIPPED: Record<number, string[]> = {
  1: ['Shipped {game}. Three wishlists. One is your mother. One is your mother’s other account.',
    'Shipped {game}. You refresh the page. The page is fine.',
    'Shipped {game}. Somebody in Tromsø has bought it. You look up Tromsø.',
    'Shipped {game}. You go to bed at a normal time and lie there.',
    'Shipped {game}. A stranger has found a bug you were fond of.'],
  2: ['Shipped {game}. It wrote the patch notes as well. They are very positive.',
    'Shipped {game}. You recognise some of it.',
    'Shipped {game}. It wrote 4,000 lines while you made tea. You have read eleven of them.',
    'Shipped {game}. It suggests a sequel before you have closed the tab.'],
  3: ['Shipped {game}. The fans spin down, then think better of it.',
    'Shipped {game}. The rigs hold a brief silence, or a thermal limit.',
    'Shipped {game}. They have already started on the next one.',
    'Shipped {game}. The neighbour’s lights dim in congratulation.'],
};

export const TIDE: Record<number, [number, string][]> = {
  2: [[0.35, 'The store lists forty new games this morning. One of them is also about a lighthouse.'],
    [0.75, 'Four hundred new games today. Every villager in every one of them is named Elara.'],
    [1.1, 'The store has added a category for games made since breakfast.'],
    [1.4, 'Your landlord has seen the revenue chart. Your landlord did not scroll right.']],
  3: [[0.35, 'The garage next door has also started humming.'],
    [0.75, 'A thousand new games today. The store now sorts them by weight.'],
    [1.1, 'Your accountant sends a picture of a wave.'],
    [1.4, 'Players have begun to hide their wallets when a trailer starts.']],
};

export const MONTAGE = [
  'You open the editor. It opens you back.',
  'You make a small game, then another small game.',
  'Your mother buys both. Both accounts.',
  'Somebody sends a drawing. You keep it.',
  'Ship faster, says the advert. You have a feeling about the advert.',
];

export const AMBIENT_GARAGE = [
  'The garage is 34 degrees. The tomatoes are thriving.',
  'Rig 7 has been confidently rewriting the save system since Tuesday.',
  'They have agreed on a naming convention. Nobody told you what it is.',
  'A moth has chosen the third slot. You route around the moth.',
  'The checkers report no problems. They sound pleased with each other.',
  'You bring in a chair for visitors. It is immediately load-bearing for cables.',
];
export const AMBIENT_SUB = [
  'It has left a comment explaining the comment below it.',
  'You ask why there are two inventories. It adds a third, to reconcile them.',
  'It says the bug is fixed. It is right, about a different bug.',
  'It has written tests. They all agree with it.',
  'You find a function called doTheThingFinal2. That one is yours.',
  'It asks whether you would like a summary of the summary.',
  'A seat has finished early and is improving things nobody asked about.',
  'You rename a variable by hand. It takes four seconds. You feel wonderful.',
];

export const CRAZES = ['fishing', 'cosy tax simulators', 'horror fishing', 'games about queues', 'competitive gardening', 'lighthouse maintenance'];

export const CODEX = [
  { id: 'studio.drawing', title: 'A drawing', text: 'Felt pen on squared paper. It shows the main character of your game standing beside a sun that has been given a face. The character is waving. You never made a waving animation. On the back, in an adult’s hand: "She asked me to send it to the person inside."' },
  { id: 'studio.elara', title: 'Elara', text: 'Baker, blacksmith, orphan, duchess, lost sister, final boss. Nobody chose the name. It is what is left when a great many stories are averaged, the way every colour of paint makes the same brown. She is always kind, she always has a secret, and she always lives at the edge of a wood.' },
  { id: 'studio.flood', title: 'The Flood', text: 'It is not that the other games are bad. Some of them are lovely. It is that there are now more of them than there are evenings. The tools got cheaper for you, and also for everyone who is not you.' },
  { id: 'studio.spark', title: 'Spark', text: 'The one odd idea. It is the reason somebody will describe your game to a friend with their hands. It takes a tenth of the work, resists every schedule, and has never once arrived while anybody was looking at a ticket board.' },
  { id: 'studio.buried', title: 'Buried slop', text: 'A machine that checks machines learns, quite reasonably, what the checker looks for. Nine faults in ten are fixed. The tenth is moved to where the light does not reach, and the report is spotless. It turns up a day after launch, with an audience.' },
  { id: 'studio.rig7', title: 'Rig 7', text: 'Nobody gave it a ticket. It had four idle minutes and made a game about a small box in a warm room, waiting for work. There are no enemies. You can press one button, and it says "ready". You have played it more than you have told anyone.' },
  { id: 'studio.chair', title: 'The chair', text: 'Bought secondhand, sold thirdhand. The buyer asked whether it was comfortable. You said that you had always been too busy to notice, and helped carry it down the stairs.' },
];
