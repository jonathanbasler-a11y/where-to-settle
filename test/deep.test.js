const test = require('node:test'), assert = require('node:assert/strict');
const E = require('../src/engine.js');
require('../src/ages');
require('../src/deep/catalog.js');
const fs = require('fs');
const REAL = fs.existsSync(__dirname + '/../src/deep/data.js') ? require('../src/deep/data.js') : null;
const D = require('../src/deep/engine.js');
const S = ['food', 'water', 'timber', 'copper', 'purple', 'silver'];

// a small town book of our own, so the rules are tested apart from the stories
const FIXTURE = {
  chapters: {
    cyprus: {
      greeks: 5, greekPort: { name: 'Far harbour' }, offers: [{ give: { food: 1 }, get: { timber: 2 } }, { give: { timber: 1 }, get: { silver: 2 } }, { give: { silver: 1 }, get: { food: 2 } }, { give: { water: 1 }, get: { food: 1 } }],
      requests: [
        { id: 'a', from: 'tyre', title: 'Food for Tyre', text: 'x', ask: { give: { food: 2 } }, due: 2, win: { silver: 1 } },
        { id: 'b', from: 'locals', title: 'No dye', text: 'x', ask: { not: 'dyeworks' }, due: 2, win: { food: 1 } },
        { id: 'c', from: 'greeks', title: 'A wall', text: 'x', ask: { have: 'wall' }, due: 2, win: { family: 1 }, angers: 'tyre' },
      ],
      lessons: [{ id: 'l', name: 'L', note: 'n', gives: { start: { timber: 2 }, xp: { mason: 3 }, patience: 1, cap: 2, lead: 1, guard: 1, shelter: 1, income: { water: 1 } } }],
    },
  },
};
const use = data => { globalThis.DEEP_DATA = data; };
const TRADES = ['sailor', 'farmer', 'mason', 'trader'];
const town = (site = 'kition', mission = 'copper', seed = 3, trades = TRADES) => D.setCrew(D.chooseSite(D.chooseMission(D.newRun(seed), mission), site), trades, []);
/** A season with no dangers, cards or shortages, for testing one rule at a time. */
const quiet = (r, over) => ({ ...r, coming: [], cards: [], promises: [], joining: 0, brace: {}, stock: { food: 9, water: 9, timber: 4, copper: 0, purple: 1, silver: 2 }, ...over });
const end = r => D.endTurn(r);
const fam = (r, trade) => r.fam.find(f => f.trade === trade);
const job = (r, trade, spot, j) => { const n = D.send(r, fam(r, trade).id, spot, j); assert.notEqual(n, r, `${trade} cannot go to ${spot}: ${D.can(r, fam(r, trade).id, spot, j).why}`); return n; };
const skill = (r, trade) => fam(r, trade).xp;

