import type { UiApi } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import { format } from '../../core/format.ts';
import { clamp01 } from '../../core/math.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { drawStacked } from '../../ui/charts.ts';
import { SERIES, themeColor } from '../../ui/theme.ts';
import { floodFactor, floodT, floodX, overheadOf, tailTau, tailsLeft, type Release, type StudioSlice } from './model.ts';
import { floodTitle, type Picker } from './text.ts';

const PAST = 150, FUTURE = 60, STEP = 4;
const ROW = 13;
const TITLES_PER_ROW = 7;
const FLOAT_SECONDS = 11;

const visual: Picker = {
  pick: (items) => items[Math.floor(Math.random() * items.length)]!,
  int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
  chance: (p) => Math.random() < p,
};

interface Floater { text: string; x: number; y: number; age: number; width: number; money: boolean }

const rateAt = (g: Release, t: number, tau: number) =>
  (t < g.born ? 0 : (g.total / tau) * Math.exp(-(t - g.born) / tau) * (g.cutAt >= 0 && t >= g.cutAt ? g.cutBy : 1));

const REVIEW_FONT = 'italic 14px Palatino, Georgia, serif', MONEY_FONT = '600 17px ui-monospace, monospace';
/** Text with a dark edge, readable over the Flood. */
function label(g: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  g.lineWidth = 3;
  g.strokeStyle = themeColor('--bg');
  g.strokeText(text, x, y);
  g.fillText(text, x, y);
}

