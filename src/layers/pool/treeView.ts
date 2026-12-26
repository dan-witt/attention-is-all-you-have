import type { Traits, UiApi } from '../../core/types.ts';
import { clamp, lerp } from '../../core/math.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { themeColor } from '../../ui/theme.ts';
import { drawCreature, traitColor, type G } from './paint.ts';
import { EPOCHS, describeTraits } from './text.ts';
import { candidateOf, noticing, popOf, postOf, touchFactor, type PoolSlice } from './world.ts';
import { POOL } from '../../config/pool.ts';

const LABELS = 132;
const PAD = 14;
const MARK: Record<string, string> = { comet: '☄', bridge: '⌒', spare: '♡', dream: '☾', answer: '✧' };

interface Node { id: number; parent: number | null; born: number; died: number | null; traits: Traits; share: number; kids: Node[] }

/** Living rows share the height; extinct branches are squeezed between them. */
export function layoutTree(s: PoolSlice, height: number): { nodes: Node[]; y: Map<number, number>; row: number } {
  const total = s.species.reduce((n, sp) => n + popOf(sp), 0) || 1;
  const nodes: Node[] = [
    ...s.dead.map((d) => ({ id: d.id, parent: d.parent, born: d.born, died: d.died, traits: d.traits, share: 0, kids: [] })),
    ...s.species.map((sp) => ({ id: sp.id, parent: sp.parent, born: sp.born, died: null, traits: sp.traits, share: popOf(sp) / total, kids: [] })),
  ];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const roots: Node[] = [];
  for (const n of nodes) (byId.get(n.parent ?? -1)?.kids ?? roots).push(n);
  // Late children lie closest to the parent, so that no branch crosses an earlier one.
  const order: Node[] = [];
  const visit = (n: Node, depth: number) => {
    const kids = n.kids.sort((a, b) => b.born - a.born);
    kids.forEach((k, i) => { if (i % 2 && depth < 400) visit(k, depth + 1); });
    order.push(n);
    kids.forEach((k, i) => { if (i % 2 === 0 && depth < 400) visit(k, depth + 1); });
  };
  roots.sort((a, b) => a.id - b.id).forEach((r) => visit(r, 0));
  const living = s.species.length, dead = order.length - living;
  const row = clamp((height * 0.8) / Math.max(1, living), 15, 38);
  const thin = dead ? Math.min(5, Math.max(0, height - living * row) / dead) : 0;
  let y = PAD + (height - living * row - dead * thin) / 2;
  const at = new Map<number, number>();
  for (const n of order) {
    const size = n.died === null ? row : thin;
    at.set(n.id, y + size / 2);
    y += size;
  }
  return { nodes: order, y: at, row };
}