// --- random play ---------------------------------------------------------------------
function picker(seed) { let s = seed * 2654435761 >>> 0 || 1; const f = n => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s % n; }; f.one = l => l[f(l.length)]; return f; }
function moves(r) {
  const out = [];
  if (r.phase !== 'turn') return out;
  for (const q of D.cards(r)) { out.push(() => D.answer(r, q.id, false)); if (q.accept.ok) out.push(() => D.answer(r, q.id, true)); }
  if (r.joining) for (const t of TRADES) out.push(() => D.join(r, t));
  for (const f of r.fam) {
    if (f.at) out.push(() => D.recall(r, f.id));
    if (f.sea) continue;
    for (const s of D.siteOf(r).spots) {
      if (s.kind === 'market') for (const o of r.offers.now) out.push(() => D.send(r, f.id, s.id, { deal: o.id }));
      else if (s.kind === 'ship') { for (const h of D.harbours(r, f.id)) for (const d of h.deals) if (d.ok) out.push(() => D.send(r, f.id, s.id, { to: h.id, deal: d.id })); }
      else if (s.kind === 'build') { for (const p of r.plots) for (const o of D.raw.options(r, f, p, D.raw.spare(r))) if (o.ok) out.push(() => D.send(r, f.id, s.id, { plot: p.id, build: o.id })); }
      else out.push(() => D.send(r, f.id, s.id));
    }
  }
  for (const p of r.plots) if (p.build) { out.push(() => D.toggle(r, p.id)); out.push(() => D.tear(r, p.id)); }
  for (let i = 0; i < r.coming.length; i++) for (let n = 0; n <= 3; n++) out.push(() => D.brace(r, i, n));
  for (const p of r.promises) out.push(() => D.deliver(r, p.id));
  return out;
}
function check(r, where) {
  const cap = r.site && r.plots.length ? D.raw.cap(r) : null;
  for (const k of S) { assert.ok(Number.isInteger(r.stock[k]) && r.stock[k] >= 0, `${where}: ${k} is ${r.stock[k]}`); if (cap) assert.ok(r.stock[k] <= cap[k], `${where}: ${k} over cap`); }
  for (const k of ['patience', 'neighbours', 'greeks', 'stability']) assert.ok(r[k] >= 0, `${where}: ${k}`);
  assert.equal(new Set(r.fam.map(f => f.id)).size, r.fam.length, where + ': a family twice');
  assert.ok(r.fam.every(f => f.id < r.nextId) && r.fam.length <= 8, where);
  if (r.phase === 'turn') {
    const spare = D.raw.spare(r);
    for (const k of [...S, 'patience']) assert.ok(spare[k] >= 0, `${where}: ${k} promised twice`);
    for (const c of r.coming) {
      const t = DEEP_CATALOG.threats[c.id];
      if (t.boon) continue;
      assert.ok(c.lo <= c.power && c.power <= c.hi, `${where}: ${c.power} outside ${c.lo}..${c.hi}`);
      assert.ok(D.raw.felt(r, c, c.lo) <= D.raw.felt(r, c, c.power) && D.raw.felt(r, c, c.power) <= D.raw.felt(r, c, c.hi));
      assert.ok(D.raw.felt(r, c, c.power) <= D.raw.limit(r, t.test), `${where}: ${c.id} cannot be met`);
    }
  }
}
/** One whole campaign of random legal actions. Returns the final run and what happened. */
function campaign(seed, seen, data) {
  const p = picker(seed);
  let r = D.newRun(seed);
  for (let step = 0; step < 6000 && r.phase !== 'over'; step++) {
    const before = r, where = `seed ${seed} step ${step} ${r.phase} ${r.site} turn ${r.turn}`;
    if (r.phase === 'mission') r = D.chooseMission(r, p.one(D.offers(r)).id);
    else if (r.phase === 'choose') r = D.chooseSite(r, p.one(D.ageOf(r).sites).id);
    else if (r.phase === 'crew') {
      const vets = D.veterans(r).slice(0, p(3)).map(v => v.id);
      r = D.setCrew(r, Array.from({ length: D.crewSize(r) - vets.length }, () => p.one(TRADES)), vets);
    } else if (r.phase === 'fallen') r = D.onFall(r, p.one(D.fallOptions(r)));
    else if (r.phase === 'reveal') r = D.lessonsLeft(r).length ? D.learn(r, p.one(D.lessonsLeft(r)).id) : D.finishAge(r);
    else if (r.cards.length) r = D.answer(r, r.cards[0], D.cards(r)[0].accept.ok && p(2) === 0);
    else if (r.joining) r = D.join(r, p.one(TRADES));
    else if (p(6) && r.turn < 60) {
      const m = moves(r);
      if (m.length) r = p.one(m)();
      continue; // not every random move is legal
    } else {
      const out = p(10) === 0 ? D.outlook(r) : null, count = r.fam.length;
      r = D.endTurn(r);
      assert.notEqual(r, before, where + ': the season cannot be ended');
      if (out) assert.deepEqual(r.report, out, where);
      assert.equal(r.fam.length, count - r.report.lost, where + ': families lost or doubled');
      if (seen) seen.seasons++;
    }
    assert.notEqual(r, before, `${where}: nothing can be done`);
    check(r, where);
    if (step % 37 === 0) assert.deepEqual(JSON.parse(JSON.stringify(r)), r, where + ': not plain JSON');
  }
  assert.equal(r.phase, 'over', `seed ${seed}: never ends`);
  return r;
}

