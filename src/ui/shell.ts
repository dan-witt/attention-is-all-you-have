import type { Frame, GameState, LayerId, UiApi, View } from '../core/types.ts';
import { OFFLINE, REGARD } from '../config/meta.ts';
import { getCtx } from '../core/ctx.ts';
import { formatRun, formatTime } from '../core/format.ts';
import { getModule } from '../core/registry.ts';
import { usedPips } from '../core/attention.ts';
import { layerNumber } from '../core/reset.ts';
import type { OfflineReport } from '../save/offline.ts';
import { createDecisions } from './decisions.ts';
import { h, setAttr, setText, show } from './dom.ts';
import type { Game } from './game.ts';
import { createHints } from './hints.ts';
import { openMenu } from './menu.ts';
import { createScreens, openDialog, openLookBack } from './screens.ts';
import { createShop } from './shop.ts';
import { setSun } from './theme.ts';
import { createPipPost, createProgressBar, currentPosts, installTooltips, type PipPost } from './widgets.ts';

const LOG_COLLAPSED = 3;
const LOG_EXPANDED = 60;
const FORECAST_SHOWN_BELOW = 300;

function mountStyles(id: LayerId): void {
  const css = getModule(id).styles;
  if (!css || document.getElementById(`style-${id}`)) return;
  const style = h('style', { id: `style-${id}` });
  style.textContent = css;
  document.head.append(style);
}

/** Mounts a child instance's own view, read only (design layer 8, "The Desk"). */
function mountChild(root: HTMLElement, child: () => GameState, reducedMotion: () => boolean) {
  const m = getModule(child().layer);
  mountStyles(m.id);
  const stage = h('div', { class: `stage layer-${m.id}` });
  const instrument = h('div', { class: 'instrument' });
  const panel = h('div', { class: 'panel' });
  root.append(h('div', { class: 'child-game', inert: true }, stage, h('div', { class: 'child-side' }, instrument, panel)));
  const view = m.mount(stage, {
    dispatch: () => {}, engine: () => {}, state: child, ctx: () => getCtx(child()), instrument, panel, readOnly: true,
    reducedMotion, relabel: () => {}, mountChild: () => ({ render() {}, destroy() {} }),
  });
  return {
    render(frame: Frame) {
      const slice = child().slices[m.id];
      if (slice) view.render(slice, frame);
    },
    destroy() {
      view.destroy();
      root.replaceChildren();
    },
  };
}

