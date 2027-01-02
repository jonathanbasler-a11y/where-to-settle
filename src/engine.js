// Rules of the game. No screen code, no Date, no Math.random.
// Every public function takes a run (plain JSON) and returns a new one.
(function (root) {
  'use strict';

  const TRIPS = 2, CAMP_TURNS = 4, START = 4, MOST = 7;
  const RULES = {
    goal: 25,          // stability that settles the town, unless the age sets its own
    cap: 9,            // food and water a town can store
    friends: 8,        // neighbours from here on help stability
    dilemmas: [3, 6, 9, 12],
    arrivals: [8, 17], // a new family joins when stability first reaches these
    send: 2, thanks: 3, // goods per shipment, patience gained
    grow: 2,           // threats get 1 stronger every so many turns
    linked: 30,        // points at the end for every town still in your network
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LIMIT = { neighbours: 8, food: 9, water: 9, goods: 8 };

  // A run follows a path (src/paths.js). Its chapters are age files, some with parts replaced.
  const pathOf = r => root.PATHS[r.path || 'ages'];
  const made = new Map();
  function chapter(path, i) {
    const p = root.PATHS[path], c = p && p.chapters[i], a = c && root.AGES.find(x => x.id === c.age);
    if (!a || !p.linked) return a;
    const key = path + i;
    if (!made.has(key)) made.set(key, { ...a, ...c, missions: a.missions.map(m => ({ ...m, patience: m.patience + (c.patience || 0) })), threats: { ...a.threats, ...p.threats }, fixed: [...(a.fixed || []), ...(c.fixed || [])] });
    return made.get(key);
  }
  const ageOf = r => chapter(r.path || 'ages', r.age);
  /** The next chapter, or undefined after the last. */
  const ahead = r => chapter(r.path || 'ages', r.age + 1);
  const siteOf = r => r.site && ageOf(r).sites.find(s => s.id === r.site);
  const missionOf = r => ageOf(r).missions.find(m => m.id === r.mission);
  const copy = r => ({ ...r, works: [...r.works], place: { ...r.place }, plan: [...r.plan], seen: [...r.seen], lessons: [...r.lessons], history: [...r.history], fell: [...r.fell], scouted: [...r.scouted], net: (r.net || []).map(t => ({ ...t })) });

  function rand(r) { // mulberry32, state lives in the run
    r.rng = (r.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(r.rng ^ (r.rng >>> 15), 1 | r.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // --- effects: works, lessons and the gifts of linked towns share one shape --------------------------
  function total(r, key, sub) {
    let n = 0;
    const add = g => { const v = sub ? g[key] && g[key][sub] : g[key]; if (v) n += v; };
    for (const id of r.works) add(ageOf(r).works.find(w => w.id === id).gives);
    for (const l of r.lessons) add(l.gives);
    for (const t of r.net || []) if (t.linked && t.gift) add(t.gift.gives);
    return n;
  }

  // --- placing families ------------------------------------------------------
  const camp = r => r.mode === 'camp';
  const placed = r => Object.values(r.place).reduce((a, b) => a + b, 0);
  const idle = r => r.families - placed(r);
  /** Goods not yet promised to a building or a ship this turn. */
  const spare = r => r.goods - r.plan.reduce((n, id) => n + ageOf(r).works.find(w => w.id === id).cost, 0) - (countKind(r, 'ship') * RULES.send);
  function countKind(r, kind) {
    return siteOf(r).spots.reduce((n, s) => n + (s.kind === kind ? r.place[s.id] || 0 : 0), 0);
  }

  /** The spots of the town with room, yield for one family, and who is there. */
  function spots(r) {
    return siteOf(r).spots.filter(s => !camp(r) || ['water', 'field', 'fish', 'watch'].includes(s.kind)).map(s => {
      const room = s.room + total(r, 'room', s.kind), here = r.place[s.id] || 0;
      const gives = { ...s.gives };
      if (s.kind === 'ship') gives.patience = missionOf(r).thanks - (siteOf(r).far || 0) + total(r, 'yield', 'patience');
      for (const k in gives) if (k !== 'patience') gives[k] += total(r, 'yield', s.kind);
      return { ...s, room, here, gives, open: can(r, s.id) };
    });
  }

  /** {ok} or {ok: false, why}: may one more family go here? */
  function can(r, id, work) {
    const no = why => ({ ok: false, why });
    const s = siteOf(r) && siteOf(r).spots.find(x => x.id === id);
    if (r.phase !== 'turn' || !s) return no('Not now.');
    if (r.dilemma) return no('Decide first.');
    if (camp(r) && !['water', 'field', 'fish', 'watch'].includes(s.kind)) return no('Not in an emergency settlement.');
    if ((r.place[id] || 0) >= s.room + total(r, 'room', s.kind)) return no('No more room here.');
    if (s.friendly && r.neighbours < s.friendly) return no('The neighbours must trust you more (' + s.friendly + ').');
    if (s.kind === 'ship' && spare(r) < RULES.send) return no('You need ' + RULES.send + ' goods to send.');
    if (s.kind === 'build') {
      const list = works(r).filter(w => !w.built && !w.planned);
      if (!list.length) return no('Everything is built.');
      const w = work && list.find(x => x.id === work);
      if (work ? !w || !w.affordable : !list.some(x => x.affordable)) return no('Not enough goods.');
    }
    if (idle(r) < 1) return no('Every family has a task.');
    return { ok: true };
  }

  function works(r) {
    return ageOf(r).works.filter(w => !w.sites || w.sites.includes(r.site))
      .map(w => ({ ...w, built: r.works.includes(w.id), planned: r.plan.includes(w.id), affordable: spare(r) >= w.cost }));
  }

  function putRaw(r, id, work) {
    r.place[id] = (r.place[id] || 0) + 1;
    if (work) r.plan.push(work);
    return r;
  }
  function put(r, id, work) {
    const s = siteOf(r) && siteOf(r).spots.find(x => x.id === id);
    if (!can(r, id, work).ok || (s.kind === 'build') !== !!work) return r;
    return putRaw(copy(r), id, work);
  }
  function take(r0, id) {
    if (r0.phase !== 'turn' || !r0.place[id]) return r0;
    const r = copy(r0);
    if (!--r.place[id]) delete r.place[id];
    if (siteOf(r).spots.find(s => s.id === id).kind === 'build') r.plan.pop();
    return r;
  }

  // --- what a screen shows -----------------------------------------------------
  /** Guard and shelter as they stand with the families placed now. */
  function strength(r) {
    const s = siteOf(r);
    let guard = s.base.guard + total(r, 'guard'), shelter = s.base.shelter + total(r, 'shelter');
    for (const id of r.plan) { const g = ageOf(r).works.find(w => w.id === id).gives; guard += g.guard || 0; shelter += g.shelter || 0; }
    for (const p of s.spots) if (p.kind === 'watch') { guard += (r.place[p.id] || 0) * p.gives.guard; shelter += (r.place[p.id] || 0) * (p.gives.shelter || 0); }
    return { guard, shelter };
  }
  function view(r) {
    if (!siteOf(r)) return null;
    const y = ageOf(r).years;
    return {
      families: r.families, idle: idle(r), food: r.food, water: r.water, goods: r.goods, spare: spare(r), neighbours: r.neighbours,
      stability: r.stability, goal: goalOf(r), patience: r.patience, patienceMax: camp(r) ? 0 : missionOf(r).patience, ...strength(r),
      cap: RULES.cap + total(r, 'cap'), turn: r.turn, campTurns: CAMP_TURNS, year: y.from + (r.turn - 1) * y.step,
    };
  }

  // --- threats -----------------------------------------------------------------
  /** The most guard or shelter this town can ever have: everything built, every watch manned. */
  function reach(r, test) {
    const s = siteOf(r), list = ageOf(r).works.filter(w => !w.sites || w.sites.includes(s.id));
    return s.base[test] + list.reduce((n, w) => n + (w.gives[test] || 0), 0) + s.spots.reduce((n, p) => n + (p.kind === 'watch' ? p.room * (p.gives[test] || 0) : 0), 0);
  }
  const goalOf = r => ageOf(r).goal || RULES.goal;
  const edge = r => camp(r) ? -1 : missionOf(r).threat + (ageOf(r).threat || 0); // added to every threat
  /** No threat may ask for more than the town can reach, with one to spare. */
  const limit = (r, test) => LIMIT[test] || reach(r, test) - 1;
  const fixedFor = r => camp(r) ? [] : (ageOf(r).fixed || []).filter(f => !f.sites || f.sites.includes(r.site));
  /** An event is as strong as its threat, unless the chapter sets a number of its own. */
  function eventPower(r, f) {
    const th = ageOf(r).threats[f.id];
    return clamp(f.power ? f.power + missionOf(r).threat : th.power + edge(r), 1, limit(r, th.tests));
  }
  function nextThreat(r, t) {
    const event = fixedFor(r).find(f => f.turn === t);
    if (event) return { id: event.id, power: eventPower(r, event) };
    const a = ageOf(r), s = siteOf(r), last = r.queue.length ? r.queue[r.queue.length - 1].id : null;
    const pool = Object.entries(s.threats).filter(([k]) => k !== last && (t > 1 || a.threats[k].boon));
    let n = rand(r) * pool.reduce((m, p) => m + p[1], 0), id;
    for (const [k, w] of pool) { id = k; n -= w; if (n <= 0) break; }
    const th = a.threats[id];
    if (th.boon) return { id };
    const step = th.tests === 'neighbours' ? 5 : RULES.grow;
    const power = th.power + Math.floor((t - 1) / step) + edge(r);
    return { id, power: clamp(power, 1, limit(r, th.tests)) };
  }
  const lead = r => (camp(r) ? 1 : missionOf(r).lead) + total(r, 'lead');
  function fill(r) { // threats are fixed as soon as they can be seen
    while (r.queue.length < r.turn - 1 + lead(r)) r.queue = [...r.queue, nextThreat(r, r.queue.length + 1)];
  }
  function forecast(r) {
    const a = ageOf(r);
    return r.queue.slice(r.turn - 1, r.turn - 1 + lead(r)).map((q, i) => ({ ...a.threats[q.id], id: q.id, power: q.power, turnsAway: i }));
  }

  /** A great event of the time, seen up to four turns ahead. */
  function omen(r) {
    const f = fixedFor(r).find(x => x.turn - r.turn >= lead(r) && x.turn - r.turn <= 4);
    if (!f) return null;
    const th = ageOf(r).threats[f.id];
    return { ...th, id: f.id, turnsAway: f.turn - r.turn, power: eventPower(r, f) };
  }
  /** What raises the value a threat is measured against: [{name, add, cost?, left?, id}]; left: how many more families can each add that much. */
  function helps(r, test) {
    const out = [];
    for (const p of spots(r)) if (p.gives[test] && p.here < p.room && (!p.friendly || r.neighbours >= p.friendly)) out.push({ id: p.id, name: p.name, add: p.gives[test], left: p.room - p.here });
    if (!camp(r)) for (const w of works(r)) { const add = (w.gives[test] || 0) + ((w.gives.income || {})[test] || 0); if (add && !w.built && !w.planned) out.push({ id: w.id, name: w.name, add, cost: w.cost }); }
    return out;
  }

  // --- end of turn ---------------------------------------------------------------
  function gain(r, g) {
    const cap = RULES.cap + total(r, 'cap');
    for (const k in g) {
      if (k === 'food' || k === 'water') r[k] = clamp(r[k] + g[k], 0, cap);
      else if (k === 'neighbours') r.neighbours = clamp(r.neighbours + g[k], 0, 10);
      else if (k === 'patience') { if (!camp(r)) r.patience = clamp(r.patience + g[k], 0, missionOf(r).patience); }
      else if (k === 'families') r.families = clamp(r.families + g[k], 0, MOST);
      else r[k] = Math.max(0, r[k] + g[k]);
    }
  }

  function endRaw(r) {
    const a = ageOf(r), s = siteOf(r), q = r.queue[r.turn - 1], th = a.threats[q.id];
    const rep = { turn: r.turn, id: q.id, power: q.power, built: [...r.plan], why: [] };
    const was = { families: r.families, food: r.food, water: r.water, goods: r.goods, neighbours: r.neighbours, stability: r.stability, patience: r.patience };
    const st = strength(r);
    const steady = (n, text) => { r.stability = Math.max(0, r.stability + n); rep.why.push([n, text]); };

    // 1. work: pay, then everything the families bring in
    for (const id of r.plan) r.goods -= a.works.find(w => w.id === id).cost;
    r.goods -= countKind(r, 'ship') * RULES.send;
    for (const p of spots(r)) if (p.here && p.kind !== 'watch' && p.kind !== 'build') for (const k in p.gives) gain(r, { [k]: p.gives[k] * p.here });
    r.works.push(...r.plan);
    for (const k of ['food', 'water', 'goods', 'neighbours']) { const n = (s.income[k] || 0) + total(r, 'income', k); if (n) gain(r, { [k]: n }); }
    for (const id of r.plan) steady(1, a.works.find(w => w.id === id).name + ' built');

    // 2. the threat
    if (th.boon) { rep.outcome = 'boon'; gain(r, th.gives); }
    else {
      rep.resist = th.tests in st ? st[th.tests] : r[th.tests];
      const short = q.power - rep.resist;
      rep.short = Math.max(0, short);
      if (short <= 0) { rep.outcome = 'held'; if (th.uses) gain(r, neg(th.uses)); if (th.pays) gain(r, { goods: -q.power, ...th.pays }); steady(1, th.pays ? 'Tribute paid' : 'Threat held'); }
      else {
        rep.outcome = short === 1 ? 'grazed' : 'hit';
        const hit = { ...th.hit };
        if (short === 1) { delete hit.families; for (const k in hit) hit[k] = Math.ceil(hit[k] / 2); }
        gain(r, neg(hit));
        steady(short === 1 ? -1 : -2, short === 1 ? 'Light damage' : 'Heavy damage');
      }
    }

    // 3. everyone eats and drinks
    const f = r.families, noFood = Math.max(0, f - r.food), noWater = Math.max(0, f - r.water);
    r.food = Math.max(0, r.food - f);
    r.water = Math.max(0, r.water - f);
    rep.noFood = noFood; rep.noWater = noWater;
    if (noFood + noWater) {
      const gone = Math.min(r.families, Math.floor(noFood / 2) + Math.floor(noWater / 2));
      if (gone) r.families -= gone;
      steady(-1, noFood && noWater ? 'Not enough food and water' : noFood ? 'Not enough food' : 'Not enough water');
    } else steady(1, 'Everyone fed');
    if (r.neighbours >= RULES.friends) steady(1, 'Good neighbours');
    if (r.neighbours <= 1) steady(-1, 'Bad blood with the neighbours');

    // 4. time passes
    if (!camp(r)) r.patience = Math.max(0, r.patience - 1);
    if (s.strain && r.turn % s.strain === 0) gain(r, { neighbours: -1 });
    rep.arrived = 0;
    while (!camp(r) && r.arrivals < RULES.arrivals.length && r.stability >= RULES.arrivals[r.arrivals]) { r.arrivals++; if (r.families < MOST) { r.families++; rep.arrived++; } }
    rep.change = {};
    for (const k in was) if (r[k] !== was[k]) rep.change[k] = r[k] - was[k];
    rep.lost = Math.max(0, was.families + rep.arrived - r.families);
    r.lostFamilies += rep.lost;
    r.report = rep;
    r.place = {}; r.plan = [];

    if (r.families < 2) return fall(r, 'empty');
    if (camp(r)) { if (r.turn >= CAMP_TURNS) { r.result = 'rebuilt'; return close(r); } }
    else {
      if (r.stability >= goalOf(r)) return settle(r);
      if (r.patience <= 0) return fall(r, 'recalled');
    }
    r.turn++;
    return startTurn(r);
  }
  const neg = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, -v]));

  function startTurn(r) {
    fill(r);
    if (!camp(r) && pathOf(r).call === r.turn && callFor(r)) return r;
    if (!camp(r) && RULES.dilemmas.includes(r.turn)) {
      const a = ageOf(r), pool = a.dilemmas.filter(d => !r.seen.includes(d.id) && (!d.sites || d.sites.includes(r.site)));
      if (pool.length) { r.dilemma = pool[Math.floor(rand(r) * pool.length)].id; r.seen.push(r.dilemma); }
    }
    return r;
  }
  /** An older town that helps you asks for help: the one that has asked least. */
  function callFor(r) {
    const open = r.net.filter(t => t.linked && t.gift), least = Math.min(...open.map(t => t.asked)), list = open.filter(t => t.asked === least);
    if (!list.length) return false;
    const t = list[Math.floor(rand(r) * list.length)];
    r.dilemma = 'call';
    r.call = { site: t.site, text: Math.floor(rand(r) * 2) };
    t.asked++;
    return true;
  }
  const townOf = t => { const s = root.AGES.find(a => a.id === t.age).sites.find(x => x.id === t.site); return { ...t, hard: s.hard, today: s.today }; };
  /** The open question. A call for help has a third answer, 'c', which cuts the town off. */
  function dilemmaOf(r) {
    if (!r.dilemma) return null;
    if (r.dilemma !== 'call') return ageOf(r).dilemmas.find(d => d.id === r.dilemma);
    const t = r.net.find(x => x.site === r.call.site), c = root.AGES.find(a => a.id === t.age).calls[r.call.text], say = s => s.split('{town}').join(t.name);
    return {
      id: 'call', title: say(c.title), text: say(c.text), fact: c.fact, town: t,
      a: { label: 'Send supplies', gives: { goods: -3, stability: 1 } }, b: { label: 'Send a family', gives: { families: -1, stability: 1 } }, c: { label: 'They must manage alone', gives: {} },
    };
  }
  /** Can this answer ('a', 'b', or 'c' for a call) be paid for? */
  function canDecide(r, which) {
    const d = dilemmaOf(r);
    if (!d || !d[which]) return false;
    if (d.town && which === 'b') return r.families > 3;
    return Object.entries(d[which].gives).every(([k, v]) => v >= 0 || !['food', 'water', 'goods'].includes(k) || r[k] >= -v);
  }
  function decide(r0, which) {
    if (!canDecide(r0, which)) return r0;
    const r = copy(r0), g = dilemmaOf(r)[which].gives;
    if (which === 'c') r.net.find(t => t.site === r.call.site).linked = false;
    gain(r, g);
    r.dilemma = null; r.call = null;
    if (r.families < 2) return fall(r, 'empty');
    if (!camp(r) && r.patience <= 0) return fall(r, 'recalled');
    if (!camp(r) && r.stability >= goalOf(r)) return settle(r);
    return r;
  }

  /** What ending the turn now would bring. Exact: this turn's threat is already fixed. */
  function outlook(r) {
    if (r.phase !== 'turn' || r.dilemma) return null;
    return endRaw(copy(r)).report;
  }

  // --- how a town ends --------------------------------------------------------------
  function fall(r, how) {
    r.fell.push(r.site);
    r.how = how; // 'empty' or 'recalled'
    if (camp(r)) return over(r, 'lost');
    r.standing = 1;
    r.phase = 'fallen';
    return r;
  }
  function settle(r) {
    r.result = !r.lostFamilies && r.patience * 4 >= missionOf(r).patience ? 'thriving' : 'steady';
    r.standing = r.result === 'thriving' ? 2 : r.standing;
    return close(r);
  }
  function close(r) {
    const m = missionOf(r), base = { thriving: 100, steady: 70, rebuilt: 20, moved: 0 }[r.result];
    const pts = base >= 70 ? base + (m.tier - 1) * 50 + (siteOf(r).hard - 1) * 20 + r.patience * 3 : base;
    r.history.push({ age: ageOf(r).id, site: r.site, mission: m.id, result: r.result, families: r.families, turns: r.turn, score: pts, retried: r.retryUsed });
    r.score += pts;
    r.picks = ['thriving', 'steady'].includes(r.result) ? m.reward : 0;
    if (pathOf(r).linked && r.result !== 'moved') {
      const s = siteOf(r);
      r.net.push({ age: ageOf(r).id, site: s.id, name: s.name, result: r.result, gift: r.result !== 'rebuilt' && s.gift || null, linked: true, asked: 0 });
    }
    r.phase = 'reveal';
    return r;
  }
  function over(r, how) {
    if (how === 'lost') r.history.push({ age: ageOf(r).id, site: r.site, mission: r.mission, result: 'lost', families: 0, turns: r.turn, score: 0, retried: true });
    r.phase = 'over';
    r.ending = how;
    return r;
  }

  // --- running through the ages --------------------------------------------------------
  /** opts: {path} and, from an earlier journey, {lessons, standing}. */
  function newRun(seed, opts) {
    return {
      v: 2, path: (opts && opts.path) || 'ages', net: [], call: null, seed: seed | 0, rng: seed | 0, age: 0, standing: (opts && opts.standing) || 1, phase: 'mission', mission: null, mode: 'town', site: null,
      families: START, food: 0, water: 0, goods: 0, neighbours: 0, stability: 0, patience: 0, lostFamilies: 0, arrivals: 0,
      place: {}, plan: [], works: [], queue: [], seen: [], dilemma: null, turn: 1, scouted: [], retryUsed: false, fell: [], how: null,
      lessons: (opts && opts.lessons) || [], history: [], carry: { families: START, goods: 2 }, score: 0, picks: 0, report: null, result: null, ending: null,
    };
  }

  /** Two missions on offer. Doing well unlocks the bold one. */
  const offers = r => ageOf(r).missions.filter(m => m.tier === r.standing || m.tier === r.standing + 1);
  function chooseMission(r0, id) {
    if (r0.phase !== 'mission' || !offers(r0).some(m => m.id === id)) return r0;
    const r = copy(r0);
    r.mission = id; r.phase = 'choose';
    return r;
  }

  // scouting: two trips per age, kept through a retry
  const trips = r => TRIPS - r.scouted.length;
  const known = (r, id) => r.scouted.includes(id) || r.fell.includes(id);
  function scout(r0, id) {
    if (!['choose', 'camp'].includes(r0.phase) || trips(r0) < 1 || known(r0, id) || !ageOf(r0).sites.some(s => s.id === id)) return r0;
    const r = copy(r0);
    r.scouted.push(id);
    return r;
  }
  function likely(r, id) {
    const a = ageOf(r), s = a.sites.find(x => x.id === id);
    return Object.entries(s.threats).filter(([k]) => !a.threats[k].boon).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => a.threats[k].name);
  }

  /** Settle. In phase 'choose' it founds a town, in 'camp' an emergency settlement. */
  function chooseSite(r0, id) {
    const s = ageOf(r0).sites.find(x => x.id === id);
    if (!s || !['choose', 'camp'].includes(r0.phase) || (r0.phase === 'camp' && r0.fell.includes(id))) return r0;
    const r = copy(r0), c = r0.phase === 'camp', m = missionOf(r);
    Object.assign(r, { site: id, mode: c ? 'camp' : 'town', turn: 1, works: [], place: {}, plan: [], queue: [], dilemma: null, report: null, stability: 0, lostFamilies: 0, arrivals: 0, how: null });
    r.families = c ? 3 : clamp(r.carry.families + total(r, 'start', 'families'), 2, MOST);
    r.food = c ? 3 : 5; r.water = c ? 3 : 5;
    r.goods = c ? 0 : r.carry.goods + m.goods + total(r, 'start', 'goods');
    r.neighbours = clamp(s.base.neighbours + total(r, 'start', 'neighbours'), 0, 10);
    r.patience = c ? 0 : m.patience;
    r.phase = 'turn';
    return startTurn(r);
  }

  /** Choices after a town has fallen: ['retry'] once, then ['move', 'emergency']. */
  const fallOptions = r => r.phase !== 'fallen' ? [] : r.retryUsed ? ['move', 'emergency'] : ['retry'];
  function onFall(r0, choice) {
    if (!fallOptions(r0).includes(choice)) return r0;
    const r = copy(r0);
    if (choice === 'retry') Object.assign(r, { retryUsed: true, phase: 'mission', mission: null, site: null });
    if (choice === 'move') { r.result = 'moved'; r.families = 0; close(r); }
    if (choice === 'emergency') { r.phase = 'camp'; r.site = null; }
    return r;
  }

  /** Lessons still to choose from in the reveal. */
  const lessonsLeft = r => r.phase === 'reveal' && r.picks > 0 ? ageOf(r).lessons.filter(l => !r.lessons.some(x => x.id === l.id)) : [];
  function learn(r0, id) {
    const l = lessonsLeft(r0).find(x => x.id === id);
    if (!l) return r0;
    const r = copy(r0);
    r.lessons.push({ id: l.id, name: l.name, note: l.note, gives: l.gives });
    r.picks--;
    return r;
  }
  function finishAge(r0) {
    if (r0.phase !== 'reveal') return r0;
    const r = copy(r0);
    if (!ahead(r)) { r.score += links(r).length * RULES.linked; return over(r, 'won'); }
    r.carry = { thriving: { families: 5, goods: 3 }, steady: { families: 4, goods: 2 }, rebuilt: { families: 4, goods: 1 }, moved: { families: 3, goods: 0 } }[r.result];
    return Object.assign(r, { age: r.age + 1, phase: 'mission', mission: null, site: null, mode: 'town', retryUsed: false, fell: [], scouted: [], works: [], seen: [], picks: 0, result: null, report: null });
  }

  // --- the network of a linked path ------------------------------------------------------
  const links = r => (r.net || []).filter(t => t.linked).map(townOf);
  /** The town the others turn to when the home city grows weak: how well it did, how hard it was, how central it lies. */
  function heir(r) {
    const worth = t => ({ thriving: 6, steady: 3, rebuilt: 0 }[t.result] + t.hard * 2 + (t.age === 'africa' ? 1 : 0));
    return links(r).sort((a, b) => worth(b) - worth(a))[0] || null;
  }
  const ending = r => (pathOf(r).endings || []).find(e => links(r).length >= e.least) || null;

  const api = {
    pathOf, chapter, ahead, links, heir, ending,
    RULES, TRIPS, CAMP_TURNS, newRun, offers, chooseMission, trips, known, scout, likely, chooseSite,
    view, spots, works, can, put, take, forecast, omen, helps, reach, outlook, dilemmaOf, canDecide, decide,
    endTurn: r => r.phase === 'turn' && !r.dilemma ? endRaw(copy(r)) : r,
    fallOptions, onFall, lessonsLeft, learn, finishAge, ageOf, siteOf, missionOf,
    raw: { copy, put: putRaw, end: endRaw },
  };
  root.Engine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
