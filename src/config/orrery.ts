/** Balance constants for the orrery layer. Design Appendix A.4 unless a comment says otherwise. */

export interface BodyDef {
  name: string;
  /** For narrow columns. */
  short: string;
  /** Used in sentences: "{the} has stopped answering". */
  the: string;
  richness: number;
  /** Light-lag weight, also the travel time of a pip in seconds. */
  lag: number;
  /** Orbit period in seconds. Luna's is around Earth and only for show: its launch angle is Earth's. */
  period: number;
  opensAt: number;
  /** Orbital angle at the start of a run, radians. */
  phase: number;
  /** Seconds from launch to arrival at the Sun. */
  flight: number;
}

export const BODIES: readonly BodyDef[] = [
  { name: 'Luna', short: 'Luna', the: 'Luna', richness: 1, lag: 0, period: 20, opensAt: 0, phase: 0.4, flight: 5 },
  { name: 'Mercury', short: 'Mercury', the: 'Mercury', richness: 3, lag: 0.3, period: 30, opensAt: 0, phase: 2.1, flight: 3 },
  { name: 'Venus', short: 'Venus', the: 'Venus', richness: 2, lag: 0.2, period: 55, opensAt: 0, phase: 4.0, flight: 4 },
  { name: 'Mars', short: 'Mars', the: 'Mars', richness: 1.5, lag: 0.5, period: 130, opensAt: 1, phase: 5.4, flight: 6 },
  { name: 'The Belt', short: 'Belt', the: 'the Belt', richness: 6, lag: 2, period: 240, opensAt: 2, phase: 1.2, flight: 7 },
  { name: "Jupiter's moons", short: 'Jupiter', the: "Jupiter's moons", richness: 8, lag: 4, period: 420, opensAt: 3, phase: 3.3, flight: 9 },
  { name: "Saturn's rings", short: 'Saturn', the: "Saturn's rings", richness: 12, lag: 8, period: 650, opensAt: 4, phase: 0.2, flight: 11 },
  { name: 'The Kuiper Reach', short: 'Kuiper', the: 'the Kuiper Reach', richness: 20, lag: 15, period: 1100, opensAt: 5, phase: 4.7, flight: 14 },
];
export const EARTH_ORBIT = { period: 85, phase: 1.6 };
export const LUNA = 0, MERCURY = 1, VENUS = 2, MARS = 3, BELT = 4, JUPITER = 5, SATURN = 6, KUIPER = 7;

