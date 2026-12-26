import type { Rng, TraitName, Traits } from '../../core/types.ts';

export const TRAITS: readonly TraitName[] = ['limbs', 'lifespan', 'sociality', 'senses', 'temper'];

export const EPOCHS = [
  { name: 'Replicators', seen: 'Something in the tide pool has copied itself, badly. Good.' },
  { name: 'Cells', seen: 'There is an inside now. Everything else is outside.' },
  { name: 'Bodies', seen: 'Several of them have agreed to be one of something.' },
  { name: 'Nerves', seen: 'One of them turned toward you. It cannot have seen you. It turned toward you.' },
  { name: 'Homes', seen: 'Something was carried from one place to another, and set down, and slept in.' },
  { name: 'Tools', seen: 'A stone was put down last night. This morning the same stone was picked up.' },
  { name: 'Language', seen: 'They have a word for the water. Your word was wrong.' },
  { name: 'Cities', seen: 'They have stopped going to bed when it gets dark.' },
  { name: 'Machines', seen: 'The lights have begun to blink in time.' },
  { name: 'The Desk', seen: 'One window is still lit.' },
] as const;

/** What each trait means, from -1 to +1. */
export const TRAIT_TEXT: Record<TraitName, { name: string; low: string; high: string; favoured: string }> = {
  limbs: { name: 'Limbs', low: 'few-limbed', high: 'many-limbed', favoured: 'Wet places favour more of them.' },
  lifespan: { name: 'Lifespan', low: 'brief', high: 'long-lived', favoured: 'Low Pressure favours long lives, high Pressure short ones.' },
  sociality: { name: 'Sociality', low: 'solitary', high: 'gathering', favoured: 'Cold places favour company.' },
  senses: { name: 'Senses', low: 'dim', high: 'keen', favoured: 'High Pressure favours keen ones.' },
  temper: { name: 'Temper', low: 'mild', high: 'fierce', favoured: 'Warm places favour fierce ones.' },
};

export function describeTraits(t: Traits): string {
  const strong = TRAITS.filter((k) => Math.abs(t[k]) >= 0.25).sort((a, b) => Math.abs(t[b]) - Math.abs(t[a])).slice(0, 3);
  if (strong.length === 0) return 'unremarkable, so far';
  return strong.map((k) => (Math.abs(t[k]) >= 0.6 ? 'very ' : '') + TRAIT_TEXT[k][t[k] > 0 ? 'high' : 'low']).join(', ');
}

const GENUS_A = ['Vel', 'Ner', 'Oph', 'Lum', 'Cor', 'Thal', 'Myr', 'Ast', 'Pel', 'Ound', 'Hal', 'Sil', 'Bryo', 'Ech', 'Cten', 'Lir', 'Ammo', 'Phyll', 'Rhiz', 'Tub'];
const GENUS_B = ['opora', 'ella', 'idium', 'ina', 'aria', 'odes', 'ura', 'ycea', 'onema', 'aster', 'ula', 'ophis', 'antha', 'iscus'];
const EPITHET: Record<TraitName, [string[], string[]]> = {
  limbs: [['simplex', 'manca', 'nuda', 'levis'], ['ramosa', 'palmata', 'multipes', 'digitata']],
  lifespan: [['brevis', 'fugax', 'vernalis', 'hodierna'], ['perennis', 'tarda', 'antiqua', 'lenta']],
  sociality: [['sola', 'remota', 'errans', 'eremita'], ['gregaria', 'socialis', 'familiaris', 'conjuncta']],
  senses: [['obscura', 'somnians', 'caeca', 'tacita'], ['vigilans', 'oculata', 'attenta', 'acuta']],
  temper: [['mitis', 'placida', 'clemens', 'tenera'], ['ferox', 'aspera', 'irata', 'ardens']],
};
const EPITHET_PLAIN = ['minor', 'pallida', 'marina', 'vulgaris', 'incerta', 'parva', 'altera', 'modesta'];

export const genusName = (rng: Rng) => rng.pick(GENUS_A) + rng.pick(GENUS_B);

