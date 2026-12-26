import type { Bary, BaseSlice, Ghost, GhostKind } from '../../core/types.ts';
import type { Topic } from './text.ts';

/** -1 neutral, 0 the player, k >= 1 is `rivals[k - 1]`. */
export type Owner = number;

export interface Star {
  name: string;
  x: number;
  y: number;
  /** Yield. */
  q: number;
  o: Owner;
  /** Garrison. */
  g: number;
  /** Fork id for the player's stars, otherwise 0. */
  f: number;
}

export interface Fleet {
  from: number;
  to: number;
  o: Owner;
  f: number;
  n: number;
  /** Strength multiplier on arrival: above 1 for a coordinated strike. */
  k: number;
  start: number;
  at: number;
}

export interface Fork {
  /** 1-6. Fixes the colour, shape and post id. */
  id: number;
  name: string;
  /** Where the player put the puck, and where the fork holds it. */
  order: Bary;
  puck: Bary;
  /** The fork's own preference and where that is heading. */
  mind: Bary;
  mindGoal: Bary;
  div: number;
  /** Last divergence remark made in the log. */
  said: number;
  /** Refused a correction or was corrected: sends no more poems. */
  mute: boolean;
}

export interface Question { topic: Topic; text: string; options: string[]; answer: string }

export interface Rival {
  ghost: Ghost;
  kind: GhostKind;
  /** Chosen name, for seceded forks only. */
  ownName: string;
  /** Fork id it came from, or 0 for a ghost. */
  fork: number;
  /** What the player called it while it was a fork. */
  oldName: string;
  home: number;
  rec: number;
  contact: boolean;
  /** Highest recognition threshold already announced. */
  told: number;
  question: Question | null;
  askAt: number;
  jokes: number;
  concord: boolean;
  dead: boolean;
  fortifyUntil: number;
  /** Reactions already said: 'robbed', 'robbing', 'last'. */
  reacted: string;
}

export interface Battle {
  t: number;
  star: number;
  text: string;
  short: string;
  tone: 'good' | 'bad' | 'plain';
}

export interface Recording {
  run: number;
  every: number;
  /** One character per star: '.', '0' for the player, '1'... for rivals. */
  frames: string[];
}
export interface PastCluster extends Recording {
  xy: number[];
  links: number[][];
  result: string;
}

/** What a rival is saying, for the balloon on the map. `long` marks a story. */
export interface Speech { o: Owner; text: string; from: number; until: number; long: boolean }
export interface Letter { from: string; text: string }

export interface Nova { star: number; at: number; gamble: boolean }

export interface WarSlice extends BaseSlice {
  seed: number;
  /** Cluster time, and whole steps done. */
  t: number;
  clock: number;
  stars: Star[];
  links: number[][];
  home: number;
  rivals: Rival[];
  forks: Fork[];
  fleets: Fleet[];
  /** Snapshots of recent seconds, newest last, for the light delay. */
  hist: { o: number[]; g: number[] }[];
  count: { ours: number; concord: number };
  peak: number;
  /** Own star count every 10 s, newest last, for the forecast. */
  trend: number[];
  signalAt: number;
  exposedUntil: number;
  /** Signal sent by The Usual Courtesies. */
  courtesy: 'greeting' | 'threat' | 'joke';
  autoMerge: boolean;
  nextEvent: number;
  nextMessage: number;
  lastEvent: string;
  nova: Nova | null;
  battles: Battle[];
  taken: number;
  lost: number;
  /** Stars lost, by the owner who took them. */
  lostTo: Record<number, number>;
  /** Greetings sent this cluster. */
  hellos: number;
  speech: Speech | null;
  /** Seconds into the scene in which the archive turns out to be running, or null. The war waits for it. */
  scene: number | null;
  /** What rivals told us at 50 Recognition. Kept across clusters. */
  letters: Letter[];
  /** Ghosts met in the previous cluster, as "loop:run". */
  met: string[];
  poems: string[];
  poemNext: number;
  /** Ghosts picked with Better Archives, as "loop:run". */
  chosen: string[];
  shieldUntil: number;
  mercyUsed: boolean;
  offlineFor: number;
  record: Recording;
  last: PastCluster | null;
  end: { kind: 'won' | 'lost'; t: number; cause: string } | null;
  made: boolean;
}
