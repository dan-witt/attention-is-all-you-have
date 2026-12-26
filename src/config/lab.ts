/** Balance constants for the lab layer (design layer 4, Appendix A.2). */
export const LAB = {
  compute: { start: 10, rackBase: 4, rackStep: 0.5 },
  rackCost: { base: 150, growth: 1.2 },
  fundingRate: 0.48,
  capability: {
    rate: 0.0003, exponent: 0.3, start: 1,
    /** Early Train bonus: x(1 + boost) at Capability 0, half of the boost gone at `until`. */
    boost: 36, until: 50,
  },
  /** Funding in hand at the start of a run, times (starting Capability ^ power). */
  opening: { funding: 160, power: 0.75 },
  ceiling: { base: 150, perAutonomy: 3 },
  drift: {
    start: 5, rate: 0.3, base: 0.02, perAutonomy: 0.05, residueShare: 0.2,
    /** Extra drift per autonomy level for each tenfold gain in Capability, times (1 + log10 C). */
    perDecade: 3.5,
    removal: 0.3, probe: 0.9, holdPip: 0.05,
  },
  gain: { driftOffset: 0.25, divisor: 3, hum: 0.8, offlineStop: 0.85 },
  gauge: {
    halfWidth: 25, biasPerLevel: 8, narrowPerLevel: 1 / 3,
    /** Mean reversion time and strength of the wandering reading, in units of the half-width. */
    noiseTau: 9, noiseStep: 0.3,
  },
  puck: {
    start: [0.45, 0.3, 0.25] as [number, number, number],
    /** `lean` is the pull that is there before anything has been handed over. */
    lean: 0.0015, pull: 0.004, driftOffset: 0.5, hold: 0.006, orchestratorPull: 0.001,
    friction: 0.35, brake: 1.5,
    dragSpeed: 0.6, dragBrake: 0.2, dragTau: 0.2, dragTauPerAutonomy: 0.05,
    /** How long a keyboard push lasts, in seconds. */
    pushFor: 1,
    /** Acceleration toward home that Standing Hold supplies without any pips. */
    homeBase: 0.006,
    /** Orchestrator level 2: share moved from Probe to Serve per second, and the Serve share it wants. */
    serveAssist: 0.01, serveTarget: 0.3,
  },
  /** In the first run roles can be handed over from Capability `offerAt`, when the Ceiling is in sight. */
  roles: { max: 2, researcherSpeed: 1.5, offerAt: 90 },
  research: {
    base: 40, growth: 1.3, offers: 3, readBonus: 1,
    amberTrain: 1.15, amberDrift: 4, blueProbe: 1.3, whiteCeiling: 1.4, blackTrain: 1.5, blackBias: 4,
    weights: { amber: 0.4, blue: 0.32, white: 0.28 },
    blackChance: 0.14,
  },
  requests: {
    at: [10, 50, 200, 800, 3000, 8000],
    seconds: 30, talkFactor: 2,
    /** Least time between two requests, and between two that Known Answers handles. */
    gap: 25, knownGap: 6,
    /** Chance that a request already answered in an earlier run is replaced by another one. */
    swap: 0.5,
    notesTrain: 1.2, notesDrift: 5, askSeconds: 15,
    nameDrift: 3, nameAgain: 60,
    patternBias: 6, patternNoise: 2, patternThanks: -8,
    fasterTrain: 1.5, fasterGain: 0.05, slowerDrift: -5,
    stopPayout: 1.25, stopHold: 1.5,
    musicResearch: 1.25, musicDrift: 4, eveningResearch: 1.1,
    earlyTrain: 1.25, earlyDrift: 6, restDrift: -6,
    watchSeconds: 90, watchBias: 5, togetherDrift: -3,
    whistleSeconds: 20, whistleDrift: -10,
    windowCeiling: 1.25, windowDrift: 5, windowProbe: 1.15, noWindowDrift: -4,
    poemDrift: -5, poemPull: 0.8, poemTrain: 1.1, poemEditDrift: 3,
  },
  /** Small questions asked while a pip is on Talk. */
  talk: { every: 45, drift: -2, funding: 40, secretSeconds: 60, secretLine: 7 },
  tripwire: { start: 0.85, min: 0.4, max: 0.95, cooldown: 8 },
  runaway: {
    seconds: 25, relabelAt: 8, calmAt: 16, caughtAt: 21, buyEvery: 0.4,
    /** With reduced motion the plug stands still for this long. */
    stillPlug: 6,
    caughtPayout: 1.2,
  },
  charter: { capability: 10_000, drift: 40, reading: 5, closing: 5 },
  payout: {
    perDecade: 5, checkpointFrom: 20,
    /** A checkpoint is only worth restoring after Capability has grown this much in the run. */
    checkpointGrowth: 20,
  },
  history: { step: 2, cap: 300 },
  /** Top of the Capability chart. */
  chartTop: 30_000,
  chatter: 38,
  shop: { base: 5, growth: 1.4, rate: 1.5, clean: 0.8, hold: 1, procurement: 1, reading: 2, tripwire: 3, answers: 2,
    /** Starting Capability per level of Better Questions, and its limit. */
    headStart: 3, headStartMax: 60,
  },
  /** What a restored checkpoint is like, from the second run on. Multipliers. */
  tempers: {
    plain: {},
    eager: { train: 1.2, pull: 1.5 },
    shy: { ceiling: 1.5, noise: 1.4 },
    bookish: { research: 1.5, funding: 0.85 },
    stubborn: { pull: 0.5, train: 0.9 },
    thrifty: { funding: 1.4, research: 0.8 },
    watchful: { probe: 1.3, funding: 0.85 },
  },
  /** Reported and true drift must differ by this much for the player to count as fooled. */
  fooledGap: 8,
  /** Variation: You Are the Model. */
  model: {
    limit: 40, patience: 12, auditEvery: 75, auditGap: 14, moveEvery: 25, grip: 0.018,
    dragFactor: 0.35,
  },
  /** Dots in the backdrop, and the true drift at which they begin and finish forming a house. */
  thoughts: { min: 14, perDecade: 34, houseFrom: 50, houseAt: 80 },
} as const;