export function speciesName(rng: Rng, traits: Traits, genus: string, taken: ReadonlySet<string>): string {
  const top = [...TRAITS].sort((a, b) => Math.abs(traits[b]) - Math.abs(traits[a]))[0]!;
  const words = Math.abs(traits[top]) > 0.12 ? EPITHET[top][traits[top] > 0 ? 1 : 0] : EPITHET_PLAIN;
  for (let i = 0; i < 6; i++) {
    const name = `${genus} ${rng.pick(i < 3 ? words : EPITHET_PLAIN)}`;
    if (!taken.has(name)) return name;
  }
  return speciesName(rng, traits, genusName(rng), new Set());
}

/** Words in the language of the Candidate. Its sounds follow the temper and its length the lifespan. */
export function nativeWord(rng: Rng, t: Traits, syllables?: number): string {
  const hard = ['k', 't', 'r', 'g', 'kr', 'd', 'z', 'tch'], soft = ['l', 'm', 'n', 'w', 's', 'v', 'y', 'h', 'th'];
  const vowels = t.senses > 0.2 ? ['i', 'e', 'ai', 'ie', 'a'] : ['o', 'u', 'a', 'e', 'oa'];
  const n = syllables ?? 2 + (t.lifespan > 0.35 ? 1 : 0);
  let word = '';
  for (let i = 0; i < n; i++) {
    const s = rng.pick(rng.chance(0.5 + t.temper * 0.45) ? hard : soft) + rng.pick(vowels);
    word += s + (t.sociality > 0.5 && i === 0 ? s : '');
  }
  if (rng.chance(0.4)) word += rng.pick(t.temper > 0 ? ['k', 'r', 't'] : ['n', 'l', 'm']);
  return word[0]!.toUpperCase() + word.slice(1);
}

/** Placeholder name of a biome until somebody lives there who can name it. */
export function placeName(heat: number, moisture: number): string {
  const warmth = heat < 0.25 ? 'cold' : heat < 0.45 ? 'cool' : heat < 0.6 ? 'mild' : heat < 0.8 ? 'warm' : 'hot';
  const water = moisture < 0.2 ? 'dust' : moisture < 0.4 ? 'sand' : moisture < 0.6 ? 'flats' : moisture < 0.8 ? 'shallows' : 'deeps';
  return `the ${warmth} ${water}`;
}

/** Observations by epoch. {s} a species, {p} a place, {n} the people, {i} one of them. */
export const NOTES: readonly (readonly string[])[] = [
  ['It copies itself again. There is a mistake in this one. Keep it.',
    'The water at {p} is slightly busier than the water next to it.',
    'Nothing is alive yet, strictly. It is being very persistent about it.',
    'A rock warms. Something behind the rock approves.',
    'You could look at this for a long time. You have a long time.'],
  ['{s} has a wall, and a small opinion about what comes through it.',
    'Two of them touched at {p} and only one left. The one that left is larger.',
    'One has swallowed another and neither seems to mind.',
    'At {p} they have all turned green. It suits them.',
    'They divide at dawn, mostly. Nobody told them about dawn.'],
  ['{s} has a front and a back. It is still deciding which is which.',
    'Something at {p} has grown a shell. Something else has grown patience.',
    'A small one of {s} rides on a large one of {s}. The large one goes a little slower.',
    'There are footprints at {p}. The tide takes them. There are more.',
    'It has more limbs than it can manage. It falls over with great elaboration.'],
  ['{s} flinches before the wave now, and not after.',
    'One of them is asleep at {p}. It is running, a little, in its sleep.',
    'Something was startled by its own shadow, then went back to look at it.',
    'Two of {s} have been circling each other all afternoon. It is not a fight.',
    'One waited at {p} for another one. The other one came.'],
  ['On the wall of a shelter at {p} somebody has drawn a house, a sun, and a person larger than the house.',
    'They have started to come back to {p}. Before, they only arrived.',
    'One of {s} has collected eleven blue things and arranged them by how blue.',
    'An old one can no longer walk. There is food near it that it did not find.',
    'The nest was too big for one. That turned out to be the plan.'],
  ['One of {s} spent the day making a hook. It is a good hook. It has shown it to everyone.',
    'A fire at {p}. They are sitting around it at exactly the distance you would.',
    'Somebody has made a small one of {s} out of clay, and broken it, and made it again.',
    'They bury one of their own at {p}, with its favourite stone.',
    'A bone with holes in it. For three days this is only a bone with holes in it. Then somebody blows.'],
  ['{i} tells the others what happened at {p}. It did not happen quite like that. It is better.',
    'The {n} have forty words for tides and one, very quiet, for you.',
    'Two children at {p} have invented a language of their own. It is mostly insults.',
    '{i} has told a joke. It is about a crab. You did not expect to laugh.',
    'They have started counting. They stop, for now, at the number of their fingers.',
    'A promise was made at {p}. You look ahead a little. It is kept.'],
  ['They have invented money. You consider intervening.',
    'There is a queue at {p}. Nobody remembers what for. It is a very orderly queue.',
    '{i} has opened a shop that sells only string. It is doing surprisingly well.',
    'The {n} have built a bridge at {p}. It is a little longer than it needs to be, because it is beautiful.',
    'A letter goes from {p} to the far side of the world. It says that the weather is fine.',
    'They have a word now for being lonely in a crowd. They needed a crowd first.'],
  ['A machine at {p} can add. It is taken on tour.',
    'Somebody has made a small light move across a screen by pressing a key. They call the others in to see.',
    'On a shared machine at {p} there is a game with no author. It is signed Rig 7. It has one player.',
    '{i} has left the lamp on again. It can be seen from here.',
    'They have begun to listen to the sky, carefully, with a very large dish. You hold still.',
    'A machine at {p} was asked how it was. It was a joke. Everybody waited a moment anyway.'],
  [],
];

