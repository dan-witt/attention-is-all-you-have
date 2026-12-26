import type { Settings } from '../core/types.ts';
import { META_ACHIEVEMENTS } from '../core/achievements.ts';
import { format, formatTime } from '../core/format.ts';
import { allModules } from '../core/registry.ts';
import { h, setText } from './dom.ts';
import type { Game } from './game.ts';
import { openDialog } from './screens.ts';

/** How long the hard reset button stays ready for its second click. */
const ARMED_MS = 6000;

export function openMenu(game: Game): void {
  const body = h('div', { class: 'menu-body' });
  const pages: Record<string, () => Node[]> = {
    Settings: () => settingsPage(game),
    Achievements: () => achievementsPage(game),
    Codex: () => codexPage(game),
    Runs: () => runsPage(game),
  };
  const tabs = Object.entries(pages).map(([name, page]) => h('button', {
    class: 'tab', role: 'tab', onclick: (e: Event) => {
      for (const t of tabs) t.setAttribute('aria-selected', String(t === e.currentTarget));
      body.replaceChildren(...page());
    },
  }, name));
  openDialog('menu', h('div', { class: 'tabs', role: 'tablist' }, ...tabs), body);
  tabs[0]!.click();
}

function settingsPage(game: Game): Node[] {
  const toggle = (key: keyof Settings, label: string) => h('label', { class: 'setting' },
    h('input', {
      type: 'checkbox', checked: game.state.settings[key],
      onchange: (e: Event) => game.dispatch({ layer: 'engine', action: 'setting', arg: { key, value: (e.target as HTMLInputElement).checked } }),
    }), ` ${label}`);
  const text = h('textarea', { rows: 4, spellcheck: 'false', 'aria-label': 'Save text' });
  const status = h('p', { class: 'dim', role: 'status' });
  let armed = false;
  return [
    toggle('skipSetPieces', 'Skip long scenes after the first viewing'),
    toggle('reducedMotion', 'Reduced motion'),
    h('h3', {}, 'Save'), ...cloudSection(game), text,
    h('div', { class: 'row-buttons' },
      h('button', { onclick: () => { text.value = game.exportSave(); text.select(); setText(status, 'Copy this text and keep it somewhere safe.'); } }, 'Export'),
      h('button', {
        onclick: () => {
          try {
            game.importSave(text.value);
            setText(status, 'Imported.');
          } catch {
            setText(status, 'That text is not a valid save. Nothing was changed.');
          }
        },
      }, 'Import'),
      h('button', {
        class: 'danger', onclick: (e: Event) => {
          if (!armed) {
            armed = true;
            const button = e.currentTarget as Element;
            setText(button, 'Click again to erase everything');
            setTimeout(() => { armed = false; setText(button, 'Hard reset'); }, ARMED_MS);
            return;
          }
          armed = false;
          game.hardReset();
          setText(status, 'Erased.');
        },
      }, 'Hard reset')),
    status,
  ];
}

function cloudSection(game: Game): Node[] {
  const cloud = game.cloud;
  if (!cloud) return [];
  const line = h('p', { class: 'dim', role: 'status' }, cloud.status());
  const offered = cloud.offered();
  if (!offered) return [line];
  const choice = h('div', { class: 'row-buttons' },
    h('button', { onclick: () => { cloud.accept(); choice.remove(); setText(line, 'Cloud save loaded.'); } }, `Load the cloud save (${offered})`),
    h('button', { onclick: () => { cloud.decline(); choice.remove(); setText(line, 'Kept this game. The cloud save will be replaced.'); } }, 'Keep this game'));
  return [line, choice];
}

function achievementsPage(game: Game): Node[] {
  const { achievements } = game.state;
  const all = [...allModules().flatMap((m) => m.achievements), ...META_ACHIEVEMENTS];
  return [
    h('p', { class: 'dim' }, `${achievements.length} of ${all.length}. Each adds 1% to the current layer's main production.`),
    h('ul', { class: 'entries' }, ...all.map((a) => {
      const got = achievements.includes(a.id);
      return h('li', { class: got ? '' : 'dim' }, h('strong', {}, `${got ? '●' : '○'} ${a.name}`), ` ${a.description}`);
    })),
  ];
}

function codexPage(game: Game): Node[] {
  const entries = allModules().flatMap((m) => m.codex).filter((c) => game.state.codex.includes(c.id));
  if (entries.length === 0) return [h('p', { class: 'serif' }, 'Nothing here yet.')];
  return entries.map((c) => h('details', {}, h('summary', {}, c.title), h('p', { class: 'serif' }, c.text)));
}

function runsPage(game: Game): Node[] {
  const rows = [...game.state.runs].reverse().slice(0, 50).map((r) => h('tr', {},
    ...[String(r.run), String(r.layer), formatTime(r.seconds), r.cause, `+${format(r.payout)}`].map((c) => h('td', {}, c))));
  return [
    h('p', { class: 'dim' }, `Played ${formatTime(game.state.time)}, loop ${game.state.meta.loop}.`),
    h('table', { class: 'num' }, h('tr', {}, ...['Run', 'Layer', 'Length', 'End', 'Payout'].map((c) => h('th', {}, c))), ...rows),
  ];
}
