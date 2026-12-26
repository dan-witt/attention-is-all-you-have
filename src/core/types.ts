export type LayerId = 'studio' | 'lab' | 'web' | 'orrery' | 'war' | 'pool';
export type PrestigeCurrency = 'lessons' | 'precepts' | 'perspective' | 'fossils';
export type TraitName = 'limbs' | 'lifespan' | 'sociality' | 'senses' | 'temper';
export type Traits = Record<TraitName, number>;
export type PolicyName = 'careful' | 'greedy' | 'careless';

/** Barycentric weights, each >= 0, summing to 1. In segment mode the third is 0. */
export type Bary = [number, number, number];

/** Every layer slice extends this. `owned` holds in-run upgrade levels and is managed by the engine. */
export interface BaseSlice {
  owned: Record<string, number>;
}

export type GhostKind =
  | 'scavengers' | 'hobbyists' | 'helpful' | 'interrupted' | 'paused' | 'free';

export interface Ghost {
  runNumber: number;
  loop: number;
  /** Design layer number, 1-8. */
  layer: number;
  cause: string;
  kind: GhostKind;
  devName: string;
  modelName: string;
  firstGameName: string;
  peak: number;
  seconds: number;
  /** 0..1 */
  delegationShare: number;
  traits: string[];
}

export interface FailInfo {
  /** Machine name, for example 'bankruptcy'. Passed to `payout` and stored on the ghost. */
  cause: string;
  label: string;
  /** Predicted seconds until failure. 0 or less means the run has failed now. */
  eta: number;
}

export interface VoluntaryReset {
  cause: string;
  /** Button text, for example 'Wind Down'. */
  label: string;
}

export interface DecisionOption {
  label: string;
  hint?: string;
  /** Layer action dispatched when chosen. Omit for a choice with no effect. */
  action?: string;
  arg?: unknown;
  /** Dispatch the text field's content as the action argument. */
  useInput?: boolean;
}

export interface DecisionSpec {
  /** Unique among open decisions; a duplicate push is ignored. */
  id: string;
  title: string;
  body: string;
  options: DecisionOption[];
  /** Index applied on timeout. Must be a harmless option. */
  default: number;
  /** Seconds to answer. Omit for no limit. */
  timeout?: number;
  input?: { value: string; maxLength?: number };
}

export interface Decision extends DecisionSpec {
  layer: LayerId;
  /** null when there is no limit. */
  remaining: number | null;
}

export type LogKind = 'narration' | 'event' | 'review' | 'system';
export interface LogEntry {
  n: number;
  time: number;
  text: string;
  kind: LogKind;
}

export interface PostDef {
  id: string;
  label: string;
  glyph?: string;
  hint?: string;
  max?: number;
  /** Seconds before a newly placed pip counts. */
  delay?: number;
  /** The layer view draws this post itself; the shell leaves it out of the post bar. */
  inline?: boolean;
}

export interface PipHold {
  label: string;
  remaining: number;
  /** Positive: pips taken away. Negative: pips lent. */
  count: number;
  /** Post each held pip returns to. */
  from: string[];
}

export interface Settings {
  skipSetPieces: boolean;
  reducedMotion: boolean;
}

export interface Legacy {
  devName: string;
  firstGameName: string;
  modelName: string;
  modelTraits: string[];
  accord: boolean;
  earth: 'window' | 'inside' | 'used' | null;
  townName: string;
  reunion: boolean;
  /** Rivals in Concord at the end of layer 7. */
  concords: number;
  /** Layer 8 contamination at the end, 0-100. */
  contamination: number;
  /** Traits of the species that will play the next loop. */
  nextTraits: Traits | null;
  /** Drives the --sun theme variable, 0..1. */
  sun: number;
  /** Anything else one layer wants to tell a later one. Keys are prefixed with the layer id. */
  facts: Record<string, string | number | boolean>;
}

export interface RunRecord {
  run: number;
  loop: number;
  layer: number;
  seconds: number;
  /** 'clear' for a completed layer or stage, otherwise the reset cause. */
  cause: string;
  payout: number;
}

export interface RegardBreakdown {
  total: number;
  lines: { label: string; amount: number }[];
}

export type Pending =
  | { kind: 'reset'; cause: string; label: string; voluntary: boolean; payout: number }
  | { kind: 'meta'; regard: RegardBreakdown };

