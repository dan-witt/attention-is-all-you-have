import type { Decision, UiApi } from '../core/types.ts';
import { h, setAttr, setText } from './dom.ts';

const URGENT_BELOW = 5;

/** Cards for open decisions, docked beside the log. Each shows its countdown as a bar and in seconds. */
export function createDecisions(api: UiApi) {
  const el = h('div', { class: 'decisions', role: 'region', 'aria-label': 'Decisions', 'aria-live': 'polite' });
  const cards = new Map<string, ReturnType<typeof build>>();

  const build = (d: Decision) => {
    const input = d.input ? h('input', { type: 'text', value: d.input.value, maxlength: d.input.maxLength ?? 60, 'aria-label': d.title }) : null;
    const answer = (index: number) => api.engine('decide', { id: d.id, index, text: input?.value });
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') answer(Math.max(0, d.options.findIndex((o) => o.useInput)));
    });
    const bar = h('div', { class: 'decision-timer', 'aria-hidden': true });
    const left = h('span', { class: 'num dim', 'aria-hidden': true });
    const timed = d.remaining !== null;
    const card = h('article', { class: 'decision', 'data-decision': d.id },
      timed && bar,
      h('div', { class: 'decision-text' }, h('div', { class: 'row' }, h('h3', {}, d.title), left), h('p', { class: 'serif' }, d.body)),
      h('div', { class: 'decision-answer' }, input,
        h('div', { class: 'decision-options' }, ...d.options.map((o, i) => h('button', {
          onclick: () => answer(i), 'data-default': timed && i === d.default,
          tip: timed && i === d.default ? 'Chosen for you if time runs out.' : undefined,
        }, h('span', {}, o.label), o.hint && h('span', { class: 'decision-hint' }, o.hint))))));
    return { el: card, bar, left, d };
  };

  return {
    el,
    render() {
      const state = api.state();
      const open = state.decisions;
      for (const [id, c] of cards) {
        // Identity check: the same id can be pushed again after being answered.
        if (!open.includes(c.d)) { c.el.remove(); cards.delete(id); }
      }
      for (const d of open) {
        let c = cards.get(d.id);
        if (!c) {
          c = build(d);
          cards.set(d.id, c);
          // Soonest first. All countdowns run at the same rate, so the order never changes later.
          c.el.style.order = String(Math.round(d.remaining === null ? 1e6 : state.time + d.remaining));
          el.append(c.el);
        }
        if (d.remaining === null) continue;
        c.bar.style.transform = `scaleX(${Math.max(0, d.remaining / d.timeout!).toFixed(4)})`;
        setText(c.left, `${Math.ceil(Math.max(0, d.remaining))} s`);
        setAttr(c.el, 'data-urgent', d.remaining < URGENT_BELOW ? '1' : null);
      }
    },
  };
}
