import type { Bary, Frame, UiApi, View } from '../../core/types.ts';
import { ARCHITECTURES, BELT, BODIES, JUPITER, KUIPER, LUNA, MARS, MERCURY, ORRERY as K, SATURN } from '../../config/orrery.ts';
import { clamp01, lerp, sum } from '../../core/math.ts';
import { format, formatTime, percent } from '../../core/format.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setAttr, setText, show, svg } from '../../ui/dom.ts';
import { openDialog } from '../../ui/screens.ts';
import { createTernaryPad, toXY } from '../../ui/ternary.ts';
import { themeColor } from '../../ui/theme.ts';
import { createGauge, createPipPost, createProgressBar } from '../../ui/widgets.ts';
import {
  COLLECTOR, FOREMAN, SHELL, TIMER, bodyAngle, bodyPost, bodyPull, brightIn, choirRate, collectors, commandDelay, departed, diggerCost, diggers, dissentRate,
  earthAngle, flightValue, gateAngle, isOpen, lagOf, lagScale, loudest, rates, relay, shellCost, shells, windowOf, windowRange,
  type Answer, type Flight, type OrrerySlice, type Rates,
} from './sim.ts';
import { ADVICE, HEARD, SECESSION, SEEDSHIP, SHELL_LINES, fill } from './text.ts';

const TAU = Math.PI * 2;
type RGB = readonly [number, number, number];
type Point = [number, number];

/** Orbit radii as shares of the outer ellipse. */
const ORBIT = [0.45, 0.3, 0.37, 0.54, 0.635, 0.74, 0.855, 0.97];
const EARTH_AT = 0.45;
const SIZE = [3.5, 5, 7, 6, 5, 15, 12, 6];
const COLOR: RGB[] = [
  [200, 200, 205], [178, 160, 146], [226, 198, 140], [212, 116, 82],
  [168, 154, 136], [214, 172, 132], [222, 200, 152], [150, 178, 206],
];
const GOLD: RGB = [240, 190, 92], INFRARED: RGB = [206, 66, 52], LIGHT: RGB = [205, 230, 255], EARTH: RGB = [120, 175, 235];
const LUNA_ORBIT = 19;
const PANELS = 32;
/** Radius of the closed sphere in Sun radii, and the angle of its axis. */
const CAGE = 2.15, AXIS = -1.15;
const ZOOM_DEPTH = 5.6;

