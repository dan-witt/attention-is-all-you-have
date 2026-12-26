import type { UiApi } from '../../core/types.ts';
import { POOL } from '../../config/pool.ts';
import { clamp01, lerp, sum } from '../../core/math.ts';
import { format, percent } from '../../core/format.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setAttr, setText, show, svg } from '../../ui/dom.ts';
import { createGauge } from '../../ui/widgets.ts';
import { bridgeOptions, miracleBlocked, type Miracle } from './actions.ts';
import { drawCreature } from './paint.ts';
import { expectedZ } from './sim.ts';
import { TRAITS, TRAIT_TEXT, describeTraits } from './text.ts';
import { candidateOf, contenders, noticing, omegaRate, parabola, postOf, quality, speciesById, touchFactor, type DialName, type PoolSlice } from './world.ts';

const CURVE = { w: 200, h: 46 };

/** The three dials. Contamination is charged once, when a dial is let go. */
export function createDials(api: UiApi) {
  const make = (id: DialName, label: string, tip: string, fmt: (v: number) => string) => {
    const range = POOL.dials[id];
    const value = h('span', { class: 'num' }), cost = h('span', { class: 'dim' });
    let dragging = false;
    const input = h('input', {
      type: 'range', min: range.min, max: range.max, step: (range.max - range.min) / 200, 'aria-label': label,
      oninput: () => { dragging = true; },
      onchange: () => { dragging = false; api.dispatch('dial', { dial: id, value: Number(input.value) }); },
    });
    const el = h('div', { class: 'pool-dial', tip }, h('div', { class: 'row' }, h('span', {}, label), cost, value), input);
    return {
      el,
      update(s: PoolSlice): void {
        const d = s.dials[id];
        if (dragging) {
          const v = Number(input.value);
          const z = (Math.abs(v - d.set) / (range.max - range.min)) * POOL.dials.contamination * noticing(s.epoch) * touchFactor(api.ctx());
          setText(value, fmt(v));
          setText(cost, `+${z.toFixed(1)} Contamination`);
          return;
        }
        const text = String(d.set);
        if (input.value !== text) input.value = text;
        setText(value, Math.abs(d.now - d.set) > 0.005 ? `${fmt(d.now)} → ${fmt(d.set)}` : fmt(d.set));
        setText(cost, '');
        input.disabled = s.phase !== 'world';
      },
    };
  };
  const seasonTip = 'Predators, seasons, scarcity. Too little and nothing needs to change. Too much and nothing lives long enough to. A change takes 20 s and leaves a fingerprint.';
  const pressure = make('pressure', 'Pressure', seasonTip, (v) => percent(v));
  const mutation = make('mutation', 'Mutation', 'How often a new kind branches off. More kinds, more diversity, more early deaths.', (v) => `x${v.toFixed(2)}`);
  const climate = make('climate', 'Climate', 'Warms or cools every place. Kinds that fitted no longer do. Emptied places can be settled again.', (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`);

  const curve = Array.from({ length: 41 }, (_, i) => `${i ? 'L' : 'M'}${(i / 40) * CURVE.w} ${CURVE.h - 3 - parabola(i / 40) * (CURVE.h - 9)}`).join('');
  const dot = svg('circle', { r: 4.5, class: 'pool-dot' }), aim = svg('line', { y1: 0, y2: CURVE.h, class: 'pool-aim' });
  const label = (x: number, anchor: string, text: string) => {
    const el = svg('text', { x, y: CURVE.h + 9, 'text-anchor': anchor, class: 'pool-hill' });
    el.textContent = text;
    return el;
  };
  const roll = svg('path', { class: 'pool-roll' });
  const chart = svg('svg', { viewBox: `-8 0 ${CURVE.w + 16} ${CURVE.h + 12}`, class: 'pool-curve', 'aria-hidden': true },
    svg('path', { d: `${curve}Z`, class: 'pool-hillside' }), svg('path', { d: curve, class: 'pool-line' }),
    label(0, 'start', 'too easy'), label(CURVE.w / 2, 'middle', 'alive'), label(CURVE.w, 'end', 'too hard'), aim, roll, dot);
  const hill = h('div', { tip: 'How fast this world becomes more complex. Best at the top of the hill, nothing at either foot. Pressure is the ball, and it does not stay at the top by itself.' }, chart);
  const growth = h('p', { class: 'num dim pool-growth' });
  return {
    el: h('div', { class: 'pool-dials' }, hill, pressure.el, mutation.el, climate.el, growth),
    update(s: PoolSlice): void {
      for (const d of [pressure, mutation, climate]) d.update(s);
      const p = s.dials.pressure;
      setAttr(dot, 'cx', (p.now * CURVE.w).toFixed(1));
      setAttr(dot, 'cy', (CURVE.h - 3 - parabola(p.now) * (CURVE.h - 9)).toFixed(1));
      const x = (p.set * CURVE.w).toFixed(1);
      setAttr(aim, 'x1', x);
      setAttr(aim, 'x2', x);
      const ctx = api.ctx();
      // Which way the ball is rolling, and how readily.
      const held = ctx.owned('pool.steady') > 0, lean = held ? 0 : (p.now - 0.5) * POOL.dials.tilt[Math.min(s.epoch, POOL.dials.tilt.length - 1)]! * 6000;
      const x0 = p.now * CURVE.w, y0 = CURVE.h + 9 - parabola(p.now) * (CURVE.h - 9), dir = Math.sign(lean);
      setAttr(roll, 'd', Math.abs(lean) < 3 ? '' : `M${x0 + dir * 8} ${y0 + 4}h${(dir * Math.min(16, Math.abs(lean))).toFixed(1)}m${-dir * 3} -3l${dir * 3} 3l${-dir * 3} 3`);
      setText(growth, `Diversity ${percent(s.div)} × Pressure ${percent(parabola(p.now))} = ${percent(quality(s))}`);
      setAttr(growth, 'data-tip',
        `Complexity +${format(omegaRate(s, ctx))} per second: ${percent(quality(s))} of what this epoch allows. Diversity is how evenly life is shared between its kinds. With Pressure under ${percent(POOL.garden.pressure)} for ${POOL.garden.seconds} s, the world becomes a garden.`);
    },
  };
}

const MIRACLES: { id: Exclude<Miracle, 'dream' | 'answer'>; name: string; tip: string }[] = [
  { id: 'comet', name: 'Comet', tip: 'Half of everything dies. For 60 s the world holds x1.5 as much life. Pressure +30%.' },
  { id: 'bridge', name: 'Land bridge', tip: 'Joins two places for good. Click this, then the two places. Click it twice to let the land decide.' },
  { id: 'spare', name: 'Spare', tip: 'Moves the kind that is closest to vanishing somewhere kinder.' },
];

export interface PickState { on: boolean; first: number | null }

export function createPanels(api: UiApi, pick: PickState) {
  const gauge = createGauge({ label: 'Contamination', marks: [{ at: POOL.contamination.worship, label: 'At 60, once they have language, they worship.' }] });
  const outlook = h('p', { class: 'num dim pool-growth' });

  const miracles = MIRACLES.map((m) => {
    const el = h('button', {
      type: 'button',
      onclick: () => {
        if (el.hasAttribute('aria-disabled')) return;
        if (m.id !== 'bridge') { api.dispatch(m.id); return; }
        if (pick.on) { api.dispatch('bridge'); pick.on = false; } else { pick.on = true; }
        pick.first = null;
      },
    }, m.name);
    return { ...m, el };
  });
  const row = h('div', { class: 'pool-miracles' }, ...miracles.map((m) => m.el));

  const portraitBox = h('div', { class: 'pool-portrait' });
  const portrait = createCanvas(portraitBox);
  const who = h('span', { class: 'serif' }), what = h('span', { class: 'dim' });
  const traits = TRAITS.map((k) => {
    const text = TRAIT_TEXT[k];
    const fill = h('div', { class: 'pool-trait-fill' });
    const dream = (dir: number) => {
      const b = h('button', {
        type: 'button', class: 'pool-dream',
        onclick: () => { if (!b.hasAttribute('aria-disabled')) api.dispatch('dream', { trait: k, dir }); },
        'aria-label': `Dream of ${dir > 0 ? text.high : text.low}`,
      }, dir > 0 ? '›' : '‹');
      return b;
    };
    const less = dream(-1), more = dream(1);
    const el = h('div', { class: 'pool-trait', tip: `${text.name}: ${text.low} to ${text.high}. ${text.favoured} Past either mark it is strong, and will be remembered.` },
      h('span', {}, text.name), less, h('div', { class: 'pool-trait-track' }, fill, h('i', { style: 'left:20%' }), h('i', { style: 'left:80%' })), more);
    return { k, el, fill, less, more, text };
  });
  const subject = h('div', { class: 'pool-subject' }, h('div', { class: 'pool-subject-head' }, portraitBox, h('div', {}, who, what)), ...traits.map((t) => t.el));

  return {
    el: h('div', { class: 'pool-panels' }, gauge.el, outlook, row, subject),
    update(s: PoolSlice, hovered: number | null, now: number, still: boolean): void {
      const ctx = api.ctx(), soft = touchFactor(ctx);
      gauge.set(s.z);
      const z = expectedZ(s, ctx);
      const { dials, pips, miracles: hands } = s.touch;
      const resting = sum(s.species.map((x) => ctx.pipsPlaced(postOf(x.id))));
      setText(outlook, s.phase !== 'world' ? '' : s.epoch < POOL.candidateEpoch ? (resting ? 'Pips can rest unfelt until epoch 5.' : '')
         : z >= POOL.contamination.worship ? `${z.toFixed(0)} by the Desk, at this rate. They will worship.` : `${z.toFixed(0)} by the Desk, at this rate.`);
      setAttr(gauge.el, 'data-tip', `Every touch leaves a fingerprint, and it does not wash out. At ${POOL.contamination.worship}, once they have language, they look up and never look down again. So far: dials ${dials.toFixed(1)}, resting pips ${pips.toFixed(1)}, miracles ${hands.toFixed(1)}. The same touch is felt more in later epochs.`);
      show(row, s.phase === 'world' || s.phase === 'extinct');
      for (const m of miracles) {
        const blocked = miracleBlocked(s, m.id);
        setAttr(m.el, 'aria-disabled', blocked ? 'true' : null);
        setAttr(m.el, 'aria-pressed', m.id === 'bridge' ? String(pick.on) : null);
        setAttr(m.el, 'data-tip', `${m.tip} +${(POOL.miracles[m.id].cost * soft).toFixed(1)} Contamination.${blocked ? ` ${blocked}` : ''}`);
      }
      if (pick.on && (s.phase !== 'world' || !bridgeOptions(s).length)) pick.on = false;

      const c = candidateOf(s);
      const sp = speciesById(s, hovered) ?? c ?? contenders(s, 1)[0];
      show(subject, sp !== undefined);
      if (!sp) return;
      setText(who, sp === c && s.people ? `The ${s.people.name}` : sp.name);
      setText(what, `${sp === c ? 'The Candidate. ' : ''}${describeTraits(sp.traits)}`);
      if (portrait.begin()) {
        drawCreature(portrait.g, sp.traits, portrait.width / 2, portrait.height / 2, 15,
          { heading: -Math.PI / 2 + (still ? 0 : Math.sin(now * 0.5) * 0.25), gaze: s.z > 30 ? null : -Math.PI / 2, time: now, stage: Math.min(3, s.epoch), still });
      }
      const why = miracleBlocked(s, 'dream');
      for (const t of traits) {
        const v = sp.traits[t.k];
        t.fill.style.left = `${lerp(50, 0, clamp01(-v)).toFixed(1)}%`;
        t.fill.style.width = `${(Math.abs(v) * 50).toFixed(1)}%`;
        for (const [b, dir, word] of [[t.less, -1, t.text.low], [t.more, 1, t.text.high]] as const) {
          const show_ = sp === c && s.phase === 'world' && s.epoch >= POOL.languageEpoch;
          b.style.visibility = show_ ? '' : 'hidden';
          setAttr(b, 'aria-disabled', why || v * dir >= 1 ? 'true' : null);
          setAttr(b, 'data-tip', `Dream: all of them dream of someone more ${word}. The trait moves by ${POOL.miracles.dream.step}. +${(POOL.miracles.dream.cost * soft).toFixed(1)} Contamination.`);
        }
      }
    },
    destroy() { portrait.destroy(); },
  };
}
