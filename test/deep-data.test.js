const test = require('node:test'), assert = require('node:assert/strict');
require('../src/ages');
const D = require('../src/deep/data.js');

const CHAPTERS = ['cyprus', 'africa', 'sicily', 'gadir'];
const STOCKS = ['food', 'water', 'timber', 'copper', 'purple', 'silver'];
const WORTH = { food: 1, water: 0.7, timber: 1, copper: 1.7, silver: 2, purple: 3 };
const TRADES = ['sailor', 'farmer', 'mason', 'trader'];
const PLOTS = ['shore', 'hill', 'square', 'gate', 'edge'];
const BUILDINGS = {
  granary: ['square', 'edge'], cistern: ['square', 'hill'], wall: ['gate', 'hill'], mole: ['shore'], houses: ['square', 'hill', 'edge'],
  shipyard: ['shore'], ovens: ['square'], press: ['edge', 'square'], dyeworks: ['shore', 'edge'], kilns: ['edge', 'gate'],
  smithy: ['gate', 'square'], guardhouse: ['gate', 'hill'], temple: ['hill', 'square'], greekhouse: ['shore', 'square'],
  governor: ['square'], council: ['square'], tradeport: ['shore'], warport: ['shore'],
};
const age = id => AGES.find(a => a.id === id);
const chapters = fn => CHAPTERS.forEach(id => fn(id, D.chapters[id]));
const requests = () => CHAPTERS.flatMap(id => D.chapters[id].requests.map(q => ({ ...q, chapter: id })));
const stocks = (bag, what) => {
  assert.ok(Object.keys(bag).length, what);
  for (const [k, n] of Object.entries(bag)) { assert.ok(STOCKS.includes(k), `${what}: ${k}`); assert.ok(Number.isInteger(n) && n > 0, `${what}: ${n}`); }
};
const worth = bag => Object.entries(bag).reduce((sum, [k, n]) => sum + WORTH[k] * n, 0);
const unique = (list, what) => assert.equal(new Set(list).size, list.length, `${what} are not unique`);
const short = (s, max, what) => assert.ok(typeof s === 'string' && s.length > 0 && s.length <= max, `${what}: "${s}"`);

test('every chapter and town is there, with the Greeks and their harbour', () => {
  assert.deepEqual(Object.keys(D.chapters), CHAPTERS);
  chapters((id, c) => {
    assert.equal(c.greeks, id === 'sicily' ? 4 : 5);
    assert.ok(c.greekPort.name);
    assert.deepEqual(Object.keys(c.sites).sort(), age(id).sites.map(s => s.id).sort());
  });
});

test('every town has five plots that differ, a trade and wares for its ore', () => {
  const seen = [];
  chapters((id, c) => {
    for (const [site, s] of Object.entries(c.sites)) {
      assert.equal(s.plots.length, 5, site);
      unique(s.plots.map(p => p.id), `${site} plot ids`);
      unique(s.plots.map(p => p.name), `${site} plot names`);
      for (const p of s.plots) { assert.ok(PLOTS.includes(p.type), `${site}: ${p.type}`); short(p.name, 18, site); }
      const types = s.plots.map(p => p.type);
      assert.ok(types.includes('square'), `${site} has no square`);
      assert.ok(types.includes('hill') || types.includes('gate'), `${site} has no hill or gate`);
      seen.push(s.plots.map(p => p.type + p.name).join());
      assert.ok(s.trade.name);
      assert.ok(STOCKS.includes(s.trade.gives) && STOCKS.includes(s.trade.wants) && s.trade.gives !== s.trade.wants, site);
      const ore = age(id).sites.find(x => x.id === site).spots.filter(p => p.kind === 'ore').map(p => p.id);
      assert.deepEqual(Object.keys(s.ware), ore, `${site} wares`);
      for (const w of Object.values(s.ware)) assert.ok(['copper', 'silver', 'timber'].includes(w));
    }
    assert.ok(new Set(Object.values(c.sites).map(s => s.trade.gives)).size >= 3, `${id} sells too little`);
  });
  unique(seen, 'towns');
  const types = site => CHAPTERS.flatMap(id => D.chapters[id].sites[site]?.plots.map(p => p.type) ?? []);
  assert.ok(!types('tamassos').includes('shore'));
  for (const island of ['motya', 'gadir']) assert.ok(!types(island).includes('edge'), island);
  assert.ok(types('carthage').includes('gate'));
});

test('eight market offers a chapter, fair but not equal', () => {
  chapters((id, c) => {
    assert.equal(c.offers.length, 8);
    unique(c.offers.map(o => JSON.stringify(o)), `${id} offers`);
    for (const o of c.offers) {
      stocks(o.give, id); stocks(o.get, id);
      assert.ok(!Object.keys(o.give).some(k => k in o.get), JSON.stringify(o));
      const ratio = worth(o.get) / worth(o.give);
      assert.ok(ratio >= 1.2 - 1e-9 && ratio <= 1.5 + 1e-9, `${id} ${JSON.stringify(o)} ${ratio}`);
    }
  });
});

