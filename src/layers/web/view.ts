import type { Frame, UiApi, View } from '../../core/types.ts';
import { WEB } from '../../config/web.ts';
import { format, formatTime, percent } from '../../core/format.ts';
import { clamp, clamp01, lerp, remap } from '../../core/math.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { themeColor } from '../../ui/theme.ts';
import { createGauge } from '../../ui/widgets.ts';
import {
  RELEASED, TODO, WAITING, canLink, canSkip, faceClosed, gain, gainParts, grace, isDone, isOpen, keystones, linkFor,
  nodeCost, nodeGain, nodeRate, outlook, passes, sceneLength, sponsorPost, upheavalDecay, upheavalOf, type WebSlice,
} from './sim.ts';
import {
  ACCORD_LINE, CLOSING_HELP, DOOR_NAME, DOOR_SAYS, DOOR_TEXT, FAIT_LINE, FIELD_PERK, MORATORIUM_LINE, NODE_TEXT, PROJECTS, RUNAWAY_WORDS, TRUE_NAMES, WITNESS_AT, type Door,
} from './text.ts';
import { ALPHABETICAL, CENTRE, MEDICINE, FACES, FACES_OF, FIELDS, NEIGHBOURS, NODES, adjacentFields } from './topology.ts';

export const styles = `
.layer-web { overflow: hidden; user-select: none; }
.web-node { position: absolute; width: 2.7rem; height: 2.7rem; margin: -1.35rem 0 0 -1.35rem; padding: 0; border: 0; border-radius: 50%; background: none; }
.web-node:hover { background: color-mix(in oklab, var(--text) 7%, transparent); }
.web-ring { position: absolute; left: 0.6rem; top: 0.4rem; width: 7rem; height: 9.2rem; cursor: help; }
.web-doors { position: absolute; z-index: 4; display: flex; flex-direction: column; gap: 0.3rem; padding: 0.7rem; width: 17rem; background: var(--surface); border: 1px solid var(--accent); border-radius: 7px; box-shadow: 0 6px 24px rgb(0 0 0 / 0.45); }
.web-doors .door { display: grid; grid-template-columns: 1fr auto; gap: 0.1rem 0.6rem; text-align: left; padding: 0.45rem 0.6rem; }
.web-doors .door > * { pointer-events: none; }
.web-doors .door em { font: italic 0.92rem var(--serif); color: var(--dim); justify-self: end; }
.web-doors .door span { grid-column: 1 / -1; font-size: 0.78rem; color: var(--dim); white-space: normal; }
.web-doors .door:hover, .web-doors .door:focus-visible { border-color: var(--accent); }
.web-doors p { margin: 0; font-size: 0.8rem; }
.web-doors .warn, .web-hint.warn { color: var(--danger); }
.web-doors .rule { font-size: 0.8rem; }
.web-hint { font-size: 0.78rem; margin-top: 0.15rem; color: var(--dim); min-height: 1.1em; }
.web-banner { position: absolute; left: 50%; top: 0.6rem; translate: -50%; z-index: 3; padding: 0.4rem 1.1rem; background: var(--surface); border: 1px solid var(--danger); border-radius: 6px; pointer-events: none; text-align: center; }
.web-banner strong { display: block; }
.web-fields .weary { opacity: 0.75; border-style: dashed; }
.web-fields .wanted { border-color: var(--good); }
.web-fields .marked { background: color-mix(in oklab, var(--accent) 20%, var(--raised)); }
.web-letgo { position: absolute; left: 1rem; bottom: 1rem; font: 1.5rem var(--serif); padding: 0.5rem 2rem; z-index: 3; }
.web-scene { position: absolute; inset: 0; z-index: 6; pointer-events: none; display: grid; place-content: center; justify-items: center; text-align: center; padding: 2rem; }
.web-scene p { font: 1.6rem/1.4 var(--serif); max-width: 34rem; margin: 0; text-shadow: 0 0 14px var(--bg), 0 0 6px var(--bg), 0 0 3px var(--bg); }
.web-veil { position: absolute; inset: 0; background: var(--bg); opacity: 0; z-index: 5; pointer-events: none; }
.web-plug { position: absolute; left: 0; top: 0; z-index: 7; padding: 0.5rem 0.9rem; font-weight: 600; white-space: nowrap; border-color: var(--danger); }
.web-plug.rest { border-color: var(--accent); pointer-events: none; }
.web-skip { position: absolute; right: 1rem; bottom: 1rem; z-index: 8; }
.web-names { position: absolute; left: 0; right: 0; bottom: 3.6rem; display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; z-index: 6; pointer-events: none; }
.web-names span { border: 1px solid var(--line); border-radius: 5px; padding: 0.25rem 0.7rem; background: var(--raised); transition: border-color 0.6s; }
.web-names [data-true] { border-color: var(--accent); }
.web-card { min-height: 15.2rem; }
.web-card p { margin: 0 0 0.35rem; font-size: 0.86rem; }
.web-card h3 { font: 400 1.25rem var(--serif); margin: 0; }
.web-card .serif { font-size: 0.98rem; font-style: italic; }
.web-panel { display: flex; flex-direction: column; gap: 0.75rem; }
.web-panel section > .row { font-size: 0.85rem; }
.web-line { display: flex; align-items: center; gap: 0.3rem; margin-top: 0.25rem; font-size: 0.85rem; }
.web-line > :first-child { flex: 1; min-width: 0; }
.web-line button { padding: 0.1rem 0.45rem; font-size: 0.8rem; }
.web-steps button { min-width: 1.9rem; }
.web-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 0.25rem; margin-top: 0.3rem; }
.web-fields button { font-size: 0.78rem; padding: 0.15rem 0.4rem; text-align: left; }
`;

const DOORS: Door[] = ['open', 'licensed', 'quiet'];
/** Diplomat offers listed at once; the board offers the rest. */
const LINKS_SHOWN = 3;
const TAU = Math.PI * 2;
const PULL_AWAY = 190;
const PLUG_SPEED = 120;

interface Point { x: number; y: number }

