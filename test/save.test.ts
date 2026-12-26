import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { OFFLINE } from '../src/config/meta.ts';
import { advance } from '../src/core/clock.ts';
import { getCtx } from '../src/core/ctx.ts';
import { newGame } from '../src/core/reset.ts';
import { stateHash } from '../src/core/state.ts';
import { runOffline } from '../src/save/offline.ts';
import { exportText, importText, loadFrom, parse, saveTo, serialise } from '../src/save/save.ts';
import { act, installStubs, run, slice } from './helpers.ts';

beforeEach(installStubs);

function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
}

test('save round trip keeps state and future behaviour', () => {
  const a = newGame(9);
  act(a, 'engine', 'placePip', { post: 'studio.work', delta: 2 });
  a.legacy.firstGameName = 'Žluťoučký 🎣';
  run(a, 20);
  const b = importText(exportText(a, 0)).state;
  assert.equal(stateHash(b), stateHash(a));
  run(a, 30);
  run(b, 30);
  assert.equal(stateHash(b), stateHash(a));
});

test('loading keeps unknown fields and fills missing ones', () => {
  const file = JSON.parse(serialise(newGame(1), 0));
  file.state.fromTheFuture = { x: 1 };
  delete file.state.bank;
  delete file.state.slices.studio.stress;
  const { state } = parse(JSON.stringify(file));
  assert.deepEqual((state as unknown as Record<string, unknown>).fromTheFuture, { x: 1 });
  assert.deepEqual(state.bank, { seconds: 0, active: false });
  assert.equal(slice(state).stress, 0);
});

test('a version 1 save is migrated', () => {
  const s = newGame(1);
  getCtx(s).pushDecision({ id: 'x', title: '', body: '', default: 0, options: [{ label: 'no' }] });
  const decision = s.decisions[0]!;
  act(s, 'engine', 'requestReset');
  const old = JSON.parse(serialise(s, 0));
  old.version = old.state.version = 1;
  delete old.state.prefs;
  delete old.state.meta.inherited;
  old.state.decisions = [decision];
  const { state } = parse(JSON.stringify(old));
  assert.deepEqual(state, s);
  assert.throws(() => parse(JSON.stringify({ ...old, version: 99 })), /newer version/);
});

test('a damaged save falls back to a backup', (t) => {
  t.mock.method(console, 'warn', () => {});
  const store = memoryStore();
  const s = newGame(1);
  saveTo(store, s, 1e9);
  s.run = 5;
  saveTo(store, s, 2e9);
  store.setItem('aiayh.save', '{broken');
  const loaded = loadFrom(store);
  assert.equal(loaded.recovered, true);
  assert.equal(loaded.file?.state.run, 1);
  assert.throws(() => importText('not base64 json'));
});

test('offline time stops at the safe limit and banks the rest', () => {
  const s = newGame(1); // stub: safe until 15 s before failure at 40 s
  const report = runOffline(s, 600, () => 0);
  assert.equal(s.pending, null);
  assert.equal(report.stoppedEarly, true);
  assert.ok(report.simulated >= 25 && report.simulated <= 26);
  assert.equal(s.bank.seconds, 600 - report.simulated);
  assert.equal(s.decisions.length, 0);
  runOffline(s, 1e6, () => 0);
  assert.equal(s.bank.seconds, OFFLINE.bankCap);
});

test('banked time triples speed while it lasts', () => {
  const s = newGame(1);
  s.bank = { seconds: 4, active: true };
  advance(s, 0, 2);
  assert.ok(Math.abs(s.time - 6) < 0.11);
  assert.deepEqual(s.bank, { seconds: 0, active: false });
});
