import { LAB } from '../../config/lab.ts';
import { clamp01, remap } from '../../core/math.ts';
import { themeColor } from '../../ui/theme.ts';

/** Position and scale of the pad inside the stage, in CSS pixels. Pad units are those of `toXY`. */
export interface PadFrame { x: number; y: number; scale: number }

interface Dot { x: number; y: number; phase: number; size: number }

const MAX_DOTS = LAB.thoughts.min + LAB.thoughts.perDecade * 5;
const TRAIL_LENGTH = 70, TRAIL_EVERY = 0.12;
/** Outline of the house in unit coordinates: walls, roof, chimney, door, window. */
const HOUSE: [number, number][][] = [
  [[-0.5, 0], [-0.5, 0.7], [0.5, 0.7], [0.5, 0]],
  [[-0.65, 0.02], [0, -0.6], [0.65, 0.02], [-0.65, 0.02]],
  [[0.26, -0.36], [0.26, -0.62], [0.42, -0.62], [0.42, -0.21]],
  [[-0.32, 0.7], [-0.32, 0.25], [-0.08, 0.25], [-0.08, 0.7]],
  [[0.12, 0.2], [0.36, 0.2], [0.36, 0.44], [0.12, 0.44], [0.12, 0.2]],
];

/** n points spread along the outline, with the index of the stroke each one belongs to. */
function housePoints(n: number): { x: number; y: number; stroke: number }[] {
  const lengths = HOUSE.map((line) => line.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - line[i]![0], p[1] - line[i]![1]), 0));
  const total = lengths.reduce((a, b) => a + b, 0);
  const out: { x: number; y: number; stroke: number }[] = [];
  HOUSE.forEach((line, stroke) => {
    const count = Math.max(line.length, Math.round((n * lengths[stroke]!) / total));
    for (let k = 0; k < count && out.length < n; k++) {
      let along = (k / (count - 1)) * lengths[stroke]!;
      let i = 0;
      while (i < line.length - 2) {
        const seg = Math.hypot(line[i + 1]![0] - line[i]![0], line[i + 1]![1] - line[i]![1]);
        if (along <= seg) break;
        along -= seg;
        i++;
      }
      const [a, b] = [line[i]!, line[i + 1]!];
      const f = clamp01(along / Math.hypot(b[0] - a[0], b[1] - a[1]));
      out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, stroke });
    }
  });
  return out;
}

export interface BackdropInput {
  capability: number;
  /** True drift. The dots are the one thing in the room that nobody edits. */
  drift: number;
  puck: [number, number];
  home: [number, number] | null;
  /** Net pull toward Train, 0..1 of the arrow's full length. */
  pull: number;
  held: boolean;
  /** Reported drift and its half-width, or null when there is no gauge. */
  reading: { value: number; half: number } | null;
  /** Loop Gain, 0..1. */
  gain: number;
  frantic: boolean;
  still: boolean;
  now: number;
  dt: number;
}

