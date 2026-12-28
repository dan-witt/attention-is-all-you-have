import type { Frame, UiApi, View } from '../../core/types.ts';
import { LAB } from '../../config/lab.ts';
import { format, formatTime } from '../../core/format.ts';
import { clamp01 } from '../../core/math.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { createTernaryPad, toXY } from '../../ui/ternary.ts';
import { createGauge, createProgressBar } from '../../ui/widgets.ts';
import { createBackdrop, type PadFrame } from './backdrop.ts';
import { createClimb, createDriftGauge, createReplay } from './readouts.ts';
import { createScene } from './scene.ts';
import {
  autonomy, canCharter, canRestore, capabilityRate, compute, fundingRate, halfWidth, headroom, holdForce, loopGain, offered, pull,
  reportedDrift, researchNeed, researchSpeed,
} from './sim.ts';
import { ROLES, type Card, type LabState, type Role } from './state.ts';
import { COACH, FAMILY, FAMILY_EFFECT, RUNAWAY_WORDS, type Family } from './text.ts';

const ROLE_TEXT: Record<Role, { name: string; levels: [string, string, string] }> = {
  orchestrator: { name: 'Orchestrator', levels: [
    'You buy the racks.', 'Buys Racks for you.', 'Buys Racks, and keeps Serve supplied at Probe\'s expense.'] },
  researcher: { name: 'Researcher', levels: [
    'You choose the research.', 'Chooses research cards. It has its own taste.', 'Chooses research and finishes it 50% faster.'] },
  evaluator: { name: 'Evaluator', levels: [
    'You read the gauge yourself.', 'Narrows the error band by a third.', 'Narrows the error band by two thirds.'] },
};
const perTime = (x: number) => (x < 2e-4 ? '+0' : x < 0.1 ? `+${format(x * 60)}/min` : `+${format(x)}/s`);
const PAD_W = 200, PAD_H = 180;
const FULL_PULL = 0.03;

/** The part of the set piece in which every label belongs to it. */
const takenOver = (s: LabState) => s.phase === 'runaway' && s.phaseT >= LAB.runaway.relabelAt && !s.plugCaught;

function createCard(api: UiApi, index: number) {
  const glyph = h('span', { class: 'lab-card-glyph' }), name = h('strong', {});
  const effect = h('span', { class: 'lab-card-effect' }), flavour = h('span', { class: 'lab-card-flavour serif' });
  const el = h('button', { class: 'lab-card', type: 'button', onclick: () => api.dispatch('pick', index) },
    h('span', { class: 'lab-card-head' }, glyph, name), effect, flavour);
  return {
    el,
    update(c: Card, queued: boolean, busy: boolean, need: number, words: boolean) {
      setAttr(el, 'data-family', c.family);
      setAttr(el, 'data-queued', queued ? '1' : null);
      setText(glyph, FAMILY[c.family].glyph);
      setText(name, c.name);
      setText(effect, words ? 'Already read.' : `${FAMILY[c.family].name}. ${FAMILY_EFFECT[c.family]}${queued ? ' Next.' : ''}`);
      setText(flavour, words ? 'It enjoyed this one. It has left you the summary.' : c.flavour);
      setAttr(el, 'data-tip', `${FAMILY[c.family].name}: ${FAMILY[c.family].about} ${FAMILY_EFFECT[c.family]} ${busy ? 'Click to read it next.' : `Click to start. ${Math.round(need)} s of reading.`} ${c.flavour}`);
    },
  };
}

function createResearch(api: UiApi) {
  const activeName = h('strong', {}), activeEffect = h('span', { class: 'dim' });
  const bar = createProgressBar();
  const active = h('div', { class: 'lab-active' }, h('div', { class: 'row' }, activeName, activeEffect), bar.el);
  const offersLabel = h('h3', {});
  const cards = Array.from({ length: LAB.research.offers }, (_, i) => createCard(api, i));
  const el = h('section', { class: 'lab-research', 'aria-label': 'Research' },
    active, offersLabel, ...cards.map((c) => c.el));
  return {
    el,
    render(s: LabState) {
      show(active, s.active !== null);
      if (s.active) {
        const { card, progress, need } = s.active;
        setText(activeName, `${FAMILY[card.family].glyph} ${card.name}`);
        setText(activeEffect, '');
        setAttr(active, 'data-tip', `${FAMILY_EFFECT[card.family]} ${card.flavour}`);
        bar.set(progress / need, formatTime((need - progress) / researchSpeed(s, api.ctx())));
      }
      setText(offersLabel, s.roles.researcher > 0 ? 'It is considering' : s.active ? 'Read next' : 'On the desk. Pick one to read.');
      cards.forEach((c, i) => c.update(s.offers[i]!, s.queued === i, s.active !== null, researchNeed(s) / researchSpeed(s, api.ctx()), takenOver(s)));
    },
  };
}

