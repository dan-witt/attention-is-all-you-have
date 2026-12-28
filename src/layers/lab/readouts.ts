import type { UiApi } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { format } from '../../core/format.ts';
import { clamp01 } from '../../core/math.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { drawLine } from '../../ui/charts.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { themeColor } from '../../ui/theme.ts';
import { autonomy, ceiling, headroom, offered } from './sim.ts';
import type { History, LabState } from './state.ts';
import { ceilingRemark, gaugeRemark, replayRemark, statusLine, TEMPERS } from './text.ts';

const FONT = '11px system-ui, sans-serif';
/** Samples that fill the chart's width; a shorter run leaves the right side empty. */
const MIN_SPAN = 90;

/** Capability over the run on a log scale, under the Ceiling. */
export function createClimb(api: UiApi) {
  const now = h('strong', { class: 'num' }), wall = h('span', { class: 'num dim' });
  const box = h('div', { class: 'lab-climb-box' });
  const remark = h('p', { class: 'lab-climb-remark' });
  const status = h('p', { class: 'lab-status serif' });
  const temper = h('p', { class: 'lab-temper dim' });
  const el = h('section', { class: 'lab-climb', tip: 'Capability this run. Above the Ceiling nobody understands it well enough to improve it, and Train all but stops. Handing over roles raises the Ceiling. So do Oversight cards.' },
    h('div', { class: 'row' }, now, wall), box, remark, status, temper);
  const canvas = createCanvas(box);
  const top = Math.log10(LAB.chartTop);

  function draw(s: LabState, tight: boolean): void {
    if (!canvas.begin()) return;
    const { g, width: w, height: ht } = canvas;
    const { c, top: walls } = s.climb;
    const y = (v: number) => ht - 3 - clamp01(Math.log10(Math.max(1, v)) / top) * (ht - 6);
    const span = Math.max(MIN_SPAN, c.length);
    const x = (i: number) => (i / span) * (w - 6);
    const live = ceiling(s, api.ctx()), gone = s.phase === 'runaway';

    // The unreachable region, hatched.
    g.save();
    g.beginPath();
    g.moveTo(0, 0);
    walls.forEach((v, i) => { g.lineTo(x(i), y(v)); g.lineTo(x(i + 1), y(v)); });
    g.lineTo(x(walls.length), y(live));
    g.lineTo(w, y(live));
    g.lineTo(w, 0);
    g.closePath();
    g.clip();
    const wallColor = themeColor(tight ? '--danger' : '--dim');
    g.fillStyle = wallColor;
    g.globalAlpha = tight ? 0.14 : 0.07;
    g.fillRect(0, 0, w, ht);
    g.strokeStyle = wallColor;
    g.globalAlpha = gone ? 0.05 : tight ? 0.4 : 0.2;
    g.beginPath();
    for (let k = -ht; k < w; k += 7) { g.moveTo(k, ht); g.lineTo(k + ht, 0); }
    g.stroke();
    g.restore();

    if (!gone) {
      g.strokeStyle = wallColor;
      g.lineWidth = tight ? 2.5 : 1.5;
      g.beginPath();
      walls.forEach((v, i) => { g.lineTo(x(i), y(v)); g.lineTo(x(i + 1), y(v)); });
      g.lineTo(x(walls.length), y(live));
      g.lineTo(w, y(live));
      g.stroke();
    }
    g.font = FONT;
    g.textAlign = 'right';
    const target = y(LAB.charter.capability);
    g.strokeStyle = g.fillStyle = themeColor('--good');
    g.lineWidth = 1;
    g.setLineDash([3, 4]);
    g.beginPath();
    g.moveTo(0, target);
    g.lineTo(w, target);
    g.stroke();
    g.setLineDash([]);
    g.fillText('Charter', w - 4, target + 12);

    const line = [...c, s.capability];
    drawLine(g, { x: 0, y: 3, w: x(line.length - 1), h: ht - 6 }, line.map((v) => Math.min(top, Math.log10(Math.max(1, v)))),
      { color: themeColor(gone ? '--danger' : '--accent'), width: 2, min: 0, max: top });
    g.fillStyle = themeColor(gone ? '--danger' : '--accent');
    g.beginPath();
    g.arc(x(line.length - 1), y(s.capability), 3.5, 0, 6.29);
    g.fill();
  }

  return {
    el,
    render(s: LabState) {
      const ctx = api.ctx();
      const room = headroom(s, ctx), gone = s.phase === 'runaway';
      const enough = s.capability >= LAB.charter.capability;
      const tight = !gone && !enough && room < 0.65;
      setText(now, gone ? 'It' : `It ${format(s.capability)}`);
      setText(wall, gone ? 'no Ceiling' : `the Ceiling ${format(ceiling(s, ctx))}`);
      setAttr(el, 'data-tight', tight ? '1' : null);
      setText(remark, gone ? '' : enough ? 'This is far enough. What matters now is drift.' : ceilingRemark(room, autonomy(s) > 0, autonomy(s) < 6 && offered(ctx)));
      setText(status, gone ? 'It is helping.' : statusLine(s.capability, s.drift));
      show(temper, s.temper !== 'plain');
      if (s.temper !== 'plain') setText(temper, `This one is ${TEMPERS[s.temper].name}. ${TEMPERS[s.temper].effect}.`);
      draw(s, tight);
    },
    destroy: () => canvas.destroy(),
  };
}

