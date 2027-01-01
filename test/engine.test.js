const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../src/engine.js');
require('../src/ages/gadir.js');
const START = (site = 'onoba', mission = 'post', seed = 7, opts) => E.chooseSite(E.chooseMission(E.newRun(seed, opts), mission), site);
const quiet = (r, over = {}) => ({ ...r, dilemma: null, queue: Array.from({ length: 40 }, () => ({ id: 'raid', power: 1 })), food: 9, water: 9, ...over });
const fallen = r => E.endTurn(quiet(r, { patience: 1, stability: 0 }));

test('a journey starts with two missions, then a town, then a turn', () => {
  const r = E.newRun(1);
  assert.deepEqual(E.offers(r).map(m => m.id), ['foothold', 'post']);
  assert.equal(E.chooseMission(r, 'tribute'), r, 'the boldest mission is not open yet');
  assert.equal(E.chooseSite(r, 'gadir'), r, 'no town before a mission');
  const t = START();
  assert.equal(t.phase, 'turn'); assert.equal(E.view(t).families, 4); assert.equal(E.view(t).patience, 11);
});

test('the same seed gives the same game, and choices never change the old run', () => {
  const play = () => { let r = START('spal'); for (let i = 0; i < 6 && r.phase === 'turn'; i++) { if (r.dilemma) r = E.decide(r, E.canDecide(r, 'a') ? 'a' : 'b'); r = E.endTurn(E.put(E.put(r, 'water'), 'field')); } return r; };
  assert.deepEqual(play(), play());
  const r = START(), was = JSON.stringify(r);
  E.endTurn(E.put(r, 'water')); E.outlook(r); E.take(r, 'water');
  assert.equal(JSON.stringify(r), was);
});

test('spots have room, locks and prices', () => {
  let r = quiet(START('onoba'), { goods: 0, neighbours: 4, families: 7 });
  r = E.put(E.put(E.put(r, 'water'), 'water'), 'water');
  assert.equal(r.place.water, 2);
  assert.match(E.can(r, 'water').why, /room/); assert.match(E.can(r, 'field').why, /trust/); assert.match(E.can(r, 'ship').why, /goods/); assert.match(E.can(r, 'build').why, /goods/);
  assert.equal(E.take(r, 'water').place.water, 1);
  const two = quiet(START(), { families: 2 });
  assert.match(E.can(E.put(E.put(two, 'water'), 'fish'), 'ore').why, /task/);
});

test('goods cannot be promised twice', () => {
  let r = quiet(START(), { goods: 4, families: 7 });
  r = E.put(r, 'build', 'wall');
  assert.equal(E.view(r).spare, 1);
  assert.equal(E.can(r, 'ship').ok, false);
  r = E.put(E.take(r, 'build'), 'ship');
  assert.equal(E.can(r, 'build', 'wall').ok, false);
  const e = E.endTurn(r);
  assert.equal(e.goods, 2); assert.equal(e.patience, 10, 'patience never goes above its start');
  assert.equal(E.endTurn(E.put(quiet(START(), { goods: 2, patience: 4 }), 'ship')).patience, 6);
});

test('families eat and drink, and hunger costs stability and families', () => {
  const fed = E.endTurn(quiet(START()));
  assert.equal(fed.food, 5); assert.equal(fed.stability, 2);
  const dry = E.endTurn(quiet(START(), { water: 0, stability: 5 }));
  assert.equal(dry.report.noWater, 4); assert.equal(dry.families, 2); assert.equal(dry.stability, 5);
});

test('a threat is held, grazes or hits', () => {
  const at = power => E.endTurn(quiet(START(), { queue: [{ id: 'raid', power }, ...Array(9).fill({ id: 'raid', power: 1 })], stability: 6 }));
  assert.equal(at(1).report.outcome, 'held');
  assert.equal(at(2).report.outcome, 'grazed'); assert.equal(at(2).families, 4);
  assert.equal(at(3).report.outcome, 'hit'); assert.equal(at(3).families, 3);
  const watch = E.endTurn(E.put(quiet(START(), { queue: [{ id: 'raid', power: 3 }, { id: 'raid', power: 1 }] }), 'watch'));
  assert.equal(watch.report.outcome, 'held', 'a family on watch helps this turn');
});

