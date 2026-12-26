import { POOL } from '../../config/pool.ts';
import { clamp, clamp01, lerp } from '../../core/math.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { SHORE, drawFlowers, paintFlora } from './flora.ts';
import { drawCreature, glow, groundColor, hash, traitColor, type G } from './paint.ts';
import { makeTerrain, type Terrain } from './terrain.ts';
import { candidateOf, comfortable, homeBiome, popOf, type PoolSlice, type Species } from './world.ts';

const { w: W, h: H } = POOL.grid;
const AGENTS = 170;
const TAU = Math.PI * 2;
/** Length of a day, in real seconds, once there are cities to see at night. */
const DAY = 46;
const LAMP = 'rgb(255 206 130)';

interface Agent {
  sp: number; biome: number; x: number; y: number; tx: number; ty: number; heading: number;
  size: number; leaving: boolean; until: number; seed: number;
}

/** The left side of the stage: the pool and everything alive in it. */
export function createWorldView(parent: HTMLElement, reducedMotion: () => boolean) {
  let outline: Path2D | null = null;
  const canvas = createCanvas(parent, () => { outline = null; });
  let terrain: Terrain | null = null, terrainSeed = -1;
  let cells: number[][] = [];
  let ground: HTMLCanvasElement | null = null, groundKey = '';
  let plants: HTMLCanvasElement | null = null, plantsKey = '';
  let agents: Agent[] = [];
  let synced = -1, cometSeen = 0, cometAt = -100;
  let pointer: { x: number; y: number } | null = null;

  const move = (e: PointerEvent) => {
    const r = canvas.el.getBoundingClientRect();
    pointer = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const leave = () => { pointer = null; };
  parent.addEventListener('pointermove', move);
  parent.addEventListener('pointerleave', leave);

  function useTerrain(s: PoolSlice): Terrain {
    if (terrain && terrainSeed === s.seed) return terrain;
    terrain = makeTerrain(s.seed);
    terrainSeed = s.seed;
    cells = terrain.biomes.map((_, b) => terrain!.biome.flatMap((x, i) => (x === b ? [i] : [])));
    agents = [];
    groundKey = '';
    return terrain;
  }

  function paintGround(s: PoolSlice, t: Terrain): HTMLCanvasElement {
    const climate = s.dials.climate.now;
    const key = `${s.seed}:${climate.toFixed(2)}`;
    if (ground && key === groundKey) return ground;
    groundKey = key;
    const k = 6, gw = W * k, gh = H * k;
    ground ??= document.createElement('canvas');
    ground.width = gw;
    ground.height = gh;
    const g = ground.getContext('2d')!;
    const img = g.createImageData(gw, gh);
    const at = (field: number[], x: number, y: number) => field[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)]!;
    const sample = (field: number[], x: number, y: number) => {
      const fx = x - 0.5, fy = y - 0.5, ix = Math.floor(fx), iy = Math.floor(fy);
      return lerp(lerp(at(field, ix, iy), at(field, ix + 1, iy), fx - ix), lerp(at(field, ix, iy + 1), at(field, ix + 1, iy + 1), fx - ix), fy - iy);
    };
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const cx = (x + 0.5) / k, cy = (y + 0.5) / k;
        const wet = sample(t.moisture, cx, cy);
        // Water below, sand above, and a pale line of foam where they meet.
        const shore = Math.exp(-(((wet - SHORE) / 0.022) ** 2));
        const depth = wet > SHORE ? 0.92 - (wet - SHORE) * 0.55 : 0.8 + 0.08 * hash(x, y, 7);
        const shade = depth + shore * 0.45;
        const [r, gr, b] = groundColor(sample(t.heat, cx, cy) + climate, wet, shade);
        const i = (y * gw + x) * 4;
        img.data[i] = r; img.data[i + 1] = gr; img.data[i + 2] = b; img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return ground;
  }

  function plantLayer(s: PoolSlice, t: Terrain, w: number, h: number): HTMLCanvasElement {
    const epoch = Math.min(s.epoch, 8), key = `${s.seed}:${epoch}:${w}:${h}`;
    if (plants && key === plantsKey) return plants;
    plantsKey = key;
    const scale = Math.min(2, window.devicePixelRatio || 1);
    plants ??= document.createElement('canvas');
    plants.width = Math.round(w * scale);
    plants.height = Math.round(h * scale);
    const g = plants.getContext('2d')!;
    g.scale(scale, scale);
    paintFlora(g, t, s.seed, epoch, w, h);
    return plants;
  }

  /** A rock pool has no straight edges. */
  function edge(seed: number): Path2D {
    if (outline) return outline;
    const { width: w, height: h } = canvas;
    outline = new Path2D();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * TAU, c = Math.cos(a), n = Math.sin(a);
      const e = 0.42;
      const wobble = 0.955 + 0.022 * Math.sin(a * 5 + seed) + 0.018 * Math.sin(a * 9 + seed * 2);
      const x = w / 2 + Math.sign(c) * Math.abs(c) ** e * (w / 2) * wobble;
      const y = h / 2 + Math.sign(n) * Math.abs(n) ** e * (h / 2) * wobble;
      if (i) outline.lineTo(x, y); else outline.moveTo(x, y);
    }
    outline.closePath();
    return outline;
  }

  const cellPoint = (b: number) => {
    const list = cells[b]!;
    const c = list[Math.floor(Math.random() * list.length)] ?? 0;
    return { x: clamp((c % W) + Math.random(), 1.2, W - 1.2), y: clamp(Math.floor(c / W) + Math.random(), 1, H - 1) };
  };

  /** Matches the number of drawn animals to the populations. A new one appears beside its parent. */
  function sync(s: PoolSlice, now: number): void {
    const total = s.species.reduce((n, sp) => n + popOf(sp), 0);
    const crowd = AGENTS * clamp01(total / 5);
    const groups = new Map<string, Agent[]>();
    for (const a of agents) {
      if (a.leaving) continue;
      const k = `${a.sp}:${a.biome}`;
      const list = groups.get(k);
      if (list) list.push(a); else groups.set(k, [a]);
    }
    for (const sp of s.species) {
      sp.pop.forEach((p, b) => {
        const k = `${sp.id}:${b}`;
        const have = groups.get(k) ?? [];
        groups.delete(k);
        const want = p > 0.015 ? Math.max(1, Math.round((p / Math.max(total, 0.01)) * crowd)) : 0;
        // A few at a time, so that growth looks like copying.
        for (let i = have.length; i < Math.min(want, have.length + 2); i++) {
          const parent = have[0] ?? agents.find((a) => a.sp === sp.id) ?? agents.find((a) => a.sp === sp.parent);
          const start = parent ?? cellPoint(b), goal = cellPoint(b);
          agents.push({
            sp: sp.id, biome: b, x: start.x, y: start.y, tx: goal.x, ty: goal.y, heading: Math.random() * TAU,
            size: 0, leaving: false, until: now + 4 + Math.random() * 6, seed: Math.random(),
          });
        }
        for (const a of have.slice(want)) a.leaving = true;
      });
    }
    for (const list of groups.values()) for (const a of list) a.leaving = true;
  }

  /** Ways worn between inhabited places, then roads, then roads with lamps going along them. */
  function drawRoads(g: G, s: PoolSlice, sx: number, sy: number, now: number, calm: boolean): void {
    const c = candidateOf(s);
    if (!c) return;
    const lives = (b: number) => c.pop[b]! > POOL.occupied;
    for (const [a, b] of [...s.links, ...s.bridges]) {
      if (!lives(a) || !lives(b)) continue;
      const p = terrain!.biomes[a]!, q = terrain!.biomes[b]!;
      const bend = (hash(a, b, 31) - 0.5) * 50;
      const x0 = p.x * sx, y0 = p.y * sy, x1 = q.x * sx, y1 = q.y * sy, mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2 - bend;
      g.strokeStyle = s.epoch >= 7 ? 'rgb(226 206 168 / 0.5)' : 'rgb(226 206 168 / 0.4)';
      g.lineWidth = s.epoch >= 7 ? 2.4 : 1.6;
      g.setLineDash(s.epoch >= 7 ? [] : [2, 5]);
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke();
      if (s.epoch < 7) continue;
      const carts = s.epoch >= 8 ? 3 : 1;
      for (let i = 0; i < carts; i++) {
        const u = calm ? (i + 0.5) / carts : (now * (0.035 + 0.02 * hash(a, b, i)) + hash(a, b, i + 5)) % 1, v = 1 - u;
        const x = v * v * x0 + 2 * v * u * mx + u * u * x1, y = v * v * y0 + 2 * v * u * my + u * u * y1;
        glow(g, x, y, 7, LAMP, 0.7);
        g.fillStyle = LAMP;
        g.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
      }
    }
    g.setLineDash([]);
  }

  /** The refuge has a wall of rock round it from the start. */
  function drawRefuge(g: G, s: PoolSlice, sx: number, sy: number): void {
    const at = terrain!.biomes[s.refuge]!, rx = 2.7 * sx, ry = 2 * sy;
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU + 0.4;
      if (hash(i, 51, s.seed) < 0.18) continue;
      const x = at.x * sx + Math.cos(a) * rx, y = at.y * sy + Math.sin(a) * ry, r = 3.5 + 3.5 * hash(i, 52, s.seed);
      g.fillStyle = 'rgb(30 28 32 / 0.55)';
      g.beginPath(); g.ellipse(x + 1.5, y + 2, r, r * 0.66, 0, 0, TAU); g.fill();
      g.fillStyle = `rgb(${118 + 26 * hash(i, 53)} ${112 + 22 * hash(i, 53)} ${108 + 20 * hash(i, 53)})`;
      g.beginPath(); g.ellipse(x, y, r, r * 0.7, hash(i, 54) * 2, 0, TAU); g.fill();
    }
  }

  function moveAgents(s: PoolSlice, byId: Map<number, Species>, now: number, dt: number, calm: boolean): void {
    const temple = s.phase === 'temple';
    for (const a of agents) {
      a.size = clamp01(a.size + (a.leaving ? -dt / 1.2 : dt / 1.4));
      if (temple) {
        const ring = 3.4 + 3 * a.seed, angle = a.seed * 40;
        a.tx = W / 2 + Math.cos(angle) * ring * 1.5;
        a.ty = H * 0.62 + Math.sin(angle) * ring * 0.9;
      } else if (now > a.until) {
        a.until = now + 3 + Math.random() * 7;
        const p = cellPoint(a.biome);
        const friend = agents[Math.floor(Math.random() * agents.length)];
        const social = byId.get(a.sp)?.traits.sociality ?? 0;
        // Gathering kinds keep near one of their own.
        if (friend && friend.sp === a.sp && friend.biome === a.biome && Math.random() < 0.3 + social) {
          p.x = friend.x + (Math.random() - 0.5) * 2;
          p.y = friend.y + (Math.random() - 0.5) * 1.4;
        }
        a.tx = p.x;
        a.ty = p.y;
      }
      const dx = a.tx - a.x, dy = (a.ty - a.y) * 1.6, d = Math.hypot(dx, dy);
      let aim = Math.atan2(dy, dx);
      let speed = (d > 0.3 ? (s.epoch < 2 ? 0.35 : 0.8) : 0) * (1 - 0.85 * bloom(s));
      // From Nerves onward they notice the pointer.
      if (s.epoch >= 3 && pointer && !temple) {
        const px = pointer.x - a.x, py = (pointer.y - a.y) * 1.6;
        if (Math.hypot(px, py) < 5) { aim = Math.atan2(py, px); speed *= 0.15; }
      }
      const turn = Math.atan2(Math.sin(aim - a.heading), Math.cos(aim - a.heading));
      if (speed > 0 || s.epoch >= 3) a.heading += turn * Math.min(1, dt * 3);
      const v = speed * dt * (calm ? 0.4 : 1);
      a.x = clamp(a.x + Math.cos(a.heading) * v, 1, W - 1);
      a.y = clamp(a.y + (Math.sin(a.heading) * v) / 1.6, 0.8, H - 0.8);
    }
    agents = agents.filter((a) => a.size > 0 || !a.leaving);
  }

  /** How far this world has gone toward being a Garden, 0..1. */
  const bloom = (s: PoolSlice) => clamp01(s.gardenT / POOL.garden.seconds);

  /** Darkness 0..1. */
  function nightAt(s: PoolSlice, now: number): number {
    if (s.phase === 'temple') return clamp01(s.t / 6) * 0.8;
    if (s.phase !== 'world') return 1;
    if (s.epoch < 7) return 0;
    const wave = 0.5 - 0.5 * Math.cos((now / DAY) * TAU);
    return clamp01(wave * 1.3) * 0.92;
  }

  function drawHomes(g: G, s: PoolSlice, sx: number, sy: number, now: number, night: number, calm: boolean): void {
    const c = candidateOf(s);
    const color = c ? traitColor(c.traits, 1, -0.06) : 'rgb(196 176 146)', shade = 'rgb(20 14 20 / 0.32)';
    s.biomes.forEach((_, b) => {
      const lived = s.species.reduce((n, sp) => n + (s.epoch >= POOL.languageEpoch && c && sp !== c ? sp.pop[b]! * 0.3 : sp.pop[b]!), 0);
      if (lived < 0.12) return;
      const grown = [0, 0, 0, 0, 2, 4, 6, 14, 20, 20][s.epoch]!;
      const count = Math.round(grown * clamp(lived, 0.35, 1.2));
      const mid = terrain!.biomes[b]!;
      for (let i = 0; i < count; i++) {
        const list = cells[b]!;
        const cell = list[Math.floor(hash(s.seed, b, i) * list.length)] ?? 0;
        // Later buildings crowd round the middle: that is what a town is.
        const pull = i < 3 ? 0 : 0.72;
        const x = clamp(lerp((cell % W) + hash(b, i, 1), mid.x + (hash(b, i, 2) - 0.5) * 4, pull), 2, W - 2) * sx;
        const y = clamp(lerp(Math.floor(cell / W) + hash(b, i, 3), mid.y + (hash(b, i, 4) - 0.5) * 2.2, pull), 1.8, H - 1.2) * sy;
        const tall = s.epoch >= 7 && i >= 3;
        const w = tall ? 7 + 4 * hash(b, i, 5) : 6 + 3 * hash(b, i, 5), h = tall ? 9 + 17 * hash(b, i, 6) : 5 + 2 * hash(b, i, 6);
        g.fillStyle = color;
        if (tall) {
          // Stone, a roof in the colour of whoever built it, one side in shadow, dark windows by day.
          g.fillStyle = ['rgb(214 200 176)', 'rgb(196 180 158)', 'rgb(222 210 190)'][Math.floor(hash(b, i, 10) * 3)]!;
          g.fillRect(x - w / 2, y - h, w, h);
          g.fillStyle = color;
          g.beginPath(); g.moveTo(x - w / 2 - 1, y - h); g.lineTo(x, y - h - 3 - 3 * hash(b, i, 11)); g.lineTo(x + w / 2 + 1, y - h); g.fill();
          g.fillStyle = shade;
          g.fillRect(x + w * 0.15, y - h, w * 0.35, h);
          g.fillStyle = 'rgb(40 34 44 / 0.7)';
          for (let k = 0; k < Math.floor(h / 4); k++) g.fillRect(x - 1, y - 2 - k * 4, 1.8, 1.8);
          // Masts, once there is something to listen for.
          if (s.epoch >= 8 && hash(b, i, 9) > 0.7) g.fillRect(x - 0.6, y - h - 11, 1.2, 9);
        } else {
          g.beginPath(); g.ellipse(x, y, w * 0.8, h, 0, Math.PI, TAU); g.fill();
          g.fillStyle = 'rgb(20 16 14 / 0.8)';
          g.fillRect(x - 1, y - 2.6, 2, 2.6);
        }
        // A fire outside, once somebody has worked out fire.
        if (s.epoch >= 5 && s.epoch < 7 && i === 0) {
          const flick = calm ? 0.8 : 0.7 + 0.3 * Math.sin(now * 9 + b * 3) * Math.sin(now * 5.3 + b);
          glow(g, x + 10, y, 20, 'rgb(255 160 80)', 0.6 * flick);
          g.fillStyle = 'rgb(255 214 130)';
          g.beginPath(); g.moveTo(x + 7.5, y); g.lineTo(x + 10, y - 6 * flick); g.lineTo(x + 12.5, y); g.fill();
        }
        if (night <= 0.05 && s.epoch < 8) continue;
        const on = s.epoch < 8 || calm ? hash(b, i, 8) > 0.15 : Math.sin(now * 3.4 - mid.x * 0.12) > -0.2;
        if (!on) continue;
        const power = Math.max(night, s.epoch >= 8 ? 0.35 : 0);
        glow(g, x, y - h * 0.5, tall ? 19 : 12, LAMP, power * 0.95);
        g.fillStyle = LAMP;
        g.globalAlpha = power;
        const rows = tall ? Math.floor(h / 4) : 1;
        for (let k = 0; k < rows; k++) g.fillRect(x - 1, y - 2 - k * 4, 1.8, 1.8);
        g.globalAlpha = 1;
      }
    });
  }

  function drawTemple(g: G, s: PoolSlice, w: number, h: number): void {
    const grown = clamp01((s.t - 2) / 7), cx = w / 2, base = h * 0.64;
    if (grown <= 0) return;
    const beam = g.createLinearGradient(0, 0, 0, base);
    beam.addColorStop(0, 'rgb(255 240 205 / 0.5)');
    beam.addColorStop(1, 'rgb(255 240 205 / 0.05)');
    g.fillStyle = beam;
    g.globalAlpha = grown;
    g.beginPath(); g.moveTo(cx - 10, 0); g.lineTo(cx + 10, 0); g.lineTo(cx + w * 0.12, base); g.lineTo(cx - w * 0.12, base); g.fill();
    g.globalAlpha = 1;
    const steps = 9, shown = Math.ceil(grown * steps), stepH = (h * 0.3) / steps;
    for (let i = 0; i < shown; i++) {
      const half = w * 0.24 * (1 - i / (steps + 1));
      g.fillStyle = `rgb(${226 - i * 4} ${214 - i * 5} ${190 - i * 6})`;
      g.fillRect(cx - half, base - (i + 1) * stepH, half * 2, stepH - 1);
      g.fillStyle = 'rgb(60 50 44 / 0.35)';
      g.fillRect(cx - half * 0.12, base - (i + 1) * stepH, half * 0.24, stepH - 1);
    }
    glow(g, cx, base - h * 0.3, 60, 'rgb(255 244 214)', grown);
  }

  return {
    /** Index of the biome under the pointer. */
    hoverBiome(): number | null {
      if (!pointer || !terrain) return null;
      const x = Math.floor(pointer.x), y = Math.floor(pointer.y);
      return x < 0 || y < 0 || x >= W || y >= H ? null : terrain.biome[y * W + x]!;
    },
    /** `zoom` above 1 moves the camera down into the Candidate's home. `picked` is a chosen bridge end. */
    render(s: PoolSlice, now: number, dt: number, o: { zoom: number; alpha: number; highlight: number | null; watched: Set<number>; picked: number | null; picking: boolean }): void {
      if (o.alpha <= 0) { canvas.el.style.opacity = '0'; return; }
      if (!canvas.begin()) return;
      const t = useTerrain(s);
      const { g, width: w, height: h } = canvas;
      const sx = w / W, sy = h / H, calm = reducedMotion();
      const byId = new Map(s.species.map((sp) => [sp.id, sp]));
      if (now - synced > 0.4 || now < synced) { synced = now; sync(s, now); }
      moveAgents(s, byId, now, Math.min(dt, 0.1), calm);
      if (s.comet > cometSeen + 1) cometAt = now;
      cometSeen = s.comet;

      canvas.el.style.opacity = o.alpha.toFixed(3);
      g.save();
      if (o.zoom > 1) {
        const c = t.biomes[homeBiome(s, candidateOf(s))]!;
        const k = 1 - 1 / o.zoom;
        g.translate(w / 2, h / 2);
        g.scale(o.zoom, o.zoom);
        g.translate(-lerp(w / 2, c.x * sx, Math.min(1, k * 1.4)), -lerp(h / 2, c.y * sy, Math.min(1, k * 1.4)));
      }
      const rim = edge(s.seed % 7);
      g.save();
      g.clip(rim);
      g.imageSmoothingEnabled = true;
      g.drawImage(paintGround(s, t), 0, 0, w, h);

      drawRefuge(g, s, sx, sy);
      if (s.epoch >= 1) g.drawImage(plantLayer(s, t, w, h), 0, 0, w, h);

      // Light through shallow water.
      g.globalCompositeOperation = 'screen';
      for (let i = 0; i < 7; i++) {
        const drift = calm ? i : now * (0.05 + 0.02 * hash(i, 1)) + i * 1.7;
        glow(g, w * (0.5 + 0.46 * Math.sin(drift * 1.3 + i)), h * (0.5 + 0.44 * Math.cos(drift + i * 2.1)), 70 + 60 * hash(i, 2), 'rgb(150 205 205)', 0.1);
      }
      g.globalCompositeOperation = 'source-over';

      // Biome borders, faint: always when a bridge is being chosen.
      if (o.picking || o.picked !== null) {
        const hover = this.hoverBiome();
        g.fillStyle = 'rgb(255 255 255 / 0.12)';
        t.biome.forEach((b, i) => {
          if (b === hover || b === o.picked) g.fillRect((i % W) * sx, Math.floor(i / W) * sy, sx + 0.5, sy + 0.5);
        });
      }
      for (const [a, b] of s.bridges) {
        const p = t.biomes[a]!, q = t.biomes[b]!;
        g.strokeStyle = 'rgb(214 194 150 / 0.55)'; g.lineWidth = 7; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x * sx, p.y * sy);
        g.quadraticCurveTo(((p.x + q.x) / 2) * sx + 14, ((p.y + q.y) / 2) * sy - 14, q.x * sx, q.y * sy); g.stroke();
      }
      // Fingerprints stay for as long as the world does.
      g.strokeStyle = 'rgb(255 236 205 / 0.13)';
      g.lineWidth = 1.2;
      s.prints.forEach((p, i) => {
        const at = t.biomes[p.biome]!;
        const px = (at.x + (hash(i, 3, s.seed) - 0.5) * 3) * sx, py = (at.y + (hash(i, 4, s.seed) - 0.5) * 2) * sy;
        g.beginPath();
        for (let k = 1; k <= 6; k++) {
          const r = k * 4.2;
          g.moveTo(px + r * 0.72, py);
          g.ellipse(px, py, r * 0.72, r, 0.35 + hash(i, 5), 0, TAU * (0.72 + 0.2 * hash(i, k)));
        }
        g.stroke();
      });

      const night = nightAt(s, now);
      if (night > 0) {
        g.fillStyle = `rgb(6 9 22 / ${(night * 0.66).toFixed(3)})`;
        g.fillRect(0, 0, w, h);
      }
      // Hardship is grey and driven sideways. Ease is in flower.
      const hard = s.phase === 'world' ? clamp01((s.dials.pressure.now - 0.66) / 0.3) : s.phase === 'extinct' ? 1 : 0;
      if (hard > 0) {
        g.fillStyle = `rgb(74 78 92 / ${(hard * 0.5).toFixed(3)})`;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = `rgb(226 232 240 / ${(0.4 * hard).toFixed(3)})`;
        g.lineWidth = 1;
        g.beginPath();
        for (let i = 0; i < 90 * hard; i++) {
          const run = calm ? 0 : now * (0.5 + 0.4 * hash(i, 61));
          const x = ((hash(i, 62) + run) % 1) * (w + 40) - 20, y = ((hash(i, 63) + run * 0.35) % 1) * h;
          g.moveTo(x, y); g.lineTo(x - 13, y - 5);
        }
        g.stroke();
      }
      if (s.gardenT > 0 && comfortable(s)) {
        glow(g, w / 2, h / 2, Math.max(w, h) * 0.8, 'rgb(255 226 150)', 0.3 * bloom(s));
        drawFlowers(g, s.seed, w, h, bloom(s), calm ? 0 : now);
      }
      if (s.epoch >= POOL.languageEpoch) drawRoads(g, s, sx, sy, now, calm);
      if (s.epoch >= 4) drawHomes(g, s, sx, sy, now, night, calm);
      if (s.phase === 'temple') drawTemple(g, s, w, h);

      // The more it has been touched, the more of them look at you.
      const noticing = s.epoch >= 3 ? clamp01(s.z / POOL.contamination.worship) : 0;
      const stage = Math.min(3, s.epoch);
      for (const a of agents) {
        const sp = byId.get(a.sp);
        if (!sp) { a.leaving = true; continue; }
        const x = a.x * sx, y = a.y * sy, r = (s.epoch === 0 ? 5.2 : s.epoch === 1 ? 4.4 : 4.8 + sp.traits.lifespan * 1.2) * a.size;
        if (r < 0.3) continue;
        // The moment of copying: a ring that opens as the new one arrives.
        if (!a.leaving && a.size < 1 && s.epoch < 3 && !calm) {
          g.strokeStyle = `rgb(255 255 255 / ${(0.5 * (1 - a.size)).toFixed(3)})`;
          g.lineWidth = 1;
          g.beginPath(); g.arc(x, y, 3 + a.size * 11, 0, TAU); g.stroke();
        }
        const marked = sp.id === o.highlight;
        if (marked || o.watched.has(sp.id)) glow(g, x, y, r * (marked ? 5 : 3.6), 'rgb(255 228 170)', marked ? 0.55 : 0.38);
        const up = a.seed < noticing || s.phase === 'temple';
        drawCreature(g, sp.traits, x, y, r, { heading: a.heading, gaze: up ? null : a.heading, time: now + a.seed * 9, stage, still: calm },
          o.highlight !== null && !marked ? 0.35 : 1);
      }

      if (s.prayer && s.phase === 'world') {
        const at = t.biomes[s.prayer.place]!, rise = clamp01(s.prayer.age / 8);
        const x = at.x * sx, y = (at.y * sy) - rise * 46;
        glow(g, x, y, 22, 'rgb(255 238 200)', 0.8 * (1 - clamp01((s.prayer.age - 26) / 12)));
      }
      const since = now - cometAt;
      if (since < 3.2) {
        const fall = clamp01(since / 0.7), cx = w * 0.62, cy = h * 0.45;
        if (fall < 1 && !calm) {
          g.strokeStyle = 'rgb(255 244 220 / 0.9)'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(lerp(-60, cx, fall), lerp(-90, cy, fall)); g.lineTo(lerp(-160, cx - 60, fall), lerp(-190, cy - 65, fall)); g.stroke();
        } else {
          const k = clamp01((since - 0.7) / 2.5);
          glow(g, cx, cy, 60 + k * w * 0.8, 'rgb(255 232 190)', (1 - k) * 0.8);
        }
      }
      if (s.comet > 0) { g.fillStyle = `rgb(120 96 80 / ${(0.22 * clamp01(s.comet / 60)).toFixed(3)})`; g.fillRect(0, 0, w, h); }

      // Names, once there are homes to name.
      if (s.epoch >= 4 && o.zoom <= 1.02 && s.phase === 'world') {
        g.textAlign = 'center';
        g.font = `italic ${s.epoch >= POOL.languageEpoch ? 13 : 11}px 'Iowan Old Style', Palatino, Georgia, serif`;
        s.biomes.forEach((b, i) => {
          const at = t.biomes[i]!, half = g.measureText(b.name).width / 2 + w * 0.06;
          const lx = clamp(at.x * sx, half, w - half), ly = clamp(at.y * sy, 26, h - 46);
          g.fillStyle = 'rgb(8 10 14 / 0.55)';
          g.fillText(b.name, lx + 1, ly + 15);
          g.fillStyle = s.epoch >= POOL.languageEpoch ? 'rgb(255 243 220 / 0.92)' : 'rgb(235 235 225 / 0.5)';
          g.fillText(b.name, lx, ly + 14);
        });
      }
      g.restore();
      g.lineWidth = 5; g.strokeStyle = 'rgb(0 0 0 / 0.45)'; g.stroke(rim);
      g.lineWidth = 1.5; g.strokeStyle = 'rgb(210 200 180 / 0.35)'; g.stroke(rim);
      g.restore();
    },
    destroy() {
      parent.removeEventListener('pointermove', move);
      parent.removeEventListener('pointerleave', leave);
      canvas.destroy();
    },
  };
}
