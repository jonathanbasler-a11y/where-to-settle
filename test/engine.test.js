const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../src/engine.js');
require('../src/ages/gadir.js'); require('../src/ages/london.js'); require('../src/ages/cape.js');

const pass = r => { while (r.phase === 'turn') r = E.endTurn(r); return r; };      // do nothing: always falls
const die = r => pass(E.chooseSite(r, E.ageOf(r).sites[0].id));
function win(r, site) { // stand in for a good game: refill every turn
  r = E.chooseSite(r, site || E.ageOf(r).sites[0].id);
  while (r.phase === 'turn') r = E.endTurn({ ...r, people: 60, food: 14, water: 14, wealth: 9, goodwill: 9, watch: 20, brace: 20 });
  return r;
}

test('same seed, same run; runs are never changed in place', () => {
  const a = E.newRun(42), frozen = JSON.stringify(a);
  assert.deepEqual(pass(E.chooseSite(a, 'gadir')), pass(E.chooseSite(E.newRun(42), 'gadir')));
  assert.equal(JSON.stringify(a), frozen);
  const b = E.chooseSite(a, 'gadir'), f2 = JSON.stringify(b);
  E.act(b, 'food'); E.act(b, 'build', 'cistern'); E.endTurn(b);
  assert.equal(JSON.stringify(b), f2);
  assert.notDeepEqual(E.chooseSite(E.newRun(1), 'gadir').queue, E.chooseSite(E.newRun(2), 'gadir').queue);
});

test('scouting: two trips per age, kept on retry, fresh in the next age', () => {
  const a = E.newRun(3); assert.equal(E.trips(a), 2); assert.equal(E.known(a, 'gadir'), false);
  let r = E.scout(E.scout(a, 'gadir'), 'spal');
  assert.equal(E.trips(a), 2); assert.equal(E.trips(r), 0); assert.ok(E.known(r, 'gadir')); assert.equal(E.scout(r, 'asta'), r);
  assert.equal(E.trips(E.scout(E.scout(a, 'gadir'), 'gadir')), 1);
  assert.equal(E.chooseSite(r, 'asta').phase, 'turn'); // settling unscouted is allowed
  const again = E.onFall(die(r), 'retry'); assert.equal(E.trips(again), 0); assert.ok(E.known(again, 'spal')); assert.ok(E.known(again, 'onoba'));
  assert.equal(E.trips(E.finishAge(win(r))), 2);
  assert.deepEqual(E.likely(a, 'onoba')[0], 'Quarrel with the town');
});

test('actions: three per turn, twice each at most, works cost wealth', () => {
  let r = E.chooseSite(E.newRun(5), 'onoba');
  assert.equal(r.left, 3);
  const f = r.food; r = E.act(r, 'food'); assert.equal(r.food, Math.min(14, f + 4));
  r = E.act(r, 'food'); assert.equal(E.can(r, 'food').ok, false); assert.equal(E.act(r, 'food'), r);
  const w = r.wealth; r = E.act(r, 'build', 'cistern'); assert.equal(r.wealth, w - 4); assert.deepEqual(r.works, ['cistern']);
  assert.equal(r.left, 0); assert.equal(E.can(r, 'water').ok, false);
  r = E.endTurn(r); assert.equal(r.turn, 2); assert.equal(r.left, 3); assert.equal(E.can(r, 'build', 'cistern').ok, false);
});

test('a met threat holds, an unmet one hurts', () => {
  const r = E.chooseSite(E.newRun(5), 'gadir'); r.queue = r.queue.map(() => ({ id: 'raid', power: 9 }));
  const held = E.endTurn({ ...r, watch: 9 }), hit = E.endTurn(r);
  assert.equal(held.report.outcome, 'held'); assert.equal(held.report.lost, undefined);
  assert.equal(hit.report.outcome, 'hit'); assert.ok(hit.report.lost > 0);
});

test('warnings: one turn ahead at level 3, two at levels 1 and 2', () => {
  const n = l => E.forecast(E.chooseSite(E.newRun(5, l), 'gadir')).length;
  assert.deepEqual([1, 2, 3, 4, 5].map(n), [2, 2, 1, 1, 1]);
});

test('harder levels have stronger threats, and supplies run out sooner', () => {
  const p = l => E.chooseSite(E.newRun(9, l), 'spal');
  for (let l = 1; l < 5; l++) {
    const a = p(l), b = p(l + 1);
    a.queue.forEach((q, i) => q.power && assert.ok(q.power <= b.queue[i].power));
    assert.ok(E.view(a).need <= E.view(b).need);
  }
});

test('difficulty follows wins and losses', () => {
  assert.equal(win(E.newRun(3)).level, 4);
  assert.equal(win(E.newRun(3, 5)).level, 5);
  assert.equal(die(E.newRun(3)).level, 2);
  assert.equal(die(E.newRun(3, 1)).level, 1);
});

test('a fallen town can be retried once, then move on or emergency', () => {
  let r = die(E.newRun(3));
  assert.equal(r.phase, 'fallen'); assert.deepEqual(E.fallOptions(r), ['retry']);
  assert.equal(E.onFall(r, 'move'), r);
  r = E.onFall(r, 'retry'); assert.equal(r.phase, 'choose'); assert.equal(r.age, 0);
  r = die(r); assert.deepEqual(E.fallOptions(r), ['move', 'emergency']); assert.equal(r.level, 1);

  const moved = E.onFall(r, 'move');
  assert.equal(moved.phase, 'reveal'); assert.equal(E.earnsLesson(moved), false);
  const next = E.finishAge(moved, 'guests');
  assert.equal(next.age, 1); assert.equal(next.lessons.length, 0); assert.equal(next.retryUsed, false);
  assert.equal(E.chooseSite(next, E.ageOf(next).sites[0].id).people, 26);
});

test('emergency settlement: four turns, other site, three actions only', () => {
  const r = E.onFall(die(E.onFall(die(E.newRun(3)), 'retry')), 'emergency');
  assert.equal(r.phase, 'camp'); assert.equal(E.chooseSite(r, E.ageOf(r).sites[0].id), r);
  let c = E.chooseSite(r, 'gadir');
  assert.equal(c.mode, 'camp'); assert.equal(E.view(c).turns, 4); assert.equal(E.can(c, 'trade').ok, false); assert.equal(E.can(c, 'food').ok, true);
  const lost = pass(c); assert.equal(lost.phase, 'over'); assert.equal(lost.ending, 'lost');
  const ok = win(r, 'gadir'); assert.equal(ok.result, 'rebuilt'); assert.equal(E.earnsLesson(ok), false);
  assert.equal(E.finishAge(ok).carry.people, 36);
});

test('lessons carry over and count', () => {
  const a = win(E.newRun(3)); assert.ok(E.earnsLesson(a));
  const plain = E.finishAge(a), wise = E.finishAge(a, 'harbours'), s = E.ageOf(plain).sites[0].id;
  assert.equal(E.view(E.chooseSite(wise, s)).shelter, E.view(E.chooseSite(plain, s)).shelter + 2);
});

test('surviving every age ends the run as won', () => {
  let r = E.newRun(3), n = 0;
  while (r.phase !== 'over' && n++ < 9) r = E.finishAge(win(r));
  assert.equal(r.ending, 'won'); assert.equal(r.history.length, 3); assert.ok(r.score > 300);
});
