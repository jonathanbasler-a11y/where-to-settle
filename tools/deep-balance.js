// Bots that play the strategy campaign, to tune src/deep/catalog.js.
//   node tools/deep-balance.js [games] [siteId|all|siteId,siteId] [tier]
// random: any legal move. short: looks at the season in front of it only. planner: tries its plans some
// seasons ahead, without knowing hidden strengths or what the dice will bring.
// One town at tier 2 with 40 games takes well under a minute on a free machine, all sixteen several minutes.
// Environment: H (seasons ahead, 5), PLANS (plans tried each season, 40), PLAYERS, TUNE (see below).
'use strict';
const os = require('os'), { fork } = require('child_process');
require('../src/engine.js');
require('../src/ages');
require('../src/deep/catalog.js');
require('../src/deep/data.js');
const D = require('../src/deep/engine.js');
const C = globalThis.DEEP_CATALOG, R = C.RULES, X = D.raw;
// TUNE='RULES.chance=0.9;threats.raid.power=6' tries a number without touching the catalog
for (const part of (process.env.TUNE || '').split(';').filter(Boolean)) {
  const [path, value] = part.split('='), keys = path.split('.'), last = keys.pop();
  keys.reduce((o, k) => o[k], C)[last] = JSON.parse(value);
}
const H = Number(process.env.H || 5), PLANS = Number(process.env.PLANS || 40), LONGEST = 32;
const STOCK = R.stocks;

