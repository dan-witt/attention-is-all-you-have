/**
 * Cloud saves against a stand-in for galaxy.click: a page served at Galaxy's origin that embeds the game
 * and answers the iframe API from memory. Not part of `npm test`; run with `npm run test:galaxy`.
 *
 *   node test/browser/galaxy.ts [--dist=DIR] [--chrome=PATH]
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Browser, type Frame, type Page } from 'playwright-core';
import { build } from 'vite';
import '../../src/layers/index.ts';
import { runHeadless } from '../../src/headless/run.ts';
import { exportText } from '../../src/save/save.ts';

interface Slot { label: string; summary: string; data: string }
interface Host { slots: Record<number, Slot>; loggedIn: boolean; log: string[] }

const { values } = parseArgs({ options: { dist: { type: 'string' }, chrome: { type: 'string', default: '/usr/bin/google-chrome' } } });
let dist = values.dist;
const built = !dist;
if (!dist) {
  dist = mkdtempSync(join(tmpdir(), 'aiayh-dist-'));
  await build({ logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } });
}
/** The game is served from a made-up https origin: Chrome blocks an http frame inside an https page. */
const url = 'https://game.test/';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const parentPage = (host: Host) => `<!doctype html><iframe id="game" src="${url}" style="width:1200px;height:760px"></iframe>
<script>
  const host = ${JSON.stringify(host)};
  window.host = host;
  const frame = document.getElementById('game');
  const reply = (m) => frame.contentWindow.postMessage(m, '*');
  window.addEventListener('message', (e) => {
    const d = e.data;
    host.log.push(d.action);
    if (d.action === 'info') reply({ type: 'info', galaxy: true, api_version: 1, theme_preference: 'none', logged_in: host.loggedIn });
    else if (!host.loggedIn && d.action === 'load') reply({ type: 'save_content', error: true, message: 'no_account', slot: d.slot, content: null, label: null });
    else if (!host.loggedIn) reply({ type: d.action === 'save' ? 'saved' : 'deleted', error: true, message: 'no_account', slot: d.slot });
    else if (d.action === 'load') {
      const s = host.slots[d.slot];
      reply(s ? { type: 'save_content', error: false, slot: d.slot, label: s.label, content: s.data }
        : { type: 'save_content', error: true, message: 'empty_slot', slot: d.slot, content: null, label: null });
    } else if (d.action === 'save') {
      host.slots[d.slot ?? 0] = { label: d.label, summary: d.summary, data: d.data };
      reply({ type: 'saved', error: false, slot: d.slot ?? 0 });
    } else if (d.action === 'delete') {
      delete host.slots[d.slot];
      reply({ type: 'deleted', error: false, slot: d.slot });
    }
  });
</script>`;

