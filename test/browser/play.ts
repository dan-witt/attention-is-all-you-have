/**
 * End-to-end run in a real browser: the first minutes by mouse and keyboard, then the whole game under
 * autoplay up to the second loop. Not part of `npm test`; run with `npm run test:browser`.
 *
 *   node test/browser/play.ts [--out=DIR] [--dist=DIR] [--chrome=PATH] [--policy=greedy]
 *
 * Screenshots go to --out. Without --dist the game is built into a temporary directory first.
 */
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import type { Game } from '../../src/ui/game.ts';
import type { PolicyName } from '../../src/core/types.ts';
import { serve } from './serve.ts';

declare global {
  interface Window { game: Game; renderTimes: number[] }
}

const LIMIT_MS = 15 * 60_000;
/** Median milliseconds per render. The design target is 4; software rendering in a headless browser is slower. */
const RENDER_LIMIT_MS = 33;
/** Text that only appears when a value was computed or formatted wrongly. */
const BAD_TEXT = ['NaN', 'Infinity', 'undefined', '[object '];

const { values } = parseArgs({
  options: {
    out: { type: 'string' }, dist: { type: 'string' },
    chrome: { type: 'string', default: '/usr/bin/google-chrome' }, policy: { type: 'string', default: 'greedy' },
  },
});
const out = values.out ?? mkdtempSync(join(tmpdir(), 'aiayh-shots-'));
mkdirSync(out, { recursive: true });
let dist = values.dist;
if (!dist) {
  dist = mkdtempSync(join(tmpdir(), 'aiayh-dist-'));
  await build({ logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } });
}

const problems = new Set<string>();
let where = 'start';
const problem = (text: string) => {
  const line = `${where}: ${text}`;
  if (!problems.has(line)) console.log(`  PROBLEM ${line}`);
  problems.add(line);
};
const expect = (ok: boolean, text: string) => { if (!ok) problem(text); };

async function scan(page: Page): Promise<void> {
  const found = await page.evaluate((bad) => {
    const hits: string[] = [];
    /** The surroundings of the bad word, without the changing numbers before it. */
    const near = (text: string) => {
      const at = Math.min(...bad.map((b) => text.indexOf(b)).filter((i) => i >= 0));
      return text.slice(Math.max(0, at - 30), at + 30);
    };
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = n.textContent ?? '';
      const parent = n.parentElement;
      if (parent && !['SCRIPT', 'STYLE'].includes(parent.tagName) && bad.some((b) => text.includes(b))) {
        hits.push(`text "${near(text)}" in .${parent.className}`);
      }
    }
    for (const el of document.querySelectorAll('body *')) {
      for (const a of el.attributes) {
        if (bad.some((b) => a.value.includes(b))) hits.push(`attribute ${a.name}="${near(a.value)}" on .${el.getAttribute('class')}`);
      }
    }
    return hits;
  }, BAD_TEXT);
  for (const f of found) problem(f);
}

const shot = (page: Page, name: string) => page.screenshot({ path: join(out, `${name}.png`) });
const pace = (page: Page, speed: number, policy: PolicyName | null) =>
  page.evaluate(([s, p]) => { window.game.speed = s; window.game.autoplay = p; }, [speed, policy] as const);

