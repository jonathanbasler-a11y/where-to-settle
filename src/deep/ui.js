// Screens of the strategy campaign. The rules are in engine.js; here a run is only shown and choices are passed on.
(function (root) {
  'use strict';
  const D = () => root.Deep, CAT = () => root.DEEP_CATALOG, DATA = () => root.DEEP_DATA || {};
  let X = null; // what ui.js lends: ui, state, apply, esc, icon, btn, boardMap, boardHud, foot helpers

  const STOCKS = ['food', 'water', 'timber', 'copper', 'purple', 'silver'];
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  const signed = n => (n > 0 ? '+' : '−') + Math.abs(n);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

  // --- small drawings, in the style of ui.js ------------------------------------
  const ICONS = {
    copper: '<path d="M3 7c3 1 6 1 9-1 3 2 6 2 9 1-2 4-2 7 0 11-3-1-6-1-9 1-3-2-6-2-9-1 2-4 2-7 0-11z" fill="#c26a35"/><path d="M12 6c3 2 6 2 9 1-2 4-2 7 0 11-3-1-6-1-9 1z" fill="#95471d"/>',
    purple: '<path d="M4 5h16l-2 3 2 4-2 4 2 4H4l2-4-2-4 2-4z" fill="#8c1d5a"/><path d="M12 5h8l-2 3 2 4-2 4 2 4h-8z" fill="#63123f"/><path d="M7 9h10M7 15h10" stroke="#f0bfda" stroke-width="1.6"/>',
    silver: '<ellipse cx="9" cy="15" rx="7" ry="6" fill="#c5ced6" stroke="#5c6975" stroke-width="1.6"/><ellipse cx="15.5" cy="9" rx="6.5" ry="5.5" fill="#e3e9ee" stroke="#5c6975" stroke-width="1.6"/>',
    sailor: '<path d="M11 2h2v5h4v2h-4v10c3-.5 5-2 6-5l-2 .5 4-4 2 6-2-1c-1.500 5-5 8-9 8.500-4-.5-7.500-3.500-9-8.500l-2 1 2-6 4 4-2-.5c1 3 3 4.500 6 5V9H7V7h4z" fill="#1f6a99"/>',
    farmer: '<path d="M4 3c9-2 17 4 17 13h-3C17 9 12 6 4 7z" fill="#8d98a3"/><path d="M17 15h4l1 7h-5z" fill="#8a5a35"/><path d="M5 22V12M2 14l3 3 3-3M2 18l3 3 3-3" stroke="#a8761a" stroke-width="1.8" fill="none"/>',
    mason: '<path d="M2 14h9v8H2zM13 14h9v8h-9z" fill="#b5a88c" stroke="#4a3526"/><path d="M7 6h10v7H7z" fill="#d9cdb4" stroke="#4a3526"/><path d="M12 1v5" stroke="#4a3526" stroke-width="2"/>',
    trader: '<path d="M11 3h2v18h-2z" fill="#8a5a35"/><path d="M3 6h18v2H3z" fill="#8a5a35"/><path d="M1 15h10c-1 4-9 4-10 0zM13 15h10c-1 4-9 4-10 0z" fill="#d19a2a"/><path d="M6 7l-5 8M6 7l5 8M18 7l-5 8M18 7l5 8" stroke="#4a3526" stroke-width="1" fill="none"/><path d="M7 20h10v3H7z" fill="#4a3526"/>',
    greeks: '<path d="M3 5h18v3H3zM5 2h14v3H5zM5 19h14v3H5z" fill="#1f6a99"/><path d="M6 8h2.500v11H6zM10.700 8h2.600v11h-2.600zM15.500 8H18v11h-2.500z" fill="#3a8fc4"/>',
    summer: '<circle cx="12" cy="12" r="5" fill="#e0a012"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4M4.200 4.200l2.800 2.800M17 17l2.800 2.800M4.200 19.800L7 17M17 7l2.800-2.800" stroke="#e0a012" stroke-width="2"/>',
    autumn: '<path d="M4 20C4 9 10 3 21 3c0 11-6 17-17 17z" fill="#b3622a"/><path d="M3 22L17 8M9 16v-6M9 16h6" stroke="#6b3713" stroke-width="1.600" fill="none"/>',
    winter: '<path d="M12 1v22M2.500 6.500l19 11M2.500 17.500l19-11M9 3l3 3 3-3M9 21l3-3 3 3" stroke="#3a6d8d" stroke-width="2" fill="none"/>',
    spring: '<path d="M12 23V11" stroke="#2e7d6b" stroke-width="2"/><path d="M12 15C6 15 3 11 3 7c6 0 9 3 9 8zM12 13c0-6 3-10 9-10 0 6-3 10-9 10z" fill="#2e7d6b"/><circle cx="12" cy="8" r="2" fill="#d19a2a"/>',
    flag: '<path d="M5 2v21" stroke="#4a3526" stroke-width="2.4"/><path d="M6 3h15l-4 5 4 5H6z" fill="#8c1d5a"/>',
  };
  const ico = (k, cls) => X.icon(k, cls);
  const SEASON = { summer: 'Summer', autumn: 'Autumn', winter: 'Winter', spring: 'Spring' };
  const SHORT = { summer: 'Sum', autumn: 'Aut', winter: 'Win', spring: 'Spr' };
  const TRADE = { sailor: 'Sailors', farmer: 'Farmers', mason: 'Masons', trader: 'Traders' };
  const TRADE_SAYS = {
    sailor: 'Fish and sail the ships. A skilled crew brings more home.',
    farmer: 'Sow and harvest the fields.',
    mason: 'Dig and build. Skill makes buildings cheaper.',
    trader: 'Trade at the market and talk with the elders.',
  };
  const LEVEL = ['learning', 'skilled', 'master'];
  const KINDS = { water: 'water', field: 'food', fish: 'fish', ore: 'ore', market: 'goods', elders: 'neighbours', watch: 'guard', ship: 'sail', build: 'build' };
  const JOB = { draw: 'Water', sow: 'Sow', harvest: 'Reap', clear: 'Wood', fish: 'Fish', dig: 'Dig', trade: 'Trade', talk: 'Elders', watch: 'Watch', sail: 'Sail', build: 'Build' };
  const TEST = { guard: 'guard', shelter: 'shelter', water: 'water', food: 'food', silver: 'silver', locals: 'neighbours' };
  const TESTNAME = { guard: 'guard', shelter: 'shelter', water: 'water', food: 'food', silver: 'silver', locals: 'locals' };
  const WHO = { tyre: 'Tyre', locals: 'the locals', greeks: 'the Greeks' };
  const POWERICON = { tyre: 'patience', locals: 'neighbours', greeks: 'greeks' };
  const NAMES = { food: 'food', water: 'water', timber: 'timber', copper: 'copper', purple: 'purple', silver: 'silver', patience: 'patience', neighbours: 'locals', greeks: 'Greeks', family: 'family', stability: 'stability', guard: 'guard', shelter: 'shelter' };
  const wording = t => t.replace('goodwill', 'locals').replace('greek', 'Greek');
  const GICON = { patience: 'patience', neighbours: 'neighbours', greeks: 'greeks', family: 'families', stability: 'stability' };

  /** "2 food, 1 water" with small drawings. */
  const goods = (g, plus) => Object.entries(g).map(([k, n]) => `<span class="amt">${ico(GICON[k] || k)}${plus ? signed(n) : n} ${X.esc(NAMES[k] || k)}</span>`).join(' ');
  const words = g => Object.entries(g).map(([k, n]) => n + ' ' + (NAMES[k] || k)).join(', ');
  const bc = y => y < 0 ? -y + ' BC' : 'AD ' + y;
  const yearAt = (r, turn) => bc(D().ageOf(r).years.from + Math.floor(turn / 4));
  const when = (r, turn) => `${SEASON[D().seasonOf(turn)]} ${yearAt(r, turn)}`;
  const dots = n => `<span class="dots" aria-hidden="true">${[1, 2].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  const button = (label, action, cls = '', extra = '', id = '', k) => `<button class="${cls}" data-do="${action}" data-k="${X.esc(k || action + (id ? '-' + id : ''))}" ${id ? `data-id="${X.esc(id)}"` : ''} ${extra}>${label}</button>`;

  // --- what a screen needs again and again -----------------------------------------
  function ctx(r) {
    const families = D().families(r), spots = D().spots(r), out = D().outlook(r);
    return { r, families, spots, out, v: D().view(r), coming: D().coming(r), fam: id => families.find(f => f.id === id), spot: id => spots.find(s => s.id === id), kind: k => spots.find(s => s.kind === k) };
  }
  const short = name => name.replace('House of ', '');
  const placeWord = (c, f) => f.sea ? 'sea ' + SHORT[D().seasonOf(f.back)] : f.at ? JOB[c.spot(f.at).job] : 'free';
  const atWork = (c, f) => {
    const r = c.r, s = f.at && c.spot(f.at);
    if (f.sea) return `At sea, home ${when(r, f.back)} with ${words(f.sea.deal.get)}`;
    if (!s) return 'Free';
    if (f.job && f.job.build) return `Building the ${CAT().buildings.find(b => b.id === f.job.build).name.toLowerCase()}`;
    if (f.job && f.job.to) return `Will sail to ${portName(c, f)}`;
    if (f.job && f.job.deal) { const o = r.offers.now.find(x => x.id === f.job.deal); return o ? `Trades ${words(o.give)} for ${words(o.get)}` : s.name; }
    return `${s.label} at ${s.name}`;
  };
  const portName = (c, f) => { const p = D().harbours(c.r, f.id).find(x => x.id === f.job.to); return p ? p.name : 'a harbour'; };

  /** What one family brings from a place this season. */
  function brings(c, s, famId) {
    const g = famId ? D().yieldOf(c.r, famId, s.id) : s.gives;
    if (s.job === 'sow') return 'Costs 1 food as seed. Harvest in spring.';
    if (s.job === 'watch') return `Guard +${g.guard || 0}${g.shelter ? `, shelter +${g.shelter}` : ''}`;
    if (s.job === 'talk') return `Locals +${g.neighbours}`;
    if (s.job === 'trade') return 'Make a trade.';
    if (s.job === 'sail') return 'Carry goods to another harbour.';
    if (s.job === 'build') return 'Build on a free plot.';
    return Object.entries(g).filter(([, n]) => n).map(([k, n]) => `+${n} ${NAMES[k]}`).join(', ');
  }

  // --- the map ---------------------------------------------------------------------
  function board(c, active) {
    const free = c.families.filter(f => f.state === 'free').length;
    X.boardMap(c.r, active, p => {
      const sea = p.kind === 'ship' ? c.families.filter(f => f.sea).length : 0;
      const badge = p.kind === 'field' ? { sow: 'Sow', harvest: 'Harvest', clear: innerWidth < 500 ? 'Wood' : 'Clear wood' }[p.job] : sea ? sea + ' at sea' : '';
      return {
        badge, shut: active && !p.open.ok && !p.here && free > 0,
        say: `${p.name}: ${p.label}, ${p.here} of ${p.room} places taken${sea ? `, ${sea} ships at sea` : ''}${p.open.ok || p.here >= p.room ? '' : ', ' + p.open.why}`,
      };
    });
  }
  function hud(c, change) {
    const v = c.v;
    const meter = (k, name, full, now, max, d, text) => {
      const low = Math.max(0, Math.min(now, now + d)), high = Math.min(max, Math.max(now, now + d));
      return `<div class="meter ${k}" role="img" aria-label="${full} ${now} of ${max}${d ? ', ' + signed(d) + ' this season' : ''}">${ico(k)}<b>${text}</b><span>${name}</span><div class="track"><i style="width:${low / max * 100}%"></i><i class="${d < 0 ? 'loss' : 'gain'}" style="width:${(high - low) / max * 100}%"></i></div></div>`;
    };
    X.boardHud(meter('stability', 'Stability', 'Stability', v.stability, v.goal, change.stability || 0, `${v.stability}/${v.goal}`)
      + meter('patience', 'Tyre', 'Tyre’s patience', v.patience, v.patienceMax, change.patience || 0, v.patience)
      + meter('neighbours', 'Locals', 'The locals', v.neighbours, 10, change.neighbours || 0, v.neighbours)
      + meter('greeks', 'Greeks', 'The Greeks', v.greeks, 10, change.greeks || 0, v.greeks), 'four');
  }

  // --- head and the seasons ahead ------------------------------------------------------
  function head(c) {
    const r = c.r, s = c.v.season;
    return `<div class="head deephead"><h2 tabindex="-1">${X.esc(D().siteOf(r).name)}</h2><p class="season ${s}">${ico(s)}<b>${SEASON[s]} ${bc(c.v.year)}</b></p></div>`;
  }
  const amount = t => t.known ? String(t.power) : t.lo === t.hi ? String(t.lo) : t.lo + '–' + t.hi;
  function strip(c) {
    const r = c.r, line = D().timeline(r);
    const cells = line.map((t, i) => {
      const list = c.coming.filter(x => x.turnsAway === i), bad = list.filter(x => !x.boon), far = i >= CAT().RULES.horizon;
      const sign = bad.length ? `<span class="sign bad">${ico(TEST[bad[0].test])}<b>${amount(bad[0])}</b></span>`
        : t.tribute ? `<span class="sign bad">${ico('silver')}<b>due</b></span>`
          : list.length ? '<span class="sign good"><b>good</b></span>' : `<span class="sign none">${far ? '?' : 'calm'}</span>`;
      const marks = [t.due.length ? ico('flag') : '', t.ships.length ? ico('sail') : '', t.harvest ? ico('food') : '', t.tribute && bad.length ? ico('silver') : '', bad.length > 1 ? '<b>+1</b>' : ''].join('');
      const said = [when(r, t.turn), ...bad.map(x => `${x.name}, needs ${amount(x)} ${TESTNAME[x.test]}`), t.tribute && !bad.length ? 'tribute due' : '',
        t.due.length ? plural(t.due.length, 'promise') + ' due' : '', t.ships.length ? plural(t.ships.length, 'ship') + ' coming home' : '', t.harvest ? 'harvest' : ''].filter(Boolean).join(', ');
      return `<button class="cell ${t.season}${i ? '' : ' now'}" data-do="dcell" data-k="cell-${i}" data-id="${i}" aria-expanded="${X.ui.cell === i}" aria-label="${X.esc(said)}">
        <span class="when2">${ico(t.season)}${SHORT[t.season]}</span>${sign}<span class="marks">${marks}</span></button>`;
    }).join('');
    const i = X.ui.cell;
    return `<div class="strip" role="group" aria-label="The next six seasons">${cells}</div>${i === null || i === undefined ? '' : detail(c, line[i], i)}`;
  }
  function detail(c, t, i) {
    const r = c.r, rows = [];
    for (const x of c.coming.filter(x => x.turnsAway === i)) {
      if (x.boon) rows.push(['stability', `${x.name}: good news. ${x.warn}`]);
      else rows.push([TEST[x.test], `<b>${X.esc(x.name)}</b>: needs ${amount(x).replace('–', ' to ')} ${TESTNAME[x.test]}. ${x.known ? '' : 'Exact number comes later. '}${X.esc(x.why)}`, true]);
    }
    if (t.tribute && !c.coming.some(x => x.turnsAway === i && x.id === 'tribute')) rows.push(['silver', 'Tribute for Assyria is due. Have silver ready.']);
    for (const name of t.due) rows.push(['flag', 'Promise due: ' + name]);
    for (const s of t.ships) rows.push(['sail', `${s.name} comes home at the end of this season with ${words(s.get)}.`]);
    if (t.harvest) rows.push(['food', `Harvest: ${plural(t.harvest, 'sown field')}. Send families to the field, or the grain is lost.`]);
    if (t.season === 'winter') rows.push(['winter', 'Winter: no ship leaves, and ships at sea wait.']);
    if (i >= CAT().RULES.horizon) rows.push(['watch', 'Too far ahead to know what else comes.']);
    if (!rows.length) rows.push(['stability', 'No danger is known for this season.']);
    const title = `${when(r, t.turn)}${i ? `, in ${plural(i, 'season')}` : ', now'}`;
    return `<div class="card detail" aria-live="polite"><h3>${title}</h3><ul>${rows.map(([k, text, html]) => `<li>${ico(k === 'watch' ? 'guard' : k)}<span>${html ? text : X.esc(text)}</span></li>`).join('')}</ul></div>`;
  }

  // --- the danger of this season ---------------------------------------------------------
  const BRACE = { guard: 'Pay them off', shelter: 'Shore up', water: 'Buy water', food: 'Buy food', locals: 'Send gifts', silver: 'Sell copper' };
  function helps(c, test) {
    const list = [], watch = c.kind('watch');
    if (test === 'guard' || test === 'shelter') {
      if (watch && watch.gives[test]) list.push(`keep watch (+${watch.gives[test]})`);
      const types = c.r.plots.filter(p => !p.build).map(p => p.type);
      const have = new Set(c.r.plots.map(p => p.build));
      for (const b of CAT().buildings) if (b.effects[test] && !b.needs && !have.has(b.id) && b.on.some(t => types.includes(t))) list.push(`build ${b.name.toLowerCase()} (+${b.effects[test]})`);
    } else if (test === 'water') list.push('draw water', 'trade for it', 'build a cistern');
    else if (test === 'food') list.push('fish', 'harvest', 'trade for it');
    else if (test === 'locals') list.push('talk with the elders');
    else if (test === 'silver') list.push('trade or sail for silver');
    return cap1(list.slice(0, 3).join(', ')) + '.';
  }
  function threats(c) {
    const now = c.coming.filter(x => !x.turnsAway);
    if (!now.length) {
      const next = c.coming.find(x => !x.boon);
      return `<section class="threat calm" aria-label="This season"><h3>No danger this season</h3><p>${next ? `Next: ${X.esc(next.name)} in ${SEASON[next.season].toLowerCase()}, needs ${amount(next).replace('–', ' to ')} ${TESTNAME[next.test]}.` : 'Use the quiet to get ready.'}</p></section>`;
    }
    return now.map(x => {
      if (x.boon) return `<section class="threat calm good" aria-label="Good news"><h3>${X.esc(x.name)}</h3><p>${X.esc(x.warn)}</p><p class="verdict">Good news: ${goods(CAT().threats[x.id].gives, true)}</p></section>`;
      const pays = !!CAT().threats[x.id].pays;
      const end = !x.short ? (pays ? 'you can pay' : 'you will hold') : x.short === 1 ? '1 short: light loss' : x.short < 4 ? `${x.short} short: heavy loss` : `${x.short} short: heavy loss, a family may leave`;
      return `<section class="threat" aria-label="This season"><h3>${X.esc(x.name)}</h3><p>${X.esc(x.why || x.warn)}</p>
        <p class="verdict${x.short ? ' bad' : ''}">${ico(TEST[x.test], 'icon light')}Needs ${x.power} ${TESTNAME[x.test]}, you have ${x.have}: ${end}</p>
        ${x.short ? `<p class="next"><b>What helps:</b> ${X.esc(helps(c, x.test))}</p>` : ''}
        ${!x.short && !x.brace ? '' : `<div class="braceline"><span><b>${BRACE[x.test]}</b><small>1 ${x.braceStock} gives +1</small></span>
        <div class="step">${button('−', 'dbrace', '', `aria-label="Spend less ${x.braceStock}" ${x.brace ? '' : 'disabled'}`, x.index + ':' + (x.brace - 1), 'bless' + x.index)}
        <b aria-live="polite">${x.brace}<small> ${x.braceStock}</small></b>
        ${button('+', 'dbrace', '', `aria-label="Spend more ${x.braceStock}" ${x.brace < x.braceMax ? '' : 'disabled'}`, x.index + ':' + (x.brace + 1), 'bmore' + x.index)}</div></div>`}</section>`;
    }).join('');
  }

  // --- stores ---------------------------------------------------------------------
  function hunger(c) {
    const why = c.out.why.find(([, t]) => t.startsWith('Not enough'));
    return why ? why[1] : '';
  }
  // the stocks stand in the bar at the bottom: they have to be in sight while you place families
  function stocks(c) {
    const bad = hunger(c), v = c.v, mouths = c.families.filter(f => !f.sea).length;
    return `<ul class="mini stores">${STOCKS.map(k => {
      const now = v.stock[k], then = v.next[k], meal = k === 'food' || k === 'water';
      const cls = meal && bad.includes(k) ? 'low' : meal && then < mouths ? 'mid' : '';
      return `<li class="${cls}" aria-label="${cap1(k)} ${now}, after this season ${then}"><span class="n">${ico(k)}<b>${now}</b>${then === now ? '' : `<em class="${then < now ? 'down' : 'up'}">→${then}</em>`}</span><span>${k}</span></li>`;
    }).join('')}</ul>`;
  }
  function storeNotes(c) {
    const bad = hunger(c), mouths = c.families.filter(f => !f.sea).length, meals = ['food', 'water'];
    const left = meals.filter(k => !bad.includes(k) && c.v.next[k] < mouths).map(k => `${c.v.next[k]} ${k}`);
    return meals.filter(k => bad.includes(k)).map(k => `<p class="warn">Not enough ${k} this season.</p>`).join('')
      + (left.length ? `<p class="thin">Next season your ${mouths} families need ${mouths} each. Only ${left.join(' and ')} will be left.</p>` : '');
  }
  function openers(c) {
    const n = c.r.promises.length, sheet = (id, label, k) => button(`${ico(k)}<span>${label}</span>`, 'dsheet', '', '', id);
    return `<div class="openers">${c.kind('market') ? sheet('market', 'Market', 'goods') : ''}${c.kind('ship') ? sheet('ship', 'Ships', 'sail') : ''}${sheet('build', 'Buildings', 'build')}${sheet('promises', n ? `Promises ${n}` : 'Promises', 'flag')}</div>`;
  }

  // --- requests and new families ----------------------------------------------------------
  function requests(c) {
    const r = c.r, list = D().cards(r);
    if (!list.length) return '';
    return `<h3 class="sect">${list.length > 1 ? 'Two requests' : 'A request'}: promise or decline</h3>` + list.map(q => {
      const ask = wording(q.effects[0].replace(/ within \d+ seasons?\.$/, ''));
      const win = Object.keys(q.win || {}).length ? ', ' + goods(q.win, true) : '';
      return `<section class="card request" aria-label="${X.esc(q.title)}"><p class="from">${ico(POWERICON[q.from])}<b>${q.from === 'tyre' ? 'Tyre asks' : cap1(WHO[q.from]) + ' ask'}</b></p>
        <h3>${X.esc(q.title)}</h3><p>${X.esc(q.text)}</p>
        <p><b>${X.esc(ask)}</b>, by the end of ${when(r, r.turn + q.due)}.</p>
        <p class="up">Kept: ${WHO[q.from]} +${q.kept.power}${q.kept.stability ? `, stability +${q.kept.stability}` : ''}${win}</p>${q.warn ? `
        <p class="warn">${X.esc(q.warn)}</p>` : ''}
        <p class="down">Broken: ${WHO[q.from]} −${CAT().RULES.break.power}, stability −${CAT().RULES.break.stability}${q.from === 'locals' ? ', raiders come' : q.from === 'greeks' ? ', pirates come' : ''}</p>
        ${q.angers ? `<p class="down"><b>If you promise:</b> ${WHO[q.angers]} −1</p>` : ''}
        <div class="two">${button('Promise', 'dyes', 'main', q.accept.ok ? `aria-label="Promise: ${X.esc(q.title)}"` : 'disabled', q.id)}${button(`Decline: ${WHO[q.from]} −1`, 'dno', '', `aria-label="Decline ${X.esc(q.title)}: ${WHO[q.from]} minus 1"`, q.id)}</div>
        ${q.accept.ok ? '' : `<p class="warn">${X.esc(q.accept.why)}</p>`}
        <p class="small">${X.esc(q.fact)}</p></section>`;
    }).join('');
  }
  function joining(c) {
    if (!c.r.joining) return '';
    return `<section class="card join"><h3>A new family joins you</h3><p>What is their trade?${c.r.joining > 1 ? ` (${c.r.joining} families wait)` : ''}</p>
      <div class="list">${Object.keys(TRADE).map(t => button(`<span class="tline">${ico(t)}<b>${TRADE[t]}</b></span><span>${TRADE_SAYS[t]}</span>`, 'djoin', 'choice', '', t)).join('')}</div></section>`;
  }

  // --- one-time hints in the first chapter --------------------------------------------------
  function tip(c) {
    const r = c.r, s = X.state(), seen = s.tips || [];
    if (r.age || r.fam.some(f => f.at)) return ''; // no lessons while you are at work
    const want = [], sheet = X.ui.sheet;
    const still = c.out.lines.some(l => l.text.includes('stands still'));
    if (sheet) want.push(sheet === 'build' && still ? 'working' : { market: 'market', ship: 'ship', build: 'build', promises: 'promise' }[sheet]);
    else if (r.cards.length || r.joining) { if (r.cards.length) want.push('promise'); } // one thing at a time
    else {
      if (r.turn === 1) want.push('first');
      if (still) want.push('working');
      if (c.coming.some(x => !x.turnsAway && x.short)) want.push('threat');
      if (hunger(c)) want.push('rough');
      if (c.families.some(f => f.out && f.level)) want.push('skill');
      want.push(c.v.season);
    }
    const t = (DATA().tips || []).find(x => x.id === want.find(id => id && !seen.includes(id)));
    return t ? `<div class="tip"><p>${X.esc(t.text)}</p>${button('Got it', 'dtip', '', '', t.id)}</div>` : '';
  }

  // --- the families and the end of the season, always in reach ---------------------------------
  function famCard(c) {
    const r = c.r, id = X.ui.fam || X.ui.note, f = id && c.fam(id);
    if (!f) {
      const s = X.ui.spot && c.spot(X.ui.spot);
      if (!s) return '';
      const here = s.families.map(i => { const g = c.fam(i); return `<span class="here">${ico(g.trade)}${X.esc(short(g.name))} ${button('Take back', 'drecall', '', `aria-label="Take back ${X.esc(g.name)}"`, String(i))}</span>`; }).join('');
      const why = !s.open.ok && s.here < s.room ? s.open.why : '';
      return `<div class="famcard">${button('×', 'dclose', 'x', 'aria-label="Close"')}<p><b>${X.esc(s.name)}</b>: ${X.esc(s.label.toLowerCase())}. ${X.esc(why || brings(c, s))}</p>${here ? `<p>${here}</p>` : ''}</div>`;
    }
    const xp = CAT().RULES.xp, more = f.level < 2 ? xp[f.level + 1] - f.xp : 0;
    const grow = f.level < 2 ? `, ${plural(more, 'season')} to ${LEVEL[f.level + 1]}` : '';
    const rust = f.out && f.level && !f.sea ? `<p class="warn">One more season in other work costs a level.</p>` : '';
    const s = f.at && c.spot(f.at), gain = s && !['trade', 'sail', 'build', 'sow'].includes(s.job) ? ': ' + brings(c, s, f.id) : '';
    const back = f.at ? button('Take back', 'drecall', '', `aria-label="Take back ${X.esc(f.name)}"`, String(f.id)) : '';
    // after a tap on the map, one line is enough; the whole card comes with a tap on the family
    if (!X.ui.fam) return `<div class="famcard">${button('×', 'dclose', 'x', 'aria-label="Close"')}<p class="act"><span><b>${X.esc(short(f.name))}</b>: ${X.esc(atWork(c, f) + gain)}</span>${back}</p>${rust}</div>`;
    return `<div class="famcard">${button('×', 'dclose', 'x', 'aria-label="Close"')}<p><b>${X.esc(f.name)}</b> · ${TRADE[f.trade]}, ${LEVEL[f.level]}${grow}</p>
      <p class="act"><span>${X.esc(atWork(c, f) + gain)}${f.sea ? '' : '. Now tap a place.'}</span>${back}</p>${rust}</div>`;
  }
  function chips(c) {
    return `<div class="chips" role="group" aria-label="Your families">${c.families.map(f => `<button class="chip ${f.state}" data-do="dfam" data-k="fam-${f.id}" data-id="${f.id}" aria-pressed="${X.ui.fam === f.id || X.ui.note === f.id}" aria-label="${X.esc(`${f.name}, ${TRADE[f.trade]}, ${LEVEL[f.level]}, ${atWork(c, f)}`)}">
      <span class="top">${ico(f.trade)}<b>${X.esc(short(f.name))}</b></span><span class="where">${f.sea ? '' : dots(f.level)}${placeWord(c, f)}</span></button>`).join('')}</div>`;
  }
  function bar(c) {
    const r = c.r, free = c.families.filter(f => f.state === 'free').length, bad = hunger(c);
    let say = free ? `<span class="idle">${plural(free, 'family', 'families')} free</span>` : '<span>All families busy</span>';
    if (bad) say = `<span class="warn">${bad}!</span>${free ? ` <span class="idle">${free} free</span>` : ''}`;
    const blocked = r.joining ? 'Choose the new family’s trade first' : r.cards.length ? 'Answer the requests first' : '';
    if (blocked) say = `<span class="warn">${blocked}</span>`;
    // while something has to be answered first, the bar stays small and leaves the room to the question
    if (blocked) return `<div class="bar deepbar"><div class="endrow"><p aria-live="polite">${say}</p><button class="main" data-do="dend" data-k="end" disabled>End season</button></div></div>`;
    return `<div class="bar deepbar">${famCard(c)}${stocks(c)}${chips(c)}<div class="endrow"><p aria-live="polite">${say}</p>
      ${button('Take all back', 'dclear', 'quiet', r.fam.some(f => f.at) ? '' : 'disabled')}<button class="main" data-do="dend" data-k="end" ${blocked ? 'disabled' : ''}>End season</button></div></div>`;
  }
  function forecastLine(c) {
    const d = c.out.change.stability || 0;
    return `<p class="sum"><b>Stability ${d ? signed(d) : '±0'} if the season ends now.</b> ${c.out.why.map(([n, t]) => `<span class="${n < 0 ? 'down' : 'up'}">${X.esc(t)}</span>`).join(' ')}</p>`;
  }

  // --- the season screen -------------------------------------------------------------------
  function turn(r) {
    const c = ctx(r);
    board(c, !r.cards.length && !r.joining);
    hud(c, c.out.change);
    if (X.ui.sheet) return sheet(c);
    const asks = joining(c) + requests(c);
    // a promise is judged by what is coming and what is in store: both stay in sight above the cards
    if (asks) return head(c) + strip(c) + mini(c) + tip(c) + asks + threats(c) + bar(c);
    return head(c) + tip(c) + strip(c) + threats(c) + forecastLine(c) + storeNotes(c) + openers(c) + bar(c);
  }

  // --- sheets ---------------------------------------------------------------------------
  const TITLES = { market: 'Market', ship: 'Ships', build: 'Buildings', promises: 'Promises' };
  const mini = c => `<ul class="mini">${STOCKS.map(k => `<li aria-label="${k} ${c.v.stock[k]}">${ico(k)}<b>${c.v.stock[k]}</b><span>${k}</span></li>`).join('')}</ul>`;
  function sheet(c) {
    const draw = { market: marketSheet, ship: shipSheet, build: buildSheet, promises: promiseSheet }[X.ui.sheet];
    return `<div class="sheethead">${button('‹ Back', 'dback', 'backbtn')}<h2 tabindex="-1">${TITLES[X.ui.sheet]}</h2><p class="small">${when(c.r, c.r.turn)}</p>${mini(c)}</div>${tip(c)}${draw(c)}`;
  }
  /** Which family acts in a sheet: the chosen one, else the best suited. */
  function actor(c, spot) {
    const here = spot ? spot.families : [], able = c.families.filter(f => !f.sea && (!f.at || here.includes(f.id)));
    let id = [X.ui.who, X.ui.fam].find(i => able.some(f => f.id === i));
    if (!id && spot) id = D().suggest(c.r, spot.id) || (able.find(f => !f.at) || able[0] || {}).id;
    return { id: id || null, able };
  }
  function whoPicker(c, a, label) {
    if (!a.able.length) return '<p class="warn">Every family has a task. Take one back first.</p>';
    return `<p><b>${label}</b></p><div class="chips who" role="group" aria-label="${label}">${a.able.map(f => `<button class="chip ${f.state}" data-do="dwho" data-k="who-${f.id}" data-id="${f.id}" aria-pressed="${a.id === f.id}" aria-label="${X.esc(f.name + ', ' + TRADE[f.trade] + ', ' + LEVEL[f.level])}">
      <span class="top">${ico(f.trade)}<b>${X.esc(short(f.name))}</b></span><span class="where">${f.sea ? '' : dots(f.level)}${placeWord(c, f)}</span></button>`).join('')}</div>`;
  }
  const occupants = (c, spot) => spot.families.map(i => { const f = c.fam(i); return `<div class="pick"><span><b>${X.esc(f.name)}</b> ${X.esc(atWork(c, f))}</span>${button('Take back', 'drecall', '', `aria-label="Take back ${X.esc(f.name)}"`, String(i))}</div>`; }).join('');

  function marketSheet(c) {
    const r = c.r, spot = c.kind('market'), m = D().market(r), a = actor(c, spot), f = a.id && c.fam(a.id);
    const offers = m.now.map(o => {
      const can = a.id ? D().can(r, a.id, spot.id, { deal: o.id }) : { ok: false, why: '' };
      const k = Object.keys(o.get)[0], n = o.get[k];
      // traders get more for their skill, other trades one less
      const got = !f ? n : f.trade === 'trader' ? n + f.level : Math.max(1, n - 1);
      const count = c.families.filter(x => x.job && x.job.deal === o.id).length;
      return `<div class="card offer"><p class="swap"><span>${goods(o.give)}</span><b>→</b><span>${goods({ ...o.get, [k]: got })}</span></p>
        ${got !== n ? `<p class="small">${got > n ? 'Their skill brings ' + (got - n) + ' more.' : 'Not their trade: 1 less.'}</p>` : ''}
        ${count ? `<p class="small">${plural(count, 'family', 'families')} making this trade.</p>` : ''}
        ${button('Make this trade', 'dtrade', 'main', can.ok ? `aria-label="Trade ${X.esc(words(o.give))} for ${X.esc(words({ ...o.get, [k]: got }))}"` : 'disabled', o.id)}
        ${!can.ok && can.why ? `<p class="warn">${X.esc(can.why)}</p>` : ''}</div>`;
    }).join('');
    return `${occupants(c, spot)}<p class="small">Places at the market: ${spot.here} of ${spot.room} taken.</p>${whoPicker(c, a, 'Who trades?')}<h3>Offers now</h3>${offers || '<p>No offers.</p>'}
      <h3>Offers next season</h3><ul class="later">${m.next.map(o => `<li>${goods(o.give)} <b>→</b> ${goods(o.get)}</li>`).join('')}</ul>`;
  }

  function shipSheet(c) {
    const r = c.r, spot = c.kind('ship'), a = actor(c, spot), v = c.v;
    const sea = c.families.filter(f => f.sea).map(f => `<div class="pick"><span><b>${X.esc(f.name)}</b> ${X.esc(atWork(c, f))}</span></div>`).join('');
    const pirates = c.coming.filter(x => x.id === 'pirates');
    const warn = [
      v.season === 'winter' ? 'No ship leaves in winter. Come back in spring.' : '',
      pirates.length ? `Pirates expected ${pirates[0].turnsAway ? 'in ' + SEASON[pirates[0].season].toLowerCase() : 'now'}. A family at sea cannot keep watch.` : '',
    ].filter(Boolean).map(t => `<p class="warn">${t}</p>`).join('');
    const ports = D().harbours(r, a.id).map(p => {
      const waits = p.backTurn - r.turn > p.seasons;
      const deals = p.deals.map(d => {
        const can = a.id ? D().can(r, a.id, spot.id, { to: p.id, deal: d.id }) : d;
        const give = Object.keys(d.give).length ? `<span>${goods(d.give)}</span><b>→</b>` : '<span>Only a visit</span><b>→</b>';
        const why = can.ok ? '' : can.why || d.why;
        return `<div class="deal"><p class="swap">${give}<span>${goods(d.get)}</span></p>
          ${button('Sail', 'dsail', 'main', can.ok && a.id ? `aria-label="Sail to ${X.esc(p.name)}: ${X.esc(words(d.give) || 'visit')} for ${X.esc(words(d.get))}"` : 'disabled', p.id + '|' + d.id)}
          ${why ? `<p class="warn">${X.esc(why)}</p>` : ''}</div>`;
      }).join('');
      return `<section class="card port"><h3>${X.esc(p.name)}</h3><p>${plural(p.seasons, 'season')} away. Home again in <b>${when(r, p.backTurn)}</b>.${waits ? ' The winter holds the ship longer.' : ''}</p>
        ${p.kind === 'greeks' ? '<p class="small">Each voyage pleases the Greeks (+1).</p>' : ''}${p.warn ? `<p class="warn">${X.esc(p.warn)}</p>` : ''}${deals}</section>`;
    }).join('');
    return `<p class="small">Ships free: ${Math.max(0, v.shipsFree)} of ${v.ships}. What you give is loaded now; what you get comes home with the ship.</p>${occupants(c, spot)}${sea}${warn}${whoPicker(c, a, 'Who sails?')}${ports}`;
  }

  const upkeep = b => Object.keys(b.use).length ? `Costs ${words(b.use)} each season.` : 'No cost after building.';
  function buildSheet(c) {
    const r = c.r, spot = c.kind('build'), a = actor(c, spot), list = D().plots(r);
    const rows = list.map(p => {
      const head2 = `<p class="plot">${X.esc(p.name)}</p>`;
      const making = c.families.find(f => f.job && f.job.plot === p.id);
      const b = p.building;
      let body = '';
      if (b) {
        const uses = Object.keys(b.use).length;
        const state = p.off ? 'Paused' : p.working ? 'Working' : `Stands still: no ${Object.keys(b.use).find(k => r.stock[k] < b.use[k])}`;
        const sure = X.ui.confirm === p.id;
        body = `<h3>${X.esc(b.name)}</h3><p>${X.esc(b.note)}</p><p class="small">${upkeep(b)}</p>
          <p class="state ${p.working ? 'up' : 'down'}"><b>${X.esc(state)}</b></p>
          <div class="row">${uses ? button(p.off ? 'Start it again' : 'Pause', 'dtoggle', '', `aria-pressed="${!!p.off}"`, p.id, 'toggle-' + p.id) : ''}
          ${button(sure ? 'Tap again to tear down (stability −1)' : 'Tear down', 'dtear', sure ? 'danger' : '', '', p.id)}</div>`;
      }
      const options = p.options.filter(o => !b || o.needs);
      if (making) body += `<p><b>${X.esc(atWork(c, making))}</b> (${X.esc(making.name)}). ${button('Take back', 'drecall', '', '', String(making.id))}</p>`;
      else if (options.length) {
        const open = X.ui.plot === p.id;
        body += button(open ? 'Hide the choices' : b ? 'Make it a bigger harbour' : 'Empty: choose a building', 'dplot', '', `aria-expanded="${open}"`, p.id);
        if (open) body += options.map(o => {
          const f = a.id && r.fam.find(x => x.id === a.id), price = D().raw.priceFor(f, o);
          const can = a.id ? D().can(r, a.id, spot.id, { plot: p.id, build: o.id }) : { ok: false, why: 'No family is free.' };
          return `<div class="option"><h3>${X.esc(o.name)}</h3><p>Price: ${goods(price)}</p><p>${X.esc(o.note)}</p><p class="small">${upkeep(o)}</p>
            <p class="small fact">${X.esc(o.fact)}</p>
            ${button('Build ' + X.esc(o.name.toLowerCase()), 'dbuild', 'main', can.ok ? '' : 'disabled', p.id + '|' + o.id)}
            ${can.ok ? '' : `<p class="warn">${X.esc(can.why)}</p>`}</div>`;
        }).join('');
      }
      return `<section class="card plotcard">${head2}${body}</section>`;
    }).join('');
    const who = a.able.length && list.some(p => p.id === X.ui.plot) ? whoPicker(c, a, 'Who builds?') : `<p class="small">One family can build each season. Masons build cheaper.</p>`;
    return who + rows;
  }

  function promiseSheet(c) {
    const r = c.r, list = D().promises(r);
    if (!list.length) return '<p>You have made no promises. Requests come in autumn and spring.</p>';
    return list.map(p => `<section class="card"><p class="from">${ico(POWERICON[p.from])}<b>For ${WHO[p.from]}</b></p><h3>${X.esc(p.title)}</h3>
      <p><b>${X.esc(wording(p.text))}</b></p>
      <p>Until the end of ${when(r, p.due)}: ${plural(p.seasonsLeft, 'season')} left.</p>
      ${p.ask.give || p.ask.have ? button('Deliver now', 'ddeliver', 'main', p.state === 'ready' ? '' : 'disabled', p.id) : '<p class="small">It is looked at on that day.</p>'}
      ${p.ask.give && p.state !== 'ready' ? '<p class="small">You do not have enough yet. If you have it on the day, it is taken by itself.</p>' : ''}</section>`).join('');
  }

  // --- the crew ------------------------------------------------------------------------------
  function crewState(r) {
    if (!X.ui.crew) X.ui.crew = { vets: [], n: { sailor: 1, farmer: 1, mason: 1, trader: 1 } };
    return X.ui.crew;
  }
  function crew(r) {
    const s = crewState(r), size = D().crewSize(r), total = s.vets.length + Object.values(s.n).reduce((a, b) => a + b, 0), vets = D().veterans(r);
    X.boardMap(r, false, () => ({}));
    const old = vets.length ? `<h3>Bring people from your last town</h3><p class="small">Up to ${CAT().RULES.veterans} families keep their skill.</p><div class="list">${vets.map(f => {
      const on = s.vets.includes(f.id);
      return button(`<span class="tline">${ico(f.trade)}<b>${X.esc(f.name)}</b></span><span>${TRADE[f.trade]}, ${LEVEL[f.level]}</span><span class="now">${on ? 'Coming along ✓' : 'Stays behind'}</span>`, 'dvet', 'choice', `aria-pressed="${on}" ${!on && s.vets.length >= CAT().RULES.veterans ? 'disabled' : ''}`, String(f.id));
    }).join('')}</div>` : '';
    const rows = Object.keys(TRADE).map(t => `<div class="pick trade">${ico(t, 'icon big')}<div><b>${TRADE[t]}</b><span>${TRADE_SAYS[t]}</span></div>
      <div class="step">${button('−', 'dless', '', `aria-label="One fewer ${TRADE[t]} family" ${s.n[t] ? '' : 'disabled'}`, t)}<b>${s.n[t]}</b>${button('+', 'dplus', '', `aria-label="One more ${TRADE[t]} family" ${total < size ? '' : 'disabled'}`, t)}</div></div>`).join('');
    return `<h2 tabindex="-1">Who comes ashore?</h2><p>Choose the trades of your ${size} families at ${X.esc(D().siteOf(r).name)}. Each family eats 1 food and drinks 1 water a season.</p>${old}${rows}
      <div class="bar deepbar"><div class="endrow"><p aria-live="polite"><span class="${total < size ? 'idle' : ''}">${total} of ${size} families chosen</span></p>
      <button class="main" data-do="dland" data-k="land" ${total === size ? '' : 'disabled'}>Go ashore</button></div></div>`;
  }

  // --- the season report ------------------------------------------------------------------------
  function report(r) {
    const rep = r.report, c = ctx(r);
    board(c, false);
    if (r.phase === 'turn') hud(c, {});
    const lines = rep.lines.filter(l => !/\(stability [+−]\d+\)$/.test(l.text));
    const ch = Object.entries(rep.change).filter(([k, n]) => n && k !== 'stability' && k !== 'greeks' || (k === 'greeks' && n));
    const label = { patience: 'Tyre', neighbours: 'Locals', greeks: 'Greeks', families: 'Families' };
    const next = { turn: 'Next season', fallen: 'See what happens now', reveal: 'See what really happened', over: 'See your story' }[r.phase] || 'Go on';
    const verdict = { held: ['held', 'You held'], grazed: ['grazed', 'Light damage'], hit: ['hit', 'Heavy damage'], boon: ['boon', 'Good news'], quiet: ['quiet', 'A quiet season'] }[rep.outcome];
    const end = r.phase === 'reveal' ? `<p><strong>${X.esc(D().siteOf(r).name)} is stable. You made it.</strong></p>`
      : r.how === 'recalled' ? '<p><strong>Tyre has lost patience.</strong></p>' : r.how === 'empty' && r.phase === 'fallen' ? '<p><strong>Too few families are left.</strong></p>' : '';
    const d = rep.change.stability || 0;
    const tag = d < 0 && ['quiet', 'boon', 'held'].includes(rep.outcome) ? ['grazed', 'A hard season'] : verdict;
    return `<div class="result card"><span class="tag ${tag[0]}">${tag[1]}</span><h2 tabindex="-1">${SEASON[rep.season]} ${yearAt(r, rep.turn)} is over</h2>${end}
      <ul class="lines">${lines.map(l => `<li class="${l.tone}"><i aria-hidden="true"></i><span>${l.tone === 'plain' ? '' : `<span class="sr">${l.tone === 'good' ? 'Good: ' : 'Bad: '}</span>`}${X.esc(l.text)}</span></li>`).join('') || (rep.why.length ? '' : '<li class="plain"><i></i><span>Nothing else happened.</span></li>')}</ul></div>
      <h3>Why stability changed</h3><ul class="why">${rep.why.map(([n, t]) => `<li><b class="${n < 0 ? 'down' : 'up'}">${signed(n)}</b> ${X.esc(t)}</li>`).join('')}<li class="total"><b>${d ? signed(d) : '±0'}</b> Stability, now ${r.stability} of ${c.v.goal}</li></ul>
      ${ch.length ? `<p class="small">${ch.map(([k, n]) => (label[k] || cap1(k)) + ' ' + signed(n)).join(', ')}</p>` : ''}
      ${rep.season === 'spring' ? '<p class="year">A year has passed.</p>' : ''}
      <div class="bar"><button class="main" data-do="onward" data-k="onward">${next}</button></div>`;
  }

  // --- input -------------------------------------------------------------------------------------
  const run = () => X.state().run;
  const asks = r => r.cards.length + r.joining;
  const act = next => {
    if (asks(run()) && !asks(next)) X.ui.scroll = true; // the last question is answered: back up to the map
    X.apply(next);
  };
  const forget = () => Object.assign(X.ui, { fam: null, note: null, who: null, confirm: null, spot: null });
  function open(name) {
    const a = document.activeElement;
    Object.assign(X.ui, { sheet: name, confirm: null, who: null, cell: null, opener: a && a.dataset.k ? `[data-k="${a.dataset.k}"]` : a && a.dataset.id ? `.spot[data-id="${a.dataset.id}"]` : null, focus: '.sheethead h2', scroll: 'panel' });
  }
  function close() { Object.assign(X.ui, { sheet: null, plot: null, confirm: null, who: null, focus: X.ui.opener, scroll: 'top' }); }
  /** After a task was given in a sheet: back to the season, with a word on what was done. */
  function done(famId) { close(); Object.assign(X.ui, { fam: null, note: famId, spot: null, focus: `[data-k="fam-${famId}"]` }); }

  /** A tap on a place of the map. */
  function spot(id) {
    const r = run(), c = ctx(r), s = c.spot(id);
    X.ui.note = null;
    X.ui.spot = id;
    if (s.kind === 'market' || s.kind === 'ship' || s.kind === 'build') { const who = X.ui.fam; open(s.kind === 'build' ? 'build' : s.kind); X.ui.who = who; X.ui.spot = null; return; }
    const who = X.ui.fam || D().suggest(r, id);
    if (who && D().can(r, who, id).ok) {
      const next = D().send(r, who, id);
      if (next !== r) { act(next); Object.assign(X.ui, { fam: null, note: who }); }
    } else if (X.ui.fam) { const why = D().can(r, X.ui.fam, id).why; X.ui.fam = null; X.live(why); }
  }

  const actions = {
    dcell(i) { X.ui.cell = X.ui.cell === Number(i) ? null : Number(i); },
    dbrace(s) { const [i, n] = s.split(':').map(Number); act(D().brace(run(), i, n)); },
    dsheet(name) { forget(); open(name); },
    dback() { close(); forget(); },
    dfam(id) {
      const n = Number(id);
      const on = X.ui.fam === n || X.ui.note === n;
      Object.assign(X.ui, { fam: on ? null : n, note: null, spot: null });
    },
    dclose() { forget(); },
    drecall(id) { act(D().recall(run(), Number(id))); X.ui.note = null; X.ui.fam = null; },
    dclear() { act(D().clear(run())); forget(); },
    dwho(id) { X.ui.who = Number(id); X.ui.fam = null; },
    dtrade(deal) {
      const c = ctx(run()), s = c.kind('market'), a = actor(c, s);
      act(D().send(c.r, a.id, s.id, { deal }));
      done(a.id);
    },
    dsail(key) {
      const [to, deal] = key.split('|'), c = ctx(run()), s = c.kind('ship'), a = actor(c, s);
      act(D().send(c.r, a.id, s.id, { to, deal }));
      done(a.id);
    },
    dbuild(key) {
      const [plot, build] = key.split('|'), c = ctx(run()), s = c.kind('build'), a = actor(c, s);
      act(D().send(c.r, a.id, s.id, { plot, build }));
      done(a.id);
    },
    dplot(id) { X.ui.plot = X.ui.plot === id ? null : id; X.ui.confirm = null; },
    dtoggle(id) { act(D().toggle(run(), id)); X.ui.confirm = null; },
    dtear(id) {
      if (X.ui.confirm !== id) { X.ui.confirm = id; return; }
      act(D().tear(run(), id));
      X.ui.confirm = null;
    },
    ddeliver(id) { act(D().deliver(run(), id)); },
    dyes(id) { act(D().answer(run(), id, true)); },
    dno(id) { act(D().answer(run(), id, false)); },
    djoin(trade) { act(D().join(run(), trade)); },
    dtip(id) { const s = X.state(); s.tips = [...(s.tips || []), id]; },
    dend() { const next = D().endTurn(run()); if (next !== run()) { X.state().card = true; act(next); forget(); } },
    dvet(id) {
      const s = crewState(run()), n = Number(id), i = s.vets.indexOf(n);
      const f = D().veterans(run()).find(x => x.id === n);
      // a veteran takes the place of a new family, of the same trade if there is one
      if (i < 0) {
        s.vets.push(n);
        const t = s.n[f.trade] ? f.trade : Object.keys(s.n).reduce((a, b) => s.n[b] > s.n[a] ? b : a);
        if (s.vets.length + Object.values(s.n).reduce((a, b) => a + b, 0) > D().crewSize(run()) && s.n[t]) s.n[t]--;
      } else { s.vets.splice(i, 1); s.n[f.trade]++; }
    },
    dless(t) { crewState(run()).n[t]--; },
    dplus(t) { crewState(run()).n[t]++; },
    dland() {
      const s = crewState(run());
      act(D().setCrew(run(), Object.entries(s.n).flatMap(([t, n]) => Array(n).fill(t)), s.vets));
    },
  };

  root.DeepUI = {
    init(x) { X = x; Object.assign(X.ICONS, ICONS); },
    /** A new screen: nothing stays chosen or open. */
    reset() { Object.assign(X.ui, { sheet: null, cell: null, fam: null, note: null, who: null, confirm: null, plot: null, crew: null, opener: null, spot: null }); },
    turn, crew, report, spot, actions, brings, TRADE,
  };
})(globalThis);
