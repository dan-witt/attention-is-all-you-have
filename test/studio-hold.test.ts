/** Needs Chrome, because the fault it guards against was in how a disabled button drops a held pointer. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { StudioSlice } from '../src/layers/studio/model.ts';
import { serve } from './browser/serve.ts';

const CHROME = '/usr/bin/google-chrome';

test('one press of Type lasts from game to game', { skip: !existsSync(CHROME), timeout: 90_000 }, async () => {
  const { chromium } = await import('playwright-core');
  const { build } = await import('vite');
  const dist = mkdtempSync(join(tmpdir(), 'aiayh-hold-'));
  await build({ logLevel: 'error', build: { outDir: dist, emptyOutDir: true } });
  const { server, url } = await serve(dist);
  const browser = await chromium.launch({ executablePath: CHROME });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${url}?debug`);
    await page.waitForFunction(() => 'game' in window);
    await page.evaluate(() => { Object.assign(window.game.state.prestige.owned, { 'studio.scope': 1, 'studio.ship': 1 }); });
    const read = () => page.evaluate(() => {
      const s = window.game.state.slices.studio as StudioSlice;
      return { typing: s.typing, shipped: s.shipped, done: s.project?.done ?? 0 };
    });
    await page.locator('.st-type').hover();
    await page.mouse.down();
    await page.waitForFunction(() => {
      const s = window.game.state.slices.studio as StudioSlice;
      return s.shipped === 1 && (s.project?.done ?? 0) > 10;
    }, null, { timeout: 30_000 });
    assert.equal((await read()).typing, true);
    await page.mouse.up();
    assert.equal((await read()).typing, false);
  } finally {
    await browser.close();
    server.close();
    rmSync(dist, { recursive: true });
  }
});
