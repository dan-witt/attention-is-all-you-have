/** Balance constants for the web layer (design A.3). */
export const WEB = {
  slotRate: 0.25,
  agentWeight: 1.5,
  maxAgents: 4,
  growth: 1.16,
  /** Base node cost by ring: centre, 1, 2, 3. */
  ringCost: [300_000, 2_000, 520, 60],
  /**
   * Cost growth by ring: on the rim per finished node of the rim, further in per finished node of the
   * whole board, so that going deep into one field early is dear but never a wall.
   */
  costGrowth: [1, 1.11, 1.12, 1.26],
  /** Relative size of a field's nodes, by ring and position, so that they do not all finish at once. */
  size: { 1: [1], 2: [0.85, 1.15], 3: [0.8, 1, 1.3] } as Record<number, number[]>,
  /** Attention pips a node has room for, by ring. */
  pipRoom: [99, 3, 3, 2],
  depthBonus: 0.15,
  keystoneDiscount: 0.08,

  trust: { start: 50, base: 0.6, span: 0.8, accord: 70 },
  moratorium: { factor: 0.2, seconds: 60, trust: 25 },
  upheaval: { byRing: [0, 25, 12, 6], decay: 0.15, limit: 50, drain: 0.01, pace: 45 },
  /** Upheaval factor for a node that an earlier run already released. */
  provenUpheaval: 0.5,
  doors: {
    open: { trust: 4, gain: 0.006 },
    licensed: { trust: -3, gain: 0, refund: 0.15, ramp: 60 },
    quiet: { trust: 0, gain: 0.03 },
  },
  secret: { rate: 0.002, trust: -10 },

  /**
   * `unread` is per node researched entirely by agents and not proven in an earlier run. It stays for the run.
   * `centre` is for a Convergence done entirely by agents: work by pips is free of it. `node` is by ring; a node finished
   * in an earlier run counts `proven` of it.
   */
  gain: { base: 0.25, node: [0, 0.06, 0.052, 0.018], proven: 0.3, agent: 0.075, unread: 0.015, centre: 0.15, governance: 0.02, hold: 0.05, hum: 0.8, offline: 0.85 },
  /** You have two hands. */
  holdMax: 2,
  /** Seconds with G at 1 before the loop closes. */
  grace: 12,

  /** Extra effect per released node of a field. Governance is `gain.governance`. */
  perk: { computeAgents: 0.04, roboticsCost: 0.02, medicineTrust: 1, energyDecay: 0.05, cultureUpheaval: 0.04 },

  diplomatSeconds: 30,
  project: {
    freeAgent: 120, gentle: 10, drill: 15, meter: 1.5, eveningTrust: 6, eveningUpheaval: -10, songTrust: 8, songGain: 0.03,
    mapCost: 0.8, audit: -0.06, night: 1.1, foldFactor: 1.3, foldSeconds: 120, puppets: 5, warm: 8, funerals: -20, holiday: 60,
  },

  event: { first: 40, min: 55, max: 80, timeout: 22 },
  senator: { openTrust: 6, openUpheaval: 10, evadeTrust: -4, evadeUpheaval: -10 },
  town: { respect: 5, persuade: 10, effect: 0.5, afterReleases: 4 },
  copycat: { raceCost: 0.5, raceSeconds: 40, shareCost: 1.5, shareGain: -0.04 },

  precepts: { base: 6, perNodes: 2, caught: 1.2 },
  /** Finished nodes needed before a voluntary checkpoint is offered. */
  checkpointNodes: 20,
  memory: { base: 12, growth: 1.8, factor: 1.8 },
  habit: { base: 5, growth: 1.6, gain: 0.12, max: 4 },
  openDoor: 3,
  /** From the second run on: one field is wanted (cheaper, more Trust when opened), one is wary (more Upheaval). */
  mood: { cost: 0.7, trust: 2, upheaval: 1.5 },
  usualPath: { cost: 4, factor: 0.45 },
  committee: 3,

  /** Model traits carried over from the lab. */
  candidTrust: 1,
  discreetLeak: 0.75,
  sensesUpheaval: 0.2,
  sensesTrustLoss: 0.3,

  runaway: { fill: 8, plugFrom: 8, plugTo: 16, end: 25, caughtEnd: 3 },
  letGo: { perPip: 4.4, reverse: 21 },

  priorArt: { byRing: [0, 1, 6, 11], effect: 0.5, gain: 0.01, repair: 0.5, every: 90, truce: 70 },
};
