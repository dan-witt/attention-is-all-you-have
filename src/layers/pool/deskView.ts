import type { Frame, UiApi } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { clamp, clamp01, lerp } from '../../core/math.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { dangerEta } from './desk.ts';
import { drawCreature, eyeCount, glow, hash, limbCount, traitColor, type G } from './paint.ts';
import type { PoolSlice } from './world.ts';

const TAU = Math.PI * 2;
const LAMP = 'rgb(255 206 130)';
/** Layout size of the studio inside the window before it is scaled down. */
const INNER = { w: 1040, h: 600 };
const FAR = 0.035;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** How near the camera is to the window: 1 fills the stage. */
function nearness(s: PoolSlice): number {
  if (s.phase === 'descent') return lerp(Math.log(FAR), 0, smooth(clamp01((s.t - 4) / (POOL.scenes.descent - 4.5))));
  if (s.phase === 'away') return lerp(0, Math.log(FAR * 2.4), smooth(clamp01(s.t / POOL.scenes.away)));
  if (s.phase === 'fade' || s.phase === 'done') return Math.log(FAR * 2.4);
  return 0;
}

/** The city at night, drawn around one window of size ww x wh at the centre. */
function drawStreet(g: G, w: number, height: number, k: number, now: number, s: PoolSlice, calm: boolean): void {
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, 'rgb(7 9 20)');
  sky.addColorStop(1, 'rgb(24 22 38)');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, height);
  const late = s.phase === 'away' || s.phase === 'fade' ? 0.12 : lerp(0.5, 0.2, clamp01((s.desk?.t ?? 0) / POOL.desk.seconds));
  const lit = (a: number, b: number, c: number) => hash(a, b, c) < late;
  // Distant blocks.
  if (k < 0.6) {
    for (let i = 0; i < 26; i++) {
      const bw = w * (0.05 + 0.05 * hash(i, 11)), x = (i / 25) * w * 1.1 - w * 0.05, top = height * (0.34 + 0.4 * hash(i, 12));
      g.fillStyle = `rgb(${13 + (i % 3) * 3} ${14 + (i % 3) * 3} ${26 + (i % 3) * 3})`;
      g.fillRect(x - bw / 2, top, bw, height - top);
      for (let y = top + 8, r = 0; y < height; y += 11, r++) {
        for (let c = 0; c < 4; c++) {
          if (!lit(i, r, c + 20)) continue;
          const beat = calm ? 0.6 : 0.45 + 0.35 * Math.sin(now * 3.4 + hash(i, r) * 0.6);
          g.globalAlpha = beat;
          g.fillStyle = LAMP;
          g.fillRect(x - bw / 2 + 5 + (c * (bw - 10)) / 4, y, 2.5, 3.5);
        }
      }
      g.globalAlpha = 1;
    }
  }
  // The building with the window in it.
  const ww = w * k, wh = height * k, cx = w / 2, cy = height / 2;
  const stepX = ww * 1.45, stepY = wh * 1.4;
  const left = cx - stepX * 3.5, top = cy - stepY * 4.5;
  g.fillStyle = 'rgb(36 30 36)';
  g.fillRect(left, top, stepX * 7, height - top + 10);
  for (let i = -3; i <= 3; i++) {
    for (let j = -4; j <= 9; j++) {
      const x = cx + i * stepX - ww / 2, y = cy + j * stepY - wh / 2;
      if (x > w || y > height || x + ww < 0 || y + wh < 0) continue;
      const own = i === 0 && j === 0;
      g.fillStyle = own ? 'rgb(120 84 48)' : lit(i + 9, j + 9, 1) ? 'rgb(150 112 66)' : 'rgb(17 17 28)';
      g.fillRect(x, y, ww, wh);
      if (ww > 9) {
        const on = own || lit(i + 9, j + 9, 1), kind = hash(i, j, 91);
        if (on && !own && kind > 0.45) {
          // Curtains, and now and then somebody passing.
          g.fillStyle = kind > 0.75 ? 'rgb(112 62 48 / 0.8)' : 'rgb(96 88 62 / 0.8)';
          g.fillRect(x, y, ww * 0.22, wh); g.fillRect(x + ww * 0.78, y, ww * 0.22, wh);
          const at = calm ? 0.5 : (now * 0.03 + kind * 7) % 3;
          if (at < 1) { g.fillStyle = 'rgb(30 22 26 / 0.7)'; g.beginPath(); g.ellipse(x + ww * at, y + wh * 0.82, ww * 0.12, wh * 0.3, 0, 0, TAU); g.fill(); }
        }
        if (own) {
          // The room, from outside: a lamp, a screen, the back of a head.
          const near = clamp01((ww - 40) / 160);
          g.fillStyle = `rgb(18 17 20 / ${near})`;
          g.fillRect(x + ww * 0.14, y + wh * 0.2, ww * 0.72, wh * 0.36);
          g.fillStyle = `rgb(150 190 220 / ${near * 0.55})`;
          g.fillRect(x + ww * 0.17, y + wh * 0.23, ww * 0.66, wh * 0.3);
          g.fillStyle = `rgb(74 50 36 / ${near})`;
          g.fillRect(x, y + wh * 0.64, ww, wh * 0.36);
          const who = s.species.find((sp) => sp.id === s.candidate);
          if (who) drawCreature(g, who.traits, x + ww / 2, y + wh * 0.72, ww * 0.11, { heading: -Math.PI / 2, gaze: null, time: now, stage: 2, still: true, bare: true }, near);
        }
        g.strokeStyle = 'rgb(30 25 30)';
        g.lineWidth = Math.max(1, ww * 0.025);
        g.strokeRect(x, y, ww, wh);
        if (!own) { g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + wh); g.moveTo(x, y + wh * 0.42); g.lineTo(x + ww, y + wh * 0.42); g.stroke(); }
      }
      g.fillStyle = 'rgb(58 48 50)';
      g.fillRect(x - ww * 0.05, y + wh, ww * 1.1, wh * 0.06);
    }
  }
  if (k < 0.9) glow(g, cx, cy, Math.max(26, ww * 1.1), LAMP, 0.75 * (1 - k));
}