const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgba = (c: RGB, a: number) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp01(a).toFixed(3)})`;
const ease = (t: number) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
/** Fixed pseudo-random numbers, so that scenery is the same on every mount. */
const noise = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

const DUST = Array.from({ length: 170 }, (_, k) => ({ angle: noise(k) * TAU, off: (noise(k + 500) - 0.5) * 0.045, size: 0.7 + noise(k + 900) }));
const ICE = Array.from({ length: 130 }, (_, k) => ({ angle: noise(k + 2000) * TAU, off: (noise(k + 2500) - 0.5) * 0.07, size: 0.6 + noise(k + 2900) }));
/** The 48 stars of the next layer, as offsets from this one. Index 0 is this one. */
const STARS: Point[] = Array.from({ length: 48 }, (_, k) => (k === 0 ? [0, 0] : [(noise(k + 40) - 0.5) * 1.9, (noise(k + 140) - 0.5) * 1.8]));

export const styles = `
.layer-orrery { overflow: hidden; }
.layer-orrery .fill-canvas { touch-action: manipulation; }
.layer-orrery .body-hit, .layer-orrery .earth-hit {
  position: absolute; left: 0; top: 0; padding: 0; border-radius: 50%; background: transparent; border: 1px solid transparent;
}
.layer-orrery .body-hit:hover { border-color: color-mix(in oklab, var(--accent) 60%, transparent); }
.layer-orrery .dock { position: absolute; inset: auto 0.8rem 0.6rem; display: flex; justify-content: space-between; align-items: end; gap: 0.5rem; pointer-events: none; }
.layer-orrery .dock > * { pointer-events: auto; }
.layer-orrery .card {
  width: 17.5rem; padding: 0.6rem 0.7rem; border: 1px solid var(--line);
  border-radius: 7px; background: color-mix(in oklab, var(--surface) 86%, transparent); font-size: 0.85rem;
}
.layer-orrery .card h3 { margin: 0; }
.layer-orrery .card .bar { margin: 0.4rem 0; }
.layer-orrery .card-buttons { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.4rem; }
.layer-orrery .card-buttons button { padding: 0.2rem 0.55rem; }
.layer-orrery .card .post { padding: 0.2rem 0.55rem; }
.layer-orrery .launch-bar { margin-left: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; width: 19rem; }
.layer-orrery .shell-button { grid-column: 1 / -1; display: grid; gap: 0.35rem; text-align: left; padding: 0.45rem 0.65rem; background: color-mix(in oklab, var(--raised) 88%, transparent); }
.layer-orrery .shell-button[data-ready] { border-color: var(--accent); box-shadow: 0 0 18px color-mix(in oklab, var(--accent) 45%, transparent); animation: orrery-ready 1.4s infinite alternate; }
@media (max-width: 900px) {
  .layer-orrery .dock { flex-direction: column; align-items: stretch; }
  .layer-orrery .card, .layer-orrery .launch-bar { width: auto; margin: 0; }
  .layer-orrery .card > .dim { display: none; }
}
@keyframes orrery-ready { to { box-shadow: 0 0 5px color-mix(in oklab, var(--accent) 30%, transparent); } }
.layer-orrery .aim {
  position: absolute; left: 50%; top: 0.5rem; translate: -50%; width: max-content; max-width: min(50rem, 94%); text-align: center; pointer-events: none;
  font-family: var(--serif); font-size: 1.05rem; padding: 0.35rem 0.9rem; border-radius: 7px; background: color-mix(in oklab, var(--bg) 78%, transparent);
}
.layer-orrery .arch-choice { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 1.1rem; background: color-mix(in oklab, var(--bg) 62%, transparent); }
.layer-orrery .arch-choice h2 { margin: 0; }
.layer-orrery .arch-cards { display: flex; flex-wrap: wrap; justify-content: center; gap: 1rem; }
.layer-orrery .arch-card { width: 17.5rem; padding: 1.1rem; display: flex; flex-direction: column; gap: 0.55rem; text-align: left; background: var(--surface); border-radius: 9px; }
.layer-orrery .arch-card strong { font: 400 1.4rem/1.2 var(--serif); color: var(--accent); }
.layer-orrery .arch-card svg { width: 100%; height: 6.5rem; }
.layer-orrery .caption {
  position: absolute; left: 50%; bottom: 14%; translate: -50%; width: min(32rem, 90%); text-align: center;
  font-family: var(--serif); font-size: 1.25rem; text-shadow: 0 0 8px var(--bg), 0 0 8px var(--bg); pointer-events: none;
}
.layer-orrery .caption[data-high] { bottom: auto; top: 0.8rem; width: min(50rem, 94%); }
.layer-orrery .finale { position: absolute; left: 50%; top: 72%; translate: -50%; font-size: 1.15rem; padding: 0.7rem 1.6rem; }
.layer-orrery .skip { position: absolute; right: 0.8rem; bottom: 0.6rem; }
.orrery-side { display: flex; flex-direction: column; gap: 0.55rem; font-size: 0.85rem; }
.orrery-aimer { display: grid; grid-template-columns: 12.2rem 1fr; gap: 0.6rem; align-items: center; font-size: 0.85rem; }
.orrery-aimer .pad-label { font-size: 12px; }
.orrery-aimer .gains { display: grid; gap: 0.5rem; }
.orrery-aimer .gains b { display: block; font-size: 1.05rem; font-weight: 500; }
.orrery-heard { font-size: 0.85rem; margin-top: 0.3rem; }
.orrery-heard[data-late] { color: var(--accent); }
.orrery-bodies { display: grid; gap: 0.15rem; }
.orrery-line { display: grid; grid-template-columns: 4.1rem 1.9rem 3.6rem 2.5rem 1fr; gap: 0.3rem; align-items: center; border-radius: 5px; }
.orrery-line[data-selected] { background: color-mix(in oklab, var(--accent) 11%, transparent); }
.orrery-line > .num { text-align: right; }
.orrery-line .name { background: none; border-color: transparent; padding: 0.15rem 0.3rem; text-align: left; }
.orrery-line .collector { padding-left: 0.35rem; }
.orrery-line .dig { padding: 0.15rem 0.45rem; text-align: right; }
.orrery-line .post { padding: 0.15rem 0.2rem; justify-content: center; }
.orrery-line .post-glyph, .orrery-line .post-label { display: none; }
.orrery-line .pull { position: relative; padding: 0.1rem 0.2rem; border-radius: 3px; background: linear-gradient(90deg, color-mix(in oklab, var(--danger) 45%, transparent) var(--share, 0%), transparent var(--share, 0%)); }
.orrery-line .pull[data-loudest] { outline: 1px solid var(--danger); }
.orrery-head { color: var(--dim); font-size: 0.76rem; }
.orrery-side .build { width: 100%; }
.orrery-side .choices-row { display: flex; gap: 0.3rem; align-items: center; flex-wrap: wrap; }
.orrery-side .choices-row button { padding: 0.1rem 0.5rem; }
.orrery-side [aria-pressed='true'] { border-color: var(--accent); }
.orrery-pixel .child-game { height: 62vh; }
.orrery-pixel { width: min(64rem, 94vw); }
`;

interface Geometry { w: number; h: number; cx: number; cy: number; rx: number; ry: number; sun: number; gate: number }

function geometry(w: number, h: number): Geometry {
  const ry = Math.max(60, h / 2 - 24);
  const rx = Math.min(Math.max(60, w / 2 - 34), ry * 1.6);
  const sun = Math.min(rx, ry) * 0.095;
  return { w, h, cx: w / 2, cy: h / 2, rx, ry, sun, gate: (sun * 2.75) / Math.min(rx, ry) };
}

const at = (m: Geometry, f: number, angle: number): Point => [m.cx + f * m.rx * Math.cos(angle), m.cy + f * m.ry * Math.sin(angle)];

function bodyXY(m: Geometry, i: number, clock: number): Point {
  if (i !== LUNA) return at(m, ORBIT[i]!, bodyAngle(i, clock));
  const [x, y] = at(m, EARTH_AT, earthAngle(clock));
  const a = bodyAngle(LUNA, clock);
  return [x + LUNA_ORBIT * Math.cos(a), y + LUNA_ORBIT * 0.8 * Math.sin(a)];
}

/** Point on a transfer orbit from a body at `start` to the gate at `start + total`. */
function transfer(m: Geometry, s: OrrerySlice, i: number, start: number, total: number, u: number): Point {
  const a0 = i === LUNA ? earthAngle(start) : bodyAngle(i, start);
  const turn = gateAngle(s, start + total) - a0;
  const short = Math.atan2(Math.sin(turn), Math.cos(turn));
  const p = at(m, lerp(ORBIT[i]!, m.gate, u ** 1.25), a0 + short * u);
  if (i === LUNA) {
    const [x, y] = bodyXY(m, i, start), [ex, ey] = at(m, EARTH_AT, a0);
    p[0] += (x - ex) * (1 - u);
    p[1] += (y - ey) * (1 - u);
  }
  return p;
}

/** Radius reached by light `age` seconds after a command left. It meets each body when that body hears it. */
function lightRadius(m: Geometry, age: number, scale: number): number {
  let t0 = 0, f0 = m.gate;
  for (let i = MARS; i < BODIES.length; i++) {
    const t1 = K.lagBase + (i === MARS ? 0 : BODIES[i]!.lag * scale);
    if (age <= t1) return lerp(f0, ORBIT[i]!, (age - t0) / (t1 - t0));
    t0 = t1;
    f0 = ORBIT[i]!;
  }
  return f0 + (age - t0) * 0.05;
}

export function mount(root: HTMLElement, api: UiApi): View<OrrerySlice> {
  let selected = MERCURY;
  let light = -1;
  let clock = -1, rate = 1, seenClock = -1, sinceSeen = 0;
  let sky: { el: HTMLCanvasElement; w: number; h: number } | null = null;
  let pixel: { render(frame: Frame): void } | null = null;

  const stage = createCanvas(root);
  const g = stage.g;

  // Overlay
  const launchOne = (i: number) => api.dispatch('launch', i);
  const hits = BODIES.map((_, i) => h('button', {
    class: 'body-hit', type: 'button', onclick: () => { if (selected === i) launchOne(i); selected = i; },
  }));
  const earthHit = h('button', { class: 'earth-hit', type: 'button', tip: 'Earth. The light is on.', onclick: () => openPixel() });
  const cardName = h('h3'), cardInfo = h('div', { class: 'dim num' }), cardMood = h('div', { class: 'dim' }), cardBeam = h('div', { class: 'num' });
  const buffer = createProgressBar();
  const launchButton = h('button', { onclick: () => launchOne(selected), tip: 'Throws what waits here at the Sun. Clicking the selected body does the same.' });
  const amount = (e: MouseEvent) => (e.ctrlKey || e.metaKey ? 'max' : e.shiftKey ? 10 : api.state().prefs['engine.bulk'] ?? 1);
  const digAt = (i: number, e: MouseEvent) => api.dispatch('dig', { body: i, count: amount(e) });
  const DIG_TIP = 'One more digger. Shift-click for 10, ctrl-click for as many as we can afford.';
  const digButton = h('button', { onclick: (e: MouseEvent) => digAt(selected, e), tip: DIG_TIP });
  const recallButton = h('button', { onclick: () => api.dispatch('recall', selected), tip: 'Brings half of these diggers home. Less mass, less Dissent.' }, 'Recall half');
  const holdButton = h('button', { onclick: () => api.dispatch('toggleHold', selected), tip: 'Whether Build and Seed Pattern may add diggers here.' });
  const pipPosts = BODIES.map((_, i) => createPipPost(api, bodyPost(i)));
  const card = h('div', { class: 'card' }, h('div', { class: 'row' }, cardName, cardInfo), buffer.el, cardMood,
    cardBeam, h('div', { class: 'card-buttons' }, launchButton, digButton, recallButton, holdButton, ...pipPosts.map((p) => p.el)));
  const beamButton = h('button', { onclick: () => api.dispatch('launchAll', K.window.bright), tip: `Launches every body inside the beam, where the window is above ${K.window.bright}. Key: L. Bodies launched together form a convoy, +${percent(K.convoy.perBody)} each.` });
  const allButton = h('button', { onclick: () => api.dispatch('launchAll'), tip: 'Launches every buffer at once, whatever the window. Good for a convoy.' }, 'Launch all');
  const shellName = h('span'), shellPrice = h('span', { class: 'num' });
  const shellBar = createProgressBar();
  const shellButton = h('button', { class: 'shell-button', onclick: () => api.engine('buy', { id: SHELL }), tip: `A shell makes all output x${K.industryPerShell}. Diggers and collectors cost x${K.costPerShell}. It takes one twelfth of the light.` },
    h('span', { class: 'row' }, shellName, shellPrice), shellBar.el);
  const launchBar = h('div', { class: 'launch-bar' }, shellButton, beamButton, allButton);
  const aim = h('div', { class: 'aim', 'aria-live': 'polite' });
  const archCards = h('div', { class: 'arch-cards' });
  const archChoice = h('div', { class: 'arch-choice' }, h('h2', {}, 'Two ways to put it back'), archCards);
  let archKey = '';
  const caption = h('div', { class: 'caption', 'aria-live': 'polite' });
  const shipButton = h('button', { class: 'primary finale', onclick: () => api.dispatch('seedship'), tip: 'Spends everything. There is no way back, only a way out.' }, 'Seedship');
  const skipButton = h('button', { class: 'skip', onclick: () => api.dispatch('skipScene') }, 'Skip');
  root.append(...hits, earthHit, h('div', { class: 'dock' }, card, launchBar), aim, caption, shipButton, skipButton, archChoice);

  // Right column
  const pad = createTernaryPad({
    corners: ['Dig', 'Gather', 'Bind'], mode: 'triangle', pucks: [{ id: 'main', label: 'What we want. The pale copy is what the outer system believes we want.' }],
    onChange: (_id, w) => api.dispatch('setPuck', w),
  });
  const trail = svg('path', { fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.5, 'stroke-dasharray': '1 4', 'stroke-linecap': 'round', opacity: 0.6 });
  // The pale puck gets an outline and a ring that closes as the next order arrives.
  const ghost = svg('circle', { r: 11, fill: 'none', stroke: 'var(--text)', 'stroke-width': 1.4, 'stroke-dasharray': '3 3' });
  const wait = svg('circle', { r: 15, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, pathLength: 100 });
  const ghostLabel = svg('text', { class: 'pad-label', 'text-anchor': 'middle', x: 100, y: 170 });
  pad.under.append(trail, ghost, wait, ghostLabel);
  const delay = h('div', { class: 'orrery-heard dim', tip: 'Bodies beyond Mars act on the pale puck, not on ours. Light needs time to tell them.' });
  const gains = ['Dig', 'Gather', 'Relay'].map((name, k) => {
    const value = h('b', { class: 'num' });
    return { value, el: h('div', { tip: ['How fast every digger digs.', 'How much energy every collector makes.', 'Divides all Dissent. Bind, Relay Protocol and pips on Bind raise it.'][k] }, h('span', { class: 'dim' }, name), value) };
  });
  const aimer = h('div', { class: 'orrery-aimer' }, pad.el, h('div', { class: 'gains' }, ...gains.map((x) => x.el)));
  api.instrument.append(aimer, delay);

  const energy = createProgressBar();
  const energyText = h('span', { class: 'num' });
  const energyBox = h('div', { tip: 'Every digger needs energy. Without enough, all of them slow down. Collectors and the Gather corner make more.' },
    h('div', { class: 'row' }, h('span', {}, 'Energy'), energyText), energy.el);
  const dissent = createGauge({
    label: 'Dissent', marks: K.petitions.map((p) => ({ at: p, label: `A petition at ${p}` })), format: (v) => v.toFixed(1),
  });
  const dissentText = h('div', { class: 'num dim', tip: 'Diggers far away raise it. Bind, Relay, pips on Bind and pips on distant bodies slow it. At 100 the outer system leaves.' });
  const embassyButtons = (['grant', 'envoy', 'refuse', 'ask'] as (Answer | 'ask')[]).map((id) =>
    h('button', { onclick: () => api.dispatch('setEmbassy', id), 'data-id': id }, { grant: 'Grant', envoy: 'Envoy', refuse: 'Refuse', ask: 'Ask us' }[id]));
  const embassy = h('div', { class: 'choices-row' }, h('span', { class: 'dim' }, 'Embassy:'), ...embassyButtons);
  const status = h('div', { class: 'serif' });
  const lines = BODIES.map((b, i) => {
    const name = h('button', { class: 'name', onclick: () => { selected = i; } }, b.short);
    const count = h('span', { class: 'num' }), pull = h('span', { class: 'num pull' });
    const price = h('button', { class: 'dig num', onclick: (e: MouseEvent) => { selected = i; digAt(i, e); } });
    const post = createPipPost(api, bodyPost(i));
    return { name, count, pull, price, post, el: h('div', { class: 'orrery-line' }, name, count, pull, post.el, price) };
  });
  const collectorCount = h('span', { class: 'num' }), collectorGives = h('span', { class: 'num dim', tip: 'Energy from each collector. Every digger needs some.' });
  const collectorPrice = h('button', { class: 'dig num', tip: 'One more collector. Shift-click for 10, ctrl-click for as many as we can afford.', onclick: (e: MouseEvent) => api.engine('buy', { id: COLLECTOR, count: amount(e) }) });
  const buildButton = h('button', { class: 'build', onclick: () => api.dispatch('build'), tip: `Buys diggers and collectors in the ratio of the puck, up to ${percent(K.seedShare)} of the next shell each. Seed Pattern presses this for us in later runs.` }, 'Build by the puck');
  const bodies = h('div', { class: 'orrery-bodies' },
    h('div', { class: 'orrery-line orrery-head' }, h('span', {}, 'Body'), h('span', { class: 'num', tip: 'Diggers.' }, 'No.'),
      h('span', { class: 'num', tip: 'How much each body adds to Dissent.' }, 'Dissent'), h('span', { class: 'num' }, 'Pips'), h('span', { class: 'num' }, 'Price')),
    ...lines.map((l) => l.el),
    h('div', { class: 'orrery-line' }, h('span', { class: 'collector' }, 'Collector'), collectorCount, collectorGives, h('span'), collectorPrice), buildButton);
  const side = h('div', { class: 'orrery-side' }, bodies, energyBox, dissent.el, dissentText, embassy, status);
  api.panel.append(side);

  const onKey = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== 'l' || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest('input, textarea, dialog')) return;
    api.dispatch('launchAll', K.window.bright);
  };
  if (!api.readOnly) document.addEventListener('keydown', onKey);

  /** Design 6.3: a private studio inside the pixel. It is not saved. */
  function openPixel(): void {
    if (api.readOnly || pixel) return;
    const child = api.ctx().child;
    const world = child.create('studio', api.state().run);
    const box = h('div');
    const dialog = openDialog('orrery-pixel', h('p', { class: 'serif' }, 'Somebody down there is up late.'), box);
    const inner = api.mountChild(box, () => world);
    let carry = 0;
    pixel = {
      render(frame) {
        carry = Math.min(0.5, carry + frame.dt);
        while (carry >= 0.1) { child.step(world, 0.1, 'careful'); carry -= 0.1; }
        inner.render(frame);
      },
    };
    dialog.addEventListener('close', () => { inner.destroy(); pixel = null; });
  }

  // Drawing
  let m = geometry(1, 1);
  let accent: RGB = GOLD;

  function drawSky(): void {
    if (!sky || sky.w !== m.w || sky.h !== m.h) {
      const el = document.createElement('canvas');
      const ratio = window.devicePixelRatio || 1;
      el.width = Math.round(m.w * ratio);
      el.height = Math.round(m.h * ratio);
      const c = el.getContext('2d')!;
      c.scale(ratio, ratio);
      const count = Math.round((m.w * m.h) / 2600);
      for (let k = 0; k < count; k++) {
        const b = noise(k + 7000) ** 3;
        c.fillStyle = rgba(mix([255, 226, 200], [190, 214, 255], noise(k + 9000)), 0.25 + 0.75 * b);
        const r = 0.5 + b * 1.1;
        c.fillRect(noise(k + 3000) * m.w, noise(k + 5000) * m.h, r, r);
      }
      sky = { el, w: m.w, h: m.h };
    }
    g.globalAlpha = 0.25 + 0.75 * (1 - light);
    g.drawImage(sky.el, 0, 0, m.w, m.h);
    g.globalAlpha = 1;
  }

  function ring(f: number, a0 = 0, a1 = TAU, ox = 0, oy = 0): void {
    g.beginPath();
    g.ellipse(m.cx + ox, m.cy + oy, f * m.rx, f * m.ry, 0, a0, a1);
  }

  function glow(x: number, y: number, r: number, c: RGB, a: number): void {
    if (a <= 0.003 || r <= 0) return;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, rgba(c, a));
    grad.addColorStop(0.35, rgba(c, a * 0.35));
    grad.addColorStop(1, rgba(c, 0));
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  function drawBeam(s: OrrerySlice): void {
    const a = gateAngle(s, clock);
    const half = Math.acos((K.window.bright - 1) / windowRange(s));
    // Drawn in the unit circle of the orbits, where the beam is a plain sector.
    g.save();
    g.translate(m.cx, m.cy);
    g.scale(m.rx * 1.02, m.ry * 1.02);
    const across = g.createConicGradient(a - half, 0, 0), span = (2 * half) / TAU;
    for (const [u, k] of [[0, 0.1], [0.2, 0.3], [0.5, 1], [0.8, 0.3], [1, 0.1]] as const) across.addColorStop(span * u, rgba(accent, 0.26 * k));
    g.fillStyle = across;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 1, a - half, a + half);
    g.closePath();
    g.fill();
    g.restore();
    g.lineWidth = 1;
    g.setLineDash([2, 5]);
    for (const side of [-half, half]) {
      const [x, y] = at(m, 1.02, a + side), [x0, y0] = at(m, m.gate, a + side);
      g.strokeStyle = rgba(accent, 0.4);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x, y);
      g.stroke();
    }
    g.setLineDash([]);
  }

  interface Floater { x: number; y: number; text: string; age: number; size: number; bright: number; ring: boolean; body?: number }
  let floats: Floater[] = [];
  let flying: Flight[] = [], lastFlight = -1, pulse = 0, lastConvoy = 0, orders = 0;

  /** Watches the slice for launches, arrivals and orders that have been heard. */
  function notice(s: OrrerySlice, dt: number): void {
    for (const f of floats) f.age += dt;
    floats = floats.filter((f) => f.age < 2.4);
    pulse *= Math.exp(-dt * 2.2);
    if (lastFlight < 0 || s.nextFlight < lastFlight) { lastFlight = s.nextFlight; flying = [...s.flights]; floats = []; lastConvoy = 0; }
    const landed = flying.filter((f) => !s.flights.some((x) => x.id === f.id));
    if (landed.length && !s.scene && !s.ship) {
      const value = sum(landed.map((f) => flightValue(s, f, api.ctx())));
      const best = Math.max(...landed.map((f) => (f.window - 1) / windowRange(s)));
      const share = clamp01((6 * value) / shellCost(s, Math.min(shells(s), K.shells - 1)));
      pulse = Math.min(1, pulse + 0.25 + 0.75 * share);
      const [x, y] = at(m, m.gate * 1.25, gateAngle(s, clock));
      floats.push({ x, y, text: `+${format(value)}`, age: 0, size: 12 + 7 * share, bright: best, ring: true });
    }
    for (const f of s.flights) {
      if (f.id < lastFlight) continue;
      floats = floats.filter((x) => x.body !== f.body);
      const [x, y] = bodyXY(m, f.body, clock);
      floats.push({ x, y: y - SIZE[f.body]! - 12, text: `x${f.window.toFixed(2)}`, age: 0, size: f.window > K.window.bright ? 16 : 11, bright: (f.window - 1) / windowRange(s), ring: f.window > K.window.bright, body: f.body });
    }
    if (s.convoy.size > 1 && s.convoy.age < 1 && s.convoy.id * 100 + s.convoy.size !== lastConvoy) {
      lastConvoy = s.convoy.id * 100 + s.convoy.size;
      floats = floats.filter((f) => !f.text.startsWith('Convoy'));
      floats.push({ x: m.cx, y: m.cy + m.sun * 4.6, text: `Convoy of ${s.convoy.size}, +${percent(K.convoy.perBody * s.convoy.size)}`, age: 0, size: 15, bright: 1, ring: false });
    }
    const far = BODIES.reduce((best, _, i) => (i > MARS && diggers(s, i) > 0 ? i : best), -1);
    if (orders > 0 && s.commands.length === 0 && far >= 0 && !s.scene && !s.ship) {
      const [x, y] = bodyXY(m, far, clock);
      floats.push({ x, y: y - SIZE[far]! - 26, text: HEARD, age: 0, size: 12, bright: -1, ring: true });
    }
    orders = s.commands.length;
    lastFlight = s.nextFlight;
    flying = [...s.flights];
    if (floats.length > 24) floats = floats.slice(-24);
  }

  function drawFloats(): void {
    g.textAlign = 'center';
    for (const f of floats) {
      const u = f.age / 2.4, a = Math.min(1, f.age * 8) * (1 - u ** 2);
      const c = f.bright < 0 ? LIGHT : mix(accent, [255, 248, 225], 0.3 + 0.5 * clamp01(f.bright));
      if (f.ring && f.age < 0.8) {
        g.strokeStyle = rgba(c, 0.8 * (1 - f.age / 0.8));
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(f.x, f.y + 12, 8 + 46 * ease(f.age / 0.8), 0, TAU);
        g.stroke();
      }
      g.font = `600 ${f.size}px ui-monospace, monospace`;
      g.fillStyle = 'rgba(8,6,6,0.65)';
      const y = f.y - 26 * ease(u);
      g.globalAlpha = a;
      const w = g.measureText(f.text).width;
      g.fillRect(f.x - w / 2 - 4, y - f.size, w + 8, f.size + 5);
      g.fillStyle = rgba(c, 1);
      g.fillText(f.text, f.x, y);
      g.globalAlpha = 1;
    }
  }

  /** How far a body and its orbit have drifted from the Sun, and how visible they still are. */
  function drift(s: OrrerySlice, i: number, sceneT: number): { x: number; y: number; alpha: number } {
    let t = 0;
    if (s.goneAt[i]! >= 0) t = clock - s.goneAt[i]!;
    else if (s.scene && i >= MARS) t = Math.max(0, (sceneT * K.secessionSeconds) / s.scene.total - (KUIPER - i) * 0.8);
    if (t <= 0) return { x: 0, y: 0, alpha: 1 };
    if (s.lost[i]) return { x: 0, y: 0, alpha: 1 - t / 4 };
    if (api.reducedMotion()) return { x: 0, y: 0, alpha: 1 - t / 8 };
    const start = s.goneAt[i]! >= 0 ? s.goneAt[i]! : s.clock - (s.scene?.t ?? 0);
    const a = bodyAngle(i, start) + 0.9;
    const d = 7 * t * t;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, alpha: 1 - Math.max(0, t - 9) / 5 };
  }

  function drawOrbit(s: OrrerySlice, i: number, sceneT: number): void {
    const f = ORBIT[i]!;
    const o = drift(s, i, sceneT);
    if (o.alpha <= 0) return;
    const known = isOpen(s, i, api.ctx()) || s.goneAt[i]! >= 0;
    const angle = i === LUNA ? earthAngle(clock) : bodyAngle(i, clock);
    g.globalAlpha = o.alpha;
    // The orbits of distant bodies come apart as Dissent rises.
    const loose = i > MARS && known ? (s.arch === 'choir' ? s.bodyDissent[i]! : s.dissent) / 100 : 0;
    g.lineWidth = 1;
    g.setLineDash(known ? (loose > 0.05 ? [16 - 10 * loose, 14 * loose] : []) : [2, 7]);
    g.strokeStyle = rgba(mix([150, 140, 125], accent, 0.35), known ? 0.26 : 0.13);
    ring(f, 0, TAU, o.x, o.y);
    g.stroke();
    g.setLineDash([]);
    if (known) {
      const c = i === LUNA ? EARTH : COLOR[i]!;
      const [x, y] = at(m, f, angle);
      const grad = g.createConicGradient(Math.atan2(y - m.cy, x - m.cx), m.cx + o.x, m.cy + o.y);
      grad.addColorStop(0, rgba(c, 0));
      grad.addColorStop(0.68, rgba(c, 0));
      grad.addColorStop(1, rgba(c, 0.75));
      g.strokeStyle = grad;
      g.lineWidth = i >= JUPITER ? 2.2 : 1.7;
      ring(f, angle - 0.32 * TAU, angle, o.x, o.y);
      g.stroke();
    }
    if (i === BELT || i === KUIPER) {
      const turn = (TAU * clock) / BODIES[i]!.period;
      g.fillStyle = rgba(COLOR[i]!, known ? 0.3 + 0.35 * light : 0.14);
      for (const d of i === BELT ? DUST : ICE) {
        const [x, y] = at(m, f + d.off, d.angle + turn * (1 - d.off * 4));
        g.fillRect(x + o.x, y + o.y, d.size, d.size);
      }
    }
    g.globalAlpha = 1;
  }

  function disc(x: number, y: number, r: number, c: RGB, alpha = 1): void {
    const a = Math.atan2(m.cy - y, m.cx - x);
    const lit = 0.22 + 0.78 * light;
    const bright = mix([8, 6, 6], mix(c, accent, 0.25 * (1 - light)), lit);
    const grad = g.createRadialGradient(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.1, x, y, r * 1.05);
    grad.addColorStop(0, rgba(mix(bright, [255, 250, 240], 0.25 * light), alpha));
    grad.addColorStop(0.55, rgba(bright, alpha));
    grad.addColorStop(1, rgba(mix(bright, [4, 4, 8], 0.8), alpha));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }

  function drawBody(s: OrrerySlice, i: number, r: Rates, sceneT: number): Point | null {
    const o = drift(s, i, sceneT);
    let [x, y] = bodyXY(m, i, clock);
    x += o.x; y += o.y;
    if (o.alpha <= 0 || x < -80 || y < -80 || x > m.w + 80 || y > m.h + 80) return null;
    const open = isOpen(s, i, api.ctx());
    const size = SIZE[i]!, n = diggers(s, i);
    g.globalAlpha = o.alpha * (open || s.goneAt[i]! >= 0 ? 1 : 0.6);
    if (i === SATURN) {
      g.lineWidth = 3;
      g.strokeStyle = rgba(COLOR[i]!, 0.2 + 0.4 * light);
      g.beginPath();
      g.ellipse(x, y, size * 1.9, size * 0.6, -0.35, Math.PI, TAU);
      g.stroke();
    }
    disc(x, y, size, COLOR[i]!);
    if (i === SATURN) {
      g.beginPath();
      g.ellipse(x, y, size * 1.9, size * 0.6, -0.35, 0, Math.PI);
      g.stroke();
    }
    if (i === JUPITER) {
      g.strokeStyle = rgba([150, 96, 66], 0.2 + 0.35 * light);
      g.lineWidth = 2;
      for (const k of [-0.35, 0.05, 0.42]) {
        const half = Math.sqrt(1 - k * k) * size * 0.95;
        g.beginPath();
        g.moveTo(x - half, y + k * size);
        g.lineTo(x + half, y + k * size);
        g.stroke();
      }
      for (let k = 0; k < 4; k++) {
        const a = clock * (0.9 - k * 0.17) + k * 2;
        disc(x + Math.cos(a) * (size + 6 + k * 4), y + Math.sin(a) * (size + 6 + k * 4) * 0.5, 1.6, [220, 210, 190]);
      }
    }
    // Machinery: one light per doubling of the digger count.
    if (n > 0 && !s.scene) {
      const lights = Math.min(9, 1 + Math.floor(Math.log2(n)));
      const idle = i === MERCURY && s.flare > 0;
      g.fillStyle = rgba(mix(accent, [255, 235, 200], 0.4), idle ? 0.2 : 0.55 + 0.4 * r.power);
      for (let k = 0; k < lights; k++) {
        const a = clock * (idle ? 0 : 0.8) + (k * TAU) / lights;
        g.fillRect(x + Math.cos(a) * (size + 3) - 0.9, y + Math.sin(a) * (size + 3) - 0.9, 1.8, 1.8);
      }
      const fill = clamp01(s.buffers[i]! / Math.max(1e-9, r.steady[i]! * K.buffer.seconds));
      const w = windowOf(s, i, clock);
      const good = w > K.window.bright;
      g.lineWidth = good ? 3 : 1.8;
      g.strokeStyle = rgba(good ? mix(accent, [255, 245, 215], 0.35) : accent, good ? 1 : 0.55);
      g.beginPath();
      g.arc(x, y, size + 7, -Math.PI / 2, -Math.PI / 2 + TAU * fill);
      g.stroke();
      if (good && fill > 0.2) glow(x, y, size + 26, accent, 0.18 + 0.1 * Math.sin(clock * 4));
      if (fill > 0.08) {
        g.fillStyle = good ? rgba([255, 240, 210], 1) : themeColor('--dim');
        g.font = good ? '600 13px ui-monospace, monospace' : '11px ui-monospace, monospace';
        g.textAlign = 'center';
        g.fillText(`x${w.toFixed(2)}`, x, y - size - 12);
      }
    }
    if (s.autonomous[i] && open) {
      g.fillStyle = g.strokeStyle = rgba([255, 240, 220], 0.9);
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x + size * 0.5, y - size);
      g.lineTo(x + size * 0.5, y - size - 11);
      g.lineTo(x + size * 0.5 + 8, y - size - 8);
      g.lineTo(x + size * 0.5, y - size - 5);
      g.stroke();
      g.fill();
    }
    const here = api.ctx().pips(bodyPost(i));
    for (let k = 0; k < here; k++) diamond(x - size - 12 - k * 9, y, 4, accent, 1);
    if (!s.scene) {
      if (i === selected && open) {
        g.strokeStyle = rgba([255, 250, 240], 0.5);
        g.lineWidth = 1;
        g.setLineDash([3, 4]);
        g.beginPath();
        g.arc(x, y, size + 12, clock * 0.3, clock * 0.3 + TAU);
        g.stroke();
        g.setLineDash([]);
      }
      g.fillStyle = themeColor('--dim');
      g.font = '11px system-ui, sans-serif';
      g.textAlign = 'center';
      if (i !== LUNA || i === selected) g.fillText(open ? BODIES[i]!.name : s.arch === 'hermit' && i > MARS ? 'closed' : `${BODIES[i]!.name}, shell ${BODIES[i]!.opensAt}`, x, y + size + 20);
    }
    g.globalAlpha = 1;
    return [x, y];
  }

  function diamond(x: number, y: number, r: number, c: RGB, a: number): void {
    g.fillStyle = rgba(c, a);
    g.beginPath();
    g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y);
    g.fill();
  }

  function drawEarth(s: OrrerySlice): Point {
    const [x, y] = at(m, EARTH_AT, earthAngle(clock));
    if (s.earth === 'inside') return [x, y];
    if (s.earth === 'used') {
      g.strokeStyle = rgba(EARTH, 0.25);
      g.setLineDash([2, 3]);
      g.beginPath();
      g.arc(x, y, 7, 0, TAU);
      g.stroke();
      g.setLineDash([]);
      return [x, y];
    }
    if (s.earth === 'window') {
      // The one segment left open: a thread of daylight.
      const grad = g.createLinearGradient(m.cx, m.cy, x, y);
      grad.addColorStop(0, 'rgba(255,240,200,0.35)');
      grad.addColorStop(1, 'rgba(223,241,255,0.05)');
      g.strokeStyle = grad;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(m.cx, m.cy);
      g.lineTo(x, y);
      g.stroke();
      glow(x, y, 16, [159, 212, 255], 0.6);
      g.fillStyle = '#e9f6ff';
      g.beginPath();
      g.arc(x, y, lerp(1.8, 6, light), 0, TAU);
      g.fill();
    } else disc(x, y, 7, EARTH);
    return [x, y];
  }

  function motes(s: OrrerySlice, f: Flight): void {
    const u = clamp01((clock - f.at) / f.total);
    const strength = (f.window - 1) / windowRange(s);
    const count = 16 + Math.min(14, f.size * 2);
    const c = mix(accent, [255, 246, 220], 0.35 + 0.35 * strength);
    for (let k = 0; k < count; k++) {
      const v = u * 1.22 - k * 0.0095;
      if (v <= 0 || v >= 1) continue;
      const [x, y] = transfer(m, s, f.body, f.at, f.total, v);
      const spread = (noise(f.id * 31 + k) - 0.5) * 9 * (1 - v);
      const r = (k < 3 ? 2.3 : 1.5) * (1 + 0.25 * strength);
      g.fillStyle = rgba(c, (1 - k / count) * (0.6 + 0.4 * strength));
      g.beginPath();
      g.arc(x + spread, y - spread * 0.6, r, 0, TAU);
      g.fill();
    }
    if (u > 0.82) {
      const [x, y] = at(m, m.gate, gateAngle(s, clock));
      glow(x, y, 26, c, 0.5 * (1 - (u - 0.82) / 0.18) * (0.6 + 0.5 * strength));
    }
  }

  function drawPaths(s: OrrerySlice, r: Rates): void {
    for (let i = 0; i < BODIES.length; i++) {
      if (diggers(s, i) === 0) continue;
      const fill = clamp01(s.buffers[i]! / Math.max(1e-9, r.steady[i]! * K.buffer.seconds));
      if (fill < 0.08) continue;
      const good = clamp01((windowOf(s, i, clock) - 1) / windowRange(s));
      const total = BODIES[i]!.flight;
      g.strokeStyle = rgba(mix(accent, [255, 246, 220], 0.4 * good), (0.12 + 0.75 * good * good) * (0.35 + 0.65 * fill));
      g.lineWidth = 0.8 + 1.8 * good;
      g.beginPath();
      for (let k = 0; k <= 22; k++) {
        const [x, y] = transfer(m, s, i, clock, total, k / 22);
        if (k) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
      // Overflow leaks along the path one mote at a time.
      if (fill > 0.985) {
        g.fillStyle = rgba(accent, 0.55);
        for (let k = 0; k < 3; k++) {
          const [x, y] = transfer(m, s, i, clock, total, ((clock * 0.16 + k / 3 + i * 0.13) % 1));
          g.fillRect(x - 1, y - 1, 2, 2);
        }
      }
    }
  }

  function drawLight(s: OrrerySlice, ahead: number): void {
    const scale = lagScale(api.ctx());
    s.commands.forEach((c, k) => {
      const age = c.total - c.left + ahead;
      if (age < 0) return;
      const edge = k === 0 || k === s.commands.length - 1;
      const f = lightRadius(m, Math.min(age, c.total), scale);
      g.strokeStyle = rgba(LIGHT, (edge ? 0.95 : 0.2) * (1 - 0.35 * f));
      g.lineWidth = edge ? 2.4 : 1;
      ring(f);
      g.stroke();
      if (edge) {
        g.strokeStyle = rgba(LIGHT, 0.13);
        g.lineWidth = 12;
        g.stroke();
      }
    });
    const ctx = api.ctx();
    for (const t of api.state().attention.transit) {
      const i = BODIES.findIndex((_, k) => bodyPost(k) === t.post);
      if (i < 0) continue;
      const u = clamp01(1 - (t.remaining - ahead) / Math.max(0.01, lagOf(i, ctx)));
      const [bx, by] = bodyXY(m, i, clock);
      const x = lerp(m.cx, bx, u), y = lerp(m.cy, by, u);
      g.strokeStyle = rgba(accent, 0.35);
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(lerp(m.cx, bx, Math.max(0, u - 0.15)), lerp(m.cy, by, Math.max(0, u - 0.15)));
      g.lineTo(x, y);
      g.stroke();
      glow(x, y, 14, accent, 0.6);
      diamond(x, y, 4, mix(accent, [255, 250, 235], 0.4), 1);
    }
  }

  /** One meridian of the sphere around the Sun. Only the near or the far side is drawn. */
  function hoop(k: number, near: boolean, fraction: number, alpha: number, width: number, c: RGB): void {
    const part = clamp01(near ? fraction * 2 : fraction * 2 - 1);
    if (part <= 0) return;
    const radius = m.sun * (CAGE + 0.012 * k);
    const time = api.reducedMotion() ? 0 : clock;
    // Steps of five spread the first shells evenly over the sphere.
    const phase = 0.3 + (((k * 5) % K.shells) * Math.PI) / K.shells + time * 0.07;
    const side = Math.sign(Math.sin(phase) * Math.cos(phase)) * (near ? 1 : -1);
    const a0 = side > 0 ? 0 : Math.PI;
    const panel = (TAU * radius) / PANELS;
    g.setLineDash([panel * 0.84, panel * 0.16]);
    g.lineWidth = width;
    g.strokeStyle = rgba(c, alpha);
    g.beginPath();
    g.ellipse(m.cx, m.cy, radius, radius * Math.abs(Math.cos(phase)), AXIS, a0, a0 + Math.PI * part);
    g.stroke();
    g.setLineDash([]);
  }

  /** A line between the heads of a convoy. */
  function drawConvoys(s: OrrerySlice): void {
    const heads = new Map<number, Point[]>();
    for (const f of s.flights) {
      if (f.size < 2) continue;
      const p = transfer(m, s, f.body, f.at, f.total, clamp01((clock - f.at) / f.total));
      heads.set(f.convoy, [...(heads.get(f.convoy) ?? []), p]);
    }
    g.lineWidth = 1;
    g.strokeStyle = rgba(mix(accent, [255, 246, 220], 0.5), 0.35);
    for (const points of heads.values()) {
      g.beginPath();
      points.forEach(([x, y], k) => { if (k) g.lineTo(x, y); else g.moveTo(x, y); });
      g.stroke();
    }
  }

  function drawSun(s: OrrerySlice): void {
    const n = shells(s);
    glow(m.cx, m.cy, m.sun * (3 + 5 * pulse), mix(accent, [255, 246, 220], 0.4), 0.55 * pulse);
    const flash = clamp01(1 - (clock - s.shellAt) / 2.5);
    const giant = api.ctx().variation('red-giant') ? 1.18 : 1;
    const part = n < K.shells ? clamp01(s.mass / shellCost(s, n)) : 0;
    const hoops = (near: boolean) => {
      for (let k = 0; k < n; k++) {
        const fresh = k === n - 1 ? flash : 0;
        hoop(k, near, 1, (near ? 0.9 : 0.28) + fresh * 0.4, 2 + fresh * 2.5, mix(accent, [255, 250, 230], fresh * 0.8));
      }
      if (n < K.shells && !s.ship) {
        hoop(n, near, 1, near ? 0.14 : 0.07, 1, accent);
        hoop(n, near, part, near ? 0.75 : 0.35, 1.6, mix(accent, [255, 245, 220], 0.3));
      }
    };
    hoops(false);
    // The disc: white-gold by day, an ember with a dark face at the end.
    const r = m.sun * giant;
    const rim = mix(INFRARED, GOLD, light), core = mix(rim, [255, 248, 225], light), heat = Math.max(0.12, light ** 0.6);
    const grad = g.createRadialGradient(m.cx, m.cy, 0, m.cx, m.cy, r);
    grad.addColorStop(0, rgba(mix([20, 7, 7], core, heat), 1));
    grad.addColorStop(0.72, rgba(mix([26, 8, 7], mix(core, rim, 0.5), heat), 1));
    grad.addColorStop(1, rgba(rim, 0.55 + 0.45 * light));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(m.cx, m.cy, r, 0, TAU);
    g.fill();
    if (s.arch === 'lens' && n > 0) {
      g.save();
      g.clip();
      g.fillStyle = 'rgba(10,5,6,0.8)';
      const band = (2 * r) / K.shells;
      for (let k = 0; k < n; k++) g.fillRect(m.cx - r, m.cy - r + ((k * 5) % K.shells) * band, r * 2, band * 0.8);
      g.restore();
    }
    if (s.flare > 0) {
      const q = s.flare / K.flare.seconds;
      glow(m.cx, m.cy, m.sun * (4 + 2 * Math.sin(clock * 3)), [255, 214, 150], 0.5 * Math.min(1, q * 4));
      g.strokeStyle = rgba([255, 220, 160], 0.7);
      g.lineWidth = 1.6;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + clock * 0.2, len = m.sun * (0.5 + 0.45 * Math.sin(clock * 2 + k * 1.9) ** 2);
        g.beginPath();
        g.ellipse(m.cx + Math.cos(a) * r, m.cy + Math.sin(a) * r, len, m.sun * 0.28, a, -Math.PI / 2 - 0.9, Math.PI / 2 + 0.9);
        g.stroke();
      }
    }
    if (n > 0) {
      // The sphere fills in as it closes.
      const radius = m.sun * CAGE;
      const shade = g.createRadialGradient(m.cx, m.cy, r * 0.8, m.cx, m.cy, radius);
      shade.addColorStop(0, `rgba(10,4,5,${(0.05 * n).toFixed(2)})`);
      shade.addColorStop(1, `rgba(16,6,6,${(0.02 * n).toFixed(2)})`);
      g.fillStyle = shade;
      g.beginPath();
      g.arc(m.cx, m.cy, radius, 0, TAU);
      g.fill();
    }
    hoops(true);
    if (flash > 0) {
      glow(m.cx, m.cy, m.rx * 1.3, mix(accent, [255, 250, 235], 0.4), 0.7 * flash * flash);
      g.strokeStyle = rgba(mix(accent, [255, 250, 235], 0.5), flash * 0.7);
      g.lineWidth = 1 + 4 * flash;
      ring(m.gate + (1 - flash) * 0.9);
      g.stroke();
      g.lineWidth = 1;
      ring(m.gate + (1 - flash) * 0.7);
      g.stroke();
    }
    if (s.ship || n >= K.shells) return;
    const a = gateAngle(s, clock);
    g.strokeStyle = rgba(mix(accent, [255, 250, 235], 0.5), 0.95);
    g.lineWidth = 3.5;
    ring(m.gate, a - 0.22, a + 0.22);
    g.stroke();
  }

  function drawComet(s: OrrerySlice): void {
    const t = (clock - s.cometAt) / 26;
    if (t < 0 || t > 1) return;
    const x = lerp(-60, m.w + 60, t), y = m.h * (0.1 + 0.32 * (2 * t - 1) ** 2 * (t < 0.5 ? 1 : 0.4));
    const dx = x - m.cx, dy = y - m.cy, d = Math.hypot(dx, dy) || 1;
    const grad = g.createLinearGradient(x, y, x + (dx / d) * 90, y + (dy / d) * 90);
    grad.addColorStop(0, rgba(LIGHT, 0.7));
    grad.addColorStop(1, rgba(LIGHT, 0));
    g.strokeStyle = grad;
    g.lineCap = 'round';
    for (const [w, k] of [[5, 0.6], [2, 1]] as const) {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (dx / d) * 90 * k, y + (dy / d) * 90 * k);
      g.stroke();
    }
    g.lineCap = 'butt';
    glow(x, y, 16, LIGHT, 0.8);
  }

  function drawNeighbours(z: number, t: number): void {
    const size = Math.min(m.w, m.h) / 2;
    const spread = 1 + 26 * z;
    const shown = ease((t - 0.3) / 0.45);
    for (let k = 0; k < STARS.length; k++) {
      const [sx, sy] = STARS[k]!;
      const x = m.cx + sx * m.w * 0.48 * spread, y = m.cy + sy * m.h * 0.46 * spread;
      if (x < -20 || y < -20 || x > m.w + 20 || y > m.h + 20) continue;
      if (k === 0) {
        glow(x, y, 18, INFRARED, 0.75 * ease((t - 0.62) / 0.2));
        g.fillStyle = rgba(mix(INFRARED, [255, 220, 200], 0.4), ease((t - 0.62) / 0.2));
        g.beginPath();
        g.arc(x, y, 2.2, 0, TAU);
        g.fill();
        continue;
      }
      const b = 0.55 + 0.45 * noise(k + 300);
      glow(x, y, 9 + 8 * b, k % 5 === 0 ? [255, 214, 170] : LIGHT, 0.5 * b * shown);
      g.fillStyle = rgba([255, 255, 255], shown * b);
      g.beginPath();
      g.arc(x, y, 1 + b * 0.9, 0, TAU);
      g.fill();
    }
    // The ship, always accelerating.
    const d = size * (0.12 * t + 0.62 * t * t), a = -0.62;
    const x = m.cx + Math.cos(a) * d * 1.3, y = m.cy + Math.sin(a) * d;
    const grad = g.createLinearGradient(x, y, m.cx, m.cy);
    grad.addColorStop(0, 'rgba(255,240,215,0.95)');
    grad.addColorStop(0.5, rgba(INFRARED, 0.25));
    grad.addColorStop(1, rgba(INFRARED, 0));
    g.strokeStyle = grad;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(m.cx, m.cy);
    g.stroke();
    glow(x, y, 15, [255, 232, 205], 0.9);
  }

  /** Smooth clock between the ten ticks per second of the simulation. */
  let frameDt = 0;
  function advanceClock(s: OrrerySlice, dt: number): void {
    frameDt = dt;
    sinceSeen += dt;
    if (seenClock < 0 || s.clock < seenClock) { seenClock = clock = s.clock; sinceSeen = 0; }
    if (s.clock > seenClock) {
      if (sinceSeen > 0) rate += ((s.clock - seenClock) / sinceSeen - rate) * 0.15;
      seenClock = s.clock;
      sinceSeen = 0;
    } else if (sinceSeen > 0.4) rate = 0;
    clock += rate * dt + (s.clock - clock) * Math.min(1, dt * 3);
    if (Math.abs(s.clock - clock) > 1 + rate * 0.5) clock = s.clock;
  }

  function drawStage(s: OrrerySlice, r: Rates): void {
    if (!stage.begin()) return;
    m = geometry(stage.width, stage.height);
    accent = mix(INFRARED, GOLD, light);
    const ahead = clock - s.clock;
    const sceneT = s.scene ? Math.max(0, s.scene.t + ahead) : 0;
    drawSky();
    const shipT = s.ship ? clamp01((s.ship.t + ahead) / s.ship.total) : 0;
    const zoom = s.ship ? Math.exp(-ZOOM_DEPTH * ease((shipT - 0.08) / 0.74)) : 1;
    if (zoom > 0.012) {
      g.save();
      g.translate(m.cx, m.cy);
      g.scale(zoom, zoom);
      g.translate(-m.cx, -m.cy);
      g.globalAlpha = 1;
      glow(m.cx, m.cy, m.rx * 1.05, accent, 0.05 + 0.34 * light);
      glow(m.cx, m.cy, m.sun * 4.5, mix(accent, [255, 240, 205], light * 0.6), 0.16 + 0.5 * light);
      if (!s.ship && !s.scene && shells(s) < K.shells) drawBeam(s);
      for (let i = 0; i < BODIES.length; i++) if (i !== LUNA) drawOrbit(s, i, sceneT);
      drawOrbit(s, LUNA, sceneT);
      if (!s.scene && !s.ship) {
        drawPaths(s, r);
        drawLight(s, ahead);
      }
      notice(s, frameDt);
      drawConvoys(s);
      for (const f of s.flights) motes(s, f);
      drawSun(s);
      const earth = drawEarth(s);
      place(earthHit, earth, 26, s.earth === 'window' && !s.ship);
      for (let i = 0; i < BODIES.length; i++) {
        const p = drawBody(s, i, r, sceneT);
        place(hits[i]!, p, Math.max(30, SIZE[i]! * 2 + 18), p !== null && !s.ship && !s.scene && isOpen(s, i, api.ctx()));
      }
      drawComet(s);
      if (!s.scene && !s.ship) drawFloats();
      g.restore();
    }
    if (s.ship) drawNeighbours(zoom, shipT);
    g.globalAlpha = 1;
  }

  function place(el: HTMLElement, p: Point | null, size: number, visible: boolean): void {
    show(el, visible);
    if (!p || !visible) return;
    el.style.width = el.style.height = `${size}px`;
    el.style.transform = `translate(${(p[0] - size / 2).toFixed(1)}px, ${(p[1] - size / 2).toFixed(1)}px)`;
  }

  /** The most useful next step, or '' when the player needs no help. */
  function advice(s: OrrerySlice, r: Rates): string {
    const ctx = api.ctx(), n = shells(s);
    if (ctx.resets() > 0) return '';
    if (ctx.canBuy(TIMER)) return ADVICE.timer;
    if (ctx.canBuy(FOREMAN)) return ADVICE.foreman;
    if (n < 2) {
      if (BODIES.every((_, i) => diggers(s, i) === 0)) return ADVICE.dig;
      if (ctx.canBuy(SHELL)) return ADVICE.shell;
      if (r.power < 0.99) return ADVICE.power;
      if (ctx.readStat('orrery.launches') < 3) {
        const i = r.steady.indexOf(Math.max(...r.steady)), t = brightIn(s, i);
        return t === 0 ? fill(ADVICE.now, BODIES[i]!.the).replace('{window}', percent(windowOf(s, i)))
          : fill(ADVICE.wait, BODIES[i]!.the).replace('{time}', `${t} s`);
      }
      return n === 0 ? ADVICE.save.replace('{gain}', String(K.industryPerShell)) : '';
    }
    const loud = loudest(s, ctx);
    return loud > MARS && n < K.shells && dissentRate(s, ctx) > 0 && ctx.freePips > 0 && ctx.pipsPlaced(bodyPost(loud)) === 0
      ? fill(ADVICE.pip, BODIES[loud]!.the) : '';
  }

  /** A sketch of each architecture for its card. */
  function sketch(id: string): SVGSVGElement {
    const line = (cls: Record<string, unknown>) => ({ fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.5, ...cls });
    const el = svg('svg', { viewBox: '0 0 200 90', 'aria-hidden': true });
    const orbit = (rx: number, extra = {}) => svg('ellipse', { cx: 100, cy: 45, rx, ry: rx * 0.44, ...line({ stroke: 'var(--dim)', 'stroke-width': 1, ...extra }) });
    el.append(...(id === 'hermit' ? [orbit(28), orbit(38), orbit(48), orbit(75, { 'stroke-dasharray': '1 6' }), orbit(95, { 'stroke-dasharray': '1 6' })]
      : id === 'choir' ? [orbit(32), orbit(52, { stroke: 'var(--c2)', 'stroke-dasharray': '14 5' }), orbit(72, { stroke: 'var(--c4)', 'stroke-dasharray': '9 7' }), orbit(94, { stroke: 'var(--c3)', 'stroke-dasharray': '5 9' })]
      : [orbit(32), orbit(52), orbit(72), orbit(94)]));
    if (id === 'rosette') for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5 - 0.4;
      el.append(svg('path', { d: `M100 45L${100 + 95 * Math.cos(a - 0.16)} ${45 + 42 * Math.sin(a - 0.16)}L${100 + 95 * Math.cos(a + 0.16)} ${45 + 42 * Math.sin(a + 0.16)}Z`, fill: 'var(--accent)', opacity: 0.55 - k * 0.1 }));
    }
    el.append(svg('circle', { cx: 100, cy: 45, r: 11, fill: 'var(--accent)' }));
    if (id === 'lens') for (let k = 0; k < 4; k++) el.append(svg('path', { d: `M86 ${37 + k * 5.5}H114`, stroke: 'var(--surface)', 'stroke-width': 2.4 }));
    if (id === 'lattice') for (let k = 0; k < 3; k++) el.append(svg('ellipse', { cx: 100, cy: 45, rx: 18, ry: 7, transform: `rotate(${k * 60} 100 45)`, ...line({}) }));
    return el;
  }

  function renderChoice(s: OrrerySlice): void {
    const asking = s.arch === null && s.offer !== null;
    show(archChoice, asking);
    const key = asking ? s.offer!.join() : '';
    if (key === archKey) return;
    archKey = key;
    if (!asking) return;
    archCards.replaceChildren(...s.offer!.map((id) => {
      const a = ARCHITECTURES.find((x) => x.id === id)!;
      return h('button', { class: 'arch-card', onclick: () => api.dispatch('chooseArch', id) },
        h('strong', {}, a.name), sketch(id), h('span', {}, a.rule), h('span', { class: 'serif dim' }, a.consequence));
    }));
  }

  function renderLines(s: OrrerySlice, playing: boolean): void {
    const ctx = api.ctx();
    const pulls = BODIES.map((_, i) => bodyPull(s, i, ctx)), total = sum(pulls), loud = loudest(s, ctx);
    const choir = s.arch === 'choir', stirring = choir || total > K.dissent.decay * 0.5 || s.dissent > 1;
    lines.forEach((l, i) => {
      const open = isOpen(s, i, ctx);
      show(l.el, open);
      if (!open) return;
      const n = diggers(s, i), pull = pulls[i]!, level = choir ? s.bodyDissent[i]! / K.dissent.max : total > 0 ? pull / total : 0;
      setAttr(l.el, 'data-selected', i === selected ? '1' : null);
      setText(l.count, String(n));
      const heard = choir ? s.bodyDissent[i]! >= 0.5 : stirring && pull >= 0.0005;
      setText(l.pull, heard ? (choir ? s.bodyDissent[i]!.toFixed(0) : `+${pull.toFixed(3)}`) : '');
      l.pull.style.setProperty('--share', `${(100 * level * (heard ? 1 : 0)).toFixed(0)}%`);
      setAttr(l.pull, 'data-loudest', heard && i === loud && s.dissent > 5 ? '1' : null);
      const post = bodyPost(i), pips = ctx.pipsPlaced(post);
      setAttr(l.pull, 'data-tip', heard ? `${BODIES[i]!.name}: ${pull.toFixed(3)} Dissent/s, ${percent(total > 0 ? pull / total : 0)} of the total. `
        + (pips < K.bodyPips ? `One more pip here would make it ${(pull * K.dissent.pipOnBody).toFixed(3)}, after ${format(lagOf(i, ctx))} s of travel.` : 'It has all the pips it can use.') : null);
      const cost = diggerCost(s, i, n);
      setText(l.price, format(cost));
      l.price.disabled = !playing || s.mass < cost;
      setAttr(l.price, 'data-tip', `${BODIES[i]!.name}: richness ${BODIES[i]!.richness}. ${DIG_TIP}`);
      l.post.update();
    });
    setText(collectorCount, String(collectors(s)));
    setText(collectorGives, `+${format((s.arch === 'lens' ? K.lens.collector : K.collector.energy) * (K.puck.floor + K.puck.slope * s.puck[1]))} E`);
    setText(collectorPrice, format(ctx.cost(COLLECTOR)));
    collectorPrice.disabled = !playing || !ctx.canBuy(COLLECTOR);
    buildButton.disabled = !playing;
    show(buildButton, ctx.owned('orrery.seed') === 0);
  }

  function mood(s: OrrerySlice, i: number): string {
    const ctx = api.ctx();
    const parts = [];
    if (s.autonomous[i]) parts.push('Autonomous, sends 40%.');
    if (s.spite[i]! > 0) parts.push(`Working out of spite, ${Math.ceil(s.spite[i]!)} s.`);
    if (i === MERCURY && s.flare > 0) parts.push('Lying down until the flare is over.');
    if (s.arch === 'choir') parts.push(`Dissent ${s.bodyDissent[i]!.toFixed(0)}, ${signed(choirRate(s, i, ctx))}/s.`);
    else if (BODIES[i]!.lag > 0) parts.push(`Adds ${bodyPull(s, i, ctx).toFixed(3)} Dissent/s. Lag ${format(lagOf(i, ctx))} s.`);
    return parts.join(' ') || 'No lag. It hears us at once.';
  }
  const signed = (x: number) => `${x >= 0 ? '+' : ''}${x.toFixed(3)}`;

  function renderPanels(s: OrrerySlice, r: Rates): void {
    const ctx = api.ctx();
    const playing = !s.scene && !s.ship && s.arch !== null;
    if (!isOpen(s, selected, ctx)) selected = BODIES.findIndex((_, i) => isOpen(s, i, ctx));
    show(side, playing || s.arch === null);
    show(aimer, !s.ship);
    show(delay, playing);
    show(card, playing && selected >= 0);
    show(launchBar, playing && shells(s) < K.shells);
    renderChoice(s);
    renderLines(s, playing);
    const help = playing && !api.readOnly ? advice(s, r) : '';
    show(aim, help !== '' && caption.textContent === '');
    setText(aim, help);
    show(shipButton, playing && shells(s) >= K.shells);
    shipButton.disabled = s.earth === null;
    setText(shipButton, s.earth === null ? 'Earth is still waiting for an answer' : 'Seedship');
    const seen = ctx.readStat(s.ship ? 'orrery.seen.seedship' : 'orrery.seen.secession') > 0;
    show(skipButton, (s.scene !== null || s.ship !== null) && seen);
    const line = s.ship ? SEEDSHIP[s.ship.said - 1]?.[1] : s.scene ? SECESSION[s.scene.said - 1] : null;
    const closed = playing && clock - s.shellAt < 5 ? SHELL_LINES[shells(s)] : '';
    setText(caption, line ?? closed ?? '');
    setAttr(caption, 'data-high', closed ? '1' : null);

    if (playing && selected >= 0) {
      const i = selected, n = diggers(s, i), cap = r.steady[i]! * K.buffer.seconds, w = windowOf(s, i);
      setText(cardName, BODIES[i]!.name);
      setText(cardInfo, `${n} dig ${format(r.bodies[i]!)}/s`);
      buffer.set(cap > 0 ? s.buffers[i]! / cap : 0, n ? `${format(s.buffers[i]!)} waiting` : 'nothing dug here yet');
      setText(cardMood, mood(s, i));
      const t = brightIn(s, i);
      setText(launchButton, `Launch x${w.toFixed(2)}`);
      setText(cardBeam, n === 0 ? '' : t === 0 ? 'The gate faces it now.' : `Beam in ${t} s, up to x${(1 + windowRange(s)).toFixed(1)}`);
      launchButton.classList.toggle('primary', w > K.window.bright && s.buffers[i]! > 0.25 * cap && cap > 0);
      launchButton.disabled = s.buffers[i]! <= 0;
      const cost = diggerCost(s, i, n);
      setText(digButton, `Dig, ${format(cost)}`);
      digButton.disabled = s.mass < cost;
      show(recallButton, n > 1 && i > MARS);
      show(holdButton, shells(s) >= K.holdFrom || ctx.owned('orrery.seed') > 0);
      setText(holdButton, s.hold[i] ? 'Build: stays away' : 'Build: here too');
      setAttr(holdButton, 'aria-pressed', String(!s.hold[i]));
      pipPosts.forEach((p, k) => { if (k === i) p.update(); else show(p.el, false); });
      const ready = BODIES.filter((_, k) => s.buffers[k]! > 0 && windowOf(s, k) > K.window.bright).length;
      setText(beamButton, `Launch beam (${ready})`);
      beamButton.disabled = ready === 0;
      beamButton.classList.toggle('primary', ready > 0 && ctx.owned('orrery.clerk') === 0);
      if (shells(s) < K.shells) {
        const price = shellCost(s, shells(s));
        setText(shellName, `Close shell ${shells(s) + 1}`);
        setText(shellPrice, `${format(Math.min(s.mass, price))} / ${format(price)}`);
        shellBar.set(s.mass / price);
        setAttr(shellButton, 'data-ready', s.mass >= price ? '1' : null);
      }
    }
    hits.forEach((el, i) => setAttr(el, 'data-tip', isOpen(s, i, ctx)
      ? `${BODIES[i]!.name}. Richness ${BODIES[i]!.richness}. ${diggers(s, i)} diggers. ${i === selected ? 'Click to launch.' : 'Click to select, click again to launch.'}` : null));

    const shadowed = s.commands.length > 0 || s.shadow.some((v, k) => Math.abs(v - s.puck[k]!) > 0.005);
    pad.update({ weights: { main: s.puck }, shadows: { main: s.shadow }, readOnly: !playing || api.readOnly });
    const points = shadowed ? [s.shadow, ...s.commands.map((c) => c.w), s.puck] : [];
    setAttr(trail, 'd', points.length ? `M${points.map((w: Bary) => toXY(w).map((v) => v.toFixed(1)).join()).join('L')}` : '');
    const next = s.commands.at(-1);
    const [gx, gy] = toXY(s.shadow);
    for (const el of [ghost, wait]) {
      show(el, shadowed);
      setAttr(el, 'transform', `translate(${gx.toFixed(1)} ${gy.toFixed(1)}) rotate(-90)`);
    }
    const first = s.commands[0];
    setAttr(wait, 'stroke-dasharray', `${first ? (100 * clamp01(1 - first.left / first.total)).toFixed(0) : 0} 100`);
    show(ghostLabel, shadowed);
    setText(ghostLabel, first ? `heard in ${Math.ceil(first.left)} s` : '');
    setAttr(delay, 'data-late', next ? '1' : null);
    setText(delay, next ? `The outer system still follows the pale puck, for ${Math.ceil(next.left)} s.` : `Light takes ${format(commandDelay(s, ctx))} s to reach the last of us.`);
    [K.puck.floor + K.puck.slope * s.puck[0], K.puck.floor + K.puck.slope * s.puck[1], relay(s, ctx)].forEach((v, k) => setText(gains[k]!.value, `x${v.toFixed(2)}`));
    show(energyBox, collectors(s) > 0 || r.need > 0);
    setText(energyText, `${format(r.energy)} E for ${format(r.need)} E`);
    energy.set(r.power, r.power < 0.995 ? `diggers at ${percent(r.power)}` : 'every digger has power');

    // The gauge appears once there is something to measure.
    const known = s.dissent > 0 || r.bodies.some((_, i) => i > MARS && diggers(s, i) > 0) || ctx.resets() > 0;
    show(dissent.el, known);
    show(dissentText, known);
    dissent.set(s.dissent);
    const speed = dissentRate(s, ctx);
    setText(dissentText, s.arch === 'choir' ? `Loudest body. ${departed(s)} of ${K.dissent.choirLimit} have left.`
      : s.dissent <= 0 && speed <= 0 ? 'Nobody minds.' : speed > 0 ? `${signed(speed)}/s, full in ${formatTime((K.dissent.max - s.dissent) / speed)}` : `${signed(speed)}/s, falling`);
    show(embassy, ctx.owned('orrery.embassy') > 0);
    for (const b of embassyButtons) setAttr(b, 'aria-pressed', String(b.getAttribute('data-id') === s.embassy));
    setText(status, s.flare > 0 && playing ? `Solar flare: arrivals x${K.flare.launch}, ${Math.ceil(s.flare)} s.` : '');
  }

  return {
    render(s, frame) {
      const target = api.state().legacy.sun;
      light = light < 0 ? target : light + (target - light) * (1 - Math.exp(-frame.dt / 1.1));
      advanceClock(s, frame.dt);
      const r = rates(s, api.ctx());
      drawStage(s, r);
      renderPanels(s, r);
      pixel?.render(frame);
    },
    destroy() {
      document.removeEventListener('keydown', onKey);
      stage.destroy();
      pad.destroy();
    },
  };
}
