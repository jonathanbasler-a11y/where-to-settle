// The save must survive the app: closed pages, blocked browser storage, slow or missing accounts.
const test = require('node:test'), assert = require('node:assert/strict');
const { make } = require('../src/save.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const game = (turn, seed = 1, over = {}) => ({ run: { seed, turn, phase: 'turn', path: 'phoenicia', ...over }, card: null, told: null });
const box = () => { const m = {}; return { m, getItem: k => m[k] ?? null, setItem(k, v) { m[k] = String(v); } }; };
const blocked = () => { throw new Error('blocked'); };
/** An account whose document outlives every page. */
function account({ delay = 1, id = 'u1', fail = [] } = {}) {
  const A = { data: null, writes: 0, paths: new Set(), subs: [] };
  const snap = (sure = true) => ({ exists: !!A.data, data: () => A.data, metadata: { fromCache: !sure } });
  A.claude = { use: async name => name === 'user' ? { id: async () => id } : {
    doc(path) { A.paths.add(path); return {
      onSnapshot(next) { A.subs.push(next); setTimeout(() => next(snap()), delay); },
      async set(d) { await sleep(1); if (fail.length) throw { code: fail.shift() }; A.data = JSON.parse(JSON.stringify(d)); A.writes++; A.subs.forEach(f => f(snap())); },
    }; } } };
  return A;
}
let clock = 1000;
function page(claude, storage, over = {}) {
  const P = { loaded: [], changes: 0 };
  P.s = make({ valid: s => !!(s && s.run && s.run.seed), load: s => P.loaded.push(s), change: () => P.changes++ }, { claude, storage, now: () => ++clock, wait: 40, pause: 2, ...over });
  return P;
}

test('without an account the game stays in the browser', async () => {
  const b = box(), a = page(undefined, () => b);
  a.s.read(); await a.s.connect(); a.s.write(game(3));
  assert.equal(a.s.where, 'device'); assert.equal(page(undefined, () => b).s.read().run.turn, 3);
  b.m['where-to-settle:v3'] = JSON.stringify(game(7)); assert.equal(page(undefined, () => b).s.read().run.turn, 7, 'older saves without a time still load');
  b.m['where-to-settle:v3'] = '{broken'; assert.equal(page(undefined, () => b).s.read(), null);
  const n = page(undefined, blocked); n.s.read(); await n.s.connect(); assert.equal(n.s.where, 'nowhere', 'and it says so when nothing can be saved');
});

test('the account brings the game back when the app has wiped the browser', async () => {
  const A = account(), a = page(A.claude, blocked);
  a.s.read(); a.s.connect(); await sleep(8); assert.equal(a.s.where, 'account');
  a.s.write(game(4)); a.s.best('phoenicia', 320); a.s.write(game(5)); await sleep(15);
  assert.equal(JSON.parse(A.data.game).run.turn, 5); assert.deepEqual([...A.paths], ['data/users/u1/save'], 'in the private part'); assert.equal(a.loaded.length, 0, 'its own writes do not come back');
  const c = page(A.claude, box); assert.equal(c.s.read(), null); c.s.connect(); await sleep(10);
  assert.equal(c.loaded.length, 1); assert.equal(c.loaded[0].run.turn, 5); assert.equal(c.s.best('phoenicia'), 320);
});

test('closing the page right after a tap still saves, and taps that change nothing do not write', async () => {
  const A = account(), a = page(A.claude, blocked, { pause: 9999 });
  a.s.read(); a.s.connect(); await sleep(8); a.s.write(game(2)); a.s.flush(true); await sleep(5);
  assert.equal(JSON.parse(A.data.game).run.turn, 2);
  a.s.write(game(2)); a.s.flush(true); await sleep(5); assert.equal(A.writes, 1);
});

test('quick tapping does not hold the save back', async () => {
  const A = account(), a = page(A.claude, blocked, { pause: 20 }); a.s.read(); a.s.connect(); await sleep(8);
  for (let i = 1; i <= 15; i++) { a.s.write(game(i)); await sleep(6); }
  assert.ok(A.writes >= 2 && A.writes <= 8, 'writes: ' + A.writes); await sleep(40); assert.equal(JSON.parse(A.data.game).run.turn, 15);
});

test('a slow account is never overwritten before it has answered', async () => {
  const A = account(), a = page(A.claude, blocked); a.s.read(); a.s.connect(); await sleep(8); a.s.write(game(9, 1)); await sleep(10);
  const slow = account({ delay: 60 }); slow.data = A.data;
  const b = page(slow.claude, blocked); b.s.read(); b.s.connect(); await sleep(1); assert.equal(b.s.where, 'looking');
  await sleep(45); assert.notEqual(b.s.where, 'looking', 'the player is not kept waiting');
  b.s.write(game(1, 2)); await sleep(40);
  assert.equal(JSON.parse(slow.data.game).run.turn, 9); assert.equal(b.s.other.run.turn, 9, 'two different games: the player decides');
  b.s.choose(true); assert.equal(b.loaded.at(-1).run.turn, 9); b.s.write(b.loaded.at(-1)); await sleep(15); assert.equal(JSON.parse(slow.data.game).run.turn, 9); assert.equal(b.s.other, null);
});

test('the newest game wins between two devices', async () => {
  const A = account(), phone = page(A.claude, box), desk = page(A.claude, box);
  phone.s.read(); desk.s.read(); phone.s.connect(); desk.s.connect(); await sleep(8);
  phone.s.write(game(6)); await sleep(15); assert.equal(desk.loaded.at(-1).run.turn, 6);
  desk.s.write(game(7)); await sleep(15); assert.equal(phone.loaded.at(-1).run.turn, 7);
});

test('a short outage is tried again, a refusal is not', async () => {
  const A = account({ fail: ['unavailable'] }), a = page(A.claude, box); a.s.read(); a.s.connect(); await sleep(8);
  a.s.write(game(3)); await sleep(2200); assert.equal(JSON.parse(A.data.game).run.turn, 3); assert.equal(a.s.where, 'account');
  const R = account({ fail: ['invalid_argument', 'x', 'x'] }), b = box(), r = page(R.claude, () => b); r.s.read(); r.s.connect(); await sleep(8);
  r.s.write(game(3)); await sleep(15); assert.equal(R.writes, 0); assert.equal(r.s.where, 'device'); assert.equal(page(undefined, () => b).s.read().run.turn, 3);
});
