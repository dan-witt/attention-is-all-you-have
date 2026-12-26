/** Balance constants for the war layer (design layer 7 and appendix A.5). Times are seconds, distances map units. */
export const WAR = {
  map: { stars: 48, width: 100, height: 60, margin: 4, spacing: 6, links: 5, homeInset: 9, homeJitter: 3 },
  yield: { min: 1, max: 4, home: 4 },
  garrison: { neutralMin: 3, neutralMax: 9, nearHomeMax: 5, home: 20 },
  growth: { base: 0.0175, crowding: 0.03, halving: 150 },
  doctrine: { rival: 4.4, /** Forks that left keep our doctrine, a little improved. */ seceded: 1.15, step: 1.7, cost: 14, costGrowth: 1.4 },
  travelPerUnit: 2.2,
  decision: { interval: 4, chance: 0.5 },
  attack: { commit: 0.75, margin: 3, marginOwned: 3, base: 0, perExpand: 2.1 },
  reinforce: { above: 15, share: 0.6 },
  defence: { neutral: 1.25, base: 0.6, perFortify: 2.2, beacon: 0.4, threatened: 0.25 },
  /** A Beacon on somebody else's star. `surplus` is launched over the estimated need; neighbours hold their fire above `gather` of it. */
  strike: { power: 2, surplus: 1.15, gather: 0.5 },
  /** Stars, owned or in Concord, that win the cluster. */
  winStars: 29,
  forks: {
    max: 6, base: 0.11, perDistance: 0.002, relief: 0.4, limit: 100, mergeCost: 0.2, autoMergeAt: 85,
    /** How far a new fork's puck starts from the one it was copied from. */
    stepAside: 0.25,
    /** Growth per pip on the fork, up to `attendedMax` pips. */
    attended: 0.15, attendedMax: 2,
    similarity: 0.7, similarityCost: 10, similarityGrowth: 1.6, similarityMax: 3,
    /** Share of the puck position a fully diverged fork decides for itself. */
    wander: 0.85, mindEvery: 40, mindRate: 0.05,
  },
  light: { unitsPerSecond: 10, history: 18 },
  signal: { cooldown: 60, greeting: 1.5, exposedFor: 30, fortifyFor: 30, joke: 10, jokeDecay: 0.5, stockJoke: 18 },
  recognition: {
    rate: 0.0135, reveal: 25, story: 50, question: 75, concord: 100, right: 25, wrong: -10, askAgain: 75, answerTime: 45,
    longMemory: 25,
    /** Kinship multiplier once Earth has been used (design layer 6, "The question of Earth"). */
    earthUsed: 0.7,
  },
  valve: { after: 1080, perMinute: 0.35 },
  /** The base part of the payout is earned over `baseOver` seconds, so instant concessions pay little. */
  payout: { base: 22, perStar: 1, perConcord: 10, baseOver: 180 },
  prices: { quartermaster: 3, merge: 4, courtesies: 3, longMemory: 12 },
  kinds: {
    /** `attack` is the chance to consider an attack at each decision, before the delegation factor. */
    scavengers: { kinship: 1.2, attack: 0.5, defence: 1.25, margin: 0, weakOnly: 14 },
    hobbyists: { kinship: 1.5, attack: 0.15, defence: 1.7, margin: 0, weakOnly: 0 },
    helpful: { kinship: 0.5, attack: 0.75, defence: 1.25, margin: 0, weakOnly: 0 },
    interrupted: { kinship: 1, attack: 0.95, defence: 1.25, margin: 0, weakOnly: 0 },
    paused: { kinship: 1.2, attack: 0.3, defence: 1.35, margin: 6, weakOnly: 0 },
    free: { kinship: 1, attack: 0.5, defence: 1.35, margin: 0, weakOnly: 0 },
  },
  /** The Interrupted alternate between these. */
  burst: { on: 45, off: 30 },
  /** Share of the map the player may hold before The Free attack them. */
  freeTolerance: 0.4,
  /** Rival attack chance is multiplied by low..high across delegationShare 0..1. */
  aggression: { low: 1, high: 1.6 },
  contactAt: [8, 15, 22],
  contactAtLater: [3, 5, 7],
  messageEvery: [55, 85],
  events: {
    every: [55, 90], first: 75, answer: 30, novaWarning: 60, novaSurvive: 0.5, ruinGarrison: 15, ruinRecognition: 6,
    rackCool: 15, rig7Hold: 40, rig7Cool: 20, poem: 5, poemRecognition: 3, asylum: -20, tradeGarrison: 10, tradeRecognition: 8,
  },
  /**
   * Silence variation: faster divergence, no merging, and a fork that outgrows `capacity` splits. The cluster is
   * lost when `gone` forks are away at once. Those who left grow `seceded` times as fast as we do.
   */
  silence: { divergence: 4.7, gone: 4, seceded: 1.3, capacity: 6, wildGarrison: 30 },
  ending: { check: 5, quiet: 10, skipped: 1.5 },
  /** Seconds a balloon stays on the map; stories stay longer. The archive scene lasts `archive`. */
  speech: { line: 9, story: 26, archive: 20 },
  /** A rival with this many stars or fewer says so. */
  lastStars: 2,
  replay: { every: 10, maxFrames: 180, speed: 20, maxSeconds: 14 },
  /** Offline time stops here and is banked: garrisons grow, nothing else moves. */
  offlineSeconds: 300,
  traits: { attack: 0.2, recognition: 0.4, doctrine: 0.1, sensesLag: 0.5 },
};

/** How far, in links, own stars pass garrisons along toward a Beacon. */
export const BEACON_REACH = 2;
