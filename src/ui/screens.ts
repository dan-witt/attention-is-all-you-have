import type { GameState, UpgradeDef } from '../core/types.ts';
import { CONSTANTS, INHERITED_FACTS, REGARD, VARIATIONS } from '../config/meta.ts';
import { dispatch } from '../core/engine.ts';
import { formatRun, formatTime } from '../core/format.ts';
import { PRESTIGE_LABELS } from '../core/meta.ts';
import { getModule } from '../core/registry.ts';
import { layerNumber, resetLayer } from '../core/reset.ts';
import { balance, canBuy, isMaxed, nextCost, ownedLevels, shopList } from '../core/upgrades.ts';
import { currencyText, descriptionOf } from './shop.ts';
import { h } from './dom.ts';

export interface Screens { el: HTMLDialogElement; render(): void }

/** Reset screen and loop-end screen. Rebuilt when the pending object or a choice changes. */
export function createScreens(getState: () => GameState, engine: (action: string, arg?: unknown) => void): Screens {
  const el = h('dialog', { class: 'screen' });
  let shown: GameState['pending'] = null;
  let cart: string[] = [];
  let challenge: string | null = null;
  let variations: string[] = [];
  let constant: { id: string; dir: number } | null = null;

  el.addEventListener('cancel', (e) => {
    e.preventDefault();
    const p = getState().pending;
    if (p?.kind === 'reset' && p.voluntary) engine('cancelReset');
  });

  const item = (state: GameState, d: UpgradeDef, enabled: boolean, picked: number, onclick: () => void) =>
    h('button', { class: 'shop-item', 'aria-disabled': !enabled && 'true', 'data-picked': picked > 0, onclick: () => enabled && onclick() },
      h('span', { class: 'row' },
        h('span', { class: 'shop-name' }, `${d.name}${ownedLevels(state, d.id) > 0 ? ` ${ownedLevels(state, d.id)}` : ''}${picked ? ` (+${picked})` : ''}`),
        h('span', { class: 'shop-price num' }, isMaxed(state, d) ? 'max' : currencyText(state, d.currency, nextCost(state, d)))),
      h('span', { class: 'shop-desc' }, descriptionOf(state, d)));

  /** Affordable or already chosen: listed first. Judged before any choice so that rows stay put. */
  let offered: Set<string> | null = null;
  const isOffer = (after: GameState, d: UpgradeDef) =>
    (offered ??= new Set(shopList(after).filter((x) => canBuy(after, x.id)).map((x) => x.id))).has(d.id);

  function buildReset(state: GameState, p: Extract<GameState['pending'], { kind: 'reset' }>) {
    const m = getModule(state.layer);
    // Confirming on a copy gives the exact wallet, prices and visibility the next run will have.
    const after = structuredClone(state);
    resetLayer(after, cart, challenge);
    const offers = shopList(after).filter((d) => d.kind !== 'run' && (cart.includes(d.id) || !isMaxed(after, d))
      && (d.currency !== 'regard' || cart.includes(d.id) || canBuy(after, d.id)))
      .sort((a, b) => Number(isOffer(after, b)) - Number(isOffer(after, a)));
    const challenges = (m.challenges ?? []).filter((c) =>
      c.layer === layerNumber(state) && state.meta.cleared.includes(state.layer) && !state.meta.challengesDone.includes(c.id));
    el.replaceChildren(h('div', {},
      h('p', { class: 'num dim' }, `${formatRun(state.run)}, ${formatTime(state.time - state.runStart)}`),
      h('h2', {}, p.label),
      h('p', { class: 'payout num' }, `+${p.payout} ${PRESTIGE_LABELS[m.currency]}`),
      h('p', { class: 'dim' }, `You will have ${currencyText(after, m.currency, balance(after, m.currency))}. Choose what the next run starts with.`),
      h('div', { class: 'shop-list' }, ...offers.map((d) => item(after, d, canBuy(after, d.id), cart.filter((id) => id === d.id).length, () => {
        cart.push(d.id);
        build();
      }))),
      challenges.length > 0 && h('div', { class: 'choices' }, h('h3', {}, 'Challenge'), ...challenges.map((c) =>
        h('label', {}, checkbox(challenge === c.id, (on) => { challenge = on ? c.id : null; build(); }), ` ${c.name}: ${c.rule}`))),
      h('div', { class: 'screen-actions' },
        cart.length > 0 && h('button', { onclick: () => { cart = []; build(); } }, 'Undo choices'),
        p.voluntary && h('button', { onclick: () => engine('cancelReset') }, 'Keep going'),
        h('button', { class: 'primary', onclick: () => engine('confirmReset', { buy: cart, challenge }) }, 'Begin again'))));
  }

  function buildMeta(state: GameState, p: Extract<GameState['pending'], { kind: 'meta' }>) {
    const person = String(state.legacy.facts[INHERITED_FACTS.person] ?? '');
    const live = (action: string, arg: unknown) => { engine(action, arg); build(); };
    el.replaceChildren(h('div', {},
      h('h2', {}, 'Somebody is watching you'),
      h('p', { class: 'payout num' }, `+${p.regard.total} Regard`),
      h('p', { class: 'dim' }, p.regard.lines.map((l) => `${l.label} ${l.amount > 0 ? '+' : ''}${l.amount}`).join(' · ')),
      person !== '' && h('p', { class: 'serif' }, `${person} opens the editor next.`),
      h('p', { class: 'num' }, `${state.meta.regard} Regard to spend`),
      h('div', { class: 'shop-list' }, ...shopList(state).filter((d) => d.currency === 'regard').map((d) =>
        item(state, d, canBuy(state, d.id), 0, () => live('buyGift', { id: d.id })))),
      h('h3', {}, 'Variations'),
      h('p', { class: 'dim' }, `${REGARD.variationCost} Regard to unlock. Each active one pays +${REGARD.perVariation} at the end of the loop.`),
      h('div', { class: 'shop-list' }, ...VARIATIONS.map((v) => {
        const text = [h('strong', {}, `${v.layer}. ${v.name}`), h('span', { class: 'shop-desc' }, v.rule)];
        return state.meta.unlockedVariations.includes(v.id)
          ? h('label', { class: 'variation' }, checkbox(variations.includes(v.id), (on) => {
            variations = on ? [...variations, v.id] : variations.filter((id) => id !== v.id);
          }), h('span', {}, ...text))
          : h('div', { class: 'variation' },
            h('button', { disabled: state.meta.regard < REGARD.variationCost, onclick: () => live('unlockVariation', { id: v.id }), 'aria-label': `Unlock ${v.name}` }, 'Unlock'),
            h('span', {}, ...text));
      })),
      (state.meta.owned['regard.constants'] ?? 0) > 0 && h('div', { class: 'choices' }, h('h3', {}, 'Constants of Nature'),
        ...CONSTANTS.flatMap((c) => [-1, 1].map((dir) => h('label', {},
          checkbox(constant?.id === c.id && constant.dir === dir, (on) => { constant = on ? { id: c.id, dir } : null; build(); }),
          ` ${c.name} ${dir > 0 ? '+' : '-'}25% (${dir === c.harder ? '+' : '-'}${REGARD.perConstant} Regard)`)))),
      h('div', { class: 'screen-actions' }, h('button', {
        class: 'primary', onclick: () => engine('confirmMeta', { variations, constants: constant ? { [constant.id]: constant.dir } : {} }),
      }, 'Open the editor'))));
  }

  function build() {
    const state = getState();
    const p = state.pending;
    if (p?.kind === 'reset') buildReset(state, p);
    else if (p) buildMeta(state, p);
  }

  return {
    el,
    render() {
      const p = getState().pending;
      if (p === shown) return;
      shown = p;
      cart = [];
      offered = null;
      challenge = null;
      variations = [...getState().meta.variations];
      constant = null;
      if (p) {
        build();
        if (!el.open) el.showModal();
        el.querySelector<HTMLElement>('button.primary')?.focus({ preventScroll: true });
        el.scrollTop = 0;
      } else if (el.open) el.close();
    },
  };
}