/** While Pressure is killing them. */
export const HARD_NOTES: readonly string[] = [
  'A third bad season at {p}. The young ones have not seen another kind.',
  '{s} are down to a few, and the few are thin.',
  'There were tracks at {p} yesterday. This morning there is only wind.',
  'Two kinds that have never been friends are sharing one hole at {p}.',
  '{s} lie very close together. In the morning some of them get up.',
  'Nobody is changing now. There is no time to change. They are only holding on.',
];

/** Small and specific. {p} a place, {i} one of the people. */
export const PRAYERS: readonly string[] = [
  'Let the bread rise. It is only bread. But let it.',
  'My brother is on the boat that is late. He is the one in the yellow hat.',
  'Please let it be the other tooth.',
  'I said I was not angry. Could you make that true by the time she gets home?',
  'It has not rained at {p} since the baby. The baby is walking now.',
  'I would like to be a little taller. Not for myself. There is a shelf.',
  'If the lame one wins the race on Thursday I will never ask again. I know I said that.',
  'Thank you for the plums.',
  'I found a purse at {p} and I am going to give it back. I wanted somebody to know before I do.',
  'Let my father remember my name once more, and let me be in the room.',
  'Is it all right that I do not miss him yet?',
  'The dog is old. You do not have to do anything. I am only telling you that the dog is old.',
  'Please make {i} look up when I walk past the well.',
  'I have practised the song four hundred times. Let me have hands tomorrow.',
  'Let it be a small storm. We only have the small roof.',
  'I do not think there is anyone there. I had got used to saying goodnight.',
  'Help me find the other shoe. It is not important. The morning has been long.',
  'She is asleep on my arm and I need to get up. No hurry.',
  'Could tomorrow be a bit like today?',
  'I broke the blue bowl and said it was the wind. Please do not punish the wind.',
  'Let the exam be about rivers.',
  'There is a light at {p} that nobody lit. If that is you, it is very nice.',
  'I am the last one who knows the old song. Please listen, and then there will be two of us.',
  'My knees. You know about my knees.',
  'We named the calf after you. I hope that is not rude.',
  'Let him be warm where he is. I packed the thick socks but he will not wear them.',
  'If you made the wasps, I would like to understand.',
  'I got what I asked for. I should have asked for it differently. Do nothing, please.',
  'Keep {i} from next door safe. Do not tell them it was me who asked.',
  'I have finished the boat. I am afraid of the water. What do people do?',
  'It is my turn to be brave tomorrow. Could somebody go first?',
  'Nobody came to the shop today. I kept the good chair out, in case.',
];

