import type { Bary, Ctx, Frame, UiApi, View } from '../../core/types.ts';
import { STUDIO as C } from '../../config/studio.ts';
import { format, formatTime, percent } from '../../core/format.ts';
import { mixBary } from '../../core/math.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { createTernaryPad, type TernaryPad } from '../../ui/ternary.ts';
import { createProgressBar } from '../../ui/widgets.ts';
import { createBoard } from './board.ts';
import {
  CLOUD, LOCAL, SPARK, assess, buildRate, cardLeft, cloudCost, estimateSeconds, floodFactor, floodT, floodX, lifeFlood, formatChoices, launchValue, noiseOf, overheadOf, rates,
  rigCount, scopeOf, tailTau, tailsLeft, type Quality, type Rates, type Stage, type StudioSlice,
} from './model.ts';
import { payout } from './payout.ts';
import { createPortrait } from './portrait.ts';
import { createRack } from './rackView.ts';
import { advertOut, graceLeft, isSaving } from './sim.ts';
import { createTail } from './tail.ts';
import { CARD_NAMES, MONTAGE, PITCHES, formatName } from './text.ts';

const LISTINGS = [
  ['const player = { x: 0, y: 0, hope: 3 };', 'const door = { open: false, reason: null };', '', 'function update(dt) {', '  player.x += input.x * SPEED * dt;',
    '  if (touches(player, door)) knock(door);', '  // the door is the hard part', '  if (door.open) nextRoom();', '}', '', 'function knock(door) {', '  door.reason ??= think();',
    '  door.open = chance(0.5); // fair', '}', '', 'loop(update);'],
  ['// TODO: decide what the game is about', 'const fish = spawn("fish", 12);', 'const pond = shape("roughly round");', '', 'function cast(line) {', '  const f = nearest(fish, line.end);',
    '  if (!f) return wait();', '  f.mood -= 1;', '  if (f.mood < 0) return caught(f);', '  say("It considers you.");', '}', '', 'function wait() {', '  // this is most of it', '  time.pass();', '}'],
  ['const jump = 7.2; // do not touch', 'const gravity = 21; // or this', '', 'scene("kitchen", () => {', '  add(kettle, at(4, 2));', '  add(window, at(6, 1), weather());',
    '  kettle.onBoil(() => {', '    shake(0.1);', '    unlock("tea");', '  });', '});', '', 'scene("ending", () => {', '  add(kitchen, sameAs(before));', '  add(you, slightly(taller));', '});'],
];

function moneyText(x: number): string { return `${x < 0 ? '-' : ''}$${format(Math.abs(x))}`; }