function checkbox(checked: boolean, onchange: (on: boolean) => void): HTMLInputElement {
  return h('input', { type: 'checkbox', checked, onchange: (e: Event) => onchange((e.target as HTMLInputElement).checked) });
}

/** Opens a modal that removes itself when closed. */
export function openDialog(cls: string, ...children: (Node | string)[]): HTMLDialogElement {
  const d = h('dialog', { class: cls }, h('button', { class: 'close', 'aria-label': 'Close', onclick: () => d.close() }, '×'), ...children);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

const POOL_DIALS = [['Pressure', 0.5], ['Mutation', 0.35], ['Climate', 0.62], ['Contamination', 0.58]] as const;
const DRIFTERS = 14;

/** Design 5.5. The page shrinks into a window on the floor of somebody else's pool; the dialog draws the rest. */
export function openLookBack(state: GameState): void {
  const page = document.documentElement;
  const input = h('input', { type: 'text', maxlength: 200, placeholder: 'Say something', 'aria-label': 'Say something', autocomplete: 'off' });
  const say = () => {
    dispatch(state, { layer: 'engine', action: 'lookBack', arg: { text: input.value } });
    d.close();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') say(); });
  const drifters = Array.from({ length: DRIFTERS }, (_, i) => h('span', {
    class: 'drifter', style: `left:${(i * 37 + 11) % 96}%;top:${(i * 53 + 7) % 90}%;--size:${3 + (i * 5) % 9}px;animation-delay:${-i * 2.3}s`,
  }));
  const d = openDialog('look-back',
    h('div', { class: 'pool-water', 'aria-hidden': true }, ...drifters),
    h('div', { class: 'pool-pip', 'aria-hidden': true }),
    h('div', { class: 'pool-dials-above', 'aria-hidden': true }, ...POOL_DIALS.map(([name, at]) => h('div', {},
      h('div', { class: 'row' }, h('span', {}, name), h('span', { class: 'num' }, String(Math.round(at * 100)))),
      h('div', { class: 'bar' }, h('div', { class: 'bar-fill', style: `transform:scaleX(${at})` }))))),
    h('div', { class: 'look-back-say' },
      h('p', { class: 'serif' }, 'A small lit window on the floor of a tide pool. A pip rests on it. It has been there the whole time.'),
      input,
      h('div', { class: 'screen-actions' }, h('button', { class: 'primary', onclick: say }, 'Get on with your game'))));
  page.classList.add('seen-from-outside');
  d.addEventListener('close', () => page.classList.remove('seen-from-outside'));
  input.focus();
}
