/** Balance constants for the pool layer (design A.6). Rates are per second. */
export const POOL = {
  grid: { w: 32, h: 20 },
  biomes: 12,
  /** Weight of map position when clustering cells, so that biomes are mostly contiguous. */
  spatialWeight: 0.45,
  /** Shared cell edges needed before two biomes count as neighbours. */
  minBorder: 2,
  capCells: 53,
  refugeCap: 0.5,

  speciesCap: 24,
  /** Extinct branches remembered for the tree. */
  branchCap: 260,
  popRate: 0.2,
  fit: { heat: 1.2, moisture: 0.8, pressure: 0.5, pip: 0.06, trait: 0.05 },
  /** Fit lost everywhere as Pressure passes `from`, up to `loss` at 1. Nothing adapts to it. The refuge feels `refuge` of it. */
  hell: { from: 0.75, loss: 1.35, refuge: 0.9 },
  migration: 0.01,
  extinctBelow: 0.01,
  occupied: 0.04,
  speciation: 0.005,
  /** Speciation multiplier while fewer than `below` species live, so the first minutes are not empty. */
  earlySpeciation: { below: 5, factor: 6 },
  traitStep: 0.15,
  founderShare: 0.4,
  /** Living species also change: toward what their homes reward, plus a random walk (standard deviation per second). */
  drift: { rate: 0.0014, walk: 0.005 },
  adaptRate: 0.01,
  childAdapt: 0.3,
  /** Total population under which a species is shown as fading and can be spared. */
  fading: 0.06,
  graceAge: 30,

  dials: {
    /** Steady Season carries Pressure into the next world if it lies within `keep`. */
    pressure: { min: 0, max: 1, start: 0.58, keep: [0.3, 0.7] as [number, number] },
    mutation: { min: 0.5, max: 2, start: 1 },
    climate: { min: -0.3, max: 0.3, start: 0 },
    ease: 20,
    contamination: 28,
    /** Standard deviation of the Pressure walk per second. */
    walk: 0.007,
    /** The top of the parabola is not a resting place: Pressure moves away from 0.5 by this share of its distance per second, by epoch. */
    tilt: [0, 0.001, 0.003, 0.006, 0.008, 0.01, 0.011, 0.012, 0.012],
  },

  epochs: 10,
  omega: { threshold: 10, growth: 4, rate: 0.1, rateGrowth: 3.2 },
  /** Diversity counted for a world with a single species. */
  divFloor: 0.1,

  candidateEpoch: 5,
  languageEpoch: 6,
  deskEpoch: 9,

  contamination: { max: 100, pip: 0.04, worship: 60, offline: 55 },
  /** A Garden needs Pressure below `pressure` for `seconds`. */
  garden: { pressure: 0.06, seconds: 150 },
  /** A dial or a resting pip counts for more as there are more of them to feel it. By epoch. */
  noticing: [0.5, 0.5, 0.6, 0.9, 1.2, 1.7, 2.3, 2.7, 3],
  /** Care gained per pip per second. Inherited by children; multiplies the claim to be a Candidate. */
  care: 1 / 60,
  careCap: 5,

  miracles: {
    comet: { cost: 6, kill: 0.5, cap: 1.5, seconds: 60, pressure: 0.3 },
    bridge: { cost: 3, exchange: 0.05 },
    spare: { cost: 4, pop: 0.2 },
    dream: { cost: 8, step: 0.3 },
    answer: { cost: 15, omega: 0.05 },
  },
  prayer: { first: 12, min: 40, max: 65, open: 38 },
  noteEvery: [17, 30] as [number, number],
  /** Share of notes that report something that just happened, when there is something to report. */
  taleShare: 0.6,
  /** Small questions, one at a time. `first` and `every` in seconds; `open` is the time to answer. */
  cards: { first: 70, every: [50, 75] as [number, number], open: 32, weather: 0.08, trait: 0.1, rivals: 0.15, watch: 2, light: 1.5, care: 1, settlers: 0.08 },

  fossils: { base: 6, perEpoch: 3 },
  strata: { cost: 8, growth: 1.6, factor: 1.6 },
  lightTouch: { cost: 6, growth: 1.6, max: 4, factor: 0.8 },
  steadyCost: 3,
  lineageCost: 4,
  refugiaCost: 3,
  /** `speed` must be a whole number: the world advances in whole seconds. */
  deepTime: { cost: 5, speed: 3 },
  archive: { species: 4, strata: 1.25 },
  observer: { pip: 0.5 },

  scenes: { extinct: 10, temple: 16, descent: 12, look: 9, away: 20, fade: 12, skipped: 0.5 },
  desk: {
    seconds: 180, speed: 4,
    /** Share of a finished studio's lasting upgrades the simulated developer starts with. Automations are complete. */
    practice: 0.5,
    copy: { hold: 10, cost: 2, reviewMax: 160, warn: 45, cash: 400, peakShare: 0.25 },
    /** Limbs trait from which the developer has one and two extra pips. */
    pipLimbs: [0.3, 0.7],
    /** Pause before typing a title they should not know. */
    hesitation: 6,
  },
};
