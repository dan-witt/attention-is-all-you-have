import type { GameState } from '../core/types.ts';
import { formatRun, formatTime } from '../core/format.ts';
import { getModule } from '../core/registry.ts';
import { importText } from '../save/save.ts';

/** galaxy.click's iframe API: https://galaxy.click/docs/dev */
const ORIGIN = 'https://galaxy.click';
const API_VERSION = 1;
/** Slot 0 is the conventional auto-save slot. */
const SLOT = 0;
const PUSH_MS = 60_000;
/** A cloud save this many game seconds ahead of the local one is offered rather than overwritten. */
const AHEAD_SECONDS = 60;
/** A local game younger than this with no finished run is replaced by the cloud save without asking. */
const FRESH_SECONDS = 60;

export interface CloudHost {
  state: GameState;
  /** False when the browser gave the embedded game no storage of its own. */
  persistent: boolean;
  notice: string | null;
  exportSave(): string;
  importSave(text: string): void;
}

export interface Cloud {
  /** One line for the menu. */
  status(): string;
  /** A cloud save ahead of the local one, waiting for the player to choose. */
  offered(): string | null;
  /** Replaces the local game with the offered cloud save. */
  accept(): void;
  /** Keeps the local game; the next upload overwrites the cloud save. */
  decline(): void;
  /** Uploads now if connected. */
  push(): void;
  /** Deletes the cloud save. */
  clear(): void;
  /** Uploads when the interval has passed or the run number has changed. */
  frame(nowMs: number): void;
}

const ERRORS: Record<string, string> = {
  no_account: 'Log in to Galaxy to keep a cloud save.',
  too_big: 'The save is too large for Galaxy cloud saves.',
  server_error: 'Galaxy cloud saves are unreachable.',
  invalid_slot: 'Galaxy refused the save slot.',
};

const describe = (s: GameState) => `${formatRun(s.run)}, ${formatTime(s.time)} played`;

/** Returns null when the page is not embedded. Messages from any origin other than Galaxy's are ignored. */
export function connectGalaxy(game: CloudHost): Cloud | null {
  if (window.top === window || !window.top) return null;
  const top = window.top;
  const send = (message: Record<string, unknown>) => top.postMessage(message, ORIGIN);

  let supported = false, loggedIn = false, asked = false, ready = false;
  let offer: { text: string; state: GameState } | null = null;
  let pushedAt = -Infinity, pushedRun = -1, savedOnce = false, problem: string | null = null;

  function push(): void {
    if (!supported || !loggedIn || !ready || offer) return;
    const s = game.state, m = getModule(s.layer);
    pushedAt = performance.now();
    pushedRun = s.run;
    send({
      action: 'save',
      slot: SLOT,
      label: `${formatRun(s.run)} · ${m.number(s.slices[s.layer]!)}. ${m.title(s.slices[s.layer]!)}`,
      summary: JSON.stringify({ time: Math.floor(s.time), run: s.run, layer: s.layer, loop: s.meta.loop }),
      data: game.exportSave(),
    });
  }

  function received(content: string): void {
    let cloud: GameState;
    try {
      cloud = importText(content).state;
    } catch {
      problem = 'The Galaxy cloud save could not be read. It will be replaced.';
      ready = true;
      return push();
    }
    const local = game.state;
    const fresh = local.time < FRESH_SECONDS && local.runs.length === 0 && local.meta.loop === 1;
    if (!game.persistent || fresh) {
      game.importSave(content);
      if (!game.persistent) game.notice = null;
    } else if (cloud.time > local.time + AHEAD_SECONDS) {
      offer = { text: content, state: cloud };
      game.notice = `Your Galaxy cloud save is further along (${describe(cloud)}). Choose which to keep in the menu.`;
    }
    ready = true;
  }

  window.addEventListener('message', (e) => {
    if (e.origin !== ORIGIN || typeof e.data !== 'object' || e.data === null) return;
    const d = e.data as Record<string, unknown>;
    if (d.type === 'info') {
      supported = d.galaxy === true && d.api_version === API_VERSION;
      loggedIn = supported && d.logged_in === true;
      if (loggedIn && !asked) {
        asked = true;
        send({ action: 'load', slot: SLOT });
      }
    } else if (d.type === 'save_content' && d.slot === SLOT && !ready) {
      if (d.error !== true && typeof d.content === 'string') received(d.content);
      else if (d.message === 'empty_slot') ready = true;
      else {
        // Without knowing what the slot holds, uploading could overwrite a longer game.
        asked = false;
        problem = ERRORS[String(d.message)] ?? ERRORS.server_error!;
      }
    } else if (d.type === 'saved') {
      problem = d.error === true ? ERRORS[String(d.message)] ?? ERRORS.server_error! : null;
      if (d.error !== true) {
        savedOnce = true;
        if (!game.persistent) game.notice = null;
      }
      if (d.message === 'no_account') loggedIn = false;
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) push(); });
  send({ action: 'supports', saving: true, eval: false });
  send({ action: 'info' });

  return {
    status() {
      if (!supported) return 'Galaxy cloud saves: not connected.';
      if (!loggedIn) return `Galaxy cloud saves: ${ERRORS.no_account}`;
      if (problem) return `Galaxy cloud saves: ${problem}`;
      if (offer) return `Galaxy cloud saves: a save further along is waiting (${describe(offer.state)}).`;
      return savedOnce ? 'Galaxy cloud saves: on, saved about once a minute.' : 'Galaxy cloud saves: on.';
    },
    offered: () => (offer ? describe(offer.state) : null),
    accept() {
      if (!offer) return;
      game.importSave(offer.text);
      offer = null;
      game.notice = null;
    },
    decline() {
      if (!offer) return;
      offer = null;
      game.notice = null;
      push();
    },
    push,
    clear() {
      offer = null;
      if (supported && loggedIn) send({ action: 'delete', slot: SLOT });
    },
    frame(now) {
      if (now - pushedAt > PUSH_MS || (pushedRun !== -1 && pushedRun !== game.state.run)) push();
    },
  };
}
