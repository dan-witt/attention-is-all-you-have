import type { Ctx, UiApi } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import { format } from '../../core/format.ts';
import { clamp01 } from '../../core/math.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import {
  FAN, breakerRating, heatMap, heatOptions, rackOutput, refundOf, rigCount, rigPrice, slotCount, thermalFactor, type Mode, type Rates, type Rig, type StudioSlice,
} from './model.ts';
import { rackPower } from './sim.ts';
import { rigIcon } from './rigIcons.ts';

type Tool = { type: 'rig'; kind: number } | { type: 'mode'; mode: Mode } | { type: 'cycle' } | { type: 'sell' };
const MODE_TEXT: Record<Mode, string> = { work: 'work', lint: 'lint', idle: 'idle' };
const MODE_GLYPH: Record<Mode, string> = { work: '▶', lint: '✓', idle: '⏸' };
const SAMPLE_SECONDS = 0.2;

/** Blue where rigs run fast, then neutral, then amber to red. */
function tint(t: number, winter: boolean): string {
  const [low, high, top] = winter ? [C.winter.from, C.winter.to, C.winter.hot] : [C.heat.cool, C.heat.warm, C.heat.hot];
  if (t < low) return `hsl(205 70% 50% / ${winter ? 0.28 : 0.1 + 0.08 * clamp01((low - t) / 25)})`;
  if (t <= high) return `hsl(45 80% 55% / ${0.06 + 0.12 * clamp01((t - low) / (high - low))})`;
  return `hsl(${28 - 26 * clamp01((t - high) / (top - high))} 90% 50% / ${0.25 + 0.3 * clamp01((t - high) / (top - high))})`;
}