export function mount(root: HTMLElement, api: UiApi): View<StudioSlice> {
  // ---- Project header, shared by all stages ----
  const name = h('span', { class: 'serif st-name' }), kind = h('span', { class: 'dim' });
  const flag = h('span', { class: 'st-flag' });
  const creepBtn = h('button', { class: 'st-creep', type: 'button', onclick: () => api.dispatch('creep'),
    tip: `Turns this Jam into a Small: ${scopeOf(1)} work, and worth about five times as much. This is how it starts.` }, 'Add a feature');
  const progress = createProgressBar();
  const qText = h('span', { class: 'num' });
  const qBand = h('i', { class: 'st-q-band' }), qTick = h('i', { class: 'st-q-tick' });
  const qBox = h('div', { class: 'st-q' }, h('div', { class: 'row' }, h('span', { class: 'dim' }, 'Quality'), qText), h('div', { class: 'st-q-track' }, qBand, qTick));
  const shipBtn = h('button', { class: 'primary st-ship', type: 'button', onclick: () => api.dispatch('ship') });
  const status = h('p', { class: 'dim st-status' });
  const current = h('div', { class: 'st-current' }, h('div', { class: 'st-title' }, name, kind, flag, creepBtn), progress.el, qBox, shipBtn);

  // ---- Format picker ----
  const choices = Array.from({ length: 3 }, () => {
    const label = h('b'), detail = h('span', { class: 'dim num' });
    const el = h('button', { class: 'st-format', type: 'button', onclick: () => api.dispatch('start', Number(el.dataset.k)) }, label, detail);
    return { el, label, detail };
  });
  const pickTitle = h('span', { class: 'serif' });
  const picker = h('div', { class: 'st-picker' }, pickTitle, ...choices.map((c) => c.el));

  // ---- Layer 1: the editor ----
  const lines = Array.from({ length: 16 }, () => h('div', { class: 'st-line' }));
  const editor = h('div', { class: 'st-editor', 'aria-hidden': 'true' }, ...lines);
  const setHold = (on: boolean) => api.dispatch('hold', on);
  let held = false;
  const release = () => { if (held) { held = false; setHold(false); } };
  window.addEventListener('blur', release);
  // A save made while the button was held down.
  if ((api.state().slices.studio as StudioSlice | undefined)?.typing) setHold(false);
  const typeWord = h('b'), typeHint = h('span', { class: 'dim' });
  const typeBtn = h('button', {
    class: 'st-type', type: 'button', tip: `+1 work, up to ${C.desk.typePerSecond} per second. Hold it down; nobody is counting clicks.`,
    onpointerdown: (e: PointerEvent) => { held = true; typeBtn.setPointerCapture(e.pointerId); api.dispatch('type'); setHold(true); },
    onlostpointercapture: release,
    onkeydown: (e: KeyboardEvent) => {
      if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return;
      e.preventDefault();
      held = true;
      api.dispatch('type');
      setHold(true);
    },
    onkeyup: release, onpointercancel: release, onblur: release,
    oncontextmenu: (e: Event) => e.preventDefault(),
  }, typeWord, typeHint);
  const desk = h('div', { class: 'st-desk' }, editor, typeBtn);
  const portrait = createPortrait();

  const advert = h('button', { class: 'st-advert', type: 'button', onclick: () => api.dispatch('subscribe') },
    h('small', {}, 'Advertisement'), h('strong', {}, 'Ship faster.'), h('span', {}, 'First month free.'), h('em', {}, 'Subscribe'));

  // ---- Layers 2 and 3 ----
  const board = createBoard(api);
  const rack = createRack(api);
  const chair = h('button', { class: 'primary', type: 'button', onclick: () => api.dispatch('sellChair') });
  const brokeText = h('span', { class: 'serif' });
  const broke = h('div', { class: 'st-broke', role: 'alert' }, brokeText, chair);

  const tailBox = h('div', { class: 'st-tail' });
  const curtainCode = h('div', { class: 'st-line cursor num', 'aria-hidden': 'true' });
  const curtainText = h('p', { class: 'serif' }), curtainBar = createProgressBar();
  const curtain = h('div', { class: 'st-curtain', onclick: () => api.dispatch('skipMontage') }, curtainCode, curtainText, curtainBar.el);

  // ---- What kind of studio is it this time? ----
  const pitchCards = Array.from({ length: C.offer.count }, () => {
    const glyph = h('span', { class: 'st-pitch-glyph' }), title = h('b'), blurb = h('span', { class: 'serif' }), rule = h('span', { class: 'num' });
    const el = h('button', { class: 'st-pitch', type: 'button', onclick: () => api.dispatch('pitch', el.dataset.id) }, glyph, title, blurb, rule);
    return { el, glyph, title, blurb, rule };
  });
  const pitchBar = createProgressBar();
  const pitchBox = h('div', { class: 'st-curtain st-offer' }, h('p', { class: 'serif' }, 'What kind of studio is it this time?'),
    h('div', { class: 'st-pitches' }, ...pitchCards.map((c) => c.el)), pitchBar.el);
  const wrap = h('div', { class: 'st' }, h('div', { class: 'st-head' }, current, picker, status), desk, board.el, rack.el, portrait.el, tailBox, advert, broke, curtain, pitchBox);
  root.append(wrap);
  const tail = createTail(tailBox, api);

  // ---- Right column ----
  const books = createBooks(api);
  const prefs = createPrefs(api);
  api.panel.append(books.el, prefs.el);
  let pad: TernaryPad | null = null, padStage = 0, dragged = '';
  const padNote = h('p', { class: 'dim st-pad-note' });
  function buildPad(stage: Stage): void {
    pad?.destroy();
    padStage = stage;
    pad = stage === 1 ? createTernaryPad({ corners: ['You'], mode: 'dot', pucks: [{ id: 'you', label: 'It is only you.' }] })
      : stage === 2 ? createTernaryPad({
        corners: ['You', 'Cloud'], mode: 'segment', pucks: [{ id: 'all', label: 'Share of the work the seats may take. The last tenth is Spark.' }],
        onChange: (_id, w) => api.dispatch('segment', w[1]),
      })
        : createTernaryPad({
          corners: ['You', 'Cloud', 'Local'], mode: 'triangle',
          pucks: [
            { id: '0', label: 'Systems. Local slop x1.2, cloud x0.8.', color: 'var(--c2)', shape: 'square' },
            { id: '1', label: 'Content. Local slop x0.8, cloud x1.', color: 'var(--c3)', shape: 'circle' },
            { id: '2', label: 'Art. Local slop x1, cloud x1.2.', color: 'var(--c4)', shape: 'diamond' },
            { id: '3', label: 'Spark. Only what you make yourself counts.', color: 'var(--c1)', shape: 'triangle' },
          ],
          onChange: (id, w) => api.dispatch('puck', { type: Number(id), w }),
          onGrab: (id) => { dragged = id; }, onRelease: () => { dragged = ''; },
        });
    api.instrument.prepend(pad.el);
  }
  api.instrument.append(padNote);

  function renderHeader(s: StudioSlice, r: Rates, ctx: Ctx): void {
    const p = s.project;
    show(current, p !== null);
    show(picker, p === null && s.montage <= 0);
    setAttr(wrap, 'data-hint', hintOf(s, r, ctx));
    if (!p) {
      setText(pickTitle, 'And next?');
      const ks = formatChoices(s, ctx, r);
      choices.forEach((c, i) => {
        const k = ks[i];
        show(c.el, k !== undefined);
        if (k === undefined) return;
        const S = scopeOf(k), secs = s.stage === 1 ? S / (C.desk.typePerSecond + buildRate(ctx)) : estimateSeconds(s, ctx, S, r), bill = cloudCost(s, S);
        setAttr(c.el, 'data-k', String(k));
        setText(c.label, formatName(k));
        setText(c.detail, `${format(S)} work, ${secs > 900 ? 'and nobody working' : `about ${formatTime(secs)}`}${bill > 0 ? `, $${format(bill)}` : ''}`);
        setAttr(c.el, 'data-tip', `Would earn about $${format(launchValue(s, ctx, S, 0.8))} at 80% quality${bill > s.cash ? '. You cannot pay for all of it yet' : ''}.`);
      });
      setText(status, s.stage === 1 ? 'Bigger games earn more for each hour. They also have more hours in them.' : r.seats === 0 ? 'Add a seat in the Cloud lane below. It takes tickets by itself, at $1 per unit of work.'
        : !r.directed ? `The seats have no idea what the game is. A pip on Direct tells three of them, and keeps them from guessing.${ctx.freePips > 0 ? '' : ' Right-click another post to free one.'}`
        : r.you + r.cloud + r.local <= 0 ? 'Nobody is working. Put a pip on Hands.' : '');
      return;
    }
    const a = assess(p, s.stage, noiseOf(ctx));
    setText(name, p.name);
    setText(kind, `${formatName(p.k)}, ${format(p.S)} work`);
    const flags = [
      s.festival > 0 ? `Festival: ship at ${percent(C.events.festival.q)} within ${Math.ceil(s.festival)} s` : '',
      s.boost > 1 ? `Launch x${s.boost}: ${s.boostWhy}` : '', p.deal < 1 ? `Publisher keeps ${percent(1 - p.deal)}` : '',
      s.pitch && s.boost === 1 && s.festival <= 0 && p.deal === 1 ? PITCHES[s.pitch]!.name : ''].filter(Boolean);
    setText(flag, flags.join(' · '));
    show(flag, flags.length > 0);
    setAttr(flag, 'data-tip', s.pitch ? `This studio is ${PITCHES[s.pitch]!.name}. ${PITCHES[s.pitch]!.rule}` : null);
    show(creepBtn, s.stage === 1 && s.shipped === 0 && p.k === 0 && a.progress > 0.25);
    progress.set(a.progress, a.ready ? 'ready' : percent(a.progress));
    setText(qText, a.hi - a.lo > 0.005 ? `${percent(a.lo)} to ${percent(a.hi)}` : percent(a.q));
    qBand.style.left = `${a.lo * 100}%`;
    qBand.style.width = `${Math.max(0.5, (a.hi - a.lo) * 100)}%`;
    qTick.style.left = `${a.q * 100}%`;
    setAttr(qBox, 'data-tip', s.stage === 1 ? `Quality = 1 - rough edges / scope. ${format(p.rough)} rough edges left. Earnings follow quality squared, and reputation follows it too.`
      : `Quality = (1 - slop / scope) x Spark. Spark is x${a.spark.toFixed(2)}; it reaches x1 when you make all of it by hand. The band is what you have not read.`);
    shipBtn.toggleAttribute('disabled', !a.ready);
    const v = launchValue(s, ctx, p.S, a.q) * s.boost * p.deal * (s.festival > 0 && a.q >= C.events.festival.q ? C.events.festival.boost : 1);
    setText(shipBtn, a.ready ? `Ship for about $${format(v)}` : 'Ship');
    setAttr(shipBtn, 'data-tip', `$ = 2 x scope^1.15 x quality² x reputation${s.stage > 1 ? ' x flood x taste' : ''}, paid out over the next minutes.`);
    setText(status, statusLine(s, r, ctx, a));
  }

  function renderDesk(s: StudioSlice): void {
    const p = s.project;
    const listing = LISTINGS[(p?.id ?? 0) % LISTINGS.length]!;
    const total = listing.reduce((x, l) => x + l.length + 1, 0);
    let left = p ? Math.round((p.done / p.S) * total) : 0;
    const rough = p ? p.rough / p.S / C.desk.roughness : 0;
    let cursor = false;
    lines.forEach((el, i) => {
      const text = listing[i] ?? '';
      const shown = text.slice(0, Math.max(0, left));
      const here = !cursor && left <= text.length;
      if (here) cursor = true;
      setText(el, shown);
      el.classList.toggle('cursor', here);
      el.classList.toggle('rough', shown.trim().length > 0 && ((i * 7) % 16) / 16 < rough);
      left -= text.length + 1;
    });
    // Not `disabled`: that would end a hold when a game is finished, and the next one would get nothing.
    setAttr(typeBtn, 'aria-disabled', !p || p.done >= p.S ? 'true' : null);
    setText(typeWord, 'Type');
    setText(typeHint, !p ? 'pick a game first' : p.done >= p.S ? 'nothing left to type' : s.typing ? `+${C.desk.typePerSecond} work/s` : 'hold it down');
  }

  return {
    render(s: StudioSlice, frame: Frame): void {
      const ctx = api.ctx();
      const r = rates(s, ctx);
      setAttr(wrap, 'data-stage', String(s.stage));
      if (padStage !== s.stage) buildPad(s.stage);
      renderHeader(s, r, ctx);
      show(desk, s.stage === 1);
      show(board.el, s.stage > 1);
      show(rack.el, s.stage === 3);
      const portrayed = s.stage < 3 && !api.readOnly;
      show(portrait.el, portrayed);
      if (portrayed) portrait.update(s, ctx, frame, api.reducedMotion());
      show(tailBox, s.stage > 1 || s.shipped > 0);
      if (s.stage === 1) renderDesk(s);
      else board.update(s, r, ctx);
      if (s.stage === 3) rack.update(s, r, ctx, frame.now, frame.dt);
      show(advert, advertOut(s, ctx));

      if (s.stage === 1) {
        pad!.update({ weights: { you: [1, 0, 0] } });
        setText(padNote, 'Everything is made here.');
      } else if (s.stage === 2) {
        pad!.update({ weights: { all: [1 - s.seg, s.seg, 0] }, readOnly: api.readOnly });
        setText(padNote, s.seg <= 0.01 ? 'The seats idle.' : s.seg > 0.905 ? `Seats take ${percent(s.seg)}, some of the Spark included.`
          : `Seats may take ${percent(s.seg)} of the work. Spark is yours.`);
      } else {
        const shadows = ctx.owned('studio.balancer') ? Object.fromEntries(s.pref.map((w, i) => [i, w])) : {};
        pad!.update({ weights: fanOut(s.pucks, dragged), shadows, readOnly: api.readOnly });
        setText(padNote, 'Who makes what: ■ Systems, ● Content, ◆ Art, ▲ Spark.');
      }

      const folding = s.stage > 1 && s.cash < 0 && s.closing <= 0;
      show(broke, folding);
      if (folding) {
        setText(brokeText, `The account is empty. The studio folds in ${Math.max(0, Math.ceil(graceLeft(s, ctx)))} s.`);
        show(chair, !s.chair);
        setText(chair, `Sell the Chair for $${format(C.chairSeconds * s.peak)}`);
        setAttr(chair, 'data-tip', 'Once per run. You will work standing up: one Hands pip stops counting until the next run.');
      }
      show(curtain, s.montage > 0 || s.closing > 0);
      show(curtainBar.el, s.closing > 0);
      show(curtainCode, s.montage > 0);
      show(pitchBox, s.offer !== null && s.montage <= 0);
      if (s.offer) {
        pitchCards.forEach((c, i) => {
          const pitch = PITCHES[s.offer![i] ?? ''];
          show(c.el, pitch !== undefined);
          if (!pitch) return;
          setAttr(c.el, 'data-id', s.offer![i]!);
          setText(c.glyph, pitch.glyph);
          setText(c.title, pitch.name);
          setText(c.blurb, pitch.blurb);
          setText(c.rule, pitch.rule);
        });
        pitchBar.set(s.offerLeft / C.offer.seconds, s.offerLeft < 10 ? `the first one, in ${Math.ceil(s.offerLeft)} s` : '');
      }
      if (s.montage > 0) {
        const at = C.montage - s.montage, code = LISTINGS[Math.floor(at) % LISTINGS.length]!.filter((l) => l);
        const line = code[Math.floor((at % 1) * code.length)]!;
        setText(curtainCode, line.slice(0, 4 + Math.floor((((at % 1) * code.length) % 1) * line.length)));
        setText(curtainText, MONTAGE[Math.min(MONTAGE.length - 1, Math.floor(at))]!);
      }
      else if (s.closing > 0) {
        setText(curtainText, 'It is downloading. It is very small. You could teach it things.');
        curtainBar.set(1 - s.closing / C.closing);
      }

      books.update(s, r, ctx);
      prefs.update(s, ctx);
      tail.render(s, Math.min(0.1, frame.dt));
    },
    destroy() {
      window.removeEventListener('blur', release);
      portrait.destroy();
      tail.destroy();
      rack.destroy();
      pad?.destroy();
      root.replaceChildren();
    },
  };
}

