import type { GameState, LogKind } from './types.ts';
import { LOG_CAP } from '../config/meta.ts';

export function addStat(state: GameState, key: string, amount = 1): void {
  state.stats[key] = (state.stats[key] ?? 0) + amount;
}

export function addLog(state: GameState, text: string, kind: LogKind = 'narration'): void {
  addStat(state, 'engine.logged');
  state.log.push({ n: state.stats['engine.logged']!, time: state.time, text, kind });
  if (state.log.length > LOG_CAP) state.log.splice(0, state.log.length - LOG_CAP);
}
