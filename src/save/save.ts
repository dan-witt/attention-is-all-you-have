import type { Decision, GameState } from '../core/types.ts';
import { TICK } from '../config/meta.ts';
import { getCtx } from '../core/ctx.ts';
import { getModule } from '../core/registry.ts';
import { step } from '../core/engine.ts';
import { enterLayer, restartRun } from '../core/reset.ts';
import { addLog } from '../core/log.ts';
import { STATE_VERSION, blankState } from '../core/state.ts';

export interface SaveFile {
  version: number;
  /** Wall-clock milliseconds, used for offline progress. */
  savedAt: number;
  state: GameState;
}
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'aiayh.save';
const BACKUPS = ['aiayh.backup1', 'aiayh.backup2'];
const ROTATE_MS = 5 * 60 * 1000;
/** Long enough to reach the work that layers do once a second. */
const PROBE_SECONDS = 2;

/** migrations[v] turns a version v state into version v + 1. */
const migrations: Record<number, (state: any) => void> = {
  // Version 2 added `prefs` and `meta.inherited`, and allows no open decisions behind a reset screen.
  1(state) {
    state.prefs = {};
    if (isObject(state.meta)) state.meta.inherited = null;
    if (state.pending) state.decisions = [];
  },
};

export const serialise = (state: GameState, savedAt: number): string =>
  JSON.stringify({ version: STATE_VERSION, savedAt, state } satisfies SaveFile);

const isObject = (x: unknown): x is Record<string, any> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** Adds keys missing from `target`, descending into plain objects. Existing and unknown keys stay. */
function fillDefaults(target: Record<string, any>, defaults: Record<string, any>): void {
  for (const [k, v] of Object.entries(defaults)) {
    if (!(k in target)) target[k] = v;
    else if (isObject(v) && isObject(target[k])) fillDefaults(target[k], v);
  }
}

const isFinite = (x: unknown): boolean =>
  typeof x === 'number' ? Number.isFinite(x) : typeof x !== 'object' || x === null || Object.values(x).every(isFinite);

/** Whether the active layer can run on its slice. Slices written by an older version may lack nested fields. */
function runs(state: GameState): boolean {
  try {
    const probe = structuredClone(state);
    probe.pending = null;
    const m = getModule(probe.layer), ctx = getCtx(probe), slice = probe.slices[probe.layer]!;
    m.posts(slice, ctx);
    m.goal(slice, ctx);
    m.headline(slice, ctx);
    m.voluntary(slice, ctx);
    for (let i = 0; i < PROBE_SECONDS / TICK; i++) step(probe, TICK);
    return isFinite(probe);
  } catch {
    return false;
  }
}

function repair(state: GameState): void {
  if (runs(state)) return;
  state.pending = null;
  try {
    restartRun(state);
  } catch {
    enterLayer(state, state.layer);
  }
  if (!runs(state)) enterLayer(state, state.layer);
  addLog(state, 'This run was saved by an older version and starts over. Everything lasting was kept.', 'system');
}

/** Throws if the text is not a usable save. */
export function parse(text: string): SaveFile {
  const file: unknown = JSON.parse(text);
  if (!isObject(file) || !isObject(file.state) || typeof file.version !== 'number') throw new Error('not a save file');
  if (file.version > STATE_VERSION) throw new Error('save is from a newer version');
  for (let v = file.version; v < STATE_VERSION; v++) migrations[v]?.(file.state);
  const state = file.state;
  fillDefaults(state, blankState(0));
  state.version = STATE_VERSION;
  const slice = state.slices[state.layer];
  if (!slice) throw new Error('save has no active layer');
  // Fields added to a layer's slice since the save was written get their initial values.
  const probe = structuredClone(state) as GameState;
  const initial = getModule(state.layer).init(getCtx(probe), null);
  for (const [k, v] of Object.entries(initial)) if (!(k in slice)) slice[k] = v;
  state.decisions = state.decisions.filter((d: Decision) => d.options.every((o) => !o.action || o.action in getModule(d.layer).actions));
  repair(state as GameState);
  return { version: STATE_VERSION, savedAt: Number(file.savedAt) || 0, state: state as GameState };
}

export function exportText(state: GameState, savedAt: number): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(serialise(state, savedAt))) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function importText(text: string): SaveFile {
  const binary = atob(text.trim());
  return parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
}

export function saveTo(store: Store, state: GameState, now: number): void {
  const previous = store.getItem(KEY);
  const rotatedAt = Number(store.getItem('aiayh.rotatedAt')) || 0;
  if (previous && now - rotatedAt >= ROTATE_MS) {
    const first = store.getItem(BACKUPS[0]!);
    if (first) store.setItem(BACKUPS[1]!, first);
    store.setItem(BACKUPS[0]!, previous);
    store.setItem('aiayh.rotatedAt', String(now));
  }
  store.setItem(KEY, serialise(state, now));
}

/** `recovered` is true when the main save was unreadable and a backup was used. */
export function loadFrom(store: Store): { file: SaveFile | null; recovered: boolean; failed: boolean } {
  let failed = false;
  for (const key of [KEY, ...BACKUPS]) {
    const text = store.getItem(key);
    if (!text) continue;
    try {
      return { file: parse(text), recovered: failed, failed };
    } catch (e) {
      console.warn(`${key} could not be read`, e);
      failed = true;
    }
  }
  return { file: null, recovered: false, failed };
}

export function clearSaves(store: Store): void {
  for (const key of [KEY, ...BACKUPS, 'aiayh.rotatedAt']) store.removeItem(key);
}
