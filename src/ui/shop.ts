import type { GameState, UiApi, UpgradeDef } from '../core/types.ts';
import { getCtx } from '../core/ctx.ts';
import { format } from '../core/format.ts';
import { PRESTIGE_LABELS } from '../core/meta.ts';
import { getModule } from '../core/registry.ts';
import { balance, boughtLevels, canBuy, isMaxed, nextCost, ownedLevels, shopList } from '../core/upgrades.ts';
import { clamp01 } from '../core/math.ts';
import { layerNumber } from '../core/reset.ts';
import { h, setAttr, setText, show } from './dom.ts';

type Tab = 'run' | 'prestige' | 'automation' | 'regard';
const TAB_NAMES: Record<Tab, string> = { run: 'Now', prestige: 'Lasting', automation: 'Automate', regard: 'Regard' };
const REFRESH_MS = 100;
type Bulk = 1 | 10 | 'max';
const BULKS: readonly Bulk[] = [1, 10, 'max'];

export const tabOf = (d: UpgradeDef): Tab => (d.currency === 'regard' ? 'regard' : d.kind);

export function currencyText(state: GameState, currency: string, amount: number): string {
  const label = PRESTIGE_LABELS[currency as keyof typeof PRESTIGE_LABELS];
  if (label) return `${format(amount)} ${label}`;
  const r = getModule(state.layer).resources[currency];
  return r?.prefix ? `${r.prefix}${format(amount)}` : `${format(amount)} ${r?.label ?? currency}`;
}

export const descriptionOf = (state: GameState, d: UpgradeDef) =>
  typeof d.description === 'string' ? d.description
    : d.description(ownedLevels(state, d.id), state.slices[state.layer]!, getCtx(state));

export function createShop(api: UiApi, words: () => string[] | null) {
  let tab: Tab = 'run';
  /** Run in which in-run upgrades were last on sale. A new one brings their tab to the front. */
  let runTabFor = '';
  /** Affordable items the player has had in view. Others put a mark on their tab. */
  const seen = new Set<string>();
  const bulk = (): Bulk => {
    const v = api.state().prefs['engine.bulk'];
    return BULKS.find((b) => b === v) ?? 1;
  };
  let listKey = '';
  let refreshed = -Infinity;
  let rows: { def: UpgradeDef; el: HTMLElement; name: HTMLElement; desc: HTMLElement; price: HTMLElement }[] = [];
  const tabs = (Object.keys(TAB_NAMES) as Tab[]).map((id) => ({
    id,
    el: h('button', { class: 'tab', role: 'tab', onclick: () => {
      tab = id;
      refreshed = -Infinity;
      if (list.getBoundingClientRect().top > window.innerHeight * 0.8) wallets.scrollIntoView({ block: 'center' });
    } }, TAB_NAMES[id]),
  }));
  const wallets = h('div', { class: 'wallets num' });
  const bulkButton = h('button', {
    class: 'bulk num', tip: 'Levels bought per click. Shift-click always buys 10, ctrl-click as many as possible.',
    onclick: () => {
      api.engine('pref', { key: 'engine.bulk', value: BULKS[(BULKS.indexOf(bulk()) + 1) % BULKS.length]! });
      refreshed = -Infinity;
    },
  });
  const list = h('div', { class: 'shop-list' });
  const el = h('section', { class: 'shop', 'aria-label': 'Shop' }, h('div', { class: 'tabs', role: 'tablist' }, ...tabs.map((t) => t.el)), h('div', { class: 'row' }, wallets, bulkButton), list);

  const buildRow = (def: UpgradeDef) => {
    const name = h('span', { class: 'shop-name' });
    const desc = h('span', { class: 'shop-desc' });
    const price = h('span', { class: 'shop-price num' });
    const row = h('button', {
      class: 'shop-item',
      onclick: (e: MouseEvent) => {
        const count = e.ctrlKey || e.metaKey ? 'max' : e.shiftKey ? 10 : def.max === 1 ? 1 : bulk();
        api.engine('buy', { id: def.id, count });
        refreshed = -Infinity;
      },
    }, h('span', { class: 'row' }, name, price), desc);
    return { def, el: row, name, desc, price };
  };

  return {
    el,
    render() {
      const now = performance.now();
      if (now - refreshed < REFRESH_MS) return;
      refreshed = now;
      const state = api.state() as GameState;
      // Prestige currencies do not exist yet in layer 1.
      const all = shopList(state).filter((d) => d.kind === 'run' || layerNumber(state) > 1 || balance(state, d.currency) > 0);
      show(el, all.length > 0);
      const present = new Set(all.map(tabOf));
      const runKey = present.has('run') ? `${state.meta.loop}:${layerNumber(state)}:${state.run}` : '';
      if (runKey && runKey !== runTabFor) tab = 'run';
      runTabFor = runKey;
      if (!present.has(tab)) tab = tabs.find((t) => present.has(t.id))?.id ?? 'run';
      for (const t of tabs) {
        show(t.el, present.has(t.id));
        setAttr(t.el, 'aria-selected', String(t.id === tab));
        const affordable = all.filter((d) => tabOf(d) === t.id && canBuy(state, d.id));
        if (t.id === tab) for (const d of affordable) seen.add(d.id);
        setAttr(t.el, 'data-ready', affordable.some((d) => !seen.has(d.id)) ? '1' : null);
      }
      // An item that stops being affordable counts as new when it next becomes so.
      for (const id of seen) if (!all.some((d) => d.id === id && canBuy(state, id))) seen.delete(id);
      const defs = all.filter((d) => tabOf(d) === tab);
      const key = `${state.layer}:${defs.map((d) => d.id).join()}`;
      if (key !== listKey) {
        listKey = key;
        rows = defs.map(buildRow);
        list.replaceChildren(...rows.map((r) => r.el));
      }
      setText(wallets, [...new Set(defs.map((d) => d.currency))].map((c) => currencyText(state, c, balance(state, c))).join('   '));
      show(bulkButton, defs.some((d) => d.max !== 1));
      setText(bulkButton, bulk() === 'max' ? 'max' : `x${bulk()}`);
      const relabelled = words();
      rows.forEach((r, i) => {
        const levels = ownedLevels(state, r.def.id);
        const maxed = isMaxed(state, r.def);
        setText(r.name, relabelled ? relabelled[i % relabelled.length]! : levels > 0 && r.def.max !== 1 ? `${r.def.name} ${levels}` : r.def.name);
        setText(r.desc, descriptionOf(state, r.def));
        setText(r.price, maxed ? (boughtLevels(state, r.def) === 1 && r.def.max === 1 ? 'owned' : 'max') : currencyText(state, r.def.currency, nextCost(state, r.def)));
        const cost = maxed ? 0 : nextCost(state, r.def);
        r.el.style.setProperty('--saved', (maxed ? 0 : clamp01(cost > 0 ? balance(state, r.def.currency) / cost : 1)).toFixed(3));
        setAttr(r.el, 'aria-disabled', canBuy(state, r.def.id) ? null : 'true');
        setAttr(r.el, 'data-maxed', maxed ? '1' : null);
      });
    },
  };
}
