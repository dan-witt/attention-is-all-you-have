import type { UiApi, View } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { clamp01, lerp, sum } from '../../core/math.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { createDeskView } from './deskView.ts';
import { createDials, createPanels, type PickState } from './panels.ts';
import { pipsLeft } from './sim.ts';
import { EPOCHS } from './text.ts';
import { createTreeView } from './treeView.ts';
import { createWorldView } from './worldView.ts';
import { postOf, threshold, touchFactor, type PoolSlice } from './world.ts';

export const styles = `
.layer-pool { overflow: hidden; }
.layer-pool .pool-grid { height: 100%; display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 0.6rem; padding: 0 0.6rem 0.6rem; }
.layer-pool .pool-left { position: relative; min-height: 0; display: flex; flex-direction: column; }
.layer-pool .pool-epoch { display: flex; gap: 0.8rem; align-items: baseline; min-height: 1.9rem; }
.layer-pool .pool-epoch b { font: 400 1.25rem/1.2 var(--serif); }
.layer-pool .pool-epoch .pool-track { flex: 1; height: 2px; background: var(--line); align-self: center; }
.layer-pool .pool-epoch .pool-track div { height: 100%; background: var(--accent); transform-origin: left; }
.layer-pool .pool-view { position: relative; flex: 1; min-height: 0; }
.layer-pool .pool-view.picking { cursor: crosshair; }
.layer-pool .pool-hover { position: absolute; left: 0.8rem; bottom: 0.4rem; margin: 0; font-size: 0.82rem; color: #f3ecdc; text-shadow: 0 0 4px #000, 0 0 4px #000; pointer-events: none; }
.layer-pool .pool-voice { position: absolute; left: 8%; right: 8%; top: 8%; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 0.5rem; }
.layer-pool .pool-voice .pool-lesson { font: 0.86rem/1.4 var(--sans); color: #f3ecdc; opacity: 0.92; }
.layer-pool .pool-lesson:empty { display: none; }
.layer-pool .pool-guide { position: absolute; left: 7%; right: 7%; bottom: 5%; margin: 0; text-align: center; font: 1.02rem/1.4 var(--serif); color: #fff3dc;
  text-shadow: 0 1px 6px #000, 0 0 3px #000; pointer-events: none; transition: opacity 0.8s; }
.layer-pool .pool-voice.low { top: auto; bottom: 5%; }
.layer-pool .pool-voice p { margin: 0; font: italic 1.1rem/1.4 var(--serif); color: #fff3dc; text-shadow: 0 1px 6px #000, 0 0 2px #000; }
.layer-pool .pool-voice button { background: rgb(20 18 22 / 0.7); color: #fff3dc; border-color: rgb(255 243 220 / 0.35); font-size: 0.85rem; }
.layer-pool .pool-street { position: absolute; inset: 0; overflow: hidden; border-radius: 6px; background: #07090f; }
.layer-pool .pool-room { position: absolute; inset: 0; transform-origin: 50% 50%; will-change: transform; overflow: hidden; }
.layer-pool .pool-screen { position: absolute; left: 0; top: 0; transform-origin: 0 0; background: var(--bg); color: var(--text); overflow: hidden; text-align: left; }
.layer-pool .pool-screen .child-game { grid-template-columns: minmax(0, 1fr) 16rem; }
.layer-pool .pool-screen .child-side { min-width: 0; padding: 0.6rem; overflow: hidden; }
.layer-pool .pool-desk-caption { position: absolute; left: 0; right: 0; bottom: 0; padding: 1.6rem 0.8rem 0.6rem; display: flex; flex-wrap: wrap; gap: 0.3rem 0.8rem; align-items: center;
  background: linear-gradient(transparent, rgb(14 10 10 / 0.88) 45%); color: #f3ecdc; }
.layer-pool .pool-heard { flex-basis: 100%; margin: 0; font-style: italic; font-size: 0.95rem; min-height: 1.4em; }
.layer-pool .pool-copy { display: flex; gap: 0.5rem; flex: 1; min-width: 15rem; }
.layer-pool .pool-copy button { white-space: nowrap; }
.layer-pool .pool-desk-caption[data-short] .pool-copy button { border-color: var(--accent); }
.layer-pool .pool-leave { min-height: 4.6rem; padding-top: 0.5rem; display: flex; flex-direction: column; align-items: center; gap: 0.35rem; }
.layer-pool .pool-leave p { margin: 0; }
.layer-pool .pool-last { display: flex; gap: 0.7rem; }
.layer-pool .pool-last button { background: none; border: 0; padding: 0 0.2rem; font-size: 1.8rem; line-height: 1; color: var(--accent); animation: pool-in 1s; }
@keyframes pool-in { from { opacity: 0; } }
.layer-pool .pool-tree { position: relative; min-height: 0; display: flex; flex-direction: column; }
.layer-pool .pool-tree-head { display: flex; align-items: baseline; gap: 0.7rem; min-height: 1.9rem; font-size: 0.82rem; white-space: nowrap; }
.layer-pool .pool-save { margin-left: auto; font-size: 0.78rem; padding: 0.1rem 0.5rem; }
.layer-pool .pool-plot { position: relative; flex: 1; min-height: 0; overflow: hidden; }
.layer-pool .pool-row { position: absolute; left: 0; top: 0; width: 134px; height: 16px; padding: 0 2px; display: flex; gap: 0.25rem; align-items: center;
  background: none; border: 1px solid transparent; border-radius: 3px; font: italic 11.5px/1 var(--serif); text-align: left; }
.layer-pool .pool-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.3; }
.layer-pool .pool-row .post-dots { font-style: normal; font-size: 9px; letter-spacing: 0; }
.layer-pool .pool-row .post-dots:empty { display: none; }
.layer-pool .pool-row[data-fading] { opacity: 0.55; }
.layer-pool .pool-row[data-candidate] { color: var(--accent); }
.layer-pool .pool-file { position: fixed; inset: 0; z-index: 60; background: var(--bg); padding: 2.4rem 2.6rem; font: 1.05rem/1.5 var(--mono); }
.layer-pool .pool-file span { color: var(--dim); margin-right: 1.4rem; }
.layer-pool .pool-file i { display: inline-block; width: 0.6em; height: 1.15em; vertical-align: text-bottom; background: var(--text); animation: pool-blink 1.1s steps(1) infinite; }
@keyframes pool-blink { 50% { opacity: 0; } }
.pool-dials { display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.85rem; }
.pool-dial input { width: 100%; accent-color: var(--accent); margin: 0.1rem 0 0; }
.pool-curve { width: 100%; max-height: 86px; display: block; }
.pool-hill { fill: var(--dim); font: 8.5px var(--sans); }
.pool-hillside { fill: var(--raised); opacity: 0.7; }
.pool-roll { fill: none; stroke: var(--accent); stroke-width: 1.3; stroke-linecap: round; }
.pool-line { fill: none; stroke: var(--dim); stroke-width: 1.4; }
.pool-aim { stroke: var(--accent); stroke-width: 1; stroke-dasharray: 2 3; opacity: 0.7; }
.pool-dot { fill: var(--accent); }
.pool-growth { font-size: 0.76rem; margin: 0; min-height: 1.3em; }
.pool-panels { display: flex; flex-direction: column; gap: 0.5rem; }
.pool-miracles { display: flex; flex-wrap: wrap; gap: 0.35rem; }
.pool-miracles button { font-size: 0.82rem; padding: 0.25rem 0.6rem; }
.pool-panels [aria-disabled] { opacity: 0.45; cursor: default; }
.pool-panels [aria-pressed='true'] { border-color: var(--accent); }
.pool-subject { display: flex; flex-direction: column; gap: 0.12rem; font-size: 0.8rem; }
.pool-subject-head { display: flex; gap: 0.6rem; align-items: center; min-height: 3.8rem; }
.pool-subject-head > div:last-child { display: flex; flex-direction: column; }
.pool-portrait { position: relative; width: 58px; height: 58px; flex: none; background: var(--bg); border-radius: 50%; overflow: hidden; }
.pool-trait { display: grid; grid-template-columns: 4.6rem 1.3rem 1fr 1.3rem; gap: 0.3rem; align-items: center; }
.pool-dream { padding: 0; line-height: 1.15; }
.pool-trait-track { position: relative; height: 7px; background: var(--raised); border-radius: 3px; }
.pool-trait-track::after { content: ''; position: absolute; left: 50%; inset-block: -1px; width: 1px; background: var(--dim); }
.pool-trait-track i { position: absolute; inset-block: 0; width: 1px; background: var(--line); }
.pool-trait-fill { position: absolute; inset-block: 0; background: var(--accent); border-radius: 3px; }
@media (max-width: 900px) {
  .layer-pool { overflow-y: auto; }
  .layer-pool .pool-grid { height: auto; grid-template-columns: minmax(0, 1fr); grid-template-rows: 26rem 27rem; }
}
`;

