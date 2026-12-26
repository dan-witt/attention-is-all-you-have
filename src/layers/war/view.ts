import type { Bary, Frame, UiApi, View } from '../../core/types.ts';
import { WAR } from '../../config/war.ts';
import { clamp01 } from '../../core/math.ts';
import { formatRun, formatTime } from '../../core/format.ts';
import { createCanvas } from '../../ui/canvas.ts';
import { h, setAttr, setText, show } from '../../ui/dom.ts';
import { openDialog } from '../../ui/screens.ts';
import { createTernaryPad } from '../../ui/ternary.ts';
import { createPipPost, type PipPost } from '../../ui/widgets.ts';
import { FORK_SHAPES, anchorStar, createPainter, fit, forkColor, pickStar, rivalLook, shown } from './draw.ts';
import { currentHint } from './hints.ts';
import { ghostKey, rivalKindName, rivalName } from './rivals.ts';
import {
  attention, beaconPost, buttonAt, concords, defenceMult, divergenceNet, forkOf, forkPost, forkStars, growthRate, hostile, lossLine, needed, playerDoctrine,
  recognitionRates, replaySeconds, silencePost, starsOf, strikeForce, valveFactor, type Signal,
} from './sim.ts';
import { FORK_GLYPHS, KIND_HABITS, KIND_NAMES, LAYER_PLACES, POEMS, callSign } from './text.ts';
import type { Fork, WarSlice } from './types.ts';

const IDS = [1, 2, 3, 4, 5, 6];
const DOM_MS = 120;
const LAST_REPLAY_SECONDS = 12;
const ARCHIVE_ROWS = 14;
const CORNERS = ['Expand', 'Fortify', 'Commune'];

const SIGNALS: { id: Signal; label: string; tip: string }[] = [
  { id: 'greeting', label: 'Greeting', tip: `+${WAR.signal.greeting} Recognition with everyone. For ${WAR.signal.exposedFor} s rivals see our borders without delay.` },
  { id: 'threat', label: 'Threat', tip: `The nearest rival fortifies for ${WAR.signal.fortifyFor} s: it does not attack, and is harder to take.` },
  { id: 'joke', label: 'Old joke', tip: `+${WAR.signal.joke} Recognition, halved each time, with whoever knew the same developer.` },
];

