import type { GameAction, GameState, PolicyName } from '../core/types.ts';
import { OFFLINE, TICK } from '../config/meta.ts';
import { autoStep } from '../core/autoplay.ts';
import { advance } from '../core/clock.ts';
import { dispatch } from '../core/engine.ts';
import { newGame } from '../core/reset.ts';
import { runOffline, type OfflineReport } from '../save/offline.ts';
import { clearSaves, exportText, importText, loadFrom, saveTo } from '../save/save.ts';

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
}

const seed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

export function createGame(): Game {
  const store = window.localStorage;
  const loaded = loadFrom(store);
  let carry = 0, last = performance.now(), savedAt = last, run = -1;
  const game: Game = {
    state: loaded.file?.state ?? newGame(seed()),
    speed: 1,
    autoplay: null,
    notice: loaded.recovered ? 'The last save could not be read. A backup was restored.'
      : loaded.failed ? 'No save could be read. A new game was started.' : null,
    onReport: () => {},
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
    },
    hardReset() {
      clearSaves(store);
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(); });
  window.addEventListener('pagehide', () => game.save());
  return game;
}