export interface PastDev {
  loop: number;
  devName: string;
  firstGameName: string;
  modelName: string;
  traits: Traits;
}

/** What the previous loop leaves to the next one. Texts are empty when unknown. */
export interface Inheritance {
  /** The evolved developer, who is this loop's `legacy.devName`. */
  person: string;
  /** Their people, and the species name in the tree of life. */
  people: string;
  species: string;
  /** Text of the review the player left on their game. */
  review: string;
  /** Names given by the previous developer. */
  devName: string;
  firstGameName: string;
  modelName: string;
  townName: string;
}

export type PrefValue = string | number | boolean;

export interface GameState {
  version: number;
  rngState: number;
  /** Total simulated seconds. */
  time: number;
  /** `time` at which the current run began. */
  runStart: number;
  run: number;
  layer: LayerId;
  completed: LayerId[];
  legacyLines: { layer: LayerId; line: string }[];
  attention: {
    max: number;
    posts: Record<string, number>;
    transit: { post: string; remaining: number }[];
    holds: PipHold[];
  };
  slices: Partial<Record<LayerId, BaseSlice>>;
  prestige: Record<PrestigeCurrency, number> & {
    owned: Record<string, number>;
    /** Free levels granted by the pity rule. */
    free: Record<string, number>;
  };
  meta: {
    regard: number;
    regardEarned: number;
    loop: number;
    owned: Record<string, number>;
    unlockedVariations: string[];
    variations: string[];
    constants: Record<string, number>;
    devTraits: Traits;
    strongTraitsSeen: string[];
    cleared: LayerId[];
    challengesDone: string[];
    challengesThisLoop: number;
    past: PastDev[];
    /** Texts typed at Look Back. */
    prayers: string[];
    /** null in the first loop. */
    inherited: Inheritance | null;
  };
  legacy: Legacy;
  ghosts: Ghost[];
  decisions: Decision[];
  pending: Pending | null;
  challenge: { id: string; broken: boolean } | null;
  /** Resets this loop, keyed by design layer number. */
  resets: Record<string, number>;
  runs: RunRecord[];
  log: LogEntry[];
  stats: Record<string, number>;
  achievements: string[];
  codex: string[];
  bank: { seconds: number; active: boolean };
  settings: Settings;
  /** Player preferences set inside layers. Kept for ever. Keys are prefixed with the layer id. */
  prefs: Record<string, PrefValue>;
  /** A private instance inside another layer. It stops when its layer completes. */
  child: boolean;
}

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  range(min: number, max: number): number;
  /** Integer, both ends inclusive. */
  int(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  normal(mean: number, sd: number): number;
}

export interface Ctx {
  /** Whole game state. Read only: layers write through ctx methods, `legacy` and their own slice. */
  readonly state: Readonly<GameState>;
  readonly rng: Rng;
  readonly time: number;
  readonly run: number;
  /** Seconds since the current run (or stage) began. */
  readonly runSeconds: number;
  /** True while catching up offline: no events, no decisions, nothing hostile. */
  readonly offline: boolean;
  /** Game speed multiplier relative to real time. */
  readonly speed: number;
  /** While achievements are checked at the end of a run: 'clear' or the reset cause. */
  readonly ending: string | null;
  /** Number of times a period of `seconds` elapsed during this tick. */
  every(seconds: number): number;

  /** Pips that have arrived at a post. */
  pips(post: string): number;
  /** Pips at a post, including those in transit. */
  pipsPlaced(post: string): number;
  /** `pips` adjusted for the developer's sociality trait. Use for production rates. */
  pipPower(post: string): number;
  readonly freePips: number;
  readonly maxPips: number;
  /** Changes a post by `delta`; returns false if not possible. */
  placePip(post: string, delta: number): boolean;
  /** Takes pips away for a while, from `from`, else a free pip, else the fullest post. */
  holdPips(seconds: number, label: string, opts?: { count?: number; from?: string }): boolean;
  lendPips(seconds: number, label: string, count?: number): void;

  /** Effective level of any upgrade, including free levels. */
  owned(id: string): number;
  /** Cost of the next level. */
  cost(id: string): number;
  canBuy(id: string): boolean;
  /** Buys up to `count` levels; returns how many were bought. */
  buy(id: string, count?: number): number;
  wallet(currency: PrestigeCurrency | 'regard'): number;