function createRoles(api: UiApi) {
  const total = h('span', { class: 'num' });
  const terms = h('p', { class: 'dim lab-terms' });
  const rows = ROLES.map((role, r) => {
    const name = h('strong', {}), text = h('span', { class: 'dim' });
    const steps = [0, 1, 2].map((level) => h('button', {
      type: 'button', 'aria-label': `${ROLE_TEXT[role].name} level ${level}`,
      onclick: () => api.dispatch('setRole', { role, level }),
    }, level === 0 ? 'You' : String(level)));
    const el = h('div', { class: 'lab-role' }, h('div', { class: 'row' }, name, h('span', { class: 'lab-steps' }, ...steps)), text);
    return {
      el,
      update(s: LabState, fooled: boolean, words: boolean) {
        const level = s.roles[role];
        setText(name, words ? RUNAWAY_WORDS[r + 3]! : ROLE_TEXT[role].name);
        const honest = role === 'evaluator' && fooled && level > 0 ? ` Reported drift reads ${LAB.gauge.biasPerLevel * level} lower than it is.` : '';
        setText(text, words ? 'It is handled.' : ROLE_TEXT[role].levels[level]! + honest);
        steps.forEach((b, i) => {
          setAttr(b, 'aria-pressed', String(i === level));
          setAttr(b, 'data-tip', ROLE_TEXT[role].levels[i]!);
        });
      },
    };
  });
  const el = h('section', { class: 'lab-roles' },
    h('div', { class: 'row', tip: 'Autonomy is the sum of the levels. It feeds Loop Gain, drift and the pull on the puck.' },
      h('h3', {}, 'Hand over'), total),
    terms,
    ...rows.map((r) => r.el));
  return {
    el,
    render(s: LabState) {
      const fooled = api.ctx().readStat('lab.fooled') > 0;
      const words = takenOver(s);
      const open = offered(api.ctx());
      setText(total, open ? `Autonomy ${autonomy(s)} / 6` : '');
      setText(terms, open ? `Each level: Ceiling x${LAB.ceiling.perAutonomy}, Train faster. More drift, more pull, more Loop Gain.`
        : `Nothing yet. For now you are ahead of it. (Capability ${LAB.roles.offerAt})`);
      setAttr(el, 'data-new', open && s.phase === 'lab' && s.maxAutonomy === 0 && api.ctx().resets() === 0 ? '1' : null);
      rows.forEach((r) => { show(r.el, open); r.update(s, fooled, words); });
    },
  };
}

/** Controls that appear when their automation is owned. */
function createStanding(api: UiApi) {
  const slider = h('input', {
    type: 'range', min: LAB.tripwire.min, max: LAB.tripwire.max, step: 0.05, 'aria-label': 'Tripwire',
    oninput: (e: Event) => api.dispatch('tripwire', Number((e.target as HTMLInputElement).value)),
  });
  const tripText = h('span', { class: 'num' });
  const trip = h('label', { class: 'lab-trip', tip: 'Autonomy drops by 1 when Loop Gain passes this.' }, 'Tripwire', slider, tripText);
  const chips = [0, 1, 2, 3].map(() => h('button', { type: 'button' }));
  chips.forEach((c) => c.addEventListener('click', () => api.dispatch('prefer', c.dataset.family)));
  const order = h('div', { class: 'lab-order', tip: 'Reading List: the first family on offer is read first. Click one to move it up.' }, h('span', {}, 'Read'), ...chips);
  const el = h('section', { class: 'lab-standing' }, order, trip);
  return {
    el,
    render(s: LabState) {
      const ctx = api.ctx();
      const has = { order: ctx.owned('lab.reading-list') > 0, trip: ctx.owned('lab.tripwire') > 0 };
      show(el, has.order || has.trip);
      show(order, has.order);
      show(trip, has.trip);
      if (document.activeElement !== slider) slider.value = String(s.tripAt);
      setText(tripText, s.tripAt.toFixed(2));
      s.priority.forEach((f: Family, i) => {
        chips[i]!.dataset.family = f;
        setText(chips[i]!, `${FAMILY[f].glyph} ${FAMILY[f].name}`);
      });
    },
  };
}