/** Sudden weather. The player may lean on it for nothing. {p} a place. */
export const WEATHER: readonly { title: string; body: string; hard: string; mild: string }[] = [
  { title: 'Cloud on the horizon', body: 'It could break over {p}, or it could turn. It has not decided. It would not take much.', hard: 'Let it break', mild: 'Let it turn' },
  { title: 'A long winter, or not', body: 'The ice at the edge of {p} is thinking about it.', hard: 'A long one', mild: 'Not this year' },
  { title: 'Something with teeth', body: 'It has come up to {p} and is looking in. It is hungry, but it is also quite tired.', hard: 'It comes in', mild: 'It goes home' },
  { title: 'The rain is late', body: 'Everybody at {p} is standing very still, the way you do when you are pretending not to wait.', hard: 'Later still', mild: 'Tonight' },
  { title: 'A good year', body: 'There is more to eat at {p} than there are mouths. This can go one of two ways.', hard: 'Something else notices', mild: 'It goes on' },
];

/** Two kinds in one place. {a} is the commoner. Each answers the other with a trait. */
export const RIVALRIES: readonly { title: string; body: string; first: TraitName; second: TraitName }[] = [
  { title: 'The same small hill', body: 'At {p}, {a} have become better at hiding. This week {b} have become better at looking.', first: 'limbs', second: 'senses' },
  { title: 'An argument about a shell', body: '{a} grew a thicker one. {b} grew a stronger bite. Neither can remember who began it.', first: 'lifespan', second: 'temper' },
  { title: 'Safety in numbers', body: '{a} have started sleeping in a ring. {b} walk round and round the outside of it, counting.', first: 'sociality', second: 'senses' },
  { title: 'The quick and the many', body: 'At {p}, {b} have learned to run. {a} have learned to stand in the way.', first: 'sociality', second: 'limbs' },
];

/** A people making up its mind about itself. */
export const DISPUTES: readonly { title: string; body: string; trait: TraitName; high: string; low: string; more: string; less: string }[] = [
  { title: 'A question at the long table', body: 'The {n} cannot agree whether a child should be taught to win or to apologise.', trait: 'temper', high: 'To win', low: 'To apologise', more: 'fierce', less: 'mild' },
  { title: 'One door or two', body: 'A house is being built at {p}. Half of them want one large room. Half of them want a door that shuts.', trait: 'sociality', high: 'One room', low: 'A door', more: 'fond of company', less: 'fond of solitude' },
  { title: 'The slow way', body: 'There is a slow way to make bread and a quick way. The {n} have stopped speaking to each other about it.', trait: 'lifespan', high: 'The slow way', low: 'The quick way', more: 'long-lived', less: 'brief' },
  { title: 'Lamps', body: 'Somebody at {p} wants to put out the street lamps, so that they can see the sky.', trait: 'senses', high: 'Put them out', low: 'Leave them on', more: 'keen', less: 'dim' },
  { title: 'Idle hands', body: 'The {n} have made a tool that does the work of four hands. Now there is the question of the hands.', trait: 'limbs', high: 'Find them something', low: 'Let them rest', more: 'many-limbed', less: 'few-limbed' },
];

