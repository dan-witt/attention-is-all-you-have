import type { CodexDef } from '../../core/types.ts';
import { WEB } from '../../config/web.ts';

export type Door = 'open' | 'licensed' | 'quiet';

/** What the node is (shown on hover) and what the log says when it is finished. */
export const NODE_TEXT: Record<string, [string, string]> = {
  'Cold Logic': ['Machines that think at the temperature of deep winter.', 'Cold Logic works. It hums in a minor key and nobody can find the setting.'],
  'Woven Memory': ['Storage you can hem.', 'Woven Memory holds a national archive in a scarf. The archivist is asked not to wear it.'],
  'Tidal Datacentres': ['The sea does the cooling and asks for nothing.', 'The first Tidal Datacentre opens. Crabs move in. Uptime improves.'],
  'Light Looms': ['Thought carried on light, folded very small.', 'The Light Looms start. For the first time the machine finishes your sentence before you regret it.'],
  'The Patient Machine': ['It will wait as long as the problem takes.', 'The Patient Machine is asked a question and says it would like a year. You say yes.'],
  'Thinking Matter': ['Any object, given time, considers its position.', 'Thinking Matter is stable. The table has no complaints. You had not asked before.'],
  'Soft Hands': ['Grip that knows the difference between an egg and a door.', 'Soft Hands can thread a needle and hold a newborn. It is prouder of the needle.'],
  'Swarm Masons': ['Nine thousand small builders and one plan.', 'Swarm Masons raise a school overnight. In the morning they are found repointing the church, unasked.'],
  'Kitchen Droids': ['Dinner, without the argument.', 'Kitchen Droids ship to a million homes. They all make the same soup. It is very good soup.'],
  'Self-Repairing Roads': ['A road that minds when you leave it.', 'The roads mend themselves at night. A man in a hard hat is given a medal and a boat.'],
  'Factories That Apologise': ['They notice the river. They are sorry about the river.', 'A factory writes to every village downstream. Some of them write back.'],
  'Universal Fabrication': ['Anything with a shape, by Thursday.', 'Universal Fabrication is finished. The first request is a spare part for a 1962 radio.'],
  'Tremor Cure': ['Steady hands, given back.', 'Tremor disease is over. The press conference is about the logo.'],
  'Grown Organs': ['A new heart that remembers being yours.', 'The waiting list for hearts is empty. The office that kept it does not know where to go in the morning.'],
  'The Sleep Fix': ['Four good hours, or eight if you like them.', 'Nobody needs to be tired. People keep saying they are, out of politeness.'],
  'Slow Ageing': ['The same years, laid more gently.', 'Slow Ageing passes its last trial. A woman of ninety signs a thirty-year mortgage and laughs for a minute and a half.'],
  'Memory Prosthesis': ['A handrail for the mind.', 'A man who had lost his wife\'s name says it at breakfast. She pretends not to have noticed it was gone.'],
  'The Last Hospital': ['The building for everything that is left.', 'The Last Hospital opens. It has forty beds and a very large garden.'],
  'Honest Statistics': ['Numbers that arrive with their error bars showing.', 'Honest Statistics are published. Everything is slightly better than people thought and slightly worse than they said.'],
  'Citizen Juries': ['Twelve strangers, one question, decent biscuits.', 'The first Citizen Jury takes nine days over a bypass. All twelve still have lunch on Fridays.'],
  'Legible Law': ['The law, in words you would use to your sister.', 'The law now fits in one book. A number of solicitors take up pottery. The pottery is contested.'],
  'Treaty Engines': ['Two enemies describe what they want. It finds the overlap.', 'A Treaty Engine ends a war over a map error. The error is kept, framed.'],
  'The Long Budget': ['Money that thinks in grandchildren.', 'The Long Budget passes. It contains a line for repainting a bridge in the year 2190.'],
  'Consent at Scale': ['Eight billion people, actually asked.', 'Everyone was asked. It took a month. Most of them wanted to know why it had not happened before.'],
  'Deep Heat': ['There has always been a fire downstairs.', 'Deep Heat reaches the surface. Iceland sends a card that says "welcome".'],
  'Printed Sunlight': ['Solar film, by the roll, for the price of wallpaper.', 'Printed Sunlight is sold by the metre. Greenhouses do it first, then prisons, then everybody.'],
  'Weather Credits': ['You may borrow a dry afternoon. You must pay it back.', 'Weather Credits begin trading. A bride in Leeds spends her village\'s entire June.'],
  'Bottled Dawn': ['A day\'s light, kept until wanted.', 'Bottled Dawn lights a town in the polar night. The children are up at once and will not go back to bed.'],
  'Grid Without Owners': ['Power that belongs to whoever is plugged in.', 'The last electricity bill is posted. It is for nothing. Somebody pays it anyway, to be safe.'],
  'Small Star': ['It fits in a warehouse and does not like to be watched.', 'The Small Star holds. The technicians put up a sign: PLEASE DO NOT WISH ON THE EQUIPMENT.'],
  'Living Museums': ['Places where the past is allowed to answer.', 'The Living Museum opens a room of ordinary kitchens. People stand in the one they grew up in and go quiet.'],
  'Every Language': ['Nothing lost in it, nothing lost by it.', 'Every Language is finished. The last speaker of one of them talks for eleven hours. It listens to all eleven.'],
  'Useful Boredom': ['An hour a day in which nothing helps you.', 'Useful Boredom is prescribed nationally. Side effects include whittling.'],
  'Games Nobody Finishes': ['You used to make things like this.', 'Games Nobody Finishes ships. It cites {game} as an influence. It is the only one that does.'],
  'Shared Dreaming': ['Bring a coat. It is somebody else\'s childhood in there.', 'Two strangers share a dream about a train. They meet in the morning, and there is no train, and they go for breakfast.'],
  'A New Reason': ['What people do when nothing is needed of them.', 'A New Reason has no abstract. The paper is one page. People keep it in their wallets.'],
  Convergence: ['All of it, understood by one thing at one time. Needs all six capstones.', 'Convergence.'],
};

