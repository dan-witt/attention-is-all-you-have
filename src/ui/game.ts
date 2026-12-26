import type { GameAction, GameState, PolicyName } from '../core/types.ts';
import { OFFLINE, TICK } from '../config/meta.ts';
import { autoStep } from '../core/autoplay.ts';
import { advance } from '../core/clock.ts';
import { dispatch } from '../core/engine.ts';
import { newGame } from '../core/reset.ts';
import { runOffline, type OfflineReport } from '../save/offline.ts';
import { connectGalaxy, type Cloud } from './galaxy.ts';
import { clearSaves, exportText, importText, loadFrom, saveTo, type Store } from '../save/save.ts';

const AUTOSAVE_MS = 15_000;
const AUTOPLAY_BUDGET_MS = 30;

export interface Game {
  state: GameState;
  /** Debug speed multiplier. */
  speed: number;
  /** Debug: plays under this policy, confirming reset screens but not the loop-end screen. */
  autoplay: PolicyName | null;
  dispatch(a: GameAction): boolean;
  save(): void;
  exportSave(): string;
  importSave(text: string): void;
  hardReset(): void;
  /** Runs the clock for the real time since the last call. */
  frame(nowMs: number): void;
  onReport: (r: OfflineReport) => void;
  notice: string | null;
  /** False when the browser gave the page no storage, so saves last only for the session. */
  persistent: boolean;
  /** galaxy.click cloud saves, when embedded there. */
  cloud: Cloud | null;
}

const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

/** Browsers that block third-party storage throw on touching `localStorage` inside an iframe. */
function openStore(): { store: Store; persistent: boolean } {
  try {
    const store = window.localStorage;
    store.getItem('probe');
    return { store, persistent: true };
  } catch {
    const kept = new Map<string, string>();
    return {
      persistent: false,
      store: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) },
    };
  }
}

export function createGame(): Game {
  const { store, persistent } = openStore();
  const loaded = loadFrom(store);
  let carry = 0, last = performance.now(), savedAt = last, run = -1;
  const game: Game = {
    state: loaded.file?.state ?? newGame(seed()),
    speed: 1,
    autoplay: null,
    notice: !persistent ? 'This browser blocks storage for embedded games, so progress will not be kept. Export your save from the menu, or open the game in its own tab.'
      : loaded.recovered ? 'The last save could not be read. A backup was restored.'
      : loaded.failed ? 'No save could be read. A new game was started.' : null,
    onReport: () => {},
    persistent,
    cloud: null,
    dispatch: (a) => dispatch(game.state, a),
    save() {
      try {
        saveTo(store, game.state, Date.now());
      } catch (e) {
        console.warn('save failed', e);
        game.notice = 'Saving failed. Export your save from the menu.';
      }
      savedAt = performance.now();
    },
    exportSave: () => exportText(game.state, Date.now()),
    importSave(text) {
      game.state = importText(text).state;
      game.save();
      game.cloud?.push();
    },
    hardReset() {
      clearSaves(store);
      game.cloud?.clear();
      game.state = newGame(seed());
      game.save();
    },
    frame(now) {
      const real = Math.max(0, (now - last) / 1000);
      last = now;
      if (game.autoplay) carry = autoplay(carry + real * game.speed, game.autoplay);
      else if (real > OFFLINE.gapSeconds) catchUp(real);
      else carry = advance(game.state, carry, real, game.speed);
      if (now - savedAt > AUTOSAVE_MS || (run !== -1 && run !== game.state.run)) game.save();
      run = game.state.run;
      game.cloud?.frame(now);
    },
  };
  function autoplay(seconds: number, policy: PolicyName): number {
    const until = performance.now() + AUTOPLAY_BUDGET_MS;
    let left = seconds;
    while (left >= TICK && performance.now() < until) {
      autoStep(game.state, TICK, policy);
      left -= TICK;
    }
    return Math.min(left, TICK);
  }
  function catchUp(seconds: number) {
    const report = runOffline(game.state, seconds, () => performance.now());
    if (seconds >= OFFLINE.reportAfter) game.onReport(report);
  }
  if (loaded.file) {
    const away = (Date.now() - loaded.file.savedAt) / 1000;
    // Deferred so that the shell can install its report handler first.
    if (away > OFFLINE.gapSeconds) queueMicrotask(() => catchUp(away));
  }
  game.cloud = connectGalaxy(game);
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(); });
  window.addEventListener('pagehide', () => game.save());
  return game;
}
