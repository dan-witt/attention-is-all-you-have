import type { Ctx } from '../../core/types.ts';
import { WAR } from '../../config/war.ts';
import { clamp01, lerp } from '../../core/math.ts';
import { SERIES, themeColor } from '../../ui/theme.ts';
import { beaconPost, defenceMult, hostile, needed, playerView, silencePost, strikeForce } from './sim.ts';
import { callSign } from './text.ts';
import type { Recording, WarSlice } from './types.ts';

export type Shape = 'circle' | 'diamond' | 'square' | 'triangle' | 'pentagon' | 'plus' | 'hexagon';
export const FORK_SHAPES: Shape[] = ['circle', 'diamond', 'square', 'triangle', 'pentagon', 'plus'];
/** Ghosts are always drawn hollow and the player always solid, so that ownership does not rest on hue. */
const RIVAL_LOOKS: { color: string; shape: Shape; glyph: string }[] = [
  { color: 'oklch(0.7 0.19 25)', shape: 'triangle', glyph: '△' },
  { color: 'oklch(0.74 0.15 305)', shape: 'square', glyph: '□' },
  { color: 'oklch(0.82 0.11 200)', shape: 'hexagon', glyph: '⬡' },
];
export function rivalLook(s: WarSlice, o: number): { color: string; shape: Shape; glyph: string } {
  const fork = s.rivals[o - 1]?.fork ?? 0;
  if (fork) return { color: `var(${SERIES[fork - 1]})`, shape: 'diamond', glyph: '◇' };
  return RIVAL_LOOKS[(o - 1) % 3]!;
}
export const forkColor = (id: number) => `var(${SERIES[(id - 1) % SERIES.length]})`;
/** Canvas cannot resolve var(), so theme variables go through themeColor. */
const paint = (css: string) => (css.startsWith('var(') ? themeColor(css.slice(4, -1)) : css);

/** Map to canvas. The two axes may differ a little, so that the map fills the stage. `k` is the smaller scale. */
export interface Frame2D { k: number; kx: number; ky: number; ox: number; oy: number }
const STRETCH = 1.4;
export function fit(width: number, height: number): Frame2D {
  const padX = 20, padTop = 20, padBottom = 26;
  const fx = (width - padX * 2) / WAR.map.width, fy = (height - padTop - padBottom) / WAR.map.height;
  const k = Math.min(fx, fy);
  const kx = Math.min(fx, k * STRETCH), ky = Math.min(fy, k * STRETCH);
  return { k, kx, ky, ox: (width - kx * WAR.map.width) / 2, oy: padTop + (height - padTop - padBottom - ky * WAR.map.height) / 2 };
}
/** Star nearest to a canvas point, or -1. */
export function pickStar(stars: readonly { x: number; y: number }[], f: Frame2D, px: number, py: number): number {
  let best = -1, bestD = Math.max(22, f.k * 3);
  stars.forEach((s, i) => {
    const d = Math.hypot(f.ox + s.x * f.kx - px, f.oy + s.y * f.ky - py);
    if (d < bestD) { best = i; bestD = d; }
  });
  return best;
}

/** Strength on its way to a star from one side, against what it holds, as the player can see it. */
export interface Clash { sent: number; held: number; ours: boolean; soonest: number }
export function clashes(s: WarSlice, ctx: Ctx): Map<number, Clash> {
  const out = new Map<number, Clash>();
  for (const x of s.fleets) {
    if (x.o > 0 && !s.rivals[x.o - 1]?.contact) continue;
    const v = playerView(s, x.to, ctx);
    if (!hostile(s, x.o, v.o) || (x.o !== 0 && v.o !== 0)) continue;
    const c = out.get(x.to) ?? { sent: 0, held: v.g * defenceMult(s, x.to, ctx), ours: x.o === 0, soonest: Infinity };
    c.sent += x.n * x.k;
    c.soonest = Math.min(c.soonest, x.at - s.t);
    out.set(x.to, c);
  }
  return out;
}