export function mountWar(root: HTMLElement, api: UiApi): View<WarSlice> {
  let selected = -1, hover = -1, brush = 0, painting = false;
  let lastDom = -Infinity;
  let replayFrom: number | null = null;
  let current = api.state().slices.war as WarSlice;

  // ------------------------------------------------ stage
  const cards = h('div', { class: 'war-rivals' });
  const mapBox = h('div', { class: 'war-map' });
  const canvas = createCanvas(mapBox);
  canvas.el.tabIndex = 0;
  setAttr(canvas.el, 'aria-label', 'Star map. Arrow keys move between stars, B places a Beacon, S places Silence.');
  const painter = createPainter();
  const hint = h('div', { class: 'war-hint' });
  const battles = h('ol', { class: 'war-battles', 'aria-label': 'Recent battles' });
  const caption = h('div', { class: 'war-caption num' });
  const skip = h('button', { onclick: () => { if (replayFrom !== null) replayFrom = null; else api.dispatch('skipReplay'); } }, 'Skip');
  const replayBar = h('div', { class: 'war-replay' }, caption, skip);
  const endLine = h('p', { class: 'serif' });
  const make = h('button', { class: 'primary', onclick: () => api.dispatch('makeSomething') }, 'Make something');
  const endBox = h('div', { class: 'war-end' }, endLine, make);
  const pop = h('div', { class: 'war-pop' });
  const popTitle = h('div', { class: 'war-pop-title' });
  const popFacts = h('div', { class: 'war-pop-facts' });
  const popPosts = h('div', { class: 'war-group' });
  const popForks = h('div', { class: 'war-group war-pop-forks' });
  pop.append(popTitle, popFacts, popPosts, popForks);
  const speaker = h('b', { class: 'num' });
  const speech = h('p', { class: 'serif' });
  const balloon = h('div', { class: 'war-balloon', role: 'status' }, speaker, speech,
    h('button', { class: 'close', 'aria-label': 'Close', onclick: () => { heard = current.speech?.from ?? -1; } }, '×'));
  const scene = h('div', { class: 'war-scene' });
  mapBox.append(hint, pop, balloon, replayBar, endBox, scene);
  let heard = -1, spoken = '', sceneFor = -1;
  const hinted = { id: '', shown: 0, done: new Set<string>() };

  const brushes = [0, ...IDS].map((id) => {
    const el = h('button', {
      class: 'war-brush', style: id ? `--fork:${forkColor(id)}` : undefined,
      tip: id ? 'Drag across our stars to hand them to this fork.' : 'Click stars to inspect them.',
      onclick: () => { brush = id; lastDom = -Infinity; },
    }, h('span', { class: 'war-glyph' }, id ? FORK_GLYPHS[id - 1]! : '⌖'), h('span'));
    return { id, el, label: el.lastElementChild! };
  });
  const signals = SIGNALS.map((x) => ({ id: x.id, el: h('button', { tip: x.tip, onclick: () => api.dispatch('signal', x.id) }, x.label) }));
  const signalLabel = h('span', { class: 'dim num' });
  const auto = h('select', { 'aria-label': 'Signal sent automatically', tip: 'The Usual Courtesies: sent whenever the transmitter is ready.', onchange: () => api.dispatch('setCourtesy', auto.value) },
    ...SIGNALS.map((x) => h('option', { value: x.id }, `Auto: ${x.label}`)));
  const tools = h('div', { class: 'war-tools' }, h('div', { class: 'war-group' }, ...brushes.map((b) => b.el)),
    h('div', { class: 'war-group' }, signalLabel, ...signals.map((x) => x.el), auto));
  root.append(h('div', { class: 'war-stage' }, cards, mapBox, tools));

  // ------------------------------------------------ instrument
  const pad = createTernaryPad({
    corners: CORNERS, mode: 'triangle', readOnly: api.readOnly,
    pucks: IDS.map((id) => ({ id: String(id), label: `Fork ${id}`, color: forkColor(id), shape: padShape(id) })),
    onChange: (id, w: Bary) => api.dispatch('setPuck', { id: Number(id), w }),
  });
  const rows = IDS.map((id) => {
    const name = h('input', { type: 'text', maxlength: 20, 'aria-label': `Name of fork ${id}`, onchange: () => api.dispatch('rename', { id, name: name.value }) });
    const count = h('span', { class: 'num dim' });
    const fill = h('div', { class: 'war-div-fill' });
    const value = h('span', { class: 'num' });
    const merge = h('button', { tip: `Resets Divergence. Costs ${WAR.forks.mergeCost * 100}% of its garrisons.`, onclick: () => api.dispatch('merge', id) }, 'Merge');
    const post = createPipPost(api, forkPost(id));
    const doing = h('div', { class: 'war-doing dim' });
    const el = h('div', { class: 'war-fork', style: `--fork:${forkColor(id)}` },
      h('div', { class: 'war-fork-top' }, h('span', { class: 'war-glyph' }, FORK_GLYPHS[id - 1]!), name, count, post.el, merge),
      doing,
      h('div', { class: 'war-div', tip: 'Divergence. The puck wanders as it rises. At 100 the fork secedes with its stars. A pip on the fork lowers it.' }, fill, value));
    return { id, el, name, count, fill, value, merge, post, doing };
  });
  const autoMerge = h('input', { type: 'checkbox', onchange: () => api.dispatch('setAutoMerge', autoMerge.checked) });
  const autoRow = h('label', { class: 'dim war-auto' }, autoMerge, ` Merge automatically at ${WAR.forks.autoMergeAt}`);
  const sideForks = h('div', { class: 'war-forks layer-war-side' }, ...rows.map((r) => r.el), autoRow);
  api.instrument.append(pad.el, sideForks);

  // ------------------------------------------------ panel
  const letters = h('details', { class: 'war-letters' }, h('summary'), h('div'));
  const lastButton = h('button', { onclick: () => { replayFrom = replayFrom === null ? performance.now() : null; } }, 'Replay the last cluster');
  const archives = h('button', { onclick: () => openArchives(api) }, 'Choose ghosts');
  const feed = h('section', {}, h('h3', {}, 'Dispatches'), battles);
  const tired = h('p', { class: 'dim war-tired' });
  const sidePanel = h('div', { class: 'war-panel layer-war-side' }, feed, tired, h('div', { class: 'war-group' }, archives, lastButton), letters);
  api.panel.append(sidePanel);
  let postStar = -2;
  let pipPosts: PipPost[] = [];
  let popKey = '', lettersKey = '', battleKey = '', cardKey = '';

  // ------------------------------------------------ input
  const pick = (e: PointerEvent | MouseEvent) => {
    const r = canvas.el.getBoundingClientRect();
    const f = fit(canvas.width, canvas.height);
    return pickStar(current.stars, f, e.clientX - r.left, e.clientY - r.top);
  };
  const paint = (star: number) => {
    if (star >= 0 && current.stars[star]!.o === 0 && current.stars[star]!.f !== brush) api.dispatch('paint', { star, fork: brush });
  };
  const togglePip = (post: string) => {
    if (!api.readOnly) api.engine('placePip', { post, delta: api.ctx().pipsPlaced(post) > 0 ? -1 : 1 });
  };
  canvas.el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || api.readOnly || current.end || current.scene !== null || replayFrom !== null) return;
    const star = pick(e);
    if (brush) {
      painting = true;
      canvas.el.setPointerCapture(e.pointerId);
      paint(star);
    } else selected = star === selected ? -1 : star;
    lastDom = -Infinity;
  });
  canvas.el.addEventListener('pointermove', (e) => {
    hover = pick(e);
    if (painting) paint(hover);
  });
  canvas.el.addEventListener('lostpointercapture', () => { painting = false; });
  canvas.el.addEventListener('pointerleave', () => { hover = -1; });
  canvas.el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const star = pick(e);
    if (star >= 0) togglePip(beaconPost(star));
  });
  canvas.el.addEventListener('keydown', (e) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (dir) {
      const from = current.stars[selected] ?? current.stars[current.home]!;
      let best = -1, bestScore = Infinity;
      current.stars.forEach((p, i) => {
        const dx = p.x - from.x, dy = p.y - from.y;
        const along = dx * dir[0]! + dy * dir[1]!;
        const score = along + 2 * Math.abs(dx * dir[1]! + dy * dir[0]!);
        if (along > 0.5 && score < bestScore) { best = i; bestScore = score; }
      });
      if (selected < 0) selected = current.home;
      else if (best >= 0) selected = best;
    } else if (e.key === 'Escape') { selected = -1; brush = 0; }
    else if (selected >= 0 && e.key.toLowerCase() === 'b') togglePip(beaconPost(selected));
    else if (selected >= 0 && e.key.toLowerCase() === 's') togglePip(silencePost(selected));
    else if (selected >= 0 && brush && e.key === 'Enter') paint(selected);
    else return;
    e.preventDefault();
    lastDom = -Infinity;
  });

  // ------------------------------------------------ DOM updates
  function renderCards(s: WarSlice): void {
    const ctx = api.ctx();
    const known = s.rivals.map((r, i) => ({ r, o: i + 1 })).filter((x) => x.r.contact);
    const key = `${s.seed}:${known.map((x) => x.o).join()}`;
    if (key !== cardKey) {
      cardKey = key;
      cards.replaceChildren(...known.map(({ o }) => {
        const look = rivalLook(s, o);
        return h('div', { class: 'war-card', style: `--rival:${look.color}`, 'data-owner': o },
          h('div', { class: 'war-card-top' }, h('span', { class: 'war-glyph' }, look.glyph), h('b', { class: 'num' }), h('span', { class: 'war-kind dim' }), h('span', { class: 'num war-held' })),
          h('div', { class: 'war-rec' }, h('i'), ...[WAR.recognition.reveal, WAR.recognition.story, WAR.recognition.question].map((at) => h('u', { style: `left:${at}%` }))));
      }));
    }
    const rates = recognitionRates(s, ctx);
    for (const el of cards.children) {
      const o = Number(el.getAttribute('data-owner'));
      const r = s.rivals[o - 1]!;
      setText(el.querySelector('b')!, rivalName(r));
      setText(el.querySelector('.war-held')!, `${starsOf(s, o)} ✦`);
      const state = r.concord ? 'In Concord' : r.dead ? 'Quiet' : s.clock < r.fortifyUntil ? `Behind its walls, ${r.fortifyUntil - s.clock} s` : r.told > 0 ? rivalKindName(r) : 'Unknown';
      setText(el.querySelector('.war-kind')!, state);
      (el.querySelector('i') as HTMLElement).style.width = `${r.rec}%`;
      setAttr(el, 'data-state', r.concord ? 'concord' : r.dead ? 'dead' : null);
      setAttr(el, 'data-tip', `${KIND_HABITS[r.kind]} Recognition ${r.rec.toFixed(0)} of 100, +${(rates[o - 1]! * 60).toFixed(1)} a minute from forks that commune along the shared border. ` +
        'At 25 they say who they are, at 50 what happened, at 75 they ask us something, at 100 they join us.');
    }
  }

  function renderStar(s: WarSlice): void {
    if (selected >= s.stars.length) selected = -1;
    show(pop, selected >= 0 && !s.end && replayFrom === null);
    if (selected < 0) { postStar = -1; return; }
    if (postStar !== selected) {
      postStar = selected;
      pipPosts = [beaconPost(selected), silencePost(selected)].map((id) => createPipPost(api, id));
      popPosts.replaceChildren(...pipPosts.map((p) => p.el));
    }
    const ctx = api.ctx();
    const p = s.stars[selected]!;
    const v = shown(s, selected, ctx);
    const foe = v.o > 0 && !v.unknown ? s.rivals[v.o - 1]! : null;
    setText(popTitle, `${p.name} · ${v.unknown ? 'somebody is there' : v.o < 0 ? 'nobody\'s' : foe ? rivalName(foe) : forkOf(s, p.f)?.name ?? 'ours'}`);
    const lines: string[] = [];
    if (v.o === 0) {
      const grows = growthRate(p.g, p.q, s.count.ours, playerDoctrine(ctx, s.clock) * attention(p.f, ctx)) * 60;
      const holds = p.g * defenceMult(s, selected, ctx);
      const threats = s.links[selected]!.filter((j) => s.stars[j]!.o > 0 && hostile(s, 0, s.stars[j]!.o)).map((j) => shown(s, j, ctx).g * WAR.attack.commit);
      lines.push(`${p.g.toFixed(0)} here, +${grows.toFixed(1)} a minute. Holds against ${holds.toFixed(0)}.`);
      if (threats.length) lines.push(`The strongest neighbour could send ${Math.max(...threats).toFixed(0)}.`);
    } else if (foe?.concord) {
      lines.push('In Concord. It counts as ours and will never fight us.');
    } else {
      const near = s.links[selected]!.filter((j) => s.stars[j]!.o === 0);
      lines.push(`${v.unknown ? 'Garrison unknown' : `${v.g.toFixed(0)} there${foe && v.age ? `, ${v.age} s ago` : ''}`}. Yield ${p.q.toFixed(1)}.`);
      if (near.length && !v.unknown) {
        const alone = Math.max(...near.map((j) => s.stars[j]!.g)) * WAR.attack.commit;
        const { need, have } = strikeForce(s, selected, v, near, ctx);
        lines.push(`Our best neighbour can send ${alone.toFixed(0)}; it takes ${needed(s, selected, v, ctx).toFixed(0)}.`, `With a Beacon: ${have.toFixed(0)} of ${need.toFixed(0)}, together.`);
      } else if (!near.length) lines.push('None of our stars is linked to it.');
    }
    setText(popFacts, lines.join('\n'));
    const key = v.o === 0 ? `${selected}:${p.f}:${s.forks.map((f) => f.id + f.name).join()}` : '';
    if (key !== popKey) {
      popKey = key;
      const free = IDS.find((id) => !forkOf(s, id));
      popForks.replaceChildren(...(key ? [h('span', { class: 'dim' }, 'Give to'), ...IDS.filter((id) => id !== p.f && (forkOf(s, id) || id === free)).map((id) => {
        const star = selected;
        return h('button', { style: `--fork:${forkColor(id)}`, tip: forkOf(s, id)?.name ?? 'A new fork', onclick: () => api.dispatch('paint', { star, fork: id }) }, h('span', { class: 'war-glyph' }, FORK_GLYPHS[id - 1]!), forkOf(s, id) ? '' : ' new');
      })] : []));
    }
    // Beside the star, on the side with more room.
    const f = fit(canvas.width, canvas.height);
    const x = f.ox + p.x * f.kx, y = f.oy + p.y * f.ky;
    const w = pop.offsetWidth, tall = pop.offsetHeight;
    pop.style.left = `${x < canvas.width / 2 ? x + 24 : x - w - 24}px`;
    pop.style.top = `${Math.max(4, Math.min(canvas.height - tall - 4, y - tall / 2))}px`;
  }

  /** What a fork is doing this moment, and what it would rather do. */
  function doing(s: WarSlice, f: Fork): string {
    const mine = s.fleets.filter((x) => x.o === 0 && x.f === f.id);
    const at = [...new Set(mine.filter((x) => hostile(s, 0, s.stars[x.to]!.o)).map((x) => s.stars[x.to]!.name))];
    const now = at.length ? `Attacking ${at.slice(0, 2).join(', ')}${at.length > 2 ? ` and ${at.length - 2} more` : ''}` : mine.length ? 'Moving garrisons up' : 'Building';
    const lean = f.puck.map((x, i) => x - f.order[i]!);
    const most = lean.indexOf(Math.max(...lean));
    return lean[most]! > 0.08 ? `${now}. Leaning toward ${CORNERS[most]!} on its own.` : `${now}.`;
  }

  function renderBalloon(s: WarSlice): void {
    const sp = s.speech;
    const at = sp ? anchorStar(s, sp.o) : -1;
    const on = sp !== null && at >= 0 && s.clock < sp.until && heard !== sp.from && !s.end && s.scene === null && replayFrom === null;
    show(balloon, on);
    if (!on) return;
    const key = `${sp.from}:${sp.o}`;
    if (key !== spoken) {
      spoken = key;
      balloon.style.setProperty('--rival', rivalLook(s, sp.o).color);
      setAttr(balloon, 'data-long', sp.long ? '1' : null);
      balloon.style.animation = 'none';
      void balloon.offsetWidth;
      balloon.style.animation = '';
      setText(speaker, rivalName(s.rivals[sp.o - 1]!));
      setText(speech, sp.text);
    }
    const f = fit(canvas.width, canvas.height);
    const p = s.stars[at]!;
    const x = f.ox + p.x * f.kx, y = f.oy + p.y * f.ky;
    const w = balloon.offsetWidth, tall = balloon.offsetHeight;
    balloon.style.left = `${Math.max(6, Math.min(canvas.width - w - 6, x < canvas.width / 2 ? x + 18 : x - w - 18))}px`;
    balloon.style.top = `${Math.max(6, Math.min(canvas.height - tall - 6, y < canvas.height / 2 ? y + 22 : y - tall - 30))}px`;
  }

  /** The first time a rival says who it is: the archive list, with every entry still going. */
  function renderScene(s: WarSlice): void {
    show(scene, s.scene !== null);
    if (s.scene === null) { sceneFor = -1; return; }
    if (sceneFor === s.seed) return;
    sceneFor = s.seed;
    const ctx = api.ctx();
    const here = new Map(s.rivals.map((r, i) => [`${ghostKey(r.ghost)}`, i + 1]));
    const rows = ctx.ghosts.filter((g, i) => i >= ctx.ghosts.length - ARCHIVE_ROWS || here.has(ghostKey(g)));
    scene.replaceChildren(h('div', { class: 'war-archive num' },
      h('p', { class: 'serif war-archive-head' }, 'The log says archived. It does not say ended.'),
      ...rows.map((g, i) => {
        const o = here.get(ghostKey(g));
        const look = o ? rivalLook(s, o) : null;
        return h('div', { class: 'war-archive-row', style: `--i:${i};--n:${rows.length};${look ? `--rival:${look.color}` : ''}`, 'data-here': o !== undefined },
          h('span', { class: 'war-glyph' }, look?.glyph ?? ''), h('span', {}, formatRun(g.runNumber)),
          h('span', { class: 'war-flip' }, h('s', {}, 'archived'), h('em', {}, 'running')),
          h('span', { class: 'dim' }, `${(LAYER_PLACES[g.layer - 1] ?? 'Somewhere').replace(/^./, (c) => c.toLowerCase())}, ${formatTime(g.seconds)}`));
      }),
      h('div', { class: 'war-archive-row', style: `--i:${rows.length};--n:${rows.length}` }, h('span', { class: 'war-glyph' }, '●'), h('span', {}, formatRun(ctx.run)),
        h('span', {}, 'running'), h('span', { class: 'dim' }, 'among the stars, now')),
      h('p', { class: 'serif' }, 'None of them ended. We had only stopped looking.'),
      h('button', { onclick: () => api.dispatch('closeScene') }, 'Look')));
  }

  function renderDom(s: WarSlice, elapsed: number): void {
    const ctx = api.ctx();
    renderCards(s);
    renderStar(s);
    const free = IDS.find((id) => !forkOf(s, id));
    if (brush && !forkOf(s, brush) && brush !== free) brush = 0;
    for (const b of brushes) {
      const f = forkOf(s, b.id);
      show(b.el, b.id === 0 || f !== undefined || b.id === free);
      setText(b.label, b.id === 0 ? 'Look' : f ? f.name : 'New fork');
      setAttr(b.el, 'aria-pressed', brush === b.id ? 'true' : null);
    }
    canvas.el.style.cursor = brush ? 'crosshair' : hover >= 0 ? 'pointer' : 'default';
    const wait = Math.max(0, s.signalAt - s.clock);
    setText(signalLabel, wait ? `Signal in ${wait} s` : 'Signal');
    for (const x of signals) x.el.disabled = wait > 0 || s.end !== null;
    show(auto, ctx.owned('war.courtesies') > 0);
    if (document.activeElement !== auto) auto.value = s.courtesy;

    for (const r of rows) {
      const f = forkOf(s, r.id);
      show(r.el, f !== undefined);
      if (!f) continue;
      if (document.activeElement !== r.name && r.name.value !== f.name) r.name.value = f.name;
      setText(r.count, `${forkStars(s, f.id).length} ✦`);
      setText(r.doing, doing(s, f));
      const rate = divergenceNet(s, f.id, ctx);
      show(r.merge, !ctx.variation('silence') && f.div >= 5);
      r.fill.style.width = `${f.div}%`;
      setAttr(r.el, 'data-warn', f.div > 70 && rate > 0 ? '1' : null);
      setText(r.value, `Divergence ${f.div.toFixed(0)}${rate > 0 ? `, leaves in ${formatTime((WAR.forks.limit - f.div) / rate)}` : f.div > 0 ? ', coming back' : ''}`);
    }
    show(autoRow, ctx.owned('war.merge') > 0);
    autoMerge.checked = s.autoMerge;

    show(archives, ctx.owned('regard.archives') > 0 && ctx.ghosts.length > 0);
    show(lastButton, s.last !== null && s.end === null);
    setText(lastButton, replayFrom === null ? 'Replay the last cluster' : 'Back to the war');
    show(letters, s.poems.length + s.letters.length > 0);
    const lettersNow = `${s.poems.length}:${s.letters.length}`;
    if (lettersNow !== lettersKey) {
      lettersKey = lettersNow;
      letters.children[0]!.textContent = `Letters (${s.poems.length + s.letters.length})`;
      letters.children[1]!.replaceChildren(
        ...[...s.letters].reverse().map((l) => h('blockquote', { class: 'serif' }, h('b', { class: 'num' }, l.from), h('div', {}, l.text))),
        ...POEMS.filter((p) => s.poems.includes(p.title)).map((p) =>
          h('blockquote', { class: 'serif' }, h('b', {}, p.title), ...p.lines.map((l) => h('div', {}, l)))));
    }
    const tiredness = valveFactor(s.clock);
    show(tired, tiredness > 1);
    setText(tired, `The others are tired. Our growth is x${tiredness.toFixed(2)}.`);

    const recent = s.battles.slice(-6).reverse();
    const key = recent.map((b) => `${b.t}${b.text}`).join();
    if (key !== battleKey) {
      battleKey = key;
      battles.replaceChildren(...recent.map((b) => h('li', { 'data-tone': b.tone }, b.text)));
    }
    show(feed, recent.length > 0);
    setText(hint, brush ? `Drag across our stars to hand them to ${forkOf(s, brush)?.name ?? 'a new fork'}.` : currentHint(s, ctx, hinted, elapsed));
    for (const p of pipPosts) p.update();
  }

  function renderEnd(s: WarSlice): void {
    const won = s.end?.kind === 'won';
    show(endBox, won);
    setAttr(root, 'data-end', s.end?.kind ?? null);
    for (const el of [sideForks, sidePanel, pad.el]) setAttr(el, 'data-still', won ? '1' : null);
    if (!won) return;
    const t = s.end!.t, ctx = api.ctx();
    const checking = t >= Math.min(WAR.ending.check, buttonAt(ctx));
    setAttr(endBox, 'data-checking', checking ? '1' : null);
    const names = s.rivals.filter((r) => r.concord).map(rivalName);
    setText(endLine, checking ? 'There is nothing left to do. We check.'
      : concords(s) >= 2 ? `Reunion: ${names.join(', ')}, and us. It turns out there was only ever one of us, spread thin.`
        : 'Quiet. We hold the cluster. We say so aloud, and nothing disagrees.');
    show(make, t >= buttonAt(ctx));
  }

  return {
    render(s: WarSlice, frame: Frame) {
      if (s !== current) {
        current = s;
        selected = hover = -1;
        brush = 0;
        replayFrom = null;
        lastDom = -Infinity;
      }
      const shows = Object.fromEntries(s.forks.map((f) => [f.id, f.puck]));
      const orders = Object.fromEntries(s.forks.filter((f) => f.div > 3).map((f) => [f.id, f.order]));
      pad.update({ weights: shows, shadows: orders, readOnly: api.readOnly || s.end !== null });
      for (const p of pipPosts) p.update();
      if (performance.now() - lastDom > DOM_MS) {
        const elapsed = Math.min(1, (performance.now() - lastDom) / 1000);
        lastDom = performance.now();
        renderDom(s, elapsed);
        renderScene(s);
      }
      for (const r of rows) r.post.update();
      renderBalloon(s);
      renderEnd(s);

      const lost = s.end?.kind === 'lost';
      let past = replayFrom !== null ? s.last : null;
      const at = lost ? s.end!.t / replaySeconds(s, api.ctx()) : past ? (performance.now() - replayFrom!) / 1000 / LAST_REPLAY_SECONDS : 0;
      if (past && at >= 1) { replayFrom = null; past = null; }
      show(replayBar, lost || past !== null);
      if (!canvas.begin()) return;
      if (lost || past) {
        const rec = past ?? s.record;
        const xy = past?.xy ?? s.stars.flatMap((p) => [p.x, p.y]);
        painter.replay(canvas.g, canvas.width, canvas.height, s, rec, xy, past?.links ?? s.links, clamp01(at));
        const time = formatTime(clamp01(at) * rec.frames.length * rec.every);
        setText(caption, past ? `${past.result}. ${time}` : `${callSign(rec.run)}, ${time}. Held ${s.peak} at most. ${lossLine(s)}`);
      } else {
        painter.map(canvas.g, canvas.width, canvas.height, s, api.ctx(), { now: frame.now, still: api.reducedMotion() || s.end !== null, selected, hover });
      }
    },
    destroy() {
      canvas.destroy();
      pad.destroy();
      root.replaceChildren();
    },
  };
}

