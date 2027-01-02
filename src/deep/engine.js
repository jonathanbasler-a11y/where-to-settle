// Rules of the strategy campaign (docs/deep.md). No screen code, no Date, no Math.random.
// Every public function takes a run (plain JSON) and returns a new one, or the same one if not allowed.
(function (root) {
  'use strict';
  // The other scripts are read when needed: the load order puts some of them after this one.
  const C = () => root.DEEP_CATALOG, D = () => root.DEEP_DATA || {}, E = () => root.Engine, R = () => C().RULES;
  const SEASONS = ['summer', 'autumn', 'winter', 'spring'];
  const STOCKS = ['food', 'water', 'timber', 'copper', 'purple', 'silver'];
  const NAMES = ['Abdo', 'Bostar', 'Hamil', 'Itto', 'Magon', 'Sapan', 'Tabnit', 'Yada', 'Baalat', 'Germel', 'Anno', 'Safat', 'Elissa', 'Milki', 'Zakar', 'Danel', 'Palti', 'Shafot', 'Arish', 'Gisco'];
  const POWERS = { tyre: 'patience', locals: 'neighbours', greeks: 'greeks' };
  const WHO = { tyre: 'Tyre', locals: 'the locals', greeks: 'the Greeks' };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const seasonOf = turn => SEASONS[(turn - 1) % 4];
  const yearOf = r => E().ageOf(r).years.from + Math.floor(r.turn / 4);

  function clone(x) {
    if (x === null || typeof x !== 'object') return x;
    if (Array.isArray(x)) return x.map(clone);
    const o = {};
    for (const k in x) o[k] = clone(x[k]);
    return o;
  }
  function rand(r) { // mulberry32, state lives in the run
    r.rng = (r.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(r.rng ^ (r.rng >>> 15), 1 | r.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function draw(r, list, n) {
    const pool = [...list], out = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand(r) * pool.length), 1)[0]);
    return out;
  }

  // --- data, with something sensible where DEEP_DATA says nothing ------------------
  const ageOf = r => E().ageOf(r), siteOf = r => E().siteOf(r);
  const chapterData = ageId => (D().chapters || {})[ageId] || {};
  const siteData = (ageId, siteId) => (chapterData(ageId).sites || {})[siteId] || {};
  const PLOTS = [['shore', 'Shore'], ['hill', 'Hill'], ['square', 'Square'], ['gate', 'Gate'], ['edge', 'Field edge']];
  const plotsFor = r => (siteData(ageOf(r).id, r.site).plots || PLOTS.map(([type, name]) => ({ id: type, type, name })));
  const tradeOf = (ageId, siteId) => siteData(ageId, siteId).trade || { gives: 'copper', wants: 'food', name: 'Copper' };
  function wareOf(r, s) {
    const own = (siteData(ageOf(r).id, r.site).ware || {})[s.id];
    if (own) return own;
    const id = ageOf(r).id;
    return id === 'cyprus' ? 'copper' : id === 'gadir' ? 'silver' : 'timber';
  }
  const OFFERS = [
    { give: { food: 2 }, get: { timber: 2 } }, { give: { timber: 2 }, get: { silver: 2 } }, { give: { silver: 2 }, get: { food: 4 } },
    { give: { water: 2 }, get: { food: 2 } }, { give: { food: 3 }, get: { purple: 1 } }, { give: { purple: 1 }, get: { silver: 3 } },
  ];
  const REQUESTS = [
    { id: 'bread', from: 'tyre', title: 'Bread for a fleet', text: 'A fleet needs food.', ask: { give: { food: 4 } }, due: 3, win: { silver: 2 } },
    { id: 'shrine', from: 'tyre', title: 'A shrine for Tyre', text: 'Tyre wants a temple.', ask: { have: ['temple', 'council'] }, due: 5, win: { patience: 1 } },
    { id: 'wood', from: 'locals', title: 'Wood for a roof', text: 'The locals need timber.', ask: { give: { timber: 3 } }, due: 3, win: { food: 3 } },
    { id: 'smell', from: 'locals', title: 'No dye works', text: 'The locals hate the smell.', ask: { not: 'dyeworks' }, due: 5, win: { food: 3 } },
    { id: 'jars', from: 'greeks', title: 'Silver for jars', text: 'A Greek captain pays later.', ask: { give: { silver: 2 } }, due: 3, win: { timber: 4 } },
    { id: 'safe', from: 'greeks', title: 'A safe night', text: 'Greek traders want a guarded beach.', ask: { reach: { guard: 4 } }, due: 3, win: { silver: 2 } },
  ];
  const LESSONS = [
    { id: 'stores', name: 'Never land empty-handed', note: 'Start with 2 more timber.', gives: { start: { timber: 2 } } },
    { id: 'eyes', name: 'Always post a lookout', note: 'See threats one season earlier.', gives: { lead: 1 } },
    { id: 'walls', name: 'Build on high ground', note: 'Guard +1.', gives: { guard: 1 } },
  ];
  const offerPool = r => chapterData(ageOf(r).id).offers || OFFERS;
  const requestPool = r => (chapterData(ageOf(r).id).requests || REQUESTS).filter(q => !q.sites || q.sites.includes(r.site));
  const lessonPool = r => chapterData(ageOf(r).id).lessons || LESSONS;
  const requestOf = (r, id) => requestPool(r).find(q => q.id === id);
  const building = id => C().buildings.find(b => b.id === id);
  const threatDef = (r, id) => {
    const a = ageOf(r).threats[id] || C().words, t = C().threats[id];
    return { id, name: a.name, warn: a.warn, held: a.held, fail: a.fail || '', test: t.test || null, boon: !!t.boon, hit: t.hit || null, gives: t.gives || null, braceStock: t.brace || null };
  };

  // --- lessons -------------------------------------------------------------------
  function lesson(r, key, sub) {
    let n = 0;
    for (const l of r.lessons) { const v = sub ? l.gives[key] && l.gives[key][sub] : l.gives[key]; if (v) n += v; }
    return n;
  }
  const patienceStart = r => Math.min(R().patienceMax, R().patience[E().missionOf(r).tier] + lesson(r, 'patience') + (ground(r).patience || 0));

  // --- missions and towns ----------------------------------------------------------
  function newRun(seed, opts) {
    const r = E().newRun(seed, { ...opts, path: 'deep' });
    delete r.families; delete r.food; delete r.water; delete r.goods;
    return Object.assign(r, {
      stock: Object.fromEntries(STOCKS.map(k => [k, 0])), greeks: 0, fam: [], plots: [], sown: 0, coming: [], brace: {}, offers: { now: [], next: [] },
      cards: [], promises: [], asked: [], touch: {}, watched: false, joining: 0, nextId: 1, gen: 0, built: [], yearLost: false, carry: { fam: [] },
    });
  }
  const priced = m => m && { ...m, patience: R().patience[m.tier] };
  const offers = r => ageOf(r).missions.map(priced);
  const missionOf = r => priced(E().missionOf(r));
  function chooseMission(r0, id) {
    if (r0.phase !== 'mission' || !offers(r0).some(m => m.id === id)) return r0;
    const r = clone(r0);
    r.mission = id; r.phase = 'choose';
    return r;
  }
  function chooseSite(r0, id) {
    if (r0.phase !== 'choose' || !ageOf(r0).sites.some(s => s.id === id)) return r0;
    const r = clone(r0), m = E().missionOf(r);
    Object.assign(r, {
      site: id, phase: 'crew', turn: 1, stability: 0, lostFamilies: 0, how: null, report: null, result: null,
      fam: [], sown: 0, coming: [], brace: {}, cards: [], promises: [], asked: [], watched: false, joining: 0, nextId: 1, gen: 0, built: [], yearLost: false,
    });
    const s = siteOf(r);
    r.stock = { ...R().start };
    if (m.tier === 1) for (const k in R().easy) r.stock[k] += R().easy[k];
    r.plots = plotsFor(r).map(p => ({ id: p.id, type: p.type, name: p.name, build: null, off: false }));
    for (const l of r.lessons) for (const k in l.gives.start || {}) if (k in r.stock) r.stock[k] += l.gives.start[k];
    for (const k of STOCKS) r.stock[k] = clamp(r.stock[k], 0, cap(r)[k]);
    r.neighbours = clamp(s.base.neighbours + lesson(r, 'start', 'neighbours'), 0, 10);
    r.greeks = clamp(chapterData(ageOf(r).id).greeks ?? R().greekStart, 0, 10);
    r.patience = patienceStart(r);
    r.touch = Object.fromEntries(r.net.filter(t => t.linked).map(t => [t.site, 1]));
    r.offers = { now: rollOffers(r, 1), next: rollOffers(r, 2) };
    r.offers.now = r.offers.now.slice(0, offerCount(r, 1));
    generate(r);
    return r;
  }

  // --- the crew --------------------------------------------------------------------
  const crewSize = () => R().families;
  const veterans = r => (r.carry.fam || []).map(f => ({ ...f, level: levelOf(f.xp), name: nameOf(r, f) }));
  const newFam = (r, trade) => ({ id: r.nextId++, trade, xp: lesson(r, 'xp', trade), out: 0, at: null, job: null, sea: null, master: false });
  function setCrew(r0, trades, veteranIds) {
    const ids = veteranIds || [], vets = (r0.carry.fam || []).filter(f => ids.includes(f.id));
    if (r0.phase !== 'crew' || vets.length !== ids.length || new Set(ids).size !== ids.length || ids.length > R().veterans) return r0;
    if (!Array.isArray(trades) || trades.length !== crewSize(r0) - ids.length || !trades.every(t => C().trades[t])) return r0;
    const r = clone(r0);
    for (const v of vets) r.fam.push({ ...newFam(r, v.trade), xp: v.xp, master: levelOf(v.xp) > 1 });
    for (const t of trades) r.fam.push(newFam(r, t));
    r.phase = 'turn';
    return r;
  }

  // --- numbers of the moment -------------------------------------------------------
  const levelOf = xp => xp >= R().xp[2] ? 2 : xp >= R().xp[1] ? 1 : 0;
  const tradeFor = kind => { for (const k in C().trades) if (C().trades[k].kinds.includes(kind)) return k; return null; };
  const nameOf = (r, f) => 'House of ' + NAMES[(f.id - 1 + r.age * 5) % NAMES.length];
  const builtPlot = (r, id) => r.plots.find(p => p.build === id);
  const hasBuilt = (r, id) => !!builtPlot(r, id) || ((id === 'mole') && (!!builtPlot(r, 'tradeport') || !!builtPlot(r, 'warport')));
  function effect(r, key, ran) { // sum over standing buildings; ran: only those that worked
    let n = 0;
    for (const p of r.plots) if (p.build && (!ran || ran(p))) { const v = building(p.build).effects[key]; if (v) n += +v; }
    return n;
  }
  function cap(r) {
    const c = { ...R().cap }, more = lesson(r, 'cap');
    c.food += effect(r, 'capFood') + more; c.water += effect(r, 'capWater') + more;
    return c;
  }
  const roomOf = r => Math.min(R().most, R().room + effect(r, 'room'));
  const shipsOf = r => 1 + effect(r, 'ships');
  const atSea = r => r.fam.filter(f => f.sea).length;
  const coming = (r, key) => r.fam.filter(f => f.job && f.job.deal && f.job.to && f.job.deal.get && f.job.deal.get[key]).length + r.fam.filter(f => f.sea && f.sea.deal.get[key]).length;
  /** Places still free for a family that is not promised to anyone yet. */
  const freeRoom = r => roomOf(r) - r.fam.length - r.joining - coming(r, 'family');
  function gain(r, k, n, caps) {
    if (STOCKS.includes(k)) r.stock[k] = clamp(r.stock[k] + n, 0, (caps || cap(r))[k]);
    else if (k === 'patience') r.patience = clamp(r.patience + n, 0, R().patienceMax);
    else if (k === 'neighbours') r.neighbours = clamp(r.neighbours + n, 0, 10);
    else if (k === 'greeks') r.greeks = clamp(r.greeks + n, 0, 10);
    else if (k === 'stability') r.stability = Math.max(0, r.stability + n);
    else if (k === 'family') r.joining += Math.max(0, Math.min(n, roomOf(r) - r.fam.length - r.joining));
  }

  // --- spots, jobs and what they cost ----------------------------------------------
  const spotOf = (r, id) => siteOf(r) && siteOf(r).spots.find(s => s.id === id);
  function jobName(r, s) {
    const season = seasonOf(r.turn);
    return { water: 'draw', field: season === 'autumn' ? 'sow' : season === 'spring' ? 'harvest' : 'clear', fish: 'fish', ore: 'dig', market: 'trade', elders: 'talk', watch: 'watch', ship: 'sail', build: 'build' }[s.kind];
  }
  const LABEL = { draw: 'Draw water', sow: 'Sow fields', harvest: 'Harvest', clear: 'Clear woodland', fish: 'Catch fish', dig: 'Dig', trade: 'Trade', talk: 'Talk with the elders', watch: 'Keep watch', sail: 'Set sail', build: 'Build' };
  /** The main yield for one family: skill adds, a strange trade takes away. */
  function skilled(f, kind, base) {
    const t = tradeFor(kind);
    if (!f || !t) return base;
    if (kind === 'elders') return f.trade === t ? base + (levelOf(f.xp) > 1 ? 1 : 0) : Math.max(1, base - 1);
    return f.trade === t ? base + levelOf(f.xp) : Math.max(1, base - 1);
  }
  /** Goods from a spot for one family (an untrained one of the right trade if f is null). */
  function produce(r, f, s) {
    const season = seasonOf(r.turn), job = jobName(r, s);
    const y = (k, base) => ({ [k]: skilled(f, s.kind, Math.max(0, base)) });
    switch (job) {
      case 'draw': return y('water', s.gives.water - (season === 'summer' ? 1 : 0));
      case 'harvest': return y('food', s.gives.food * R().harvest.per + R().harvest.plus);
      case 'clear': return y('timber', R().clear);
      case 'fish': { const g = y('food', s.gives.food - (season === 'winter' ? 1 : 0)); if (s.gives.water) g.water = s.gives.water; return g; }
      case 'dig': return y(wareOf(r, s), s.gives.goods);
      case 'talk': return y('neighbours', s.gives.neighbours);
      case 'watch': return { guard: s.gives.guard, shelter: s.gives.shelter || 0 };
      default: return {};
    }
  }
  /** Timber for a builder: skill makes it cheaper, a strange trade dearer. */
  function priceFor(f, b) {
    const price = { ...b.cost };
    if (f && price.timber) price.timber = Math.max(1, price.timber - (f.trade === 'mason' ? levelOf(f.xp) : -1));
    return price;
  }
  /** What the families' tasks and the braces will take when the season ends. */
  function committed(r) {
    const c = { food: 0, water: 0, timber: 0, copper: 0, purple: 0, silver: 0, patience: 0 };
    const add = (g, n) => { for (const k in g) c[k] += g[k] * (n || 1); };
    const season = seasonOf(r.turn);
    for (const f of r.fam) {
      if (!f.at || f.sea) continue;
      if (f.job && f.job.build) add(priceFor(f, building(f.job.build)));
      else if (f.job && f.job.to) add(f.job.deal.give);
      else if (f.job && f.job.deal) { const o = r.offers.now.find(x => x.id === f.job.deal); if (o) add(o.give); }
      else if (season === 'autumn' && spotOf(r, f.at).kind === 'field') c.food += 1;
    }
    for (const i in r.brace) { const t = r.coming[i]; add({ [C().threats[t.id].brace]: 1 }, r.brace[i]); }
    return c;
  }
  function spare(r) {
    const c = committed(r), s = {};
    for (const k of STOCKS) s[k] = r.stock[k] - c[k];
    s.patience = r.patience - c.patience;
    return s;
  }
  const affords = (have, cost) => Object.keys(cost).every(k => have[k] >= cost[k]);
  const lack = (have, cost) => Object.keys(cost).find(k => have[k] < cost[k]);

  // --- destinations ------------------------------------------------------------------
  const chapterIndex = (r, ageId) => E().pathOf(r).chapters.findIndex(c => c.age === ageId);
  function backTurn(r, seasons) {
    let t = r.turn, left = seasons;
    while (left > 0) { if (seasonOf(t) !== 'winter') left--; t++; }
    return t;
  }
  /** Where a ship can go, with the deals of each harbour. */
  function ports(r) {
    const d = C().deals, seasons = R().sea.tyre[ageOf(r).id] || 1, far = (seasons - 1) * R().farPatience;
    const thanks = x => x.get.patience ? { ...x, get: { patience: x.get.patience + far } } : x;
    const out = [{ id: 'tyre', name: 'Tyre', kind: 'tyre', seasons, deals: far ? d.tyre.map(thanks) : d.tyre }];
    for (const t of r.net) {
      if (!t.linked) continue;
      const w = tradeOf(t.age, t.site), deals = [{ id: 'visit', give: {}, get: { [w.gives]: d.town.visit } }];
      deals.unshift({ id: 'trade', give: { [w.wants]: d.town.give }, get: { [w.gives]: t.result === 'thriving' ? d.town.thriving : d.town.get } });
      out.push({ id: 'town:' + t.site, name: t.name, kind: 'town', site: t.site, seasons: Math.max(1, r.age - chapterIndex(r, t.age)), deals });
    }
    out.push({ id: 'greeks', name: (chapterData(ageOf(r).id).greekPort || {}).name || 'Greek harbour', kind: 'greeks', seasons: R().sea.greeks, deals: d.greeks });
    return out;
  }

  // --- may a family go there? ----------------------------------------------------------
  const no = why => ({ ok: false, why });
  const YES = { ok: true, why: '' };
  /** With no job given for a market, ship or building spot: is there any job that would work? */
  function can(r, famId, spotId, job) {
    const f = r.fam.find(x => x.id === famId), s = r.site && spotOf(r, spotId);
    if (r.phase !== 'turn' || !f || !s) return no('Not now.');
    if (f.sea) return no('This family is at sea.');
    const was = [f.at, f.job];
    f.at = null; f.job = null; // judge the move as if the family were free
    const res = judge(r, f, s, job);
    f.at = was[0]; f.job = was[1];
    return res;
  }
  function judge(r, f, s, job) {
    const season = seasonOf(r.turn), here = r.fam.filter(x => x.at === s.id).length;
    if (s.friendly && (s.kind === 'field' || s.kind === 'water') && r.neighbours < s.friendly) return no('The locals must trust you more (' + s.friendly + ').');
    const room = s.kind === 'ship' ? shipsOf(r) - atSea(r) : s.room;
    if (here >= room) return no(s.kind === 'ship' ? 'No ship is free.' : 'No more room here.');
    const have = spare(r);
    if (s.kind === 'field') {
      if (season === 'autumn' && have.food < 1) return no('You need 1 food as seed.');
      if (season === 'spring' && r.fam.filter(x => x.at && spotOf(r, x.at).kind === 'field').length >= r.sown) return no(r.sown ? 'Every sown field has its harvesters.' : 'Nothing was sown.');
    }
    if (s.kind === 'market') {
      const list = job ? r.offers.now.filter(o => o.id === job.deal) : r.offers.now;
      if (!list.length) return no('No such offer.');
      return list.some(o => affords(have, o.give)) ? YES : no('Not enough ' + lack(have, list[0].give) + '.');
    }
    if (s.kind === 'ship') {
      if (season === 'winter') return no('No ship leaves in winter.');
      if (!job) return YES; // visiting an older town costs nothing, and Tyre is always there
      const p = ports(r).find(x => x.id === job.to), d = p && p.deals.find(x => x.id === job.deal);
      return d ? dealOk(r, have, d) : no('No such harbour or deal.');
    }
    if (s.kind === 'build') {
      if (!job) return r.plots.some(p => options(r, f, p, have).some(o => o.ok)) ? YES : no('Nothing you can build now.');
      const p = r.plots.find(x => x.id === job.plot), o = p && options(r, f, p, have).find(x => x.id === job.build);
      return o ? o.ok ? YES : no(o.why) : no('Not on this plot.');
    }
    return YES;
  }
  function dealOk(r, have, d) {
    if (d.give.patience && have.patience <= d.give.patience) return no('Tyre has no patience to spare.');
    if (!affords(have, d.give)) return no('Not enough ' + lack(have, d.give) + '.');
    if (d.get.family && freeRoom(r) < 1) return no('No room for another family.');
    return YES;
  }
  /** The buildings that belong on a plot, with price and whether builder f can put them up now. */
  function options(r, f, p, have) {
    return C().buildings.filter(b => b.on.includes(p.type) && (b.needs ? p.build === b.needs : !p.build)).map(b => {
      const price = priceFor(f, b), taken = r.fam.some(x => x !== f && x.job && x.job.build && (x.job.plot === p.id || x.job.build === b.id));
      const why = hasBuilt(r, b.id) ? 'Already built.' : b.excludes && builtPlot(r, b.excludes) ? 'Not beside the ' + building(b.excludes).name.toLowerCase() + '.'
        : b.excludes && r.fam.some(x => x !== f && x.job && x.job.build === b.excludes) ? 'Not beside the ' + building(b.excludes).name.toLowerCase() + '.'
        : taken ? 'Already being built.' : !affords(have, price) ? 'Not enough ' + lack(have, price) + '.' : '';
      return { ...b, fact: (D().facts || {})[b.id] || b.fact, price, ok: !why, why };
    });
  }

  function send(r0, famId, spotId, job) {
    const s = r0.site && spotOf(r0, spotId);
    if (!s) return r0;
    const need = s.kind === 'market' ? job && job.deal : s.kind === 'ship' ? job && job.to && job.deal : s.kind === 'build' ? job && job.plot && job.build : true;
    if (!need || !can(r0, famId, spotId, job).ok) return r0;
    const r = clone(r0), f = r.fam.find(x => x.id === famId);
    f.at = spotId;
    if (s.kind === 'market') f.job = { deal: job.deal };
    else if (s.kind === 'build') f.job = { plot: job.plot, build: job.build };
    else if (s.kind === 'ship') f.job = { to: job.to, deal: clone(ports(r).find(x => x.id === job.to).deals.find(x => x.id === job.deal)) };
    else f.job = null;
    sanitize(r); // a family that left another spot may have freed or taken goods
    return r;
  }
  function recall(r0, famId) {
    const f = r0.phase === 'turn' && r0.fam.find(x => x.id === famId);
    if (!f || !f.at) return r0;
    const r = clone(r0), g = r.fam.find(x => x.id === famId);
    g.at = null; g.job = null;
    return r;
  }
  function clear(r0) {
    if (r0.phase !== 'turn' || !r0.fam.some(f => f.at)) return r0;
    const r = clone(r0);
    for (const f of r.fam) { f.at = null; f.job = null; }
    return r;
  }
  /** After tearing down: drop every task and brace that can no longer be done. */
  function sanitize(r) {
    const c = cap(r);
    for (const k of STOCKS) r.stock[k] = Math.min(r.stock[k], c[k]);
    const tasks = r.fam.filter(f => f.at).map(f => [f, f.at, f.job]);
    for (const f of r.fam) { f.at = null; f.job = null; }
    const braces = r.brace;
    r.brace = {};
    for (const i in braces) { const k = C().threats[r.coming[i].id].brace, n = Math.min(braces[i], spare(r)[k]); if (n > 0) r.brace[i] = n; }
    for (const [f, at, job] of tasks) {
      const s = spotOf(r, at), ask = !job ? undefined : s.kind === 'ship' ? { to: job.to, deal: job.deal.id } : job;
      if (judge(r, f, s, ask).ok) { f.at = at; f.job = job; }
    }
  }

  function suggest(r, spotId) {
    const s = r.site && spotOf(r, spotId);
    if (r.phase !== 'turn' || !s) return null;
    const t = tradeFor(s.kind);
    // a master of the trade first; for nobody's work the least useful hands
    const score = f => !t ? -f.xp - (f.trade === 'sailor' ? 0 : 1) : f.trade === t ? 100 + f.xp : (f.out ? 0 : 50) - levelOf(f.xp) * 10;
    const free = r.fam.filter(f => !f.sea && !f.at && can(r, f.id, spotId).ok).sort((a, b) => score(b) - score(a) || a.id - b.id);
    return free.length ? free[0].id : null;
  }
  const yieldOf = (r, famId, spotId) => produce(r, r.fam.find(f => f.id === famId) || null, spotOf(r, spotId));

  function spots(r) {
    const ships = shipsOf(r) - atSea(r);
    return siteOf(r).spots.map(s => {
      const job = jobName(r, s), here = r.fam.filter(f => f.at === s.id);
      let open = YES;
      if (r.phase !== 'turn') open = no('Not now.');
      else {
        const free = r.fam.filter(f => !f.sea && !f.at);
        if (!free.length) open = no(here.length >= s.room ? 'No more room here.' : 'Every family has a task.');
        else { const res = free.map(f => can(r, f.id, s.id)); open = res.find(x => x.ok) || res[0]; }
      }
      const label = job === 'dig' ? 'Dig ' + wareOf(r, s) : LABEL[job];
      return { ...s, room: s.kind === 'ship' ? ships : s.room, here: here.length, families: here.map(f => f.id), job, label, gives: produce(r, null, s), open };
    });
  }
  function families(r) {
    return r.fam.map(f => ({ ...f, level: levelOf(f.xp), name: nameOf(r, f), state: f.sea ? 'sea' : f.at ? 'busy' : 'free', back: f.sea ? f.sea.back : null }));
  }

  // --- plots ------------------------------------------------------------------------------
  /** Whether a building could pay its upkeep out of what is in store. */
  const working = (r, p) => !!p.build && !p.off && affords(r.stock, building(p.build).use);
  function plots(r) {
    const have = spare(r), builder = suggestBuilder(r);
    return r.plots.map(p => ({
      ...p, building: p.build ? { ...building(p.build), fact: (D().facts || {})[p.build] || '' } : null, working: working(r, p),
      options: options(r, builder, p, have),
    }));
  }
  function suggestBuilder(r) {
    const busy = r.fam.find(f => f.job && f.job.build);
    if (busy) return busy;
    const list = r.fam.filter(f => !f.sea).sort((a, b) => (b.trade === 'mason') - (a.trade === 'mason') || (b.trade === 'mason' ? b.xp - a.xp : 0) || !!a.at - !!b.at);
    return list[0] || null;
  }
  function toggle(r0, plotId) {
    const p = r0.phase === 'turn' && r0.plots.find(x => x.id === plotId);
    if (!p || !p.build || !Object.keys(building(p.build).use).length) return r0;
    const r = clone(r0), q = r.plots.find(x => x.id === plotId);
    q.off = !q.off;
    return r;
  }
  function tear(r0, plotId) {
    const p = r0.phase === 'turn' && r0.plots.find(x => x.id === plotId);
    if (!p || !p.build) return r0;
    const r = clone(r0), q = r.plots.find(x => x.id === plotId);
    q.build = null; q.off = false; delete q.ran; delete q.fresh;
    gain(r, 'stability', -1);
    sanitize(r);
    return r;
  }

  const market = r => ({ now: clone(r.offers.now), next: clone(r.offers.next.slice(0, offerCount(r, r.turn + 1))) });
  function harbours(r, famId) {
    const f = r.fam.find(x => x.id === famId), have = spare(f && f.job && f.job.to ? recall(r, famId) : r);
    return ports(r).map(p => {
      const back = backTurn(r, p.seasons), since = p.kind === 'town' ? r.turn - (r.touch[p.site] ?? 1) : 0;
      const warn = [since >= R().warn ? `Nobody has been there for ${since} seasons.` : '', f && f.trade !== 'sailor' && p.seasons > 1 ? 'A long voyage costs this family skill.' : ''].filter(Boolean).join(' ');
      return {
        id: p.id, name: p.name, kind: p.kind, seasons: p.seasons, backTurn: back, backLabel: `${seasonOf(back)} ${Math.abs(E().ageOf(r).years.from + Math.floor(back / 4))} BC`, warn,
        deals: p.deals.map(d => { const o = seasonOf(r.turn) === 'winter' ? no('No ship leaves in winter.') : dealOk(r, have, d); return { id: d.id, give: { ...d.give }, get: { ...d.get }, ok: o.ok, why: o.why }; }),
      };
    });
  }

  // --- threats -----------------------------------------------------------------------------
  /** The most a town can bring against a threat: its ground, two watches, one good building and every brace. */
  function limit(r, test) {
    if (test === 'guard' || test === 'shelter') {
      const watch = siteOf(r).spots.filter(s => s.kind === 'watch').reduce((n, s) => n + s.room * (s.gives[test] || 0), 0);
      const types = plotsFor(r).map(p => p.type);
      const best = Math.max(0, ...C().buildings.filter(b => !b.needs && !Object.keys(b.use).length && b.on.some(t => types.includes(t))).map(b => b.effects[test] || 0));
      return siteOf(r).base[test] + lesson(r, test) + watch + best + R().brace;
    }
    return test === 'locals' ? 9 : 10;
  }
  function powerOf(r, id, turn, base) {
    const t = C().threats[id], P = R().threat, m = E().missionOf(r);
    const n = base !== undefined ? base : t.power + Math.floor((turn - 1) / 4) * P.year;
    return clamp(n + P.tier[m.tier] + Math.floor(r.age * P.chapter) + (ground(r).power || 0), 1, limit(r, t.test));
  }
  function threatAt(r, id, turn, why, base) {
    const t = C().threats[id], c = { id, turn, power: 0, lo: 0, hi: 0 };
    if (!t.boon) {
      c.power = powerOf(r, id, turn, base);
      c.lo = Math.max(1, c.power - Math.floor(rand(r) * 3));
      c.hi = Math.min(limit(r, t.test), c.lo + 2);
      if (R().tributes.some(x => x.turn === turn) && id === 'tribute') c.lo = c.hi = c.power;
    }
    if (why) c.why = why;
    return c;
  }
  /** Threats are fixed as soon as they can be seen: up to the horizon ahead. */
  function generate(r) {
    while (r.gen < r.turn + R().horizon - 1) {
      const turn = ++r.gen, season = seasonOf(turn), fixed = R().tributes.find(x => x.turn === turn);
      if (turn > 1 && rand(r) < R().chance) {
        const all = Object.entries(siteOf(r).threats).filter(([k]) => C().threats[k] && C().threats[k].seasons.includes(season));
        const last = r.coming.filter(c => c.turn === turn - 1).map(c => c.id), other = all.filter(([k]) => !last.includes(k));
        const pool = other.length ? other : all; // not the same trouble twice in a row
        let n = rand(r) * pool.reduce((m, p) => m + p[1], 0), id = null;
        for (const [k, w] of pool) { id = k; n -= w; if (n <= 0) break; }
        if (id) r.coming.push(threatAt(r, id, turn));
      }
      if (fixed) r.coming.push(threatAt(r, 'tribute', turn, '', fixed.power));
    }
  }
  /** Bad blood makes raids stronger, good friends weaker. */
  const swing = (r, c) => c.id !== 'raid' ? 0 : r.neighbours >= R().friends ? -R().raidSwing : r.neighbours <= R().foes ? R().raidSwing : 0;
  const felt = (r, c, n) => C().threats[c.id].boon ? 0 : clamp(n + swing(r, c), 1, limit(r, C().threats[c.id].test));
  const lead = r => 1 + (r.watched ? 1 : 0) + lesson(r, 'lead');
  const knows = (r, c) => c.turn - r.turn < lead(r) || (c.id === 'tribute' && c.lo === c.hi);
  const ranLast = p => p.ran === true && !p.off;

  /** Guard or shelter from ground, lessons, watches and the buildings that pass `ran`. */
  function strength(r, test, ran) {
    if (test === 'food' || test === 'water' || test === 'silver') return r.stock[test];
    if (test === 'locals') return r.neighbours;
    let n = siteOf(r).base[test] + lesson(r, test) + effect(r, test, ran);
    // a harbour built on the mole keeps the mole's shelter even when it stands still
    if (test === 'shelter' && ran) for (const p of r.plots) if (p.build && !ran(p) && building(p.build).needs === 'mole') n += building('mole').effects.shelter;
    for (const f of r.fam) if (f.at) { const s = spotOf(r, f.at); if (s.kind === 'watch') n += s.gives[test] || 0; }
    return n;
  }

  // --- offers and requests -------------------------------------------------------------------
  function rollOffers(r, turn) {
    return draw(r, offerPool(r), R().offers.drawn).map((o, i) => ({ id: `o${turn}-${i}`, give: { ...o.give }, get: { ...o.get } }));
  }
  const offerCount = (r, turn) => (seasonOf(turn) === 'winter' ? R().offers.winter : R().offers.base) + (r.greeks >= R().greekOffer ? 1 : 0) + effect(r, 'offers', ranLast);
  function deal(r) {
    const season = seasonOf(r.turn);
    if (season !== 'autumn' && season !== 'spring') return;
    const fits = q => {
      const a = q.ask;
      if (r.promises.some(p => p.id === q.id)) return false;
      if (a.have) return ![].concat(a.have).some(id => hasBuilt(r, id));
      if (a.not) return !hasBuilt(r, a.not);
      return true;
    };
    let pool = requestPool(r).filter(q => fits(q) && !r.asked.includes(q.id));
    if (new Set(pool.map(q => q.from)).size < 2) { r.asked = []; pool = requestPool(r).filter(fits); }
    const first = draw(r, pool, 1)[0];
    if (!first) return;
    const second = draw(r, pool.filter(q => q.from !== first.from), 1)[0];
    r.cards = second ? [first.id, second.id] : [first.id];
  }
  const signed = n => (n > 0 ? '+' : '−') + Math.abs(n);
  const listing = g => Object.entries(g).map(([k, n]) => signed(n) + ' ' + (k === 'neighbours' ? 'goodwill' : k)).join(', ');
  function askText(ask) {
    if (ask.give) return 'Give ' + Object.entries(ask.give).map(([k, n]) => n + ' ' + k).join(' and ');
    if (ask.have) return 'Have a ' + [].concat(ask.have).map(id => building(id).name.toLowerCase()).join(' or ');
    if (ask.not) return 'Build no ' + building(ask.not).name.toLowerCase();
    return Object.entries(ask.reach).map(([k, n]) => `Reach ${k === 'locals' ? 'goodwill' : k} ${n}`).join(' and ');
  }
  function effects(q) {
    const who = WHO[q.from], out = [askText(q.ask) + ` within ${q.due} seasons.`,
      `Kept: ${who} +${reward(q).power}${reward(q).stability ? `, stability +${reward(q).stability}` : ''}, ${listing(q.win || {})}.`,
      `Broken: ${who} −${R().break.power}, stability −${R().break.stability}.${q.from === 'tyre' ? '' : q.from === 'locals' ? ' Raiders will come.' : ' Pirates will come.'}`,
      `Declined: ${who} −1.`];
    if (q.angers) out.push(`Accepting: ${WHO[q.angers]} −1.`);
    return out;
  }
  /** What the card should say before you promise a building you have no place for. */
  function warning(r, q) {
    if (!q.ask.have) return '';
    const want = [].concat(q.ask.have).map(building).filter(Boolean), fits = (p, b) => b.on.includes(p.type) && (!p.build || p.build === b.needs); // a harbour goes on top of the mole
    return r.plots.some(p => want.some(b => fits(p, b))) ? '' : 'You have no free plot for it. You would have to tear something down.';
  }
  const cards = r => r.cards.map(id => requestOf(r, id)).map(q => ({ ...q, accept: r.promises.length < R().promises ? YES : no('Three promises are open already.'), effects: effects(q), kept: reward(q), warn: warning(r, q) }));
  function answer(r0, id, yes) {
    if (r0.phase !== 'turn' || !r0.cards.includes(id) || (yes && r0.promises.length >= R().promises)) return r0;
    const r = clone(r0), q = requestOf(r, id);
    r.cards = r.cards.filter(x => x !== id);
    r.asked.push(id);
    if (yes) {
      r.promises.push({ id, due: r.turn + q.due });
      if (q.angers) gain(r, POWERS[q.angers], -1);
    } else gain(r, POWERS[q.from], -1);
    sanitize(r);
    return r;
  }
  /** Is a promise met right now? `stock` is what may be spent. */
  function met(r, ask, stock, held) {
    if (ask.give) return affords(stock, ask.give);
    if (ask.have) return [].concat(ask.have).some(id => hasBuilt(r, id));
    if (ask.not) return !hasBuilt(r, ask.not);
    return Object.entries(ask.reach).every(([k, n]) => (held ? held(k) : strength(r, k, p => working(r, p))) >= n);
  }
  const byHand = ask => !!(ask.give || ask.have);
  function promises(r) {
    const have = spare(r);
    return r.promises.map(p => {
      const q = requestOf(r, p.id);
      return { ...q, due: p.due, seasonsLeft: p.due - r.turn + 1, state: byHand(q.ask) && met(r, q.ask, have) ? 'ready' : 'open', text: askText(q.ask) };
    });
  }
  /** A promise to leave something alone is worth less than one that costs you something. */
  const reward = q => q.ask.not ? R().keepNot : R().keep;
  function keepWord(r, q, say) {
    if (q.ask.give) for (const k in q.ask.give) gain(r, k, -q.ask.give[k]);
    gain(r, POWERS[q.from], reward(q).power);
    for (const k in q.win || {}) gain(r, k, q.win[k]);
    say(reward(q).stability, 'Promise kept: ' + q.title, 'good');
  }
  function deliver(r0, id) {
    const p = r0.phase === 'turn' && r0.promises.find(x => x.id === id);
    if (!p) return r0;
    const q = requestOf(r0, id);
    if (!byHand(q.ask) || !met(r0, q.ask, spare(r0))) return r0;
    const r = clone(r0);
    r.promises = r.promises.filter(x => x.id !== id);
    keepWord(r, q, n => gain(r, 'stability', n));
    sanitize(r);
    return r;
  }

  function join(r0, trade) {
    if (r0.phase !== 'turn' || !r0.joining || !C().trades[trade]) return r0;
    const r = clone(r0);
    r.joining--;
    r.fam.push(newFam(r, trade));
    return r;
  }

  // --- the end of a season ------------------------------------------------------------------
  function end(r) { // changes r
    const turn = r.turn, season = seasonOf(turn), s = siteOf(r), warport = builtPlot(r, 'warport');
    const rep = { turn, season, lines: [], why: [], change: {}, threats: [], lost: 0, outcome: 'quiet', end: null };
    const was = { ...r.stock, stability: r.stability, patience: r.patience, neighbours: r.neighbours, greeks: r.greeks, families: r.fam.length };
    const line = (text, tone) => rep.lines.push({ tone: tone || 'plain', text });
    const steady = (n, text, tone) => { gain(r, 'stability', n); rep.why.push([n, text]); line(`${text} (stability ${signed(n)})`, tone || (n > 0 ? 'good' : 'bad')); };
    const caps = () => cap(r);
    const losing = (n, who) => { // the least skilled at home leave first
      const home = who.filter(f => r.fam.includes(f)).sort((a, b) => a.xp - b.xp || b.id - a.id);
      for (const f of home.slice(0, n)) { r.fam.splice(r.fam.indexOf(f), 1); rep.lost++; r.yearLost = true; r.lostFamilies++; line(nameOf(r, f) + ' leaves the town.', 'bad'); }
    };

    // 1. pay braces and prices
    const pay = committed(r);
    for (const k of STOCKS) r.stock[k] -= pay[k];
    r.patience -= pay.patience;
    const braced = r.brace;
    r.brace = {};

    // 2. work
    const worked = new Map(), got = {}, made = [];
    const brought = []; // what each deal brought, for the trade harbour
    let harvests = 0, silverDug = 0;
    const take = (k, n) => { if (n) { gain(r, k, n); got[k] = (got[k] || 0) + n; } };
    for (const f of r.fam) {
      if (f.sea) { worked.set(f, 'ship'); continue; }
      if (!f.at) continue;
      const spot = spotOf(r, f.at), job = jobName(r, spot);
      worked.set(f, spot.kind);
      if (job === 'sow') r.sown++;
      else if (job === 'trade') {
        const o = r.offers.now.find(x => x.id === f.job.deal);
        const first = Object.keys(o.get)[0];
        for (const k in o.get) take(k, k === first ? skilled(f, 'market', o.get[k]) : o.get[k]);
        brought.push(first);
      } else if (job === 'build') {
        const p = r.plots.find(x => x.id === f.job.plot), b = building(f.job.build);
        p.build = b.id; p.off = false; delete p.ran;
        made.push(b);
        line(b.name + ' built.', 'good');
        if (!r.built.includes(b.id)) { r.built.push(b.id); steady(1, b.name + ' built'); if (b.effects.family) p.fresh = turn; }
      } else if (job === 'sail') {
        const p = ports(r).find(x => x.id === f.job.to), d = f.job.deal;
        f.sea = { to: p.id, deal: d, left: p.seasons, back: backTurn(r, p.seasons) };
        if (p.kind === 'town') r.touch[p.site] = turn;
        line(`${nameOf(r, f)} sails to ${p.name}.`);
      } else if (job !== 'watch') {
        if (job === 'harvest') { if (r.sown < 1) continue; r.sown--; harvests++; }
        const g = produce(r, f, spot);
        for (const k in g) {
          let n = g[k];
          if (job === 'dig' && k === 'silver') { n = Math.min(n, R().silverOre - silverDug); silverDug += n; }
          take(k, n);
        }
      }
    }
    for (const l of r.lessons) for (const k in l.gives.income || {}) take(k, l.gives.income[k]);
    // the watches of this season: counted now, because the tasks are cleared here
    const watch = { guard: 0, shelter: 0 };
    r.watched = false;
    for (const f of r.fam) {
      if (worked.get(f) === 'watch') { const g = spotOf(r, f.at).gives; watch.guard += g.guard; watch.shelter += g.shelter || 0; r.watched = true; }
      f.at = null; f.job = null;
    }

    // 3. ships come home
    const away = new Set(r.fam.filter(f => f.sea));
    for (const f of away) {
      if (season !== 'winter') f.sea.left--;
      if (f.sea.left > 0) continue;
      const d = f.sea.deal, to = f.sea.to, first = Object.keys(d.get)[0];
      f.sea = null;
      brought.push(first);
      const what = {};
      for (const k in d.get) {
        let n = d.get[k];
        if (k === first && k !== 'family') {
          const before = n;
          n = skilled(f, 'ship', n);
          if (r.greeks <= R().greekCold && !warport) n = Math.max(1, n - 1);
          if (n < 1 && before > 0) n = 1;
        }
        what[k] = n;
        take(k, n);
      }
      if (to === 'greeks') gain(r, 'greeks', 1);
      line(`${nameOf(r, f)} is home with ${what.family ? 'a family' : listing(what)}.`, 'good');
    }

    // 4. buildings work
    let food = 0;
    for (const p of r.plots) {
      if (!p.build) continue;
      const b = building(p.build), fx = b.effects;
      p.ran = !p.off && affords(r.stock, b.use);
      if (!p.ran) { if (!p.off) line(`The ${b.name.toLowerCase()} stands still: no ${lack(r.stock, b.use)}.`, 'bad'); continue; }
      for (const k in b.use) r.stock[k] -= b.use[k];
      if (fx.notIn !== season) for (const k in b.give) gain(r, k, b.give[k]);
      if (fx.harvest && harvests) gain(r, 'food', fx.harvest * harvests);
      if (fx.deal) for (const k of brought) if (k !== 'family') gain(r, k, fx.deal);
    }

    // 5. threats
    const due = r.coming.map((c, i) => [c, i]).filter(([c]) => c.turn === turn);
    const ran = p => p.ran === true;
    const held = test => strength(r, test, ran) + (watch[test] || 0);
    for (const [c, i] of due) {
      const t = C().threats[c.id], d = threatDef(r, c.id);
      if (t.boon) {
        for (const k in t.gives) gain(r, k, t.gives[k]);
        rep.threats.push({ id: c.id, name: d.name, outcome: 'boon', power: 0, have: 0, short: 0 });
        if (rep.outcome === 'quiet') rep.outcome = 'boon';
        line(`${d.name}: ${d.held} (${listing(t.gives)})`, 'good');
        continue;
      }
      const power = felt(r, c, c.power), n = braced[i] || 0, have = held(t.test) + n, short = Math.max(0, power - have);
      const safe = c.id === 'pirates' && plotRan(r, 'warport');
      const outcome = !short ? 'held' : short === 1 ? 'grazed' : 'hit';
      rep.threats.push({ id: c.id, name: d.name, outcome, power, have, short });
      if (!short) {
        rep.outcome = rep.outcome === 'hit' || rep.outcome === 'grazed' ? rep.outcome : 'held';
        if (t.uses) for (const k in t.uses) gain(r, k, -t.uses[k]);
        if (t.pays) { gain(r, t.test, -Math.max(0, power - n)); for (const k in t.pays) gain(r, k, t.pays[k]); }
        steady(1, t.pays ? 'Tribute paid' : d.name + ' held off', 'good');
        continue;
      }
      if (rep.outcome !== 'hit') rep.outcome = outcome;
      const lost = [];
      if (!safe) for (const k in t.hit) { const v = short === 1 ? Math.ceil(t.hit[k] / 2) : t.hit[k]; gain(r, k, -v); lost.push(-v + ' ' + k); }
      line(`${d.name}: ${d.fail}${lost.length ? ' (' + lost.map(x => x.replace('-', '−').replace('neighbours', 'goodwill')).join(', ') + ')' : ''}`, 'bad');
      steady(short === 1 ? -1 : -2, short === 1 ? 'Light damage' : 'Heavy damage');
      if (short >= 4 && !safe && !t.spare) losing(1, r.fam.filter(f => !away.has(f)));
    }

    // 6. everyone at home eats and drinks
    const home = r.fam.filter(f => !away.has(f));
    const noFood = Math.max(0, home.length - r.stock.food), noWater = Math.max(0, home.length - r.stock.water);
    r.stock.food -= home.length - noFood;
    r.stock.water -= home.length - noWater;
    if (noFood + noWater) {
      steady(-1, noFood && noWater ? 'Not enough food and water' : noFood ? 'Not enough food' : 'Not enough water');
      losing(Math.floor((noFood + noWater) / R().hunger), home);
    }

    // 7. skill grows, or rusts
    for (const f of r.fam) {
      const t = worked.has(f) ? tradeFor(worked.get(f)) : null;
      if (!t) f.out = 0;
      else if (t === f.trade) {
        f.xp++; f.out = 0;
        if (levelOf(f.xp) > 1 && !f.master) { f.master = true; steady(1, nameOf(r, f) + ' is a master now'); }
      } else if (++f.out >= 2) {
        const lv = levelOf(f.xp);
        if (lv) { f.xp = R().xp[lv - 1]; line(nameOf(r, f) + ' forgets some of their old trade.', 'bad'); }
        f.out = 0;
      }
    }

    // 8. promises that fall due
    for (const p of [...r.promises]) {
      if (p.due > turn) continue;
      const q = requestOf(r, p.id);
      r.promises.splice(r.promises.indexOf(p), 1);
      if (met(r, q.ask, r.stock, held)) { keepWord(r, q, (n, text, tone) => n ? steady(n, text, tone) : line(text + '.', tone)); continue; }
      gain(r, POWERS[q.from], -R().break.power);
      steady(-R().break.stability, 'Promise broken: ' + q.title);
      if (q.from !== 'tyre') {
        const id = q.from === 'locals' ? 'raid' : 'pirates';
        r.coming.push(threatAt(r, id, turn + R().revengeAfter, q.from === 'locals' ? 'The locals have not forgotten your broken word.' : 'The Greeks want payment for your broken word.'));
      }
    }

    // 9. Tyre grows impatient
    if (!(effect(r, 'tyreSlow', ran) && turn % 2)) r.patience = Math.max(0, r.patience - 1);

    // 10. the turn of the year
    const move = (g, text) => { for (const k in g) { if (k === 'stability') steady(g[k], text); else gain(r, k, g[k]); } };
    if (season === 'spring') {
      gain(r, 'neighbours', -1);
      for (const p of r.plots) if (p.build && p.ran && building(p.build).effects.spring) move(building(p.build).effects.spring, building(p.build).name);
      if (!r.yearLost) steady(R().safeYear, 'A year without losing a family');
      r.yearLost = false;
      if (r.neighbours >= R().friends) { steady(1, 'Good friends among the locals'); }
      if (r.greeks >= R().friends) steady(1, 'Good friends among the Greeks');
      if (r.sown) { line('Unharvested fields are lost.', 'bad'); r.sown = 0; }
      if (r.neighbours >= R().friends && freeRoom(r) > 0) { r.joining++; line('A local family wants to join you.', 'good'); }
      for (const p of r.plots) if (p.fresh && p.fresh < turn) { delete p.fresh; if (freeRoom(r) > 0) { r.joining++; line('A family moves into the stone houses.', 'good'); } }
    }
    if (season === 'autumn') for (const p of r.plots) if (p.build && p.ran && building(p.build).effects.autumn) move(building(p.build).effects.autumn, building(p.build).name);
    // a pending family needs a place
    r.joining = Math.max(0, Math.min(r.joining, roomOf(r) - r.fam.length));
    const c = caps();
    for (const k of STOCKS) r.stock[k] = clamp(r.stock[k], 0, c[k]);

    // 11. is it over?
    rep.end = r.fam.length < 2 ? 'empty' : r.stability >= goalOf(r) ? 'won' : r.patience <= 0 ? 'recalled' : null;

    // 12. the next season
    if (!rep.end) nextSeason(r, line);

    for (const k of STOCKS) if (r.stock[k] !== was[k]) rep.change[k] = r.stock[k] - was[k];
    for (const k of ['stability', 'patience', 'neighbours', 'greeks']) if (r[k] !== was[k]) rep.change[k] = r[k] - was[k];
    if (r.fam.length !== was.families) rep.change.families = r.fam.length - was.families;
    r.report = rep;
    if (rep.end === 'won') return settle(r);
    if (rep.end) return fall(r, rep.end);
    return r;
  }
  const plotRan = (r, id) => { const p = builtPlot(r, id); return !!p && p.ran === true; };
  const ground = r => R().towns[r.site] || {};
  const goalOf = r => (R().goal[ageOf(r).id] || E().RULES.goal) + (ground(r).goal || 0);

  function nextSeason(r, line) {
    r.turn++;
    r.coming = r.coming.filter(c => c.turn >= r.turn);
    r.offers = { now: r.offers.next.slice(0, offerCount(r, r.turn)), next: rollOffers(r, r.turn + 1) };
    generate(r);
    r.cards = [];
    deal(r);
    for (const t of r.net) {
      if (!t.linked) continue;
      const since = r.turn - (r.touch[t.site] ?? 1);
      if (since >= R().gone) { t.linked = false; line(t.name + ' goes its own way.', 'bad'); }
      else if (since === R().warn) line(`Nobody has visited ${t.name} for a long time.`, 'bad');
    }
  }

  const outlook = r => r.phase === 'turn' ? end(clone(r)).report : null;
  const endTurn = r => r.phase === 'turn' && !r.cards.length && !r.joining ? end(clone(r)) : r;

  // --- what a screen shows ------------------------------------------------------------------
  function view(r) {
    if (!siteOf(r)) return null;
    const next = r.phase === 'turn' ? end(clone(r)) : r;
    return {
      stock: { ...r.stock }, next: { ...next.stock }, cap: cap(r),
      guard: strength(r, 'guard', p => working(r, p)), shelter: strength(r, 'shelter', p => working(r, p)),
      stability: r.stability, goal: goalOf(r), patience: r.patience, patienceMax: R().patienceMax, neighbours: r.neighbours, greeks: r.greeks,
      ships: shipsOf(r), shipsFree: shipsOf(r) - atSea(r) - r.fam.filter(f => f.job && f.job.to).length, room: roomOf(r),
      season: seasonOf(r.turn), year: yearOf(r), turn: r.turn,
    };
  }
  function comingList(r) {
    if (!siteOf(r)) return [];
    const report = r.phase === 'turn' ? end(clone(r)).report : null, have = spare(r);
    const now = report ? report.threats : [];
    const out = r.coming.map((c, index) => {
      const d = threatDef(r, c.id), turnsAway = c.turn - r.turn, known = knows(r, c), t = C().threats[c.id];
      const o = { ...d, index, turnsAway, season: seasonOf(c.turn), known, why: c.why || '', brace: r.brace[index] || 0, braceMax: 0, have: 0, short: 0 };
      if (d.boon) return o;
      if (known) o.power = felt(r, c, c.power); else { o.lo = felt(r, c, c.lo); o.hi = felt(r, c, c.hi); }
      const mine = turnsAway === 0 ? now[r.coming.slice(0, index).filter(x => x.turn === r.turn).length] : null;
      o.have = mine ? mine.have : strength(r, t.test, p => working(r, p));
      o.short = mine ? mine.short : Math.max(0, (known ? o.power : o.hi) - o.have);
      if (turnsAway === 0) o.braceMax = Math.min(R().brace, o.brace + Math.max(0, have[t.brace]));
      return o;
    });
    return out.sort((a, b) => a.turnsAway - b.turnsAway);
  }
  function brace(r0, index, n) {
    const c = r0.phase === 'turn' && r0.coming[index];
    if (!c || c.turn !== r0.turn || C().threats[c.id].boon || !Number.isInteger(n) || n < 0 || n > R().brace) return r0;
    const stock = C().threats[c.id].brace, old = r0.brace[index] || 0;
    if (n > old && spare(r0)[stock] < n - old) return r0;
    const r = clone(r0);
    if (n) r.brace[index] = n; else delete r.brace[index];
    return r;
  }
  function timeline(r) {
    return [0, 1, 2, 3, 4, 5].map(i => {
      const turn = r.turn + i;
      return {
        turn, season: seasonOf(turn), year: E().ageOf(r).years.from + Math.floor(turn / 4), now: !i,
        threats: r.coming.filter(c => c.turn === turn).map(c => ({ name: threatDef(r, c.id).name, test: C().threats[c.id].test || null, known: knows(r, c) })),
        due: r.promises.filter(p => p.due === turn).map(p => requestOf(r, p.id).title),
        // listed in the season at whose end the ship comes in
        ships: r.fam.filter(f => f.sea && f.sea.back - 1 === turn).map(f => ({ id: f.id, name: nameOf(r, f), to: f.sea.to, get: { ...f.sea.deal.get } })),
        harvest: seasonOf(turn) === 'spring' && i < 4 ? r.sown : 0,
        tribute: R().tributes.some(t => t.turn === turn),
      };
    });
  }

  // --- how a town ends ------------------------------------------------------------------------
  function fall(r, how) {
    r.fell.push(r.site);
    r.how = how;
    r.standing = 1;
    r.phase = 'fallen';
    return r;
  }
  function settle(r) {
    r.result = !r.lostFamilies && r.patience * 4 >= patienceStart(r) ? 'thriving' : 'steady';
    if (r.result === 'thriving') r.standing = 2;
    return close(r);
  }
  function close(r) {
    const m = E().missionOf(r), s = siteOf(r), base = { thriving: 100, steady: 70, moved: 0 }[r.result];
    const pts = base ? base + (m.tier - 1) * 50 + (s.hard - 1) * 20 + r.patience * 3 : 0;
    r.history.push({ age: ageOf(r).id, site: r.site, mission: m.id, result: r.result, families: r.result === 'moved' ? 0 : r.fam.length, turns: r.turn, score: pts, retried: r.retryUsed });
    r.score += pts;
    r.picks = r.result === 'moved' ? 0 : m.reward;
    if (r.result !== 'moved') {
      const w = tradeOf(ageOf(r).id, s.id), get = r.result === 'thriving' ? C().deals.town.thriving : C().deals.town.get;
      r.net.push({ age: ageOf(r).id, site: s.id, name: s.name, result: r.result, gift: { name: w.name, note: `Trades ${get} ${w.gives} for ${C().deals.town.give} ${w.wants}` }, linked: true, asked: 0 });
    }
    r.phase = 'reveal';
    return r;
  }
  const fallOptions = r => r.phase !== 'fallen' ? [] : r.retryUsed ? ['move'] : ['retry'];
  function onFall(r0, choice) {
    if (!fallOptions(r0).includes(choice)) return r0;
    const r = clone(r0);
    if (choice === 'retry') Object.assign(r, { retryUsed: true, phase: 'mission', mission: null, site: null });
    else { r.result = 'moved'; close(r); }
    return r;
  }
  const lessonsLeft = r => r.phase === 'reveal' && r.picks > 0 ? lessonPool(r).filter(l => !r.lessons.some(x => x.id === l.id)) : [];
  function learn(r0, id) {
    const l = lessonsLeft(r0).find(x => x.id === id);
    if (!l) return r0;
    const r = clone(r0);
    r.lessons.push({ id: l.id, name: l.name, note: l.note, gives: clone(l.gives) });
    r.picks--;
    return r;
  }
  function finishAge(r0) {
    if (r0.phase !== 'reveal') return r0;
    const r = clone(r0);
    if (!E().ahead(r)) { r.score += E().links(r).length * E().RULES.linked; r.phase = 'over'; r.ending = 'won'; return r; }
    const best = r.result === 'moved' ? [] : [...r.fam].sort((a, b) => b.xp - a.xp || a.id - b.id).slice(0, R().veterans);
    r.carry = { fam: best.map(f => ({ id: f.id, trade: f.trade, xp: f.xp })) };
    return Object.assign(r, {
      age: r.age + 1, phase: 'mission', mission: null, site: null, retryUsed: false, fell: [], scouted: [], picks: 0, result: null, report: null,
      fam: [], plots: [], coming: [], cards: [], promises: [], brace: {}, joining: 0, sown: 0,
    });
  }

  const api = {
    newRun, offers, chooseMission, chooseSite, missionOf, seasonOf, yearOf, crewSize, veterans, setCrew,
    view, families, spots, suggest, yieldOf, can, send, recall, clear, plots, toggle, tear, market, harbours,
    coming: comingList, brace, cards, answer, promises, deliver, joining: r => r.joining, join, timeline, outlook, endTurn,
    fallOptions, onFall, lessonsLeft, learn, finishAge,
    // for the bots: the same rules without copying
    raw: { clone, end, spare, ports, options, offerCount, strength, limit, felt, knows, cap, building, freeRoom, levelOf, tradeFor, requestOf, shipsOf, atSea, spotOf, produce, priceFor, goalOf },
  };
  for (const k of ['pathOf', 'chapter', 'ahead', 'links', 'heir', 'ending', 'ageOf', 'siteOf', 'trips', 'known', 'likely', 'scout']) api[k] = (...a) => E()[k](...a);
  for (const k of ['RULES', 'TRIPS', 'CAMP_TURNS']) Object.defineProperty(api, k, { enumerable: true, get: () => E()[k] });
  root.Deep = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
