// Bots play many games and print how often a town becomes stable.
// node tools/balance.js [path] [games] [town], where path is ages or phoenicia
const E = require('../src/engine.js');
require('../src/ages');
const { copy, put, end } = E.raw;
let s = 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

const moves = r => E.spots(r).filter(p => p.open.ok).flatMap(p => p.kind !== 'build' ? [[p.id]] : E.works(r).filter(w => !w.built && !w.planned && w.affordable).map(w => [p.id, w.id]));
function value(r) {
  if (r.phase === 'fallen') return -999;
  if (r.phase !== 'turn') return 500 + r.patience * 3;
  const f = r.families, inc = k => r.works.reduce((n, id) => n + ((E.ageOf(r).works.find(w => w.id === id).gives.income || {})[k] || 0), 0);
  const left = Math.max(2, 8 - r.turn / 2);
  let x = r.stability * 6 + f * 12 + Math.min(r.food, f * 1.5) * 2.2 + Math.min(r.water, f * 1.5) * 2.4 + Math.min(r.goods, 6) * 2 + r.neighbours * 1.2;
  x += Math.min(r.patience, 8) * 2.4 - Math.max(0, 4 - r.patience) * 6 + (inc('food') + inc('water') + inc('goods')) * left * 1.1 + r.works.length * 1.5;
  const o = E.omen(r) || E.forecast(r).find(t => t.tests === 'goods'), v = E.view(r), t = E.forecast(r)[0];
  if (o && o.tests === 'goods') x -= Math.max(0, o.power - r.goods) * 3 / (1 + (o.turnsAway || 0)); // save up for the tribute
  x += E.links(r).length * 25;
  if (t && !t.boon) { const have = v[t.tests] + ({ shelter: 1, goods: 3 }[t.tests] || 2); x -= Math.max(0, t.power - have) * 4; }
  return x;
}
const choose = (r, smart) => { const o = ['a', 'b', 'c'].filter(k => E.canDecide(r, k)); if (!o.length) return E.decide(r, 'b'); return smart ? o.map(k => E.decide(r, k)).sort((p, q) => value(q) - value(p))[0] : E.decide(r, o[rnd() * o.length | 0]); };
function turn(r, skill) {
  const smart = rnd() < skill;
  if (r.dilemma) { r = choose(r, smart); if (r.phase !== 'turn') return r; }
  if (!smart) { r = copy(r); for (let m; (m = moves(r)).length;) put(r, ...m[rnd() * m.length | 0]); return end(r); }
  let best = null, bv = -1e9;
  const ids = E.spots(r).map(p => p.id);
  const go = (q, from) => {
    const m = moves(q).filter(k => ids.indexOf(k[0]) >= from);
    if (!m.length || (q.families - Object.values(q.place).reduce((a, b) => a + b, 0)) === 0) { const e = end(copy(q)), v = value(e); if (v > bv) { bv = v; best = e; } return; }
    for (const k of m) go(put(copy(q), ...k), ids.indexOf(k[0]));
  };
  go(r, 0);
  return best;
}
/** One town on a path. The run brings a lesson and, on a linked path, a steady town from each earlier chapter. */
function rate(site, tier, skill, n, path = 'ages') {
  let age = 0;
  while (!E.chapter(path, age).sites.some(t => t.id === site)) age++;
  const o = { won: 0, good: 0, turns: 0, recalled: 0, cut: 0 };
  for (let i = 0; i < n; i++) {
    let r = E.newRun(1000 + i * 77, { path, standing: Math.min(2, tier) });
    for (let k = 0; k < age; k++) {
      const a = E.chapter(path, k), t = a.sites[(i + k) % 4];
      r.lessons = [...r.lessons, a.lessons[i % 3]];
      if (E.pathOf(r).linked) r.net = [...r.net, { age: a.id, site: t.id, name: t.name, result: 'steady', gift: t.gift, linked: true, asked: 0 }];
    }
    r = E.chooseSite(E.chooseMission({ ...r, age }, E.ageOf({ ...r, age }).missions[tier - 1].id), site);
    while (r.phase === 'turn' && r.turn < 40) r = turn(r, skill);
    if (r.phase === 'reveal') { o.won++; o.turns += r.turn; if (r.result === 'thriving') o.good++; }
    if (r.how === 'recalled') o.recalled++;
    if (r.net.some(t => !t.linked)) o.cut++;
  }
  const pc = v => Math.round(v / n * 100);
  return { won: pc(o.won), good: pc(o.good), turns: (o.turns / (o.won || 1)).toFixed(0), recalled: pc(o.recalled), cut: pc(o.cut) };
}
module.exports = { rate };
if (require.main === module) {
  const [path = 'ages', games = 100, only] = process.argv.slice(2), N = +games;
  const f = v => `${String(v.won).padStart(3)}% in ${String(v.turns).padStart(2)}, ${String(v.good).padStart(2)}% thriving`;
  for (let i = 0; E.chapter(path, i); i++) for (const t of E.chapter(path, i).sites) if (!only || only.split(',').includes(t.id)) for (const tier of [1, 2, 3]) {
    const best = rate(t.id, tier, 1, N >> 1, path);
    console.log(tier === 1 ? `${t.id} (${t.hard})`.padEnd(14) : ' '.repeat(14), `mission ${tier}  random ${String(rate(t.id, tier, 0, N, path).won).padStart(2)}%   careful ${f(rate(t.id, tier, .75, N, path))}   best ${f(best)}${best.cut ? `, ${best.cut}% cut a town off` : ''}`);
  }
}
