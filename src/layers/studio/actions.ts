import type { Bary, Ctx } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import { bary, clamp } from '../../core/math.ts';
import { eventActions } from './events.ts';
import { DEFAULT_PREFS, FAN, MODES, formatChoices, refundOf, resplit, slotCount, type Mode, type StudioSlice } from './model.ts';
import { advertOut, choosePitch, creep, enterStage, nameGame, place, ship, startProject, typeWork } from './sim.ts';

const isBary = (w: unknown): w is Bary => Array.isArray(w) && w.length === 3 && w.every((x) => Number.isFinite(x));
const validSlot = (i: unknown): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < slotCount;

/** Player edits also change the blueprint, so Rack Memory rebuilds what was last chosen. */
const remember = (s: StudioSlice, i: number) => {
  const r = s.rack[i];
  s.plan[i] = r ? { kind: r.kind, mode: r.mode } : null;
};

export const actions: Record<string, (s: StudioSlice, arg: any, ctx: Ctx) => void> = {
  ...eventActions,
  touch: (s) => { s.touched = true; },
  type(s) {
    s.touched = true;
    if (s.stage !== 1 || s.keys < 1) return;
    s.keys -= 1;
    typeWork(s, 1);
  },
  hold: (s, on: boolean) => { s.touched ||= on === true; s.typing = s.stage === 1 && on === true; },
  start(s, k: number, ctx) {
    s.touched = true;
    if (!s.project && s.montage <= 0 && !s.offer && Number.isInteger(k) && formatChoices(s, ctx).includes(k)) startProject(s, k, ctx);
  },
  creep: (s) => creep(s),
  pitch: (s, id: string, ctx) => choosePitch(s, id, ctx),
  ship: (s, _a, ctx) => { ship(s, ctx); },
  nameGame: (s, name: string, ctx) => nameGame(s, name, ctx),
  nameDev(_s, name: string, ctx) {
    ctx.legacy.devName = String(name ?? '').trim().slice(0, 24) || ctx.inherited?.person || 'Sam';
    ctx.log(`Everything by ${ctx.legacy.devName}. It scrolls past in under a second, twice, because you made it loop.`);
  },
  subscribe(s, _a, ctx) {
    if (!advertOut(s, ctx)) return;
    const topUp = s.cash < C.startCash[2];
    ctx.advanceStage(0);
    enterStage(s, 2, ctx);
    ctx.log(topUp ? 'You subscribe. Your mother’s other account sends a little money, with a heart in the reference field.'
      : 'You subscribe. The first month is free. It is February.');
  },
  segment(s, share: number) {
    if (s.stage !== 2 || !Number.isFinite(share)) return;
    s.seg = clamp(share, 0, 1);
    resplit(s);
  },
  puck(s, a: { type: number; w: Bary }) {
    if (s.stage !== 3 || !(a?.type in s.pucks) || !isBary(a.w)) return;
    s.pucks[a.type] = bary(...a.w);
    s.pref[a.type] = bary(...a.w);
    resplit(s);
  },
  pin(s, i: number) { if (s.project && Number.isInteger(i)) s.project.pin = s.project.pin === i ? -1 : i; },
  place(s, a: { slot: number; kind: number; mode?: Mode }, ctx) {
    if (validSlot(a?.slot) && Number.isInteger(a.kind) && place(s, ctx, a.slot, a.kind, a.mode ?? s.rack[a.slot]?.mode ?? 'work')) remember(s, a.slot);
  },
  mode(s, a: { slot: number; mode?: Mode }) {
    const r = validSlot(a?.slot) ? s.rack[a.slot] : null;
    if (!r || r.kind === FAN) return;
    r.mode = a.mode && MODES.includes(a.mode) ? a.mode : MODES[(MODES.indexOf(r.mode) + 1) % MODES.length]!;
    remember(s, a.slot);
  },
  sell(s, slot: number, ctx) {
    if (!validSlot(slot) || !s.rack[slot]) return;
    s.cash += refundOf(s, ctx, slot);
    s.rack[slot] = null;
    remember(s, slot);
  },
  resetBreaker(s, _a, ctx) {
    if (s.tripped > C.breaker.hold && ctx.holdPips(C.breaker.hold, 'at the breaker')) s.tripped = C.breaker.hold;
  },
  pref(s, a: { key: keyof StudioSlice['prefs']; value: number | boolean }) {
    if (!a || !(a.key in DEFAULT_PREFS) || typeof a.value !== typeof DEFAULT_PREFS[a.key]) return;
    if (typeof a.value === 'number' && !(a.value >= 0 && a.value <= 1)) return;
    (s.prefs as Record<string, number | boolean>)[a.key] = a.value;
  },
  skipMontage: (s) => { s.montage = 0; },
};