/** Draws pucks that share a corner side by side. The one being dragged stays under the pointer. */
function fanOut(pucks: readonly Bary[], dragged: string): Record<string, Bary> {
  const out: Record<string, Bary> = {};
  pucks.forEach((w, i) => {
    const crowd = pucks.slice(0, i).filter((v) => Math.abs(v[0] - w[0]) + Math.abs(v[1] - w[1]) + Math.abs(v[2] - w[2]) < 0.12).length;
    if (crowd === 0 || String(i) === dragged) { out[i] = w; return; }
    const home = w.indexOf(Math.max(...w)), to: Bary = [0, 0, 0];
    to[(home + crowd) % 3] = 1;
    out[i] = mixBary(w, to, 0.13);
  });
  return out;
}

/** The control that would help most right now; CSS makes it pulse. */
function hintOf(s: StudioSlice, r: Rates, ctx: Ctx): string | null {
  const p = s.project;
  if (s.stage === 1) {
    if (s.shipped > 1) return null;
    if (!p) return 'pick';
    if (p.done >= p.S) return 'ship';
    if (!s.typing && p.done < 1) return 'type';
    return ctx.freePips > 0 && p.done > 6 ? (ctx.pips('studio.build') < 1 ? 'build' : 'polish') : null;
  }
  if (r.seats === 0 && s.cash > 0) return 'seat';
  if (ctx.freePips > 0) return !r.directed ? 'direct' : ctx.pips('studio.hands') < 1 ? 'hands' : ctx.pips('studio.review') < 1 ? 'review' : null;
  return null;
}