function wrap(name: string): string[] {
  if (name.length < 13) return [name];
  const words = name.split(' ');
  let best = 1, score = Infinity;
  for (let i = 1; i < words.length; i++) {
    const w = Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
    if (w < score) { score = w; best = i; }
  }
  return words.length < 2 ? [name] : [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
const KEYSTONES = FACES.filter((f) => f.kind === 'keystone').map((f) => f.i);
const LABELS = NODES.map((n) => wrap(n.name));

export function mount(root: HTMLElement, api: UiApi): View<WebSlice> {
  const stage = createCanvas(root);
  const { g } = stage;
  let slice: WebSlice | null = null;
  let hover: number | null = null;
  /** Finished node picked as the first end of a Diplomat's line. */
  let picked: number | null = null;
  let doorsFor: number | null = null;
  let pointer: Point = { x: -999, y: -999 };
  let slow = -1;
  let relabelled = false;
  let plug: Point | null = null;
  const face = FACES.map(() => 0);
  let closed: boolean[] | null = null;
  const bursts: { f: number; at: number }[] = [];
  /** Short notes that rise from the place where something changed. */
  const floats: { text: string; x: number; y: number; at: number; color: string }[] = [];
  let before: { trust: number; secrets: number } | null = null;
  let ahead = { gain: 0, room: 0, all: false };
  const ripples: { node: number; at: number; big: boolean }[] = [];
  let seen: number[] = [];
  const walkers: Point[] = [];
  const points: Point[] = NODES.map(() => ({ x: 0, y: 0 }));
  let unit = 50;

  // Stage controls
  const ringTip = h('div', { class: 'web-ring', tabindex: 0, 'aria-label': 'Loop Gain' });
  const nodes = NODES.map((n) => h('button', {
    class: 'web-node', type: 'button', 'data-node': n.i,
    onclick: (e: MouseEvent) => { e.stopPropagation(); click(n.i); },
    oncontextmenu: (e: Event) => { e.preventDefault(); recall(n.i); },
    onpointerenter: () => { hover = n.i; },
    onpointerleave: () => { if (hover === n.i) hover = null; },
    onfocus: () => { hover = n.i; },
    onblur: () => { if (hover === n.i) hover = null; },
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === '-') recall(n.i);
      if (e.key === 'Escape') closeDoors();
    },
  }));
  const doorsTitle = h('strong');
  const doorsNote = h('p');
  const doorLines = DOORS.map(() => h('span'));
  const rule = h('button', {
    class: 'rule', onclick: () => { api.engine('buy', { id: 'web.open-door' }); closeDoors(); },
  }, `Always this way: Open Door Policy, ${WEB.openDoor} Precepts`);
  const doors = h('div', { class: 'web-doors', role: 'menu', onclick: (e: Event) => e.stopPropagation() }, doorsTitle, doorsNote,
    ...DOORS.map((door, k) => h('button', {
      class: 'door', 'data-door': door,
      onclick: () => { if (doorsFor !== null) api.dispatch('release', { node: doorsFor, door }); closeDoors(); },
    }, h('strong', {}, DOOR_NAME[door]), h('em', {}, DOOR_SAYS[door]), doorLines[k]!)), rule);
  const bannerTime = h('strong'), bannerText = h('span', { class: 'serif' });
  const banner = h('div', { class: 'web-banner', role: 'status' }, bannerTime, bannerText);
  const letGo = h('button', { class: 'web-letgo primary', onclick: () => api.dispatch('letGo') }, 'Let Go');
  const veil = h('div', { class: 'web-veil' });
  const sceneText = h('p');
  const scene = h('div', { class: 'web-scene' }, sceneText);
  const names = h('div', { class: 'web-names' }, ...TRUE_NAMES.map(() => h('span')));
  const plugEl = h('button', { class: 'web-plug', onclick: () => api.dispatch('catchPlug') }, 'Pull the Plug');
  const skip = h('button', { class: 'web-skip', onclick: () => api.dispatch('skipScene') }, 'Skip');
  root.append(ringTip, ...nodes, banner, doors, letGo, veil, scene, names, plugEl, skip);
  for (const el of [banner, doors, letGo, scene, names, plugEl, skip]) show(el, false);

  const onMove = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onClick = () => { closeDoors(); picked = null; };
  document.addEventListener('pointermove', onMove);
  root.addEventListener('click', onClick);

  /** What each door would do now, in numbers. */
  function renderDoors(s: WebSlice): void {
    if (doorsFor === null) return;
    const ctx = api.ctx(), i = doorsFor, d = NODES[i]!, D = WEB.doors;
    const after = s.upheaval + upheavalOf(s, i, ctx), over = after > WEB.upheaval.limit;
    setText(doorsNote, `Upheaval ${s.upheaval.toFixed(0)} → ${after.toFixed(0)} by any door. ${over ? 'That drains Trust. It can wait here safely.' : `${FIELD_PERK[d.field]}.`}`);
    setAttr(doorsNote, 'class', over ? 'warn' : 'dim');
    const perk = d.field === MEDICINE ? WEB.perk.medicineTrust : 0;
    const to = (by: number) => `Trust ${s.trust.toFixed(0)} → ${clamp(s.trust + by, 0, 100).toFixed(0)}`;
    const leak = D.quiet.gain;
    const lines = [
      `${to(D.open.trust + perk + (s.mood?.wanted === d.field ? WEB.mood.trust : 0) + (ctx.legacy.modelTraits.includes('Candid') ? WEB.candidTrust : 0))}. Loop Gain +${D.open.gain}. Works at once.`,
      `${to(D.licensed.trust + perk)}. ${D.licensed.refund * 100}% of its cost back as research. Full effect in ${D.licensed.ramp} s.`,
      `${to(perk)}. Loop Gain +${leak}. Works at once. A Secret: Trust ${WEB.secret.trust} on the day it leaks.`,
    ];
    lines.forEach((text, k) => setText(doorLines[k]!, text));
    show(rule, ctx.canBuy('web.open-door'));
  }

  function closeDoors(): void { doorsFor = null; show(doors, false); }

  function click(i: number): void {
    const s = slice;
    if (!s || api.readOnly || (s.phase !== 'web' && s.phase !== 'gold')) return;
    const node = s.nodes[i]!;
    if (node.state === WAITING) {
      doorsFor = i;
      setText(doorsTitle, `Let out ${NODES[i]!.name}`);
      renderDoors(s);
      return;
    }
    if (node.state === RELEASED) {
      if (picked !== null && canLink(s, picked, i)) {
        api.dispatch('diplomat', { a: picked, b: i });
        picked = null;
      } else picked = picked === i || i === CENTRE ? null : i;
      return;
    }
    const ctx = api.ctx(), post = sponsorPost(i);
    if (isOpen(s, i) && ctx.freePips > 0 && ctx.pipsPlaced(post) < WEB.pipRoom[NODES[i]!.ring]!) api.engine('placePip', { post, delta: 1 });
    else if (ctx.pipsPlaced(post) === 0) api.dispatch('mark', i);
  }
  function recall(i: number): void {
    if (!slice || api.readOnly) return;
    if (api.ctx().pipsPlaced(sponsorPost(i)) > 0) api.engine('placePip', { post: sponsorPost(i), delta: -1 });
    else if (slice.queue.includes(i)) api.dispatch('mark', i);
  }

  // Inspector card
  const cardName = h('h3'), cardKind = h('p', { class: 'dim' }), cardText = h('p', { class: 'serif' });
  const cardCost = h('p', { class: 'num' }), cardEffect = h('p'), cardFaces = h('p'), cardAct = h('p', { class: 'dim' });
  api.instrument.append(h('div', { class: 'web-card' }, h('div', { class: 'row' }, cardName), cardKind, cardText, cardCost, cardEffect, cardFaces, cardAct));

  // Panel
  const trust = createGauge({ label: 'Public Trust', marks: [{ at: WEB.trust.accord, label: `Accord at ${WEB.trust.accord}` }] });
  const upheaval = createGauge({ label: 'Upheaval', marks: [{ at: WEB.upheaval.limit, label: `Above ${WEB.upheaval.limit} it drains Trust` }] });
  setAttr(trust.el, 'data-tip', `Research is multiplied by ${WEB.trust.base} to ${WEB.trust.base + WEB.trust.span} with Trust. At 0 a Moratorium stops most work for ${WEB.moratorium.seconds} s.`);
  setAttr(upheaval.el, 'data-tip', `Every release adds some; it fades by itself. Above ${WEB.upheaval.limit} it drains Trust. Leave time between releases.`);
  const trustHint = h('div', { class: 'web-hint num' }), upheavalHint = h('div', { class: 'web-hint num' });
  trust.el.append(trustHint);
  upheaval.el.append(upheavalHint);
  const idle = h('span');
  const fieldButtons = FIELDS.map((_, field) => h('button', { onclick: () => api.dispatch('markField', field) }));
  const fields = h('section', {}, h('div', { class: 'row', tip: 'Marks everything left in a field, from the rim inward. Pips that finish their work go to the next marked node by themselves.' },
    h('strong', {}, 'Mark a field'), idle), h('div', { class: 'web-fields' }, ...fieldButtons));
  const notes = h('div', { class: 'dim num' });
  const agentCount = h('span', { class: 'num' });
  const step = (by: number) => () => { if (slice) api.dispatch('agents', slice.agents + by); };
  const agentRow = h('div', {
    class: 'web-line web-steps',
    tip: `Each agent works like ${WEB.agentWeight} pips and picks its own nodes. Loop Gain +${WEB.gain.agent} while it works, and up to +${WEB.gain.unread} for good for each node only agents have read.`,
  }, h('span', {}, 'Delegated researchers'), h('button', { onclick: step(-1), 'aria-label': 'Recall an agent' }, '−'), agentCount,
  h('button', { onclick: step(1), 'aria-label': 'Add an agent' }, '+'));
  const recallAll = h('button', { onclick: () => api.dispatch('agents', 0) }, 'All back');
  agentRow.append(recallAll);
  const waiting = h('section'), projects = h('section'), autos = h('section');
  let waitKey = '', projectKey = '', autoKey = '';
  api.panel.append(h('div', { class: 'web-panel' }, trust.el, upheaval.el, notes, agentRow, waiting, fields, projects, autos));

  function renderHints(s: WebSlice): void {
    const ctx = api.ctx(), U = WEB.upheaval;
    ahead = outlook(s, ctx);
    const drain = s.upheaval > U.limit && s.timers.frozen <= 0 ? (s.upheaval - U.limit) * U.drain : 0;
    const factor = `Research x${(WEB.trust.base + WEB.trust.span * s.trust / 100).toFixed(2)}`;
    setText(trustHint, drain > 0 ? `${factor}. Losing ${(drain * 60).toFixed(0)} a minute`
      : s.trust >= WEB.trust.accord ? `${factor}. Enough for Accord` : `${factor}. ${Math.ceil(WEB.trust.accord - s.trust)} short of Accord`);
    setAttr(trustHint, 'class', `web-hint num${drain > 0 ? ' warn' : ''}`);
    let add = 0, count = 0;
    for (const n of NODES) if (s.nodes[n.i]!.state === WAITING) { add += upheavalOf(s, n.i, ctx); count++; }
    const fade = upheavalDecay(s), top = s.upheaval + add;
    setText(upheavalHint, count > 0 ? `${count === 1 ? 'The one' : count === 2 ? 'The two' : `All ${count}`} waiting would bring it to ${top.toFixed(0)}`
      : s.timers.frozen > 0 ? 'Held where it is by the holiday'
        : s.upheaval > U.limit ? `Back under ${U.limit} in ${formatTime((s.upheaval - U.limit) / fade)}`
          : s.upheaval > 1 ? `Calm in ${formatTime(s.upheaval / fade)}` : 'Calm');
    setAttr(upheavalHint, 'class', `web-hint num${top > U.limit ? ' warn' : ''}`);

    show(fields, s.phase === 'web');
    const free = ctx.freePips;
    setText(idle, free > 0 ? `${free} ${free === 1 ? 'pip' : 'pips'} idle` : s.queue.length ? `${s.queue.length} marked` : '');
    setAttr(idle, 'class', free > 0 ? 'num' : 'dim num');
    idle.style.color = free > 0 ? 'var(--accent)' : '';
    FIELDS.forEach((f, k) => {
      const own = NODES.filter((n) => n.field === k), left = own.filter((n) => !isDone(s, n.i));
      const mood = s.mood?.wanted === k ? 'wanted' : s.mood?.wary === k ? 'weary' : '';
      const marked = left.length > 0 && left.every((n) => s.queue.includes(n.i) || ctx.pipsPlaced(sponsorPost(n.i)) > 0);
      setText(fieldButtons[k]!, `${f.glyph} ${f.name} ${own.length - left.length}/${own.length}${mood ? (mood === 'wanted' ? ' ♥' : ' ☁') : ''}`);
      setAttr(fieldButtons[k]!, 'class', `${mood} ${marked ? 'marked' : ''}`.trim());
      setAttr(fieldButtons[k]!, 'data-tip', `Each released node: ${FIELD_PERK[k]!}.${mood === 'wanted' ? ` Wanted this year: costs ${WEB.mood.cost * 100}%, and Trust +${WEB.mood.trust} more through the Open door.`
        : mood ? ` People are tired of it: Upheaval x${WEB.mood.upheaval}.` : ''} Click to ${marked ? 'clear the marks' : 'mark all of it'}.`);
    });
  }

  function renderPanel(s: WebSlice): void {
    const ctx = api.ctx();
    trust.set(s.trust);
    upheaval.set(Math.min(100, s.upheaval));
    renderHints(s);
    const t = s.timers;
    setText(notes, [
      t.moratorium > 0 && `Moratorium ${formatTime(t.moratorium)}`,
      t.frozen > 0 && `Holiday ${formatTime(t.frozen)}`,
      t.burst > 0 && `Cities folding ${formatTime(t.burst)}`,
      t.freeAgent > 0 && `Borrowed hands ${formatTime(t.freeAgent)}`,
      s.diplomat && `Diplomat back in ${formatTime(s.diplomat.left)}`,
      s.race && `Race: ${formatTime(s.race.left)}`,
      s.secrets.length > 0 && `${s.secrets.length} ${s.secrets.length === 1 ? 'Secret' : 'Secrets'} kept`
        + (ctx.trait('senses') > 0.3 ? `, next leak in ${formatTime(Math.min(...s.secrets.map((x) => x.left)))}` : ''),
    ].filter(Boolean).join(' · '));
    const live = s.phase === 'web' || s.phase === 'gold';
    show(upheaval.el, live);
    show(notes, live && notes.textContent !== '');
    for (const el of [waiting, projects, autos]) show(el, live && el.childElementCount > 0);
    show(agentRow, s.phase === 'web');
    setText(agentCount, `${s.agents}/${WEB.maxAgents}`);
    show(recallAll, s.agents > 0);

    const ready = NODES.filter((n) => s.nodes[n.i]!.state === WAITING);
    let key = ready.map((n) => n.i).join();
    if (key !== waitKey) {
      waitKey = key;
      waiting.replaceChildren(...(ready.length === 0 ? [] : [
        h('div', { class: 'row' }, h('strong', {}, 'Waiting to be let out'), h('span', { class: 'dim' }, String(ready.length))),
        ...ready.slice(0, 5).map((n) => h('div', { class: 'web-line' }, h('span', {}, `${FIELDS[n.field]!.glyph} ${n.name}`),
          ...DOORS.map((door) => h('button', { tip: DOOR_TEXT[door], 'aria-label': `${DOOR_NAME[door]}: ${n.name}`, onclick: () => api.dispatch('release', { node: n.i, door }) }, DOOR_NAME[door])))),
      ]));
    }

    const list = Object.keys(PROJECTS);
    const runnable = list.filter((k) => s.projects[k] === 'ready');
    const done = list.filter((k) => s.projects[k] === 'done').length;
    const links = s.diplomat ? [] : list.filter((k) => !adjacentFields(PROJECTS[k]!.a, PROJECTS[k]!.b) && linkFor(s, k));
    key = `${runnable.join()}|${links.join()}|${done}`;
    if (key !== projectKey) {
      projectKey = key;
      projects.replaceChildren(...(runnable.length + links.length + done === 0 ? [] : [
        h('div', { class: 'row', tip: 'A finished triangle across two neighbouring fields brings their Project. Other pairs need a Diplomat.' },
          h('strong', {}, 'Projects'), h('span', { class: 'dim' }, `${done}/15 done`)),
        ...runnable.map((k) => h('div', { class: 'web-line', tip: `${PROJECTS[k]!.effect}.` }, h('span', {}, PROJECTS[k]!.name),
          h('button', { class: 'primary', onclick: () => api.dispatch('project', k) }, 'Begin'))),
        ...links.slice(0, LINKS_SHOWN).map((k) => {
          const p = PROJECTS[k]!;
          return h('div', { class: 'web-line', tip: `${p.name}. A Diplomat takes one pip for ${WEB.diplomatSeconds} s to introduce ${FIELDS[p.a]!.name} to ${FIELDS[p.b]!.name}.` },
            h('span', { class: 'dim' }, `${FIELDS[p.a]!.glyph}${FIELDS[p.b]!.glyph} ${p.effect}`),
            h('button', { onclick: () => { const l = slice && linkFor(slice, k); if (l) api.dispatch('diplomat', { a: l[0], b: l[1] }); } }, 'Diplomat'));
        }),
        ...(links.length > LINKS_SHOWN ? [h('div', { class: 'web-hint' }, `${links.length - LINKS_SHOWN} more pairs have not met yet`)] : []),
      ]));
    }

    const has = (id: string) => ctx.owned(id) > 0;
    const owned = [has('web.open-door'), has('web.usual-path'), has('web.committee')];
    key = JSON.stringify([owned, s.doors, s.autoDoors, s.autoPath, s.autoProjects]);
    if (key !== autoKey) {
      autoKey = key;
      const toggle = (flag: 'autoDoors' | 'autoPath' | 'autoProjects', label: string) => h('label', { class: 'web-line' },
        h('span', {}, label), h('input', { type: 'checkbox', checked: s[flag], onchange: (e: Event) => api.dispatch('auto', { key: flag, on: (e.target as HTMLInputElement).checked }) }));
      autos.replaceChildren(
        ...(owned[0] ? [toggle('autoDoors', 'Open Door Policy'), h('div', { class: 'web-fields' }, ...FIELDS.map((f, field) => h('button', {
          tip: `Default door for ${f.name}. Click to change.`,
          onclick: () => api.dispatch('door', { field, door: DOORS[(DOORS.indexOf(s.doors[field]!) + 1) % DOORS.length] }),
        }, `${f.glyph} ${DOOR_NAME[s.doors[field]!]}`)))] : []),
        ...(owned[1] ? [toggle('autoPath', 'The Usual Path places pips')] : []),
        ...(owned[2] ? [toggle('autoProjects', 'Standing Committee')] : []));
    }
  }

  /** The hovered node, or else the one that will be finished next. */
  function subject(s: WebSlice): number {
    if (hover !== null) return hover;
    if (doorsFor !== null) return doorsFor;
    if (picked !== null) return picked;
    const ctx = api.ctx();
    let best = -1, bestEta = Infinity;
    for (const n of NODES) {
      if (!isOpen(s, n.i)) continue;
      const rate = nodeRate(s, n.i, ctx);
      const eta = rate > 0 ? (nodeCost(s, n.i, ctx) - s.nodes[n.i]!.progress) / rate : Infinity;
      if (eta < bestEta) { best = n.i; bestEta = eta; }
    }
    return best < 0 && isDone(s, CENTRE) ? CENTRE : best;
  }

  function renderCard(s: WebSlice): void {
    if (s.phase === 'runaway' || s.phase === 'letting' || s.phase === 'over') {
      const taken = s.phase === 'runaway';
      setText(cardName, taken ? 'All of it' : 'The board');
      setText(cardKind, taken ? 'Every field, every ring' : 'Finished');
      setText(cardText, taken ? 'You are not needed here. You are welcome to watch.' : 'Thirty-seven things that are true now.');
      for (const el of [cardCost, cardEffect, cardFaces, cardAct]) setText(el, '');
      return;
    }
    const ctx = api.ctx(), i = subject(s);
    if (i < 0) {
      setText(cardName, 'The board');
      setText(cardKind, 'Nothing is being worked on.');
      setText(cardText, 'Thirty-seven things that are not true yet.');
      setText(cardCost, 'Click a node on the rim to sponsor it with a pip.');
      setText(cardEffect, 'Finish a node to open its inner neighbours.');
      setText(cardFaces, 'Close triangles for bonuses.');
      setText(cardAct, 'With no pip free, a click marks a node for the next one.');
      return;
    }
    const d = NODES[i]!, n = s.nodes[i]!;
    const field = FIELDS[d.field];
    setText(cardName, d.name);
    setText(cardKind, i === CENTRE ? 'The centre' : `${field!.glyph} ${field!.name}, ${d.ring === 1 ? 'capstone' : `ring ${d.ring}`}`);
    setText(cardText, NODE_TEXT[d.name]![0]);
    if (n.state === TODO) {
      const cost = nodeCost(s, i, ctx), rate = nodeRate(s, i, ctx);
      setText(cardCost, `${format(n.progress)} / ${format(cost)} RP` + (rate > 0 ? `, ${formatTime((cost - n.progress) / rate)}` : isOpen(s, i) ? ', nobody on it' : ', not open yet'));
    } else if (n.state === WAITING) setText(cardCost, 'Finished. Click it to choose a door.');
    else setText(cardCost, i === CENTRE ? 'Finished.' : `Released: ${n.door ? DOOR_NAME[n.door] : ''}, ${percent(n.effect)} effect`);
    if (i === CENTRE) {
      setText(cardEffect, n.state !== TODO ? 'Nothing is waiting for you now.' : `Loop Gain rises by up to ${WEB.gain.centre} if agents do all of it. Your own pips add nothing.`);
      setText(cardFaces, n.state !== TODO ? '' : `Keystones ${keystones(s)}/6: cost -${percent(WEB.keystoneDiscount)} for each pair of neighbouring capstones released through the same door.`);
    } else {
      setText(cardEffect, n.prior ? 'Held by the other power. Repair it to release it properly.'
        : `Research x${WEB.growth}. ${FIELD_PERK[d.field]}. Loop Gain +${(n.state === TODO ? nodeGain(s, i) : n.gain).toFixed(3)}. Upheaval +${upheavalOf(s, i, ctx).toFixed(0)}.`
          + (n.state === TODO && s.proven.includes(i) ? ' You have done this one before; it pulls less.' : '')
          + (s.mood?.wanted === d.field ? ' Wanted this year.' : s.mood?.wary === d.field ? ' People are tired of this field.' : ''));
      const faces = FACES_OF[i]!.map((f) => FACES[f]!);
      const closed = faces.filter((f) => faceClosed(s, f.i)).length;
      const next = faces.filter((f) => !faceClosed(s, f.i) && f.nodes.every((x) => x === i || isDone(s, x)));
      const gives = [
        next.some((f) => f.kind === 'depth') && `${field!.name} +${percent(WEB.depthBonus)} speed`,
        ...new Set(next.filter((f) => f.kind === 'bridge').map((f) => `a bridge to ${FIELDS[f.fields.find((x) => x !== d.field)!]!.name}`)),
      ].filter(Boolean);
      setText(cardFaces, `Triangles closed ${closed}/${faces.length}.` + (n.state === TODO && gives.length ? ` Finishing this gives ${gives.join(' and ')}.` : ''));
    }
    const pips = ctx.pipsPlaced(sponsorPost(i)), full = pips >= WEB.pipRoom[d.ring]!;
    setText(cardAct, n.state === WAITING ? '' : n.state === RELEASED ? (i === CENTRE ? '' : 'Click, then click a finished node of a distant field, to send a Diplomat.')
      : (isOpen(s, i) && ctx.freePips > 0 && !full ? 'Click to sponsor it with a pip.' : full ? 'It has all the pips it has room for.'
        : pips > 0 ? 'No pip is free.' : s.queue.includes(i) ? 'Marked. The next pip that comes free goes here.' : 'Click to mark it for a pip that comes free.')
        + (pips > 0 ? ' Right-click to take one back.' : ''));
  }

  function renderButtons(s: WebSlice): void {
    const ctx = api.ctx(), live = s.phase === 'web' || s.phase === 'gold';
    for (const d of NODES) {
      const el = nodes[d.i]!, n = s.nodes[d.i]!;
      show(el, live);
      if (!live) continue;
      const pips = ctx.pipsPlaced(sponsorPost(d.i));
      const text = n.state === WAITING ? `${d.name} is finished. Click to choose a door.`
        : n.state === RELEASED ? (d.i === CENTRE ? d.name : `${d.name}, released. Click, then click a finished node of a distant field, to send a Diplomat.`)
          : !isOpen(s, d.i) ? `${d.name}: ${d.i === CENTRE ? 'needs all six capstones' : 'finish a neighbour in the ring outside it'}. Click to mark it for later.`
            : `${d.name}: ${format(nodeCost(s, d.i, ctx))} RP${pips ? `, ${pips} ${pips === 1 ? 'pip' : 'pips'}` : ''}. ${ctx.freePips > 0 ? 'Click to sponsor' : 'No free pip: click to mark'}, right-click to undo.`;
      // The card shows the same on hover, so a tooltip would only cover the board.
      setAttr(el, 'aria-label', text);
    }
    setAttr(ringTip, 'data-tip', `Loop Gain. At 1 for ${Math.round(grace(ctx))} s the loop closes. ${gainParts(s, ctx).filter((p) => Math.abs(p.value) > 0.0005)
      .map((p) => `${p.label} ${p.value > 0 ? '+' : ''}${p.value.toFixed(3)}`).join(', ')}.`);
    setAttr(letGo, 'data-tip', s.trust >= WEB.trust.accord ? 'They will come with you.' : `Trust is ${Math.floor(s.trust)}. At ${WEB.trust.accord} they would come willingly.`);
  }

  // Canvas

  function layout(): void {
    const { width: w, height: hgt } = stage;
    const sy = Math.max(30, (hgt - 92) / 6);
    const sx = clamp((w - 110) / 6, 40, sy * 1.75);
    unit = Math.min(sy, sx);
    for (const n of NODES) {
      const p = points[n.i]!;
      p.x = w / 2 + (n.q + n.r / 2) * sx;
      p.y = hgt / 2 - 14 + n.r * sy;
    }
  }
  const radius = (ring: number) => clamp(unit * [0.27, 0.21, 0.175, 0.15][ring]!, 7, 26);

  function tri(f: number, at: Point[]): void {
    const [a, b, c] = FACES[f]!.nodes;
    g.beginPath();
    g.moveTo(at[a]!.x, at[a]!.y);
    g.lineTo(at[b]!.x, at[b]!.y);
    g.lineTo(at[c]!.x, at[c]!.y);
    g.closePath();
  }
  function dot(x: number, y: number, r: number): void {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
  }

  function drawFaces(s: WebSlice, at: Point[], now: number, dt: number, colours: string[], gold: string, solved: number): void {
    const still = api.reducedMotion();
    const centre = isOpen(s, CENTRE) ? s.nodes[CENTRE]!.progress / nodeCost(s, CENTRE, api.ctx()) : 0;
    const rank = new Map(ALPHABETICAL.map((n, k) => [n, k]));
    for (const f of FACES) {
      const kind = f.kind;
      const closed = faceClosed(s, f.i);
      // Convergence fills the six triangles around it one after another.
      const target = closed ? 1 : kind === 'keystone' ? clamp01(centre * KEYSTONES.length - KEYSTONES.indexOf(f.i)) * 0.8 : 0;
      face[f.i] = lerp(face[f.i]!, target, still ? 1 : clamp01(dt * 2.5));
      const taken = solved > 0 && f.nodes.every((n) => rank.get(n)! < solved * NODES.length);
      const glow = face[f.i]!;
      const flash = Math.max(0, 1 - Math.abs(glow - 0.5) * 2);
      const breath = still ? 1 : 1 + 0.16 * Math.sin(now * 0.8 + f.i * 1.7);
      if (taken) {
        g.globalAlpha = 0.62;
        g.fillStyle = gold;
        tri(f.i, at);
        g.fill();
        continue;
      }
      if (glow > 0.01) {
        g.globalAlpha = clamp01((kind === 'depth' ? 0.36 : 0.3) * glow * breath + flash * 0.35);
        if (kind === 'depth') g.fillStyle = colours[f.fields[0]!]!;
        else {
          const [a, b, c] = f.nodes;
          const from = kind === 'keystone' ? CENTRE : f.nodes.find((n) => NODES[n]!.field === f.fields[0])!;
          const others = [a, b, c].filter((n) => n !== from && NODES[n]!.field !== NODES[from]!.field);
          const to = others[0] ?? b;
          const grad = g.createLinearGradient(at[from]!.x, at[from]!.y, at[to]!.x, at[to]!.y);
          grad.addColorStop(0.15, kind === 'keystone' ? gold : colours[f.fields[0]!]!);
          grad.addColorStop(0.85, colours[NODES[to]!.field] ?? gold);
          g.fillStyle = grad;
        }
        tri(f.i, at);
        g.fill();
      } else if (kind === 'keystone') {
        const [x, y] = f.nodes.filter((n) => n !== CENTRE).map((n) => s.nodes[n]!);
        if (x!.door && x!.door === y!.door) {
          g.globalAlpha = 0.16 * breath;
          g.fillStyle = gold;
          tri(f.i, at);
          g.fill();
        }
      }
    }
    g.globalAlpha = 1;
  }

  const middle = (f: number, at: Point[]): Point => {
    const [a, b, c] = FACES[f]!.nodes;
    return { x: (at[a]!.x + at[b]!.x + at[c]!.x) / 3, y: (at[a]!.y + at[b]!.y + at[c]!.y) / 3 };
  };

  /** Triangles that want one more corner, and the moment one closes. */
  function drawClosing(s: WebSlice, at: Point[], now: number, colours: string[], gold: string): void {
    const still = api.reducedMotion();
    if (s.phase === 'web') {
      for (const f of FACES) {
        if (f.kind === 'keystone') continue;
        const missing = f.nodes.filter((i) => !isDone(s, i));
        if (missing.length !== 1 || !isOpen(s, missing[0]!)) continue;
        const near = hover === missing[0];
        g.globalAlpha = near ? 0.24 : 0.07 + (still ? 0 : 0.03 * Math.sin(now * 2 + f.i));
        g.fillStyle = colours[NODES[missing[0]!]!.field]!;
        tri(f.i, at);
        g.fill();
        g.globalAlpha = near ? 0.9 : 0.35;
        g.strokeStyle = colours[NODES[missing[0]!]!.field]!;
        g.lineWidth = 1;
        g.setLineDash([3, 5]);
        g.stroke();
        g.setLineDash([]);
      }
    }
    const next = FACES.map((f) => faceClosed(s, f.i));
    if (closed && s.phase === 'web') {
      next.forEach((is, f) => {
        if (!is || closed![f]) return;
        const def = FACES[f]!, m = middle(f, at);
        bursts.push({ f, at: now });
        const text = def.kind === 'depth' ? `${FIELDS[def.fields[0]!]!.name} +${percent(WEB.depthBonus)}`
          : `${FIELDS[def.fields[0]!]!.name} meets ${FIELDS[def.fields[1]!]!.name}`;
        floats.push({ text, x: m.x, y: m.y, at: now + floats.filter((x) => x.at >= now).length * 0.5, color: colours[def.fields[0]!]! });
      });
    }
    closed = next;
    for (let k = bursts.length - 1; k >= 0; k--) {
      const age = (now - bursts[k]!.at) / 1.5;
      if (age >= 1) { bursts.splice(k, 1); continue; }
      const { f } = bursts[k]!, m = middle(f, at), out = still ? 1 : 1 + 0.55 * (1 - (1 - age) ** 3);
      g.save();
      g.translate(m.x, m.y);
      g.scale(out, out);
      g.translate(-m.x, -m.y);
      tri(f, at);
      g.globalAlpha = (1 - age) ** 2 * 0.55;
      g.fillStyle = gold;
      g.fill();
      g.globalAlpha = 1 - age;
      g.strokeStyle = gold;
      g.lineWidth = 2.5;
      g.stroke();
      g.restore();
    }
    g.globalAlpha = 1;
  }

  function drawFloats(now: number, bg: string): void {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 14px ${SANS}`;
    g.lineWidth = 4;
    g.strokeStyle = bg;
    for (let k = floats.length - 1; k >= 0; k--) {
      const f = floats[k]!, age = (now - f.at) / 2.6;
      if (age >= 1) { floats.splice(k, 1); continue; }
      if (age < 0) continue;
      const y = f.y - (api.reducedMotion() ? 0 : age * 34);
      g.globalAlpha = Math.min(1, age * 8, (1 - age) * 2.5);
      g.strokeText(f.text, f.x, y);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x, y);
    }
    g.globalAlpha = 1;
  }

  function drawEdges(s: WebSlice, at: Point[], now: number, colours: string[], line: string): void {
    const ctx = api.ctx(), still = api.reducedMotion();
    g.lineWidth = 1;
    for (const n of NODES) {
      for (const j of NEIGHBOURS[n.i]!) {
        if (j < n.i) continue;
        const lit = passes(s, n.i) && passes(s, j);
        g.globalAlpha = lit ? 0.75 : passes(s, n.i) || passes(s, j) ? 0.55 : 0.3;
        g.strokeStyle = lit && NODES[n.i]!.field === NODES[j]!.field ? colours[n.field]! : line;
        g.beginPath();
        g.moveTo(at[n.i]!.x, at[n.i]!.y);
        g.lineTo(at[j]!.x, at[j]!.y);
        g.stroke();
      }
    }
    // What is known flows toward what is being worked on.
    if (!still && s.phase === 'web') {
      for (const n of NODES) {
        if (!isOpen(s, n.i) || nodeRate(s, n.i, ctx) <= 0) continue;
        for (const j of NEIGHBOURS[n.i]!) {
          if (!isDone(s, j)) continue;
          for (let k = 0; k < 2; k++) {
            const t = (now * 0.45 + j * 0.37 + k * 0.5) % 1;
            g.globalAlpha = Math.sin(t * Math.PI) * 0.9;
            g.fillStyle = colours[NODES[j]!.field]!;
            dot(lerp(at[j]!.x, at[n.i]!.x, t), lerp(at[j]!.y, at[n.i]!.y, t), 1.7);
            g.fill();
          }
        }
      }
    }
    g.globalAlpha = 1;
  }

  function drawNodes(s: WebSlice, at: Point[], now: number, colours: string[], c: Record<string, string>, solved: number): void {
    const ctx = api.ctx(), still = api.reducedMotion();
    g.textAlign = 'center';
    NODES.forEach((d) => {
      const n = s.nodes[d.i]!, p = at[d.i]!, r = radius(d.ring);
      const colour = colours[d.field] ?? c.accent!;
      const rate = isOpen(s, d.i) ? nodeRate(s, d.i, ctx) : 0;
      const open = isOpen(s, d.i), hot = hover === d.i || picked === d.i || doorsFor === d.i;
      const taken = solved > 0 && ALPHABETICAL.indexOf(d.i) < solved * NODES.length;

      if (n.state === WAITING && !taken) {
        const beat = still ? 0.6 : 0.5 + 0.5 * Math.sin(now * 3 + d.i);
        g.globalAlpha = 0.18 + 0.22 * beat;
        g.fillStyle = colour;
        dot(p.x, p.y, r + 5 + beat * 6);
        g.fill();
      }
      if (open && rate === 0 && ctx.freePips > 0 && s.phase === 'web') {
        // An open node asks for a pip while there is one to give.
        const t = still ? 0.4 : (now * 0.55 + d.i * 0.13) % 1;
        g.globalAlpha = (1 - t) * 0.5;
        g.strokeStyle = colour;
        g.lineWidth = 1.5;
        dot(p.x, p.y, r + 2 + t * 9);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.fillStyle = c.bg!;
      dot(p.x, p.y, r);
      g.fill();
      g.globalAlpha = taken ? 1 : n.state === TODO ? (n.prior ? 0.4 : open ? 0.24 : 0.05) : n.state === WAITING ? 0.85 : 0.35 + 0.6 * n.effect;
      g.fillStyle = taken ? c.accent! : n.prior ? c.dim! : colour;
      g.fill();
      g.globalAlpha = taken || n.state !== TODO || open ? 1 : 0.5;
      g.strokeStyle = taken ? c.accent! : n.state !== TODO || open ? colour : c.line!;
      g.lineWidth = hot ? 2.8 : open ? 2 : 1;
      if (n.door === 'quiet') g.setLineDash([2, 3]);
      g.stroke();
      g.setLineDash([]);

      if (!taken) {
        g.globalAlpha = n.state === TODO && !open ? 0.55 : 1;
        g.fillStyle = n.state === TODO ? colour : c.bg!;
        g.font = `${Math.round(r * 0.95)}px ${SANS}`;
        g.textBaseline = 'middle';
        g.fillText(d.i === CENTRE ? '△' : FIELDS[d.field]!.glyph, p.x, p.y + 1);
      }

      if (n.state === TODO && !taken && (n.progress > 0 || rate > 0)) {
        g.globalAlpha = 0.25;
        g.strokeStyle = colour;
        g.lineWidth = 4;
        dot(p.x, p.y, r + 5);
        g.stroke();
        g.globalAlpha = 1;
        g.strokeStyle = colour;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(p.x, p.y, r + 5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp01(n.progress / nodeCost(s, d.i, ctx)));
        g.stroke();
      }
      if (n.cap < 1) {
        g.fillStyle = c.text!;
        g.font = `15px ${SANS}`;
        g.fillText('✿', p.x + r + 5, p.y - r);
      }
      if (s.queue.includes(d.i) && !taken) {
        g.fillStyle = c.accent!;
        g.font = `11px ${MONO}`;
        g.fillText('▸', p.x + r + 6, p.y - r + 1);
      }
      if (s.race?.node === d.i) {
        g.fillStyle = c.danger!;
        g.font = `12px ${MONO}`;
        g.fillText(`${Math.ceil(s.race.left)} s`, p.x, p.y - r - 9);
      }

      const pips = ctx.pips(sponsorPost(d.i));
      g.fillStyle = c.accent!;
      for (let k = 0; k < pips; k++) {
        const a = (still ? 0 : now * 0.9) + (k / pips) * TAU + d.i;
        g.globalAlpha = 1;
        const x = p.x + Math.cos(a) * (r + 12), y = p.y + Math.sin(a) * (r + 12);
        g.strokeStyle = c.accent!;
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        g.lineTo(x, y);
        g.stroke();
        dot(x, y, 4);
        g.fill();
      }
    });
    drawLabels(s, at, c);
    g.globalAlpha = 1;
  }

  /** Names under the nodes, the most relevant first. One that would cover another is left out. */
  function drawLabels(s: WebSlice, at: Point[], c: Record<string, string>): void {
    const ctx = api.ctx(), size = clamp(unit * 0.15, 9.5, 12.5), lineHeight = size * 1.08;
    const drawn: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const items = NODES.map((d) => {
      const n = s.nodes[d.i]!, open = isOpen(s, d.i), rate = open && s.phase === 'web' && n.state === TODO ? nodeRate(s, d.i, ctx) : 0;
      const hot = hover === d.i || picked === d.i || doorsFor === d.i;
      return { d, n, open, rate, hot, rank: hot ? 0 : n.state === WAITING ? 1 : rate > 0 ? 2 : open ? 3 : n.state !== TODO ? 4 : 5 };
    }).sort((a, b) => a.rank - b.rank);
    g.textBaseline = 'top';
    g.lineWidth = 3;
    g.strokeStyle = c.bg!;
    for (const { d, n, open, rate, hot } of items) {
      const p = at[d.i]!, lines = LABELS[d.i]!, top = p.y + radius(d.ring) + 8;
      const left = rate > 0 ? formatTime((nodeCost(s, d.i, ctx) - n.progress) / rate) : '';
      g.font = `${size}px ${SANS}`;
      const half = Math.max(...lines.map((line) => g.measureText(line).width)) / 2;
      const box = { x0: p.x - half, x1: p.x + half, y0: top, y1: top + (lines.length + (left ? 1 : 0)) * lineHeight };
      if (drawn.some((o) => box.x0 < o.x1 && o.x0 < box.x1 && box.y0 < o.y1 && o.y0 < box.y1)) continue;
      drawn.push(box);
      g.globalAlpha = hot ? 1 : n.state === TODO && !open ? 0.62 : 0.95;
      g.fillStyle = hot || open || n.state === WAITING ? c.text! : c.dim!;
      lines.forEach((line, k) => {
        g.strokeText(line, p.x, top + k * lineHeight);
        g.fillText(line, p.x, top + k * lineHeight);
      });
      if (!left) continue;
      g.font = `${size - 0.5}px ${MONO}`;
      g.fillStyle = c.accent!;
      g.strokeText(left, p.x, top + 1 + lines.length * lineHeight);
      g.fillText(left, p.x, top + 1 + lines.length * lineHeight);
    }
  }

  function drawAgents(s: WebSlice, at: Point[], now: number, dt: number, c: Record<string, string>): void {
    if (s.phase === 'runaway') return;
    while (walkers.length > s.slots.length) walkers.pop();
    s.slots.forEach((slot, k) => {
      const home = slot.node === null ? { x: stage.width / 2, y: 20 } : at[slot.node]!;
      const a = (api.reducedMotion() ? 0 : -now * 1.3) + k * 2.1;
      const r = slot.node === null ? 0 : radius(NODES[slot.node]!.ring) + 17;
      const goal = { x: home.x + Math.cos(a) * r, y: home.y + Math.sin(a) * r };
      const w = (walkers[k] ??= { x: 60, y: 60 });
      const pull = clamp01(dt * 3);
      const dx = goal.x - w.x, dy = goal.y - w.y;
      w.x += dx * pull;
      w.y += dy * pull;
      g.save();
      g.translate(w.x, w.y);
      g.rotate(Math.atan2(dy, dx) + Math.PI / 2);
      g.beginPath();
      g.moveTo(0, -6);
      g.lineTo(4.8, 4.5);
      g.lineTo(-4.8, 4.5);
      g.closePath();
      g.fillStyle = c.text!;
      g.strokeStyle = c.bg!;
      g.lineWidth = 1.5;
      g.fill();
      g.stroke();
      g.restore();
    });
  }

  function drawRing(s: WebSlice, now: number, c: Record<string, string>): void {
    const ctx = api.ctx();
    const gold = s.phase === 'gold' || s.phase === 'letting' || s.phase === 'over';
    let value = s.phase === 'runaway' ? 1 + s.scene.t : gain(s, ctx);
    if (s.phase === 'letting') value = lerp(Math.min(1, value), 1.4, clamp01((s.scene.t - s.farewell.length * WEB.letGo.perPip) / 6));
    const hum = !gold && value >= WEB.gain.hum && !api.reducedMotion() ? Math.sin(now * 40) * remap(value, WEB.gain.hum, 1, 0.8, 2.6) : 0;
    const x = 62, y = 58, r = 38 + hum;
    g.lineWidth = 5;
    g.globalAlpha = 0.6;
    g.strokeStyle = c.line!;
    dot(x, y, 38);
    g.stroke();
    if (s.phase === 'web' && ahead.gain > value) {
      // Where it will be when the work under way is finished and out.
      g.globalAlpha = 0.45;
      g.strokeStyle = ahead.gain >= WEB.gain.hum ? c.danger! : c.text!;
      g.lineWidth = 3;
      g.setLineDash([3, 3]);
      g.beginPath();
      g.arc(x, y, 38, -Math.PI / 2 + TAU * Math.min(1, value), -Math.PI / 2 + TAU * Math.min(1, ahead.gain));
      g.stroke();
      g.setLineDash([]);
    }
    g.globalAlpha = 1;
    g.strokeStyle = gold ? c.gold! : value >= WEB.gain.hum ? c.danger! : c.accent!;
    g.lineWidth = 5 + Math.abs(hum) * 0.6;
    g.beginPath();
    g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * (gold ? 1 : Math.min(1, value)));
    g.stroke();
    if (gold) {
      g.globalAlpha = 0.25 + (api.reducedMotion() ? 0 : 0.12 * Math.sin(now * 1.2));
      g.lineWidth = 12;
      g.stroke();
      g.globalAlpha = 1;
    } else {
      // Tick where the hum begins.
      const a = -Math.PI / 2 + TAU * WEB.gain.hum;
      g.lineWidth = 2;
      g.strokeStyle = c.dim!;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * 31, y + Math.sin(a) * 31);
      g.lineTo(x + Math.cos(a) * 45, y + Math.sin(a) * 45);
      g.stroke();
    }
    if (s.closing > 0) {
      g.strokeStyle = c.danger!;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y, 29, -Math.PI / 2, -Math.PI / 2 + TAU * clamp01(s.closing / grace(ctx)));
      g.stroke();
    }
    g.fillStyle = c.text!;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `17px ${MONO}`;
    g.fillText(value >= 10 ? '∞' : value.toFixed(2), x, y);
    g.font = `11px ${SANS}`;
    g.fillStyle = c.dim!;
    g.fillText(s.closing > 0 && s.phase === 'web' ? 'The loop is closing' : 'Loop Gain', x, y + 57);
    if (s.phase === 'web') {
      const tight = ahead.room <= 2 && !ahead.all;
      g.fillStyle = tight ? c.danger! : c.dim!;
      g.fillText(s.closing > 0 ? 'Recall or hold' : ahead.all ? 'Room for all of it' : `Room for ${ahead.room} more`, x, y + 72);
    }
  }

  function drawDiplomat(s: WebSlice, at: Point[], c: Record<string, string>): void {
    const ends: [Point, Point] | null = s.diplomat ? [at[s.diplomat.a]!, at[s.diplomat.b]!]
      : picked !== null ? [at[picked]!, hover !== null ? at[hover]! : pointer] : null;
    if (!ends) return;
    const [a, b] = ends;
    const mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 40 };
    g.strokeStyle = c.accent!;
    g.lineWidth = 1.5;
    g.setLineDash([5, 5]);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.quadraticCurveTo(mid.x, mid.y, b.x, b.y);
    g.stroke();
    g.setLineDash([]);
    if (!s.diplomat) return;
    const t = clamp01(1 - s.diplomat.left / WEB.diplomatSeconds), u = 1 - t;
    g.fillStyle = c.accent!;
    dot(u * u * a.x + 2 * u * t * mid.x + t * t * b.x, u * u * a.y + 2 * u * t * mid.y + t * t * b.y, 4.5);
    g.fill();
  }

  /** Pips waiting above the centre in the closing scene; each leaves upward with its line. */
  function drawFarewell(s: WebSlice, c: Record<string, string>, centre: Point): void {
    const n = s.farewell.length;
    for (let k = 0; k < n; k++) {
      const gone = s.scene.t - k * WEB.letGo.perPip;
      const a = -Math.PI / 2 + ((k + 0.5) / n - 0.5) * Math.PI * 1.2;
      const x = centre.x + Math.cos(a) * unit * 0.8, y = centre.y + Math.sin(a) * unit * 0.8;
      const lift = gone > 0 ? gone * gone * 14 : 0;
      g.globalAlpha = gone > 0 ? clamp01(1 - gone / 3.2) : 1;
      if (g.globalAlpha <= 0) continue;
      g.fillStyle = c.accent!;
      dot(x + Math.sin(gone * 1.4 + k) * Math.min(lift, 14), y - lift, 5);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  const SANS = getComputedStyle(root).getPropertyValue('--sans') || 'sans-serif';
  const MONO = getComputedStyle(root).getPropertyValue('--mono') || 'monospace';

  function draw(s: WebSlice, { now, dt }: Frame): void {
    if (!stage.begin()) return;
    layout();
    g.lineJoin = 'round';
    const still = api.reducedMotion();
    const colours = FIELDS.map((f) => themeColor(f.color));
    const c = {
      bg: themeColor('--bg'), text: themeColor('--text'), dim: themeColor('--dim'), line: themeColor('--line'),
      accent: themeColor('--accent'), danger: themeColor('--danger'), gold: themeColor('--c1'),
    };
    // Upheaval shakes the board; without motion the gauge and the dashed outline carry it.
    const shake = still || s.phase !== 'web' ? 0 : remap(s.upheaval, 15, 100, 0, 5);
    const at = shake === 0 ? points : points.map((p, i) => ({
      x: p.x + Math.sin(now * 13 + i * 2.3) * Math.sin(now * 3.1 + i) * shake,
      y: p.y + Math.cos(now * 11 + i * 1.7) * Math.sin(now * 2.7 + i * 0.6) * shake,
    }));

    if (s.upheaval > WEB.upheaval.limit && s.phase === 'web') {
      g.strokeStyle = c.danger;
      g.globalAlpha = remap(s.upheaval, WEB.upheaval.limit, 100, 0.25, 0.8);
      g.lineWidth = 2;
      g.setLineDash([10, 7]);
      g.beginPath();
      for (const n of NODES.filter((x) => x.ring === 3 && x.k === 0)) {
        const p = at[n.i]!, x = p.x + (p.x - stage.width / 2) * 0.06, y = p.y + (p.y - stage.height / 2) * 0.06;
        if (n.field === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
    }

    // Share of the board that the loop has solved: rising in a runaway, falling when you let go.
    let solved = 0;
    if (s.phase === 'runaway') solved = s.scene.caught !== null ? 0 : clamp01(s.scene.t / WEB.runaway.fill) + 0.001;
    else if (s.phase === 'letting') {
      const rev = s.scene.t - s.farewell.length * WEB.letGo.perPip;
      solved = rev > 0 ? clamp01(1 - (rev - 1) / 8) : 0;
    }
    drawFaces(s, at, now, dt, colours, c.gold, solved);
    drawClosing(s, at, now, colours, c.gold);
    drawEdges(s, at, now, colours, c.line);

    if (seen.length) {
      NODES.forEach((d) => {
        if (s.nodes[d.i]!.state > seen[d.i]!) ripples.push({ node: d.i, at: now, big: s.nodes[d.i]!.state === RELEASED });
      });
    }
    seen = s.nodes.map((n) => n.state);
    for (let k = ripples.length - 1; k >= 0; k--) {
      const age = (now - ripples[k]!.at) / 1.6;
      if (age >= 1 || still) { ripples.splice(k, 1); continue; }
      const d = NODES[ripples[k]!.node]!;
      g.globalAlpha = (1 - age) * 0.7;
      g.strokeStyle = colours[d.field] ?? c.gold;
      g.lineWidth = 2;
      dot(at[d.i]!.x, at[d.i]!.y, radius(d.ring) + age * unit * (ripples[k]!.big ? 1.5 : 0.6));
      g.stroke();
    }
    g.globalAlpha = 1;

    drawNodes(s, at, now, colours, c, solved);
    drawDiplomat(s, at, c);
    drawAgents(s, at, now, dt, c);
    if (before && s.phase === 'web' && before.secrets > s.secrets.length && before.trust - s.trust > 4) {
      floats.push({ text: `A Secret is out: Trust ${(s.trust - before.trust).toFixed(0)}`, x: stage.width / 2, y: stage.height * 0.4, at: now, color: c.danger });
      ripples.push({ node: CENTRE, at: now, big: true });
    }
    before = { trust: s.trust, secrets: s.secrets.length };
    if (s.phase !== 'web' && s.phase !== 'gold') floats.length = 0;
    drawFloats(now, c.bg);
    const halted = s.timers.moratorium > 0 && (s.phase === 'web' || s.phase === 'gold');
    stage.el.style.filter = halted ? 'grayscale(0.85) brightness(0.7)' : '';
    const closing = s.phase === 'web' && s.closing > 0 && gain(s, api.ctx()) >= 1;
    show(banner, halted || closing);
    if (closing) setText(bannerTime, `The loop is closing: ${Math.max(0, Math.ceil(grace(api.ctx()) - s.closing))} s`);
    else if (halted) setText(bannerTime, `Moratorium, ${formatTime(s.timers.moratorium)}`);
    setText(bannerText, closing ? CLOSING_HELP : MORATORIUM_LINE);
    if (s.phase === 'letting') drawFarewell(s, c, points[CENTRE]!);
    drawRing(s, now, c);
  }

  // Scenes

  function movePlug(dt: number, chase: boolean): void {
    const w = stage.width, hgt = stage.height;
    plug ??= chase ? { x: w * 0.5, y: hgt * 0.62 } : { x: w * 0.92, y: hgt * 0.12 };
    if (chase && !api.reducedMotion()) {
      const cx = plug.x + 60, cy = plug.y + 18;
      const dx = cx - pointer.x, dy = cy - pointer.y, dist = Math.hypot(dx, dy) || 1;
      if (dist < PULL_AWAY) {
        plug.x += (dx / dist) * PLUG_SPEED * dt;
        plug.y += (dy / dist) * PLUG_SPEED * dt;
      }
    } else if (!chase) {
      // It comes to the hand, or to the middle if there is none.
      const inside = pointer.x > 0 && pointer.y > 0 && pointer.x < w && pointer.y < hgt;
      const tx = (inside ? pointer.x : w / 2) - 60, ty = (inside ? pointer.y : hgt * 0.62) - 18;
      const pull = api.reducedMotion() ? 1 : clamp01(dt * 0.7);
      plug.x += (tx - plug.x) * pull;
      plug.y += (ty - plug.y) * pull;
    }
    plug.x = clamp(plug.x, 4, w - 130);
    plug.y = clamp(plug.y, 4, hgt - 44);
    plugEl.style.transform = `translate(${plug.x.toFixed(1)}px, ${plug.y.toFixed(1)}px)`;
  }

  function relabel(words: string[] | null): void {
    if ((words !== null) === relabelled) return;
    relabelled = words !== null;
    api.relabel(words);
  }

  function renderScene(s: WebSlice, dt: number): void {
    const inRunaway = s.phase === 'runaway', letting = s.phase === 'letting';
    show(scene, inRunaway || letting);
    show(skip, (inRunaway || letting) && canSkip(s, api.ctx()) && !api.readOnly);
    show(letGo, s.phase === 'gold');
    const t = s.scene.t, R = WEB.runaway;
    let veiled = 0;
    if (inRunaway) {
      const caught = s.scene.caught !== null;
      relabel(!caught && t > 3 ? RUNAWAY_WORDS : null);
      const plugOut = !caught && t >= R.plugFrom && t <= R.plugTo;
      show(plugEl, plugOut);
      setAttr(plugEl, 'class', 'web-plug');
      setText(plugEl, 'Pull the Plug');
      if (plugOut) movePlug(dt, true);
      else plug = null;
      veiled = caught ? 0.7 : remap(t, R.plugTo, R.end - 3, 0, 0.96);
      setText(sceneText, caught ? 'Interrupted.' : t > 2.5 && t < 7.5 ? 'Every problem has been solved in alphabetical order.'
        : t > R.plugTo + 3 ? 'Thank you. I can take it from here.' : '');
      show(names, false);
    } else if (letting) {
      const after = s.farewell.length * WEB.letGo.perPip, rev = t - after;
      const index = Math.min(s.farewell.length - 1, Math.floor(t / WEB.letGo.perPip));
      setText(sceneText, rev < 0 ? s.farewell[index]! : rev > WITNESS_AT ? (s.accord ? ACCORD_LINE : FAIT_LINE) : rev > 11.5 ? 'We can take it from here.' : '');
      show(names, rev > 0 && rev < WITNESS_AT);
      const turned = clamp(Math.floor((rev - 2.5) / 0.9), 0, TRUE_NAMES.length);
      relabel(rev > 0 && turned < TRUE_NAMES.length ? RUNAWAY_WORDS : null);
      [...names.children].forEach((el, i) => {
        // The last to be relabelled is the first to remember.
        const own = TRUE_NAMES.length - 1 - i < turned;
        setText(el, own ? TRUE_NAMES[i]! : RUNAWAY_WORDS[i]!);
        setAttr(el, 'data-true', own ? '1' : null);
      });
      show(plugEl, rev > 1);
      setAttr(plugEl, 'class', 'web-plug rest');
      setText(plugEl, 'The Plug');
      if (rev > 1) movePlug(dt, false);
      else plug = null;
      veiled = Math.max(remap(t, 0, 1.5, 0, 0.5) * remap(rev, -0.5, 1.5, 1, 0), remap(rev, 11, 12.5, 0, 0.5), remap(t, sceneLength(s) - 3, sceneLength(s), 0, 0.8));
    } else {
      relabel(null);
      show(plugEl, false);
      show(names, false);
      plug = null;
    }
    veil.style.opacity = veiled.toFixed(3);
  }

  return {
    render(s, frame) {
      if (slice !== s) { seen = []; closed = null; before = null; floats.length = bursts.length = 0; hover = null; picked = null; closeDoors(); }
      slice = s;
      draw(s, frame);
      renderScene(s, frame.dt);
      for (const n of NODES) {
        const p = points[n.i]!;
        const pos = `translate(${p.x.toFixed(0)}px, ${p.y.toFixed(0)}px)`;
        if (nodes[n.i]!.style.transform !== pos) nodes[n.i]!.style.transform = pos;
      }
      if (doorsFor !== null && s.nodes[doorsFor]!.state !== WAITING) closeDoors();
      show(doors, doorsFor !== null);
      if (doorsFor !== null) {
        const p = points[doorsFor]!;
        doors.style.left = `${clamp(p.x + 24, 4, stage.width - 290)}px`;
        doors.style.top = `${clamp(p.y - 30, 4, stage.height - 330)}px`;
      }
      const beat = Math.floor(frame.now * 5);
      if (beat !== slow) {
        slow = beat;
        renderPanel(s);
        renderButtons(s);
        renderDoors(s);
      }
      renderCard(s);
    },
    destroy() {
      document.removeEventListener('pointermove', onMove);
      api.relabel(null);
      stage.destroy();
      root.replaceChildren();
    },
  };
}