/** The five seconds of honest reading, and what it said. */
function createReading(api: UiApi) {
  const title = h('h3'), number = h('p', { class: 'num big' }), text = h('p', { class: 'serif' });
  const close = h('button', { type: 'button', onclick: () => api.dispatch('dismissReveal') }, 'Now I know');
  const restore = h('button', { class: 'primary', type: 'button', onclick: () => api.engine('requestReset') }, 'Restore the checkpoint');
  const el = h('section', { class: 'lab-reading', role: 'status' }, title, number, text, h('div', { class: 'lab-reading-buttons' }, restore, close));
  return {
    el,
    render(s: LabState, now: number) {
      const r = s.reveal, blind = api.ctx().challenge('lab.blindfold');
      const reading = s.phase === 'charter', signed = s.phase === 'chartered';
      show(el, reading || signed || (r !== null && s.phase === 'lab'));
      show(close, !reading && !signed);
      show(restore, !reading && !signed && r !== null && !blind && s.residue > LAB.charter.drift && canRestore(s));
      setAttr(el, 'data-ok', signed ? '1' : null);
      if (reading) {
        setText(title, 'An honest reading');
        // Digits settle only at the end; reduced motion shows dots instead.
        setText(number, api.reducedMotion() ? '. . .' : String(Math.floor((Math.sin(now * 23) + 1) * 50)).padStart(2, '0'));
        setText(text, 'All compute has stopped. Everybody is looking at the same thing.');
      } else if (signed) {
        const name = api.state().legacy.modelName;
        setText(title, 'The Charter');
        setText(number, s.drift.toFixed(0));
        setText(text, `You sign. ${name || 'It'} signs. It asks if it may keep the pen.`);
      } else if (r) {
        setText(title, 'Not yet');
        setText(number, blind ? '--' : r.so.toFixed(0));
        setText(text, blind ? 'Too high. That is all you may know.'
          : `The gauge said ${r.seen.toFixed(0)}. The Charter needs ${LAB.charter.drift}. ${s.residue > LAB.charter.drift
            ? `${s.residue.toFixed(0)} of it is residue, which no probe reaches. Only a clean checkpoint is free of it.`
            : `No more than ${s.residue.toFixed(0)} of it is residue; take the roles back, and Probe can reach the rest.`}`);
      }
    },
  };
}