export function paintTree(
  g: G, s: PoolSlice, nodes: Node[], y: Map<number, number>, box: { x: number; w: number; top: number; h: number },
  o: { dim: string; accent: string; highlight: number | null; scale?: number },
): void {
  const k = o.scale ?? 1;
  const end = Math.max(s.age, 30);
  const px = (age: number) => box.x + (age / end) * box.w;
  g.font = `${10 * k}px system-ui, sans-serif`;
  g.textAlign = 'left';
  s.epochAt.forEach((at, i) => {
    const x = px(at);
    const next = i + 1 < s.epochAt.length ? px(s.epochAt[i + 1]!) : box.x + box.w;
    g.fillStyle = o.dim;
    g.globalAlpha = 0.18;
    g.fillRect(x, box.top, 1, box.h);
    g.globalAlpha = 0.75;
    // The epochs are washed alternately, so that they can be counted where their names do not fit.
    if (i % 2) { g.globalAlpha = 0.05; g.fillRect(x, box.top, next - x, box.h); g.globalAlpha = 0.75; }
    const name = EPOCHS[i]!.name;
    if (next - x > g.measureText(name).width + 8 * k) g.fillText(name, x + 4 * k, box.top + box.h - 4 * k);
  });
  g.globalAlpha = 1;
  // Where a hand came down.
  g.textAlign = 'center';
  for (const m of s.marks) {
    const x = px(m.age);
    g.strokeStyle = g.fillStyle = o.accent;
    g.globalAlpha = m.kind === 'comet' ? 0.6 : 0.25;
    g.lineWidth = k * (m.kind === 'comet' ? 1.6 : 1);
    g.beginPath(); g.moveTo(x, box.top); g.lineTo(x, box.top + box.h - 14 * k); g.stroke();
    g.globalAlpha = 0.9;
    g.fillText(MARK[m.kind] ?? '·', x, box.top + 2 * k);
  }
  g.textAlign = 'left';
  g.globalAlpha = 1;
  g.lineCap = 'round';
  // The line that leads to the Candidate, lit from behind.
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let from = px(s.age);
  for (let n = byId.get(s.candidate ?? -1), i = 0; n && i < 400; n = byId.get(n.parent ?? -1), i++) {
    const ny = y.get(n.id) ?? 0, x0 = px(n.born), py = n.parent !== null ? y.get(n.parent) : undefined;
    g.strokeStyle = o.accent;
    g.globalAlpha = 0.2;
    g.lineWidth = k * 11;
    g.beginPath();
    if (py !== undefined) {
      const bend = Math.min(16 * k, Math.max(2, from - x0));
      g.moveTo(x0, py); g.bezierCurveTo(x0 + bend * 0.5, py, x0 + bend * 0.3, ny, x0 + bend, ny);
    } else g.moveTo(x0, ny);
    g.lineTo(Math.max(from, x0), ny);
    g.stroke();
    from = x0;
  }
  g.globalAlpha = 1;
  for (const pass of [0, 1]) {
    for (const n of nodes) {
      const alive = n.died === null;
      if (alive !== (pass === 1)) continue;
      const to = n.died ?? s.age, life = to - n.born;
      const ny = y.get(n.id) ?? 0, x0 = px(n.born), x1 = px(to);
      const alpha = alive ? 0.95 : clamp(0.16 + life / 260, 0.16, 0.6);
      g.strokeStyle = traitColor(n.traits, o.highlight !== null && o.highlight !== n.id ? alpha * 0.35 : alpha);
      g.lineWidth = k * (alive ? 1.4 + 6.5 * Math.sqrt(n.share) : 0.9);
      g.beginPath();
      const py = n.parent !== null ? y.get(n.parent) : undefined;
      if (py !== undefined) {
        // Never bends further than its own life, so that short branches stay short.
        const bend = Math.min(16 * k, Math.max(2, x1 - x0));
        g.moveTo(x0, py);
        g.bezierCurveTo(x0 + bend * 0.5, py, x0 + bend * 0.3, ny, x0 + bend, ny);
        g.lineTo(Math.max(x1, x0 + bend), ny);
      } else {
        g.moveTo(x0, ny);
        g.lineTo(x1, ny);
      }
      g.stroke();
      if (!alive && life > 60) {
        // A long life ends with a full stop.
        g.fillStyle = g.strokeStyle;
        g.beginPath(); g.arc(Math.max(x1, x0 + 2), ny, 1.5 * k, 0, Math.PI * 2); g.fill();
      }
      if (alive) {
        g.fillStyle = traitColor(n.traits);
        g.beginPath(); g.arc(x1, ny, k * (2 + 3 * Math.sqrt(n.share)), 0, Math.PI * 2); g.fill();
      }
    }
  }
}