export const ORRERY = {
  shells: 12,
  baseOutput: 0.22,
  industryPerShell: 3.2,
  costPerShell: 3,
  digger: { base: 10, perIndex: 0.2, growth: 1.12, energy: 1 },
  collector: { base: 20, growth: 1.1, energy: 3 },
  baseEnergy: 5,
  startMass: 120,
  shell: { base: 600, growth: 5, early: [0.4, 0.5] },

  /** Rate multiplier from a puck weight w is floor + slope * w; 1 at a weight of 1/3. */
  puck: { start: [0.4, 0.35, 0.25] as [number, number, number], floor: 0.5, slope: 1.5 },
  lagBase: 2,
  /** Spacing of the commands sent while the puck is dragged. */
  commandInterval: 0.25,

  /** The gate turns against the orbits, so that no body stays out of its reach for long. */
  window: { range: 0.3, gatePeriod: 90, gatePhase: 0.9, bright: 1.15 },
  buffer: { seconds: 40, overflow: 0.8, minLaunch: 0.05, clerkMin: 0.25 },
  convoy: { seconds: 2, perBody: 0.04 },

  dissent: {
    perLag: 0.0014,
    /** Seconds after which the distant minds pull twice as hard as at the start of the run. */
    habit: 1500,
    decay: 0.03, max: 100, pipOnBind: 0.1,
    /** Share of a body's lag contribution left by each pip posted on it. */
    pipOnBody: 0.6,
    /** Choir counts each body alone, so each fills faster. */
    choirGain: 3, choirDecay: 0.015, choirLimit: 3,
    /** A petition is sent again only after Dissent has fallen this far below its mark. */
    rearm: 45,
  },
  pipYield: 0.1,
  bodyPips: 2,

  petitions: [25, 50, 75],
  petitionSeconds: 30,
  grant: { dissent: -40, yield: 0.4 },
  envoy: { dissent: -20, seconds: 60 },
  refuse: { dissent: 5, yield: 1.3, seconds: 60 },

  /** Launches full buffers at whatever window there is. Superseded by Window Clerk. */
  timer: { cost: 400, fromShell: 1 },
  /** Presses Build by itself. Superseded by Seed Pattern. */
  foreman: { cost: 4000, fromShell: 2, seconds: 10 },
  /** Most purchases made by one press of Build. */
  buildLimit: 60,
  /** `hold` can be set by hand from this many shells on. */
  holdFrom: 2,

  payoutPerShell: 2.5,
  /** Design 4.9 rule 1: enough for one Relay Protocol or two automations. */
  payoutMin: 4,
  /** Shells needed before the voluntary reset is offered. */
  recompileFrom: 3,

  industry: { base: 8, growth: 1.5, effect: 1.85 },
  relay: { base: 4, growth: 1.5, effect: 0.5 },
  automation: { clerk: 2, seed: 2, embassy: 3, skeleton: 6 },
  /** Largest share of the next shell's cost that Seed Pattern spends on one purchase. */
  seedShare: 0.25,
  seedBuysPerSecond: 8,

  earth: { atShell: 7, windowCost: 1.1 },

  rosette: { gateSpeed: 2, range: 0.6 },
  /** Offered only from the second run on; the first run is a Lattice at full price. */
  lattice: { shellCost: 0.85 },
  lens: { collector: 6, digger: 3, yield: 1.6 },
  hermit: { yield: 4.5, dissent: 0.25, lateFrom: 8, lateCost: 1.5 },

  events: { first: 50, min: 50, max: 80 },
  comet: { seconds: 60, timeout: 25 },
  flare: { seconds: 20, launch: 2 },
  jupiterDissent: -10,
  radio: { seconds: 60 },

  /** Red Giant variation: seconds at which each inner body is lost. */
  redGiant: [{ body: MERCURY, at: 240 }, { body: VENUS, at: 420 }, { body: LUNA, at: 600 }],

  temper: { launch: 0.2, dissent: 0.15 },
  longLag: 2,
  offlineDissent: 85,

  secessionSeconds: 14,
  seedshipSeconds: 30,
  skippedSceneSeconds: 2,
} as const;

/** `rule` is what changes, `consequence` is what it means for the player. */
export const ARCHITECTURES = [
  {
    id: 'lattice', name: 'Lattice', rule: 'Every shell costs 15% less. Nothing else changes.',
    consequence: 'The quick, familiar way. Dissent comes as it always does.',
  },
  {
    id: 'rosette', name: 'Rosette', rule: 'The gate turns twice as fast. Launch windows run from x0.4 to x1.6.',
    consequence: 'Launches decide this run. A badly timed one throws half of it away.',
  },
  {
    id: 'choir', name: 'Choir', rule: 'Every body keeps its own Dissent and leaves alone at 100. The run ends when three have left.',
    consequence: 'We can afford to lose two bodies. Pips have to go where the trouble is.',
  },
  {
    id: 'lens', name: 'Lens', rule: 'Diggers dig x1.6 and need 3 E each. Collectors give 6 E.',
    consequence: 'Fewer, hungrier machines. Less Dissent per ton, and Gather matters more than Dig.',
  },
  {
    id: 'hermit', name: 'Hermit', rule: 'Nothing beyond Mars opens. The inner bodies yield x4.5. The last four shells cost half as much again.',
    consequence: 'Almost no Dissent and no light-lag. It is quiet, and it gets slow at the end.',
  },
] as const;
export type ArchId = (typeof ARCHITECTURES)[number]['id'];
