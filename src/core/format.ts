const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa'];

function sig3(x: number): string {
  return x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);
}

/** Three significant figures, suffixes up to Qa, then scientific notation. */
export function format(x: number): string {
  if (Number.isNaN(x)) return '?';
  if (x < 0) return `-${format(-x)}`;
  if (x === Infinity) return '∞';
  if (x === 0) return '0';
  if (x < 0.01) return x.toExponential(1);
  if (x < 1000) {
    const s = sig3(x);
    if (s !== '1000') return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  }
  let tier = Math.max(1, Math.floor(Math.log10(x) / 3));
  let scaled = x / 1000 ** tier;
  if (scaled >= 999.5) { tier++; scaled /= 1000; }
  if (scaled < 0.9995) { tier--; scaled *= 1000; }
  const suffix = SUFFIX[tier];
  return suffix === undefined ? x.toExponential(2).replace('e+', 'e') : sig3(scaled) + suffix;
}

/** Whole numbers below 10,000 in full, otherwise as `format`. */
export const formatInt = (x: number) => (Math.abs(x) < 10000 ? String(Math.floor(x)) : format(x));
export const percent = (x: number, digits = 0) => `${(x * 100).toFixed(digits)}%`;

/** '1 m 40 s', '2 h 05 m'. */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return 'never';
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} m ${String(s % 60).padStart(2, '0')} s`;
  return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} m`;
}

export const formatRun = (run: number) => `run ${String(run).padStart(4, '0')}`;