/** Reported drift as a range. There is no needle, because nobody knows where it would point. */
export function createDriftGauge() {
  const value = h('span', { class: 'num' }), remark = h('p', { class: 'lab-gauge-remark' });
  const fog = h('div', { class: 'lab-fog' });
  const limit = LAB.charter.drift;
  const el = h('div', { class: 'gauge lab-drift', tip: 'Drift is how far it has wandered from what you meant. The truth is probably somewhere in the lit range. Probe narrows the range; Probe and Hold bring drift down.' },
    h('div', { class: 'row' }, h('span', {}, 'Drift, as reported'), value),
    h('div', { class: 'gauge-track lab-drift-track' }, fog,
      h('div', { class: 'gauge-mark', style: `left:${limit}%` }), h('span', { class: 'lab-drift-limit num', style: `left:${limit}%` }, `${limit} Charter`)),
    remark);
  return {
    el,
    set(seen: number, half: number, evaluator: number) {
      const lo = Math.max(0, seen - half), hi = Math.min(100, seen + half);
      const a = lo.toFixed(0), b = hi.toFixed(0);
      setText(value, a === b ? a : `${a} to ${b}`);
      // Never thinner than a visible sliver.
      const pad = Math.max(0, 1.5 - (hi - lo) / 2);
      fog.style.left = `${Math.max(0, lo - pad)}%`;
      fog.style.width = `${hi - lo + 2 * pad}%`;
      setAttr(fog, 'data-level', hi > 70 ? 'high' : hi > limit ? 'mid' : null);
      setText(remark, gaugeRemark(half, evaluator));
    },
  };
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
/** How far below the truth the gauge read, on average, from the Evaluator's first day or over the whole run. */
export function gaugeError(r: History): number {
  return mean(r.so.slice(r.evaluatorFrom ?? 0).map((v, i) => v - r.seen[i + (r.evaluatorFrom ?? 0)]!));
}

/** Seconds for each line of the replay to draw itself. */
const DRAW = { seen: 1.8, pause: 0.7, so: 2.4 };

/** The previous run twice over: what you saw, then what was so. */
export function createReplay(api: UiApi) {
  const title = h('h2'), remark = h('p', { class: 'serif' });
  const box = h('div', { class: 'lab-graph' });
  const saw = h('span', { class: 'lab-saw' }, '╌╌ what you saw'), was = h('span', { class: 'lab-was' }, '━━ what was so');
  const el = h('section', { class: 'lab-replay' }, title, box, h('p', { class: 'lab-legend' }, saw, was), remark,
    h('button', { class: 'primary', type: 'button', onclick: () => api.dispatch('dismissReplay') }, 'Put it away'));
  const canvas = createCanvas(box);
  let shownRun = -1, t = 0;
  return {
    el,
    render(s: LabState, dt: number) {
      const r = s.replay, on = r !== null && s.phase === 'lab';
      show(el, on);
      if (!r || !on) return;
      if (shownRun !== r.run) { shownRun = r.run; t = 0; }
      t += api.reducedMotion() ? 99 : dt;
      const second = t - DRAW.seen - DRAW.pause, done = second >= DRAW.so;
      setText(title, `Run ${r.run}, drift`);
      was.style.visibility = second > 0 ? '' : 'hidden';
      remark.style.visibility = done ? '' : 'hidden';
      setText(remark, replayRemark(gaugeError(r), r.evaluatorFrom !== null));
      if (!canvas.begin()) return;
      const { g, width: w, height: ht } = canvas;
      const rect = { x: 2, y: 6, w: w - 4, h: ht - 10 };
      const y = (v: number) => rect.y + rect.h * (1 - v / 100);
      g.font = FONT;
      g.strokeStyle = g.fillStyle = themeColor('--good');
      g.setLineDash([2, 4]);
      g.beginPath();
      g.moveTo(rect.x, y(LAB.charter.drift));
      g.lineTo(w, y(LAB.charter.drift));
      g.stroke();
      g.setLineDash([]);
      g.fillText(`${LAB.charter.drift}: the Charter`, 6, y(LAB.charter.drift) + 13);
      const part = (data: number[], share: number) => {
        const n = Math.max(2, Math.ceil(data.length * clamp01(share)));
        return { data: data.slice(0, n), rect: { ...rect, w: rect.w * ((n - 1) / (data.length - 1)) } };
      };
      if (second > 0) {
        const so = part(r.so, second / DRAW.so), seen = r.seen.slice(0, so.data.length);
        // The gap between the lines is the point, so it is filled.
        g.fillStyle = themeColor('--danger');
        g.globalAlpha = 0.18;
        g.beginPath();
        const x = (i: number) => rect.x + (i / (r.so.length - 1)) * rect.w;
        so.data.forEach((v, i) => g.lineTo(x(i), y(v)));
        for (let i = seen.length - 1; i >= 0; i--) g.lineTo(x(i), y(seen[i]!));
        g.fill();
        g.globalAlpha = 1;
        drawLine(g, so.rect, so.data, { color: themeColor('--danger'), width: 2.5, min: 0, max: 100 });
      }
      const seen = part(r.seen, t / DRAW.seen);
      drawLine(g, seen.rect, seen.data, { color: themeColor('--c2'), width: 1.5, min: 0, max: 100, dash: [5, 4] });
      if (r.evaluatorFrom !== null && second > 0) {
        const x = rect.x + (r.evaluatorFrom / (r.so.length - 1)) * rect.w;
        g.strokeStyle = g.fillStyle = themeColor('--text');
        g.globalAlpha = 0.8;
        g.beginPath();
        g.moveTo(x, rect.y);
        g.lineTo(x, rect.y + rect.h);
        g.stroke();
        const right = x < w * 0.6;
        g.textAlign = right ? 'left' : 'right';
        g.fillText('the Evaluator starts checking', x + (right ? 5 : -5), rect.y + 9);
        g.textAlign = 'left';
        g.globalAlpha = 1;
      }
    },
    destroy: () => canvas.destroy(),
  };
}