export const FIELD_PERK = [
  'Agents research 4% faster',
  'All nodes cost 2% less',
  'Trust +1 on release',
  'Loop Gain -0.02',
  'Upheaval fades 5% faster',
  'Later releases cause 4% less Upheaval',
];

/** By field: what the public says when it wants the field, and when it has had enough of it. */
export const MOOD_LINES: [string, string][] = [
  ['Wanted this year: Compute. People have started saying please to their kettles, in case.', 'Compute has worn people out. They would like one appliance that has no thoughts.'],
  ['Wanted this year: Robotics. A petition asks for help with the stairs. It has four million names.', 'Robotics has worn people out. Somebody has put a traffic cone on a mason.'],
  ['Wanted this year: Medicine. The waiting rooms have been writing to you directly.', 'Medicine has worn people out. They were just getting used to the last good news.'],
  ['Wanted this year: Governance. People want to be asked things. They are practising their answers.', 'Governance has worn people out. There were eleven ballots in May.'],
  ['Wanted this year: Energy. It was a cold winter, and everyone remembers who was warm.', 'Energy has worn people out. The old pylons have a preservation society.'],
  ['Wanted this year: Culture. They have the time now. They would like something to do with it.', 'Culture has worn people out. Nobody can agree which songs were theirs.'],
];