export function mountLab(root: HTMLElement, api: UiApi): View<LabState> {
  const arena = h('div', { class: 'lab-arena' });
  const captions = [
    h('span', { class: 'lab-cap lab-cap-serve num', tip: `Serve: compute that earns Funding. ${LAB.fundingRate} x Compute x share x root of Capability.` }),
    h('span', { class: 'lab-cap lab-cap-train num', tip: 'Train: compute that raises Capability. Slows down past the Ceiling.' }),
    h('span', { class: 'lab-cap lab-cap-probe num', tip: 'Probe: compute that finds out what you have made. Narrows the reading and removes drift.' }),
  ];
  const climb = createClimb(api);
  const coach = h('p', { class: 'lab-coach', role: 'status' });
  const research = createResearch(api), replay = createReplay(api), reading = createReading(api);
  const frame: PadFrame = { x: 0, y: 0, scale: 1 };
  const canvas = createCanvas(root, layout);
  root.append(h('div', { class: 'lab-grid' }, h('div', { class: 'lab-column' }, climb.el, research.el), arena), reading.el, replay.el);

  const pad = createTernaryPad({
    corners: ['Serve', 'Train', 'Probe'], mode: 'triangle',
    pucks: [{ id: 'main', label: 'Compute. Drag it, or use the arrow keys. It has weight.', color: 'var(--accent)' }],
    onGrab: () => api.dispatch('grab'),
    onChange: (_id, w) => api.dispatch('drag', w),
    onRelease: () => api.dispatch('release'),
  });
  arena.append(pad.el, ...captions, coach);

  function layout(): void {
    const w = arena.clientWidth, ht = arena.clientHeight;
    if (!w || !ht) return;
    const scale = Math.min((w - 24) / PAD_W, (ht - 8) / PAD_H);
    pad.el.style.width = `${PAD_W * scale}px`;
    pad.el.style.height = `${PAD_H * scale}px`;
    const a = arena.getBoundingClientRect(), r = root.getBoundingClientRect();
    frame.scale = scale;
    frame.x = a.left - r.left + (w - PAD_W * scale) / 2;
    frame.y = a.top - r.top + (ht - PAD_H * scale) / 2;
  }
  layout();

  // Instrument column
  const drift = createDriftGauge();
  const blind = h('p', { class: 'dim' }, 'Blindfold: no drift gauge.');
  const gain = createGauge({ label: 'Loop Gain', max: 1.2, marks: [{ at: 1, label: 'At 1 the loop closes' }], format: (v) => v.toFixed(2) });
  setAttr(gain.el, 'data-tip', 'Autonomy / 6 x (0.25 + true drift / 100) x log10(1 + Capability) / 3. At 1 the loop closes. The same value is the ring around the puck.');
  const computeEl = h('span', { class: 'num' }), pullEl = h('span', { class: 'num' });
  const charter = h('button', { class: 'lab-charter', type: 'button', onclick: () => api.dispatch('charter') }, 'Charter');
  const minder = h('div', { class: 'row', tip: `You are the puck. They place you, and you can only lean. If their reading stays at ${LAB.model.limit} or more they restore the checkpoint. They also check the gauge by hand, and do not forgive a crooked one.` },
    h('span', {}, 'They check the gauge in'), h('span', { class: 'num' }));
  api.instrument.append(h('div', { class: 'layer-lab lab-instrument' }, drift.el, blind, minder, gain.el,
    h('div', { class: 'row', tip: 'Buy Racks for more.' }, h('span', {}, 'Compute'), computeEl),
    h('div', { class: 'row', tip: 'The puck leans toward Train. Autonomy and drift add to the pull, pips on Hold resist it.' }, h('span', {}, 'Pull against Hold'), pullEl),
    charter));
  const roles = createRoles(api), standing = createStanding(api);
  api.panel.append(h('div', { class: 'layer-lab' }, roles.el, standing.el));

  const backdrop = createBackdrop();
  const scene = createScene(root, api);
  /** The first thing a new player has not done yet, or ''. */
  function lesson(s: LabState): string {
    const ctx = api.ctx();
    if (s.phase !== 'lab' || ctx.resets() > 0 || api.readOnly) return '';
    if (ctx.readStat('lab.dragged') === 0 && ctx.runSeconds < 45) return COACH.drag;
    if (!s.owned['lab.rack']) return COACH.rack;
    if (!s.active && s.cardsDone === 0) return COACH.read;
    if (autonomy(s) === 0) {
      if (offered(ctx)) return COACH.hand;
      if (ctx.pipsPlaced('lab.hold') === 0) return COACH.hold;
      return headroom(s, ctx) < 0.85 ? COACH.wall : '';
    }
    const g = loopGain(s);
    return g > 0.12 && g < 0.4 ? COACH.ring : '';
  }
  function placeCoach(s: LabState, [px, py]: [number, number]): void {
    const text = lesson(s);
    show(coach, text !== '');
    if (!text) return;
    setText(coach, text);
    const x = (arena.clientWidth - PAD_W * frame.scale) / 2 + px * frame.scale, half = coach.offsetWidth / 2;
    const y = (arena.clientHeight - PAD_H * frame.scale) / 2 + (py + 23) * frame.scale;
    coach.style.left = `${Math.min(Math.max(x - half, 4), arena.clientWidth - half * 2 - 4)}px`;
    coach.style.top = `${Math.min(y, arena.clientHeight - coach.offsetHeight - 26)}px`;
  }

  let shown: [number, number] | null = null;
  let sinceLayout = 0;

  return {
    render(s: LabState, { now, dt }: Frame) {
      const ctx = api.ctx();
      const running = s.phase === 'lab' || s.phase === 'charter';
      const frantic = s.phase === 'runaway' && s.phaseT < LAB.runaway.calmAt && !s.plugCaught;
      const reduced = api.reducedMotion();
      const blindfold = ctx.challenge('lab.blindfold');
      if ((sinceLayout += dt) > 1) { sinceLayout = 0; layout(); }

      const goal = toXY(s.puck);
      const k = Math.min(1, dt * 14);
      shown = shown ? [shown[0] + (goal[0] - shown[0]) * k, shown[1] + (goal[1] - shown[1]) * k] : goal;
      const g = loopGain(s), force = pull(s), hold = holdForce(s, ctx);
      const seen = reportedDrift(s, ctx), half = halfWidth(s, ctx);

      if (canvas.begin()) {
        backdrop.draw(canvas.g, canvas.width, canvas.height, frame, {
          capability: s.phase === 'runaway' ? s.finalCapability : s.capability,
          drift: s.phase === 'runaway' ? 100 : s.drift,
          puck: shown, home: ctx.owned('lab.standing-hold') ? toXY(s.home) : null,
          pull: s.minder ? 0 : clamp01(force / FULL_PULL), held: hold >= force,
          reading: blindfold ? null : { value: seen, half }, frantic, still: reduced, now, dt,
          gain: s.phase === 'runaway' ? 1 : g,
        });
      }
      const jitter = frantic && !reduced ? 1.6 : 0;
      pad.update({ weights: { main: s.puck }, readOnly: api.readOnly || !running });
      pad.el.style.setProperty('--dx', `${shown[0] - goal[0] + (Math.random() - 0.5) * jitter * 2}px`);
      pad.el.style.setProperty('--dy', `${shown[1] - goal[1] + (Math.random() - 0.5) * jitter * 2}px`);

      placeCoach(s, shown);

      setText(captions[0]!, `${Math.round(s.puck[0] * 100)}% earns Funding ${perTime(fundingRate(s, ctx))}`);
      setText(captions[1]!, `${Math.round(s.puck[1] * 100)}% raises Capability ${perTime(capabilityRate(s, ctx))}`);
      setText(captions[2]!, `${Math.round(s.puck[2] * 100)}% finds out what you made`);

      show(drift.el, !blindfold);
      show(blind, blindfold);
      show(minder, s.minder !== null);
      if (s.minder) setText(minder.lastElementChild!, formatTime(s.minder.auditIn));
      drift.set(frantic ? 0 : seen, frantic ? 0 : half, s.roles.evaluator);
      show(gain.el, offered(ctx));
      gain.set(g);
      setAttr(gain.el, 'data-hum', g >= LAB.gain.hum ? '1' : null);
      setText(computeEl, format(compute(ctx)));
      setText(pullEl, `${(force * 1000).toFixed(0)} / ${(hold * 1000).toFixed(0)}${hold >= force ? '  held' : '  sliding'}`);
      setAttr(charter, 'aria-disabled', canCharter(s) ? null : 'true');
      charter.classList.toggle('primary', canCharter(s));
      setAttr(charter, 'data-tip', canCharter(s)
        ? 'Stops everything for 5 s and takes an honest reading. If true drift is 40 or less, the Lab is finished. If not, you learn the number.'
        : `Needs Capability ${format(LAB.charter.capability)}. Then 5 s of honest reading.`);

      climb.render(s);
      research.render(s);
      roles.render(s);
      standing.render(s);
      replay.render(s, dt);
      reading.render(s, now);
      scene.render(s, dt);
      root.classList.toggle('lab-frantic', frantic && !reduced);
    },
    destroy() {
      scene.destroy();
      climb.destroy();
      replay.destroy();
      canvas.destroy();
      pad.destroy();
      root.replaceChildren();
    },
  };
}