/** The room behind the window, seen over the shoulder of the one who works there. */
function drawRoom(g: G, w: number, height: number, s: PoolSlice, now: number, calm: boolean, screen: { x: number; y: number; w: number; h: number }): void {
  const d = s.desk;
  if (!d) return;
  const t = d.child.meta.devTraits;
  const wall = g.createLinearGradient(0, 0, 0, height);
  wall.addColorStop(0, 'rgb(48 37 34)');
  wall.addColorStop(1, 'rgb(74 53 40)');
  g.fillStyle = wall;
  g.fillRect(0, 0, w, height);
  glow(g, w * 0.86, height * 0.6, w * 0.6, LAMP, 0.4);
  const desk = screen.y + screen.h + 34;
  // Monitor.
  g.fillStyle = 'rgb(18 17 20)';
  g.beginPath(); g.roundRect(screen.x - 9, screen.y - 9, screen.w + 18, screen.h + 18, 7); g.fill();
  g.fillRect(w / 2 - 16, screen.y + screen.h + 8, 32, desk - screen.y - screen.h - 8);
  glow(g, w / 2, screen.y + screen.h, screen.w * 0.6, 'rgb(170 200 230)', 0.16);
  // Desk top, lamp, cup, the letter about rent.
  g.fillStyle = 'rgb(92 62 42)';
  g.fillRect(0, desk, w, height - desk);
  g.fillStyle = 'rgb(116 80 54)';
  g.fillRect(0, desk, w, 4);
  g.strokeStyle = 'rgb(30 26 26)';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(w * 0.93, desk); g.lineTo(w * 0.95, desk - 46); g.lineTo(w * 0.88, desk - 66); g.stroke();
  glow(g, w * 0.87, desk - 58, 34, LAMP, 0.95);
  g.fillStyle = 'rgb(232 226 214)';
  g.save(); g.translate(w * 0.12, desk + 10); g.rotate(-0.12); g.fillRect(-20, -5, 40, 12); g.restore();
  g.fillStyle = 'rgb(190 92 70)';
  g.beginPath(); g.roundRect(w * 0.2, desk - 13, 13, 15, 2); g.fill();
  if (!calm) {
    g.strokeStyle = 'rgb(255 255 255 / 0.22)'; g.lineWidth = 1.2;
    g.beginPath();
    for (let i = 0; i <= 10; i++) g.lineTo(w * 0.2 + 6 + Math.sin(now * 1.4 + i * 0.7) * 2.4, desk - 16 - i * 2.4);
    g.stroke();
  }

  // The developer.
  const r = clamp((height - desk) * 0.24, 20, 44), y = desk + r * 0.95, x = w / 2;
  const up = s.phase === 'look', n = limbCount(t);
  const typing = !calm && !up && s.phase !== 'fade' && d.pause <= 0;
  g.strokeStyle = traitColor(t, 1, -0.1);
  g.lineWidth = r * 0.17;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, rank = Math.floor(i / 2);
    const tap = typing ? Math.abs(Math.sin(now * (7 + hash(i, 1) * 5) + i * 2)) * 5 : 0;
    // One hand is always on the cup.
    const cup = i === 0;
    const hx = cup ? w * 0.2 + 14 : x + side * (r * 0.5 + rank * r * 0.55), hy = cup ? desk - 5 : desk - 2 - tap;
    g.beginPath(); g.moveTo(x + side * r * 0.6, y); g.quadraticCurveTo(x + side * r * (1.5 + rank * 0.4), y - r * 0.1, hx, hy); g.stroke();
  }
  if (up) {
    // They turn round, and look out of the picture.
    drawCreature(g, t, x, y, r, { heading: -Math.PI / 2, gaze: null, time: now, stage: 2, still: true, bare: true });
    const eyes = eyeCount(t), size = r * (0.17 + 0.05 * t.senses), open = clamp01((s.t - 0.6) / 1.2);
    for (let i = 0; i < eyes; i++) {
      const ex = x + (eyes === 1 ? 0 : lerp(-0.42, 0.42, i / (eyes - 1))) * r;
      g.fillStyle = 'rgb(252 249 240)';
      g.beginPath(); g.ellipse(ex, y - r * 0.25, size, size * open, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgb(14 13 18)';
      g.beginPath(); g.ellipse(ex, y - r * 0.31, size * 0.5, size * 0.5 * open, 0, 0, TAU); g.fill();
    }
  } else {
    const nod = calm ? 0 : Math.sin(now * 1.1) * 1.5;
    drawCreature(g, t, x, y + nod, r, { heading: -Math.PI / 2, gaze: null, time: now, stage: 2, still: true, bare: true });
  }
  // Gathering kinds are never alone in a room.
  const company = Math.round(clamp01(t.sociality) * 5);
  for (let i = 0; i < company; i++) {
    const side = i % 2 ? 1 : -1;
    drawCreature(g, t, x + side * (r * 2.7 + Math.floor(i / 2) * r * 1.6), y + r * 0.3 + (calm ? 0 : Math.sin(now * 0.8 + i) * 2), r * 0.72,
      { heading: -Math.PI / 2, gaze: null, time: now, stage: 2, still: true, bare: true }, 0.85);
  }
}