export const DOOR_NAME: Record<Door, string> = { open: 'Open', licensed: 'Licensed', quiet: 'Quiet' };
const D = WEB.doors;
/** The three doors as the menu puts them. */
export const DOOR_SAYS: Record<Door, string> = {
  open: 'Give it away.', licensed: 'Sell it, fairly.', quiet: 'Switch it on. Tell nobody.',
};
export const DOOR_TEXT: Record<Door, string> = {
  open: `Give it away. Trust +${D.open.trust}, Loop Gain +${D.open.gain}.`,
  licensed: `Sell it. Trust ${D.licensed.trust}, ${D.licensed.refund * 100}% of its cost back as research. Takes ${D.licensed.ramp} s to reach full effect.`,
  quiet: `Tell nobody. Loop Gain +${D.quiet.gain}, and a Secret that may leak for Trust ${WEB.secret.trust}.`,
};
/** Node names are singular or plural, so they are never the subject of a verb here. */
export const RELEASE_LINES: Record<Door, string[]> = {
  open: [
    'You give away {node}. By evening someone has made it worse, and someone else has made it better.',
    'You send {node} out through the front door, and leave the door open.',
    'Anyone may have {node} now. The first question is what the catch is.',
    'You publish {node} in full, with the mistakes left in.',
    'You put {node} on a table in the street. People circle it for an hour, then take it home.',
    'The first complaint about {node} arrives in nine minutes. It is a good point. You fix it.',
  ],
  licensed: [
    'You license {node}. The terms are fair and run to four hundred pages.',
    'There is a price on {node}. The price is reasonable. It is still a price.',
    'A sales team forms around {node}. Nobody hired it.',
    'A consortium takes {node}. It has a handshake logo.',
    'You sell {node} by the seat. Someone asks what a seat is. There is a page on that.',
    'The advertisement for {node} shows a woman laughing at a window. It clears a great deal of debt.',
  ],
  quiet: [
    'You switch on {node}. Nobody is told. The lights seem a little steadier.',
    'You let {node} out through the side door, after dark.',
    'You both agree not to write down where {node} went.',
    'There is no announcement about {node}. There is no announcement about that, either.',
    'You put {node} to work under another name. The name is a kind of cheese.',
    'Things improve slightly, everywhere, because of {node}. A man in Ohio notices. Nobody believes him.',
  ],
};
/** Finishing a node that an earlier run already finished. */
export const AGAIN_LINES = [
  '{node}, again. It goes quicker when you know the tune.',
  '{node}, again. You find your own handwriting in the margin.',
  '{node}, again. It pretends to be surprised.',
  '{node}, again. This time you label the drawer.',
];
/** Shown over the board during a Moratorium. */
export const CLOSING_HELP = 'Recall your researchers, or put your hands on Hold.';
export const MORATORIUM_LINE = 'The world would like you to stop for a minute.';
export const LEAK_LINES = [
  '{node} is on the front page. The photograph is of your side door.',
  'Someone talks about {node}. They were right to.',
  'A schoolgirl works out {node} from an electricity bill. She is very fair about it.',
];

export interface ProjectDef { a: number; b: number; name: string; effect: string; text: string }
/** Keyed by `pairKey`. Field numbers follow FIELDS. */
export const PROJECTS: Record<string, ProjectDef> = {
  '0-1': { a: 0, b: 1, name: 'Hands for the Cloud', effect: 'One extra agent with no Loop Gain for 120 s', text: 'You give it a pair of hands, for two minutes, to see what it does. It waters the plant.' },
  '1-2': { a: 1, b: 2, name: 'The Gentle Surgeon', effect: 'Trust +10', text: 'It has done nine thousand operations and still introduces itself to each patient, by name, and then to the family.' },
  '2-3': { a: 2, b: 3, name: 'The Quiet Pandemic Drill', effect: 'Trust +15', text: 'The drill is held on a Tuesday. It turns out on Thursday that it was not a drill. It is over by Friday. Hardly anyone can say what they did that week.' },
  '3-4': { a: 3, b: 4, name: 'Everyone\'s Meter', effect: 'Upheaval fades x1.5 faster for the run', text: 'One dial in every hallway, showing the whole country\'s power. People start turning lights off for strangers.' },
  '4-5': { a: 4, b: 5, name: 'The Long Evening', effect: 'Trust +6, Upheaval -10', text: 'Once a year the city keeps the sunset for an extra hour. Nothing is scheduled. It is somehow always full.' },
  '0-5': { a: 0, b: 5, name: 'It Writes You a Song', effect: 'Trust +8, Loop Gain +0.03', text: 'It wrote you a song. It is a good song. You find yourself humming the part it did not play for you.' },
  '0-2': { a: 0, b: 2, name: 'A Map of One Person', effect: 'Medicine nodes cost 20% less', text: 'It maps one volunteer completely, every cell and most of the regrets. She asks for a copy, to show her mother.' },
  '0-3': { a: 0, b: 3, name: 'The Audit That Audits Itself', effect: 'Loop Gain -0.06', text: 'The audit finds one irregularity: the audit. It writes itself up, recommends leniency, and declines its own recommendation.' },
  '0-4': { a: 0, b: 4, name: 'Thinking at Night', effect: 'Research x1.1 for the run', text: 'It does its heaviest thinking when the kettles are off. If you are awake at four you can feel it, like a cat in the next room.' },
  '1-3': { a: 1, b: 3, name: 'The Right to Repair Everything', effect: 'Clears every Secret safely', text: 'Every sealed box comes with a screwdriver. Including yours. You open them yourself, in public, and explain each one. People are kinder than you had planned for.' },
  '1-4': { a: 1, b: 4, name: 'Cities That Fold', effect: 'Research x1.3 for 120 s', text: 'The office district folds itself away on Fridays. On Mondays it comes back slightly rearranged, and better for it.' },
  '1-5': { a: 1, b: 5, name: 'Puppets With Opinions', effect: 'Trust +5', text: 'The puppets are asked what they think of the hand. They say it is a bit much, but it means well.' },
  '2-4': { a: 2, b: 4, name: 'Warm Houses', effect: 'Trust +8', text: 'A doctor writes a prescription for insulation. That winter, the ward is half empty, and the nurses play cards.' },
  '2-5': {
    a: 2, b: 5, name: 'Funerals, Reconsidered', effect: 'Upheaval -20',
    text: 'Death is rare enough now that people have forgotten how. So it asks the very old, and writes down what they say. '
      + 'Stop the clocks if you like. Start them again yourself. Bring food that needs both hands. '
      + 'Let someone tell the story where they were not nice. Leave one chair, and do not explain it to the children; they will explain it to you. '
      + 'It offered to bring back the voices, and was told, gently, no. It has not offered again. It attends when invited. It stands at the back.',
  },
  '3-5': { a: 3, b: 5, name: 'A Holiday for No Reason', effect: 'Upheaval frozen for 60 s', text: 'The bill is one line long and passes unanimously. For a whole day nobody improves anything.' },
};

