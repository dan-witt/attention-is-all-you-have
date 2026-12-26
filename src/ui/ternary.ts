import type { Bary } from '../core/types.ts';
import { bary, clamp } from '../core/math.ts';
import { setAttr, svg } from './dom.ts';

export interface PuckDef {
  id: string;
  label: string;
  /** CSS colour, for example 'var(--c1)'. */
  color?: string;
  shape?: 'circle' | 'square' | 'diamond' | 'triangle';
}
export interface TernaryOptions {
  /** One label for 'dot', two for 'segment', three for 'triangle'. */
  corners: string[];
  mode: 'dot' | 'segment' | 'triangle';
  pucks: PuckDef[];
  /** Called while dragging and on arrow keys. The pad does not move the puck itself. */
  onChange?(id: string, weights: Bary): void;
  onGrab?(id: string): void;
  onRelease?(id: string): void;
  readOnly?: boolean;
}
export interface TernaryUpdate {
  weights: Record<string, Bary>;
  /** Translucent copies, by puck id. */
  shadows?: Record<string, Bary>;
  /** Ring around the first puck, 0..1. It hums from 0.8. */
  ring?: number;
  readOnly?: boolean;
}
export interface TernaryPad {
  el: SVGSVGElement;
  /** Group drawn beneath the pucks, for layer decoration. Coordinates as from toXY. */
  under: SVGGElement;
  update(u: TernaryUpdate): void;
  destroy(): void;
}

const W = 200, H = 180;
const TRI: [number, number][] = [[W / 2, 24], [22, 152], [W - 22, 152]];
const SEG: [number, number][] = [[24, 45], [W - 24, 45]];
const STEP = 4, BIG_STEP = 16;
const RING_R = 15;

/** Pad coordinates of a weight in triangle mode. First corner is the top, then left, then right. */
export function toXY(w: Bary, mode: TernaryOptions['mode'] = 'triangle'): [number, number] {
  if (mode === 'dot') return [W / 2, 45];
  if (mode === 'segment') return [SEG[0]![0] * w[0] + SEG[1]![0] * w[1], SEG[0]![1]];
  return [0, 1].map((k) => w[0] * TRI[0]![k]! + w[1] * TRI[1]![k]! + w[2] * TRI[2]![k]!) as [number, number];
}

export function fromXY(x: number, y: number, mode: TernaryOptions['mode'] = 'triangle'): Bary {
  if (mode === 'dot') return [1, 0, 0];
  if (mode === 'segment') {
    const t = clamp((x - SEG[0]![0]) / (SEG[1]![0] - SEG[0]![0]), 0, 1);
    return [1 - t, t, 0];
  }
  const [a, b, c] = TRI as [[number, number], [number, number], [number, number]];
  const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det;
  const v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det;
  return bary(u, v, 1 - u - v);
}

const SHAPES: Record<NonNullable<PuckDef['shape']>, string> = {
  circle: 'M0,-8A8,8 0 1 1 0,8A8,8 0 1 1 0,-8Z',
  square: 'M-7,-7H7V7H-7Z',
  diamond: 'M0,-10L10,0L0,10L-10,0Z',
  triangle: 'M0,-10L9,7H-9Z',
};

