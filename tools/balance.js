// Bots play many games and print survival rates. node tools/balance.js [age] [games]
const E = require('../src/engine.js'), fs = require('fs'), path = require('path');
for (const id of ['gadir', 'london', 'cape']) { const f = path.join(__dirname, '../src/ages', id + '.js'); if (fs.existsSync(f)) require(f); }
const { copy, act, end } = E.raw;
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null, N = +process.argv[3] || 120;
let s = 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

const moves = r => {
  const out = [];
  for (const a of E.ACTIONS) {
    if (a === 'build') { for (const w of E.works(r)) if (!w.built && E.can(r, 'build', w.id).ok) out.push([a, w.id]); }
    else if (E.can(r, a).ok) out.push([a]);
  }
  return out;
};
function value(r) {
  if (r.phase === 'fallen') return -999;
  if (r.phase !== 'turn') return r.people * 3;
  const v = E.view(r), left = E.TURNS - r.turn + 1, n = v.need;
  let x = r.people * 1.2 + Math.min(r.food, n * 1.6) * 1.7 + Math.min(r.water, n * 1.6) * 1.9 + Math.min(r.wealth, 8) * .7;
  x += (Math.min(v.income.food, n) + Math.min(v.income.water, n)) * left * .9 + v.income.wealth * left * .4 + (v.defence + v.shelter) * .5 + r.goodwill * .6;
  const t = E.forecast(r)[0];
  if (t && !t.boon) x -= Math.max(0, t.power - t.resist - 3) * 2;
  return x;
}
// Look at every set of actions for this turn and keep the best (or a random one).
function plan(r, skill) {
  if (rnd() > skill) { while (r.left > 0) { const m = moves(r); if (!m.length) break; act(r, ...m[rnd() * m.length | 0]); } return end(r); }
  let best = null, bv = -1e9;
  const order = { trade: 0, parley: 1, build: 2, food: 3, water: 4, defend: 5 };
  const go = (q, min) => {
    const m = q.left > 0 ? moves(q).filter(k => order[k[0]] >= min) : [];
    if (!m.length) { const e = end(copy(q)), v = value(e); if (v > bv) { bv = v; best = e; } return; }
    for (const k of m) go(act(copy(q), ...k), order[k[0]]);
  };
  go(r, 0);
  return best;
}
function rate(age, site, level, skill, n) {
  let won = 0, strong = 0, ppl = 0;
  for (let i = 0; i < n; i++) {
    let r = E.newRun(1000 + i * 77 + level, level); r.age = age;
    r = E.chooseSite(r, site);
    while (r.phase === 'turn') r = plan(copy(r), skill);
    if (r.phase === 'reveal') { won++; ppl += r.people; if (r.result === 'strong') strong++; }
  }
  return { won: Math.round(won / n * 100), strong: Math.round(strong / n * 100), ppl: Math.round(ppl / (won || 1)) };
}
module.exports = { rate };
if (require.main === module) AGES.forEach((a, i) => {
  if (only && a.id !== only) return;
  console.log(`\n${a.id}: % of games survived (people at the end)\nsite          random  sensible  best        sensible, by level 1 to 5`);
  const sum = [0, 0];
  for (const t of a.sites) {
    const x = rate(i, t.id, 3, 0, N * 2), y = rate(i, t.id, 3, .7, N), z = rate(i, t.id, 3, 1, N);
    sum[0] += x.won / 4; sum[1] += y.won / 4;
    const l = [1, 2, 3, 4, 5].map(k => rate(i, t.id, k, .7, N >> 1).won);
    console.log(t.id.padEnd(13), String(x.won).padStart(5), `${y.won} (${y.ppl})`.padStart(10), `${z.won} (${z.ppl}) strong ${z.strong}`.padStart(20), '  ', l.join(' '));
  }
  console.log('average      ', String(Math.round(sum[0])).padStart(5), String(Math.round(sum[1])).padStart(6));
});