// --- rules, on the small town book ----------------------------------------------------
test('a journey: three missions, a town, a crew, then the first season', () => {
  use(FIXTURE);
  const r = D.newRun(1);
  assert.deepEqual(D.offers(r).map(m => m.patience), [9, 8, 7]);
  let t = D.chooseSite(D.chooseMission(r, 'landing'), 'kition');
  assert.equal(t.phase, 'crew'); assert.deepEqual(t.stock, { food: 6, water: 5, timber: 4, copper: 0, purple: 0, silver: 2 });
  assert.equal(D.setCrew(t, ['farmer'], []), t, 'four families');
  assert.equal(D.setCrew(t, ['farmer', 'farmer', 'farmer', 'cook'], []), t);
  t = D.setCrew(t, TRADES, []);
  assert.equal(t.phase, 'turn'); assert.equal(D.view(t).season, 'summer'); assert.equal(D.view(t).goal, DEEP_CATALOG.RULES.goal.cyprus + (DEEP_CATALOG.RULES.towns.kition || {}).goal); assert.equal(D.view(t).year, -850);
  assert.equal(D.timeline(t).length, 6); assert.equal(D.families(t)[0].state, 'free');
});

test('seasons change what the spots give', () => {
  use(FIXTURE);
  const r = town();
  assert.equal(D.spots(r).find(s => s.id === 'water').gives.water, 2);
  assert.equal(D.spots({ ...r, turn: 2 }).find(s => s.id === 'field').job, 'sow');
  let s = quiet(r, { turn: 2 });
  s = end(job(s, 'farmer', 'field'));
  assert.equal(s.sown, 1); assert.equal(s.report.season, 'autumn');
  s = quiet(s, { turn: 4 });
  assert.equal(D.can(s, fam(s, 'mason').id, 'field').ok, true);
  const h = end(job(s, 'farmer', 'field'));
  assert.equal(h.stock.food, 8, '9 + 9 harvest, capped at 12, then 4 eat');
  assert.equal(D.can(quiet(r, { turn: 4 }), 1, 'field').why, 'Nothing was sown.');
  assert.equal(D.can(quiet(r, { turn: 3 }), fam(r, 'sailor').id, 'ship').why, 'No ship leaves in winter.');
});

test('moving a family for one emergency season never costs skill', () => {
  use(FIXTURE);
  for (const trade of TRADES) {
    let r = town();
    r = { ...r, fam: r.fam.map(f => ({ ...f, xp: 7, master: true })) };
    const own = { sailor: 'fish', farmer: 'field', mason: 'ore', trader: 'elders' }[trade];
    for (const other of ['watch', 'water', null, 'fish', 'ore', 'elders']) {
      if (other === own) continue;
      let s = quiet(r);
      s = end(other ? job(s, trade, other) : s);
      assert.equal(skill(s, trade), 7, `${trade} at ${other}`);
      s = end(job(quiet(s), trade, own));
      s = end(other ? job(quiet(s), trade, other) : quiet(s));
      assert.equal(skill(s, trade), 8, `${trade}: work, one season at ${other}, work`);
    }
  }
  let r = town();
  r = { ...r, fam: r.fam.map(f => ({ ...f, xp: 7, master: true })) };
  r = end(job(quiet(r), 'farmer', 'ore'));
  assert.equal(skill(r, 'farmer'), 7);
  r = end(job(quiet(r), 'farmer', 'ore'));
  assert.equal(skill(r, 'farmer'), 3, 'two seasons in a row in another trade cost a level');
});

test('skill adds to the yield and makes a master', () => {
  use(FIXTURE);
  let r = town();
  r = { ...r, fam: r.fam.map(f => ({ ...f, xp: 6 })) };
  assert.equal(D.yieldOf(r, fam(r, 'sailor').id, 'fish').food, 4);
  assert.equal(D.yieldOf(r, fam(r, 'farmer').id, 'fish').food, 2);
  const s = end(job(quiet(r), 'sailor', 'fish'));
  assert.equal(skill(s, 'sailor'), 7); assert.equal(s.stability, r.stability + 1); assert.equal(D.families(s)[0].level, 2);
});

test('hunger costs stability and, by threes, families', () => {
  use(FIXTURE);
  const dry = end(quiet(town(), { stock: { food: 1, water: 0, timber: 0, copper: 0, purple: 0, silver: 0 }, stability: 5 }));
  assert.equal(dry.stability, 4); assert.equal(dry.fam.length, 2); assert.equal(dry.report.lost, 2);
});