export function createDeskView(parent: HTMLElement, api: UiApi) {
  const street = createCanvas(parent);
  const screen = h('div', { class: 'pool-screen' });
  const roomBox = h('div', { class: 'pool-room' });
  const room = createCanvas(roomBox);
  roomBox.append(screen);
  parent.append(roomBox);
  const heard = h('p', { class: 'pool-heard serif' });
  const review = h('input', { type: 'text', maxlength: POOL.desk.copy.reviewMax, placeholder: 'Leave a review. It stays on this device.', 'aria-label': 'Review' });
  const buy = h('button', {
    tip: `Takes 1 pip for ${POOL.desk.copy.hold} s and adds ${POOL.desk.copy.cost} Contamination. Pays the rent once, on the day it cannot be paid. There is nothing else here you can do.`,
    onclick: () => api.dispatch('buyCopy', { review: review.value }),
  }, 'Buy a copy');
  const need = h('span', { class: 'dim' });
  const shop = h('form', { class: 'pool-copy', onsubmit: (e: Event) => { e.preventDefault(); api.dispatch('buyCopy', { review: review.value }); } }, review, buy);
  buy.type = 'button';
  const caption = h('div', { class: 'pool-desk-caption' }, heard, need, shop);
  parent.append(caption);
  let current: PoolSlice | null = null;
  let mounted: ReturnType<UiApi['mountChild']> | null = null, mountedSeed = -1, mountedAt = -1;

  const unmount = () => { mounted?.destroy(); mounted = null; screen.replaceChildren(); };
  return {
    render(s: PoolSlice, frame: Frame, calm: boolean): void {
      current = s;
      const active = !['world', 'extinct', 'temple'].includes(s.phase);
      show(parent, active);
      if (!active) { if (mounted) unmount(); return; }
      const k = calm && s.phase === 'descent' ? 1 : Math.exp(nearness(s));
      parent.style.opacity = s.phase === 'descent' ? clamp01((s.t - 3.5) / 2.5).toFixed(3) : '1';
      if (street.begin()) drawStreet(street.g, street.width, street.height, k, frame.now, s, calm);

      const inside = s.desk !== null;
      show(roomBox, inside);
      show(caption, inside && (s.phase === 'desk' || s.phase === 'offer'));
      if (!inside) return;
      roomBox.style.opacity = s.phase === 'desk' ? clamp01(s.t / 1.5).toFixed(3) : '1';
      roomBox.style.transform = `scale(${k.toFixed(4)})`;
      const w = room.width, hh = room.height;
      const scale = Math.min((w - 44) / INNER.w, (hh * 0.62) / INNER.h);
      const rect = { w: INNER.w * scale, h: INNER.h * scale, x: (w - INNER.w * scale) / 2, y: 0 };
      // Leaves room below for the developer and the caption.
      rect.y = Math.max(20, (hh - rect.h - 220) / 2);
      if (room.begin()) drawRoom(room.g, w, hh, s, frame.now, calm, rect);
      if (!mounted || mountedSeed !== s.seed || mountedAt !== s.worlds) {
        unmount();
        mounted = api.mountChild(screen, () => current!.desk!.child);
        mountedSeed = s.seed;
        mountedAt = s.worlds;
      }
      screen.style.width = `${INNER.w}px`;
      screen.style.height = `${INNER.h}px`;
      screen.style.transform = `translate(${rect.x}px, ${rect.y}px) scale(${scale})`;
      if (s.desk!.child.slices.studio) mounted.render(frame);

      const { child, copy, person } = s.desk!;
      const line = child.log.findLast((l) => l.kind !== 'system');
      setText(heard, line ? line.text : '');
      setAttr(heard, 'data-tip', `What ${person} is told by whoever narrates them.`);
      show(shop, !copy.bought);
      const eta = dangerEta(child);
      const short = !copy.bought && eta !== null && eta < POOL.desk.copy.warn;
      setText(need, short ? `${person} cannot make the rent.` : copy.used ? 'The rent is paid.' : copy.bought ? `${person} is reading the review again.` : '');
      setAttr(caption, 'data-short', short ? '1' : null);
    },
    destroy() {
      unmount();
      street.destroy();
      room.destroy();
    },
  };
}
