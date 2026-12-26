import './ui/theme.css';
import './layers/index.ts';
import { createDebugPanel } from './ui/debugPanel.ts';
import { createGame } from './ui/game.ts';
import { createShell } from './ui/shell.ts';

const game = createGame();
/** Milliseconds spent in the latest renders, for `?debug`. */
const renderTimes: number[] = [];
const params = new URLSearchParams(location.search);
if (params.has('debug')) {
  document.body.append(createDebugPanel(game, params));
  Object.assign(window, { game, renderTimes });
}
// galaxy.click embeds the game in an iframe and asks it to declare what it supports.
if (window.top !== window) window.top?.postMessage({ action: 'supports', saving: true, eval: false }, 'https://galaxy.click');
const shell = createShell(document.getElementById('game')!, game);

let last = performance.now();
function loop(now: number): void {
  requestAnimationFrame(loop);
  game.frame(now);
  const started = performance.now();
  shell.render({ now: now / 1000, dt: Math.max(0, now - last) / 1000 });
  if (renderTimes.push(performance.now() - started) > 300) renderTimes.shift();
  last = now;
}
requestAnimationFrame(loop);