test('threats: held, grazed, hit, and braces as the second way out', () => {
  use(FIXTURE);
  const at = (power, extra) => quiet(town(), { coming: [{ id: 'raid', turn: 1, power, lo: power, hi: power }], stability: 6, ...extra });
  assert.equal(end(at(1)).report.threats[0].outcome, 'held');
  assert.equal(end(at(2)).report.threats[0].outcome, 'grazed');
  assert.equal(end(at(4)).report.threats[0].outcome, 'hit'); assert.equal(end(at(4)).fam.length, 4);
  assert.equal(end(at(5)).fam.length, 3, '4 short takes a family');
  let r = at(3);
  r = D.brace(r, 0, 2);
  assert.equal(D.coming(r)[0].short, 0); assert.equal(D.brace(r, 0, 3), r, 'no silver for a third');
  const e = end(r);
  assert.equal(e.report.threats[0].outcome, 'held'); assert.equal(e.stock.silver, 0);
  assert.equal(end(job(at(3), 'farmer', 'watch')).report.threats[0].outcome, 'held');
  assert.equal(end(job(at(3), 'farmer', 'watch')).report.threats[0].have, 3);
});

test('buildings: price, upkeep, pausing, tearing down', () => {
  use(FIXTURE);
  let r = quiet(town(), { stock: { food: 9, water: 9, timber: 3, copper: 0, purple: 0, silver: 0 } });
  assert.equal(D.can(r, fam(r, 'farmer').id, 'build', { plot: 'square', build: 'ovens' }).ok, false, 'dearer for a farmer');
  r = end(job(r, 'mason', 'build', { plot: 'square', build: 'ovens' }));
  assert.equal(r.plots.find(p => p.id === 'square').build, 'ovens'); assert.equal(r.stability, 1); assert.equal(r.stock.timber, 0);
  assert.match(r.report.lines.map(l => l.text).join(), /stands still/);
  const fed = end(quiet(r));
  assert.equal(fed.stock.timber, 3); assert.equal(fed.stock.food, 8);
  const off = end(D.toggle(quiet(r), 'square'));
  assert.equal(off.stock.timber, 4);
  const torn = D.tear(r, 'square');
  assert.equal(torn.stability, 0); assert.equal(torn.plots.find(p => p.id === 'square').build, null);
});

test('a voyage takes its time, winter does not count, and Tyre is pleased', () => {
  use(FIXTURE);
  let r = quiet(town(), { turn: 2, patience: 4, stock: { food: 9, water: 9, timber: 4, copper: 0, purple: 2, silver: 2 } });
  r = job(r, 'sailor', 'ship', { to: 'tyre', deal: 'purple' });
  assert.equal(D.can(r, fam(r, 'farmer').id, 'ship').ok, false, 'one ship');
  const back = end(r);
  assert.equal(back.patience, 4 + 5 - 1); assert.equal(fam(back, 'sailor').sea, null);
  const g = end(job(quiet(town()), 'sailor', 'ship', { to: 'greeks', deal: 'silver' }));
  assert.equal(g.greeks, 6); assert.equal(g.stock.timber, 8);
  assert.equal(D.harbours(quiet(town(), { turn: 2 }), 1).find(h => h.id === 'tyre').backTurn, 3);
});

test('requests: taken, kept, broken, and revenge is announced', () => {
  use(FIXTURE);
  let r = end(quiet(town()));
  assert.equal(r.cards.length, 2); assert.equal(end(r), r, 'cards come first');
  const q = D.cards(r).find(c => c.from !== 'tyre') || D.cards(r)[0], power = { tyre: 'patience', locals: 'neighbours', greeks: 'greeks' }[q.from];
  assert.equal(D.answer(r, q.id, false)[power], r[power] - 1);
  let s = quiet(town(), { promises: [{ id: 'a', due: 1 }] });
  const kept = end(s);
  assert.equal(kept.stability, DEEP_CATALOG.RULES.keep.stability); assert.equal(kept.stock.food, 9 - 4 - 2);
  const broken = end(quiet(s, { promises: [{ id: 'b', due: 1 }], plots: s.plots.map(p => p.id === 'shore' ? { ...p, build: 'dyeworks' } : p), stability: 3 }));
  assert.equal(broken.neighbours, s.neighbours - 3);
  assert.ok(broken.coming.some(c => c.id === 'raid' && c.turn === 3 && c.why));
});