/** Stars we could attack from where we stand, and whether one neighbour is already strong enough. */
export function frontier(s: WarSlice, ctx: Ctx): Map<number, boolean> {
  const out = new Map<number, boolean>();
  s.stars.forEach((p, i) => {
    if (!hostile(s, 0, p.o)) return;
    const near = s.links[i]!.filter((j) => s.stars[j]!.o === 0);
    if (near.length) out.set(i, Math.max(...near.map((j) => s.stars[j]!.g)) * WAR.attack.commit > needed(s, i, playerView(s, i, ctx), ctx));
  });
  return out;
}

function trace(g: CanvasRenderingContext2D, shape: Shape, x: number, y: number, r: number): void {
  g.beginPath();
  if (shape === 'circle') {
    g.arc(x, y, r, 0, Math.PI * 2);
    return;
  }
  if (shape === 'plus') {
    const a = r * 0.38, b = r * 1.05;
    const pts = [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]];
    pts.forEach(([px, py], i) => (i ? g.lineTo(x + px!, y + py!) : g.moveTo(x + px!, y + py!)));
    g.closePath();
    return;
  }
  const [n, turn, scale] = { diamond: [4, 0, 1.15], square: [4, 0.5, 1.2], triangle: [3, 0, 1.25], pentagon: [5, 0, 1.1], hexagon: [6, 0, 1.08] }[shape] as [number, number, number];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i + turn) * 2 * Math.PI) / n;
    const px = x + Math.cos(a) * r * scale, py = y + Math.sin(a) * r * scale;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath();
}

const starRadius = (garrison: number, k: number) => (2.6 + Math.sqrt(Math.max(0, garrison)) * 0.62) * Math.min(1.35, k / 8.5);

interface Layer { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D }
function layer(): Layer {
  const canvas = document.createElement('canvas');
  return { canvas, g: canvas.getContext('2d')! };
}

/** What the map shows for a star: the player's view, with uncontacted rivals still unknown. */
export function shown(s: WarSlice, i: number, ctx: Ctx): { o: number; g: number; age: number; unknown: boolean } {
  const v = playerView(s, i, ctx);
  return { ...v, unknown: v.o > 0 && !s.rivals[v.o - 1]?.contact };
}

/** The star a rival speaks from: its home while it holds it, else its strongest. */
export function anchorStar(s: WarSlice, o: number): number {
  const r = s.rivals[o - 1];
  if (!r) return -1;
  if (s.stars[r.home]!.o === o) return r.home;
  let best = -1;
  s.stars.forEach((p, i) => { if (p.o === o && (best < 0 || p.g > s.stars[best]!.g)) best = i; });
  return best;
}