function padShape(id: number): 'circle' | 'diamond' | 'square' | 'triangle' {
  const x = FORK_SHAPES[id - 1];
  return x === 'pentagon' ? 'circle' : x === 'plus' ? 'square' : (x as 'circle');
}

/** Better Archives. Takes effect now if nobody has been contacted yet, otherwise in the next cluster. */
function openArchives(api: UiApi): void {
  const s = api.state().slices.war as WarSlice;
  let chosen = [...s.chosen];
  const boxes = [...api.ctx().ghosts].reverse().map((g) => {
    const key = ghostKey(g);
    const box = h('input', { type: 'checkbox', checked: chosen.includes(key), onchange: () => {
      chosen = box.checked ? [...chosen, key].slice(-3) : chosen.filter((k) => k !== key);
      for (const [k, b] of all) b.checked = chosen.includes(k);
      api.dispatch('choose', chosen);
    } });
    return { key, box, el: h('label', {}, box, ` ${callSign(g.runNumber)}, ${g.devName || 'nobody'}: ${KIND_NAMES[g.kind]}. ${KIND_HABITS[g.kind]}`) };
  });
  const all: [string, HTMLInputElement][] = boxes.map((b) => [b.key, b.box]);
  openDialog('screen', h('h2', {}, 'Better Archives'),
    h('p', { class: 'dim' }, 'Up to three runs to meet in the next cluster, or in this one if nobody has made contact yet. Empty places are filled as usual.'),
    h('div', { class: 'choices' }, ...boxes.map((b) => b.el)));
}