/** Everything drawn on the stage canvas behind the pad. */
export function createBackdrop() {
  const dots: Dot[] = Array.from({ length: MAX_DOTS }, () =>
    ({ x: Math.random(), y: Math.random(), phase: Math.random() * 6.28, size: 0.7 + Math.random() * 1.3 }));
  const trail: [number, number][] = [];
  let sinceTrail = 0, shownDrift = 0;
  let house: ReturnType<typeof housePoints> = [];
  const px = new Float32Array(MAX_DOTS), py = new Float32Array(MAX_DOTS);

  function thoughts(g: CanvasRenderingContext2D, w: number, h: number, f: PadFrame, o: BackdropInput): void {
    const T = LAB.thoughts;
    const n = Math.min(MAX_DOTS, Math.floor(T.min + T.perDecade * Math.log10(Math.max(1, o.capability))));
    if (house.length !== n) house = housePoints(n);
    shownDrift += (o.drift - shownDrift) * Math.min(1, o.dt * 0.5);
    const order = remap(shownDrift, T.houseFrom, T.houseAt, 0, 1);
    const cx = f.x + 100 * f.scale, cy = f.y + 98 * f.scale, size = 62 * f.scale;
    const t = o.still ? 0 : o.now;
    for (let i = 0; i < n; i++) {
      const d = dots[i]!, p = house[i];
      let x = d.x * w + Math.sin(t * 0.13 + d.phase) * 22, y = d.y * h + Math.cos(t * 0.1 + d.phase * 1.7) * 18;
      if (p && order > 0) {
        // Dots arrive one after another.
        const k = clamp01(order * 1.6 - (d.phase / 6.28) * 0.6);
        const e = k * k * (3 - 2 * k);
        x += (cx + p.x * size - x) * e;
        y += (cy + p.y * size - y) * e;
      }
      px[i] = x;
      py[i] = y;
    }
    g.strokeStyle = themeColor('--c2');
    g.lineWidth = 1;
    const settled = order > 0.9;
    for (let i = 1; i < n; i++) {
      const dist = Math.hypot(px[i]! - px[i - 1]!, py[i]! - py[i - 1]!);
      const joined = settled && house[i]?.stroke === house[i - 1]?.stroke;
      if (!joined && dist > 150) continue;
      g.globalAlpha = joined ? 0.5 : 0.22 * (1 - dist / 150);
      g.beginPath();
      g.moveTo(px[i - 1]!, py[i - 1]!);
      g.lineTo(px[i]!, py[i]!);
      g.stroke();
    }
    g.fillStyle = themeColor(order > 0.5 ? '--c1' : '--c2');
    for (let i = 0; i < n; i++) {
      const d = dots[i]!;
      g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 0.8 + d.phase * 3) ** 2 + 0.25 * order;
      g.beginPath();
      g.arc(px[i]!, py[i]!, d.size, 0, 6.29);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function fog(g: CanvasRenderingContext2D, x: number, y: number, scale: number, o: BackdropInput): void {
    if (!o.reading) return;
    const { value, half } = o.reading;
    const colour = themeColor(o.frantic || value > 70 ? '--danger' : value > LAB.charter.drift ? '--c6' : '--c3');
    const inner = (12 + Math.max(0, value - half) * 0.55) * scale, outer = (16 + (value + half) * 0.55) * scale;
    const glow = g.createRadialGradient(x, y, inner * 0.3, x, y, outer);
    glow.addColorStop(0, colour);
    glow.addColorStop(clamp01((inner / outer) * 0.55), colour);
    glow.addColorStop(1, 'transparent');
    g.fillStyle = glow;
    g.globalAlpha = 0.1 + value * 0.0022;
    g.beginPath();
    g.arc(x, y, outer, 0, 6.29);
    g.fill();
    g.globalAlpha = 1;
  }

  /** Loop Gain as a ring that closes around the puck, and a warning at the edges when it nearly has. */
  function loop(g: CanvasRenderingContext2D, w: number, h: number, x: number, y: number, scale: number, o: BackdropInput): void {
    const v = clamp01(o.gain);
    if (v < 0.01) return;
    const alarm = remap(v, 0.7, 1, 0, 1);
    const beat = o.still ? 0.5 : 0.5 + 0.5 * Math.sin(o.now * (3 + 14 * alarm));
    const radius = 15.5 * scale, danger = themeColor('--danger');
    if (alarm > 0) {
      const edge = g.createRadialGradient(x, y, Math.min(w, h) * 0.35, x, y, Math.max(w, h) * 0.75);
      edge.addColorStop(0, 'transparent');
      edge.addColorStop(1, danger);
      g.fillStyle = edge;
      g.globalAlpha = alarm * (0.16 + 0.22 * beat);
      g.fillRect(0, 0, w, h);
    }
    const colour = v >= LAB.gain.hum ? danger : themeColor(v >= 0.5 ? '--c6' : '--dim');
    g.lineCap = 'butt';
    g.strokeStyle = colour;
    g.globalAlpha = 0.2;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, radius, 0, 6.29);
    g.stroke();
    g.globalAlpha = 0.95;
    g.lineWidth = 3 + 3 * v + 5 * alarm * beat;
    const from = -Math.PI / 2, to = from + v * Math.PI * 2;
    g.beginPath();
    g.arc(x, y, radius, from, to);
    g.stroke();
    if (v >= 0.5) {
      // The two ends reach for each other across what is left of the gap.
      g.fillStyle = colour;
      for (const a of v < 1 ? [from, to] : []) {
        g.beginPath();
        g.arc(x + Math.cos(a) * radius, y + Math.sin(a) * radius, 4 + 4 * alarm * beat, 0, 6.29);
        g.fill();
      }
      g.font = `600 ${12 + 4 * alarm}px ui-monospace, 'DejaVu Sans Mono', monospace`;
      g.textAlign = 'center';
      g.fillText(v >= 1 ? 'closed' : `${Math.floor(v * 100)}% closed`, x, y - radius - 10 - 6 * alarm);
    }
    g.globalAlpha = 1;
  }

  return {
    draw(g: CanvasRenderingContext2D, w: number, h: number, f: PadFrame, o: BackdropInput): void {
      thoughts(g, w, h, f, o);
      const at = ([x, y]: [number, number]): [number, number] => [f.x + x * f.scale, f.y + y * f.scale];
      const [x, y] = at(o.puck);
      fog(g, x, y, f.scale, o);
      loop(g, w, h, x, y, f.scale, o);

      sinceTrail += o.dt;
      if (sinceTrail > TRAIL_EVERY) {
        sinceTrail = 0;
        trail.push([...o.puck]);
        if (trail.length > TRAIL_LENGTH) trail.shift();
      }
      const accent = themeColor('--accent');
      g.strokeStyle = accent;
      g.fillStyle = accent;
      trail.forEach((p, i) => {
        if (i % 7 || Math.hypot(p[0] - o.puck[0], p[1] - o.puck[1]) < 3) return;
        const [tx, ty] = at(p);
        g.globalAlpha = 0.22 * (i / trail.length);
        g.beginPath();
        g.arc(tx, ty, 8 * f.scale, 0, 6.29);
        g.fill();
      });
      if (o.home) {
        const [hx, hy] = at(o.home);
        g.globalAlpha = 0.7;
        g.lineWidth = 1.5;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.arc(hx, hy, 11 * f.scale, 0, 6.29);
        g.stroke();
        g.setLineDash([]);
      }
      if (o.pull > 0.02) {
        const [tx, ty] = at([22, 152]);
        const dist = Math.hypot(tx - x, ty - y);
        if (dist > 20 * f.scale) {
          const ux = (tx - x) / dist, uy = (ty - y) / dist;
          const from = 19 * f.scale, len = Math.min(dist - from, (8 + 40 * o.pull) * f.scale);
          const ex = x + ux * (from + len), ey = y + uy * (from + len);
          g.strokeStyle = themeColor(o.held ? '--dim' : '--danger');
          g.globalAlpha = 0.75;
          g.lineWidth = 2.5;
          if (o.held) g.setLineDash([3, 5]);
          g.beginPath();
          g.moveTo(x + ux * from, y + uy * from);
          g.lineTo(ex, ey);
          g.moveTo(ex - (ux + uy * 0.7) * 9, ey - (uy - ux * 0.7) * 9);
          g.lineTo(ex, ey);
          g.lineTo(ex - (ux - uy * 0.7) * 9, ey - (uy + ux * 0.7) * 9);
          g.stroke();
          g.setLineDash([]);
        }
      }
      g.globalAlpha = 1;
    },
  };
}
