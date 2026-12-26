import type { Ctx, UiApi } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import { format } from '../../core/format.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { CLOUD, LOCAL, YOU, cardLeft, generation, type Card, type Rates, type StudioSlice } from './model.ts';
import { CARD_GLYPHS, CARD_NAMES } from './text.ts';

/** Positions in percent of the board, resolved by CSS container units. */
const COL = { backlog: 1, lanes: 37, tray: 71.5, done: 86.5 };
const CARD_W = 11.2, PITCH = 18.4, TOP = 13;
const MAX_SEATS = 9;

const stack = (i: number, n: number) => TOP - 1 + i * Math.min(PITCH, (100 - TOP - PITCH) / Math.max(1, n - 1));

/** Ticket board: ten cards that slide between backlog, workers, review tray and done. */
export function createBoard(api: UiApi) {
  const cards = Array.from({ length: 10 }, (_, i) => {
    const glyph = h('span'), name = h('span', { class: 'st-card-name' }), badge = h('span', { class: 'st-badge num' }), fill = h('i');
    const el = h('button', { class: 'st-card', type: 'button', onclick: () => api.dispatch('pin', i) }, glyph, name, badge, fill);
    return { el, glyph, name, badge, fill };
  });
  const seats = Array.from({ length: MAX_SEATS }, () => h('span', { class: 'st-seat' }));
  const more = h('span', { class: 'num dim' });
  const hire = h('button', { class: 'st-hire num', type: 'button', onclick: () => api.engine('buy', { id: 'studio.seat' }) });
  const lane = (cls: string, title: string, tip: string, ...extra: HTMLElement[]) => {
    const rate = h('span', { class: 'num dim' });
    return { rate, el: h('div', { class: `st-lane ${cls}`, tip }, h('div', { class: 'st-lane-head' }, h('b', {}, title), rate), ...extra) };
  };
  const you = lane('you', 'You', 'Work per second from pips on Hands. Clean, and Spark comes first.');
  const cloud = lane('cloud', 'Cloud', 'Seats pull cards by themselves. $1 per unit of work. Undirected seats type faster and think less.',
    h('div', { class: 'st-seats' }, ...seats, more), hire);
  const local = lane('local', 'Local', 'Work per second from the rack. Sloppier than the cloud, and paid for in heat.');
  const head = (text: string, x: number, tip: string, more = '') => h('div', { class: 'st-col', style: `left:${x}cqw`, tip }, text, h('span', { class: 'st-wide' }, more));
  const el = h('div', { class: 'st-board' },
    head('Backlog', COL.backlog, 'Cards nobody has started.'), head('Review', COL.tray, 'Finished by a machine, unread by you. "?" means you do not know what is in it.', ' tray'),
    head('Done', COL.done, 'Clean, or as clean as it will get.'),
    h('div', { class: 'st-lanes' }, you.el, cloud.el, local.el), ...cards.map((c) => c.el));
  let project = -1;

  return {
    el,
    update(s: StudioSlice, r: Rates, ctx: Ctx): void {
      show(local.el, s.stage === 3);
      setText(you.rate, `${format(r.you)}/s`);
      setText(cloud.rate, s.outage > 0 ? `outage ${Math.ceil(s.outage)} s` : r.declined ? 'card declined' : `${format(r.cloud)}/s`);
      setText(local.rate, s.tripped > 0 ? 'dark' : `${format(r.local)}/s`);
      seats.forEach((e, i) => show(e, i < r.seats));
      setText(more, r.seats > MAX_SEATS ? `+${r.seats - MAX_SEATS}` : '');
      const price = ctx.cost('studio.seat');
      show(hire, s.stage === 2 || r.seats < C.seat.capL3);
      setText(hire, `+ seat $${format(price)}`);
      setAttr(hire, 'data-tip', `Rents one more seat: ${format(C.seat.work * C.seat.genWork ** generation(s, ctx))} work/s at $${C.seat.price} per unit of work. One pip on Direct keeps ${C.seat.perPip} seats on brief.`);
      hire.toggleAttribute('disabled', !ctx.canBuy('studio.seat'));
      setAttr(cloud.el, 'data-state', r.cloud <= 0 ? 'off' : r.directed ? 'on' : 'wild');
      cloud.el.style.setProperty('--pace', `${Math.max(0.25, 1.4 * 0.85 ** generation(s, ctx) * (r.directed ? 1 : 0.4)).toFixed(2)}s`);

      const p = s.project;
      const jump = p !== null && p.id !== project;
      if (jump) { project = p.id; el.classList.add('fresh'); }
      const lanes = s.stage === 3 ? 3 : 2;
      const laneH = (100 - 2) / lanes;
      const room = [Math.max(1, ctx.pips('studio.hands')), r.seats, 4];
      const alive = [r.you > 0, r.cloud > 0, r.local > 0];
      const spots: { list: number[]; at(i: number, n: number): [number, number] }[] = [
        { list: [], at: (i, n) => { const half = Math.ceil(n / 2); return [COL.backlog + (i % 2) * (CARD_W + 0.4), stack(Math.floor(i / 2), half)]; } },
        ...[YOU, CLOUD, LOCAL].map((pool) => ({
          list: [] as number[],
          at: (i: number): [number, number] => [COL.lanes + (i % 3) * (CARD_W - 0.4), pool * laneH + 6 + Math.floor(i / 3) * Math.min(PITCH, laneH - PITCH - 5)],
        })),
        { list: [], at: (i, n) => [COL.tray, stack(i, n)] },
        { list: [], at: (i, n) => [COL.done, stack(i, n)] },
      ];
      p?.cards.forEach((c, i) => spots[spotOf(c, room, alive)]!.list.push(i));
      for (const spot of spots) {
        spot.list.forEach((i, k) => {
          const [x, y] = spot.at(k, spot.list.length);
          const st = cards[i]!.el.style;
          st.setProperty('--x', x.toFixed(2));
          st.setProperty('--y', y.toFixed(2));
          st.zIndex = String(10 + k);
        });
      }
      cards.forEach((e, i) => {
        const c = p?.cards[i];
        show(e.el, c !== undefined);
        if (!c) return;
        const machine = c.by[CLOUD] + c.by[LOCAL] > 0;
        setText(e.glyph, CARD_GLYPHS[c.type]!);
        setText(e.name, CARD_NAMES[c.type]!);
        setText(e.badge, !machine ? '' : !c.seen ? '?' : c.slop > 0.05 ? format(c.slop) : '✓');
        setAttr(e.el, 'data-badge', !machine ? null : !c.seen ? 'unknown' : c.slop > 0.05 ? 'slop' : 'clean');
        setAttr(e.el, 'data-pin', p!.pin === i ? '1' : null);
        setAttr(e.el, 'data-type', String(c.type));
        setAttr(e.el, 'data-tip', !machine ? `${CARD_NAMES[c.type]}: ${format(c.work)} work.`
          : c.seen ? `${CARD_NAMES[c.type]}: ${format(c.slop)} slop left. Click to review this one next.`
            : `${CARD_NAMES[c.type]}: unread. Probably about ${format(c.exp)} slop, give or take half. Click to review this one next.`);
        e.fill.style.transform = `scaleX(${(1 - cardLeft(c) / c.work).toFixed(3)})`;
      });
      if (jump) {
        void el.offsetWidth;
        el.classList.remove('fresh');
      }
    },
  };

  /** 0 backlog, 1-3 pool lanes, 4 tray, 5 done. */
  function spotOf(c: Card, room: number[], alive: boolean[]): number {
    if (cardLeft(c) <= 1e-9 * c.work + 1e-9) return c.by[CLOUD] + c.by[LOCAL] > 0 && (!c.seen || c.slop > 0.05) ? 4 : 5;
    const pool = c.todo.indexOf(Math.max(...c.todo));
    if (!alive[pool] || room[pool]! <= 0) return 0;
    room[pool]!--;
    return pool + 1;
  }
}