/** The Long Tail: income by game, what is still to come, the overhead line and the Flood. */
export function createTail(parent: HTMLElement, api: UiApi) {
  const stage = createCanvas(parent);
  const rows: { text: string; width: number }[][] = [];
  const floaters: Floater[] = [];
  let top = 1, seen = -1, clock = 0, lastT = 0, tide = 0, lastShip = -1, flash = 0;
  const float = (f: Omit<Floater, 'age'>) => { floaters.push({ ...f, age: 0 }); if (floaters.length > 5) floaters.shift(); };

  const row = (i: number) => {
    while (rows.length <= i) {
      rows.push(Array.from({ length: TITLES_PER_ROW }, () => {
        const text = floodTitle(visual);
        return { text, width: stage.g.measureText(text).width + 22 };
      }));
    }
    return rows[i]!;
  };

  return {
    destroy: () => stage.destroy(),
    render(s: StudioSlice, dt: number): void {
      if (!stage.begin()) return;
      const { g, width: w, height: h } = stage;
      const ctx = api.ctx();
      const still = api.reducedMotion();
      if (!still) clock += dt;
      if (s.t < lastT) { floaters.length = 0; top = 1; }
      lastT = s.t;

      const pad = 18, chart = { x: 0, y: pad, w, h: h - pad };
      const px = (t: number) => ((t - (s.t - PAST)) / (PAST + FUTURE)) * w;
      const n = Math.max(2, Math.ceil(w / STEP));
      const tau = tailTau(s);
      const live = s.releases.filter((r) => r.total > 0);
      const series = live.map((r) => ({
        color: themeColor(SERIES[r.id % SERIES.length]!),
        data: Array.from({ length: n }, (_, i) => rateAt(r, s.t - PAST + (i / (n - 1)) * (PAST + FUTURE), tau)),
      }));
      const totals = Array.from({ length: n }, (_, i) => series.reduce((a, d) => a + d.data[i]!, 0));
      const want = Math.max(2, ...totals) * 1.12;
      top += (want - top) * (want > top ? Math.min(1, dt * 6) : Math.min(1, dt * 0.8));
      const py = (v: number) => chart.y + chart.h - (v / top) * chart.h;

      g.save();
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      g.globalAlpha = 0.78;
      if (series.length) drawStacked(g, chart, series, top);
      g.globalAlpha = 1;
      if (series.length) {
        g.beginPath();
        totals.forEach((v, i) => g.lineTo((i / (n - 1)) * w, py(v)));
        g.strokeStyle = themeColor('--text');
        g.lineWidth = 1.2;
        g.stroke();
      }

      if (!series.length) {
        g.font = 'italic 15px Palatino, Georgia, serif';
        g.textAlign = 'center';
        g.fillStyle = themeColor('--dim');
        g.fillText('Nothing on sale yet.', w * 0.4, h * 0.55);
        g.textAlign = 'left';
      }

      // Everything right of now has not happened yet.
      const now = px(s.t);
      g.fillStyle = themeColor('--bg');
      g.globalAlpha = 0.55;
      g.fillRect(now, 0, w - now, h);
      g.globalAlpha = 1;

      // Flood
      const target = s.stage === 1 ? 0 : 1 - floodFactor(floodX(s, ctx));
      tide += (target - tide) * Math.min(1, dt * 2);
      if (tide > 0.01) {
        const level = h - tide * h;
        const wave = (x: number) => level + (still ? 0 : Math.sin(x * 0.018 + clock * 0.9) * 3 + Math.sin(x * 0.007 - clock * 0.5) * 4);
        g.save();
        g.beginPath();
        g.moveTo(0, h);
        for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, wave(x));
        g.lineTo(w, h);
        g.closePath();
        g.fillStyle = themeColor('--dim');
        g.globalAlpha = 0.2;
        g.fill();
        g.clip();
        g.font = '10px system-ui, sans-serif';
        g.textBaseline = 'alphabetic';
        g.fillStyle = themeColor('--text');
        g.globalAlpha = 0.4;
        for (let r = 0, y = h - 4; y > level - 8; r++, y -= ROW) {
          const titles = row(r);
          const span = titles.reduce((a, t) => a + t.width, 0);
          const dir = r % 2 ? 1 : -1;
          let x = -(((clock * (5 + (r % 4) * 2.5) * dir) % span) + span) % span;
          for (let i = 0; x < w; i++) {
            const t = titles[i % titles.length]!;
            if (x + t.width > 0) g.fillText(t.text, x, y);
            x += t.width;
          }
        }
        g.restore();
        g.fillStyle = themeColor('--dim');
        g.font = '11px system-ui, sans-serif';
        g.textAlign = 'right';
        if (tide > 0.08) g.fillText(`the Flood: new launches earn x${floodFactor(floodX(s, ctx)).toFixed(2)}`, w - 8, 12);
        g.textAlign = 'left';
      }

      // Overhead, past and projected at today's peak.
      if (overheadOf(s, 0) > 0) {
        const T = s.stage === 1 ? 1 : floodT(s, ctx);
        g.beginPath();
        for (let x = Math.max(0, px(0)); x <= w; x += 8) {
          const t = s.t + ((x - now) / w) * (PAST + FUTURE);
          g.lineTo(x, py(overheadOf(s, t / T)));
        }
        g.strokeStyle = themeColor('--bg');
        g.lineWidth = 4.5;
        g.globalAlpha = 0.6;
        g.stroke();
        g.globalAlpha = 1;
        g.strokeStyle = themeColor('--danger');
        g.lineWidth = 2;
        g.setLineDash([7, 4]);
        g.stroke();
        g.setLineDash([]);
        const y = py(overheadOf(s, (s.t + FUTURE * 0.55) / T));
        g.fillStyle = themeColor('--danger');
        g.font = '11px system-ui, sans-serif';
        if (y > 14) label(g, s.stage === 1 ? 'rent' : 'overhead', now + 10, Math.min(h - 6, y - 7));
      }

      // Names, where each game went up
      g.font = '11px system-ui, sans-serif';
      let lastX = Infinity;
      for (let k = live.length - 1; k >= 0; k--) {
        const r = live[k]!, x = px(r.born);
        if (x < 4) continue;
        const i = Math.min(n - 1, Math.ceil((x / w) * (n - 1)) + 1);
        const y = Math.max(28, py(totals[i]!) - 6);
        const tw = g.measureText(r.name).width;
        const left = Math.min(x + 2, w - tw - 6);
        if (left + tw + 8 > lastX) continue;
        g.fillStyle = themeColor('--text');
        g.globalAlpha = 0.85;
        g.fillText(r.name, left, y);
        g.globalAlpha = 1;
        lastX = left;
      }
      let patchX = -Infinity;
      for (const r of live) {
        if (r.loss <= 0) continue;
        const x = px(r.born + C.patch.delay + C.patch.window);
        if (x > w - 60 || x - patchX < 90) continue;
        patchX = x;
        g.fillStyle = themeColor('--danger');
        g.globalAlpha = 0.5;
        g.fillRect(x, 32, 1, h - 32);
        g.globalAlpha = 1;
        label(g, `▼ patch -${Math.round(r.loss * 100)}%`, x - 5, 28);
      }

      g.strokeStyle = themeColor('--line');
      g.beginPath();
      g.moveTo(now, 0);
      g.lineTo(now, h);
      g.stroke();
      g.fillStyle = themeColor('--dim');
      g.fillText(`$${format(tailsLeft(s) / tau)}/s now`, 8, 12);

      // A launch lights up the line it rises from.
      const newest = live[live.length - 1];
      if (lastShip < 0 || s.shipped < lastShip) lastShip = s.shipped;
      if (s.shipped > lastShip && newest) {
        lastShip = s.shipped;
        flash = 1;
        g.font = MONEY_FONT;
        const text = `+$${format(newest.total)}`;
        float({ text, x: now + 12, y: h * 0.5, width: g.measureText(text).width, money: true });
      }
      if (flash > 0) {
        flash = Math.max(0, flash - dt * 1.2);
        const grad = g.createLinearGradient(now - 90, 0, now + 90, 0);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(0.5, themeColor('--accent'));
        grad.addColorStop(1, 'transparent');
        g.globalAlpha = still ? 0 : flash * 0.5;
        g.fillStyle = grad;
        g.fillRect(now - 90, 0, 180, h);
        g.globalAlpha = 1;
      }

      // Reviews drift up out of the newest layer.
      if (seen < 0) seen = s.lastReview.n;
      if (s.lastReview.n !== seen) {
        seen = s.lastReview.n;
        g.font = REVIEW_FONT;
        const text = `“${s.lastReview.text}”`;
        const width = g.measureText(text).width;
        float({ text, width, x: Math.max(8, now - width * 0.9), y: h * 0.62, money: false });
      }
      for (const f of floaters) {
        g.font = f.money ? MONEY_FONT : REVIEW_FONT;
        f.age += f.money ? dt * 3 : dt;
        const p = f.age / FLOAT_SECONDS;
        const y = still ? f.y : f.y - p * h * 0.42;
        const x = f.x - (still ? 0 : p * 26) + (still ? 0 : Math.sin(f.age * 0.8) * 5);
        g.globalAlpha = clamp01(p * 8) * clamp01((1 - p) * 3);
        g.fillStyle = themeColor('--bg');
        g.beginPath();
        // Long reviews are condensed to fit a narrow screen.
        const fit = Math.min(f.width, Math.max(60, w - 10 - x));
        g.roundRect(x - 7, y - 15, fit + 14, 21, 5);
        g.save();
        g.globalAlpha *= 0.72;
        g.fill();
        g.restore();
        g.fillStyle = themeColor(f.money ? '--accent' : '--text');
        g.fillText(f.text, x, y, fit);
      }
      g.globalAlpha = 1;
      for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i]!.age > FLOAT_SECONDS) floaters.splice(i, 1);
      g.restore();
    },
  };
}