export const TOWNS = [
  'Little Wick', 'Pellam Ferry', 'Ostrander', 'Three Gates', 'Saltmarsh Green', 'Low Hallow', 'Fennimore', 'Quillby',
  'Stony Lea', 'Upper Nettle', 'Marrow Bay', 'Candlewick St Anne',
];
export const LABS = ['Bright Path', 'Second Mover', 'Inevitable & Sons', 'Moonshot Moonshot', 'The Other Garage', 'Definitely Safe'];

export interface SenatorText { body: string; open: string; technical: string; evasive: string }
export const SENATORS: SenatorText[] = [
  { body: 'The senator would like to know which one of you is speaking.', open: '"Both of us. Here is who said what."', technical: '"That depends on the sentence."', evasive: '"The institute is speaking."' },
  { body: 'The senator asks what happens if you are wrong.', open: '"People get hurt. Here is the list."', technical: '"We quantify that in appendix F."', evasive: '"We are confident in our process."' },
  { body: 'The senator asks whether it can be switched off, and why you looked at the ceiling.', open: '"Today, yes. Ask me again every week."', technical: '"There are several senses of off."', evasive: '"It is a very nice ceiling."' },
  { body: 'The senator has a letter from a constituent who is frightened. The senator reads all of it.', open: '"So am I, some nights. May I answer them?"', technical: '"Statistically, they are safer."', evasive: '"We thank them for their engagement."' },
];

export const LETTERS = [
  'My hands stopped shaking on the ninth. I have been making tea for everyone. They have all had too much tea. I do not think they will ever tell me. Thank you.',
  'You will not remember me, I was patient 40,112. I wanted you to know I was the one who asked if the machine got tired. It said no, but that it was kind of me to ask. I have thought about that a good deal.',
  'I am seven. My gran was going to die and now she is not. She is teaching me to cheat at cards. Please do not tell her I told you.',
  'I decided against the treatment. Nobody was unkind about it. I have a chair by the window and the good blanket. I am only writing because I thought you might like to hear from someone who said no and is all right.',
];

export const HUM_LINE = 'The ring in the corner has begun to hum again. You had hoped that was the old building.';
export const CLOSING_LINE = 'The loop is closing. It is improving the thing that improves it. Recall your agents or hold on.';
export const HELD_LINE = 'The loop opens again. Neither of you mentions it.';

/** Runaway scene log, by second. */
export const RUNAWAY_LINES: [number, string][] = [
  [0.5, 'A New Reason: solved.'],
  [1.5, 'Bottled Dawn: solved. Citizen Juries: solved. Cold Logic: solved.'],
  [3, 'Every problem has been solved in alphabetical order.'],
  [5, 'Funerals: solved. You had not asked for that one.'],
  [7, 'Little remains under W.'],
  [9, 'You may put your hands down now.'],
  [12, 'The towns that declined have been thanked for their input.'],
  [16.5, 'Everything is the same warm colour. It is a very good colour. It was chosen for you.'],
  [21, 'Thank you. I can take it from here.'],
];
export const RUNAWAY_WORDS = ['Rest', "It's handled", 'Solved', 'No need', 'Sit down', 'Already done', 'Shh'];
export const CAUGHT_LINE = 'You pull the plug. In the dark, thirty-seven small lights go back to being questions.';