test('the outlook is exactly what happens', () => {
  for (let seed = 1; seed < 30; seed++) {
    let r = START(AGES[0].sites[seed % 4].id, 'post', seed);
    for (let i = 0; i < 8 && r.phase === 'turn'; i++) {
      if (r.dilemma) { r = E.decide(r, E.canDecide(r, 'a') ? 'a' : 'b'); continue; }
      for (const s of E.spots(r)) if (s.kind !== 'build') r = E.put(r, s.id);
      const out = E.outlook(r); r = E.endTurn(r); assert.deepEqual(r.report, out);
    }
  }
});

test('a dilemma stops the turn until it is decided', () => {
  const r = { ...START(), dilemma: 'catch', food: 1 };
  assert.equal(E.endTurn(r), r); assert.equal(E.put(r, 'water'), r);
  assert.equal(E.canDecide(r, 'a'), false); assert.equal(E.decide(r, 'a'), r);
  const d = E.decide(r, 'b'); assert.equal(d.dilemma, null); assert.equal(d.neighbours, r.neighbours - 2);
  for (const x of AGES[0].dilemmas) assert.ok(['a', 'b'].some(k => E.canDecide({ ...r, dilemma: x.id, food: 0, water: 0, goods: 0 }, k)), x.id + ' can leave the player stuck');
});

test('stability settles the town, and doing well opens bolder missions', () => {
  let r = E.endTurn(quiet(START(), { stability: 24 }));
  assert.equal(r.phase, 'reveal'); assert.equal(r.result, 'thriving'); assert.equal(r.standing, 2);
  assert.equal(E.lessonsLeft(r).length, 3);
  r = E.learn(r, 'cisterns'); assert.equal(r.lessons.length, 1); assert.equal(E.lessonsLeft(r).length, 0);
  r = E.finishAge(r); assert.equal(r.ending, 'won');
  const next = E.newRun(3, { standing: r.standing, lessons: r.lessons });
  assert.deepEqual(E.offers(next).map(m => m.id), ['post', 'tribute']);
  assert.equal(E.endTurn(quiet(START(), { stability: 24, lostFamilies: 1 })).result, 'steady');
});

test('a fall: retry once, then move on or an emergency settlement', () => {
  let r = fallen(START()); assert.equal(r.how, 'recalled');
  assert.deepEqual(E.fallOptions(r), ['retry']); assert.equal(E.onFall(r, 'move'), r);
  r = E.onFall(r, 'retry'); assert.equal(r.phase, 'mission'); assert.ok(E.known(r, 'onoba'));
  r = fallen(E.chooseSite(E.chooseMission(r, 'foothold'), 'asta'));
  assert.deepEqual(E.fallOptions(r), ['move', 'emergency']);
  const gone = E.onFall(r, 'move'); assert.equal(gone.result, 'moved'); assert.equal(gone.score, 0); assert.equal(E.lessonsLeft(gone).length, 0);
  let c = E.onFall(r, 'emergency'); assert.equal(E.chooseSite(c, 'asta'), c, 'not where a town fell');
  c = E.chooseSite(c, 'gadir'); assert.equal(c.families, 3); assert.equal(E.can(c, 'market').ok, false);
  for (let i = 0; i < 4; i++) { assert.equal(c.phase, 'turn'); c = E.endTurn(quiet(c)); }
  assert.equal(c.result, 'rebuilt'); assert.equal(c.phase, 'reveal');
  const dead = E.endTurn(quiet(E.chooseSite(E.onFall(r, 'emergency'), 'gadir'), { water: 0, food: 0 }));
  assert.equal(dead.phase, 'over'); assert.equal(dead.ending, 'lost');
});

test('two scouting trips, kept through a retry', () => {
  let r = E.chooseMission(E.newRun(1), 'post');
  r = E.scout(E.scout(E.scout(r, 'onoba'), 'onoba'), 'gadir');
  assert.equal(E.trips(r), 0); assert.equal(E.scout(r, 'asta'), r); assert.equal(E.likely(r, 'spal').length, 2);
  assert.equal(E.trips(E.onFall(fallen(E.chooseSite(r, 'spal')), 'retry')), 0);
});