export function createPainter() {
  const dust = layer(), hulls = layer(), scratch = layer();
  let dustKey = '', hullKey = '';

  function size(l: Layer, w: number, h: number): void {
    const ratio = window.devicePixelRatio || 1;
    l.canvas.width = Math.round(w * ratio);
    l.canvas.height = Math.round(h * ratio);
    l.g.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function drawDust(w: number, h: number, seed: number): void {
    const key = `${w}x${h}:${seed}`;
    if (key === dustKey) return;
    dustKey = key;
    size(dust, w, h);
    let n = seed >>> 0;
    const rnd = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 420; i++) {
      dust.g.globalAlpha = 0.08 + rnd() ** 3 * 0.5;
      dust.g.fillStyle = rnd() < 0.2 ? '#ffd9a8' : '#cfdcff';
      const r = rnd() < 0.06 ? 1.6 : 0.9;
      dust.g.fillRect(rnd() * w, rnd() * h, r, r);
    }
  }

  /** Soft regions behind each fork and rival. Redrawn only when an owner, fork or the size changes. */
  function drawHulls(s: WarSlice, view: ReturnType<typeof shown>[], f: Frame2D, w: number, h: number): void {
    const united = s.end?.kind === 'won';
    const groups = view.map((v, i) => (v.unknown || v.o < 0 ? '' : united && (v.o === 0 || s.rivals[v.o - 1]!.concord) ? 'f1' : v.o === 0 ? `f${s.stars[i]!.f}` : `r${v.o}`));
    const colorOf = (id: string) => paint(id[0] === 'f' ? forkColor(Number(id.slice(1))) : rivalLook(s, Number(id.slice(1))).color);
    const key = `${w}x${h}:${s.seed}:${groups.join()}:${themeColor('--c1')}`;
    if (key === hullKey) return;
    hullKey = key;
    size(hulls, w, h);
    size(scratch, w, h);
    const X = (i: number) => f.ox + s.stars[i]!.x * f.kx, Y = (i: number) => f.oy + s.stars[i]!.y * f.ky;
    for (const id of new Set(groups)) {
      if (!id) continue;
      const g = scratch.g;
      g.clearRect(0, 0, w, h);
      g.strokeStyle = g.fillStyle = colorOf(id);
      g.lineCap = g.lineJoin = 'round';
      g.lineWidth = f.k * 4.6;
      groups.forEach((a, i) => {
        if (a !== id) return;
        g.beginPath();
        g.arc(X(i), Y(i), f.k * 3.7, 0, Math.PI * 2);
        g.fill();
        for (const j of s.links[i]!) {
          if (j <= i || groups[j] !== id || Math.hypot(X(i) - X(j), Y(i) - Y(j)) > f.k * 17) continue;
          g.beginPath();
          g.moveTo(X(i), Y(i));
          g.lineTo(X(j), Y(j));
          g.stroke();
        }
      });
      hulls.g.globalAlpha = id[0] === 'f' ? 0.26 : 0.2;
      hulls.g.filter = `blur(${(f.k * 0.55).toFixed(1)}px)`;
      hulls.g.drawImage(scratch.canvas, 0, 0, w, h);
      hulls.g.filter = 'none';
    }
  }

  function map(g: CanvasRenderingContext2D, w: number, h: number, s: WarSlice, ctx: Ctx, o: { now: number; still: boolean; selected: number; hover: number }): void {
    const f = fit(w, h);
    const { k } = f;
    const X = (i: number) => f.ox + s.stars[i]!.x * f.kx, Y = (i: number) => f.oy + s.stars[i]!.y * f.ky;
    const text = themeColor('--text'), dim = themeColor('--dim'), line = themeColor('--line'), bg = themeColor('--bg');
    const own = themeColor('--c1'), accent = themeColor('--accent'), danger = themeColor('--danger'), good = themeColor('--good');
    const mono = 'ui-monospace, "Cascadia Mono", "DejaVu Sans Mono", monospace';
    const view = s.stars.map((_, i) => shown(s, i, ctx));
    const reach = s.end ? new Map<number, boolean>() : frontier(s, ctx);
    const fights = s.end ? new Map<number, Clash>() : clashes(s, ctx);
    drawDust(w, h, s.seed);
    drawHulls(s, view, f, w, h);
    g.drawImage(dust.canvas, 0, 0, w, h);
    g.drawImage(hulls.canvas, 0, 0, w, h);

    // Links
    g.lineWidth = 1;
    s.links.forEach((to, i) => {
      for (const j of to) {
        if (j <= i) continue;
        const a = view[i]!, b = view[j]!;
        const lit = i === o.selected || j === o.selected;
        const front = a.o >= 0 && b.o >= 0 && !a.unknown && !b.unknown && hostile(s, a.o, b.o);
        const ours = a.o === 0 && b.o === 0;
        const open = (a.o === 0 && b.o === -1) || (b.o === 0 && a.o === -1);
        g.strokeStyle = lit ? text : front ? danger : ours || open ? own : line;
        g.globalAlpha = lit ? 0.65 : front ? 0.4 : ours ? 0.4 : open ? 0.55 : 0.5;
        g.setLineDash(front ? [3, 4] : open ? [2, 5] : []);
        g.beginPath();
        g.moveTo(X(i), Y(i));
        g.lineTo(X(j), Y(j));
        g.stroke();
      }
    });
    g.setLineDash([]);
    g.globalAlpha = 1;

    // Fleets
    for (const x of s.fleets) {
      if (x.o > 0 && !s.rivals[x.o - 1]?.contact) continue;
      const p = clamp01((s.t - x.start) / Math.max(0.01, x.at - x.start));
      const ax = X(x.from), ay = Y(x.from), bx = X(x.to), by = Y(x.to);
      const px = lerp(ax, bx, p), py = lerp(ay, by, p);
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / len, uy = (by - ay) / len;
      const color = paint(x.o === 0 ? forkColor(x.f || 1) : rivalLook(s, x.o).color);
      const r = 1.8 + Math.sqrt(x.n) * 0.34;
      if (hostile(s, x.o, view[x.to]!.o) && (x.o === 0 || view[x.to]!.o === 0)) {
        // The rest of the way, with an arrowhead at the star under attack.
        const stop = starRadius(view[x.to]!.g, k) + 6;
        const hx = bx - ux * stop, hy = by - uy * stop;
        g.strokeStyle = g.fillStyle = x.o === 0 ? color : danger;
        g.globalAlpha = 0.75;
        g.lineWidth = 1.3;
        g.setLineDash([5, 4]);
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(hx, hy);
        g.stroke();
        g.setLineDash([]);
        g.beginPath();
        g.moveTo(hx, hy);
        g.lineTo(hx - ux * 8 - uy * 4.5, hy - uy * 8 + ux * 4.5);
        g.lineTo(hx - ux * 8 + uy * 4.5, hy - uy * 8 - ux * 4.5);
        g.fill();
        g.globalAlpha = 1;
      }
      const tail = Math.min(len * p, 10 + r * 3);
      const fade = g.createLinearGradient(px - ux * tail, py - uy * tail, px, py);
      fade.addColorStop(0, 'transparent');
      fade.addColorStop(1, color);
      g.strokeStyle = fade;
      g.lineWidth = r * 0.9;
      g.beginPath();
      g.moveTo(px - ux * tail, py - uy * tail);
      g.lineTo(px, py);
      g.stroke();
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      if (x.o === 0) {
        g.fillStyle = color;
        g.fill();
      } else {
        g.fillStyle = bg;
        g.fill();
        g.strokeStyle = color;
        g.lineWidth = 1.4;
        g.stroke();
      }
      if (x.n >= 12 || x.from === o.selected || x.to === o.selected) {
        g.font = `9px ${mono}`;
        g.textAlign = 'center';
        g.fillStyle = color;
        g.fillText(x.n.toFixed(0), px, py - r - 3);
      }
    }

    // Stars
    g.textAlign = 'center';
    view.forEach((v, i) => {
      const p = s.stars[i]!;
      const x = X(i), y = Y(i), r = starRadius(v.g, k);
      const mine = v.o === 0, rival = v.o > 0 && !v.unknown;
      const ripe = reach.get(i);
      const look = rival ? rivalLook(s, v.o) : null;
      const color = mine ? paint(forkColor(p.f || 1)) : look ? paint(look.color) : dim;
      const twinkle = o.still ? 0 : Math.sin(o.now * 1.3 + i * 2.1) * 0.05;
      const glow = g.createRadialGradient(x, y, 0, x, y, r + k * (0.5 + p.q * 0.42));
      glow.addColorStop(0, color);
      glow.addColorStop(1, 'transparent');
      g.globalAlpha = (mine ? 0.42 : rival ? 0.26 : 0.2) + twinkle;
      g.fillStyle = glow;
      g.beginPath();
      g.arc(x, y, r + k * (0.5 + p.q * 0.42), 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;

      if (mine) {
        trace(g, FORK_SHAPES[(p.f || 1) - 1]!, x, y, r);
        g.fillStyle = color;
        g.fill();
        if (i === s.home) {
          g.strokeStyle = text;
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(x, y, r + 3, 0, Math.PI * 2);
          g.stroke();
        }
      } else if (look) {
        trace(g, look.shape, x, y, r);
        g.fillStyle = bg;
        g.fill();
        g.strokeStyle = color;
        g.lineWidth = 2;
        g.stroke();
        if (s.rivals[v.o - 1]?.concord) {
          trace(g, 'circle', x, y, r * 0.42);
          g.fillStyle = accent;
          g.fill();
        }
      } else {
        g.beginPath();
        g.arc(x, y, Math.max(1.8, r * 0.55), 0, Math.PI * 2);
        g.fillStyle = ripe === undefined ? dim : text;
        g.globalAlpha = ripe === undefined ? 0.7 : 1;
        g.fill();
        g.globalAlpha = 1;
      }

      // Within reach: a full ring if one neighbour can take it alone, a broken one if not.
      if (ripe !== undefined) {
        g.strokeStyle = own;
        g.globalAlpha = ripe ? 0.85 + (o.still ? 0 : Math.sin(o.now * 3) * 0.15) : 0.45;
        g.lineWidth = ripe ? 1.6 : 1;
        g.setLineDash(ripe ? [] : [2, 3]);
        g.beginPath();
        g.arc(x, y, Math.max(r, 4) + 4, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        g.globalAlpha = 1;
      }

      g.font = `${mine ? '600 ' : ''}${Math.round(Math.min(12, k * 1.25))}px ${mono}`;
      g.fillStyle = mine || rival ? text : dim;
      g.strokeStyle = bg;
      g.lineWidth = 3;
      const label = v.unknown ? '?' : v.g.toFixed(0);
      const ly = y + r + (ripe !== undefined ? 17 : 13);
      g.globalAlpha = 0.8;
      g.strokeText(label, x, ly);
      g.globalAlpha = mine || rival || ripe !== undefined ? 1 : 0.65;
      g.fillText(label, x, ly);
      if (v.age > 0 && rival) {
        // How old this number is.
        const wide = g.measureText(label).width;
        g.font = `9px ${mono}`;
        g.textAlign = 'left';
        g.fillStyle = dim;
        g.globalAlpha = 0.9;
        g.fillText(`-${v.age}s`, x + wide / 2 + 3, ly);
        g.textAlign = 'center';
      }
      g.globalAlpha = 1;
      if (i === s.home && mine) {
        g.font = `10px ${mono}`;
        g.fillStyle = dim;
        g.fillText('home', x, ly + 12);
      }

      const fight = fights.get(i);
      if (fight) {
        const falls = fight.sent > fight.held;
        const say = `${fight.ours ? '' : '⚠ '}${fight.sent.toFixed(0)} ${falls ? '>' : '<'} ${fight.held.toFixed(0)}`;
        g.font = `600 11px ${mono}`;
        g.strokeStyle = bg;
        g.lineWidth = 4;
        g.strokeText(say, x, y - r - 9);
        g.fillStyle = falls === fight.ours ? good : fight.ours ? dim : danger;
        g.fillText(say, x, y - r - 9);
      }

      const beacon = ctx.pips(beaconPost(i)) > 0, silent = p.o === 0 && ctx.pips(silencePost(i)) > 0;
      if (beacon) {
        const pulse = o.still ? 0.5 : (o.now * 0.7) % 1;
        g.strokeStyle = text;
        g.lineWidth = 1.5;
        g.globalAlpha = 1 - pulse;
        g.beginPath();
        g.arc(x, y, r + 4 + pulse * k * 1.6, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
        g.fillStyle = text;
        g.font = `14px ${mono}`;
        g.fillText('✦', x - r - 9, y + 5);
        if (p.o !== 0 && hostile(s, 0, p.o)) {
          const near = s.links[i]!.filter((j) => s.stars[j]!.o === 0);
          const { have, need } = strikeForce(s, i, v, near, ctx);
          g.font = `10px ${mono}`;
          g.fillText(near.length ? `${have.toFixed(0)} / ${need.toFixed(0)}` : 'out of reach', x, y - r - (fight ? 22 : 9));
        }
      }
      if (silent) {
        g.strokeStyle = dim;
        g.setLineDash([2, 4]);
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, r + 7, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
      if (s.nova?.star === i) {
        g.fillStyle = danger;
        g.font = `600 11px ${mono}`;
        g.fillText(`nova ${Math.max(0, s.nova.at - s.clock)} s`, x, ly + 13);
      }
      if (i === o.selected || i === o.hover) {
        g.strokeStyle = text;
        g.globalAlpha = i === o.selected ? 0.9 : 0.45;
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(x, y, r + 9, 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }
    });

    // Call signs, above the star that speaks for each rival
    s.rivals.forEach((r, k0) => {
      const at = anchorStar(s, k0 + 1);
      if (!r.contact || r.dead || at < 0 || view[at]!.o !== k0 + 1) return;
      const y = Y(at) - starRadius(view[at]!.g, k) - (fights.has(at) || ctx.pips(beaconPost(at)) > 0 ? 36 : 12);
      g.font = `600 12px ${mono}`;
      g.strokeStyle = bg;
      g.lineWidth = 4;
      const name = r.ownName || callSign(r.ghost.runNumber);
      const half = g.measureText(name).width / 2 + 4;
      const x = Math.min(w - half, Math.max(half, X(at)));
      g.strokeText(name, x, Math.max(12, y));
      g.fillStyle = r.concord ? accent : paint(rivalLook(s, k0 + 1).color);
      g.fillText(name, x, Math.max(12, y));
    });

    // Outcomes, for a few seconds
    for (const b of s.battles) {
      const age = s.t - b.t;
      if (age < 0 || age > 4) continue;
      const x = X(b.star), y = Y(b.star);
      const q = age / 4;
      g.globalAlpha = 1 - q;
      const color = b.tone === 'good' ? good : b.tone === 'bad' ? danger : dim;
      if (!o.still) {
        g.strokeStyle = color;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 6 + Math.sqrt(q) * k * 4, 0, Math.PI * 2);
        g.stroke();
      }
      g.font = `600 12px ${mono}`;
      g.strokeStyle = bg;
      g.lineWidth = 3;
      g.strokeText(b.short, x, y - 16 - q * 12);
      g.fillStyle = color;
      g.fillText(b.short, x, y - 16 - q * 12);
      g.globalAlpha = 1;
    }
  }

  /** Draws one recorded frame. `at` is 0..1 through the recording. */
  function replay(g: CanvasRenderingContext2D, w: number, h: number, s: WarSlice, rec: Recording, xy: readonly number[], links: readonly number[][], at: number): void {
    const f = fit(w, h);
    const frame = rec.frames[Math.min(rec.frames.length - 1, Math.floor(at * rec.frames.length))];
    if (!frame) return;
    const X = (i: number) => f.ox + xy[i * 2]! * f.kx, Y = (i: number) => f.oy + xy[i * 2 + 1]! * f.ky;
    const owners = [...frame].map((c) => (c === '.' ? -1 : parseInt(c, 36)));
    const colorOf = (o: number) => (o < 0 ? themeColor('--line') : o === 0 ? themeColor('--c1') : paint(o > 3 ? 'var(--c4)' : RIVAL_LOOKS[o - 1]!.color));
    drawDust(w, h, s.seed);
    g.drawImage(dust.canvas, 0, 0, w, h);
    links.forEach((to, i) => {
      for (const j of to) {
        if (j <= i) continue;
        const same = owners[i] === owners[j] && owners[i]! >= 0;
        g.strokeStyle = same ? colorOf(owners[i]!) : themeColor('--line');
        g.globalAlpha = same ? 0.55 : 0.35;
        g.lineWidth = same ? f.k * 1.2 : 1;
        g.beginPath();
        g.moveTo(X(i), Y(i));
        g.lineTo(X(j), Y(j));
        g.stroke();
      }
    });
    g.globalAlpha = 1;
    owners.forEach((o, i) => {
      trace(g, o <= 0 ? 'circle' : o > 3 ? 'diamond' : RIVAL_LOOKS[o - 1]!.shape, X(i), Y(i), o < 0 ? f.k * 0.35 : f.k * 0.85);
      g.fillStyle = o > 0 ? themeColor('--bg') : colorOf(o);
      g.fill();
      if (o > 0) {
        g.strokeStyle = colorOf(o);
        g.lineWidth = 2;
        g.stroke();
      }
    });
  }

  return { map, replay };
}