/** The Rack: a 6 x 4 grid of slots over a canvas that glows with the temperature of each. */
export function createRack(api: UiApi) {
  let tool: Tool = { type: 'rig', kind: 0 };
  let hover = -1, lastKind = 0;
  let painting = false, paintMode: Mode | null = null;
  const temps = Array<number>(slotCount).fill(C.heat.ambient);
  let target = [...temps], sampled = -1, clock = 0;
  let preview: number[] | null = null, previewKey = '', change = 0;

  const slots = Array.from({ length: slotCount }, (_, i) => {
    const icon = h('span', { class: 'st-icon' }), gain = h('span', { class: 'num st-gain' }), temp = h('span', { class: 'num st-temp' }), mode = h('span', { class: 'st-mode' });
    const el = h('button', {
      class: 'st-slot', type: 'button', 'data-slot': i,
      onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(i, true); } },
      onfocus: () => { hover = i; },
    }, icon, temp, gain, mode);
    return { el, icon, gain, temp, mode, kind: -1 };
  });
  const slice = () => api.state().slices.studio as StudioSlice | undefined;

  function press(i: number, first: boolean): void {
    const s = slice();
    if (!s || api.readOnly) return;
    const r = s.rack[i];
    if (tool.type === 'rig') {
      // A drag fills empty slots and trades rigs up. Trading down, or for a fan, takes a deliberate click.
      const up = r && r.kind !== FAN && tool.kind !== FAN && tool.kind > r.kind;
      if (!r || up || (first && r.kind !== tool.kind)) api.dispatch('place', { slot: i, kind: tool.kind });
      else if (first) api.dispatch('mode', { slot: i });
    } else if (tool.type === 'cycle' && !r) {
      if (first) api.dispatch('place', { slot: i, kind: lastKind });
    } else if (tool.type === 'sell') api.dispatch('sell', i);
    else if (tool.type === 'mode') api.dispatch('mode', { slot: i, mode: tool.mode });
    else if (first) {
      api.dispatch('mode', { slot: i });
      paintMode = slice()?.rack[i]?.mode ?? null;
    } else if (paintMode) api.dispatch('mode', { slot: i, mode: paintMode });
  }
  const slotAt = (e: PointerEvent) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-slot]');
    return el && grid.contains(el) ? Number(el.getAttribute('data-slot')) : -1;
  };
  let last = -1;
  const grid = h('div', {
    class: 'st-grid',
    onpointerdown: (e: PointerEvent) => {
      const i = slotAt(e);
      if (i < 0 || e.button !== 0) return;
      painting = true;
      last = i;
      paintMode = null;
      grid.setPointerCapture(e.pointerId);
      press(i, true);
    },
    onpointermove: (e: PointerEvent) => {
      const i = slotAt(e);
      hover = i;
      if (!painting) return;
      if (i >= 0 && i !== last) { last = i; press(i, false); }
    },
    onpointerleave: () => { hover = -1; },
    onpointerup: () => { painting = false; }, onpointercancel: () => { painting = false; },
  }, ...slots.map((x) => x.el));
  const glowBox = h('div', { class: 'st-glow' });
  const glow = createCanvas(glowBox);

  const toolButtons: { el: HTMLElement; price?: HTMLElement; t: Tool }[] = [];
  const toolButton = (t: Tool, label: string, tip: string) => {
    const price = t.type === 'rig' ? h('span', { class: 'num dim' }) : undefined;
    const el = h('button', { class: 'st-tool', type: 'button', tip, onclick: () => { tool = t; if (t.type === 'rig' && t.kind !== FAN) lastKind = t.kind; } }, t.type === 'rig' ? rigIcon(t.kind) : null, h('span', {}, label), price);
    toolButtons.push({ el, price, t });
    return el;
  };
  const tools = h('div', { class: 'st-tools' },
    h('div', { class: 'st-shelf' },
      ...C.rigs.map((r, k) => toolButton({ type: 'rig', kind: k }, r.name,
        `${r.name}: ${r.work} work/s before model upgrades, ${r.heat} heat, ${r.power} power. Click or drag over slots. Smaller rigs are traded in for ${C.refund * 100}% of their price.`)),
      toolButton({ type: 'rig', kind: FAN }, 'Fan', `Takes a slot and gives ${C.fan.cooling} cooling to all eight around it.`)),
    h('div', { class: 'st-brushes' },
      toolButton({ type: 'cycle' }, 'Adjust', 'Click a rig to change its mode, or an empty slot to add the rig you chose last. Drag to paint a mode.'),
      ...(['work', 'lint', 'idle'] as Mode[]).map((m) => toolButton({ type: 'mode', mode: m }, `${MODE_GLYPH[m]} ${MODE_TEXT[m]}`, {
        work: 'Paint Work onto rigs: makes work, and slop.',
        lint: `Paint Lint onto rigs: each removes ${C.local.lint} slop per work/s. A tenth of that is only buried, and comes out as a patch after launch.`,
        idle: 'Paint Idle onto rigs: no heat, no power, no work.',
      }[m])),
      toolButton({ type: 'sell' }, '✕ sell', `Clears a slot for ${C.refund * 100}% of the price.`)));
  const stat = (label: string, tip: string) => {
    const v = h('b', { class: 'num' });
    return { v, el: h('span', { class: 'st-stat', tip }, h('span', { class: 'dim' }, label), v) };
  };
  const stats = {
    work: stat('Work', 'Work per second from rigs in Work mode, at their present temperatures.'),
    lint: stat('Lint', 'Slop per second that rigs in Lint mode can remove. About two Lint for every three Work is healthy.'),
    power: stat('Power', `Power in use, of what the breaker is rated for. Each unit costs $${C.local.electricity} a second. Over the rating, the breaker trips.`),
    grid: stat('Cheap power', `The grid offers cheap power every ${C.overclock.every} s: rigs run x${C.overclock.work} for ${C.overclock.seconds} s, and ${C.overclock.heat} degrees hotter.`),
  };
  tool = toolButtons[0]!.t;
  const info = h('div', { class: 'st-rack-info' }, ...Object.values(stats).map((x) => x.el));
  const advice = h('p', { class: 'st-advice' });
  const trip = h('button', { class: 'primary', type: 'button', onclick: () => api.dispatch('resetBreaker') });
  const dark = h('div', { class: 'st-dark' }, h('p', { class: 'serif' }, 'The breaker has tripped.'), trip);
  const el = h('section', { class: 'st-rack', 'aria-label': 'Rack' }, info,
    h('div', { class: 'st-floor' }, glowBox, grid, h('div', { class: 'st-door', tip: `Slots beside the door get ${C.heat.door} cooling; other edges get ${C.heat.edge}.` }, 'door'), dark), advice, tools);

  /** One line under the grid: what the rig in hand would do here, or what is wrong. */
  function advise(s: StudioSlice, ctx: Ctx, kind: number, trying: boolean, winter: boolean): string {
    const load = rackPower(s);
    if (trying && preview) {
      const rig = C.rigs[kind], cost = rigPrice(s, ctx, kind) - refundOf(s, ctx, hover);
      const gain = `${change >= 0 ? '+' : ''}${format(change)} work/s in all`;
      const price = cost > s.cash ? `$${format(cost - s.cash)} short` : cost < 0 ? `returns $${format(-cost)}` : `$${format(cost)}`;
      const old = s.rack[hover], freed = old && old.kind !== FAN && old.mode !== 'idle' ? C.rigs[old.kind]!.power : 0;
      const over = rig && load + rig.power - freed > breakerRating(ctx) ? ' Too much for the breaker.' : '';
      return rig ? `${rig.name} here: ${preview[hover]!.toFixed(0)}°, ${gain}, ${price}.${over}` : `Fan here: ${gain}, ${price}.`;
    }
    const held = hover >= 0 ? s.rack[hover] : null;
    if (held && held.kind !== FAN) {
      const f = thermalFactor(held.temp, winter);
      return `${C.rigs[held.kind]!.name}, ${MODE_TEXT[held.mode]}, ${held.temp.toFixed(0)}°: output x${f.toFixed(2)}${held.temp > C.heat.sloppy ? `, slop x${C.heat.sloppyFactor}` : ''}.`;
    }
    if (rigCount(s) === 0) return 'The garage is empty. Choose a rig below, then click a slot.';
    if (load > breakerRating(ctx)) return 'More power than the breaker is rated for. It will trip. Buy a Bigger Breaker, or idle something.';
    return winter ? `It is ${C.winter.ambient}° outside. Rigs work best between ${C.winter.from}° and ${C.winter.to}°. Huddle them.`
      : `Below ${C.heat.cool}° a rig runs at x${C.heat.coolFactor}. Above ${C.heat.warm}° it slows, down to x${C.heat.hotFactor}. Neighbours share heat.`;
  }

  return {
    el,
    destroy: () => glow.destroy(),
    update(s: StudioSlice, r: Rates, ctx: Ctx, now: number, dt: number): void {
      const winter = ctx.variation('winter');
      if (Math.abs(now - sampled) > SAMPLE_SECONDS) {
        sampled = now;
        target = heatMap(s.rack, heatOptions(s, ctx));
      }
      // With a rig in hand, the grid shows the temperatures it would cause.
      const inHand = tool.type === 'rig' ? tool.kind : tool.type === 'cycle' ? lastKind : -1;
      const trying = hover >= 0 && inHand >= 0 && (s.rack[hover] ? tool.type === 'rig' && s.rack[hover]!.kind !== inHand : true) && s.tripped <= 0;
      if (trying) {
        const key = `${hover}:${inHand}:${sampled}`;
        if (key !== previewKey) {
          previewKey = key;
          const rack = [...s.rack] as (Pick<Rig, 'kind' | 'mode'> | null)[];
          rack[hover] = { kind: inHand, mode: s.rack[hover]?.mode ?? 'work' };
          preview = heatMap(rack, heatOptions(s, ctx));
          change = rackOutput(s, ctx, rack, preview).work - rackOutput(s, ctx, s.rack, target).work;
        }
      } else preview = null;

      slots.forEach((x, i) => {
        const rig = s.rack[i];
        const t = rig ? rig.temp : target[i]!;
        temps[i]! += ((preview ? preview[i]! : t) - temps[i]!) * Math.min(1, dt * (preview ? 9 : 4));
        const shown = preview ? preview[i]! : t;
        const kind = rig ? rig.kind : trying && i === hover ? inHand : -1;
        if (kind !== x.kind) {
          x.kind = kind;
          x.icon.replaceChildren(...(kind >= 0 ? [rigIcon(kind)] : []));
        }
        setAttr(x.el, 'data-kind', rig ? String(rig.kind) : null);
        setAttr(x.el, 'data-ghost', trying && i === hover ? '1' : null);
        setAttr(x.el, 'data-moved', preview && Math.abs(shown - t) > 0.5 ? '1' : null);
        setAttr(x.el, 'data-mode', rig && rig.kind !== FAN ? (s.tripped > 0 || s.rigIdle > 0 ? 'idle' : rig.mode) : null);
        const bare = kind < 0 || kind === FAN;
        setText(x.temp, kind === FAN ? '' : `${shown.toFixed(0)}°`);
        setText(x.mode, rig && rig.kind !== FAN ? MODE_GLYPH[rig.mode] : '');
        const f = thermalFactor(shown, winter);
        setText(x.gain, bare || rig?.mode === 'idle' ? '' : `x${f.toFixed(f < 1 ? 2 : 1)}`);
        setAttr(x.el, 'data-heat', bare ? null : f > 1.005 ? 'cool' : f < 0.7 ? 'hot' : f < 0.995 ? 'warm' : null);
        setAttr(x.el, 'aria-label', rig ? (rig.kind === FAN ? 'Fan' : `${C.rigs[rig.kind]!.name}, ${MODE_TEXT[rig.mode]}, ${rig.temp.toFixed(0)} degrees`) : 'Empty slot');
      });

      const load = r.power, rating = breakerRating(ctx);
      setText(stats.work.v, `${format(r.local)}/s`);
      setText(stats.lint.v, `${format(r.lint)}/s`);
      setText(stats.power.v, `${load}/${rating}`);
      setAttr(stats.power.el, 'data-alarm', load > rating ? '1' : null);
      show(stats.grid.el, rigCount(s) > 0);
      setText(stats.grid.v, s.overclock > 0 ? `x${C.overclock.work}, ${Math.ceil(s.overclock)} s` : `in ${Math.ceil(s.overclockIn)} s`);
      setAttr(stats.grid.el, 'data-on', s.overclock > 0 ? '1' : null);
      setText(advice, advise(s, ctx, inHand, trying, winter));
      for (const b of toolButtons) {
        setAttr(b.el, 'aria-pressed', String(b.t === tool || (b.t.type === 'cycle' && tool.type === 'cycle')));
        if (b.t.type === 'rig') {
          const cost = rigPrice(s, ctx, b.t.kind);
          setText(b.price!, `$${format(cost)}`);
          setAttr(b.el, 'data-poor', s.cash < cost ? '1' : null);
        }
      }
      show(dark, s.tripped > 0);
      if (s.tripped > 0) {
        const busy = s.tripped <= C.breaker.hold;
        setText(trip, busy ? `Resetting, ${Math.ceil(s.tripped)} s` : `Reset it (one pip, ${C.breaker.hold} s)`);
        trip.toggleAttribute('disabled', busy);
      }

      if (!api.reducedMotion()) clock += dt;
      if (!glow.begin()) return;
      const { g, width, height } = glow;
      const cw = width / C.rack.cols, ch = height / C.rack.rows;
      const cold = winter ? C.winter.ambient : C.heat.ambient;
      g.globalCompositeOperation = 'lighter';
      temps.forEach((t, i) => {
        const x0 = (i % C.rack.cols) * cw, y0 = Math.floor(i / C.rack.cols) * ch;
        // A flat tile first, so that a slot's own temperature reads apart from the glow of its neighbours.
        g.fillStyle = tint(t, winter);
        g.fillRect(x0, y0, cw, ch);
        const heat = clamp01((t - cold - 20) / 75);
        if (heat <= 0.01) return;
        const shimmer = 1 + 0.07 * Math.sin(clock * 3.1 + i * 1.7) + 0.05 * Math.sin(clock * 5.3 + i * 2.9);
        const x = ((i % C.rack.cols) + 0.5) * cw, y = (Math.floor(i / C.rack.cols) + 0.5) * ch;
        const radius = Math.max(cw, ch) * (0.6 + 0.6 * heat) * shimmer;
        const hue = 48 - 40 * heat;
        const grad = g.createRadialGradient(x, y, 0, x, y, radius);
        grad.addColorStop(0, `hsl(${hue} 95% 55% / ${(0.6 * heat).toFixed(3)})`);
        grad.addColorStop(1, `hsl(${hue - 6} 95% 45% / 0)`);
        g.fillStyle = grad;
        g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      });
      g.globalCompositeOperation = 'source-over';
    },
  };
}
