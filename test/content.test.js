// Every age file must fit docs/contract.md.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const E = require('../src/engine.js');
require('../src/ages/gadir.js'); require('../src/ages/london.js'); require('../src/ages/cape.js'); require('../maps/maps.js');
const root = path.join(__dirname, '..');
const len = (s, max, what) => { assert.equal(typeof s, 'string', what); assert.ok(s.length > 1 && s.length <= max, `${what}: ${s.length} of ${max} characters: ${s}`); assert.ok(!/—|!/.test(s), `${what}: no dashes or exclamation marks: ${s}`); };
const GIVES = { defence: 1, shelter: 1, cap: 1, tradeFood: 1, lead: 1, income: ['food', 'water', 'wealth', 'goodwill'], yield: ['food', 'water', 'trade', 'defend', 'parley'], guard: null, start: ['people', 'wealth', 'goodwill', 'stores'] };

test('three ages in order', () => assert.deepEqual(AGES.map(a => a.id), ['gadir', 'london', 'cape']));

for (const a of AGES) test(`age ${a.id}`, () => {
  const gives = (g, what) => { for (const k in g) { assert.ok(k in GIVES, `${what}: unknown effect ${k}`); if (GIVES[k] && GIVES[k] !== 1) for (const j in g[k]) assert.ok(GIVES[k].includes(j), `${what}: ${k}.${j}`); if (k === 'guard') for (const j in g[k]) assert.ok(a.threats[j], `${what}: guard ${j}`); } };
  len(a.title, 28, 'title'); len(a.brief, 230, 'brief'); len(a.who, 40, 'who'); assert.ok(Number.isInteger(a.years.from) && a.years.step > 0);
  assert.ok(MAPS[a.map] && MAPS[a.map].pts[a.ship]);
  for (const f of [a.map, a.map + '_today']) assert.ok(fs.existsSync(`${root}/maps/${f}.jpg`), f);
  for (const l of a.labels) { assert.ok(MAPS[a.map].pts[l.at], 'label ' + l.at); len(l.name, 22, 'label'); if (l.sub) len(l.sub, 24, 'label sub'); }
  assert.equal(a.sites.length, 4); assert.ok(a.sites.some(s => s.real));
  for (const s of a.sites) {
    len(s.name, 14, 'site name'); len(s.today, 30, 'today'); len(s.line, 80, s.id + ' line'); len(s.risk, 75, s.id + ' risk'); len(s.fate, 175, s.id + ' fate');
    assert.equal(s.why.length, 2); s.why.forEach(w => len(w, 36, s.id + ' why'));
    assert.ok(MAPS[a.map].pts[s.id], s.id + ' pin'); assert.ok(MAPS[s.close].pts.town, s.close); assert.ok(fs.existsSync(`${root}/maps/${s.close}.jpg`));
    for (const k of ['food', 'water', 'trade']) assert.ok(s.yield[k] >= 1 && s.yield[k] <= 7, `${s.id} yield ${k}`);
    for (const k of ['defence', 'shelter', 'goodwill']) assert.ok(s.base[k] >= 0 && s.base[k] <= 8);
    const ids = Object.keys(s.threats); ids.forEach(t => assert.ok(a.threats[t], t));
    assert.ok(ids.some(t => a.threats[t].boon), s.id + ' needs a good event'); assert.ok(ids.filter(t => !a.threats[t].boon).length >= 3);
    assert.ok(E.works({ ...E.chooseSite({ ...E.newRun(1), age: AGES.indexOf(a) }, s.id) }).length >= 5, s.id + ' needs 5 works');
    for (const v of Object.values(E.siteBars(s))) assert.ok(v >= 1 && v <= 5);
  }
  for (const [id, t] of Object.entries(a.threats)) {
    len(t.name, 30, id); len(t.warn, 80, id + ' warn'); len(t.held, 90, id + ' held');
    if (t.boon) assert.ok(Object.keys(t.gives).length); else { assert.ok(E.STATS.includes(t.tests), id); assert.ok(t.power >= 3 && t.power <= 9); len(t.fail, 90, id + ' fail'); assert.ok(t.hit.people); }
  }
  for (const f of a.fixed || []) assert.ok(a.threats[f.id] && f.turn >= 2 && f.turn <= 10);
  for (const w of a.works) { len(w.name, 22, w.id); len(w.note, 48, w.id); assert.ok(w.cost >= 2 && w.cost <= 8); gives(w.gives, w.id); (w.sites || []).forEach(x => assert.ok(a.sites.some(s => s.id === x))); }
  assert.equal(a.lessons.length, 3); for (const l of a.lessons) { len(l.name, 26, l.id); len(l.note, 75, l.id); gives(l.gives, l.id); }
  const v = a.reveal; len(v.title, 32, 'reveal title'); len(v.text, 260, 'reveal text'); len(v.already, 170, 'already'); assert.ok(v.points.length >= 2 && v.points.length <= 4); v.points.forEach(p => len(p, 120, 'point'));
  for (const s of v.shots) { assert.ok(MAPS[s.close]); len(s.caption, 95, 'caption'); for (const m of s.marks) { assert.ok(MAPS[s.close].lines[m.line], m.line); len(m.text, 28, 'mark'); assert.ok(['sea', 'warm', 'light'].includes(m.tone)); } }
  assert.ok(v.sources.length >= 2); for (const s of v.sources) { len(s.t, 80, 'source'); assert.match(s.u, /^https:\/\//); }
});