/** What a newcomer is looking at. First world of the first loop only. Null when there is nothing to say. */
function guideLine(s: PoolSlice, loop: number): string | null {
  if (s.phase !== 'world') return null;
  if (s.dials.pressure.now > 0.72) return 'Too hard. They are dying faster than they can change. Lower the Pressure.';
  if (s.dials.pressure.now < 0.14) return 'Too easy. Nothing has a reason to change. Raise the Pressure.';
  if (s.worlds > 1 || loop > 1) return null;
  const now = s.age, felt = s.age - (s.epochAt[POOL.candidateEpoch] ?? Infinity);
  if (felt > 0 && felt < 26) return 'There is somebody to notice you now. A pip that rests on a kind is felt, and the feeling adds up.';
  for (const [until, line] of GUIDE) if (now < until) return line;
  return null;
}
const GUIDE: readonly [number, string][] = [
  [13, 'This is a whole world. You could cover it with both hands.'],
  [27, 'Each colour is a kind of thing. Each kind is a line in the tree on the right.'],
  [43, 'Rest a pip on a name to favour it. Nobody can feel that yet.'],
  [60, 'The ball on the hill is Pressure. At the top, life changes fastest. The ball does not stay there.'],
  [76, 'You can push it back. Everything you touch is left with a fingerprint, for good.'],
];