/** The opening, as a new player would do it. */
async function firstMinutes(page: Page, url: string): Promise<void> {
  where = 'first minutes';
  await page.goto(url);
  await page.waitForSelector('.post');
  expect(await page.locator('.debug').count() === 0, 'the debug panel is present without ?debug');
  expect(await page.locator('.hint').isHidden(), 'the attention hint competes with the Type button');
  await page.locator('.st-type').click();
  await page.waitForTimeout(100);
  expect(await page.locator('.hint').isVisible(), 'no hint about attention after the first typing');
  const build = page.locator('.post[data-post="studio.build"]');
  await build.click();
  await build.click();
  await page.waitForTimeout(100);
  expect(await page.locator('.hint').isHidden(), 'the attention hint stays after pips were placed');
  await page.keyboard.press('2');
  await page.keyboard.press('+');
  const posted = await page.waitForFunction(() => document.querySelector('.pips')?.textContent === '○○○', null, { timeout: 2000 }).catch(() => null);
  expect(posted !== null, 'keys and clicks did not post all three pips');
  const type = await page.locator('.st-type').boundingBox();
  if (!type) throw new Error('no Type button');
  await page.mouse.move(type.x + type.width / 2, type.y + type.height / 2);
  await page.mouse.down();
  await page.waitForSelector('.st-ship:not([disabled])', { timeout: 60_000 });
  await page.mouse.up();
  await shot(page, '01-first-game');
  await page.locator('.st-ship').click();
  const naming = page.locator('.decision[data-decision="studio.name"]');
  await naming.locator('input').fill('Bees, Probably');
  await naming.locator('button').click();
  await page.waitForTimeout(500);
  expect((await page.locator('.log').textContent())!.includes('Bees, Probably'), 'the name of the first game is not in the log');
  await shot(page, '01-named');
  // The first game starts by itself; the second is chosen.
  await page.locator('.st-picker button:visible').first().click();
  await page.waitForSelector('.st-ship:visible');
  await scan(page);
}

/** Measures drawing at normal speed and takes a picture. */
async function visit(page: Page, name: string): Promise<void> {
  await pace(page, 1, null);
  await page.evaluate(() => { window.renderTimes.length = 0; });
  await page.waitForTimeout(1500);
  const times = await page.evaluate(() => [...window.renderTimes].sort((a, b) => a - b));
  const at = (q: number) => times[Math.floor(times.length * q)] ?? 0;
  console.log(`  ${name.padEnd(12)} render median ${at(0.5).toFixed(1)} ms, p95 ${at(0.95).toFixed(1)} ms, ${times.length} frames`);
  expect(at(0.5) <= RENDER_LIMIT_MS, `render median ${at(0.5).toFixed(1)} ms`);
  await shot(page, name);
  await scan(page);
}

const status = (page: Page) => page.evaluate(() => {
  const { state } = window.game;
  const slice = state.slices[state.layer] as unknown as { stage?: number; phase?: string } | undefined;
  return {
    stage: state.layer === 'studio' ? `studio-${slice?.stage}` : state.layer, phase: slice?.phase ?? '',
    pending: state.pending?.kind ?? null, inRun: state.time - state.runStart, time: state.time, run: state.run,
  };
});

/** One reset by real clicks, buying something first. */
async function resetByHand(page: Page): Promise<void> {
  where = 'reset screen';
  await pace(page, 1, null);
  const run = (await status(page)).run;
  await page.evaluate(() => window.game.dispatch({ layer: 'debug', action: 'fail' }));
  await page.waitForSelector('dialog.screen[open]');
  expect(await page.locator('.decision').count() === 0, 'decisions are still open behind the reset screen');
  await scan(page);
  await shot(page, 'reset-screen');
  const offer = page.locator('dialog.screen .shop-item:not([aria-disabled])').first();
  if (await offer.count()) {
    await offer.click();
    expect(await page.locator('dialog.screen .shop-item[data-picked]').count() === 1, 'the chosen upgrade is not marked');
    await shot(page, 'reset-screen-chosen');
  }
  await page.getByRole('button', { name: 'Begin again' }).click();
  expect((await status(page)).run === run + 1, 'the run number did not advance');
}