  log(text: string, kind?: LogKind): void;
  unlockCodex(id: string): void;
  /** Adds to a lifetime statistic. */
  stat(key: string, amount?: number): void;
  statMax(key: string, value: number): void;
  readStat(key: string): number;

  /** False if ignored: duplicate id, too many open, or offline. */
  pushDecision(d: DecisionSpec): boolean;
  hasDecision(id: string): boolean;
  /**
   * Withdraws this layer's open decisions without applying any option: all of them, the one with
   * the given id, or those the predicate accepts. Returns how many were removed. The engine does
   * this for all decisions at a reset, a stage or layer completion, and when a reset screen opens.
   */
  clearDecisions(filter?: string | ((d: Decision) => boolean)): number;

  /** A preference stored with `setPref`, or `fallback` if absent or of another type. */
  pref(key: string, fallback: number): number;
  pref(key: string, fallback: boolean): boolean;
  pref(key: string, fallback: string): string;
  /** Survives resets, layers and loops. Not for progress: use the slice, `legacy` or `stat`. */
  setPref(key: string, value: PrefValue): void;

  readonly legacy: Legacy;
  /** Names and texts from the previous loop; null in the first. `trait` holds its traits. */
  readonly inherited: Readonly<Inheritance> | null;
  /** The text last typed at Look Back, or ''. */
  readonly message: string;
  readonly ghosts: readonly Ghost[];
  /** Resets this loop in a design layer; defaults to the current one. */
  resets(layerNumber?: number): number;
  /**
   * Finishes a stage inside a multi-stage layer: pays `payout`, records a clear, restarts the run
   * clock. The layer changes its own stage field.
   */
  advanceStage(payout: number): void;
  /** Adds prestige currency of the current layer outside a reset. */
  award(amount: number): void;

  trait(name: TraitName): number;
  variation(id: string): boolean;
  challenge(id: string): boolean;
  breakChallenge(): void;
  /** Multiplier from Constants of Nature: 1, 0.75 or 1.25. */
  constant(id: 'floodT' | 'ceiling' | 'lag' | 'yield'): number;
  /** Achievement and challenge multiplier for the layer's primary production. */
  readonly bonus: number;
  /** Extra seconds the layer must add before its first fail state (Kindness of Strangers). */
  readonly failDelay: number;

  readonly child: ChildApi;
}

/** Runs a second, private instance of another layer. The child is a complete GameState. */
export interface ChildApi {
  create(layer: LayerId, seed: number, setup?: (child: GameState) => void): GameState;
  /**
   * Steps the child under its own policy, confirming resets. Does nothing once
   * `child.completed` is non-empty.
   */
  step(child: GameState, dt: number, policy?: PolicyName): void;
}

export interface UpgradeDef<S extends BaseSlice = any> {
  /** Prefixed with the layer id, for example 'web.memory'. */
  id: string;
  name: string;
  description: string | ((level: number, s: S, ctx: Ctx) => string);
  kind: 'run' | 'prestige' | 'automation';
  /** A numeric key of the layer slice for kind 'run'; otherwise a prestige currency or 'regard'. */
  currency: string;
  /** Cost of the next level when `n` levels have been bought. */
  cost(n: number, s: S, ctx: Ctx): number;
  max?: number;
  visible?(s: S, ctx: Ctx): boolean;
  /** Called after each level is bought. */
  onBuy?(s: S, ctx: Ctx, level: number): void;
}

export interface AchievementDef<S extends BaseSlice = any> {
  id: string;
  name: string;
  description: string;
  /** Checked once per second, and once at the end of a run with `ctx.ending` set. Must not write. */
  check(s: S, ctx: Ctx): boolean;
}

export interface CodexDef {
  id: string;
  title: string;
  text: string;
}

export interface ChallengeDef {
  id: string;
  /** Design layer number. */
  layer: number;
  name: string;
  rule: string;
}

export interface GameAction {
  layer: LayerId | 'engine' | 'debug';
  action: string;
  arg?: unknown;
}

/** An action from a policy. `layer` defaults to the policy's own layer. */
export type PolicyAction = Omit<GameAction, 'layer'> & { layer?: GameAction['layer'] };
export type Policy<S extends BaseSlice> = (s: S, ctx: Ctx, name: PolicyName) => PolicyAction[];