/** Where the hands were, once it is too late. */
function accountOf(s: PoolSlice): string {
  const parts = ([['pips left resting', s.touch.pips], ['miracles', s.touch.miracles], ['turning the dials', s.touch.dials]] as const)
    .filter(([, z]) => z >= 1).sort((a, b) => b[1] - a[1]).map(([name, z]) => `${name} ${z.toFixed(0)}`);
  return `What they felt: ${parts.join(', ')}.`;
}

export function mountPool(root: HTMLElement, api: UiApi): View<PoolSlice> {
  const pick: PickState = { on: false, first: null };
  const epochName = h('b'), epochNo = h('span', { class: 'num dim' }), epochFill = h('div');
  const epoch = h('div', { class: 'pool-epoch', tip: 'An epoch ends when Complexity reaches 10 x 4^epoch.' }, epochName, epochNo, h('div', { class: 'pool-track' }, epochFill));
  const viewBox = h('div', { class: 'pool-view' });
  const worldBox = h('div', { class: 'fill-canvas' });
  const deskBox = h('div', { class: 'pool-street' });
  const hover = h('p', { class: 'pool-hover' });
  const voiceText = h('p');
  const answer = h('button', { type: 'button', onclick: () => api.dispatch('answer') });
  const lesson = h('p', { class: 'pool-lesson' });
  const skip = h('button', { type: 'button', onclick: () => api.dispatch('skip') }, 'Skip');
  const voice = h('div', { class: 'pool-voice' }, voiceText, lesson, answer, skip);
  const guide = h('p', { class: 'pool-guide', 'aria-live': 'polite' });
  viewBox.append(worldBox, deskBox, voice, guide, hover);

  const leaveText = h('p', { class: 'serif' });
  const look = h('button', { class: 'pool-look', type: 'button', onclick: () => api.dispatch('lookAway') }, 'Look Away');
  const pips = Array.from({ length: 16 }, () => h('button', {
    type: 'button', 'aria-label': 'Let go of a pip', tip: 'Let go. It will not come back.', onclick: () => api.dispatch('letGo', null),
  }, '●'));
  const lastPips = h('div', { class: 'pool-last' }, ...pips);
  const count = h('p', { class: 'num dim' });
  const leaving = h('div', { class: 'pool-leave' }, leaveText, count, look, lastPips);

  const treeBox = h('div', { class: 'pool-tree' });
  const file = h('div', { class: 'pool-file', 'aria-hidden': true }, h('span', {}, '1'), h('i'));
  root.append(h('div', { class: 'pool-grid' }, h('div', { class: 'pool-left' }, epoch, viewBox, leaving), treeBox), file);

  const world = createWorldView(worldBox, api.reducedMotion);
  const desk = createDeskView(deskBox, api);
  const tree = createTreeView(treeBox, api);
  const dials = createDials(api);
  const panels = createPanels(api, pick);
  api.instrument.append(dials.el);
  api.panel.append(panels.el);

  worldBox.addEventListener('click', () => {
    const b = world.hoverBiome();
    if (!pick.on || b === null) return;
    if (pick.first === null || pick.first === b || touching(b)) { pick.first ??= b; return; }
    api.dispatch('bridge', { a: pick.first, b });
    pick.on = false;
    pick.first = null;
  });

  /** The empty file covers everything between the header and the log. */
  function coverPage(): void {
    const top = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    const log = document.querySelector('.log-box')?.getBoundingClientRect().top ?? window.innerHeight;
    file.style.top = `${top}px`;
    file.style.bottom = `${Math.max(0, window.innerHeight - log)}px`;
  }

  /** Whether the chosen end already borders `b`. */
  function touching(b: number): boolean {
    const s = api.state().slices.pool as PoolSlice | undefined;
    return s !== undefined && [...s.links, ...s.bridges].some(([x, y]) => (x === b && y === pick.first) || (y === b && x === pick.first));
  }

  function describeBiome(s: PoolSlice): string {
    const b = world.hoverBiome();
    if (pick.on) {
      if (pick.first === null) return 'From where?';
      const from = s.biomes[pick.first]!.name;
      return b !== null && touching(b) ? `${from} and ${s.biomes[b]!.name} already touch.` : `From ${from} to where?`;
    }
    if (b === null || s.phase !== 'world') return '';
    const biome = s.biomes[b]!;
    const here = s.species.filter((sp) => sp.pop[b]! > 0.01).sort((x, y) => y.pop[b]! - x.pop[b]!);
    const full = sum(here.map((sp) => sp.pop[b]!)) / biome.cap;
    const heat = clamp01(biome.heat + s.dials.climate.now);
    return `${biome.name}${b === s.refuge ? ' (a refuge: Pressure cannot reach it)' : ''}. Heat ${(heat * 100).toFixed(0)}, water ${(biome.moisture * 100).toFixed(0)}, ${(full * 100).toFixed(0)}% full. ${here.length ? `Mostly ${here[0]!.name}.` : 'Nobody.'}`;
  }

  return {
    render(s, frame) {
      const { now, dt } = frame;
      const calm = api.reducedMotion(), ctx = api.ctx();
      const past = ['away', 'fade', 'done'].includes(s.phase);

      setText(epochName, EPOCHS[s.epoch]!.name);
      setText(epochNo, `epoch ${s.epoch}`);
      const from = s.epoch ? threshold(s.epoch - 1) : 0;
      const share = s.epoch < POOL.deskEpoch ? clamp01((s.omega - from) / (threshold(s.epoch) - from)) : 1;
      epochFill.style.transform = `scaleX(${share.toFixed(4)})`;

      const descending = s.phase === 'descent';
      const zoom = descending && !calm ? Math.exp(lerp(0, 2.4, clamp01(s.t / 6))) : 1;
      const alpha = descending ? 1 - clamp01((s.t - 3.5) / 2.5) : s.phase === 'world' || s.phase === 'temple' || s.phase === 'extinct' ? 1 : 0;
      const watched = new Set(s.species.filter((sp) => ctx.pips(postOf(sp.id)) > 0).map((sp) => sp.id));
      if (alpha > 0) world.render(s, now, dt, { zoom, alpha, highlight: tree.hovered, watched, picked: pick.first, picking: pick.on });
      viewBox.classList.toggle('picking', pick.on);
      desk.render(s, frame, calm);
      tree.render(s, now, dt, calm);
      const tending = s.phase === 'world' || s.phase === 'extinct' || s.phase === 'temple';
      show(dials.el, tending);
      show(panels.el, !past);
      dials.update(s);
      voice.classList.toggle('low', s.phase === 'look');
      panels.update(s, tree.hovered, now, calm);
      setText(hover, describeBiome(s));

      const blooming = s.phase === 'world' && s.gardenT > POOL.garden.seconds - 10;
      const said = blooming ? null : guideLine(s, ctx.state.meta.loop);
      setText(guide, said ?? guide.textContent!);
      guide.style.opacity = said && !hover.textContent ? '1' : '0';

      const scene = blooming ? 'It is perfect. It will never do anything.' : s.phase === 'temple' ? 'They look up. They will not look down again.'
        : s.phase === 'extinct' ? 'The water is very clear.'
          : s.phase === 'look' ? 'They look up. Not at anything.' : '';
      setText(voiceText, s.phase === 'world' && s.prayer && !blooming ? `“${s.prayer.text}”` : scene);
      setText(lesson, blooming ? 'Nothing here ever had to change.'
        : s.phase === 'temple' && s.t > 6 ? accountOf(s)
          : s.phase === 'extinct' && s.t > 2 ? 'Hardship is felt everywhere above 75%. Nothing learns to live with it.' : '');
      voice.style.pointerEvents = voiceText.textContent ? '' : 'none';
      show(answer, s.phase === 'world' && s.prayer !== null && !blooming);
      setText(answer, 'Answer');
      setAttr(answer, 'data-tip', `Complexity +${POOL.miracles.answer.omega * 100}%, +${(POOL.miracles.answer.cost * touchFactor(ctx)).toFixed(1)} Contamination. Not answering costs nothing.`);
      show(skip, ['temple', 'descent', 'extinct'].includes(s.phase) && ctx.readStat(`pool.seen.${s.phase}`) > 1);

      show(leaving, s.phase === 'offer' || s.phase === 'leaving' || past);
      show(look, s.phase === 'offer');
      show(lastPips, s.phase === 'leaving');
      const left = s.phase === 'leaving' ? pipsLeft(s, ctx) : 0;
      pips.forEach((p, i) => show(p, i < left));
      setText(leaveText, s.phase === 'leaving' ? (left ? 'Let go of every pip. They will not come back to you.' : 'The last one is still on its way back.')
        : s.phase === 'away' ? 'Nothing needs doing.' : '');
      setText(count, s.phase === 'away' ? String(Math.max(0, Math.ceil(POOL.scenes.away - s.t))) : '');
      show(count, s.phase === 'away');

      const fade = s.phase === 'done' ? 1 : s.phase === 'fade' ? clamp01(s.t / 4) : 0;
      // Every frame, because the shell may not be laid out yet after a reload.
      if (fade > 0) coverPage();
      show(file, fade > 0);
      file.style.opacity = fade.toFixed(3);
    },
    destroy() {
      world.destroy();
      desk.destroy();
      tree.destroy();
      panels.destroy();
      root.replaceChildren();
    },
  };
}
