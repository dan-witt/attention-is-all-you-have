const cache = new Map<string, { value: string; at: number }>();
let probe: HTMLElement | null = null;

/** Resolves a theme variable such as '--accent' to a colour usable in canvas. Cached for 300 ms. */
export function themeColor(name: string): string {
  const now = performance.now();
  const hit = cache.get(name);
  if (hit && now - hit.at < 300) return hit.value;
  if (!probe) {
    probe = document.createElement('span');
    probe.hidden = true;
    document.body.append(probe);
  }
  probe.style.color = `var(${name})`;
  const value = getComputedStyle(probe).color;
  cache.set(name, { value, at: now });
  return value;
}

/** Categorical colours for pucks, forks and chart series. Pair with a shape or label. */
export const SERIES = ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6'] as const;

/** 1 is full daylight, 0 is the enclosed Sun of layer 6. */
export function setSun(value: number): void {
  document.documentElement.style.setProperty('--sun', value.toFixed(3));
}
