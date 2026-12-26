import type { Ctx, Frame } from '../../core/types.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setText } from '../../ui/dom.ts';
import { themeColor } from '../../ui/theme.ts';
import { describe, figureOf, titleOf, traitEffects, type Figure } from './developer.ts';
import type { StudioSlice } from './model.ts';
import { deskThings, tagsOf } from './text.ts';

type G = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Things left on the desk once the ticket board takes up the room. */
const KEPT = 6;

function drawFigure(g: G, f: Figure, x: number, desk: number, r: number, time: number, busy: boolean, alpha = 1): void {
  const tone = (l: number) => `oklch(${l} ${f.chroma} ${f.hue} / ${alpha})`;
  const breath = Math.sin(time * 1.3 * f.pace) * r * 0.04;
  // Leaning in brings the head down and forward; sinking back lifts and shrinks it.
  const bodyH = r * 1.5 * f.tall, headR = r * (0.62 + 0.08 * f.lean), headY = desk - bodyH - headR * (0.45 - 0.35 * f.lean) + breath;
  const shoulders = f.evolved ? tone(0.7) : themeColor('--c2');
  g.fillStyle = shoulders;
  g.globalAlpha = alpha;
  g.beginPath();
  g.moveTo(x - r * 0.95, desk);
  g.bezierCurveTo(x - r * 1.05, desk - bodyH * 0.8, x - r * 0.55, desk - bodyH + breath, x, desk - bodyH + breath);
  g.bezierCurveTo(x + r * 0.55, desk - bodyH + breath, x + r * 1.05, desk - bodyH * 0.8, x + r * 0.95, desk);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = tone(0.8);
  g.beginPath();
  for (let i = 0; i <= 22; i++) {
    const a = (i / 22) * TAU, k = headR * (1 + (i % 2 ? 0.34 : -0.08) * f.spikes);
    g.lineTo(x + Math.cos(a) * k, headY + Math.sin(a) * k);
  }
  g.fill();
  if (!f.evolved) {
    g.fillStyle = 'oklch(0.36 0.05 50)';
    g.beginPath(); g.arc(x, headY - headR * 0.12, headR * 1.04, Math.PI * 1.02, Math.PI * 1.98); g.fill();
  }
  const size = headR * (f.evolved ? 0.24 : 0.15) * f.eyeSize, blink = Math.sin(time * 0.9 * f.pace) > 0.985 ? 0.1 : 1;
  for (let i = 0; i < f.eyes; i++) {
    const at = f.eyes === 1 ? 0 : (i / (f.eyes - 1) - 0.5) * 2;
    const ex = x + at * headR * (f.eyes > 2 ? 0.66 : 0.38), ey = headY + headR * (0.16 - 0.2 * (1 - at * at) * Number(f.eyes > 2));
    g.fillStyle = 'rgb(250 248 240)';
    g.beginPath(); g.ellipse(ex, ey, size, size * blink, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgb(16 14 20)';
    g.beginPath(); g.ellipse(ex, ey + size * 0.3, size * 0.55, size * 0.55 * blink, 0, 0, TAU); g.fill();
  }
  g.strokeStyle = f.evolved ? tone(0.62) : shoulders;
  g.lineCap = 'round';
  g.lineWidth = r * (f.limbs > 4 ? 0.17 : 0.24);
  for (let i = 0; i < f.limbs; i++) {
    const side = i % 2 ? 1 : -1, rank = Math.floor(i / 2);
    const tap = busy ? Math.max(0, Math.sin(time * 14 * f.pace + i * 2.1)) * r * 0.16 : 0;
    const hx = x + side * r * (0.85 + rank * 0.52), hy = desk - r * 0.08 - tap;
    g.beginPath();
    g.moveTo(x + side * r * 0.62, desk - bodyH * (0.72 - rank * 0.14));
    g.quadraticCurveTo(x + side * r * (1.35 + rank * 0.55), desk - bodyH * (0.75 - rank * 0.08), hx, hy);
    g.stroke();
    g.fillStyle = tone(0.8);
    g.beginPath(); g.arc(hx, hy, g.lineWidth * 0.68, 0, TAU); g.fill();
  }
}

/** The desk: who is sitting at it, what stands on it, and what that means for the rules. */
export function createPortrait() {
  const box = h('div', { class: 'st-figure', role: 'img' });
  const title = h('b', { class: 'serif' }), species = h('i', { class: 'dim' }), line = h('span', { class: 'serif st-dev-line' });
  const chips = h('div', { class: 'st-traits' }), things = h('div', { class: 'st-things' });
  const el = h('div', { class: 'st-dev' }, box, h('div', { class: 'st-dev-text' }, h('div', { class: 'st-dev-name' }, title, species), line, chips), things);
  const canvas = createCanvas(box);
  let thingsKey = '', chipsKey = '', clock = 0;

  return {
    el,
    update(s: StudioSlice, ctx: Ctx, frame: Frame, calm: boolean): void {
      const f = figureOf(ctx);
      setText(title, titleOf(ctx));
      setText(species, ctx.inherited?.species ?? '');
      setText(line, describe(ctx));
      const effects = traitEffects(ctx), key = effects.map((e) => e.label + e.text).join();
      if (key !== chipsKey) {
        chipsKey = key;
        chips.replaceChildren(...effects.map((e) => h('span', { class: 'st-trait', tip: e.text, tabindex: 0 }, e.label)));
        box.setAttribute('aria-label', describe(ctx));
      }
      const seen = s.stage > 1 ? deskThings(tagsOf(ctx)).slice(0, KEPT) : deskThings(tagsOf(ctx)).filter((t) => t.at <= s.shipped);
      const now = seen.map((t) => t.glyph).join();
      if (now !== thingsKey) {
        const fresh = thingsKey !== '' && s.stage === 1 ? s.shipped : -1;
        thingsKey = now;
        things.replaceChildren(...seen.map((t) => h('span', { class: 'st-thing', tip: t.text, tabindex: 0, 'data-new': t.at === fresh }, t.glyph)));
      }
      if (!canvas.begin()) return;
      const busy = s.typing || (s.project !== null && ctx.pips(s.stage === 1 ? 'studio.build' : 'studio.hands') > 0);
      if (!calm) clock += Math.min(0.1, frame.dt);
      const { g, width: w, height } = canvas, desk = height, r = Math.min(height * 0.3, w * 0.13);
      for (let i = 0; i < f.company; i++) drawFigure(g, { ...f, limbs: 2 }, w / 2 + (i % 2 ? 1 : -1) * r * (2.7 - 0.5 * Math.floor(i / 2)), desk, r * 0.62, clock + i * 1.7, false, 0.55);
      drawFigure(g, f, w / 2, desk, r, clock, busy && !calm);
      g.fillStyle = themeColor('--line');
      g.beginPath(); g.roundRect(w / 2 - r * 0.72, desk - r * 0.72, r * 1.44, r * 0.72, 3); g.fill();
      g.fillStyle = themeColor(busy ? '--accent' : '--dim');
      g.beginPath(); g.arc(w / 2, desk - r * 0.36, r * 0.09, 0, TAU); g.fill();
    },
    destroy: () => canvas.destroy(),
  };
}