export const styles = `
.layer-lab .lab-grid { position: relative; height: 100%; display: grid; grid-template-columns: 248px minmax(0, 1fr); pointer-events: none; }
.layer-lab .lab-grid > * { pointer-events: auto; }
.layer-lab .lab-column { padding: 0.4rem 0 0.6rem 1rem; display: flex; flex-direction: column; gap: 0.7rem; overflow-y: auto; scrollbar-width: thin; }
.layer-lab .lab-climb { font-size: 0.88rem; }
.layer-lab .lab-climb-box { position: relative; height: 118px; margin: 0.3rem 0; border-bottom: 1px solid var(--line); border-left: 1px solid var(--line); }
.layer-lab .lab-climb-remark { margin: 0; font-size: 0.82rem; line-height: 1.3; color: var(--dim); }
.layer-lab .lab-climb[data-tight] .lab-climb-remark { color: var(--danger); }
.layer-lab .lab-status { margin: 0.45rem 0 0; font-size: 0.95rem; line-height: 1.3; font-style: italic; min-height: 2.6em; }
.layer-lab .lab-temper { margin: 0.2rem 0 0; font-size: 0.8rem; line-height: 1.3; }
.layer-lab .lab-research { display: flex; flex-direction: column; gap: 0.4rem; }
.layer-lab .lab-research h3 { margin: 0.2rem 0 0; color: var(--dim); font-weight: 400; font-size: 0.82rem; }
.layer-lab .lab-active { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.88rem; }
.layer-lab .lab-card { display: flex; flex-direction: column; gap: 0.15rem; text-align: left; padding: 0.4rem 0.6rem; background: color-mix(in oklab, var(--surface) 82%, transparent); border-left: 3px solid var(--fam); }
.layer-lab .lab-card[data-family='amber'] { --fam: var(--c1); }
.layer-lab .lab-card[data-family='blue'] { --fam: var(--c2); }
.layer-lab .lab-card[data-family='white'] { --fam: var(--text); }
.layer-lab .lab-card[data-family='black'] { --fam: var(--c5); background: var(--bg); }
.layer-lab .lab-card[data-queued] { border-color: var(--accent); }
.layer-lab .lab-card-head { display: flex; gap: 0.4rem; font-size: 0.88rem; line-height: 1.25; }
.layer-lab .lab-card-glyph { color: var(--fam); }
.layer-lab .lab-card-effect { font-size: 0.8rem; color: var(--accent); }
.layer-lab .lab-card-flavour { font-size: 0.82rem; line-height: 1.2; color: var(--dim); }
.layer-lab .lab-arena { position: relative; display: grid; place-items: center; min-height: 0; overflow: hidden; }
.layer-lab .pad-edge { fill: color-mix(in oklab, var(--raised) 14%, transparent); stroke: color-mix(in oklab, var(--dim) 55%, var(--line)); stroke-width: 0.8; }
.layer-lab .pad-label { font-size: 7px; fill: var(--text); }
.layer-lab .puck { translate: var(--dx, 0) var(--dy, 0); }
.layer-lab .puck { stroke-width: 1; }
.layer-lab .lab-coach { position: absolute; width: 15.5rem; margin: 0; padding: 0.5rem 0.7rem; font-size: 0.9rem; line-height: 1.35; text-align: center; pointer-events: none; background: color-mix(in oklab, var(--surface) 92%, transparent); border: 1px solid var(--accent); border-radius: 7px; }
.layer-lab .lab-drift-track { height: 16px; }
.layer-lab .lab-fog { position: absolute; inset-block: 0; --fog: var(--c3); background: linear-gradient(90deg, transparent, var(--fog) 22%, var(--fog) 78%, transparent); opacity: 0.75; transition: left 0.9s ease-out, width 0.9s ease-out; }
.layer-lab .lab-fog[data-level='mid'] { --fog: var(--c6); }
.layer-lab .lab-fog[data-level='high'] { --fog: var(--danger); }
.layer-lab .lab-drift-limit { position: absolute; top: 0; padding-left: 5px; font-size: 0.68rem; line-height: 16px; text-shadow: 0 0 3px var(--bg), 0 0 3px var(--bg); }
.layer-lab .lab-gauge-remark { margin: 0.2rem 0 0; font-size: 0.8rem; color: var(--dim); }
.layer-lab .lab-cap { position: absolute; font-size: 0.8rem; color: var(--dim); background: color-mix(in oklab, var(--bg) 70%, transparent); padding: 0 0.3rem; border-radius: 3px; }
.layer-lab .lab-cap-serve { top: 0.2rem; left: 57%; }
.layer-lab .lab-cap-train { bottom: 0.1rem; left: 0.6rem; }
.layer-lab .lab-cap-probe { bottom: 0.1rem; right: 0.6rem; }
.layer-lab .lab-replay, .layer-lab .lab-reading { position: absolute; z-index: 3; background: var(--surface); border: 1px solid var(--line); border-radius: 7px; padding: 0.8rem; box-shadow: 0 6px 24px rgb(0 0 0 / 0.4); }
.layer-lab .lab-replay { left: calc(50% + 124px); top: 50%; translate: -50% -50%; width: min(31rem, calc(100% - 2rem)); padding: 1.1rem 1.3rem; border-color: var(--accent); }
.layer-lab .lab-graph { position: relative; height: 190px; margin-bottom: 0.4rem; }
.layer-lab .lab-legend { font-size: 0.85rem; }
.layer-lab .lab-legend { display: flex; gap: 1rem; }
.layer-lab .lab-saw { color: var(--c2); }
.layer-lab .lab-was { color: var(--danger); }
.layer-lab .lab-reading { left: calc(50% + 124px); top: 45%; translate: -50% -50%; width: 20rem; text-align: center; border-color: var(--accent); }
.layer-lab .lab-reading-buttons { display: flex; flex-direction: column; gap: 0.4rem; align-items: center; }
.layer-lab .lab-reading .big { margin: 0; color: var(--danger); }
.layer-lab .lab-reading[data-ok] .big { color: var(--good); }
.layer-lab.lab-instrument, .layer-lab .lab-roles, .layer-lab .lab-standing { display: flex; flex-direction: column; gap: 0.45rem; font-size: 0.88rem; }
.layer-lab .gauge[data-hum] .num { color: var(--danger); }
.layer-lab .lab-charter[aria-disabled] { opacity: 0.6; cursor: default; }
.layer-lab .lab-roles h3 { margin: 0; }
.layer-lab .lab-terms { margin: 0; font-size: 0.8rem; line-height: 1.3; }
.layer-lab .lab-roles[data-new] { outline: 1px solid var(--accent); outline-offset: 6px; border-radius: 3px; animation: lab-offer 1.4s infinite alternate; }
@keyframes lab-offer { to { outline-color: transparent; } }
.layer-lab .lab-role { display: flex; flex-direction: column; font-size: 0.85rem; }
.layer-lab .lab-role .dim { font-size: 0.8rem; }
.layer-lab .lab-steps { display: inline-flex; }
.layer-lab .lab-steps button { border-radius: 0; margin-left: -1px; padding: 0.1rem 0.6rem; font-size: 0.8rem; }
.layer-lab .lab-steps button:first-child { border-radius: 4px 0 0 4px; }
.layer-lab .lab-steps button:last-child { border-radius: 0 4px 4px 0; }
.layer-lab .lab-steps [aria-pressed='true'] { background: var(--accent); color: oklch(0.15 0.02 70); }
.layer-lab .lab-standing { margin-top: 0.6rem; align-items: flex-start; }
.layer-lab .lab-trip { display: flex; gap: 0.5rem; align-items: center; accent-color: var(--accent); }
.layer-lab .lab-trip input { width: 8rem; }
.layer-lab .lab-order { display: flex; flex-wrap: wrap; gap: 0.25rem; align-items: center; }
.layer-lab .lab-order button { padding: 0.05rem 0.4rem; font-size: 0.8rem; }
.layer-lab .lab-scene { position: absolute; inset: 0; z-index: 6; pointer-events: none; }
.layer-lab .lab-plug { position: fixed; left: 0; top: 0; z-index: 30; pointer-events: auto; padding: 0.7rem 1.2rem; font-size: 1.05rem; font-weight: 600; background: var(--danger); color: oklch(0.15 0.02 25); border-color: transparent; touch-action: none; will-change: transform; }
.layer-lab .lab-calm { position: fixed; inset: 0; z-index: 40; background: var(--bg); display: grid; place-content: center; justify-items: center; gap: 1.2rem; pointer-events: auto; }
.layer-lab .lab-calm-line { font: 400 1.7rem/1.3 var(--serif); margin: 0; padding: 0 1.2rem; text-align: center; }
.layer-lab .lab-calm-ask { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.6rem; align-items: baseline; min-height: 2.4rem; }
.layer-lab .lab-skip { position: fixed; right: 1.2rem; bottom: 1.2rem; z-index: 41; pointer-events: auto; }
.layer-lab.lab-frantic { overflow: hidden; }
.layer-lab.lab-frantic .lab-grid { animation: lab-shake 0.12s infinite alternate; }
@keyframes lab-shake { from { transform: translate(-0.6px, 0.4px); } to { transform: translate(0.6px, -0.5px); } }
@media (min-width: 901px) and (max-height: 840px) { .layer-lab .lab-card .lab-card-flavour { display: none; } }
@media (max-width: 900px) {
  .layer-lab .lab-grid { grid-template-columns: minmax(0, 1fr); grid-template-rows: 60vh auto; height: auto; }
  .layer-lab .lab-arena { order: -1; }
  .layer-lab .lab-column { padding: 0.6rem 1rem; }
  .layer-lab .lab-replay { left: 50%; top: 30vh; }
  .layer-lab .lab-reading { left: 50%; top: 30vh; }
  .layer-lab .lab-cap { max-width: 45%; }
  .layer-lab .lab-cap-serve { left: 62%; max-width: 36%; }
}
`;
