// Rules of the game. No screen code, no Date, no Math.random.
// Every public function takes a run (plain JSON) and returns a new one.
(function (root) {
  'use strict';

  const TURNS = 10, CAMP_TURNS = 4, MAX_LEVEL = 5, TRIPS = 2;
  const STATS = ['food', 'water', 'wealth', 'defence', 'goodwill', 'shelter'];
  const ACTIONS = ['food', 'water', 'trade', 'build', 'defend', 'parley'];
  const CAMP_ACTIONS = ['food', 'water', 'defend'];
  const LEVEL = { // index 0 is level 1
    power: [0.6, 0.8, 1, 1.22, 1.45],
    stores: [5, 3, 0, -1, -2],
    lead: [2, 2, 1, 1, 1],
    eats: [9, 8.2, 7.5, 7, 6.5], // one food and one water feed this many people
  };
  const RULES = {
    least: 15,        // with fewer people the town is given up
    early: 0.7, slope: 0.16, // threat power grows with the turn
    growth: 0.09, hunger: 6, thirst: 7, hit: 1.9,
  };
  const MOST = { goodwill: 9, food: 12, water: 12, wealth: 12, defence: 14, shelter: 11 }; // no threat is impossible to meet
  const MANY_HANDS = 60;     // from this many people on, one more action per turn
  const PER_ACTION = 2;      // the same action at most twice per turn
  const STRONG = 45;         // people at the end of an age for a strong win
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const ages = () => root.AGES || [];
  const ageOf = r => ages()[r.age];
  const siteOf = r => r.site && ageOf(r).sites.find(s => s.id === r.site);
  const copy = r => ({ ...r, works: [...r.works], used: { ...r.used }, lessons: [...r.lessons], history: [...r.history], fell: [...r.fell], scouted: [...r.scouted] });

  function rand(r) { // mulberry32, state lives in the run
    r.rng = (r.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(r.rng ^ (r.rng >>> 15), 1 | r.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  const needOf = r => Math.ceil(r.people / LEVEL.eats[r.level - 1]);

  // --- effects: works and lessons share one shape -------------------------
  function effects(r) {
    const a = ageOf(r);
    return [...r.works.map(id => a.works.find(w => w.id === id).gives), ...r.lessons.map(l => l.gives)];
  }
  function total(r, key, sub) {
    let n = 0;
    for (const g of effects(r)) {
      const v = sub ? g[key] && g[key][sub] : g[key];
      if (v) n += v;
    }
    return n;
  }

  /** Everything a screen needs to show about the current town. */
  function view(r) {
    const s = siteOf(r);
    if (!s) return null;
    const need = needOf(r), camp = r.mode === 'camp';
    return {
      people: r.people, food: r.food, water: r.water, wealth: r.wealth, goodwill: r.goodwill,
      defence: s.base.defence + total(r, 'defence') + r.watch,
      shelter: s.base.shelter + total(r, 'shelter') + r.brace,
      need, cap: 14 + total(r, 'cap'),
      income: { food: (s.income.food || 0) + total(r, 'income', 'food'), water: (s.income.water || 0) + total(r, 'income', 'water'), wealth: (s.income.wealth || 0) + total(r, 'income', 'wealth') },
      turns: camp ? CAMP_TURNS : TURNS, turn: r.turn, left: r.left,
      actions: 3 + (!camp && r.people >= MANY_HANDS ? 1 : 0),
      year: ageOf(r).years.from + (r.turn - 1) * ageOf(r).years.step,
    };
  }

  /** What one action would give now, e.g. {food: 5}. */
  function gain(r, action) {
    const s = siteOf(r);
    const y = k => (s.yield[k] || 0) + total(r, 'yield', k);
    if (action === 'food') return { food: y('food') };
    if (action === 'water') return { water: y('water') };
    if (action === 'trade') {
      const w = y('trade'), f = total(r, 'tradeFood');
      const g = { wealth: r.goodwill <= 2 ? Math.ceil(w / 2) : w };
      if (f) g.food = f;
      return g;
    }
    if (action === 'defend') return { defence: 2 + total(r, 'yield', 'defend'), shelter: 1 };
    if (action === 'parley') return r.wealth > 0 ? { goodwill: 3 + total(r, 'yield', 'parley'), wealth: -1 } : { goodwill: 1 };
    return {};
  }

  function works(r) {
    return ageOf(r).works.filter(w => !w.sites || w.sites.includes(r.site))
      .map(w => ({ ...w, built: r.works.includes(w.id), affordable: r.wealth >= w.cost }));
  }

  /** {ok} or {ok:false, why} */
  function can(r, action, arg) {
    const no = why => ({ ok: false, why });
    if (r.phase !== 'turn') return no('Not now.');
    if (!(r.mode === 'camp' ? CAMP_ACTIONS : ACTIONS).includes(action)) return no('Not possible in an emergency settlement.');
    if (r.left < 1) return no('No actions left this turn.');
    if ((r.used[action] || 0) >= PER_ACTION) return no('Only twice per turn.');
    if (action === 'build') {
      const list = works(r).filter(w => !w.built);
      if (!list.length) return no('Everything is built.');
      if (arg) {
        const w = list.find(x => x.id === arg);
        if (!w) return no('Already built.');
        if (!w.affordable) return no('Costs ' + w.cost + ' wealth.');
      } else if (!list.some(w => w.affordable)) return no('Not enough wealth.');
    }
    if (action === 'parley' && r.goodwill >= 10) return no('Relations are as good as they get.');
    return { ok: true };
  }

  function actRaw(r, action, arg) {
    const cap = 14 + total(r, 'cap');
    if (action === 'build') {
      r.wealth -= ageOf(r).works.find(w => w.id === arg).cost;
      r.works.push(arg);
    } else {
      const g = gain(r, action);
      if (g.food) r.food = Math.min(cap, r.food + g.food);
      if (g.water) r.water = Math.min(cap, r.water + g.water);
      if (g.wealth) r.wealth = Math.max(0, r.wealth + g.wealth);
      if (g.goodwill) r.goodwill = clamp(r.goodwill + g.goodwill, 0, 10);
      if (g.defence) r.watch += g.defence;
      if (g.shelter) r.brace += g.shelter;
    }
    r.used[action] = (r.used[action] || 0) + 1;
    r.left--;
    return r;
  }

  function act(r, action, arg) {
    return can(r, action, arg).ok ? actRaw(copy(r), action, arg) : r;
  }

  // --- threats -------------------------------------------------------------
  function makeQueue(r, turns, soft) {
    const a = ageOf(r), s = siteOf(r), q = [];
    const mult = LEVEL.power[r.level - 1] * soft;
    let last = null;
    for (let t = 1; t <= turns; t++) {
      const fix = soft === 1 && (a.fixed || []).find(f => f.turn === t && (!f.sites || f.sites.includes(s.id)));
      let id = fix && fix.id;
      if (!id) {
        const pool = Object.entries(s.threats).filter(([k]) => k !== last && (t > 1 || a.threats[k].boon));
        let n = rand(r) * pool.reduce((m, p) => m + p[1], 0);
        for (const [k, w] of pool) { id = k; n -= w; if (n <= 0) break; }
      }
      last = id;
      const th = a.threats[id];
      const item = { id };
      if (!th.boon) item.power = clamp(Math.round(th.power * (RULES.early + RULES.slope * t) * mult + rand(r) * 1.4 - 0.7), 1, MOST[th.tests]);
      q.push(item);
    }
    return q;
  }

  /** The threats the player may see now: this turn's first. */
  function forecast(r) {
    const a = ageOf(r), n = LEVEL.lead[r.level - 1] + total(r, 'lead');
    return r.queue.slice(r.turn - 1, r.turn - 1 + n).map((q, i) => {
      const th = a.threats[q.id];
      return { ...th, id: q.id, power: q.power, turnsAway: i, resist: th.boon ? null : resist(r, q.id) };
    });
  }
  function resist(r, id) {
    const th = ageOf(r).threats[id], v = view(r);
    return v[th.tests] + total(r, 'guard', id);
  }

  // --- end of turn -----------------------------------------------------------
  function endRaw(r) {
    const a = ageOf(r), q = r.queue[r.turn - 1], th = a.threats[q.id];
    const before = { people: r.people, food: r.food, water: r.water, wealth: r.wealth, goodwill: r.goodwill };
    const rep = { turn: r.turn, id: q.id, power: q.power };
    const cap = 14 + total(r, 'cap');

    if (th.boon) {
      rep.outcome = 'boon';
      for (const k in th.gives) r[k] = k === 'goodwill' ? clamp(r[k] + th.gives[k], 0, 10) : Math.max(0, r[k] + th.gives[k]);
    } else {
      rep.resist = resist(r, q.id);
      const short = q.power - rep.resist;
      if (short <= 0) {
        rep.outcome = 'held';
        if (th.uses) for (const k in th.uses) r[k] = Math.max(0, r[k] - th.uses[k]);
      } else {
        rep.outcome = 'hit';
        const f = 0.35 + 0.65 * Math.min(1, short / q.power);
        for (const k in th.hit) {
          const d = k === 'people' ? Math.ceil(r.people * th.hit.people / 100 * f * RULES.hit) : Math.ceil(th.hit[k] * f);
          r[k] = Math.max(0, r[k] - d);
        }
        rep.lost = Math.max(0, before.people - r.people);
      }
    }

    const v = view(r);
    r.food = Math.min(cap, r.food + v.income.food);
    r.water = Math.min(cap, r.water + v.income.water);
    r.wealth = Math.max(0, r.wealth + v.income.wealth);

    const need = needOf(r);
    const noFood = Math.max(0, need - r.food), noWater = Math.max(0, need - r.water);
    r.food = Math.max(0, r.food - need);
    r.water = Math.max(0, r.water - need);
    rep.need = need;
    rep.starved = Math.min(r.people, noFood * RULES.hunger);
    rep.thirst = Math.min(r.people - rep.starved, noWater * RULES.thirst);
    r.people -= rep.starved + rep.thirst;
    rep.born = 0;
    if (r.people > 0 && !noFood && !noWater) {
      rep.born = Math.round(r.people * RULES.growth + Math.min(4, r.food) * 0.6 + (r.goodwill >= 6 ? 2 : 0));
      r.people += rep.born;
    }
    const s = siteOf(r);
    r.goodwill = clamp(r.goodwill - (s.strain || 0) + total(r, 'income', 'goodwill'), 0, 10);
    r.watch = Math.max(0, Math.floor(r.watch / 2));
    r.brace = 0;
    if (r.people < RULES.least) r.people = 0; // the last ones leave
    rep.people = r.people;
    r.report = rep;
    r.peak = Math.max(r.peak, r.people);

    if (r.people <= 0) return fall(r);
    if (r.turn >= (r.mode === 'camp' ? CAMP_TURNS : TURNS)) return survive(r);
    r.turn++;
    startTurn(r);
    return r;
  }
  function startTurn(r) {
    r.used = {};
    r.left = view(r).actions;
  }

  function fall(r) {
    r.fell.push(r.site);
    if (r.mode === 'camp') return over(r, 'lost');
    r.level = clamp(r.level - 1, 1, MAX_LEVEL);
    r.phase = 'fallen';
    return r;
  }
  function survive(r) {
    if (r.mode === 'camp') r.result = 'rebuilt';
    else {
      r.result = r.people >= STRONG ? 'strong' : 'narrow';
      if (r.result === 'strong') r.level = clamp(r.level + 1, 1, MAX_LEVEL);
    }
    return close(r);
  }
  function close(r) {
    const pts = { strong: 100, narrow: 60, rebuilt: 25, moved: 0 }[r.result];
    const bonus = pts >= 60 ? r.people + r.wealth : 0;
    r.history.push({ age: ageOf(r).id, site: r.site, result: r.result, people: r.people, score: pts + bonus, retried: r.retryUsed });
    r.score += pts + bonus;
    r.phase = 'reveal';
    return r;
  }
  function over(r, how) {
    if (how === 'lost') r.history.push({ age: ageOf(r).id, site: r.site, result: 'lost', people: 0, score: 0, retried: true });
    r.phase = 'over';
    r.ending = how;
    return r;
  }

  // --- running through the ages ---------------------------------------------
  function newRun(seed, level) {
    return {
      v: 1, seed: seed | 0, rng: seed | 0, age: 0, level: level || 3, phase: 'choose', mode: 'town', site: null, retryUsed: false,
      people: 40, food: 0, water: 0, wealth: 0, goodwill: 0, watch: 0, brace: 0, works: [], used: {}, left: 0, turn: 1, queue: [],
      lessons: [], history: [], fell: [], scouted: [], carry: { people: 40, wealth: 5, stores: 0 }, score: 0, peak: 0, report: null, result: null, ending: null,
    };
  }

  // --- scouting: two trips per age, kept through a retry --------------------
  const trips = r => TRIPS - r.scouted.length;
  /** Scouted, or lived there and lost it. Otherwise hide why, risk, bars and likely threats. */
  const known = (r, id) => r.scouted.includes(id) || r.fell.includes(id);
  function scout(r0, id) {
    if (!['choose', 'camp'].includes(r0.phase) || trips(r0) < 1 || known(r0, id) || !ageOf(r0).sites.some(s => s.id === id)) return r0;
    const r = copy(r0);
    r.scouted.push(id);
    return r;
  }
  /** Names of the two threats a site meets most often. */
  function likely(r, id) {
    const a = ageOf(r), s = a.sites.find(x => x.id === id);
    return Object.entries(s.threats).filter(([k]) => !a.threats[k].boon).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => a.threats[k].name);
  }

  /** Settle. In phase 'choose' it founds a town, in 'camp' an emergency settlement. */
  function chooseSite(r0, id) {
    const s = ageOf(r0).sites.find(x => x.id === id);
    if (!s || !['choose', 'camp'].includes(r0.phase)) return r0;
    if (r0.phase === 'camp' && r0.fell.includes(id)) return r0;
    const r = copy(r0), camp = r0.phase === 'camp';
    const extra = LEVEL.stores[r.level - 1] + total({ ...r, works: [] }, 'start', 'stores');
    r.site = id; r.mode = camp ? 'camp' : 'town'; r.turn = 1; r.works = []; r.watch = 0; r.brace = 0; r.report = null;
    r.people = camp ? 20 : r.carry.people + total(r, 'start', 'people');
    r.food = Math.max(3, (camp ? 4 : 8) + extra + (camp ? 0 : r.carry.stores));
    r.water = Math.max(3, (camp ? 4 : 8) + extra + (camp ? 0 : r.carry.stores));
    r.wealth = camp ? 0 : Math.max(0, r.carry.wealth + total(r, 'start', 'wealth'));
    r.goodwill = clamp(s.base.goodwill + total(r, 'start', 'goodwill'), 0, 10);
    r.peak = r.people;
    r.queue = makeQueue(r, camp ? CAMP_TURNS : TURNS, camp ? 0.6 : 1);
    r.phase = 'turn';
    startTurn(r);
    return r;
  }

  /** Choices after a town has fallen: ['retry'] once, then ['move', 'emergency']. */
  const fallOptions = r => r.phase !== 'fallen' ? [] : r.retryUsed ? ['move', 'emergency'] : ['retry'];
  function onFall(r0, choice) {
    if (!fallOptions(r0).includes(choice)) return r0;
    const r = copy(r0);
    if (choice === 'retry') { r.retryUsed = true; r.phase = 'choose'; r.site = null; }
    if (choice === 'move') { r.result = 'moved'; r.people = 0; r.wealth = 0; close(r); }
    if (choice === 'emergency') { r.phase = 'camp'; r.site = null; }
    return r;
  }

  const earnsLesson = r => r.phase === 'reveal' && (r.result === 'strong' || r.result === 'narrow') && r.age < ages().length - 1;
  /** Leave the reveal: optionally with a lesson, on to the next age or the end. */
  function finishAge(r0, lessonId) {
    if (r0.phase !== 'reveal') return r0;
    const r = copy(r0), a = ageOf(r);
    if (earnsLesson(r0) && lessonId) {
      const l = a.lessons.find(x => x.id === lessonId);
      if (l) r.lessons.push({ id: l.id, name: l.name, gives: l.gives });
    }
    if (r.age >= ages().length - 1) return over(r, 'won');
    r.carry = {
      strong: { people: 48, wealth: 7, stores: 1 }, narrow: { people: 40, wealth: 5, stores: 0 },
      rebuilt: { people: 36, wealth: 4, stores: 0 }, moved: { people: 26, wealth: 2, stores: -1 },
    }[r.result];
    Object.assign(r, { age: r.age + 1, site: null, mode: 'town', retryUsed: false, fell: [], scouted: [], works: [], phase: 'choose', result: null, report: null });
    return r;
  }

  /** 1 to 5 for the site cards, taken from the numbers the rules really use. */
  function siteBars(s) {
    const b = v => clamp(Math.round(v), 1, 5);
    return {
      food: b((s.yield.food + 2 * (s.income.food || 0)) / 1.6), water: b((s.yield.water + 2 * (s.income.water || 0)) / 2),
      trade: b(s.yield.trade + (s.income.wealth || 0)), defence: b(s.base.defence), shelter: b(s.base.shelter), goodwill: b(s.base.goodwill / 2),
    };
  }

  const api = {
    RULES, TURNS, CAMP_TURNS, MAX_LEVEL, STATS, ACTIONS, CAMP_ACTIONS, MANY_HANDS, STRONG,
    TRIPS, trips, known, scout, likely, newRun, chooseSite, act, can, gain, works, view, forecast, resist,
    endTurn: r => r.phase === 'turn' ? endRaw(copy(r)) : r,
    onFall, fallOptions, earnsLesson, finishAge, siteBars, ageOf, siteOf,
    raw: { copy, act: actRaw, end: endRaw },
  };
  root.Engine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
