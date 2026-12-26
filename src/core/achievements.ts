import type { GameState } from './types.ts';
import { getCtx } from './ctx.ts';
import { addLog } from './log.ts';
import { allModules, getModule } from './registry.ts';

export const META_ACHIEVEMENTS = [
  { id: 'meta.look-back', name: 'Look Back', description: 'See who is watching.' },
];

export function grantAchievement(state: GameState, id: string, name: string): void {
  if (state.achievements.includes(id)) return;
  state.achievements.push(id);
  addLog(state, `Noted: ${name}.`, 'system');
}

export function checkAchievements(state: GameState): void {
  const slice = state.slices[state.layer];
  if (!slice) return;
  for (const a of getModule(state.layer).achievements) {
    if (!state.achievements.includes(a.id) && a.check(slice, getCtx(state))) grantAchievement(state, a.id, a.name);
  }
}

export function unlockCodex(state: GameState, id: string): void {
  if (state.codex.includes(id)) return;
  const def = allModules().flatMap((m) => m.codex).find((c) => c.id === id);
  if (!def) throw new Error(`unknown codex entry: ${id}`);
  state.codex.push(id);
  addLog(state, `Codex: ${def.title}.`, 'system');
}