/** One sentence about whatever is holding the project up. */
function statusLine(s: StudioSlice, r: Rates, ctx: Ctx, a: Quality): string {
  const p = s.project!;
  if (s.stage > 1 && s.runway !== null && s.runway < 60 && floodX(s, ctx) > 1) {
    return `The costs have caught up with the income. They always do. You will leave with ${payout(s)} Lessons, and the next studio starts with them.`;
  }
  if (s.stage === 1) {
    if (a.ready) return p.rough > 0.5 ? 'It works. Ship it, or polish out the last rough edges first.' : 'There is nothing left to fix. Ship it.';
    if (s.shipped > 0) return ctx.freePips > 0 ? 'You have attention to spare. Click Build or Polish.' : '';
    if (p.done < 1 && !s.typing) return 'It is your first game. Hold Type.';
    if (ctx.freePips > 0 && p.done > 6) return ctx.pips('studio.build') < 1 ? 'Or let your attention do it while your hands rest.' : 'Underlined code is rough. A pip on Polish smooths it out. Right-click takes a pip back.';
    return '';
  }
  if (!a.ready) {
    if (s.tripped > C.breaker.hold) return 'The rigs are dark. Somebody has to walk over to the breaker.';
    const stuck = [0, 1, 2].find((t) => p.cards.some((c) => c.type === t && c.todo[2] > 0.001) && r.local <= 0);
    if (stuck !== undefined) return `${CARD_NAMES[stuck]} is waiting for rigs that are not there. Move its puck, or add a rig in Work mode.`;
    if (p.cards.some((c) => c.type !== SPARK && c.todo[CLOUD] > 0.001) && r.cloud <= 0) {
      return s.outage > 0 ? 'The provider is down. Your hands work at double speed.' : r.declined ? (r.you > 0 ? 'The seats want paying.' : 'The seats want paying. A pip on Hands works for nothing.') : 'No seats. Buy one, or put pips on Hands.';
    }
    const waiting = (pool: number) => p.cards.some((c) => c.type !== SPARK && c.todo[pool]! > 0.001);
    if (r.local > 0 && !waiting(LOCAL) && waiting(CLOUD)) return 'The garage has nothing to do. Pull a puck toward Local.';
    if (s.stage === 3 && r.cloud > 0 && waiting(LOCAL) && !waiting(CLOUD)) return 'The seats have nothing to do. Pull a puck toward Cloud.';
    if (!r.directed) {
      return ctx.pips('studio.direct') === 0 ? `Nobody has told the seats what the game is, so they are x${C.seat.penalty} sloppier. One pip on Direct briefs ${C.seat.perPip} of them.${ctx.freePips > 0 ? '' : ' Right-click another post to free one.'}`
        : `${r.seats} seats, and only ${C.seat.perPip * ctx.pips('studio.direct')} told what the game is. All of them are x${C.seat.penalty} sloppier until there is a pip on Direct for every ${C.seat.perPip}.`;
    }
    if (s.stage === 3 && r.lint === 0 && rigCount(s) > 2 && r.local * r.localSlop > r.review) return 'The rigs make more slop than you can read. Paint one or two of them with Lint.';
    return '';
  }
  const spark = p.cards[p.cards.length - 1]!;
  if (cardLeft(spark) > 0.01 * spark.work) return r.you > 0 ? 'It could ship now. The Spark is not finished.' : 'It could ship now, without its Spark. Nobody is on Hands.';
  if (a.unseen > 0.2) return `It could ship now. You have not read ${percent(a.unseen)} of it.`;
  return 'It is ready.';
}

