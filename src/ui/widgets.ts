import type { GameState, UiApi } from '../core/types.ts';
import { postDefs } from '../core/attention.ts';
import { clamp01 } from '../core/math.ts';
import { h, setAttr, setText, show } from './dom.ts';

export interface ProgressBar { el: HTMLElement; set(fraction: number, label?: string): void }

export function createProgressBar(): ProgressBar {
  const fill = h('div', { class: 'bar-fill' });
  const text = h('span', { class: 'bar-text num' });
  const el = h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill, text);
  return {
    el,
    set(fraction, label = '') {
      const f = clamp01(fraction);
      fill.style.transform = `scaleX(${f.toFixed(4)})`;
      setAttr(el, 'aria-valuenow', String(Math.round(f * 100)));
      setText(text, label);
    },
  };
}

export interface GaugeOptions {
  label: string;
  min?: number;
  max?: number;
  /** Tick marks, for example a failure limit. */
  marks?: { at: number; label: string }[];
  format?: (v: number) => string;
}
export interface Gauge {
  el: HTMLElement;
  /** `halfWidth` draws the uncertainty band; 0 hides it. */
  set(value: number, halfWidth?: number): void;
}

export function createGauge(o: GaugeOptions): Gauge {
  const min = o.min ?? 0, max = o.max ?? 100;
  const pos = (v: number) => clamp01((v - min) / (max - min)) * 100;
  const fmt = o.format ?? ((v: number) => v.toFixed(0));
  const band = h('div', { class: 'gauge-band' });
  const needle = h('div', { class: 'gauge-needle' });
  const value = h('span', { class: 'num' });
  const marks = (o.marks ?? []).map((m) =>
    h('div', { class: 'gauge-mark', style: `left:${pos(m.at)}%`, tip: m.label }));
  const el = h('div', { class: 'gauge' },
    h('div', { class: 'row' }, h('span', {}, o.label), value),
    h('div', { class: 'gauge-track' }, band, ...marks, needle));
  return {
    el,
    set(v, halfWidth = 0) {
      const lo = pos(v - halfWidth), hi = pos(v + halfWidth);
      band.style.left = `${lo}%`;
      band.style.width = `${hi - lo}%`;
      needle.style.left = `${pos(v)}%`;
      setText(value, halfWidth > 0.05 ? `${fmt(v)} ± ${fmt(halfWidth)}` : fmt(v));
    },
  };
}

export interface PipPost { el: HTMLElement; id: string; update(): void }

const LONG_PRESS_MS = 450;

/** Post button: click adds a pip, right-click or long press removes one. Call update() each frame. */
export function createPipPost(api: UiApi, id: string): PipPost {
  const glyph = h('span', { class: 'post-glyph' });
  const label = h('span', { class: 'post-label' });
  const dots = h('span', { class: 'post-dots num' });
  const change = (delta: number) => { if (!api.readOnly) api.engine('placePip', { post: id, delta }); };
  let pressTimer = 0, longPressed = false;
  const cancelPress = () => clearTimeout(pressTimer);
  const el = h('button', {
    class: 'post', type: 'button', 'data-post': id,
    onclick: () => { if (!longPressed) change(1); longPressed = false; },
    oncontextmenu: (e: Event) => { e.preventDefault(); if (!longPressed) change(-1); },
    onpointerdown: (e: PointerEvent) => {
      longPressed = false;
      if (e.pointerType !== 'mouse') pressTimer = window.setTimeout(() => { longPressed = true; change(-1); }, LONG_PRESS_MS);
    },
    onpointerup: cancelPress, onpointerleave: cancelPress, onpointercancel: cancelPress,
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=') change(1);
      else if (e.key === '-') change(-1);
      else return;
      e.preventDefault();
      e.stopPropagation();
    },
  }, glyph, label, dots);
  return {
    el, id,
    update() {
      const ctx = api.ctx();
      const state = api.state();
      const def = currentPosts(api).find((p) => p.id === id);
      show(el, def !== undefined);
      if (!def) return;
      const total = ctx.pipsPlaced(id), here = ctx.pips(id);
      setText(glyph, def.glyph ?? '');
      setText(label, def.label);
      setText(dots, '●'.repeat(here) + '◌'.repeat(total - here) + (def.max ? '·'.repeat(Math.max(0, def.max - total)) : total ? '' : '○'));
      const eta = state.attention.transit.find((t) => t.post === id)?.remaining;
      setAttr(el, 'data-tip', [def.hint, eta !== undefined ? `Arrives in ${eta.toFixed(0)} s.` : '', 'Click to add a pip, right-click to remove.']
        .filter(Boolean).join(' '));
      setAttr(el, 'data-active', total > 0 ? '1' : null);
    },
  };
}

let postCache: { key: unknown; frame: number; posts: ReturnType<typeof readPosts> } | null = null;
const readPosts = (api: UiApi) => postDefs(api.state() as GameState);
/** Post definitions, computed once per animation frame however many widgets ask. */
export function currentPosts(api: UiApi) {
  const frame = Math.floor(performance.now() / 8);
  if (!postCache || postCache.key !== api.state() || postCache.frame !== frame) {
    postCache = { key: api.state(), frame, posts: readPosts(api) };
  }
  return postCache.posts;
}

/** Shows `data-tip` texts for hovered or focused elements. Installed once by the shell. */
export function installTooltips(): void {
  const tip = h('div', { class: 'tooltip', role: 'tooltip' });
  show(tip, false);
  document.body.append(tip);
  const open = (e: Event) => {
    const target = (e.target as Element | null)?.closest?.('[data-tip]');
    const text = target?.getAttribute('data-tip');
    show(tip, Boolean(text));
    if (!target || !text) return;
    // Modal dialogs are in the top layer, so the tooltip has to live inside them.
    (target.closest('dialog') ?? document.body).append(tip);
    setText(tip, text);
    const r = target.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    // Beside the right column, so that the next shop item stays readable.
    if (target.closest('.side') && r.left > box.width + 16) {
      tip.style.left = `${Math.max(8, Math.min(r.left, target.closest('.side')!.getBoundingClientRect().left) - box.width - 8)}px`;
      tip.style.top = `${Math.min(r.top, window.innerHeight - box.height - 8)}px`;
      return;
    }
    const left = Math.min(Math.max(8, r.left), window.innerWidth - box.width - 8);
    const below = r.bottom + 6 + box.height < window.innerHeight;
    tip.style.left = `${left}px`;
    tip.style.top = `${below ? r.bottom + 6 : Math.max(4, r.top - box.height - 6)}px`;
  };
  document.addEventListener('pointerover', open);
  document.addEventListener('focusin', open);
  document.addEventListener('pointerdown', () => show(tip, false));
}
