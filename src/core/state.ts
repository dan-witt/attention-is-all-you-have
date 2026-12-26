import type { GameState, Legacy, Traits } from './types.ts';
import { START_PIPS } from '../config/meta.ts';

export const STATE_VERSION = 2;

export const zeroTraits = (): Traits => ({ limbs: 0, lifespan: 0, sociality: 0, senses: 0, temper: 0 });

export const blankLegacy = (): Legacy => ({
  devName: 'the developer',
  firstGameName: '',
  modelName: '',
  modelTraits: [],
  accord: false,
  earth: null,
  townName: '',
  reunion: false,
  concords: 0,
  contamination: 0,
  nextTraits: null,
  sun: 1,
  facts: {},
});

/** State with no layer entered. Use `newGame` from reset.ts for a playable one. */
export function blankState(seed: number): GameState {
  return {
    version: STATE_VERSION,
    rngState: seed >>> 0,
    time: 0,
    runStart: 0,
    run: 1,
    layer: 'studio',
    completed: [],
    legacyLines: [],
    attention: { max: START_PIPS, posts: {}, transit: [], holds: [] },
    slices: {},
    prestige: { lessons: 0, precepts: 0, perspective: 0, fossils: 0, owned: {}, free: {} },
    meta: {
      regard: 0, regardEarned: 0, loop: 1, owned: {}, unlockedVariations: [], variations: [], constants: {},
      devTraits: zeroTraits(), strongTraitsSeen: [], cleared: [], challengesDone: [], challengesThisLoop: 0,
      past: [], prayers: [], inherited: null,
    },
    legacy: blankLegacy(),
    ghosts: [],
    decisions: [],
    pending: null,
    challenge: null,
    resets: {},
    runs: [],
    log: [],
    stats: {},
    achievements: [],
    codex: [],
    bank: { seconds: 0, active: false },
    settings: { skipSetPieces: false, reducedMotion: false },
    prefs: {},
    child: false,
  };
}

/** FNV-1a over the JSON form. */
export function stateHash(state: GameState): string {
  const text = JSON.stringify(state);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