const lifeNote = (ctx: Ctx) => (Math.abs(lifeFlood(ctx) - 1) > 0.01 ? `Your lifespan makes that time x${lifeFlood(ctx).toFixed(2)}. ` : '');

function createBooks(api: UiApi) {
  const keys = ['Income', 'Overhead', 'Cloud', 'Power', 'Net', 'Flood', 'Reputation', 'Lessons'] as const;
  const rows = keys.map((k) => {
    const v = h('span', { class: 'num' });
    return { k, v, el: h('div', { class: 'row' }, h('span', { class: 'dim' }, k), v) };
  });
  const el = h('div', { class: 'st-books' }, ...rows.map((r) => r.el));
  return {
    el,
    update(s: StudioSlice, _r: Rates, _ctx: Ctx): void {
      const ctx = api.ctx();
      const x = floodX(s, ctx), over = overheadOf(s, x), tau = tailTau(s), income = tailsLeft(s) / tau;
      const text: Record<(typeof keys)[number], [string, string, boolean]> = {
        Income: [`+$${format(income)}/s`, `Each game pays 1/${tau} of what it still owes every second.`, true],
        Overhead: [`-$${format(over)}/s`, s.stage === 1 ? 'Rent.' : `Costs follow your best month: ${C.flood.overhead} x peak income ($${format(s.peak)}/s) x (time / ${format(floodT(s, ctx))} s)².`, over > 0],
        Cloud: [`-$${format(s.flow.cloud)}/s`, '$1 per unit of cloud work.', s.stage > 1],
        Power: [`-$${format(s.flow.power)}/s`, `$${C.local.electricity} per unit of power per second.`, s.stage === 3],
        Net: [`${moneyText(income - over - s.flow.cloud - s.flow.power)}/s`, 'Income, less everything you pay.', s.stage > 1],
        Reputation: [`x${s.rep.toFixed(2)}`, `Multiplies every launch. Each launch moves it ${percent(C.rep.step)} of the way to (quality / ${C.rep.par})², at most ${C.rep.cap}.`, true],
        Flood: [`x${floodFactor(x).toFixed(2)}`, `Multiplies every new launch: 1 / (1 + (time / ${format(floodT(s, ctx))} s)²). ${lifeNote(ctx)}Everyone else has the subscription too.`, s.stage > 1],
        Lessons: [`+${s.stage === 1 ? 0 : payout(s)}`, s.stage === 1 ? '' : `What you would learn if the studio ended now: ${C.lessons.flat} + the square root of (revenue / ${format(C.lessons.div[s.stage])}). Lessons buy things that last. See Lasting and Automate, below.`, s.stage > 1],
      };
      for (const row of rows) {
        const [value, tip, visible] = text[row.k];
        show(row.el, visible);
        setText(row.v, value);
        setAttr(row.el, 'data-tip', tip);
      }
    },
  };
}

