// Every age file must fit docs/contract.md.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const E = require('../src/engine.js');
require('../src/ages');
require('../maps/maps.js');
const root = path.join(__dirname, '..');
const len = (s, max, what) => { assert.equal(typeof s, 'string', what); assert.ok(s.length > 1 && s.length <= max, `${what}: ${s.length} of ${max} characters: ${s}`); assert.ok(!/—|!/.test(s), `${what}: no dashes or exclamation marks: ${s}`); };
const has = (o, keys, what) => { for (const k in o) assert.ok(keys.includes(k), `${what}: unknown ${k}`); };
const GOODS = ['food', 'water', 'goods', 'neighbours', 'patience', 'families', 'stability'], KINDS = ['water', 'field', 'fish', 'ore', 'market', 'elders', 'watch', 'ship', 'build'];
const GIVES = { guard: 1, shelter: 1, cap: 1, lead: 1, income: ['food', 'water', 'goods', 'neighbours'], yield: [...KINDS, 'patience'], room: KINDS, start: ['families', 'goods', 'neighbours'] };
const gives = (g, what) => { has(g, Object.keys(GIVES), what); for (const k in g) if (GIVES[k] !== 1) has(g[k], GIVES[k], what + ' ' + k); };

for (const a of AGES) test(`age ${a.id}`, () => {
  const I = a.intro, alone = PATHS.ages.chapters.some(c => c.age === a.id); len(I.title, 36, 'intro'); I.text.forEach(t => len(t, 290, 'intro text'));
  if (alone) { assert.ok(fs.existsSync(`${root}/maps/${I.map}.jpg`)); for (const m of I.marks) assert.ok(MAPS[I.map].pts[m.at], m.at); assert.ok(MAPS[I.map].lines.route); }
  else { assert.equal(a.calls.length, 2); for (const c of a.calls) { len(c.title, 26, 'call'); len(c.text, 150, 'call'); len(c.fact, 130, 'call'); assert.match(c.title + c.text, /{town}/); } }
  for (const f of a.fixed || []) assert.ok(a.threats[f.id] && f.turn >= 5 && f.turn <= 8);
  len(a.title, 28, 'title'); len(a.brief, 230, 'brief'); len(a.who, 40, 'who'); len(a.sponsor, 14, 'sponsor');
  for (const f of [a.map, a.map + '_today']) assert.ok(fs.existsSync(`${root}/maps/${f}.jpg`), f);
  for (const l of a.labels) assert.ok(MAPS[a.map].pts[l.at], 'label ' + l.at);
  assert.deepEqual(a.missions.map(m => m.tier), [1, 2, 3]);
  for (const m of a.missions) { len(m.name, 24, m.id); len(m.text, 130, m.id); assert.ok(m.patience >= 6 && m.patience <= 16 && m.reward >= 1); }
  for (const k in a.advisors) { len(a.advisors[k].name, 14, k); len(a.advisors[k].role, 24, k); }
  assert.equal(a.sites.length, 4); assert.ok(a.sites.some(s => s.real));
  for (const s of a.sites) {
    len(s.name, 14, 'site'); len(s.today, 32, 'today'); len(s.line, 80, s.id + ' line'); len(s.fate, 190, s.id + ' fate'); assert.equal(s.story.length, 3); for (const b of s.story) { assert.ok(s.spots.some(p => p.id === b.at), `${s.id}: story about ${b.at}`); len(b.text, 160, s.id + ' story'); } assert.ok([1, 2, 3].includes(s.hard));
    if (!alone) { len(s.gift.name, 22, s.id + ' gift'); len(s.gift.note, 48, s.id + ' gift'); gives(s.gift.gives, s.id + ' gift'); }
    assert.equal(s.views.length, 2); assert.notEqual(s.views[0].who, s.views[1].who); for (const v of s.views) { assert.ok(a.advisors[v.who]); len(v.says, 100, s.id + ' view'); }
    assert.ok(MAPS[a.map].pts[s.id]); assert.ok(fs.existsSync(`${root}/maps/${s.close}.jpg`)); assert.ok(fs.existsSync(`${root}/maps/${s.board}.jpg`));
    const kinds = s.spots.map(p => p.kind); for (const k of ['water', 'fish', 'field', 'elders', 'watch', 'ship', 'build'].filter(x => !(x === 'field' && s.id === 'gadir') && !(x === 'fish' && s.id === 'tamassos'))) assert.ok(kinds.includes(k), s.id + ' has no ' + k);
    for (const p of s.spots) { assert.ok(KINDS.includes(p.kind)); len(p.name, 16, p.id); assert.ok(p.room >= 1 && p.room <= 3); assert.ok(MAPS[s.board].pts[p.id], `${s.board} ${p.id}`); has(p.gives, [...GOODS, 'guard', 'shelter'], p.id); }
    assert.deepEqual(Object.keys(MAPS[s.board].pts).sort(), s.spots.map(p => p.id).sort(), 'board points and spots match');
    const pts = s.spots.map(p => MAPS[s.board].pts[p.id]); // far enough apart to tap on a phone
    pts.forEach((p, i) => pts.slice(i + 1).forEach((q, j) => assert.ok(Math.hypot((p[0] - q[0]) * 4.6, (p[1] - q[1]) * 3.85) >= 44, `${s.id}: ${s.spots[i].id} and ${s.spots[i + 1 + j].id} are too close`)));
    const ids = Object.keys(s.threats); ids.forEach(t => assert.ok(a.threats[t], t)); assert.ok(ids.some(t => a.threats[t].boon)); assert.ok(ids.filter(t => !a.threats[t].boon).length >= 3);
    assert.ok(a.works.filter(w => !w.sites || w.sites.includes(s.id)).length >= 5);
  }
  for (const [id, t] of Object.entries(a.threats)) {
    len(t.name, 30, id); len(t.warn, 80, id); len(t.held, 90, id);
    if (t.boon) has(t.gives, GOODS, id); else { assert.ok(['guard', 'shelter', 'neighbours', 'food', 'water'].includes(t.tests)); len(t.fail, 90, id); has(t.hit, GOODS, id); assert.ok(t.hit.families); }
  }
  for (const w of a.works) { len(w.name, 22, w.id); len(w.note, 48, w.id); assert.ok(w.cost >= 2 && w.cost <= 5); gives(w.gives, w.id); }
  assert.ok(a.dilemmas.length >= 6);
  for (const d of a.dilemmas) { len(d.title, 26, d.id); len(d.text, 150, d.id); len(d.fact, 130, d.id); for (const k of ['a', 'b']) { len(d[k].label, 24, d.id); has(d[k].gives, GOODS, d.id); } }
  assert.equal(a.lessons.length, 3); for (const l of a.lessons) { len(l.name, 26, l.id); len(l.note, 75, l.id); gives(l.gives, l.id); }
  const v = a.reveal; len(v.title, 32, 'reveal'); len(v.text, 300, 'reveal'); len(v.reason, 50, 'reason'); assert.ok(a.sites.some(s => s.id === v.winner)); len(v.already, 200, 'already'); v.points.forEach(p => len(p, 170, 'point'));
  for (const s of v.shots) { len(s.caption, 95, 'caption'); for (const m of s.marks) assert.ok(MAPS[s.close].lines[m.line], m.line); }
  assert.ok(v.sources.length >= 2); for (const s of v.sources) assert.match(s.u, /^https:\/\//);
});

test('the campaign', () => {
  const P = PATHS.phoenicia;
  for (const p of Object.values(PATHS).filter(x => !x.deep)) { len(p.name, 24, 'path'); len(p.kind, 16, 'path'); len(p.line, 90, 'path'); p.chapters.forEach(c => assert.ok(AGES.some(a => a.id === c.age), c.age)); }
  len(P.note, 110, 'note'); P.chapters.forEach((c, i) => assert.ok(MAPS[P.map].lines['leg' + (i + 1)], 'leg ' + (i + 1)));
  for (const c of P.chapters) for (const s of AGES.find(a => a.id === c.age).sites) assert.ok(MAPS[P.map].pts[s.id], s.id + ' is on the voyage map');
  assert.ok(MAPS.sea_tyre.lines.leg1 && MAPS.sea_tyre.pts.tyre); assert.ok(fs.existsSync(`${root}/maps/sea_tyre.jpg`)); assert.ok(fs.existsSync(`${root}/maps/${P.map}.jpg`));
  const t = P.threats.tribute; len(t.name, 30, 'tribute'); len(t.warn, 80, 'tribute'); len(t.held, 90, 'tribute'); len(t.fail, 90, 'tribute');
  const g = P.chapters[3].intro; len(g.title, 36, 'intro'); g.text.forEach(x => len(x, 290, 'intro'));
  for (const e of P.endings) { len(e.title, 26, 'ending'); len(e.text, 150, 'ending'); } len(P.heir, 170, 'heir');
  const ids = AGES.flatMap(a => a.lessons.map(l => l.id)); assert.equal(new Set(ids).size, ids.length, 'every lesson has its own id');
  const sites = AGES.flatMap(a => a.sites.map(s => s.id)); assert.equal(new Set(sites).size, sites.length);
});
