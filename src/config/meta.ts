export const TICK = 0.1;
export const START_PIPS = 3;

/** Shared attention upgrades (design 2.2). Each grants one pip. */
export const PIP_UPGRADES = [
  { id: 'pip.4', name: 'Fourth pip', currency: 'lessons', cost: 5, after: null },
  { id: 'pip.5', name: 'Fifth pip', currency: 'lessons', cost: 30, after: 'pip.4' },
  { id: 'pip.6', name: 'Sixth pip', currency: 'precepts', cost: 10, after: null },
  { id: 'pip.7', name: 'Seventh pip', currency: 'perspective', cost: 15, after: null },
  { id: 'pip.8', name: 'Eighth pip', currency: 'perspective', cost: 40, after: 'pip.7' },
] as const;

/** From this reset of the same design layer onward, each reset grants a free primary level. */
export const PITY_RESET = 4;

export const LOG_CAP = 200;
export const RUN_RECORD_CAP = 200;
export const GHOST_CAP = 24;
export const GHOSTS_KEPT_ON_META = 12;
/** `legacy.facts` keys carried into the next loop as `meta.inherited`. */
export const INHERITED_FACTS = { person: 'pool.person', people: 'pool.people', species: 'pool.species', review: 'pool.review' };
export const DECISION_CAP = 4;

export const OFFLINE = {
  capSeconds: 8 * 3600,
  fineStep: 1,
  coarseStep: 5,
  coarseAfter: 3600,
  /** Step used once the compute budget is exhausted. */
  budgetStep: 10,
  budgetMs: 2000,
  bankCap: 2 * 3600,
  bankSpeed: 3,
  /** Frame gaps longer than this go through the offline path. */
  gapSeconds: 5,
  /** Absences shorter than this produce no report. */
  reportAfter: 60,
};

export const ACHIEVEMENT_BONUS = 0.01;
export const CHALLENGE_BONUS = 0.1;

export const REGARD = {
  base: 10,
  perConcord: 2,
  perVariation: 3,
  perStrongTrait: 5,
  strongTrait: 0.6,
  perChallenge: 2,
  perConstant: 2,
  lookBack: 60,
  variationCost: 3,
  muscleMemory: { base: 4, growth: 1.6, max: 4 },
  moreRoom: { base: 12, growth: 2, max: 4 },
  quickStudy: { base: 8, growth: 2, max: 3, speed: 1.25 },
  archives: 6,
  kindness: { cost: 6, seconds: 60 },
  constants: { cost: 15, step: 0.25 },
};

/** A sociality of at least this grants one pip. */
export const SOCIAL_PIP_THRESHOLD = 0.5;

export const VARIATIONS = [
  { id: 'two-desks', layer: 1, name: 'Two Desks', rule: 'A second developer works on your game with a different idea of quality.' },
  { id: 'model-buyers', layer: 2, name: 'The Buyers Are Models', rule: 'Reputation moves toward 1.5 - Q. A hidden tenth of real players pays x8 for Q above 0.95.' },
  { id: 'winter', layer: 3, name: 'Winter', rule: 'Rigs that are too cold stop working. The target is 60-80 degrees with outside at -20.' },
  { id: 'you-are-the-model', layer: 4, name: 'You Are the Model', rule: 'You are the puck. Gain capability while keeping their reading of drift below 40.' },
  { id: 'prior-art', layer: 5, name: 'Prior Art', rule: 'Half the web is already filled by another power with bad doors.' },
  { id: 'red-giant', layer: 6, name: 'Red Giant', rule: 'The Sun expands. Inner bodies are lost at 4, 7 and 10 minutes.' },
  { id: 'silence', layer: 7, name: 'Silence', rule: 'No rivals. Every opponent is a fork you made this run.' },
  { id: 'observer-effect', layer: 8, name: 'Observer Effect', rule: 'The world advances only where pips are placed.' },
] as const;

/** `harder` is the direction that pays Regard. */
export const CONSTANTS = [
  { id: 'floodT', name: 'Flood time', harder: -1 },
  { id: 'ceiling', name: 'Ceiling base', harder: -1 },
  { id: 'lag', name: 'Light lag', harder: 1 },
  { id: 'yield', name: 'Star yield', harder: -1 },
] as const;
