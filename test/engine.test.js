const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../src/engine.js');
require('../src/ages');
const START = (site = 'onoba', mission = 'post', seed = 7, opts) => E.chooseSite(E.chooseMission(E.newRun(seed, opts), mission), site);
const chapters = fn => { for (const path in PATHS) PATHS[path].chapters.forEach((c, age) => fn(path, age, E.chapter(path, age))); };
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
  chapters((path, age, a) => { for (const x of a.dilemmas) assert.ok(['a', 'b'].some(k => E.canDecide({ ...r, path, age, dilemma: x.id, food: 0, water: 0, goods: 0 }, k)), x.id + ' can leave the player stuck'); });
});

test('stability settles the town, and doing well opens bolder missions', () => {
  let r = E.endTurn(quiet(START(), { stability: 24 }));
  assert.equal(r.phase, 'reveal'); assert.equal(r.result, 'thriving'); assert.equal(r.standing, 2);
  assert.equal(E.lessonsLeft(r).length, 3);
  r = E.learn(r, 'cisterns'); assert.equal(r.lessons.length, 1); assert.equal(E.lessonsLeft(r).length, 0);
  const next = E.finishAge(r); assert.equal(next.phase, 'mission'); assert.equal(E.ageOf(next).id, 'london', 'a settled town leads to the next map'); assert.equal(next.carry.families, 5);
  assert.deepEqual(E.offers(next).map(m => m.id), ['market', 'province']);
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

const every = fn => chapters((path, age, a) => a.sites.forEach(s => a.missions.forEach(m => fn(E.chooseSite({ ...E.newRun(s.id.length * 31 + m.tier, { path }), age, phase: 'choose', mission: m.id }, s.id), a, s, m))));

test('no threat is ever stronger than the town can reach', () => every((r, a, s, m) => {
  for (let seed = 0; seed < 12; seed++) {
    let q = E.chooseSite({ ...E.newRun(seed * 99 + 5, { path: r.path }), age: r.age, phase: 'choose', mission: m.id }, s.id);
    for (let t = 1; t <= 14 && q.phase === 'turn'; t++) {
      for (const f of [...E.forecast(q), E.omen(q)]) {
        if (!f || f.boon) continue;
        const most = ['guard', 'shelter'].includes(f.tests) ? E.reach(q, f.tests) : f.tests === 'neighbours' ? 10 : f.tests === 'goods' ? 8 : E.RULES.cap;
        assert.ok(f.power <= most, `${s.id}, ${m.id}, turn ${t}: ${f.name} needs ${f.power} ${f.tests}, the town can reach ${most}`);
      }
      q = E.endTurn({ ...q, dilemma: null, food: 9, water: 9, families: 5, patience: 9, stability: 1 });
    }
  }
}));

test('every threat has something that helps', () => every((r, a, s) => {
  for (const k of [...Object.keys(s.threats), ...(a.fixed || []).map(f => f.id)]) { const t = a.threats[k]; if (!t.boon) assert.ok(E.helps({ ...r, neighbours: 6 }, t.tests).length >= (t.tests === 'goods' ? 1 : 2), `${s.id}: nothing helps against ${t.name}`); }
}));

test('great events are seen coming', () => {
  const at = turn => E.omen({ ...E.chooseSite({ ...E.newRun(2), age: 1, phase: 'choose', mission: 'market' }, 'londinium'), turn });
  assert.equal(at(2), null); assert.equal(at(3).id, 'boudica'); assert.equal(at(3).turnsAway, 4);
  let r = E.chooseSite({ ...E.newRun(2), age: 1, phase: 'choose', mission: 'market' }, 'londinium');
  for (let i = 1; i < 7; i++) r = E.endTurn({ ...r, dilemma: null, food: 9, water: 9, families: 5, patience: 9, stability: 1 });
  assert.equal(E.forecast(r)[0].id, 'boudica');
  assert.equal(E.omen({ ...E.chooseSite({ ...E.newRun(2), age: 1, phase: 'choose', mission: 'market' }, 'rutupiae'), turn: 4 }), null);
});

// --- the campaign ---------------------------------------------------------------------
const PHO = (site = 'kition', seed = 3, over = {}) => E.chooseSite({ ...E.chooseMission(E.newRun(seed, { path: 'phoenicia' }), 'copper'), ...over }, site);
const won = r => E.endTurn(quiet(r, { stability: 60 }));
const sail = (r, mission, site) => { r = E.finishAge(r); return E.chooseSite({ ...r, phase: 'choose', mission }, site); };
const until = (r, turn) => { while (r.turn < turn) r = E.endTurn(quiet(r, { stability: 1, patience: 8, families: 5, goods: 4, turn: r.turn, queue: r.queue.map(q => ({ id: 'raid', power: 1 })) })); return r; };

test('older saves without a path still play the three ages', () => {
  const { path, net, call, ...old } = START(); assert.equal(E.ageOf(old).id, 'gadir'); assert.equal(E.endTurn(quiet(old)).phase, 'turn');
  assert.equal(E.chapter('ages', 0), AGES[0], 'the ages are not touched by the campaign'); assert.ok(!AGES[0].threats.tribute);
});

test('the hint for a storm at Carthage says how many families can help', () => {
  let r = E.newRun(5, { path: 'phoenicia' });
  r = E.chooseSite({ ...r, age: 1, phase: 'choose', mission: 'harbour' }, 'carthage');
  const hint = q => E.helps(q, 'shelter').find(h => h.id === 'watch');
  assert.deepEqual([hint(r).add, hint(r).left], [2, 2]);
  const one = E.put({ ...r, dilemma: null }, 'watch'); assert.equal(hint(one).left, 1);
  assert.equal(hint(E.put(one, 'watch')), undefined, 'a full place is no help');
});

test('a settled town joins the network and its gift helps every later town', () => {
  const r = won(PHO('kition')); assert.equal(r.phase, 'reveal'); assert.deepEqual(r.net.map(t => t.site), ['kition']);
  const c = sail(r, 'harbour', 'carthage'); assert.equal(E.ageOf(c).id, 'africa'); assert.equal(E.ageOf(c).goal, 28);
  const with1 = E.endTurn(quiet(c)), without = E.endTurn(quiet({ ...c, net: [] }));
  assert.equal(with1.goods - without.goods, 1, 'copper from Kition');
  const s = sail(won(PHO('salamis')), 'harbour', 'carthage'); assert.equal(E.spots(s).find(p => p.kind === 'ship').gives.patience, 4, 'skilled crews');
  let out = E.onFall(fallen(PHO()), 'retry'); out = E.onFall(fallen(E.chooseSite(E.chooseMission(out, 'landing'), 'amathus')), 'move');
  assert.equal(out.net.length, 0, 'a lost town sends nothing'); assert.equal(E.ageOf(E.finishAge(out)).id, 'africa', 'and the voyage goes on');
});

test('tribute is announced, paid in goods, and wins patience', () => {
  const r = PHO(); assert.equal(E.omen({ ...r, turn: 3 }).id, 'tribute'); assert.equal(E.omen({ ...r, turn: 3 }).power, 3);
  const at = goods => E.endTurn(quiet(r, { turn: 7, goods, patience: 6, families: 4, queue: [...Array(6).fill({ id: 'raid', power: 1 }), { id: 'tribute', power: 3 }, { id: 'raid', power: 1 }] }));
  assert.equal(at(4).goods, 1); assert.equal(at(4).patience, 8); assert.equal(at(4).report.outcome, 'held');
  assert.equal(at(0).goods, 0); assert.equal(at(0).patience, 1); assert.equal(at(0).families, 4, 'nobody is hurt');
  chapters((path, age, a) => { if (path === 'phoenicia') assert.ok(a.fixed.some(f => f.id === 'tribute')); });
});

test('an older town calls for help, and can be cut off', () => {
  const r = until(sail(won(PHO('kition')), 'harbour', 'carthage'), 6), d = E.dilemmaOf(r);
  assert.equal(r.dilemma, 'call'); assert.match(d.title + d.text, /Kition/); assert.ok(!/[{}]/.test(d.title + d.text));
  assert.equal(E.canDecide({ ...r, goods: 2 }, 'a'), false); assert.equal(E.canDecide({ ...r, families: 3 }, 'b'), false); assert.ok(E.canDecide({ ...r, goods: 0, families: 2 }, 'c'));
  const a = E.decide(r, 'a'); assert.equal(a.goods, r.goods - 3); assert.ok(a.net[0].linked); assert.equal(a.dilemma, null);
  const b = E.decide(r, 'b'); assert.equal(b.families, r.families - 1);
  const c = E.decide(r, 'c'); assert.equal(c.net[0].linked, false); assert.ok(r.net[0].linked, 'the old run is unchanged');
  assert.equal(E.endTurn(quiet(a, { goods: 0 })).goods - E.endTurn(quiet(c, { goods: 0 })).goods, 1, 'its gift is gone');
  assert.notEqual(until(PHO(), 6).dilemma, 'call', 'no older town, no call');
});

test('the ending depends on the towns still in touch', () => {
  let r = PHO('kition'); const plan = [['harbour', 'carthage'], ['narrows', 'motya'], ['post', 'gadir']];
  for (const [m, s] of plan) r = sail(won(r), m, s);
  r = won(r); r = { ...r, picks: 0 }; const end = E.finishAge(r);
  assert.equal(end.phase, 'over'); assert.equal(end.ending, 'won'); assert.equal(end.score - r.score, 4 * E.RULES.linked); assert.equal(E.ending(end).title, 'Your sea'); assert.ok(E.heir(end).name);
  const split = E.finishAge({ ...r, net: r.net.map((t, i) => ({ ...t, linked: i > 2 })) }); assert.equal(E.links(split).length, 1); assert.equal(E.ending(split).title, 'Scattered towns'); assert.equal(E.heir(split).site, 'gadir');
  assert.equal(E.heir({ ...end, net: [] }), null);
});