test('requests: 5 from Tyre, 5 from the locals, 4 from the Greeks, all well formed', () => {
  chapters((id, c) => {
    const from = who => c.requests.filter(q => q.from === who).length;
    assert.deepEqual([from('tyre'), from('locals'), from('greeks'), c.requests.length], [5, 5, 4, 14], id);
  });
  const all = requests(), kinds = new Set();
  unique(all.map(q => q.id), 'request ids');
  for (const q of all) {
    short(q.title, 28, q.id); short(q.text, 130, q.id); short(q.fact, 140, q.id);
    assert.ok(!/\d/.test(q.text), `${q.id}: no numbers in the text`);
    assert.ok(Number.isInteger(q.due) && q.due >= 2 && q.due <= 4, q.id);
    const [kind, ...rest] = Object.keys(q.ask);
    assert.equal(rest.length, 0, q.id);
    const a = q.ask[kind];
    if (kind === 'give') stocks(a, q.id);
    else if (kind === 'have' || kind === 'not') for (const b of [].concat(a)) assert.ok(b in BUILDINGS, `${q.id}: ${b}`);
    else {
      assert.equal(kind, 'reach', q.id);
      const [[k, n], ...more] = Object.entries(a);
      assert.ok(['guard', 'shelter', 'locals'].includes(k) && n > 0 && !more.length, q.id);
    }
    kinds.add(kind === 'reach' ? `reach ${Object.keys(a)[0]}` : kind === 'have' || kind === 'not' ? kind : kind);
    if (q.win.family) assert.deepEqual(q.win, { family: 1 }, q.id);
    else { stocks(q.win, q.id); assert.ok(worth(q.win) >= 2 && worth(q.win) <= 6, `${q.id} win ${worth(q.win)}`); }
    if (q.angers) assert.ok(['tyre', 'locals', 'greeks'].includes(q.angers) && q.angers !== q.from, q.id);
    for (const site of q.sites ?? []) assert.ok(site in D.chapters[q.chapter].sites, `${q.id}: ${site}`);
  }
  assert.deepEqual([...kinds].sort(), ['give', 'have', 'not', 'reach guard', 'reach locals', 'reach shelter']);
  const angry = all.filter(q => q.angers).length;
  assert.ok(angry >= 14 && angry <= 23, `${angry} requests anger someone`);
});

test('a building that is asked for fits a plot in every town that gets the request', () => {
  for (const q of requests()) {
    if (!q.ask.have) continue;
    const c = D.chapters[q.chapter];
    for (const site of q.sites ?? Object.keys(c.sites)) {
      const types = c.sites[site].plots.map(p => p.type);
      assert.ok([].concat(q.ask.have).some(b => BUILDINGS[b].some(t => types.includes(t))), `${q.id} cannot be built in ${site}`);
    }
  }
});

test('three lessons a chapter, with known gifts', () => {
  const ids = [];
  chapters((id, c) => {
    assert.equal(c.lessons.length, 3, id);
    for (const l of c.lessons) {
      ids.push(l.id);
      assert.ok(l.name && l.note, l.id);
      assert.ok(Object.keys(l.gives).length, l.id);
      for (const [k, v] of Object.entries(l.gives)) {
        if (k === 'start' || k === 'income') stocks(v, l.id);
        else if (k === 'xp') for (const [trade, n] of Object.entries(v)) assert.ok(TRADES.includes(trade) && n > 0, l.id);
        else assert.ok(['lead', 'guard', 'shelter', 'cap', 'patience'].includes(k) && v > 0, `${l.id}: ${k}`);
      }
    }
  });
  unique(ids, 'lesson ids');
});

test('a fact for every building, and short tips', () => {
  assert.deepEqual(Object.keys(D.facts).sort(), Object.keys(BUILDINGS).sort());
  for (const [b, f] of Object.entries(D.facts)) assert.ok(f.length > 20 && f.length <= 220, b);
  assert.ok(D.tips.length >= 10 && D.tips.length <= 12);
  unique(D.tips.map(t => t.id), 'tip ids');
  const when = ['first', 'autumn', 'winter', 'spring', 'ship', 'market', 'build', 'working', 'skill', 'promise', 'threat', 'rough'];
  for (const t of D.tips) { assert.ok(when.includes(t.when), t.id); short(t.text, 140, t.id); }
});

test('no long dashes and no exclamation marks', () => {
  assert.ok(!/[—–!]/.test(JSON.stringify(D)));
});