/** A new kind {a} leaves its parent {b} at {p}. {t} is what changed most. */
export const PARTINGS = [
  '{a} are no longer {b}. {t} Otherwise you would hardly know.',
  'At {p}, a few of {b} have stopped being {b}. Call them {a}. {t}',
  'Somebody at {p} had difficult children. {t} That makes them {a}, and not {b}.',
  '{t} Their parents were {b}. They are {a}, and will not be told.',
  'A cold night divides {p} in two. On the far side, {b} become {a}. {t}',
  '{a}: like {b}, but wrong. {t} It works.',
  'You look back at {p}, and some of {b} are {a}. {t} You missed the moment. There may not have been one.',
];
/** What the children do that their parents did not: less of the trait, then more. */
export const CHANGES: Record<TraitName, [string[], string[]]> = {
  limbs: [['They have given up a leg, and do not miss it.', 'They manage with less to trip over.'], ['They have an extra leg and are very proud of it.', 'They can hold on with one end and reach with the other.']],
  lifespan: [['They live faster and say less.', 'They are grown by noon.'], ['They are in no hurry at all.', 'They bury their young less often.']],
  sociality: [['They prefer their own company.', 'They sleep as far apart as the shore allows.'], ['They will not go anywhere alone.', 'They have begun to share, or at least to stand near.']],
  senses: [['They have stopped looking up.', 'They have closed their eyes for good, and find their way by the current.'], ['They hear you before you move.', 'They can tell one wave from another.']],
  temper: [['They back away first.', 'They let the others eat first, and live longer.'], ['They bite first.', 'They have found out what teeth are for.']],
};
export const ARRIVALS = [
  '{a} have reached {p}. It is not what they expected. They stay.',
  'The first {a} at {p}. The second arrive a little later, out of breath.',
  '{a} have crossed into {p}, and gone back, and crossed again with the others.',
  'A storm drops a few {a} on {p}. They look about, and begin.',
];
export const LEADERS = [
  '{a} are everywhere now, {p} most of all. They have the look of something that has never lost.',
  'You used to have to look for {a}. Now you have to look past them.',
  'This is, for the moment, the age of {a}. They have not been told about the moment.',
];
/** An old kind dies out. {k} is how many it left. */
export const ENDINGS = {
  heirs: ['The last of {a} was old, and alone, and not unhappy. They leave {k} behind them.', 'No more {a}. There is something of them in {k}, if you know where to look.',
    '{a} are gone. Nobody saw it happen, including {k} descended from them.'],
  none: ['The last of {a} was old, and alone, and not unhappy. Nothing came after them.', 'No more {a}. They were very good at one thing, and then it was not needed.',
    '{a} are gone. The shells will be here for a long time.'],
};
/** Two kinds in one place. {a} is the commoner. */
export const DUELS = [
  'At {p}, {a} have grown thicker shells. {b} have grown patient.',
  '{b} have learned to look like the sand at {p}. {a} have learned to distrust the sand.',
  '{a} follow {b} about at {p}, and eat what they drop. {b} have started dropping less.',
  '{b} at {p} run a little faster than last year. So do {a}. Nobody is any further ahead.',
  '{a} and {b} have divided {p} between them: one has the days and one has the nights.',
  '{b} at {p} taste terrible, and have turned bright yellow so that {a} remember it.',
];

/** Contamination at which they show that they feel it. */
export const NOTICED: readonly [number, string][] = [
  [20, 'One of them stops in the middle of what it is doing, and looks round. There is nobody there.'],
  [35, 'They have begun to leave a little food out, at night, for no one.'],
  [48, 'They have stopped asking each other whether somebody is there. They have begun to ask what you want.'],
];

/** First line of a world. After an ending it says what to do differently. */
export const OPENINGS = {
  first: 'Warm water, a little light, a wall of rock to keep the weather off. That should do.',
  worship: 'Another tide pool. They felt every hand you laid on them. This time, when they pick up a stone, let go.',
  garden: 'Another tide pool. The last one wanted for nothing, and nothing came of it. This time, let it rain.',
  extinction: 'Another tide pool. The last one is quiet all the way down. This time, watch the weather.',
  released: 'Another tide pool. The water is clean. You wash your hands first.',
};

/** While the player is still holding on. Seconds, and what the narrator says. */
export const HOLDING_ON: readonly [number, string][] = [
  [40, 'There is no hurry. They have a deadline. You do not.'],
  [100, 'You could keep one. They would never know. You would.'],
  [220, 'They have got up to put the kettle on. You find that you have waited for them to come back.'],
];
export const LAST_LIGHT = 'That was the last one. Nothing down there has changed.';

export const TEMPLE_LINES = [
  'They look up. All of them, at once. They will not look down again.',
  'The temple takes four hundred years. It is the most beautiful thing in the world, and it is about you.',
  'No one at the temple plays. There is a small, careful sign about it.',
];

export const NAMING_LINE = 'They are calling themselves the {n}. The maps are being redrawn in better handwriting.';

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

export interface DeskLine { at: number; text: string }

const byTrait = (v: number, low: string, mid: string, high: string) => (v <= -0.25 ? low : v >= 0.25 ? high : mid);

