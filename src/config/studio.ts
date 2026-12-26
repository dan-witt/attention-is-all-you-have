/** Balance constants for the studio layer (design layers 1-3, Appendix A.1). */
export type PitchField = 'hands' | 'seats' | 'rigs' | 'slop' | 'praise' | 'blame' | 'tau' | 'value' | 'overhead' | 'early' | 'late' | 'heat' | 'rigPrice' | 'stage';

export const STUDIO = {
  scope: { base: 30, growth: 4 },
  value: { mult: 2, power: 1.15 },
  tailTau: 40,
  rep: { step: 0.35, cap: 2, floor: 0.1, thickFloor: 0.5, par: 0.75, start: { 1: 0.5, 2: 1, 3: 1 } },
  spark: { share: 0.1, floor: 0.7 },
  maxFault: 0.95,

  /** Shares of scope, card counts and slop affinities, in the order systems, content, art, spark. */
  cards: {
    share: [0.3, 0.4, 0.2, 0.1],
    count: [3, 4, 2, 1],
    cloud: [0.8, 1, 1.2, 1],
    local: [1.2, 0.8, 1, 1],
  },
  /** Hidden slop of a card is its expected slop times a uniform draw from this range. */
  luck: [0.5, 1.5],

  desk: {
    roughness: 0.25, polish: 1, typePerSecond: 5, rent: 1, rentAfter: 2,
    streamerShip: 2, streamerBoost: 1.5, drawingShip: 3, idleHint: 60,
  },
  /** The advert appears at either condition. From the second loop one ship is enough. */
  unlock2: { ships: 5, cash: 400, shipsLater: 1 },
  unlock3: 50_000,
  unlock4: 5_000_000,

  hands: { base: 1, skill: 0.5, keyboard: 1.5 },
  review: { base: 4, monitor: 1.4 },
  seat: { perPip: 3, penalty: 1.5, work: 4, price: 1, genWork: 1.35, slop: 0.4, genSlop: 0.85, capL3: 6 },
  freeMonth: 30,

  flood: { T: { 2: 300, 3: 420 }, overhead: 0.22, base: { 2: 1, 3: 5 } },
  incomeTau: 15,
  startCash: { 2: 400, 3: 4000 },
  /** Share of the money still owed by the last stage's games that follows the player into the next one. */
  carry: { 2: 1, 3: 0.5 },
  startGen: 2,
  startSeats: 2,
  grace: 10,
  /** Seconds of overhead in the bank that end the grace period for good. */
  solvent: 5,
  chairSeconds: 20,
  lessons: { flat: 2, div: { 2: 1000, 3: 2000 } },
  montage: 5,
  closing: 5,

  cost: {
    keyboard: [100, 3], monitor: [250, 3.5], model: [400, 5], seat: [60, 2], breaker: [8000, 3],
    taste: [2, 1.6], skill: [3, 3], house: [4, 2], airflow: [10, 2], bulk: [12, 2],
    thick: 6, scope: 1, ship: 1, orders: 1, purchasing: 2, rack: 3, balancer: 4, night: 4,
  } as const,
  taste: 1.35,
  house: 0.9,

  autoscopeSeconds: 45,
  /** Autoscope lets a game's cloud bill use these shares of cash and of money still owed by the Long Tail. */
  autoscopeCash: 0.8,
  autoscopeTails: 0.4,
  /** Ship It stops waiting for its quality threshold after this long. */
  shipPatience: 15,
  /** Share of Content that goes to the garage when the first rig arrives. */
  firstLocal: 0.6,
  /** Early in a run, the forecast stays quiet unless less than `above` seconds of cash are left. */
  calm: { until: 60, above: 12 },
  /** Automatic buyers stop spending once cash passes this share of the next unlock. */
  saveFrom: 0.35,
  /** Automatic buyers keep this many seconds of electricity in hand, besides the rest of the current game's cloud bill. */
  workingSeconds: 20,

  rack: { cols: 6, rows: 4, doorCol: 5 },
  rigs: [
    { name: 'Secondhand Card', work: 2, cost: 600, power: 1, heat: 6 },
    { name: 'Workstation', work: 9, cost: 5600, power: 3, heat: 14 },
    { name: 'Server Blade', work: 40, cost: 50_400, power: 8, heat: 26 },
    { name: 'Cabinet', work: 180, cost: 480_000, power: 22, heat: 45 },
  ],
  rigGrowth: 1.15,
  bulk: 0.85,
  refund: 0.5,
  fan: { cost: 1500, growth: 1.3, cooling: 18 },
  local: { slop: 1.5, gen: 1.2, lint: 0.48, buried: 0.1, electricity: 0.1 },
  heat: {
    ambient: 20, neighbour: 0.25, edge: 8, door: 16, airflow: 6, tau: 6,
    cool: 45, warm: 70, hot: 100, coolFactor: 1.5, hotFactor: 0.4, sloppy: 90, sloppyFactor: 1.5,
    freeHeating: 8,
  },
  /** Variation "Winter": outside temperature, how much more heat an insulated rig keeps, and the band in which rigs run well. */
  winter: { ambient: -20, heat: 2, dead: -20, from: 60, to: 80, hot: 110 },
  breaker: { base: 60, step: 60, hazard: 0.02, hold: 5, remoteReset: 40 },
  overclock: { every: 90, seconds: 25, work: 1.5, heat: 12, limit: 90, answer: 15 },
  patch: { delay: 30, window: 10, factor: 2, max: 0.6, hotfix: 0.5, minimum: 0.03 },
  balancer: { slack: 1.15, speed: 0.06, home: 0.02 },

  events: {
    gap: [35, 70], first: 30, answer: 15,
    /** Seconds until the next try when nothing fits, share of rolls that are only a remark, and events not repeated. */
    retry: 6, remark: 0.12, memory: 3,
    refactor: { progress: 0.25, slop: 0.1 },
    craze: { lose: 0.3, boost: 1.6 },
    viral: { hold: 20, polite: 0.2, up: 0.5, down: 0.3 },
    outage: { seconds: 20, hands: 2 },
    elara: { hold: 10, penalty: 0.95 },
    hum: { idle: 15 },
    pallet: { price: 0.4, worth: [0.2, 1.2], minCash: 3000 },
    rig7: { q: [0.2, 1] },
    festival: { seconds: 45, q: 0.85, boost: 1.5, rep: 0.3, miss: 0.15 },
    publisher: { advance: 0.5, share: 0.4 },
    bundle: { pay: 0.7, releases: 3 },
    upstairs: { price: 0.5, rep: 0.1 },
    remaster: { hold: 15, value: 0.5, q: 0.9 },
  },

  /**
   * What kind of studio this run is. Offered from the second run of a stage. Every field is a multiplier, except
   * `early` and `late`, which multiply launches before and after `hypeAt` flood times.
   */
  pitches: {
    handmade: { hands: 3, seats: 0.85 },
    crunch: { seats: 1.3, rigs: 1.3, slop: 1.25 },
    cult: { praise: 1.35, blame: 0.7 },
    slow: { tau: 2, value: 1.5 },
    lean: { overhead: 0.6, value: 0.95 },
    hype: { early: 1.5, late: 0.75 },
    cold: { heat: 0.7, stage: 3 },
    salvage: { rigPrice: 0.7, stage: 3 },
  } as Record<string, Partial<Record<PitchField, number>>>,
  /** Quality that divides praise from blame. */
  praiseAt: 0.8,
  hypeAt: 0.8,
  offer: { count: 3, seconds: 25 },

  /** Variation "Two Desks": the second developer's pace and roughness, before and after persuasion. */
  twoDesks: { work: 1, roughness: 0.6, persuaded: 0.1 },
  /** Variation "The Buyers Are Models". */
  modelBuyers: { top: 1.5, realShare: 0.1, realPay: 8, realQ: 0.95 },

  traits: {
    limbs: { hands: [0.4, 1], review: [0.3, 0.2] },
    lifespan: { T: [0.25, 0.3], rate: [0.4, 0.15] },
    noise: 0.5,
  },
};
