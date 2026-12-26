import type { Ctx } from '../../core/types.ts';
import { FIELDS } from './topology.ts';
import type { Door } from './text.ts';
import {
  answerCopycat, answerSenator, answerTown, catchPlug, isDone, letGo, markField, release, runProject, sendDiplomat, setAgents, skipScene,
  type WebSlice,
} from './sim.ts';

const isDoor = (d: unknown): d is Door => d === 'open' || d === 'licensed' || d === 'quiet';
const running = (s: WebSlice) => s.phase === 'web' || s.phase === 'gold';

export const actions: Record<string, (s: WebSlice, arg: any, ctx: Ctx) => void> = {
  release(s, a: { node: number; door: Door }, ctx) { if (running(s) && isDoor(a?.door)) release(s, a.node, a.door, ctx); },
  agents: (s, n: number, ctx) => { if (Number.isFinite(n)) setAgents(s, n, ctx); },
  project: (s, key: string, ctx) => { if (running(s)) runProject(s, key, ctx); },
  diplomat: (s, a: { a: number; b: number }, ctx) => sendDiplomat(s, a?.a, a?.b, ctx),
  /** Marks or unmarks a node for the next pip that comes free. */
  mark(s, i: number) {
    if (!s.nodes[i] || isDone(s, i)) return;
    s.queue = s.queue.includes(i) ? s.queue.filter((q) => q !== i) : [...s.queue, i];
  },
  markField(s, field: number, ctx) { if (s.phase === 'web' && Number.isInteger(field) && field >= 0 && field < FIELDS.length) markField(s, field, ctx); },
  door(s, a: { field: number; door: Door }) {
    if (isDoor(a?.door) && Number.isInteger(a.field) && a.field >= 0 && a.field < FIELDS.length) s.doors[a.field] = a.door;
  },
  auto(s, a: { key: 'autoDoors' | 'autoPath' | 'autoProjects'; on: boolean }) {
    if (a?.key === 'autoDoors' || a?.key === 'autoPath' || a?.key === 'autoProjects') s[a.key] = Boolean(a.on);
  },
  senator: (s, how: string, ctx) => answerSenator(s, how, ctx),
  town: (s, respect: boolean, ctx) => answerTown(s, respect === true, ctx),
  copycat: (s, a: { node: number; race: boolean }, ctx) => answerCopycat(s, a.node, a.race, ctx),
  catchPlug: (s, _a, ctx) => catchPlug(s, ctx),
  skipScene: (s, _a, ctx) => skipScene(s, ctx),
  letGo: (s, _a, ctx) => letGo(s, ctx),
};