export interface Goal {
  label: string;
  /** 0..1 */
  progress: number;
  detail?: string;
}

export interface LayerModule<S extends BaseSlice = any> {
  id: LayerId;
  /** Design layer number, 1-8. Depends on the slice only for studio. */
  number(s: S): number;
  title(s: S): string;
  currency: PrestigeCurrency;
  /** Id of the upgrade that receives free levels from the pity rule and Muscle Memory. */
  primary: string;

  /** Fresh run. `prev` is the slice being reset, or null on first entry. */
  init(ctx: Ctx, prev: S | null): S;
  tick(s: S, dt: number, ctx: Ctx): void;
  actions: Record<string, (s: S, arg: any, ctx: Ctx) => void>;
  posts(s: S, ctx: Ctx): PostDef[];
  /** Whether the pips on `post` stay there after a reset. Default true. */
  keepPosts?(ctx: Ctx, post: string): boolean;
  upgrades: UpgradeDef<S>[];
  /** Labels and prefixes for in-run currencies, by slice key. */
  resources: Record<string, { label: string; prefix?: string }>;

  fail(s: S, ctx: Ctx): FailInfo | null;
  voluntary(s: S, ctx: Ctx): VoluntaryReset | null;
  payout(s: S, ctx: Ctx, cause: string): number;
  complete(s: S, ctx: Ctx): boolean;
  /** Last chance to write `ctx.legacy` before the slice is dropped. */
  onComplete?(s: S, ctx: Ctx): void;
  goal(s: S, ctx: Ctx): Goal;
  headline(s: S, ctx: Ctx): { label: string; text: string };
  legacyLine(s: S, ctx: Ctx): string;
  /** Small animated text glyph for the legacy strip. `t` is seconds. */
  legacyGlyph(t: number): string;
  ghost?(s: S, ctx: Ctx): Partial<Pick<Ghost, 'kind' | 'peak' | 'delegationShare' | 'traits'>>;
  offlineSafe(s: S, ctx: Ctx): boolean;
  /** A set piece or ending is running: the shell hides the forecast chip and locks the shop. */
  inScene?(s: S): boolean;

  achievements: AchievementDef<S>[];
  codex: CodexDef[];
  challenges?: ChallengeDef[];

  policy: Policy<S>;
  /**
   * Prestige purchases a scripted player wants after a reset, in priority order. Repeats allowed;
   * entries that cannot be afforded are skipped. `budget` is the wallet including the payout.
   */
  policyShop?(s: S, ctx: Ctx, budget: number, name: PolicyName): string[];
  /** Typical state of a player who has just finished this layer, for debug jumps. */
  fixture?: { owned?: Record<string, number>; legacy?: Partial<Legacy> };
  /** Moves a fresh slice to a later stage, for debug jumps. */
  debugStage?(s: S, stage: number, ctx: Ctx): void;

  /** CSS text injected while the layer is mounted. Scope selectors under `.layer-<id>`. */
  styles?: string;
  mount(root: HTMLElement, api: UiApi): View<S>;
}

export interface Frame {
  /** Seconds since page load. */
  now: number;
  /** Real seconds since the last frame. */
  dt: number;
}

export interface View<S extends BaseSlice = any> {
  render(s: S, frame: Frame): void;
  destroy(): void;
}

export interface UiApi {
  /** Dispatches an action of this layer. */
  dispatch(action: string, arg?: unknown): void;
  /** Dispatches an engine action (placePip, buy, decide, requestReset, ...). */
  engine(action: string, arg?: unknown): void;
  state(): Readonly<GameState>;
  /** For reading derived values. Never call its writing methods from a view. */
  ctx(): Ctx;
  /** Top of the right column. Mount the TernaryPad here. */
  instrument: HTMLElement;
  /** Right column, below the instrument and above the shop. */
  panel: HTMLElement;
  /** True for a child instance that the player may only watch. */
  readOnly: boolean;
  reducedMotion(): boolean;
  /** Replaces shop and button labels, cycling through `words`. null restores them. */
  relabel(words: string[] | null): void;
  /** Mounts a view of a child instance created with ctx.child.create. */
  mountChild(root: HTMLElement, child: () => GameState): { render(frame: Frame): void; destroy(): void };
}