/** Settings of the automations that are owned. */
function createPrefs(api: UiApi) {
  const slider = (key: 'minQ' | 'reserve', label: string, tip: string) => {
    const value = h('span', { class: 'num' });
    const input = h('input', { type: 'range', min: 0, max: key === 'minQ' ? 0.95 : 0.9, step: 0.05, 'aria-label': label,
      oninput: () => api.dispatch('pref', { key, value: Number(input.value) }) });
    return { key, value, input, el: h('label', { class: 'st-pref', tip }, h('span', { class: 'row' }, h('span', { class: 'dim' }, label), value), input) };
  };
  const toggle = (key: 'ship' | 'buy' | 'scope' | 'rack', label: string) => {
    const input = h('input', { type: 'checkbox', onchange: () => api.dispatch('pref', { key, value: input.checked }) });
    return { key, input, el: h('label', { class: 'st-check' }, input, ' ', label) };
  };
  const scope = toggle('scope', 'Autoscope'), ship = toggle('ship', 'Ship It'), buy = toggle('buy', 'Purchasing'), rack = toggle('rack', 'Rack Memory');
  const minQ = slider('minQ', 'Ship at quality', `Waits for this quality, but never more than ${C.shipPatience} s.`);
  const reserve = slider('reserve', 'Keep in reserve', 'Share of cash that automatic buyers leave alone.');
  const saving = h('p', { class: 'dim' }, 'Purchasing is saving up.');
  const el = h('div', { class: 'st-prefs' }, h('div', { class: 'st-checks' }, scope.el, ship.el, buy.el, rack.el), minQ.el, reserve.el, saving);
  return {
    el,
    update(s: StudioSlice, ctx: Ctx): void {
      const has = { scope: ctx.owned('studio.scope') > 0, ship: ctx.owned('studio.ship') > 0, buy: ctx.owned('studio.purchasing') > 0,
        rack: s.stage === 3 && ctx.owned('studio.rack') > 0 };
      show(el, has.scope || has.ship || has.buy || has.rack);
      for (const t of [scope, ship, buy, rack]) {
        show(t.el, has[t.key]);
        const on = s.prefs[t.key] !== false;
        if (t.input.checked !== on) t.input.checked = on;
      }
      show(minQ.el, has.ship && s.prefs.ship);
      show(reserve.el, (has.buy && s.prefs.buy) || (has.rack && s.prefs.rack !== false));
      show(saving, has.buy && s.prefs.buy && isSaving(s));
      for (const x of [minQ, reserve]) {
        setText(x.value, percent(s.prefs[x.key]));
        if (document.activeElement !== x.input && Number(x.input.value) !== s.prefs[x.key]) x.input.value = String(s.prefs[x.key]);
      }
    },
  };
}
