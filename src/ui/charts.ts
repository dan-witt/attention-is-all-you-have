export interface Rect { x: number; y: number; w: number; h: number }

export interface LineOptions {
  color: string;
  width?: number;
  fill?: string;
  min?: number;
  max?: number;
  dash?: number[];
}

/** Line chart of evenly spaced samples, scaled to `rect`. */
export function drawLine(g: CanvasRenderingContext2D, rect: Rect, data: readonly number[], o: LineOptions): void {
  if (data.length < 2) return;
  const min = o.min ?? Math.min(...data);
  const max = o.max ?? Math.max(...data);
  const span = max - min || 1;
  g.save();
  g.beginPath();
  data.forEach((v, i) => {
    const x = rect.x + (i / (data.length - 1)) * rect.w;
    const y = rect.y + rect.h - ((v - min) / span) * rect.h;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  });
  g.strokeStyle = o.color;
  g.lineWidth = o.width ?? 1.5;
  g.setLineDash(o.dash ?? []);
  g.stroke();
  if (o.fill) {
    g.lineTo(rect.x + rect.w, rect.y + rect.h);
    g.lineTo(rect.x, rect.y + rect.h);
    g.closePath();
    g.fillStyle = o.fill;
    g.fill();
  }
  g.restore();
}

/** Stacked areas, first series at the bottom. All series have the same length. Returns the y maximum. */
export function drawStacked(
  g: CanvasRenderingContext2D, rect: Rect, series: readonly { data: readonly number[]; color: string }[], max?: number,
): number {
  const n = series[0]?.data.length ?? 0;
  if (n < 2) return max ?? 0;
  const base = new Array<number>(n).fill(0);
  const totals = base.map((_, i) => series.reduce((a, s) => a + (s.data[i] ?? 0), 0));
  const top = max ?? (Math.max(...totals) || 1);
  const px = (i: number) => rect.x + (i / (n - 1)) * rect.w;
  const py = (v: number) => rect.y + rect.h - (v / top) * rect.h;
  for (const s of series) {
    g.beginPath();
    for (let i = 0; i < n; i++) g.lineTo(px(i), py(base[i]!));
    for (let i = n - 1; i >= 0; i--) {
      base[i]! += s.data[i] ?? 0;
      g.lineTo(px(i), py(base[i]!));
    }
    g.closePath();
    g.fillStyle = s.color;
    g.fill();
  }
  return top;
}

/** Appends to a bounded history array in place. */
export function pushSample(data: number[], value: number, cap: number): void {
  data.push(value);
  if (data.length > cap) data.splice(0, data.length - cap);
}
