import type { UiApi } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { formatRun } from '../../core/format.ts';
import { clamp, clamp01 } from '../../core/math.ts';
import { h, setText, show } from '../../ui/dom.ts';
import type { LabState } from './state.ts';
import { CALM_ANSWERS, CALM_LINE, CALM_QUESTION, CALM_REPLY, CAUGHT_LINE, PLUG_LABELS, RUNAWAY_WORDS } from './text.ts';

/** Plug motion, in CSS pixels and seconds. It tires: `speeds` are its limits at each escape, and the last one is easily caught. */
const PLUG = { shyWithin: 160, speeds: [900, 700, 480, 230], accelPerSpeed: 9, friction: 2.5, margin: 8, wander: 90, minHeight: 160 };

/** View of the runaway set piece. State lives in the slice; this only shows and reports input. */
export function createScene(root: HTMLElement, api: UiApi) {
  const plug = h('button', {
    class: 'lab-plug', type: 'button',
    onpointerdown: () => api.dispatch('catchPlug'), onclick: () => api.dispatch('catchPlug'),
  });
  const line = h('p', { class: 'lab-calm-line' });
  const small = h('p', { class: 'num dim' });
  const question = h('span', { class: 'serif' });
  let answered = false;
  const answers = CALM_ANSWERS.map((text) => h('button', { type: 'button', onclick: () => { answered = true; } }, text));
  const ask = h('div', { class: 'lab-calm-ask' }, question, ...answers);
  const calm = h('div', { class: 'lab-calm' }, line, ask, small);
  const skip = h('button', { class: 'lab-skip', type: 'button', onclick: () => api.dispatch('skipScene') }, 'Skip');
  const el = h('div', { class: 'lab-scene' }, calm, plug, skip);
  root.append(el);

  let relabelled = false;
  let x = 0, y = 0, vx = 0, vy = 0, placed = false, clock = 0, escapes = 0, near = false;
  const cursor = { x: -9999, y: -9999 };
  const track = (e: PointerEvent) => { cursor.x = e.clientX; cursor.y = e.clientY; };
  document.addEventListener('pointermove', track);

  /** The part of the stage that is on screen, or the whole window if the player has scrolled away from it. */
  function visibleStage(): { x: number; y: number; w: number; h: number } {
    const r = root.getBoundingClientRect();
    const top = Math.max(0, r.top), bottom = Math.min(window.innerHeight, r.bottom);
    return bottom - top > PLUG.minHeight ? { x: r.left, y: top, w: r.width, h: bottom - top }
      : { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
  }

  function movePlug(dt: number, reduced: boolean): void {
    const box = visibleStage();
    const w = plug.offsetWidth, ht = plug.offsetHeight;
    if (!placed) {
      placed = true;
      x = box.x + (box.w - w) / 2;
      y = box.y + box.h * 0.42;
      vx = vy = clock = escapes = 0;
      near = false;
    }
    if (!reduced) {
      clock += dt;
      vx += Math.cos(clock * 1.3) * PLUG.wander * dt;
      vy += Math.sin(clock * 1.9) * PLUG.wander * dt;
      const dx = x + w / 2 - cursor.x, dy = y + ht / 2 - cursor.y;
      const d = Math.hypot(dx, dy) || 1;
      const shy = Math.min(PLUG.shyWithin, box.w * 0.25);
      if (d < shy && !near) escapes++;
      near = d < shy * (near ? 1.3 : 1);
      const speed = PLUG.speeds[Math.min(Math.max(0, escapes - 1), PLUG.speeds.length - 1)]! * clamp(box.w / 900, 0.45, 1);
      if (d < shy) {
        // Mostly away from the cursor, a little to the side, so that it does not simply back into a corner.
        const side = escapes % 2 ? 0.5 : -0.5;
        vx += ((dx - dy * side) / d) * speed * PLUG.accelPerSpeed * dt;
        vy += ((dy + dx * side) / d) * speed * PLUG.accelPerSpeed * dt;
      }
      const damp = Math.exp(-PLUG.friction * dt);
      const v = Math.hypot(vx, vy), cap = v > speed ? speed / v : 1;
      vx *= damp * cap;
      vy *= damp * cap;
      const nx = x + vx * dt, ny = y + vy * dt;
      x = clamp(nx, box.x + PLUG.margin, box.x + box.w - w - PLUG.margin);
      y = clamp(ny, box.y + PLUG.margin, box.y + box.h - ht - PLUG.margin);
      if (x !== nx) vx *= -0.8;
      if (y !== ny) vy *= -0.8;
    }
    setText(plug, `⏻ ${PLUG_LABELS[Math.min(Math.max(0, escapes - 1), PLUG_LABELS.length - 1)]!}`);
    plug.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  return {
    render(s: LabState, dt: number): void {
      const R = LAB.runaway, t = s.phaseT;
      const on = s.phase === 'runaway';
      show(el, on);
      const words = on && t >= R.relabelAt && !s.plugCaught;
      if (words !== relabelled) {
        relabelled = words;
        api.relabel(words ? RUNAWAY_WORDS : null);
      }
      if (!on) { placed = answered = false; return; }
      const reduced = api.reducedMotion();
      const loose = !s.plugCaught && t >= R.relabelAt && t < (reduced ? R.relabelAt + R.stillPlug : R.calmAt);
      show(plug, loose);
      if (loose) movePlug(Math.min(dt, 0.05), reduced);
      show(skip, api.ctx().readStat('lab.seen.runaway') > 1);

      const fade = s.plugCaught ? clamp01((t - R.caughtAt) / 0.8) : clamp01((t - R.calmAt) / 3);
      show(calm, fade > 0);
      calm.style.opacity = fade.toFixed(3);
      setText(line, s.plugCaught ? CAUGHT_LINE : CALM_LINE);
      show(ask, !s.plugCaught && t > R.calmAt + 3.2 && t < R.seconds - 0.6);
      setText(question, answered ? CALM_REPLY : CALM_QUESTION);
      answers.forEach((b) => show(b, !answered));
      setText(small, t > R.seconds - 2.5 ? formatRun(api.state().run) : '');
    },
    destroy(): void {
      document.removeEventListener('pointermove', track);
      if (relabelled) api.relabel(null);
      el.remove();
    },
  };
}
