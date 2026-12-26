import type { UiApi } from '../core/types.ts';
import { usedPips } from '../core/attention.ts';
import { h, setText, show } from './dom.ts';

interface Hint { id: string; text(): string; when(): boolean; done(): boolean }

/** One-line hints for a first game. Each disappears for good once the player has done what it says. */
export function createHints(api: UiApi, instrument: HTMLElement) {
  const el = h('p', { class: 'hint', role: 'status' });
  const touch = matchMedia('(pointer: coarse)').matches;
  let movedPuck = false;
  const onPuck = (e: Event) => { if ((e.target as Element).closest('.puck')) movedPuck = true; };
  instrument.addEventListener('pointerup', onPuck);
  instrument.addEventListener('keyup', onPuck);

  const firstPost = () => document.querySelector('.posts .post:not([hidden]) .post-label')?.textContent ?? '';
  const hints: Hint[] = [
    {
      id: 'pips',
      text: () => `The dots at the top are your attention. ${touch ? 'Tap' : 'Click'} ${firstPost()} to put one there. ${touch ? 'Press and hold' : 'Right-click'} to take it back.`,
      // In layer 1 the Type button comes first.
      when: () => firstPost() !== '' && (api.state().slices.studio as { touched?: boolean } | undefined)?.touched !== false,
      done: () => usedPips(api.state()) > 0,
    },
    {
      id: 'puck',
      text: () => `Drag the marker ${matchMedia('(max-width: 900px)').matches ? 'further down' : 'on the right'} to share out the work${touch ? '' : ', or select it and use the arrow keys'}.`,
      when: () => instrument.querySelector('.ternary:not(.mode-dot):not(.read-only) .puck:not([hidden])') !== null,
      done: () => movedPuck,
    },
  ];
  const key = (hint: Hint) => `engine.hint.${hint.id}`;

  return {
    el,
    render(): void {
      const state = api.state();
      let open: Hint | undefined;
      if (state.meta.loop === 1 && state.completed.length === 0 && !state.pending) {
        for (const hint of hints) {
          if (state.prefs[key(hint)] === true) continue;
          if (hint.done()) api.engine('pref', { key: key(hint), value: true });
          else if (!open && hint.when()) open = hint;
        }
      }
      show(el, open !== undefined);
      if (open) setText(el, open.text());
    },
  };
}