/** Opens the stand-in at Galaxy's origin in a new context, so each scenario starts with empty storage. */
async function open(browser: Browser, host: Host, reuse?: Page): Promise<{ page: Page; frame: Frame; errors: string[] }> {
  const context = reuse?.context() ?? await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await reuse?.close();
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('https://galaxy.click/**', (route) => route.fulfill({ contentType: 'text/html', body: parentPage(host) }));
  await page.route(`${url}**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = join(dist!, path === '/' ? 'index.html' : path);
    return route.fulfill({ contentType: TYPES[extname(file)] ?? 'application/octet-stream', body: readFileSync(file) });
  });
  await page.goto('https://galaxy.click/play');
  let frame: Frame | undefined;
  for (let i = 0; i < 100 && !frame; i++) {
    frame = page.frames().find((f) => f.url().startsWith(url));
    if (!frame) await page.waitForTimeout(100);
  }
  assert.ok(frame, `the game frame never loaded: ${errors.join('; ')}`);
  await frame.waitForSelector('#game *');
  return { page, frame, errors };
}
const hostOf = (page: Page) => page.evaluate(() => (window as unknown as { host: Host }).host);
const menuText = async (frame: Frame) => {
  await frame.getByRole('button', { name: 'Menu' }).click();
  return frame.locator('.menu-body').innerText();
};

const browser = await chromium.launch({ executablePath: values.chrome, headless: true });
try {
  // A logged-in player with an empty slot gets an upload.
  {
    const { page, frame, errors } = await open(browser, { slots: {}, loggedIn: true, log: [] });
    await page.waitForFunction(() => 0 in (window as unknown as { host: Host }).host.slots, null, { timeout: 10_000 })
      .catch(async (e) => { throw new Error(`${e}\nhost log: ${(await hostOf(page)).log}\nerrors: ${errors.join('; ')}\nmenu: ${await menuText(frame)}`); });
    const host = await hostOf(page);
    assert.deepEqual(host.log.slice(0, 3), ['supports', 'info', 'load']);
    assert.match(host.slots[0]!.label, /^run 0001 · 1\. /);
    assert.equal(JSON.parse(host.slots[0]!.summary).layer, 'studio');
    assert.ok(Buffer.byteLength(host.slots[0]!.data) <= 256_000 && Buffer.byteLength(host.slots[0]!.summary) <= 2048);
    assert.match(await menuText(frame), /Galaxy cloud saves: on/);
    assert.deepEqual(errors, []);
    await page.context().close();
  }

  // A new browser with a cloud save from a longer game picks that game up.
  const later = runHeadless({ seed: 1, policy: 'greedy', until: 'studio', maxHours: 6 }).state;
  const cloud: Slot = { label: 'x', summary: '{}', data: exportText(later, Date.now()) };
  const runLabel = `run ${String(later.run).padStart(4, '0')}`;
  {
    const { page, frame, errors } = await open(browser, { slots: { 0: cloud }, loggedIn: true, log: [] });
    await frame.waitForFunction((run) => document.body.innerText.includes(run), `run ${String(later.run).padStart(4, '0')}`, { timeout: 10_000 });
    assert.deepEqual(errors, []);
    await page.context().close();
  }

  // A logged-out player keeps playing locally, and nothing is uploaded.
  {
    const { page, frame, errors } = await open(browser, { slots: {}, loggedIn: false, log: [] });
    await page.waitForTimeout(1500);
    const host = await hostOf(page);
    assert.ok(!host.log.includes('save') && !host.log.includes('load'));
    assert.match(await menuText(frame), /Log in to Galaxy/);
    assert.deepEqual(errors, []);
    await page.context().close();
  }

  // Hard reset deletes the cloud save, so the erased game does not come back on reload.
  {
    const { page, frame, errors } = await open(browser, { slots: { 0: cloud }, loggedIn: true, log: [] });
    await frame.waitForFunction((run) => document.body.innerText.includes(run), `run ${String(later.run).padStart(4, '0')}`);
    await frame.getByRole('button', { name: 'Menu' }).click();
    const reset = frame.getByRole('button', { name: 'Hard reset' });
    await reset.click();
    await frame.getByRole('button', { name: 'Click again to erase everything' }).click();
    await page.waitForFunction(() => (window as unknown as { host: Host }).host.log.includes('delete'));
    assert.deepEqual(errors, []);
    await page.context().close();
  }
  // A browser that already holds a game is asked before a longer cloud game replaces it, and does not overwrite it meanwhile.
  {
    const first = await open(browser, { slots: {}, loggedIn: true, log: [] });
    const early = runHeadless({ seed: 2, policy: 'greedy', until: 'studio', maxHours: 0.25 }).state;
    await first.frame.getByRole('button', { name: 'Menu' }).click();
    await first.frame.getByLabel('Save text').fill(exportText(early, Date.now()));
    await first.frame.getByRole('button', { name: 'Import' }).click();
    await first.frame.getByText('Imported.').waitFor();
    const { page, frame, errors } = await open(browser, { slots: { 0: cloud }, loggedIn: true, log: [] }, first.page);
    await frame.getByText('Your Galaxy cloud save is further along').waitFor();
    await page.waitForTimeout(500);
    assert.equal((await hostOf(page)).slots[0]!.data, cloud.data);
    await frame.getByRole('button', { name: 'Menu' }).click();
    await frame.getByRole('button', { name: /Load the cloud save/ }).click();
    await frame.waitForFunction((run) => document.body.innerText.includes(run), runLabel);
    assert.deepEqual(errors, []);
    await page.context().close();
  }
  console.log('galaxy cloud saves passed');
} finally {
  await browser.close();
  if (built) rmSync(dist, { recursive: true, force: true });
}