/** What the narrator sees through the window. Every line depends on who they turned out to be. `hands` is as many as are drawn. */
export function deskLines(t: Traits, hands: number, person: string, people: string, game: string | null, place: string): DeskLine[] {
  return [
    { at: 1, text: `This is ${person}, of the ${people}, in a rented room at ${place}. They open the editor.` },
    { at: 9, text: game ? `It is going to be called ${game}. You have heard that name before.` : 'It does not have a name yet. Yours did not, either.' },
    { at: 24, text: hands <= 3 ? 'One hand types. One holds the tea. They are unhurried, as if each key were the only one.'
      : hands <= 5 ? 'Two hands on the keys, one on the tea. The rent has been put where they cannot see it.'
        : `${NUMBERS[hands - 2]} hands on the keys, one on the tea, one holding the cat away from the tea.` },
    { at: 44, text: byTrait(t.lifespan,
      'They will live about four years. The deadline is Thursday. They are cheerful about both.',
      'There is a calendar on the wall. It is last year\'s. They like the picture.',
      'They have been meaning to start this for sixty years. There is a folder.') },
    { at: 66, text: byTrait(t.sociality,
      'The telephone has been put in a drawer, with a jumper on top of it.',
      'Somebody knocks to ask how it is going. "Fine," they say. It is going fine-ish.',
      'There are others in the room. All of them have a view on the jump height.') },
    { at: 88, text: byTrait(t.senses,
      'The screen is turned up as bright as it goes. They lean in until it is all there is.',
      'They lean back, squint, and move a tree one pixel to the left.',
      'They can hear that the fan is about to fail. They can hear the moth, too.') },
    { at: 110, text: byTrait(t.temper,
      'A bad review. They read it twice, and write back to say thank you.',
      'A bad review. They go for a walk around the table.',
      'A bad review. They have typed a reply. They have deleted it. They have typed it again.') },
    { at: 134, text: 'It is late. The other windows go out in ones and twos. This one does not.' },
    { at: 158, text: 'They laugh at something in the game. They were the one who put it there.' },
  ];
}

/** Codex texts, by id without the layer prefix. */
export const CODEX = [
  { id: 'pool.tide', title: 'The tide pool', text: 'A small world in twelve pieces. Everything in it is descended from one thing that copied itself badly. There is nothing here to buy with a growing number. There are three dials, and the rule that every touch leaves a fingerprint.' },
  { id: 'pool.middle', title: 'The middle of the dial', text: 'With no Pressure nothing needs to change, so nothing does. With too much, nothing lives long enough to. What you want happens in between, and the between is a hilltop. Nothing rests there by itself. Growth follows 4P(1 - P): full at the top, nothing at either foot.' },
  { id: 'pool.shapes', title: 'What the world rewards', text: 'Wet places favour limbs and cold places favour company. Warmth favours temper. Hardship favours keen eyes and short lives, and ease favours long ones. Nobody is told any of this.' },
  { id: 'pool.fingerprints', title: 'Fingerprints', text: 'From the epoch of Tools onward there is somebody to notice. A pip that rests on a species is felt as a kind of weather. Contamination does not wash out. If it stands at 60 once they have a word for you, they will have something better to do than make games.' },
  { id: 'pool.candidate', title: 'The Candidate', text: 'One of them picked up a stone and remembered it. Whoever they become, they will carry what you did to their ancestors: how many hands, how long a life, how fierce. You will meet them again from the other side.' },
  { id: 'pool.prayers', title: 'Prayers', text: 'They are not addressed to you exactly. You are where they land. An answer costs a great deal and helps a little. Reading them costs nothing.' },
  { id: 'pool.garden', title: 'The Garden', text: 'It is perfect. It will never do anything.' },
  { id: 'pool.temple', title: 'The temple', text: 'It has nine hundred steps, worn in the middle. The windows are arranged so that on one morning a year the light falls on an empty chair. In all that world there is not one frivolous object.' },
  { id: 'pool.desk', title: 'One lit window', text: 'It is an ordinary room. There is a cursor, a cup, and a letter about rent. You know what every one of those meters means, and there is nothing you can press.' },
  { id: 'pool.review', title: 'A copy, bought', text: 'Somewhere below, a developer has one more sale than they can account for. They have read the review eleven times.' },
  { id: 'pool.again', title: 'A family resemblance', text: 'You have made this one before. The hands are the same, and the way they put down a cup. You did not intend it. You wonder whether the one who made you intended it.' },
];

export const fill = (text: string, words: Record<string, string>) => {
  let out = text;
  for (const [k, v] of Object.entries(words)) out = out.replaceAll(`{${k}}`, v);
  return out[0]!.toUpperCase() + out.slice(1);
};