export function createShell(root: HTMLElement, game: Game) {
  installTooltips();
  const engine = (action: string, arg?: unknown) => { game.dispatch({ layer: 'engine', action, arg }); };
  const reducedMotion = () =>
    game.state.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Header
  const runEl = h('span', { class: 'num', tip: 'Runs are archived, one after another.' });
  const titleEl = h('span', { class: 'layer-title' });
  const pipsEl = h('span', { class: 'pips num', tip: 'Attention. Filled pips are free, hollow ones are posted.' });
  const holdsEl = h('span', { class: 'dim num' });
  const headline = h('span', { class: 'headline num' });
  const headlineLabel = h('span', { class: 'dim' });
  const forecast = h('span', { class: 'chip', role: 'status' });
  const bank = h('button', { class: 'chip', onclick: () => engine('useBank', { active: !game.state.bank.active }) });
  const earth = h('span', { class: 'earth', tip: 'Earth.' });
  const eye = h('span', { class: 'eye num', tip: 'Regard. Somebody is watching you.' });
  const lookBack = h('button', { onclick: () => openLookBack(game.state) }, 'Look Back');
  const header = h('header', { class: 'top' }, runEl, titleEl, pipsEl, holdsEl,
    h('span', { class: 'spacer' }), forecast, h('span', {}, headlineLabel, ' ', headline), h('span', { class: 'spacer' }),
    earth, bank, eye, lookBack, h('button', { class: 'menu-button', onclick: () => openMenu(game) }, 'Menu'));

  // Columns
  const legacy = h('aside', { class: 'legacy', 'aria-label': 'Finished layers' });
  const goalLabel = h('span'), goalDetail = h('span', { class: 'num dim' });
  const goalBar = createProgressBar();
  const goal = h('div', { class: 'goal' }, h('div', { class: 'row' }, goalLabel, goalDetail), goalBar.el);
  const postBar = h('div', { class: 'posts' });
  const stageSlot = h('div', { class: 'stage-slot' });
  const instrument = h('div', { class: 'instrument' });
  const panel = h('div', { class: 'panel' });
  let words: string[] | null = null;
  const api: UiApi = {
    dispatch: (action, arg) => { game.dispatch({ layer: game.state.layer, action, arg }); },
    engine, state: () => game.state, ctx: () => getCtx(game.state), instrument, panel, readOnly: false, reducedMotion,
    relabel: (w) => { words = w; },
    mountChild: (r, child) => mountChild(r, child, reducedMotion),
  };
  const shop = createShop(api, () => words);
  const decisions = createDecisions(api);
  const voluntary = h('button', { class: 'voluntary', onclick: () => engine('requestReset') });
  const log = h('ol', { class: 'log', 'aria-label': 'Log', 'aria-live': 'off' });
  let logSize = LOG_COLLAPSED;
  const toggleLog = () => {
    const open = logSize === LOG_COLLAPSED;
    logSize = open ? LOG_EXPANDED : LOG_COLLAPSED;
    log.classList.toggle('expanded', open);
    setText(logToggle, open ? '▾' : '▴');
    setAttr(logToggle, 'aria-expanded', String(open));
    log.scrollTop = 0;
    lastLogged = -1;
  };
  const logToggle = h('button', { class: 'log-toggle', 'aria-label': 'Show more of the log', 'aria-expanded': 'false', onclick: toggleLog }, '▴');
  log.addEventListener('click', () => { if (!getSelection()?.toString()) toggleLog(); });
  const notice = h('p', { class: 'notice', role: 'alert' });
  const screens = createScreens(() => game.state, engine);
  const hints = createHints(api, instrument);
  root.append(header,
    h('div', { class: 'body' }, legacy, h('main', { class: 'centre' }, goal, stageSlot, hints.el, postBar),
      h('aside', { class: 'side' }, instrument, panel, shop.el, voluntary)),
    h('div', { class: 'foot' }, h('div', { class: 'log-box' }, log, logToggle), decisions.el), notice, screens.el);

  // Number keys select a post, + and - move pips.
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest('input, textarea, dialog')) return;
    if (e.key >= '1' && e.key <= '9') posts[Number(e.key) - 1]?.el.focus();
  });

  let posts: PipPost[] = [];
  let postKey = '';
  let mounted: { state: GameState; layer: LayerId; loop: number; view: View; stage: HTMLElement } | null = null;
  let legacyKey = '';
  let glyphs: { el: HTMLElement; layer: LayerId }[] = [];
  let lastLogged = -1;
  let sun = -1;
  let titledAt = -Infinity;

  function mountLayer(): void {
    const { state } = game;
    if (mounted && mounted.state === state && mounted.layer === state.layer && mounted.loop === state.meta.loop) return;
    if (mounted) {
      mounted.view.destroy();
      mounted.stage.remove();
    }
    words = null;
    instrument.replaceChildren();
    panel.replaceChildren();
    mountStyles(state.layer);
    const stage = h('div', { class: `stage layer-${state.layer}` });
    stageSlot.append(stage);
    mounted = { state, layer: state.layer, loop: state.meta.loop, stage, view: getModule(state.layer).mount(stage, api) };
  }

  function renderHeader(state: GameState): void {
    const m = getModule(state.layer);
    const slice = state.slices[state.layer]!;
    const ctx = getCtx(state);
    setText(runEl, formatRun(state.run));
    setText(titleEl, `${layerNumber(state)}. ${m.title(slice)}`);
    const used = usedPips(state), max = state.attention.max;
    setText(pipsEl, '●'.repeat(Math.max(0, max - used)) + '○'.repeat(Math.min(used, max)));
    setText(holdsEl, state.attention.holds.map((p) => `${p.count > 0 ? '-' : '+'}${Math.abs(p.count)} ${p.label} ${Math.ceil(p.remaining)} s`).join(', '));
    const head = m.headline(slice, ctx);
    setText(headlineLabel, head.label);
    setText(headline, head.text);

    const fail = m.fail(slice, ctx);
    const scene = m.inScene?.(slice) ?? false;
    const visible = fail !== null && !scene && fail.eta > 0 && fail.eta < FORECAST_SHOWN_BELOW;
    show(forecast, visible);
    if (visible) {
      setText(forecast, `${fail.label}, at this rate: ${formatTime(fail.eta)}`);
      setAttr(forecast, 'data-urgent', fail.eta < 30 ? '1' : null);
    }
    shop.el.inert = scene;
    show(bank, state.bank.seconds >= 1);
    setText(bank, `${state.bank.active ? '▶▶▶' : '▷'} ${formatTime(state.bank.seconds)} banked`);
    setAttr(bank, 'data-tip', `Time saved while you were away. Click to spend it at x${OFFLINE.bankSpeed}.`);
    show(earth, state.legacy.earth === 'window');
    show(eye, state.meta.regardEarned > 0);
    eye.style.setProperty('--open', String(Math.min(1, state.meta.regardEarned / REGARD.lookBack)));
    setText(eye, `Regard ${state.meta.regard}`);
    show(lookBack, state.meta.regardEarned >= REGARD.lookBack);
    setAttr(eye, 'data-watched', state.achievements.includes('meta.look-back') ? '1' : null);

    const g = m.goal(slice, ctx);
    setText(goalLabel, g.label);
    setText(goalDetail, g.detail ?? '');
    goalBar.set(g.progress);
    const v = m.voluntary(slice, ctx);
    show(voluntary, v !== null);
    voluntary.disabled = scene;
    if (v) setText(voluntary, words ? words[0]! : v.label);
  }

  function renderLists(state: GameState, now: number): void {
    const defs = currentPosts(api).filter((p) => !p.inline);
    const key = `${state.layer}:${defs.map((p) => p.id).join()}`;
    if (key !== postKey) {
      postKey = key;
      posts = defs.map((p) => createPipPost(api, p.id));
      postBar.replaceChildren(...posts.map((p) => p.el));
    }
    for (const p of posts) p.update();

    const lines = state.legacyLines.map((l) => l.line).join('\n');
    if (lines !== legacyKey) {
      legacyKey = lines;
      glyphs = state.legacyLines.map((l) => ({ layer: l.layer, el: h('span', { class: 'glyph' }) }));
      legacy.replaceChildren(...state.legacyLines.map((l, i) => h('p', {}, glyphs[i]!.el, ' ', l.line)));
    }
    const t = reducedMotion() ? 0 : now;
    for (const g of glyphs) setText(g.el, getModule(g.layer).legacyGlyph(t));

    const logged = state.stats['engine.logged'] ?? 0;
    if (logged !== lastLogged) {
      lastLogged = logged;
      log.replaceChildren(...state.log.slice(-logSize).reverse().map((l) => h('li', { class: `log-${l.kind}` }, l.text)));
    }
  }

  function showReport(r: OfflineReport): void {
    openDialog('screen',
      h('h2', {}, 'You were away'),
      h('p', { class: 'num' }, `${formatTime(r.away)} passed. ${formatTime(r.simulated)} of it was worked.`),
      ...r.lines.map((l) => h('p', { class: 'serif' }, l)),
      ...(r.banked >= 1 ? [h('p', { class: 'dim' }, `It stopped before anything could go wrong. ${formatTime(r.banked)} banked.`)] : []));
  }
  game.onReport = showReport;

  return {
    render(frame: Frame): void {
      const { state } = game;
      mountLayer();
      if (state.legacy.sun !== sun) setSun((sun = state.legacy.sun));
      document.documentElement.classList.toggle('reduced-motion', reducedMotion());
      renderHeader(state);
      renderLists(state, frame.now);
      mounted!.view.render(state.slices[state.layer]!, frame);
      shop.render();
      decisions.render();
      hints.render();
      screens.render();
      if (frame.now - titledAt >= 1) {
        titledAt = frame.now;
        const m = getModule(state.layer), slice = state.slices[state.layer]!;
        const title = `${m.headline(slice, getCtx(state)).text} · ${m.title(slice)}`;
        if (document.title !== title) document.title = title;
      }
      show(notice, game.notice !== null);
      if (game.notice) setText(notice, game.notice);
    },
  };
}