function dice(seed) { let s = (seed * 2654435761 >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// --- a sensible way to spend a season, bent by a "style" -------------------------------------
const WORTH = { granary: 5, cistern: 9, wall: 8, mole: 8, houses: 8, shipyard: 5, ovens: 7, press: 6, dyeworks: 6, kilns: 6, smithy: 6, guardhouse: 5, temple: 9, greekhouse: 5, governor: 6, council: 10, tradeport: 9, warport: 11 };
const PLAIN = { noise: 0, build: {}, want: null, bold: 0.5, cards: 0, ship: 1, pause: {}, def: 1 };
function style(rnd) {
  const ids = C.buildings.map(b => b.id), s = { noise: rnd() * 0.9, build: {}, want: rnd() < 0.5 ? ids[Math.floor(rnd() * ids.length)] : null, bold: rnd(), cards: Math.floor(rnd() * 4), ship: rnd() * 2.5, pause: {}, def: 0.4 + rnd() * 1.2 };
  for (const id of ids) s.build[id] = rnd() * rnd() * 2.2;
  for (const id of ids) if (rnd() < 0.12) s.pause[id] = true;
  return s;
}
const total = g => Object.values(g).reduce((a, b) => a + b, 0);

/** What is wanted in store, given what is coming. */
function targets(r, s) {
  const mouths = r.fam.filter(f => !f.sea).length;
  const t = { food: mouths * 2 + 2, water: mouths * 2 + 2, timber: 5, copper: 2, purple: 2, silver: 4 };
  for (const c of r.coming) {
    const th = C.threats[c.id], near = c.turn - r.turn;
    if (th.boon || near > (s.short ? 0 : 3)) continue;
    const p = X.knows(r, c) ? c.power : c.hi;
    if (th.test === 'food' || th.test === 'water' || th.test === 'silver') t[th.test] = Math.max(t[th.test], p + (th.test === 'silver' ? 0 : mouths));
    if (near > 0) t[th.brace] += 1;
  }
  if (s.want) { const b = X.building(s.want); for (const k in b.cost) t[k] = Math.max(t[k], b.cost[k] + 1); }
  return t;
}
const BASE = { food: 1, water: 1, timber: 0.9, copper: 0.8, purple: 1.1, silver: 1 };
function worthOf(k, n, have, t, cap) { // value of n more (or less) of a stock
  let v = 0;
  for (let i = 0; i < Math.abs(n); i++) {
    const at = n > 0 ? have + i : have - i - 1;
    v += BASE[k] * (at < t[k] / 2 ? 2.6 : at < t[k] ? 1.3 : at < (cap[k] || 9) ? 0.3 : 0);
  }
  return n > 0 ? v : -v;
}

/** Makes one season's decisions on r (a copy), and returns them so they can be replayed with Deep. */
function season(r0, s, rnd) {
  let r = r0;
  const acts = [];
  const when = D.seasonOf(r.turn), cap = X.cap(r), site = D.siteOf(r);
  // requests
  for (const id of [...r.cards]) {
    const q = X.requestOf(r, id), a = q.ask;
    let easy;
    if (a.give) easy = STOCK.every(k => !a.give[k] || r.stock[k] >= a.give[k] - (s.cards === 1 ? 3 : 0));
    else if (a.have) easy = [].concat(a.have).some(b => (WORTH[b] >= 7 || s.want === b) && r.stock.timber >= (s.cards === 1 ? 0 : 2));
    else if (a.not) easy = s.want !== a.not && (a.not === 'dyeworks' || a.not === 'warport' || s.cards === 1);
    else easy = Object.entries(a.reach).every(([k, n]) => X.strength(r, k, () => true) >= n - 2);
    const yes = r.promises.length < 3 && (s.cards === 2 ? false : s.cards === 3 ? rnd() < 0.5 : easy);
    acts.push(['answer', id, yes]);
    r = D.answer(r, id, yes);
  }
  while (r.joining) {
    const count = t => r.fam.filter(f => f.trade === t).length;
    const t = Object.keys(C.trades).sort((a, b) => count(a) - count(b) || (rnd() - 0.5) * s.noise)[0];
    acts.push(['join', t]);
    r = D.join(r, t);
  }
  for (const p of r.plots) if (p.build && Object.keys(X.building(p.build).use).length && p.off !== !!s.pause[p.build]) { acts.push(['toggle', p.id]); p.off = !p.off; }

  const T = targets(r, s);
  const have = X.spare(r);
  const expect = { ...have };
  // buildings will eat and give
  for (const p of r.plots) if (p.build && !p.off) { const b = X.building(p.build); for (const k in b.use) expect[k] -= b.use[k]; for (const k in b.give) expect[k] += b.give[k]; }
  const pat = p => p <= 2 ? 7 : p <= 4 ? 3.5 : p <= 6 ? 1.4 : p <= 8 ? 0.6 : 0.1;
  let patience = r.patience, neighbours = r.neighbours;
  const feud = r.coming.some(c => c.id === 'feud');
  const friendWorth = () => neighbours < 4 ? 2.2 : neighbours < 6 ? 1.3 : neighbours < 8 ? (feud ? 1.1 : 0.7) : 0.1;
  const defence = {};
  for (const c of r.coming) {
    const th = C.threats[c.id];
    if (th.boon || c.turn !== r.turn || (th.test !== 'guard' && th.test !== 'shelter')) continue;
    defence[th.test] = Math.max(defence[th.test] || 0, X.felt(r, c, c.power) - X.strength(r, th.test, p => !p.off));
  }
  const ports = X.ports(r);
  const fieldsRoom = site.spots.filter(x => x.kind === 'field' && !(x.friendly > r.neighbours)).reduce((n, x) => n + x.room, 0);
  let harvesting = 0, sowing = 0;
  const here = {};
  let ships = X.shipsOf(r) - X.atSea(r);
  const taken = new Set(), reserved = new Set();

  const value = g => { let v = 0; for (const k in g) v += k === 'neighbours' ? g[k] * friendWorth() : k === 'patience' ? g[k] * pat(patience) * (g[k] > 0 && patience + g[k] > 10 ? 0.5 : 1) : k === 'greeks' ? g[k] * 0.3 : k === 'family' ? 0 : worthOf(k, g[k], Math.max(0, expect[k]), T, cap); return v; };
  function choices(f) {
    const out = [];
    const add = (spot, v, job, extra) => out.push({ f, spot, v, job, extra });
    for (const x of site.spots) {
      const used = here[x.id] || 0, room = x.kind === 'ship' ? ships + used : x.room;
      if (used >= room || (x.friendly > r.neighbours && (x.kind === 'field' || x.kind === 'water'))) continue;
      const trade = X.tradeFor(x.kind), skill = trade === f.trade ? 0.5 : trade ? (f.out ? -1.2 : -0.1) : 0;
      if (x.kind === 'watch') {
        let v = 0.15;
        for (const k in defence) if (defence[k] > 0) v += Math.min(defence[k], x.gives[k] || 0) * (defence[k] <= 2 * (x.room - used) + R.brace ? 2.6 : 0.8) * s.def;
        add(x, v, undefined);
      } else if (x.kind === 'field' && when === 'autumn') {
        if (have.food >= 1 && sowing < fieldsRoom) add(x, worthOf('food', X.produce({ ...r, turn: r.turn + 2 }, f, x).food, 4, T, cap) * 0.8 + skill, undefined, { sow: 1 });
      } else if (x.kind === 'field' && when === 'spring') {
        if (harvesting < r.sown) add(x, value(X.produce(r, f, x)) + skill, undefined, { harvest: 1 });
      } else if (x.kind === 'market') {
        for (const o of r.offers.now) {
          if (!STOCK.every(k => !o.give[k] || have[k] >= o.give[k])) continue;
          let v = skill;
          for (const k in o.give) v += k === 'patience' ? -o.give[k] * pat(patience - 2) : worthOf(k, -o.give[k], Math.max(0, expect[k]), T, cap);
          v += value(o.get) * (f.trade === 'trader' ? 1.2 : 0.8);
          add(x, v, { deal: o.id }, { give: o.give, get: o.get });
        }
      } else if (x.kind === 'ship') {
        if (when === 'winter') continue;
        for (const p of ports) for (const d of p.deals) {
          if (!STOCK.every(k => !d.give[k] || have[k] >= d.give[k]) || (d.give.patience && have.patience <= d.give.patience) || (d.get.family && (X.freeRoom(r) < 1 || reserved.has('family')))) continue;
          let v = d.get.family ? 7 : value(d.get);
          for (const k in d.give) v += k === 'patience' ? -d.give[k] * pat(patience - 2) : worthOf(k, -d.give[k], Math.max(0, expect[k]), T, cap);
          if (p.kind === 'town' && r.turn - r.touch[p.site] >= 4) v += 3;
          add(x, v * s.ship - (p.seasons - 1) * 2 + skill, { to: p.id, deal: d.id }, { give: d.give, get: d.get });
        }
      } else if (x.kind === 'build') {
        for (const p of r.plots) for (const o of X.options(r, f, p, have)) {
          if (!o.ok || taken.has(p.id) || reserved.has(o.id) || (o.excludes && reserved.has(o.excludes))) continue;
          let v = (WORTH[o.id] * (s.build[o.id] ?? 1) + (s.want === o.id ? 8 : 0)) * (r.built.includes(o.id) ? 0.6 : 1) * 0.8;
          for (const k in o.price) v += worthOf(k, -o.price[k], Math.max(0, expect[k]), T, cap) * 0.5;
          add(x, v + skill, { plot: p.id, build: o.id }, { give: o.price, plot: p.id, build: o.id });
        }
      } else {
        const g = X.produce(r, f, x);
        add(x, value(g) + skill, undefined, { get: g });
      }
    }
    return out;
  }
  const free = r.fam.filter(f => !f.sea && !f.at);
  while (free.length) {
    let best = null, top = -Infinity;
    for (const f of free) for (const c of choices(f)) {
      const v = c.v * (1 + (rnd() - 0.5) * s.noise) + (rnd() - 0.5) * s.noise * 2;
      if (v > top) { top = v; best = c; }
    }
    if (!best || top <= 0) break;
    const { f, spot, job, extra = {} } = best;
    free.splice(free.indexOf(f), 1);
    here[spot.id] = (here[spot.id] || 0) + 1;
    acts.push(['send', f.id, spot.id, job]);
    f.at = spot.id;
    f.job = !job ? null : job.to ? { to: job.to, deal: ports.find(p => p.id === job.to).deals.find(d => d.id === job.deal) } : job;
    for (const k in extra.give || {}) { have[k] -= extra.give[k]; expect[k] -= extra.give[k]; if (k === 'patience') patience -= extra.give[k]; }
    for (const k in extra.get || {}) { if (k === 'patience') patience += extra.get[k]; else if (k === 'neighbours') neighbours += extra.get[k]; else if (k === 'family') reserved.add('family'); else expect[k] += extra.get[k]; }
    if (extra.sow) { sowing++; have.food--; expect.food--; }
    if (extra.harvest) { harvesting++; expect.food += X.produce(r, f, spot).food; }
    if (spot.kind === 'ship') ships--;
    if (spot.kind === 'watch') for (const k in defence) defence[k] -= spot.gives[k] || 0;
    if (extra.build) { taken.add(extra.plot); reserved.add(extra.build); }
  }
  // promises that can be paid out of the surplus, and braces for what is still short
  for (const p of [...r.promises]) {
    const a = X.requestOf(r, p.id).ask;
    if (a.give && STOCK.every(k => !a.give[k] || (have[k] >= a.give[k] && (p.due === r.turn || expect[k] - a.give[k] >= T[k] / 2)))) {
      const n = D.deliver(r, p.id);
      if (n !== r) { acts.push(['deliver', p.id]); r = n; for (const k in a.give) { have[k] -= a.give[k]; expect[k] -= a.give[k]; } }
    }
  }
  r.coming.forEach((c, i) => {
    const th = C.threats[c.id];
    if (th.boon || c.turn !== r.turn) return;
    const held = th.test === 'guard' || th.test === 'shelter' ? X.strength(r, th.test, p => !p.off && STOCK.every(k => !X.building(p.build).use[k] || have[k] >= X.building(p.build).use[k]))
      : th.test === 'locals' ? neighbours : expect[th.test];
    const short = X.felt(r, c, c.power) - held;
    if (short <= 0 || s.bold > 0.93) return;
    const n = Math.min(R.brace, short, Math.max(0, have[th.brace]));
    if (n > 0 && (short - n < 2 || s.bold > 0.3)) { have[th.brace] -= n; r.brace[i] = n; acts.push(['brace', i, n]); }
  });
  // a kept promise can bring a family: it has to be given a trade before the season ends
  while (r.joining) { acts.push(['join', 'farmer']); r = D.join(r, 'farmer'); }
  return { r, acts };
}

// --- judging a position -------------------------------------------------------------------
const over = r => r.phase !== 'turn';
function ended(r) { return r.phase === 'reveal' ? 1e6 - r.turn * 500 + r.patience * 10 + r.fam.length * 20 : -1e6 + r.turn * 100 + r.stability * 50; }
/** Sees only what is there now. */
function present(r) {
  if (over(r)) return ended(r);
  return r.stability * 100 + r.fam.length * 100 + r.patience * 8 + r.stock.food + r.stock.water;
}
/** Also what the position is good for later. */
function prospect(r) {
  if (over(r)) return ended(r);
  const s = r.stock, mouths = r.fam.length;
  let v = r.stability * 100 + (mouths + r.joining) * 160 - (mouths < 4 ? (4 - mouths) * 150 : 0);
  v += Math.min(r.patience, 3) * 260 + Math.max(0, Math.min(r.patience, 7) - 3) * 120 + Math.max(0, r.patience - 7) * 30;
  v += Math.min(s.food, mouths * 2) * 14 + Math.min(s.water, mouths * 2) * 14 + Math.max(0, s.food - mouths * 2) * 3 + Math.max(0, s.water - mouths * 2) * 3;
  v += s.timber * 9 + s.silver * 11 + s.purple * 14 + s.copper * 9;
  v += r.neighbours * 14 + (r.neighbours >= 8 ? 60 : 0) + r.greeks * 5;
  for (const f of r.fam) v += Math.min(7, f.xp) * 9;
  const left = Math.max(2, (X.goalOf(r) - r.stability) / 2);
  const threats = D.siteOf(r).threats, fields = D.siteOf(r).spots.some(x => x.kind === 'field'), voyagers = r.net.filter(t => t.linked).length;
  for (const p of r.plots) if (p.build) {
    const b = X.building(p.build), e = b.effects;
    v += 40 + Math.min(left, 8) * ((e.guard || 0) * 5 + (e.shelter || 0) * 5 + (e.spring ? (e.spring.stability || 0) * 22 : 0) + total(b.give) * 7 - total(b.use) * 4 + (e.room ? 8 : 0) + (e.tyreSlow ? 30 : 0) + (e.deal || 0) * (14 + voyagers * 3) + (e.offers || 0) * 8 + (e.ships || 0) * (6 + voyagers * 6)
      + (e.noPirates ? (threats.pirates || 0) * 10 : 0) + (e.harvest && fields ? 10 : 0) + (e.capFood && s.food > 9 ? 12 : 0));
    if (p.fresh) v += 150;
  }
  if (D.seasonOf(r.turn) !== 'summer') v += r.sown * 40;
  for (const f of r.fam) if (f.sea) { const g = f.sea.deal.get; v += (g.patience || 0) * 50 + (g.family || 0) * 250 + (g.silver || 0) * 9 + (g.timber || 0) * 8 + (g.food || 0) * 8 + (g.water || 0) * 8 + (g.purple || 0) * 12 + (g.copper || 0) * 8; }
  for (const p of r.promises) {
    const q = X.requestOf(r, p.id), a = q.ask;
    const ok = a.give ? STOCK.every(k => !a.give[k] || s[k] >= a.give[k]) : a.have ? [].concat(a.have).some(id => r.plots.some(x => x.build === id)) : a.not ? !r.plots.some(x => x.build === a.not) : Object.entries(a.reach).every(([k, n]) => X.strength(r, k, () => true) >= n);
    v += ok ? 260 : -40 * Math.max(0, 4 - (p.due - r.turn));
  }
  for (const c of r.coming) {
    const t = C.threats[c.id];
    if (t.boon || c.turn < r.turn) continue;
    const have = t.test === 'guard' || t.test === 'shelter' ? X.strength(r, t.test, () => true) + 2 : t.test === 'locals' ? r.neighbours : s[t.test];
    v -= Math.max(0, X.felt(r, c, c.power) - have - Math.min(3, s[t.brace])) * 30;
  }
  return v;
}

/** What the player cannot know is replaced by a fair guess before thinking ahead. */
function blind(r, salt) {
  const q = X.clone(r);
  q.rng = (q.rng ^ salt) | 0;
  for (const c of q.coming) if (!C.threats[c.id].boon && !X.knows(q, c)) c.power = Math.ceil((c.lo + c.hi) / 2);
  return q;
}
function think(r, horizon, plans, judge, rnd) {
  const guess = blind(r, Math.floor(rnd() * 1e9)), noise = Math.floor(rnd() * 1e9);
  let best = null, top = -Infinity;
  for (let i = 0; i < plans; i++) {
    const s = { ...(i === 0 ? PLAIN : style(rnd)), short: horizon === 1 };
    if (s.short) s.want = null;
    const p = season(X.clone(guess), s, dice(noise + i));
    let q = X.end(p.r);
    // a building saved for stays the aim in the seasons that follow
    const later = { ...PLAIN, want: s.want };
    for (let h = 1; h < horizon && !over(q); h++) q = X.end(season(q, later, dice(noise + h)).r);
    const v = judge(q);
    if (v > top) { top = v; best = p.acts; }
  }
  return best;
}
function replay(r, acts) {
  for (const [what, a, b, c] of acts) {
    const n = what === 'answer' ? D.answer(r, a, b) : what === 'join' ? D.join(r, a) : what === 'send' ? D.send(r, a, b, c) : what === 'brace' ? D.brace(r, a, b) : what === 'toggle' ? D.toggle(r, a) : D.deliver(r, a);
    if (n === r) throw new Error(`illegal move ${what} ${a} ${b} ${JSON.stringify(c)} at turn ${r.turn} in ${r.site}`);
    r = n;
  }
  return r;
}

// --- random player --------------------------------------------------------------------------
function randomSeason(r, rnd) {
  const pick = l => l[Math.floor(rnd() * l.length)];
  for (const id of [...r.cards]) r = D.answer(r, id, rnd() < 0.5 && r.promises.length < 3);
  while (r.joining) r = D.join(r, pick(Object.keys(C.trades)));
  for (const f of r.fam) {
    if (f.sea) continue;
    for (let tries = 0; tries < 6; tries++) {
      const s = pick(D.siteOf(r).spots);
      let job;
      if (s.kind === 'market') job = { deal: pick(r.offers.now).id };
      if (s.kind === 'ship') { const h = pick(D.harbours(r, f.id)); job = { to: h.id, deal: pick(h.deals).id }; }
      if (s.kind === 'build') { const p = pick(r.plots), o = X.options(r, f, p, X.spare(r)).filter(x => x.ok); if (!o.length) continue; job = { plot: p.id, build: pick(o).id }; }
      const n = D.send(r, f.id, s.id, job);
      if (n !== r) { r = n; break; }
    }
  }
  r.coming.forEach((c, i) => { if (c.turn === r.turn && rnd() < 0.5) r = D.brace(r, i, 1 + Math.floor(rnd() * 3)); });
  for (const p of r.promises) if (rnd() < 0.5) r = D.deliver(r, p.id);
  while (r.joining) r = D.join(r, pick(Object.keys(C.trades)));
  return r;
}

// --- games ------------------------------------------------------------------------------
function start(siteId, tier, seed) {
  const age = PATHS.deep.chapters.findIndex(c => AGES.find(a => a.id === c.age).sites.some(s => s.id === siteId));
  let r = D.newRun(seed);
  r.age = age;
  // what a player brings to a later chapter: a lesson and a town from each chapter before, and two skilled families
  const before = PATHS.deep.chapters.slice(0, age).map(c => DEEP_DATA.chapters[c.age]);
  for (const [i, c] of before.entries()) {
    const l = c.lessons[(seed + i) % c.lessons.length];
    r.lessons.push({ id: l.id, name: l.name, note: l.note, gives: l.gives });
    const id = PATHS.deep.chapters[i].age, town = AGES.find(a => a.id === id).sites[(seed >> 2) % 4];
    r.net.push({ age: id, site: town.id, name: town.name, result: 'steady', gift: null, linked: true, asked: 0 });
  }
  if (age) r.carry = { fam: [{ id: 1, trade: 'sailor', xp: 4 }, { id: 2, trade: 'farmer', xp: 4 }] };
  r = D.chooseMission(r, D.offers(r).find(m => m.tier === tier).id);
  r = D.chooseSite(r, siteId);
  const spots = D.siteOf(r).spots, has = k => spots.some(s => s.kind === k);
    if (age) return D.setCrew(r, ['mason', 'trader'], [1, 2]);
  return D.setCrew(r, [has('field') ? 'farmer' : 'sailor', 'sailor', 'mason', 'trader'], []);
}
function game(player, siteId, tier, seed) {
  const rnd = dice(seed * 31 + 7);
  let r = start(siteId, tier, seed);
  const built = new Set(), sailed = new Set();
  while (r.phase === 'turn' && r.turn <= LONGEST) {
    if (player === 'random') r = randomSeason(r, rnd);
    else r = replay(r, player === 'short' ? think(r, 1, PLANS, present, rnd) : think(r, H, PLANS, prospect, rnd));
    for (const f of r.fam) if (f.job && f.job.to) sailed.add(f.job.to.split(':')[0]);
    const n = D.endTurn(r);
    if (n === r) throw new Error('the season cannot be ended');
    r = n;
    for (const p of r.plots) if (p.build) built.add(p.build);
  }
  return { won: r.phase === 'reveal', turns: r.turn, how: r.phase === 'reveal' ? 'won' : r.phase === 'fallen' ? r.how : 'slow', built: [...built], sailed: [...sailed] };
}

function run(games, siteId, tier, players) {
  const out = { siteId, tier, players: {} };
  for (const p of players) {
    const res = { games: 0, won: 0, turns: 0, how: {}, built: {}, sailed: {} };
    for (let i = 0; i < games; i++) {
      const g = game(p, siteId, tier, 1000 + i * 17);
      res.games++;
      if (g.won) { res.won++; res.turns += g.turns; } else res.how[g.how] = (res.how[g.how] || 0) + 1;
      for (const b of g.built) res.built[b] = (res.built[b] || 0) + 1;
      for (const b of g.sailed) res.sailed[b] = (res.sailed[b] || 0) + 1;
    }
    out.players[p] = res;
  }
  return out;
}
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0) + '%';
function line(o) {
    const text = Object.entries(o.players).map(([p, x]) => `${p} ${pct(x.won, x.games)}${x.won ? ` (${(x.turns / x.won).toFixed(1)} seasons)` : ''}${x.games > x.won ? ' lost: ' + Object.entries(x.how).map(([k, n]) => `${k} ${n}`).join(', ') : ''}`);
    const s = AGES.flatMap(a => a.sites).find(s => s.id === o.siteId);
    console.log(`${o.siteId.padEnd(11)} tier ${o.tier} hard ${s.hard} | ${text.join(' | ')}`);
}
function report(results) {
  const built = {}, sailed = {};
  let planned = 0;
  for (const o of results) {
    const x = o.players.planner;
    if (x) { planned += x.games; for (const k in x.built) built[k] = (built[k] || 0) + x.built[k]; for (const k in x.sailed) sailed[k] = (sailed[k] || 0) + x.sailed[k]; }
  }
  if (planned) {
    console.log('planner builds: ' + C.buildings.map(b => `${b.id} ${pct(built[b.id] || 0, planned)}`).join(', '));
    console.log('planner sails to: ' + ['tyre', 'greeks', 'town'].map(k => `${k} ${pct(sailed[k] || 0, planned)}`).join(', '));
  }
}

if (require.main === module) {
  if (process.send) process.on('message', m => { process.send(run(...m)); process.disconnect(); });
  else {
    const [games = '40', where = 'kition', tier = '2'] = process.argv.slice(2);
    const sites = where === 'all' ? PATHS.deep.chapters.flatMap(c => AGES.find(a => a.id === c.age).sites.map(s => s.id)) : where.split(',');
    const players = (process.env.PLAYERS || 'random,short,planner').split(',');
    // one process for each part, as many at once as there are processors
    const n = os.cpus().length, jobs = [];
    for (const id of sites) jobs.push([Number(games), id, Number(tier), players]);
    const done = [];
    let next = 0;
    const worker = () => {
      if (next >= jobs.length) return Promise.resolve();
      const i = next++;
      return new Promise((ok, fail) => {
        const child = fork(__filename, [], { env: process.env });
        child.on('message', m => { done[i] = m; line(m); }); // printed as they finish
        child.on('exit', code => code ? fail(new Error('a game process failed')) : ok());
        child.send(jobs[i]);
      }).then(worker);
    };
    Promise.all(Array.from({ length: n }, worker)).then(() => report(done)).catch(e => { console.error(e.message); process.exit(1); });
  }
}
module.exports = { game, run, start };
