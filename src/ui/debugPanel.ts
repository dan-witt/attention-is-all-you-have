import type { LayerId, PolicyName } from '../core/types.ts';
import { LAYER_ORDER, getModule } from '../core/registry.ts';
import { h } from './dom.ts';
import type { Game } from './game.ts';

const SPEEDS = [1, 10, 100, 1000];
const POLICIES: PolicyName[] = ['careful', 'greedy', 'careless'];
const GRANT = 50;

/** `?debug` panel. `&layer=web`, `&stage=3`, `&speed=10` and `&auto=greedy` apply once at load. */
export function createDebugPanel(game: Game, params: URLSearchParams): HTMLElement {
  const debug = (action: string, arg?: unknown) => game.dispatch({ layer: 'debug', action, arg });
  const layer = params.get('layer');
  if (layer && (LAYER_ORDER as string[]).includes(layer)) {
    debug('jump', { layer, stage: params.has('stage') ? Number(params.get('stage')) : undefined });
  }
  if (params.has('speed')) game.speed = Number(params.get('speed')) || 1;
  game.autoplay = POLICIES.find((p) => p === params.get('auto')) ?? null;
  const autoButtons = POLICIES.map((p) => h('button', {
    'aria-pressed': String(game.autoplay === p),
    onclick: () => {
      game.autoplay = game.autoplay === p ? null : p;
      autoButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(POLICIES[i] === game.autoplay)));
    },
  }, `auto ${p}`));
  const jump = (id: LayerId, stage?: number) =>
    h('button', { onclick: () => debug('jump', { layer: id, stage }) }, stage ? `${id} ${stage}` : id);
  const speedButtons = SPEEDS.map((x) => h('button', {
    'aria-pressed': String(game.speed === x),
    onclick: () => {
      game.speed = x;
      speedButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(SPEEDS[i] === x)));
    },
  }, `x${x}`));
  const runCurrencies = h('span');
  const refresh = () => runCurrencies.replaceChildren(...Object.entries(getModule(game.state.layer).resources).map(([key, r]) =>
    h('button', {
      onclick: () => {
        const have = (game.state.slices[game.state.layer] as unknown as Record<string, number>)[key] ?? 0;
        debug('grant', { currency: key, amount: Math.max(1000, have * 9) });
      },
    }, `${r.label} x10`)));
  return h('details', { class: 'debug', open: true, ontoggle: refresh, onpointerenter: refresh },
    h('summary', {}, 'debug'),
    h('div', {}, ...speedButtons),
    h('div', {}, ...autoButtons),
    h('div', {}, jump('studio'), jump('studio', 2), jump('studio', 3), ...LAYER_ORDER.slice(1).map((id) => jump(id))),
    h('div', {}, ...['lessons', 'precepts', 'perspective', 'fossils', 'regard'].map((c) =>
      h('button', { onclick: () => debug('grant', { currency: c, amount: GRANT }) }, `+${GRANT} ${c}`))),
    h('div', {}, runCurrencies),
    h('div', {}, h('button', { onclick: () => debug('fail') }, 'reset run'), h('button', { onclick: () => debug('complete') }, 'complete layer')));
}