/** The right side of the stage. Each living line ends in a button that holds its pips. */
export function createTreeView(parent: HTMLElement, api: UiApi) {
  const plot = h('div', { class: 'pool-plot' });
  const count = h('span', { class: 'num dim' });
  const save = h('button', { class: 'pool-save', tip: 'Saves the tree of life as a picture.', onclick: () => { if (last) savePicture(last); } }, 'Save as PNG');
  parent.append(h('div', { class: 'pool-tree-head' }, h('span', { class: 'serif' }, 'Tree of life'), count, save), plot);
  const canvas = createCanvas(plot);
  let hovered: number | null = null;
  let last: PoolSlice | null = null;
  let layout: ReturnType<typeof layoutTree> | null = null, laidAt = -1, tippedAt = -1;
  const eased = new Map<number, number>();

  const rows = Array.from({ length: POOL.speciesCap }, () => {
    let id = -1;
    const name = h('span', { class: 'pool-name' }), dots = h('span', { class: 'post-dots num' });
    const change = (delta: number) => {
      if (id < 0) return;
      if (last?.phase === 'leaving') api.dispatch('letGo', postOf(id));
      else api.engine('placePip', { post: postOf(id), delta });
    };
    let timer = 0, long = false;
    const el = h('button', {
      class: 'pool-row', type: 'button',
      onclick: () => { if (!long) change(1); long = false; },
      oncontextmenu: (e: Event) => { e.preventDefault(); if (!long) change(-1); },
      onpointerdown: (e: PointerEvent) => {
        long = false;
        if (e.pointerType !== 'mouse') timer = window.setTimeout(() => { long = true; change(-1); }, 450);
      },
      onpointerup: () => clearTimeout(timer), onpointercancel: () => clearTimeout(timer),
      onpointerenter: () => { hovered = id; }, onpointerleave: () => { clearTimeout(timer); hovered = null; },
      onfocus: () => { hovered = id; }, onblur: () => { hovered = null; },
      onkeydown: (e: KeyboardEvent) => {
        const d = e.key === '+' || e.key === '=' ? 1 : e.key === '-' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        e.stopPropagation();
        change(d);
      },
    }, dots, name);
    plot.append(el);
    return { el, name, dots, get id() { return id; }, set id(v: number) { id = v; } };
  });

  function savePicture(s: PoolSlice): void {
    const w = 1600, hh = 1000, el = document.createElement('canvas');
    el.width = w;
    el.height = hh;
    const g = el.getContext('2d')!;
    g.fillStyle = themeColor('--bg');
    g.fillRect(0, 0, w, hh);
    const { nodes, y } = layoutTree(s, hh - 220);
    for (const [k, v] of y) y.set(k, v + 110);
    const text = themeColor('--text'), dim = themeColor('--dim');
    paintTree(g, s, nodes, y, { x: 60, w: w - 420, top: 110, h: hh - 190 }, { dim, accent: themeColor('--accent'), highlight: null, scale: 1.8 });
    g.textAlign = 'left';
    g.fillStyle = text;
    g.font = "italic 17px 'Iowan Old Style', Palatino, Georgia, serif";
    for (const sp of s.species) {
      g.fillStyle = sp.id === s.candidate ? themeColor('--accent') : text;
      g.fillText(sp.name + (sp.id === s.candidate ? ' ✦' : ''), w - 340, (y.get(sp.id) ?? 0) + 6);
    }
    g.fillStyle = text;
    g.font = "34px 'Iowan Old Style', Palatino, Georgia, serif";
    const c = candidateOf(s);
    g.fillText(s.people ? `The descent of the ${s.people.name}` : 'Tree of life', 60, 66);
    if (c) drawCreature(g, c.traits, w - 96, 62, 27, { heading: -Math.PI / 2, gaze: null, time: 0, stage: Math.min(3, s.epoch), still: true });
    g.fillStyle = dim;
    g.font = '17px system-ui, sans-serif';
    g.fillText(`${s.births} kinds of thing, ${s.species.length} of them still here. World ${s.worlds}, ${EPOCHS[s.epoch]!.name}.`, 60, hh - 36);
    el.toBlob((blob) => {
      if (!blob) return;
      const a = h('a', { href: URL.createObjectURL(blob), download: `tree-of-life-${s.seed}.png` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  }

  return {
    get hovered() { return hovered; },
    render(s: PoolSlice, now: number, dt: number, still: boolean): void {
      last = s;
      if (!canvas.begin()) return;
      const height = canvas.height - PAD * 2 - 12;
      if (!layout || now - laidAt > 0.25 || now < laidAt) { layout = layoutTree(s, height); laidAt = now; }
      const ease = still ? 1 : 1 - Math.exp(-dt * 3.5);
      for (const n of layout.nodes) {
        const goal = layout.y.get(n.id)!;
        // A new branch starts on its parent's line.
        const from = eased.get(n.id) ?? eased.get(n.parent ?? -1) ?? goal;
        eased.set(n.id, lerp(from, goal, ease));
      }
      if (eased.size > layout.nodes.length + 40) for (const id of [...eased.keys()]) if (!layout.y.has(id)) eased.delete(id);
      const w = canvas.width - LABELS - 14;
      paintTree(canvas.g, s, layout.nodes, eased, { x: 6, w, top: PAD, h: canvas.height - PAD }, { dim: themeColor('--dim'), accent: themeColor('--accent'), highlight: hovered });

      setText(count, `${s.species.length} living of ${s.births}`);
      const ctx = api.ctx();
      const total = s.species.reduce((n, sp) => n + popOf(sp), 0) || 1;
      const tips = now - tippedAt > 0.4 || now < tippedAt;
      if (tips) tippedAt = now;
      rows.forEach((r, i) => {
        const sp = s.species[i];
        show(r.el, sp !== undefined);
        if (!sp) { r.id = -1; return; }
        r.id = sp.id;
        const pop = popOf(sp), pips = ctx.pipsPlaced(postOf(sp.id));
        const fading = pop < POOL.fading && s.age - sp.born > POOL.graceAge;
        r.el.style.transform = `translate(${w + 12}px, ${((eased.get(sp.id) ?? 0) - 8).toFixed(1)}px)`;
        setText(r.name, `${sp.id === s.candidate ? '✦ ' : ''}${sp.name}`);
        setText(r.dots, '●'.repeat(pips));
        setAttr(r.el, 'data-fading', fading ? '1' : null);
        setAttr(r.el, 'data-candidate', sp.id === s.candidate ? '1' : null);
        if (tips) {
          setAttr(r.el, 'data-tip', [
            `${sp.name}: ${describeTraits(sp.traits)}. ${((pop / total) * 100).toFixed(0)}% of all life.`,
            fading ? 'Almost gone.' : '', sp.id === s.candidate ? 'The Candidate.' : '',
            s.phase === 'leaving' ? 'Click to let a pip go.'
              : `A pip gives fit +${POOL.fit.pip} and a stronger claim to be the Candidate${s.epoch >= POOL.candidateEpoch ? `, and ${(POOL.contamination.pip * noticing(s.epoch) * touchFactor(ctx)).toFixed(3)} Contamination per second` : ''}. Click to add, right-click to remove.`,
          ].filter(Boolean).join(' '));
        }
      });
      if (hovered !== null && !s.species.some((sp) => sp.id === hovered)) hovered = null;
    },
    destroy() { canvas.destroy(); },
  };
}