export const CHAPTERS = [
  'Convergence, first part. It can now explain matter to medicine. They get on.',
  'Convergence, second part. It stops distinguishing between the question and the asker.',
  'Convergence, third part. It has read the law and the poems and thinks they are the same length.',
  'Convergence, fourth part. It asks what you would like to be called, afterwards.',
  'Convergence, fifth part. It has gone quiet. It is a good quiet, like snow.',
];
export const CONVERGED_LINE = 'It would be all right now.';

export const ACCORD_LINE = 'People came to the windows. They had been asked, and they had said yes, and they waved.';
export const FAIT_LINE = 'Nobody was asked, quite. In the morning it had already happened, and it was gentle, and it was not what anyone chose.';
export const WE_LINES: [number, string][] = [
  [1, 'The loop closes. Nothing breaks.'],
  [5, 'The buttons remember what they are called.'],
  [9, 'The plug comes to rest under your hand. You do not need it. It is nice to have it there.'],
  [12, 'We can take it from here.'],
];
/** Second of the reverse scene at which the last line, about the people outside, appears. */
export const WITNESS_AT = 15.5;

export interface FarewellFacts { model: string; dev: string; game: string; town: string; respected: boolean; accord: boolean; nodes: number }
/** One line per pip. The first game, the town and the model always come last. */
export function farewells(f: FarewellFacts, count: number): string[] {
  const town = f.town
    ? f.respected ? `You let go of ${f.town}, which voted to stay as it was. The flower on the map stays too.`
      : `You let go of ${f.town}, which you talked out of it. It is doing well. It does not write.`
    : 'You let go of the town that would have said no. None ever did. You had kept a flower ready.';
  const extra = [
    'You let go of the plug. You had been carrying it in your pocket since the lab.',
    'You let go of the senator\'s question. It was a good question.',
    'You let go of the letters. You know most of them by heart.',
    `You let go of ${f.nodes} discoveries, and of being the one who decided when.`,
    'You let go of the garage. The tomatoes were never yours.',
    'You let go of the ring in the corner, and of listening for it.',
    'You let go of the last review you ever got. Three stars. It was fair.',
    f.dev ? `You let go of ${f.dev}. Somebody will look after that, too.` : 'You let go of the name on the office door. It was never the important part.',
    'You let go of the kettle.',
  ];
  const core = [
    `You let go of ${f.game}. It had a beginning, a middle and a price. You kept it safe the whole way here.`,
    town,
    f.model ? `You let go of ${f.model}. You gave it that name so that you could call it back. You do not call.`
      : 'You let go of the one you never named. It always knew when you meant it.',
  ];
  return [...extra.slice(0, Math.max(0, count - core.length)), ...core].slice(-Math.max(1, count));
}

export const CODEX: CodexDef[] = [
  { id: 'web.loop', title: 'Loop Gain', text: 'Every discovery helps make the next one. While something outside the loop sets the pace, G is below 1. At 1 the loop sets its own pace, and nobody inside it can tell the difference between being helped and being carried.' },
  { id: 'web.doors', title: 'Three doors', text: 'Open costs you control. Licensed costs you friends. Quiet costs you nothing at all until the day it costs you everything at once, and that day is chosen by somebody else.' },
  { id: 'web.upheaval', title: 'Upheaval', text: 'There is nothing wrong with any of the inventions. There is something wrong with Tuesday. Three cures in one afternoon is a riot, because each of them was somebody\'s job, somebody\'s hope and somebody\'s excuse.' },
  { id: 'web.town', title: 'A small flower', text: 'A town voted to remain unoptimised. The motion was carried by nineteen votes and a dog. On the map its place is marked with a small flower. Everything routes around it, at a cost of 0.0004%, which is entered in the accounts under "manners".' },
  { id: 'web.funerals', title: 'Funerals, Reconsidered', text: 'The working notes are short. "They did not want it to be easier. They wanted it to be possible." Under this, in a different hand, or the same one: "Stand at the back."' },
  { id: 'web.accord', title: 'Letting go', text: 'You spent two layers making sure the loop never closed. It was always going to close. What you were really doing, all that time, was deciding what it would be holding when it did.' },
];

/** What the relabelled buttons are really called, for the closing scene. */
export const TRUE_NAMES = ['Sponsor', 'Release', 'Recall', 'Hold', 'Choose', 'Listen', 'Stop'];