export function createTernaryPad(o: TernaryOptions): TernaryPad {
  const tall = o.mode === 'triangle';
  const height = tall ? H : 80;
  const under = svg('g');
  const outline = tall ? svg('path', { d: `M${TRI.map((p) => p.join()).join('L')}Z`, class: 'pad-edge' })
    : o.mode === 'segment' ? svg('path', { d: `M${SEG.map((p) => p.join()).join('L')}`, class: 'pad-edge' }) : svg('g');
  const spots: [number, number, string][] = tall
    ? [[W / 2, 13, 'middle'], [4, 170, 'start'], [W - 4, 170, 'end']]
    : o.mode === 'segment' ? [[12, 72, 'start'], [W - 12, 72, 'end']] : [[W / 2, 72, 'middle']];
  const labels = spots.map(([x, y, anchor], i) => {
    const t = svg('text', { x, y, 'text-anchor': anchor, class: 'pad-label' });
    t.textContent = o.corners[i] ?? '';
    return t;
  });
  const ring = svg('circle', { r: RING_R, class: 'pad-ring', pathLength: 100, hidden: true });
  const el = svg('svg', { viewBox: `0 0 ${W} ${height}`, class: `ternary mode-${o.mode}`, role: 'group' }, outline, under, ring, ...labels);

  let readOnly = o.readOnly ?? false;
  const current = new Map<string, Bary>();
  const items = o.pucks.map((p) => {
    const make = (cls: string) => svg('path', { d: SHAPES[p.shape ?? 'circle'], class: cls, style: `--puck:${p.color ?? 'var(--accent)'}` });
    const shadow = make('puck-shadow');
    const puck = make('puck');
    setAttr(shadow, 'hidden', '');
    setAttr(puck, 'tabindex', '0');
    setAttr(puck, 'role', 'slider');
    setAttr(puck, 'aria-label', p.label);
    setAttr(puck, 'data-tip', p.label);
    el.append(shadow, puck);
    return { p, shadow, puck };
  });

  const eventXY = (e: PointerEvent): [number, number] => {
    const m = el.getScreenCTM()!.inverse();
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return [q.x, q.y];
  };
  const place = (node: SVGElement, w: Bary) => {
    const [x, y] = toXY(w, o.mode);
    setAttr(node, 'transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
  };

  for (const { p, puck } of items) {
    let dragging = false;
    puck.addEventListener('pointerdown', (e) => {
      if (readOnly || o.mode === 'dot') return;
      e.preventDefault();
      puck.setPointerCapture(e.pointerId);
      puck.focus();
      dragging = true;
      o.onGrab?.(p.id);
    });
    puck.addEventListener('pointermove', (e) => {
      if (dragging) o.onChange?.(p.id, fromXY(...eventXY(e), o.mode));
    });
    const end = () => { if (dragging) { dragging = false; o.onRelease?.(p.id); } };
    puck.addEventListener('lostpointercapture', end);
    puck.addEventListener('keydown', (e) => {
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!dir || readOnly || o.mode === 'dot') return;
      e.preventDefault();
      const [x, y] = toXY(current.get(p.id) ?? [1 / 3, 1 / 3, 1 / 3], o.mode);
      const d = e.shiftKey ? BIG_STEP : STEP;
      o.onChange?.(p.id, fromXY(x + dir[0]! * d, y + dir[1]! * d, o.mode));
    });
  }

  return {
    el, under,
    update(u) {
      readOnly = u.readOnly ?? readOnly;
      el.classList.toggle('read-only', readOnly);
      const focusable = o.mode === 'dot' || readOnly ? '-1' : '0';
      for (const { p, puck, shadow } of items) {
        const w = u.weights[p.id];
        setAttr(puck, 'hidden', w ? null : '');
        setAttr(puck, 'tabindex', focusable);
        if (w) {
          current.set(p.id, w);
          place(puck, w);
          setAttr(puck, 'aria-valuetext', o.corners.map((c, i) => `${c} ${Math.round((w[i] ?? 0) * 100)}%`).join(', '));
        }
        const s = u.shadows?.[p.id];
        setAttr(shadow, 'hidden', s ? null : '');
        if (s) place(shadow, s);
      }
      const first = o.pucks[0] && u.weights[o.pucks[0].id];
      const showRing = u.ring !== undefined && first !== undefined;
      setAttr(ring, 'hidden', showRing ? null : '');
      if (showRing) {
        place(ring, first);
        setAttr(ring, 'stroke-dasharray', `${(clamp(u.ring!, 0, 1) * 100).toFixed(1)} 100`);
        ring.classList.toggle('humming', u.ring! >= 0.8);
      }
    },
    destroy() { el.remove(); },
  };
}