test('lessons and veterans travel on, the town joins the network', () => {
  use(FIXTURE);
  let r = town();
  r = { ...r, fam: r.fam.map((f, i) => ({ ...f, xp: i * 2 })) };
  r = end(quiet(r, { stability: 30 }));
  assert.equal(r.phase, 'reveal'); assert.equal(r.result, 'thriving'); assert.equal(r.net[0].gift.name, 'Copper');
  r = D.learn(r, 'l');
  const n = D.finishAge(r);
  assert.equal(D.ageOf(n).id, 'africa'); assert.equal(n.carry.fam.length, 2);
  let c = D.chooseSite(D.chooseMission(n, 'harbour'), 'utica');
  assert.equal(D.veterans(c).length, 2);
  c = D.setCrew(c, ['mason', 'farmer'], D.veterans(c).map(v => v.id));
  assert.equal(c.fam.length, 4); assert.equal(c.fam[0].xp, 6); assert.equal(c.fam[2].xp, 3, 'the lesson teaches masons');
  assert.ok(D.harbours(c, c.fam[0].id).some(h => h.id === 'town:kition'));
  let away = c;
  for (let i = 0; i < 8 && away.phase === 'turn'; i++) away = end(quiet(away, { patience: 9, stability: 0 }));
  assert.equal(away.net[0].linked, false, 'nobody came');
});

test('a fall: retry once, then only move on', () => {
  use(FIXTURE);
  const fallen = r => end(quiet(r, { patience: 1, stability: 0 }));
  let r = fallen(town());
  assert.equal(r.how, 'recalled'); assert.deepEqual(D.fallOptions(r), ['retry']);
  r = fallen(D.setCrew(D.chooseSite(D.chooseMission(D.onFall(r, 'retry'), 'copper'), 'amathus'), TRADES, []));
  assert.deepEqual(D.fallOptions(r), ['move']); assert.equal(D.onFall(r, 'emergency'), r);
  const gone = D.onFall(r, 'move');
  assert.equal(gone.result, 'moved'); assert.equal(gone.net.length, 0); assert.deepEqual(D.finishAge(gone).carry.fam, []);
});

// --- whole games, with the real town book if it is there -------------------------------
for (const [name, data] of [['fixture', FIXTURE], ...(REAL ? [['real towns', REAL]] : [['fallbacks', undefined]])]) {
  test(`random play, ${name}: no dead ends, nothing lost or doubled`, () => {
    use(data);
    const seen = { seasons: 0 };
    for (let seed = 1; seed <= 250; seed++) campaign(seed, seen);
    assert.ok(seen.seasons > 2000);
  });
  test(`the outlook is exactly what happens, ${name}`, () => {
    use(data);
    let n = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const p = picker(seed + 5000), age = D.newRun(seed);
      const site = p.one(D.ageOf(age).sites).id;
      let r = town(site, p.one(['landing', 'copper', 'chests']), seed);
      for (let i = 0; i < 20 && r.phase === 'turn'; i++) {
        for (const id of [...r.cards]) r = D.answer(r, id, p(2) === 0 && r.promises.length < 3);
        while (r.joining) r = D.join(r, p.one(TRADES));
        for (let k = 0; k < 8; k++) r = p.one(moves(r))();
        while (r.joining) r = D.join(r, p.one(TRADES));
        const out = D.outlook(r), was = JSON.stringify(r), next = D.endTurn(r);
        assert.equal(JSON.stringify(r), was, 'the old run is unchanged');
        assert.deepEqual(next.report, out);
        r = next; n++;
      }
    }
    assert.ok(n > 900);
  });
  test(`the same seed gives the same game, ${name}`, () => {
    use(data);
    for (const seed of [2, 77, 901]) assert.deepEqual(campaign(seed), campaign(seed));
  });
}

if (REAL) test('the real town book fits the rules', () => {
  use(REAL);
  const ids = DEEP_CATALOG.buildings.map(b => b.id);
  assert.equal(ids.length, 18);
  for (const a of AGES.filter(x => REAL.chapters[x.id])) {
    const c = REAL.chapters[a.id];
    for (const s of a.sites) { assert.equal(c.sites[s.id].plots.length, 5, s.id); for (const id of Object.keys(s.threats)) assert.ok(DEEP_CATALOG.threats[id], id); }
    for (const q of c.requests) { for (const b of [].concat(q.ask.have || [], q.ask.not || [])) assert.ok(ids.includes(b), b); for (const k in q.win) assert.ok([...S, 'patience', 'neighbours', 'greeks', 'family', 'stability'].includes(k), q.id + ' wins ' + k); }
    for (const o of c.offers) for (const k in { ...o.give, ...o.get }) assert.ok([...S, 'patience', 'neighbours', 'greeks'].includes(k), k);
  }
});