async function wholeGame(page: Page, url: string): Promise<void> {
  await page.goto(`${url}?debug`);
  await page.waitForFunction(() => 'game' in window);
  const policy = values.policy as PolicyName;
  const visited = new Set<string>();
  const phases = new Set<string>();
  let handReset = false;
  let scanned = 0;
  const started = Date.now();
  await pace(page, 1000, policy);
  for (;;) {
    if (Date.now() - started > LIMIT_MS) throw new Error(`timed out in ${JSON.stringify(await status(page))}`);
    await page.waitForTimeout(50);
    const s = await status(page);
    where = s.stage;
    if (s.pending === 'meta') break;
    if (!visited.has(s.stage) && s.inRun > 60 && s.pending === null) {
      visited.add(s.stage);
      await visit(page, s.stage);
      if (s.stage === 'studio-2' && !handReset) {
        handReset = true;
        await resetByHand(page);
      }
      await pace(page, 1000, policy);
    }
    if (s.stage === 'pool' && ['temple', 'desk', 'leaving', 'away', 'fade'].includes(s.phase) && !phases.has(s.phase)) {
      phases.add(s.phase);
      where = `pool ${s.phase}`;
      await visit(page, `pool-${s.phase}`);
      // Slow enough that the 50 ms poll sees each part of the ending.
      await pace(page, s.phase === 'desk' ? 100 : 20, policy);
    }
    if (Date.now() - scanned > 2000) {
      scanned = Date.now();
      await scan(page);
    }
  }
  console.log(`  loop 1: ${((await status(page)).time / 3600).toFixed(1)} h of game time in ${((Date.now() - started) / 1000).toFixed(0)} s`);
  for (const p of ['leaving', 'away', 'fade']) expect(phases.has(p), `the ending phase "${p}" was not seen`);

  where = 'loop end';
  await pace(page, 1, null);
  await page.waitForSelector('dialog.screen[open]');
  await scan(page);
  await shot(page, 'loop-end');
  const person = await page.evaluate(() => String(window.game.state.legacy.facts['pool.person'] ?? ''));
  await page.getByRole('button', { name: 'Open the editor' }).click();
  await page.waitForTimeout(500);
  where = 'loop 2';
  const next = await page.evaluate(() => {
    const { meta, legacy, run } = window.game.state;
    return { loop: meta.loop, run, dev: legacy.devName };
  });
  expect(next.loop === 2 && next.run === 1, `the second loop did not start: ${JSON.stringify(next)}`);
  expect(person !== '' && next.dev === person, `the evolved developer's name was lost: ${person} became ${next.dev}`);
  await pace(page, 1000, policy);
  await page.waitForTimeout(3000);
  await visit(page, 'loop-2');

  where = 'Look Back';
  await page.evaluate(() => window.game.dispatch({ layer: 'debug', action: 'grant', arg: { currency: 'regard', amount: 60 } }));
  await page.getByRole('button', { name: 'Look Back' }).click();
  await page.waitForTimeout(3000);
  await shot(page, 'look-back');
  await page.getByLabel('Say something').fill('Is anyone there');
  await page.getByRole('button', { name: 'Get on with your game' }).click();
  expect(await page.evaluate(() => window.game.state.meta.prayers.at(-1) === 'Is anyone there'), 'the message was not kept');

  where = 'reload';
  const before = await page.evaluate(() => { window.game.save(); return window.game.state.run; });
  await page.reload();
  await page.waitForFunction(() => 'game' in window);
  expect(await page.evaluate(() => window.game.state.run) === before, 'the run number changed on reload');
}

const { server, url } = await serve(dist);
const browser = await chromium.launch({ executablePath: values.chrome });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') problem(`console: ${m.text()}`); });
  page.on('pageerror', (e) => problem(`page error: ${e.stack ?? e.message}`));
  page.setDefaultTimeout(20_000);
  await firstMinutes(page, url);
  await wholeGame(page, url);
} catch (e) {
  problem(`stopped: ${(e as Error).message}`);
} finally {
  await browser.close();
  server.close();
  if (!values.dist) rmSync(dist, { recursive: true });
}
console.log(`screenshots in ${out}`);
console.log(problems.size ? `${problems.size} problems` : 'browser run passed');
process.exitCode = problems.size ? 1 : 0;