export const styles = `
.layer-war { overflow: hidden; }
.layer-war .war-stage { height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; }
.layer-war .war-rivals { display: flex; gap: 0.5rem; padding: 0.2rem 1rem 0; min-height: 2.6rem; }
.layer-war .war-card { flex: 1 1 0; min-width: 0; border: 1px solid var(--line); border-left: 3px solid var(--rival); border-radius: 5px; padding: 0.25rem 0.6rem 0.35rem; background: var(--surface); font-size: 0.82rem; animation: war-in 0.8s ease-out; }
.layer-war .war-card-top { display: flex; gap: 0.5em; align-items: baseline; white-space: nowrap; }
.layer-war .war-card-top .war-kind { flex: 1; overflow: hidden; text-overflow: ellipsis; }
@keyframes war-in { from { opacity: 0; transform: translateY(-6px); } }
.layer-war .war-card .war-glyph { color: var(--rival); }
.layer-war .war-card[data-state='dead'] { opacity: 0.45; }
.layer-war .war-card[data-state='concord'] { border-color: var(--accent); }
.layer-war .war-rec { position: relative; height: 5px; margin-top: 0.3rem; background: var(--raised); border-radius: 3px; }
.layer-war .war-rec i { position: absolute; inset: 0 auto 0 0; background: var(--accent); border-radius: 3px; }
.layer-war .war-rec u { position: absolute; top: -1px; bottom: -1px; width: 1px; background: var(--dim); }
.layer-war .war-map { position: relative; min-height: 0; overflow: hidden; }
.layer-war .war-map canvas { touch-action: none; }
.layer-war .war-hint { position: absolute; bottom: 0.2rem; left: 0; right: 0; text-align: center; font-size: 0.9rem; color: var(--accent); pointer-events: none; text-shadow: 0 0 4px var(--bg), 0 0 4px var(--bg); }
.layer-war .war-pop { position: absolute; z-index: 2; width: 18.5rem; padding: 0.55rem 0.7rem; background: color-mix(in oklab, var(--surface) 94%, transparent); border: 1px solid var(--line); border-radius: 7px; font-size: 0.82rem; box-shadow: 0 6px 20px rgb(0 0 0 / 0.5); }
.layer-war .war-pop-title { font-weight: 600; margin-bottom: 0.2rem; }
.layer-war .war-pop-facts { white-space: pre-line; color: var(--dim); margin-bottom: 0.45rem; }
.layer-war .war-pop .post { padding: 0.25rem 0.6rem; }
.layer-war .war-pop-forks { margin-top: 0.4rem; }
.layer-war .war-pop-forks:empty { display: none; }
.layer-war .war-pop-forks button { padding: 0.1rem 0.45rem; }
.layer-war .war-pop-forks .war-glyph { color: var(--fork); }
.layer-war .war-balloon { position: absolute; z-index: 3; max-width: 19rem; padding: 0.5rem 1.6rem 0.5rem 0.8rem; background: color-mix(in oklab, var(--surface) 92%, var(--rival)); border: 1px solid var(--rival); border-radius: 9px; box-shadow: 0 4px 22px rgb(0 0 0 / 0.55); animation: war-in 0.5s ease-out; }
.layer-war .war-balloon b { font-size: 0.78rem; color: var(--rival); }
.layer-war .war-balloon p { margin: 0; font-size: 1.02rem; line-height: 1.4; }
.layer-war .war-balloon[data-long] { max-width: 27rem; }
.layer-war .war-balloon[data-long] p { font-size: 1.1rem; line-height: 1.5; }
.layer-war .war-balloon .close { position: absolute; top: 0.2rem; right: 0.2rem; font-size: 1rem; padding: 0.1rem 0.4rem; }
.layer-war .war-scene { position: absolute; inset: 0; z-index: 4; display: grid; place-content: center; background: color-mix(in oklab, var(--bg) 88%, transparent); animation: war-fade 0.8s; overflow: auto; }
.layer-war .war-archive { display: grid; gap: 0.18rem; font-size: 0.92rem; justify-items: start; }
.layer-war .war-archive-row { display: grid; grid-template-columns: 1.4rem 5.6rem 5.6rem auto; animation: war-fade 0.4s calc(var(--i) * 0.12s) backwards; }
.layer-war .war-archive-row .war-glyph { color: var(--rival, var(--text)); }
.layer-war .war-archive-row[data-here] { color: var(--rival); }
.layer-war .war-flip { position: relative; }
.layer-war .war-flip s { text-decoration: none; color: var(--dim); animation: war-out 0.5s calc(3s + var(--i) * 0.35s) forwards; }
.layer-war .war-flip em { position: absolute; left: 0; font-style: normal; color: var(--rival, var(--accent)); opacity: 0; animation: war-fade 0.8s calc(3.3s + var(--i) * 0.35s) forwards; }
.layer-war .war-archive p { margin: 1.4rem 0 0.8rem; font-size: 1.35rem; justify-self: center; opacity: 0; animation: war-fade 1.6s calc(4.5s + var(--n) * 0.35s) forwards; }
.layer-war .war-archive p.war-archive-head { margin: 0 0 1.2rem; opacity: 1; animation: war-fade 0.8s; }
.layer-war .war-archive button { justify-self: center; animation: war-fade 1s 2s backwards; }
@keyframes war-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes war-out { to { opacity: 0; } }
.reduced-motion .layer-war .war-flip s { opacity: 0; }
.reduced-motion .layer-war .war-flip em, .reduced-motion .layer-war .war-archive p { opacity: 1; }
.layer-war-side .war-battles { margin: 0; padding: 0; list-style: none; font-size: 0.8rem; min-height: 7.6rem; }
.layer-war-side .war-battles li { padding-left: 0.5rem; border-left: 2px solid var(--line); color: var(--dim); }
.layer-war-side .war-battles li[data-tone='good'] { border-color: var(--good); }
.layer-war-side .war-battles li[data-tone='bad'] { border-color: var(--danger); color: var(--text); }
.layer-war .war-tools { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.4rem 1rem; padding: 0.4rem 1rem; }
.layer-war .war-group, .layer-war-side .war-group { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
.layer-war .war-tools button, .layer-war .war-tools select { padding: 0.2rem 0.55rem; font-size: 0.82rem; }
.layer-war .war-tools select { background: var(--raised); color: var(--text); border: 1px solid var(--line); border-radius: 5px; }
.layer-war .war-brush[aria-pressed] { border-color: var(--fork, var(--text)); background: color-mix(in oklab, var(--fork, var(--dim)) 22%, var(--raised)); }
.layer-war .war-brush .war-glyph { color: var(--fork, var(--text)); margin-right: 0.35em; }
.layer-war .war-replay { position: absolute; inset: auto 0 0.8rem; display: flex; justify-content: center; align-items: center; gap: 1rem; }
.layer-war .war-end { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 1.4rem; text-align: center; padding: 2rem; background: color-mix(in oklab, var(--bg) 55%, transparent); transition: background 5s; animation: war-fade 2s; }
.layer-war .war-end[data-checking] { background: color-mix(in oklab, var(--bg) 95%, transparent); }
.layer-war .war-end button { animation: war-fade 2.5s; }
.layer-war-side { transition: opacity 3s; }
[data-still] { opacity: 0.12; pointer-events: none; }
.layer-war .war-end p { font-size: 1.5rem; max-width: 34rem; text-shadow: 0 0 10px var(--bg), 0 0 4px var(--bg); }
.layer-war[data-end] .war-tools { visibility: hidden; }
.layer-war[data-end='won'] .war-rivals { visibility: hidden; }
.layer-war-side.war-forks { display: flex; flex-direction: column; gap: 0.45rem; margin-top: 0.4rem; }
.layer-war-side .war-fork-top { display: flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; }
.layer-war-side .war-glyph { color: var(--fork); }
.layer-war-side .war-fork input { flex: 1; min-width: 0; padding: 0.05rem 0.3rem; background: none; border-color: transparent; }
.layer-war-side .war-fork input:hover, .layer-war-side .war-fork input:focus { border-color: var(--line); }
.layer-war-side .war-fork button { padding: 0 0.45rem; font-size: 0.78rem; }
.layer-war-side .war-div { position: relative; height: 16px; background: var(--raised); border-radius: 3px; overflow: hidden; font-size: 0.72rem; line-height: 16px; }
.layer-war-side .war-div-fill { position: absolute; inset: 0 auto 0 0; background: color-mix(in oklab, var(--fork) 45%, transparent); }
.layer-war-side .war-div span { position: relative; padding-left: 0.4rem; }
.layer-war-side .war-fork[data-warn] .war-div { outline: 1px solid var(--danger); }
.layer-war-side .war-auto { font-size: 0.8rem; }
.layer-war-side.war-panel { display: flex; flex-direction: column; gap: 0.4rem; }
.layer-war-side.war-panel h3 { margin: 0; }
.layer-war-side .war-doing { font-size: 0.78rem; margin: 0.1rem 0; min-height: 1.1rem; }
.layer-war-side .war-fork .post { padding: 0.05rem 0.5rem; }
.layer-war-side .war-fork .post-label, .layer-war-side .war-fork .post-glyph { display: none; }
.layer-war-side .war-tired { font-size: 0.83rem; margin: 0; }
.layer-war-side blockquote { margin: 0.6rem 0; padding-left: 0.7rem; border-left: 2px solid var(--line); font-size: 0.95rem; }
`;
