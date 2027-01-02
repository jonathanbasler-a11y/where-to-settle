// Screens. All rules live in engine.js; this file only shows a run and passes on choices.
(function () {
  'use strict';
  const MAPS = globalThis.MAPS, DeepUI = globalThis.DeepUI;
  // The strategy campaign has its own rules (deep/engine.js). E is set to those of the run on the screen.
  const isDeep = run => !!(run && globalThis.PATHS[run.path || 'ages']?.deep);
  const engineOf = run => isDeep(run) ? globalThis.Deep : globalThis.Engine;
  let E = globalThis.Engine;
  const AGES = () => globalThis.AGES || [];
  const PATHS = globalThis.PATHS, linked = r => !!E.pathOf(r).linked;
  const $ = s => document.querySelector(s);
  const app = $('#app'), stage = $('#stage'), panel = $('#panel'), live = $('#live');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  const year = y => y < 0 ? -y + ' BC' : 'AD ' + y;
  const src = key => 'maps/' + key + '.jpg';

  // state.run is the game; the rest is what the screen is showing
  let state = { run: null, card: null };
  const ui = { start: true, sel: null, spot: null, build: false, today: false, screen: '', mapKey: '' };

  // where the game is kept: src/save.js
  const store = globalThis.Save.make({
    valid: s => valid(s),
    load(s) { state = restore(s); ui.start = s.run.phase === 'over'; ui.sel = null; ui.screen = ''; render(); },
    change() { if (ui.up) render(); },
  });
  const save = () => store.write(state), best = store.best;
  // tips: the hints of the strategy campaign that have been read
  const restore = s => ({ run: s.run, card: s.card || null, told: s.told, tips: s.tips });
  function valid(s) {
    const r = s && s.run;
    const age = r && r.v === 2 && Array.isArray(r.scouted) && PATHS[r.path || 'ages'] && engineOf(r).ageOf(r);
    return !!age && (!r.site || age.sites.some(x => x.id === r.site));
  }
  // --- small drawings, light from the top left --------------------------------
  const svg = (body, cls = 'icon', box = '0 0 24 24') => `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
  const ICONS = {
    families: '<circle cx="12" cy="7" r="4.5" fill="#8c1d5a"/><path d="M3.5 22c0-6 3.8-9.5 8.5-9.5s8.500 3.500 8.5 9.5z" fill="#8c1d5a"/><path d="M12 12.500c4.7 0 8.500 3.500 8.500 9.500H12z" fill="#63123f"/>',
    food: '<path d="M12 23V9" stroke="#8a6414" stroke-width="2"/><g fill="#d19a2a"><ellipse cx="12" cy="5" rx="2.6" ry="4.5"/><ellipse cx="7.500" cy="10" rx="2.4" ry="4.300" transform="rotate(-35 7.5 10)"/><ellipse cx="7.500" cy="16" rx="2.4" ry="4.300" transform="rotate(-35 7.5 16)"/></g><g fill="#a8761a"><ellipse cx="16.500" cy="10" rx="2.4" ry="4.300" transform="rotate(35 16.5 10)"/><ellipse cx="16.500" cy="16" rx="2.4" ry="4.300" transform="rotate(35 16.5 16)"/></g>',
    water: '<path d="M12 2C8 8.500 4.500 12 4.500 15.500a7.500 7.500 0 0 0 15 0C19.500 12 16 8.500 12 2z" fill="#3a8fc4"/><path d="M12 2c4 6.500 7.500 10 7.500 13.500A7.500 7.500 0 0 1 12 23z" fill="#1f6a99"/>',
    goods: '<path d="M8 2h8v3l-2 2c4 2 5 5 5 8 0 4-3 6-5 8h-4c-2-2-5-4-5-8 0-3 1-6 5-8L8 5z" fill="#c07a3e"/><path d="M12 2h4v3l-2 2c4 2 5 5 5 8 0 4-3 6-5 8h-2z" fill="#8f5527"/><path d="M5.500 13h13" stroke="#f4e3c8" stroke-width="2"/>',
    ore: '<path d="M2 19l4-9 6-4 6 3 4 10z" fill="#8d98a3"/><path d="M12 6l6 3 4 10H12z" fill="#66727e"/><path d="M6 15l3-4 3 2zM14 16l2-4 3 3z" fill="#dfe7ec"/>',
    fish: '<path d="M2 12c4-6 11-6 15 0-4 6-11 6-15 0z" fill="#5b93b5"/><path d="M2 12h15c-4 6-11 6-15 0z" fill="#3a6d8d"/><path d="M15 12l7-5v10z" fill="#3a6d8d"/><circle cx="6.500" cy="10.500" r="1.200" fill="#fff"/>',
    cart: '<path d="M2 8h16l-2 8H4z" fill="#8a5a35"/><path d="M10 8h8l-2 8h-6z" fill="#5f3b21"/><path d="M17 11h6" stroke="#5f3b21" stroke-width="2"/><circle cx="9" cy="17" r="5" fill="#d9cdb4" stroke="#4a3526" stroke-width="2"/><path d="M9 12v10M4 17h10" stroke="#4a3526" stroke-width="1.500"/>',
    timber: '<path d="M12 1l7 9h-4l5 7H4l5-7H5z" fill="#4f7a4a"/><path d="M12 1l7 9h-4l5 7h-8z" fill="#35582f"/><path d="M10 17h4v6h-4z" fill="#6b4a2c"/>',
    build: '<path d="M4 20L14 9l2 2L6 22z" fill="#8a5a35"/><path d="M9 6l5-4 8 7-3 4-4-3-2 1z" fill="#66727e"/><path d="M14 2l8 7-3 4z" fill="#4a5763"/>',
    patience: '<path d="M5 2h14v3H5zM5 19h14v3H5z" fill="#8a5a35"/><path d="M7 5h10c0 4-3 5-3 7s3 3 3 7H7c0-4 3-5 3-7S7 9 7 5z" fill="#e9dfc6"/><path d="M9 8h6l-3 4zM8 19c0-3 2-4 4-4s4 1 4 4z" fill="#d19a2a"/>',
    stability: '<path d="M2 11L12 3l10 8z" fill="#b65a36"/><path d="M4 11h16v11H4z" fill="#e9dfc6"/><path d="M12 11h8v11h-8z" fill="#c4b595"/><path d="M10 15h4v7h-4z" fill="#4a3526"/>',
    guard: '<path d="M12 2l9 3v7c0 5.500-4 9-9 11-5-2-9-5.500-9-11V5z" fill="#b3402a"/><path d="M12 2l9 3v7c0 5.500-4 9-9 11z" fill="#83291a"/>',
    shelter: '<path d="M1.500 12L12 3l10.500 9z" fill="#b3623a"/><path d="M12 3l10.500 9H12z" fill="#844526"/><path d="M4.500 12h15v10h-15z" fill="#d9cdb4"/><path d="M12 12h7.500v10H12z" fill="#b5a88c"/><path d="M10 16h4v6h-4z" fill="#4a3526"/>',
    neighbours: '<path d="M12 21C5 16 2 12.500 2 8.500A5 5 0 0 1 12 6a5 5 0 0 1 10 2.500c0 4-3 7.500-10 12.500z" fill="#2e7d6b"/><path d="M12 6a5 5 0 0 1 10 2.500c0 4-3 7.500-10 12.500z" fill="#1f5a4c"/>',
  };
  const KIND = { water: 'water', field: 'food', fish: 'fish', ore: 'ore', market: 'goods', elders: 'neighbours', watch: 'guard', ship: 'sail', build: 'build' };
  const icon = (k, cls) => svg(ICONS[k], cls);
  const SHIP = svg('<path d="M23 8v24" stroke="#4a3526" stroke-width="2.5"/><path d="M11 11c8-3 16-3 24 0-2 6-2 11 0 17-8-3-16-3-24 0 2-6 2-11 0-17z" fill="#f4f1ea"/><path d="M23 9c4 0 8 1 12 2-2 6-2 11 0 17-4-1-8-2-12-2z" fill="#d8d0bd"/><path d="M12 19c8-2.500 15-2.500 22 0" stroke="#8c1d5a" stroke-width="4" fill="none"/><path d="M2 29c4 2 8 3 21 3s18-1 21-5c-2 9-8 13-21 13S5 37 2 29z" fill="#8a5a35"/><path d="M23 32c13 0 18-1 21-5-2 9-8 13-21 13z" fill="#5f3b21"/>', 'ship', '0 0 46 46');

  // --- map in the stage ---------------------------------------------------------
  // Place the picture so it covers the stage, but keeps the points that matter in view.
  function fit() {
    const box = stage.firstElementChild;
    if (!box || !stage.clientWidth) return;
    const w = stage.clientWidth, h = stage.clientHeight, ar = Number(box.dataset.ar);
    const pts = JSON.parse(box.dataset.focus);
    const xs = pts.map(p => p[0] / 100), ys = pts.map(p => p[1] / 100);
    const fw = Math.max(...xs) - Math.min(...xs), fh = Math.max(...ys) - Math.min(...ys);
    let bw = Math.max(w, h * ar);
    if (box.dataset.zoom) bw = Math.max(Math.min(Number(box.dataset.zoom), (w - 110) / fw, (h - 100) / fh * ar), w, h * ar);
    else if (fw && !box.matches('.board')) bw = Math.min(bw, (w - 80) / fw, fh ? (h - 60) / fh * ar : bw);
    const bh = bw / ar;
    const place = (size, room, c) => size >= room ? Math.min(0, Math.max(room - size, room / 2 - c * size)) : (room - size) / 2;
    Object.assign(box.style, {
      width: bw + 'px', height: bh + 'px',
      left: place(bw, w, (Math.max(...xs) + Math.min(...xs)) / 2) + 'px',
      top: place(bh, h, (Math.max(...ys) + Math.min(...ys)) / 2) + 'px',
    });
    if (box.matches('.board')) { // keep the highest spot clear of the two bars
      const top = parseFloat(box.style.top), bars = stage.querySelector('.hud')?.offsetHeight;
      const need = (bars ? bars + 38 : 78) - Math.min(...ys) * bh; // a place may carry a badge on top
      if (need > top) box.style.top = Math.min(need, 60) + 'px';
    }
    const at = pts[0];
    box.style.transformOrigin = at[0] + '% ' + at[1] + '%';
    layoutLabels(box, stage);
  }

  // On a board every place must show its name. Each name gets a list of possible seats, on one line or two,
  // and the names are seated together, the one with the least choice first.
  function seatNames(spots, view) {
    const over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    const body = spots.map(s => s.town ? [s.x - 26, s.y - 28, s.x + 26, s.y + 37] : [s.x - 21, s.y - 21, s.x + 21, s.y + 32]);
    const taken = [...body, ...spots.filter(s => s.badge).map(s => [s.x - s.badge / 2, s.y - 35, s.x + s.badge / 2, s.y - 19])];
    const inside = r => r[0] >= view[0] && r[2] <= view[2] && r[1] >= view[1] && r[3] <= view[3];
    const names = spots.map((s, i) => {
      const seats = [], [left, top, right, low] = body[i];
      s.sizes.forEach(([w, h], lines) => {
        const mid = s.x - w / 2, y = s.y - h / 2;
        [[mid, low + 1, 'center'], [mid, top - h - 1, 'center'], [right + 2, y, 'left'], [left - 2 - w, y, 'right'],
          [right + 2, y + 13, 'left'], [left - 2 - w, y + 13, 'right'], [right + 2, y - 13, 'left'], [left - 2 - w, y - 13, 'right'],
          ...[20, -20, 27, -27].flatMap(d => [[right - 2, y + d, 'left'], [left + 2 - w, y + d, 'right'], [right - 9, y + d, 'left'], [left + 9 - w, y + d, 'right']]),
          [left, low + 1, 'left'], [right - w, low + 1, 'right'], [left, top - h - 1, 'left'], [right - w, top - h - 1, 'right'],
          [s.x - w * .8, low + 1, 'right'], [s.x - w * .2, low + 1, 'left'], [s.x - w * .8, top - h - 1, 'right'], [s.x - w * .2, top - h - 1, 'left'],
        ].forEach(([l, t, align]) => seats.push({ r: [l, t, l + w, t + h], align, lines }));
      });
      for (const c of seats) c.bad = taken.reduce((n, b) => n + over(c.r, b) * 3, 0) + (inside(c.r) ? 0 : 1e4 + 1e6 / (1 + over(c.r, view)));
      return { i, seats, free: seats.filter(c => !c.bad) };
    });
    const got = [];
    let steps = 0;
    const seat = left => {
      if (!left.length) return true;
      if (++steps > 4000) return false;
      const open = left.map(n => ({ n, free: n.free.filter(c => !got.some(g => g && over(c.r, g.r))) })).sort((a, b) => a.free.length - b.free.length)[0];
      for (const c of open.free) {
        got[open.n.i] = c;
        if (seat(left.filter(n => n !== open.n))) return true;
        got[open.n.i] = null;
      }
      return false;
    };
    if (seat(names)) return got;
    // no perfect answer: show every name anyway, where it covers the least
    got.length = 0;
    for (let round = 0; round < 8; round++) for (const n of names) {
      const cost = c => c.bad + got.reduce((m, g, k) => m + (g && k !== n.i ? over(c.r, g.r) * 4 : 0), 0);
      got[n.i] = n.seats.reduce((a, b) => cost(b) < cost(a) ? b : a);
    }
    return got;
  }

  // Put every label beside its point, on the first side where it hits nothing.
  function layoutLabels(box, frame) {
    const fr = frame.getBoundingClientRect(), br = box.getBoundingClientRect();
    const scale = br.width / box.offsetWidth || 1;
    const items = [...box.querySelectorAll('[data-x]')];
    const at = el => [el.dataset.x / 100 * box.offsetWidth, el.dataset.y / 100 * box.offsetHeight];
    // visible part of the box, in box pixels
    const view = [(fr.left - br.left) / scale + 4, (fr.top - br.top) / scale + 4, (fr.right - br.left) / scale - 4, (fr.bottom - br.top) / scale - (frame === stage ? 20 : 4)];
    const taken = [], hud = frame.querySelector('.hud');
    if (hud) view[1] += hud.offsetHeight + 4;
    for (const el of items) {
      const [x, y] = at(el);
      if (el.matches('.spot')) taken.push([x - 21, y - 21, x + 21, y + 32]);
      else if (el.matches('.pin')) taken.push([x - 13, y - 13, x + 13, y + 13]);
      else if (el.matches('.mark')) taken.push([x - 6, y - 6, x + 6, y + 6]);
      else if (el.matches('.ship')) taken.push([x - 23, y - 30, x + 23, y + 14]);
    }
    const board = items.filter(el => el.matches('.spot'));
    if (board.length) {
      const wide = (lab, w) => { lab.style.width = w ? w + 'px' : ''; lab.style.whiteSpace = w ? 'normal' : ''; return [lab.offsetWidth, lab.offsetHeight]; };
      const spots = board.map(el => {
        const lab = el.querySelector('.lab'), [x, y] = at(el), one = wide(lab, 0), words = lab.textContent.split(' ');
        // two lines: as narrow as the best place to break the name allows
        const cut = words.slice(1).map((_, i) => Math.max(words.slice(0, i + 1).join(' ').length, words.slice(i + 1).join(' ').length));
        const two = cut.length ? Math.ceil(one[0] * Math.min(...cut) / lab.textContent.length) + 5 : 0;
        return { el, lab, x, y, two, town: el.matches('.town'), badge: el.querySelector('.badge')?.offsetWidth, sizes: two ? [one, wide(lab, two)] : [one] };
      });
      seatNames(spots, view).forEach((c, i) => {
        const s = spots[i];
        wide(s.lab, c.lines ? s.two : 0);
        Object.assign(s.lab.style, { textAlign: c.align, left: c.r[0] - s.x + 22 + 'px', top: c.r[1] - s.y + 22 + 'px' });
      });
      return;
    }
    const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    for (const el of items) {
      const lab = el.matches('.lab') ? el : el.querySelector('.lab');
      if (!lab) continue;
      lab.style.display = '';
      const small = lab.querySelector('small');
      if (small) small.style.display = '';
      if (el.matches('.net') && (at(el)[0] < view[0] || at(el)[0] > view[2] || at(el)[1] > view[3])) { lab.style.display = 'none'; continue; }
      const [x, y] = at(el), gap = el.matches('.spot') ? 23 : el.matches('.pin') ? 15 : el.matches('.mark') ? 9 : 8;
      const prefer = el.dataset.side || (el.matches('.spot') ? 'bottom' : x > box.offsetWidth * 0.68 ? 'left' : 'right');
      let spot = null, first = null;
      for (const pass of [0, 1]) {
        if (pass && small) small.style.display = 'none';
        const w = lab.offsetWidth, h = lab.offsetHeight;
        const sides = {
          right: [x + gap, y - h / 2], left: [x - gap - w, y - h / 2], top: [x - w / 2, y - gap - h], bottom: [x - w / 2, y + gap + (el.matches('.spot') ? 11 : 0)],
          ne: [x + 8, y - h - 6], se: [x + 8, y + 8], nw: [x - w - 8, y - h - 6], sw: [x - w - 8, y + 8], above: [x - w * .34, y - gap - h],
        };
        for (const side of [prefer, ...Object.keys(sides)]) {
          let [l, t] = sides[side];
          // points outside the picture (a sea label) are pulled back inside
          if (y > view[3]) t = view[3] - h;
          if (x > view[2]) l = view[2] - w;
          const r = [l, t, l + w, t + h];
          first = first || r;
          if (r[0] >= view[0] && r[2] <= view[2] && r[1] >= view[1] && r[3] <= view[3] && !taken.some(o => hits(r, o))) { spot = r; break; }
        }
        if (spot || !small) break;
      }
      if (!spot) {
        if (el.matches('.place, .spot')) { lab.style.display = 'none'; continue; }
        if (small) small.style.display = '';
        const w = lab.offsetWidth, h = lab.offsetHeight;
        const l = Math.max(view[0], Math.min(view[2] - w, first[0])), t = Math.max(view[1], Math.min(view[3] - h, first[1]));
        spot = [l, t, l + w, t + h];
      }
      taken.push(spot);
      // a lab inside a pin is positioned relative to the 44px button
      const ox = el === lab ? 0 : x - 22, oy = el === lab ? 0 : y - 22;
      lab.style.left = spot[0] - ox + 'px';
      lab.style.top = spot[1] - oy + 'px';
    }
  }

  /** zoom: how many pixels wide the picture may become to fill the stage with the focus points. */
  function setMap(key, html, focus, ar, cls, zoom) {
    const id = key + '|' + html;
    if (ui.mapKey === id) return false;
    const fresh = ui.mapKey.split('|')[0] !== key;
    ui.mapKey = id;
    stage.innerHTML = `<div class="mapbox ${cls === 'board' ? cls : cls ? (fresh ? 'close arrive' : 'close') : ''}" data-ar="${ar}" ${zoom ? `data-zoom="${zoom}"` : ''} data-focus="${esc(JSON.stringify(focus))}"><img class="pic" src="${src(key)}" alt="">${html}</div>`;
    fit();
    return true;
  }

  const pt = (map, name) => (MAPS[map] && MAPS[map].pts[name]) || [50, 50];
  const xy = p => `style="left:${p[0]}%;top:${p[1]}%" data-x="${p[0]}" data-y="${p[1]}"`;
  const pinLabel = s => `<span class="lab"><b>${esc(s.name)}</b><small>${esc(s.today.split(',')[0])}</small></span>`;

  function overviewMap(age, run) {
    const camp = run.phase === 'camp', still = run.phase === 'mission';
    const pins = age.sites.map(s => {
      const fell = camp && run.fell.includes(s.id);
      const seen = E.known(run, s.id);
      return `<button class="pin${fell ? ' fell' : seen ? ' known' : ''}" ${xy(pt(age.map, s.id))} data-do="pin" data-id="${esc(s.id)}" aria-pressed="false" ${fell || still ? 'disabled' : ''} aria-label="${esc(s.name + ', today ' + s.today + (fell ? ', this town fell' : seen ? ', scouted' : ''))}"><i></i>${pinLabel(s)}</button>`;
    }).join('');
    const places = (age.labels || []).map(l => {
      const p = pt(age.map, l.at);
      return (l.dot ? `<span class="mark" ${xy(p)}></span>` : '') +
        `<span class="lab place${l.sea ? ' sea' : ''}" data-x="${p[0]}" data-y="${p[1]}" data-side="${esc(l.side || 'right')}"><b>${esc(l.name)}</b>${l.sub ? `<small>${esc(l.sub)}</small>` : ''}</span>`;
    }).join('');
    const sp = pt(age.map, age.ship);
    const boat = SHIP.replace('<svg class="ship"', `<svg class="ship" style="left:${sp[0]}%;top:${sp[1]}%" data-x="${sp[0]}" data-y="${sp[1]}"`);
    setMap(age.map, boat + places + pins, [...age.sites.map(s => pt(age.map, s.id)), sp], 10 / 9);
  }

  // The board: every spot is a button, with one figure for each family it has room for.
  const figure = on => `<svg class="fig${on ? ' on' : ''}" viewBox="0 0 12 14" aria-hidden="true"><circle cx="6" cy="3.6" r="2.900"/><path d="M.8 13.500C.8 9.500 3 7.400 6 7.400s5.200 2.100 5.200 6.100z"/></svg>`;
  const TOWN = [
    '<path d="M4 38L15 15l11 23z" fill="#e9dfc6"/><path d="M15 15l11 23H15z" fill="#c4b595"/><path d="M24 40l9-19 10 19z" fill="#d9cdb4"/><path d="M33 21l10 19H33z" fill="#a89a7c"/>',
    '<path d="M4 24h16v14H4z" fill="#f3ead6"/><path d="M13 24h7v14h-7z" fill="#c4b595"/><path d="M1 25l6-10h10l6 10z" fill="#b65a36"/><path d="M17 15l6 10H12z" fill="#823a20"/><path d="M26 28h15v12H26z" fill="#f3ead6"/><path d="M34 28h7v12h-7z" fill="#c4b595"/><path d="M23 29l6-10h9l6 10z" fill="#b65a36"/><path d="M38 19l6 10H33z" fill="#823a20"/>',
    '<path d="M17 8h13v20H17z" fill="#f3ead6"/><path d="M24 8h6v20h-6z" fill="#c4b595"/><path d="M14 10l9.500-8L33 10z" fill="#b65a36"/><path d="M4 18h13v14H4zM30 18h13v14H30z" fill="#f3ead6"/><path d="M1 19l5-8h9l5 8zM27 19l5-8h9l5 8z" fill="#a14e2d"/><path d="M1 28h5v-3h5v3h5v-3h5v3h5v-3h5v3h5v-3h5v3h5v14H1z" fill="#d9cdb4"/><path d="M19 42v-7a4.500 4.500 0 0 1 9 0v7z" fill="#4a3526"/>',
  ];
  /** extra: what a mode adds to a place: {badge, shut, say}. */
  function boardMap(run, active, extra) {
    const site = E.siteOf(run), list = E.spots(run), v = E.view(run);
    const html = list.map(p => {
      const town = p.kind === 'build', stage3 = Math.min(2, Math.floor(v.stability / v.goal * 3));
      const more = extra ? extra(p) : {};
      const say = more.say || `${p.name}, ${p.here} of ${p.room} places taken` + (p.open.ok || p.here >= p.room ? '' : ', ' + p.open.why);
      const shut = extra ? more.shut : !p.open.ok && !p.here && v.idle > 0;
      return `<button class="pin spot${town ? ' town' : ''}${shut ? ' shut' : ''}" ${xy(pt(site.board, p.id))} data-do="spot" data-id="${esc(p.id)}" aria-pressed="false" ${active ? '' : 'disabled'} aria-label="${esc(say)}">
        <span class="tok">${town ? svg(TOWN[stage3], 'icon', '0 0 46 46') : icon(p.icon || KIND[p.kind])}</span>
        <span class="figs">${Array.from({ length: p.room }, (_, i) => figure(i < p.here)).join('')}</span>
        ${more.badge ? `<span class="badge">${esc(more.badge)}</span>` : ''}
        <span class="lab">${esc(p.name)}</span></button>`;
    }).join('');
    setMap(site.board, html, list.map(p => pt(site.board, p.id)), 6 / 5, 'board');
    stage.querySelector('.hud')?.remove();
  }

  function boardHud(html, cls = '') {
    const el = document.createElement('div');
    el.className = 'hud ' + cls;
    el.innerHTML = html;
    stage.append(el);
  }

  // Two bars race each other: stability and the patience of whoever sent you.
  function hud(run, out) {
    const v = E.view(run), d = out ? out.change.stability || 0 : 0, pd = out ? out.change.patience || 0 : 0;
    const bar = (name, k, now, max, change, text) => {
      const low = Math.max(0, Math.min(now, now + change)), high = Math.min(max, Math.max(now, now + change));
      return `<div class="meter ${k}">${icon(k)}<span>${name}</span><b>${text}</b><div class="track"><i style="width:${low / max * 100}%"></i><i class="${change < 0 ? 'loss' : 'gain'}" style="width:${(high - low) / max * 100}%"></i></div></div>`;
    };
    boardHud(run.mode === 'camp'
      ? bar('Hold out', 'stability', v.turn - 1, v.campTurns, 1, `turn ${v.turn} of ${v.campTurns}`)
      : bar('Stability', 'stability', v.stability, v.goal, d, `${v.stability} of ${v.goal}`) + bar(esc(E.ageOf(run).sponsor) + '’s patience', 'patience', v.patience, v.patienceMax, pd, v.patience));
  }

  function posterMap(age) {
    setMap(age.map, '', [[45, 55]], 10 / 9);
  }

  // --- screens ---------------------------------------------------------------
  const btn = (label, action, cls = 'main', extra = '') => `<button class="${cls}" data-do="${action}" data-k="${action}" ${extra}>${label}</button>`;

  // the strategy campaign comes first, and beside it the older one needs to say that it is the easy one
  const LABELS = { phoenicia: { name: 'The Phoenicians: easy', kind: 'Easy campaign' } };
  const pathName = run => (LABELS[run.path] || E.pathOf(run)).name;
  const ways = () => Object.entries(PATHS).sort((a, b) => !!b[1].deep - !!a[1].deep);
  function startScreen() {
    const run = state.run, saved = !!run && run.phase !== 'over', wait = !saved && store.where === 'looking';
    posterMap(AGES()[0]);
    const choice = ([id, p]) => {
      const b = best(id, 0);
      const label = { ...p, ...LABELS[id] };
      return `<button class="choice" data-do="new" data-k="new-${id}" data-id="${id}" ${wait ? 'disabled' : ''}><span class="kind">${esc(label.kind)}</span><b>${esc(label.name)}</b><span>${esc(p.line)}</span>${b ? `<span class="terms">Best score ${b}</span>` : ''}</button>`;
    };
    return `<h1 tabindex="-1">Where to Settle</h1>
      <p>Lead a few families to real coasts of the past. Choose where to settle, and make each town stable before your sponsor loses patience.</p>
      ${saved ? btn(`Continue: ${esc(pathName(run))}, ${esc(chapterName(run))}`, 'continue') + '<h3>Or start a new journey</h3><p class="small">It replaces the one you are in.</p>' : ''}
      ${wait ? '<p><strong>Looking for your saved game…</strong></p>' : ''}
      <div class="list">${ways().map(choice).join('')}</div>
      <details><summary>How to play</summary><ul>
        <li>Pick a mission: safe or bold.</li>
        <li>Choose one of four real towns. Two scouting trips show you what two of them offer.</li>
        <li>Each turn, tap places on the map to send your families there. Tap a full place to take them back. Every family needs 1 food and 1 water.</li>
        <li>Watch the coming threat. Reach its strength and you hold.</li>
        <li>Stability grows when everyone is fed, threats are held, you build, and the neighbours are friends.</li>
        <li>Patience drops every turn. Shipping goods wins some back.</li>
        <li>In the campaign, every town you settle sends something to the next ones, as long as you stay in touch.</li>
      </ul><p><b>The deep campaign</b> has seasons instead of turns. Your families have trades, ships carry goods to other harbours, and Tyre, the locals and the Greeks all ask for things. Plan several seasons ahead.</p></details>
      <div class="row"><claude-share></claude-share><claude-comment></claude-comment></div>
      <p class="small">${KEPT[store.where]} Idea from the map puzzles by Tomas Pueyo. Relief maps drawn for this game.</p>`;
  }
  const KEPT = { account: 'Your game is saved in your Claude account.', device: 'Your game is saved on this device.', looking: '', nowhere: 'This browser does not let the game save. Keep the page open.' };
  function foot() {
    return `<div class="foot"><span>${KEPT[store.where]}</span>${btn('Menu', 'home', '')}</div>`;
  }
  function another() {
    const o = store.other;
    return o ? `<div class="card other"><p><strong>There is another game in your account:</strong> ${esc(pathName(o.run))}, ${esc(chapterName(o.run))}.</p><div class="row">${btn('Go on with that one', 'other', '')}${btn('Keep this one', 'keep', '')}</div></div>` : '';
  }

  ICONS.sail = '<path d="M12 2v17" stroke="#4a3526" stroke-width="2"/><path d="M13 3c6 4 8 9 8 13h-8z" fill="#8c1d5a"/><path d="M11 6c-4 3-6 7-7 10h7z" fill="#c9bc9f"/><path d="M2 18h20c-2 4-5 5-10 5S4 22 2 18z" fill="#8a5a35"/>';
  function tripLine(run) {
    const n = E.trips(run);
    const sails = Array.from({ length: E.TRIPS }, (_, i) => icon('sail', i < n ? 'icon' : 'icon spent')).join('');
    return `<p class="trips">${sails}<span>${n ? n + ' scouting trip' + (n > 1 ? 's' : '') + ' left' : 'No scouting trips left'}</span></p>`;
  }

  // the ship sails to the town and home again
  function sail(id) {
    const ship = stage.querySelector('.ship'), pin = stage.querySelector(`.pin[data-id="${CSS.escape(id)}"]`);
    if (!ship || !pin || !ship.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = ship.parentElement;
    const to = `${(pin.dataset.x - ship.dataset.x) / 100 * box.offsetWidth}px ${(pin.dataset.y - ship.dataset.y) / 100 * box.offsetHeight + 12}px`;
    ship.animate([{ translate: '0 0' }, { translate: to, offset: 0.45 }, { translate: to, offset: 0.6 }, { translate: '0 0' }], { duration: 2400, easing: 'ease-in-out' });
  }

  const NAMES = { food: 'food', water: 'water', goods: 'goods', neighbours: 'goodwill', guard: 'guard', shelter: 'shelter', patience: 'patience', stability: 'stability', families: 'family' };
  const signed = n => (n > 0 ? '+' : '−') + Math.abs(n);
  const gainText = g => Object.entries(g).map(([k, n]) => signed(n) + ' ' + NAMES[k]).join(', ');
  const level = (n, word) => `<span class="lev" role="img" aria-label="${word} ${n} of 3">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;

  // Where the settlers come from and how they travel, told once per age.
  const untold = run => state.told !== run.seed + ':' + run.age && !run.retryUsed;
  const chapterName = run => linked(run) ? `chapter ${run.age + 1} of ${E.pathOf(run).chapters.length}` : `age ${run.age + 1} of ${E.pathOf(run).chapters.length}`;
  const when = run => `<p class="when">${linked(run) ? cap1(chapterName(run)) + ', ' : ''}${year(E.ageOf(run).years.from)}</p>`;

  // The campaign's map: home, the towns that stayed, and the sea roads between them.
  function networkMap(run, done) {
    const P = E.pathOf(run), net = run.net, first = !run.age && !done, key = first ? 'sea_tyre' : P.map, M = MAPS[key];
    const upto = done ? run.history.length : run.age + 1, leg = i => M.lines['leg' + i].map(q => [q[0] * 12, q[1] * 9]);
    const road = (d, now) => `<path d="${d}" stroke="#06131d" stroke-opacity=".6" stroke-width="${now ? 8 : 6}"/><path d="${d}" stroke="${now ? '#fff' : '#ffc48a'}" stroke-width="${now ? 4 : 2.5}"/>`;
    let roads = '';
    for (let i = 1; i <= upto; i++) roads += road(smooth(leg(i)), i === upto && !done);
    const spot = (p, cls, name, sub, side) => `<span class="mark ${cls}" ${xy(p)}></span><span class="lab net" data-x="${p[0]}" data-y="${p[1]}" data-side="${side}"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
    const end = M.lines['leg' + upto].at(-1), goal = [Number(end[0]), Number(end[1])];
    const html = `<svg class="roads" viewBox="0 0 1200 900" preserveAspectRatio="none" aria-hidden="true">${roads}</svg>` +
      (done ? '' : spot(goal, 'goal', E.ageOf(run).title, 'where you sail now', upto === 3 ? 'nw' : upto === 4 ? 'above' : 'ne')) +
      net.map(t => spot(M.pts[t.site], t.linked ? '' : 'cut', t.name, t.linked ? '' : 'went its own way', t.age === 'africa' ? 'bottom' : 'top')).join('') +
      spot(M.pts.tyre, '', 'Tyre', run.age || done ? '' : 'your home', 'bottom');
    // the newest leg close up; the last voyage and the ending show the whole sea
    const all = done || !E.ahead(run), focus = first ? Object.values(M.pts) : [...M.lines['leg' + upto], ...(all ? [M.pts.tyre] : [])];
    setMap(key, html, focus, 4 / 3, '', 1700);
  }
  const gifts = run => E.links(run).filter(t => t.gift);
  function giftList(run) {
    const list = gifts(run);
    return list.length ? `<div class="gifts"><h3>${isDeep(run) ? 'Towns you can trade with' : 'Help from your towns'}</h3><ul>${list.map(t => `<li><b>${esc(t.name)}</b>: ${esc(t.gift.name)}. ${esc(t.gift.note)}.</li>`).join('')}</ul></div>` : '';
  }

  function introScreen(run) {
    const age = E.ageOf(run), I = age.intro;
    if (linked(run)) {
      networkMap(run);
      return `${when(run)}<h2 tabindex="-1">${esc(I.title)}</h2>${I.text.map(t => `<p>${esc(t)}</p>`).join('')}${btn('Set sail', 'told')}${run.age ? giftList(run) : `<p class="small">${esc(E.pathOf(run).note)}</p>`}`;
    }
    const M = MAPS[I.map], line = (pts, dash) => {
      const p = pts.map(q => [q[0] * 12, q[1] * 9]), d = smooth(p);
      return `<path d="${d}" fill="none" stroke="#06131d" stroke-opacity=".55" stroke-width="13" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-dasharray="${dash}"/>`;
    };
    const html = `<svg viewBox="0 0 1200 900" preserveAspectRatio="none" aria-hidden="true">${line(M.lines.route, 'none')}${M.lines.on ? line(M.lines.on, '4 22') : ''}</svg>` +
      I.marks.map(m => `<span class="mark${m.at === 'goal' ? ' goal' : ''}" ${xy(M.pts[m.at])}></span><span class="lab" data-x="${M.pts[m.at][0]}" data-y="${M.pts[m.at][1]}" data-side="top"><b>${esc(m.name)}</b><small>${esc(m.sub)}</small></span>`).join('');
    setMap(I.map, html, [...Object.values(M.pts), ...M.lines.route], 4 / 3);
    return `<p class="when">${year(age.years.from)}</p><h2 tabindex="-1">${esc(I.title)}</h2>${I.text.map(t => `<p>${esc(t)}</p>`).join('')}${btn('Set sail', 'told')}`;
  }

  function missionScreen(run) {
    if (untold(run)) return introScreen(run);
    const age = E.ageOf(run);
    overviewMap(age, run);
    const list = E.offers(run);
    return `${linked(run) ? when(run) : ''}<h2 tabindex="-1">${esc(age.title)}</h2>
      <p>${esc(age.brief)}</p>
      ${giftList(run)}
      <h3>Choose your mission</h3>
      <div class="list">${list.map((m, i) => `<button class="choice" data-do="mission" data-k="m-${esc(m.id)}" data-id="${esc(m.id)}">
        <span class="kind">${list.length < 2 ? 'The only offer' : i ? 'Bold' : 'Safe'} ${level(m.tier, 'Difficulty')}</span><b>${esc(m.name)}</b><span>${esc(m.text)}</span>
        <span class="terms">${icon('patience')} ${isDeep(run) ? 'Tyre’s patience' : 'Patience'} ${m.patience}<br>${icon('guard')} ${m.threat < 0 ? 'Weaker threats' : m.threat ? 'Stronger threats' : 'Normal threats'}${isDeep(run) ? '' : `, seen ${m.lead > 1 ? m.lead + ' turns' : '1 turn'} ahead`}<br>${icon('stability')} Reward: ${m.reward} lesson${m.reward > 1 ? 's' : ''}, ${70 + (m.tier - 1) * 50} points or more</span></button>`).join('')}</div>
      ${run.standing > 1 ? '<p class="small">You did well, so bolder missions are open to you.</p>' : ''}`;
  }

  function chooseScreen(run) {
    const age = E.ageOf(run), camp = run.phase === 'camp';
    overviewMap(age, run);
    const s = age.sites.find(x => x.id === ui.sel);
    const deep = isDeep(run), trade = s && deep ? tradeOf(age.id, s.id) : null;
    const yields = p => !deep ? (p.room > 1 ? p.room + ' families, each ' : '1 family, ') + gainText(p.gives) + (p.friendly ? `. Needs goodwill ${p.friendly}` : '')
      : plural(p.room, 'family', 'families') + ': ' + deepGives(age.id, s.id, p) + (p.friendly && (p.kind === 'field' || p.kind === 'water') ? `. Needs locals ${p.friendly}` : '');
    const perk = p => p.kind === 'build' || p.kind === 'ship' ? '' : `<li>${icon(p.icon || KIND[p.kind])}<span><b>${esc(p.name)}</b>${esc(yields(p))}</span></li>`;
    const card = s ? `<article class="card" aria-live="polite">
        <div><h3>${esc(s.name)}</h3><p class="today">Today ${esc(s.today)}</p></div>
        <p>${esc(s.line)}</p>
        ${!deep && linked(run) && !camp && s.gift && E.ahead(run) ? `<p class="gift">If it holds, it helps your later towns. <b>${esc(s.gift.name)}:</b> ${esc(s.gift.note)}.</p>` : ''}
        ${trade && E.ahead(run) ? `<p class="gift">If it holds, your later towns can trade with it. <b>${esc(trade.name)}:</b> ${esc(trade.gives)} for ${esc(trade.wants)}.</p>` : ''}
        ${E.known(run, s.id) ? `<div class="views">${s.views.map(v => `<p><b>${esc(age.advisors[v.who].name)}, ${esc(age.advisors[v.who].role)}</b>“${esc(v.says)}”</p>`).join('')}</div>
        <p class="hardness"><strong>Hard to hold</strong> ${level(s.hard, 'Difficulty')}</p>
        <p><strong>Likely trouble:</strong> ${esc(E.likely(run, s.id).join(', '))}</p>
        ${btn('Settle here', 'settle')}
        <ul class="perks">${s.spots.map(perk).join('')}</ul>` : `<p class="small">Not scouted. Judge it from the map.</p>
        <div class="row">${btn('Scout', 'scout', '', E.trips(run) ? '' : 'disabled')}${btn('Settle here', 'settle')}</div>`}
      </article>` : '<p><strong>Tap a town on the map to compare them.</strong></p>';
    const intro = camp
      ? `<p>Three families got away. Keep an emergency settlement alive for ${E.CAMP_TURNS} turns with only food, water and a watch. Crossed out towns are gone.</p>`
      : `<p class="small">Mission: ${esc(E.missionOf(run).name)}. ${esc(age.who)}, around ${year(age.years.from)}.</p>`;
    return `<h2 tabindex="-1">${camp ? 'Find shelter' : 'Where will you settle?'}</h2>
      ${tripLine(run)}${s ? card + intro : intro + card}`;
  }

  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const siteData = (ageId, site) => globalThis.DEEP_DATA?.chapters[ageId]?.sites[site] || {};
  const tradeOf = (ageId, site) => siteData(ageId, site).trade;
  const ORE = { cyprus: 'copper', gadir: 'silver' };
  /** What a place offers in the strategy campaign, in words. */
  function deepGives(ageId, site, p) {
    const ore = (siteData(ageId, site).ware || {})[p.id] || ORE[ageId] || 'timber';
    return { water: 'water', field: 'grain in spring, wood other times', fish: 'fish', ore, market: 'trade goods', elders: 'win over the locals', watch: 'guard and shelter' }[p.kind] || '';
  }

  function helpLine(run, test, word) {
    const list = E.helps(run, test).slice(0, 4).map(h => `${esc(h.name)} +${h.add}${h.cost ? ` (${h.cost} goods)` : h.left > 1 ? ` per family, room for ${h.left}` : ''}`);
    return list.length ? `<p class="next"><b>${word}:</b> ${list.join(' · ')}</p>` : '';
  }
  function threatBox(run, out) {
    const [t, next] = E.forecast(run);
    let h = `<section class="threat" aria-label="What is coming"><h3>${esc(t.name)}</h3><p>${esc(t.warn)}</p>`;
    if (t.boon) h += `<p class="verdict">Good news: ${esc(gainText(t.gives))}</p>`;
    else {
      const end = { held: t.pays ? 'you can pay' : 'you will hold', grazed: '1 short, light damage', hit: out.short + (t.pays ? ' short, and Tyre will be furious' : ' short, heavy damage') }[out.outcome];
      h += `<p class="verdict${out.outcome === 'held' ? '' : ' bad'}">Needs ${t.power} ${NAMES[t.tests]}. You have ${out.resist}: ${end}</p>`;
    }
    if (!t.boon && out.outcome !== 'held') h += helpLine(run, t.tests, 'What helps');
    if (next) h += `<p class="next">Next turn: ${esc(next.name)}${next.boon ? '' : ', needs ' + next.power + ' ' + NAMES[next.tests]}</p>`;
    const o = E.omen(run);
    if (o) h += `<p class="omen">In ${o.turnsAway} turns: ${esc(o.name)}. Needs ${o.power} ${NAMES[o.tests]}.</p>`;
    return h + '</section>';
  }

  function statList(v, out) {
    const then = k => v[k] + (out.change[k] || 0);
    const rows = [['food', out.noFood], ['water', out.noWater], ['goods'], ['neighbours', then('neighbours') <= 1], ['guard'], ['shelter']];
    return `<ul class="stats">${rows.map(([k, low]) => {
      const moves = ['food', 'water', 'goods', 'neighbours'].includes(k), d = moves ? then(k) - v[k] : 0;
      const after = low && moves && k !== 'neighbours' ? `<span class="down">${low} short</span>` : d ? `<span class="${d < 0 ? 'down' : 'up'}">→ ${then(k)}</span>` : '';
      return `<li class="${low ? 'low' : ''}" data-stat="${k}">${icon(k)}<span>${cap1(NAMES[k])}</span><b>${v[k]}</b>${after}</li>`;
    }).join('')}</ul>`;
  }

  function spotCard(run) {
    const p = ui.spot && E.spots(run).find(x => x.id === ui.spot);
    if (!p) return `<p class="pick hint">Tap a place on the map to send a family. Tap it again when it is full to take them back.</p>`;
    const age = E.ageOf(run), plan = run.plan.map(id => age.works.find(w => w.id === id).name).join(', ');
    const what = p.kind === 'build' ? (plan ? 'Building: ' + plan : 'One family can build here each turn.')
      : p.kind === 'ship' ? `Costs ${E.RULES.send} goods, ${signed(p.gives.patience)} patience`
      : `Each family ${gainText(p.gives)}`;
    const why = !p.open.ok && !p.here ? p.open.why : '';
    const back = p.here && !p.open.ok ? 'Tap the place again to take them back.' : '';
    return `<div class="pick"><div><b>${esc(p.name)}</b><span>${esc(why || what)}</span>${back ? `<span class="back">${back}</span>` : ''}</div>
      <div class="step">${btn('−', 'less', '', `aria-label="Take a family away" ${p.here ? '' : 'disabled'}`)}<b>${p.here}</b>${btn('+', 'more', '', `aria-label="Send a family" ${p.open.ok ? '' : 'disabled'}`)}</div></div>`;
  }

  function turnHead(run, v) {
    return `<div class="head"><h2 tabindex="-1">${esc(E.siteOf(run).name)}</h2><p class="small">${year(v.year)}, turn ${v.turn}</p></div>`;
  }

  function dilemmaBody(run) {
    const d = E.dilemmaOf(run), t = d.town;
    const option = k => `<button class="choice" data-do="decide" data-k="d-${k}" data-id="${k}" ${E.canDecide(run, k) ? '' : 'disabled'}><b>${esc(d[k].label)}</b><span>${esc(k === 'c' ? `${t.name} goes its own way. You lose: ${t.gift.note.charAt(0).toLowerCase() + t.gift.note.slice(1)}` : gainText(d[k].gives))}</span></button>`;
    return `<section class="card dilemma">${t ? '<span class="tag call">A call for help</span>' : ''}<h3>${esc(d.title)}</h3><p>${esc(d.text)}</p>
      <div class="two">${['a', 'b'].map(option).join('')}</div>${t ? option('c') : ''}
      <p class="small">${esc(d.fact)}</p></section>`;
  }

  function turnScreen(run) {
    const v = E.view(run), ask = !!run.dilemma, out = E.outlook(run);
    boardMap(run, !ask);
    hud(run, out);
    if (ask) return turnHead(run, v) + dilemmaBody(run);
    if (ui.build) {
      const [t, soon] = E.forecast(run), now = new Set([t, soon, E.omen(run)].filter(x => x && !x.boon).flatMap(x => E.helps(run, x.tests).filter(h => h.cost).map(h => h.id)));
      return `<div class="row between"><h3>Build with ${v.spare} goods</h3>${btn('Back', 'closebuild', '')}</div>
        <div class="list">${E.works(run).map(w => `<button class="choice work" data-do="work" data-k="w-${esc(w.id)}" data-id="${esc(w.id)}" ${E.can(run, 'build', w.id).ok ? '' : 'disabled'}><span><b>${esc(w.name)}</b><span>${esc(w.note)}</span>${now.has(w.id) ? '<span class="now">Helps against what is coming</span>' : ''}</span><span>${w.built ? 'Built' : w.cost + ' goods'}</span></button>`).join('')}</div>`;
    }
    const figs = Array.from({ length: v.families }, (_, i) => figure(i < v.idle)).join('');
    const d = out.change.stability || 0;
    const sum = run.mode === 'camp' ? '' : `<p class="sum"><b>Stability ${d ? signed(d) : '±0'}</b> ${out.why.map(([n, t]) => `<span class="${n < 0 ? 'down' : 'up'}">${esc(t)}</span>`).join(' ')}</p>`;
    return `${turnHead(run, v)}${threatBox(run, out)}${statList(v, out)}${spotCard(run)}${sum}
      ${out.lost ? `<p class="warn">You will lose ${out.lost} ${out.lost > 1 ? 'families' : 'family'} this turn.</p>` : ''}
      <div class="bar"><div class="figs" role="img" aria-label="${v.idle} of ${v.families} families free">${figs}<span>${v.idle ? v.idle + ' free' : 'All busy'}</span></div>
      ${btn('Take all back', 'clear', '', Object.keys(run.place).length ? '' : 'disabled')}${btn('End turn', 'end')}</div>`;
  }

  function resultScreen(run) {
    const rep = run.report, age = E.ageOf(run), th = age.threats[rep.id];
    boardMap(run, false);
    if (run.phase === 'turn') hud(run, null);
    const tag = { held: th.pays ? 'Paid' : 'You held', grazed: th.pays ? 'Nearly paid' : 'Light damage', hit: th.pays ? 'Not paid' : 'Heavy damage', boon: 'Good news' }[rep.outcome];
    const text = rep.outcome === 'hit' ? th.fail : rep.outcome === 'grazed' ? 'You were one short, so the damage stays small.' : th.held;
    const c = rep.change, show = ['food', 'water', 'goods', 'neighbours', 'patience'].filter(k => c[k]);
    const notes = [
      rep.built.length ? 'Built: ' + rep.built.map(id => age.works.find(w => w.id === id).name).join(', ') + '.' : '',
      rep.arrived ? 'Word of your town spreads. A new family joins you.' : '',
      rep.lost ? (rep.lost > 1 ? rep.lost + ' families are' : 'One family is') + ' lost.' : '',
      run.phase === 'reveal' && run.result !== 'rebuilt' ? E.siteOf(run).name + ' is stable. You made it.' : '',
      run.how === 'recalled' ? age.sponsor + ' has lost patience.' : '',
    ].filter(Boolean);
    const next = { turn: 'Next turn', fallen: 'See what happens now', reveal: 'See what really happened', over: 'See your story' }[run.phase] || 'Go on';
    return `<div class="result card"><span class="tag ${rep.outcome}">${tag}</span><h2 tabindex="-1">${esc(th.name)}</h2><p>${esc(text)}</p>
        ${notes.map(n => `<p><strong>${esc(n)}</strong></p>`).join('')}</div>
      ${run.mode === 'camp' ? '' : `<ul class="why">${rep.why.map(([n, t]) => `<li><b class="${n < 0 ? 'down' : 'up'}">${signed(n)}</b> ${esc(t)}</li>`).join('')}<li class="total"><b>${c.stability ? signed(c.stability) : '±0'}</b> Stability</li></ul>`}
      ${show.length ? `<p class="small">${show.map(k => cap1(NAMES[k]) + ' ' + signed(c[k])).join(', ')}</p>` : ''}
      ${btn(next, 'onward')}`;
  }

  function fallenScreen(run) {
    const s = E.siteOf(run), age = E.ageOf(run);
    boardMap(run, false);
    const text = {
      retry: ['Try again', 'Choose a mission and a town again. You get this chance once in each age, and you keep what you scouted.'],
      move: ['Move on', 'Your people join others elsewhere. You see what really happened, with no score and no lesson.'],
      emergency: ['Found an emergency settlement', `Three families start again in another place. Hold out ${E.CAMP_TURNS} turns to rebuild your strength.`],
    };
    return `<h2 tabindex="-1">${run.how === 'recalled' ? esc(age.sponsor) + ' calls you home' : esc(s.name) + ' has fallen'}</h2>
      <p>${run.how === 'recalled' ? `The town was still standing, but the ships will not come any more.` : 'Too few families are left to go on.'} ${run.retryUsed ? 'This is your second town lost.' : ''}</p>
      <div class="list">${E.fallOptions(run).map(o => `<button class="choice" data-do="fall" data-k="f-${o}" data-id="${o}"><b>${text[o][0]}</b><span>${text[o][1]}</span></button>`).join('')}</div>`;
  }

  const TONES = { sea: '#9fdcff', warm: '#ffc48a', light: '#ffffff' };
  function smooth(p) {
    let d = 'M' + p[0][0] + ' ' + p[0][1];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
    }
    return d;
  }
  function shot(s) {
    let paths = '', labels = '';
    for (const m of s.marks || []) {
      const line = MAPS[s.close] && MAPS[s.close].lines && MAPS[s.close].lines[m.line];
      if (!line) continue;
      const pts = line.map(p => [p[0] * 12, p[1] * 9]), d = smooth(pts), color = TONES[m.tone] || '#fff';
      let head = '';
      if (m.arrow) {
        const [x, y] = pts[pts.length - 1], [px, py] = pts[pts.length - 2], a = Math.atan2(y - py, x - px) * 180 / Math.PI;
        head = `<path transform="translate(${x} ${y}) rotate(${a})" d="M26 0L-14 -24L-6 0L-14 24Z" fill="${color}" stroke="#06131d" stroke-width="5"/>`;
      }
      paths += `<path d="${d}" fill="none" stroke="#06131d" stroke-opacity=".65" stroke-width="18" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"/>${head}`;
      // label at the middle of the part that is inside the picture
      const inside = line.filter(p => p[0] > 2 && p[0] < 98 && p[1] > 2 && p[1] < 98);
      const mid = inside[Math.floor((inside.length - 1) / 2)] || line[0];
      labels += `<span class="mark" ${xy(mid)}></span><span class="lab" data-x="${mid[0]}" data-y="${mid[1]}" style="color:${color}">${esc(m.text)}</span>`;
    }
    return `<figure><div class="shot"><img src="${src(s.close)}" alt="${esc(s.caption)}" width="1200" height="900"><svg viewBox="0 0 1200 900" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>${labels}</div><figcaption>${esc(s.caption)}</figcaption></figure>`;
  }

  function overviewFigure(age) {
    const pins = age.sites.map(s => {
      const p = pt(age.map, s.id);
      return `<span class="mark" ${xy(p)}></span><span class="lab" data-x="${p[0]}" data-y="${p[1]}"><b>${esc(s.name)}</b></span>`;
    }).join('');
    return `<figure><div class="switch" role="group" aria-label="Map">
        <button data-do="then" data-k="then" aria-pressed="${!ui.today}">Then</button><button data-do="today" data-k="today" aria-pressed="${ui.today}">Today</button></div>
      <div class="over"><img src="${src(age.map + (ui.today ? '_today' : ''))}" alt="${ui.today ? 'The same view with the modern coast and cities' : 'The coast as it was'}">${pins}</div></figure>`;
  }

  const RESULTS = { thriving: 'A thriving town', steady: 'A steady town', rebuilt: 'Rebuilt', moved: 'Moved on', lost: 'Lost' };

  function revealScreen(run) {
    const age = E.ageOf(run), s = E.siteOf(run) || age.sites.find(x => x.id === run.fell[run.fell.length - 1]), R = age.reveal;
    posterOrTown(age, s);
    // a strategy turn is a season, four of them to a year
    const h = run.history[run.history.length - 1], years = isDeep(run) ? Math.max(1, Math.floor(h.turns / 4)) : (h.turns - 1) * age.years.step;
    const long = `Stable after ${isDeep(run) ? plural(h.turns, 'season', 'seasons') : h.turns + ' turns'}, about ${plural(years, 'year', 'years')}, with ${h.families} families.`;
    const yours = {
      thriving: long + ' Nobody was lost.',
      steady: long,
      rebuilt: `Your emergency settlement held out with ${h.families} families.`,
      moved: 'Your people moved on and joined others.',
    }[run.result];
    const next = E.ahead(run), left = E.lessonsLeft(run), last = !next, joined = linked(run) && run.net.find(t => t.site === run.site);
    const safe = u => /^https?:\/\//.test(u) ? u : '#';
    const beat = b => { const p = s.spots.find(x => x.id === b.at); return `<li>${icon(p.icon || KIND[p.kind])}<span><b>${esc(p.name)}</b>${esc(b.text)}</span></li>`; };
    const go = last ? 'See your whole story' : linked(run) ? `Sail on: ${esc(next.title)}` : `Sail on to ${year(next.years.from)}`;
    const word = !joined || last ? '' : isDeep(run) ? `${s.name} stays in touch. Your later towns can sail there to trade. ${joined.gift.name}: ${joined.gift.note.charAt(0).toLowerCase() + joined.gift.note.slice(1)}.` : joined.gift ? `${s.name} stays in touch and helps your later towns. ${joined.gift.name}: ${joined.gift.note}.` : `${s.name} stays in touch, but it is too small to send anything yet.`;
    return `<h2 tabindex="-1">${RESULTS[run.result]}</h2>
      <p>${esc(yours)}${h.score ? ` <strong>${h.score} points.</strong>` : ''}</p>
      ${word ? `<p class="gift">${esc(word)}</p>` : ''}
      <h2>What happened at the real ${esc(s.name)}</h2>
      <ul class="beats">${s.story.map(beat).join('')}</ul>
      <p>${esc(s.fate)}</p>
      <h2>${esc(R.title)}</h2><p>${esc(R.text)}</p>
      ${R.shots.map(shot).join('')}
      ${R.points.map(p => `<p>${esc(p)}</p>`).join('')}
      <p>${esc(R.already)}</p>
      ${left.length ? `<h2>${run.picks > 1 ? 'Choose ' + run.picks + ' lessons' : 'Choose a lesson'} for ${last ? 'your next journey' : linked(run) ? 'the next chapter' : 'the next age'}</h2><div class="list">${left.map(l => `<button class="choice" data-do="learn" data-k="l-${esc(l.id)}" data-id="${esc(l.id)}"><b>${esc(l.name)}</b><span>${esc(l.note)}</span></button>`).join('')}</div>` : btn(go, 'finish')}
      <details><summary>The other towns, then and today</summary>${overviewFigure(age)}
      ${age.sites.filter(x => x !== s).map(x => `<p><strong>${esc(x.name)}</strong>, today ${esc(x.today)}. ${esc(x.fate)}</p>`).join('')}</details>
      <details><summary>Sources</summary><ul>${R.sources.map(l => `<li><a href="${esc(safe(l.u))}" target="_blank" rel="noopener noreferrer">${esc(l.t)}</a></li>`).join('')}</ul></details>`;
  }
  const posterOrTown = (age, s) => { if (s) setMap(s.close, '', [pt(s.close, 'town')], 4 / 3); else posterMap(age); };

  function overScreen(run) {
    const won = run.ending === 'won', P = E.pathOf(run), links = E.links(run), heir = E.heir(run), last = E.ending(run);
    if (linked(run) && run.net.length) networkMap(run, true); else posterMap(E.ageOf(run));
    const journey = run.history.map(h => {
      const age = AGES().find(a => a.id === h.age), s = age && age.sites.find(x => x.id === h.site), t = linked(run) && run.net.find(x => x.site === h.site);
      return `<li><b>${esc(s ? s.name : h.site)}</b>${esc(RESULTS[h.result])}<br><span class="small">${h.families} families, ${h.score} points</span>${t ? `<br><span class="small">${t.linked ? 'Still in touch' : 'Went its own way'}</span>` : ''}${age ? `<br><span class="small">In history, ${esc(age.sites.find(x => x.id === age.reveal.winner).name)}: ${esc(age.reveal.reason.charAt(0).toLowerCase() + age.reveal.reason.slice(1))}</span>` : ''}</li>`;
    }).join('');
    const b = best(run.path || 'ages', run.score);
    const title = !won ? 'You lost' : last ? last.title : 'You won', text = !won ? 'Your emergency settlement did not last.' : last ? last.text : 'Three ages, three shores. You settled people where the reasons were good.';
    return `<h2 tabindex="-1">${esc(title)}</h2>
      <p>${esc(text)}</p>
      <p><span class="score">${run.score}</span> points. Your best: ${b}.${won && links.length ? ` ${links.length} ${links.length > 1 ? 'towns' : 'town'} still in touch: ${links.length * E.RULES.linked} points.` : ''}</p>
      ${won && heir ? `<h3>Who follows Tyre?</h3><p>${esc(P.heir.replace('{town}', heir.name))} ${esc(heir.site === 'carthage' ? P.real.carthage : P.real.other)}</p>` : ''}
      <ul class="journey">${journey}</ul>
      ${run.lessons.length ? `<h3>Lessons learned</h3><ul>${run.lessons.map(l => `<li><b>${esc(l.name)}</b>. ${esc(l.note)}</li>`).join('')}</ul>` : ''}
      <p>${run.standing > 1 ? 'You did well. A bolder mission is waiting.' : 'Sail again with what you have learned.'}</p>
      <div class="row">${btn('Sail again', 'again')}${btn('Choose another journey', 'home', '')}</div>`;
  }

  // --- render and input ----------------------------------------------------------
  function render() {
    const run = state.run;
    E = engineOf(run);
    let screen = ui.start || !run ? 'start' : state.card && run.report ? 'result' : run.phase;
    const key = screen + (run && run.dilemma ? '?' : '') + (screen === 'mission' && untold(run) ? '!' : '') + (run ? ':' + run.age + ':' + run.turn + ':' + run.site : '');
    const changed = ui.screen !== key;
    const focused = panel.contains(document.activeElement) || stage.contains(document.activeElement) ? document.activeElement.dataset : null;
    const fk = focused && (focused.k || focused.id);
    const inStage = focused && !focused.k;
    const deep = isDeep(run);
    const open = [...panel.querySelectorAll('details')].map(d => d.open);
    if (changed) { ui.build = false; ui.today = false; ui.spot = null; DeepUI.reset(); }
    app.dataset.screen = screen === 'mission' && untold(run) ? 'intro' : ['result', 'fallen', 'crew'].includes(screen) ? 'turn' : screen === 'camp' || screen === 'mission' ? 'choose' : screen;
    app.toggleAttribute('data-deep', deep && app.dataset.screen === 'turn');
    app.toggleAttribute('data-sheet', screen === 'turn' && !!ui.sheet);
    const draw = { start: startScreen, mission: missionScreen, choose: chooseScreen, camp: chooseScreen, turn: deep ? DeepUI.turn : turnScreen, crew: DeepUI.crew, result: deep ? DeepUI.report : resultScreen, fallen: fallenScreen, reveal: revealScreen, over: overScreen }[screen];
    panel.innerHTML = another() + draw(run) + (screen === 'start' ? '' : foot());
    if (!changed) panel.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; });
    for (const p of stage.querySelectorAll('.pin')) p.setAttribute('aria-pressed', String(p.dataset.id === (p.matches('.spot') ? ui.spot : ui.sel)));
    fit();
    for (const f of panel.querySelectorAll('.shot, .over')) {
      const lay = () => layoutLabels(f, f);
      lay();
      const img = f.querySelector('img');
      if (!img.complete) img.addEventListener('load', lay);
    }
    if (changed) {
      ui.screen = key;
      window.scrollTo(0, 0);
      panel.scrollTop = 0;
      panel.querySelector('[tabindex="-1"]')?.focus({ preventScroll: true });
      live.textContent = screen === 'result' ? panel.querySelector('.result').textContent + '. Stability ' + run.stability + '.' : '';
    } else if (ui.focus) {
      // a sheet was opened or closed: go to its title, or back to what opened it
      (panel.querySelector(ui.focus) || stage.querySelector(ui.focus) || panel.querySelector('[tabindex="-1"]'))?.focus({ preventScroll: true });
    } else if (fk) {
      const el = (inStage ? stage : panel).querySelector(`[data-${inStage ? 'id' : 'k'}="${CSS.escape(fk)}"]`);
      if (el && !el.disabled) el.focus({ preventScroll: true });
      else panel.querySelector('.bar [data-do="end"], [tabindex="-1"]')?.focus({ preventScroll: true });
    }
    if (ui.scroll) { // on a phone a sheet takes the map's place
      window.scrollTo(0, 0);
      panel.scrollTop = 0;
    }
    ui.focus = ui.scroll = null;
  }

  function seed() {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] | 0;
  }
  function apply(run) { state.run = run; }
  function begin(run) { state = { run, card: null, told: null }; Object.assign(ui, { start: false, sel: null, screen: '', mapKey: '' }); }

  const DO = {
    new(path) { E = engineOf({ path }); begin(E.newRun(seed(), { path })); },
    home() { ui.start = true; },
    other() { store.choose(true); },
    keep() { store.choose(false); },
    again() { begin(E.newRun(seed(), { path: state.run.path, standing: state.run.standing, lessons: state.run.lessons })); },
    continue() { ui.start = false; },
    mission(id) { apply(E.chooseMission(state.run, id)); },
    pin(id) { ui.sel = id; },
    scout() { apply(E.scout(state.run, ui.sel)); },
    settle() { apply(E.chooseSite(state.run, ui.sel)); ui.sel = null; },
    spot(id) { // in the strategy campaign see deep/ui.js
      if (isDeep(state.run)) return DeepUI.spot(id);
      // tap to send a family, tap a full place (or with nobody free) to take them back
      const r = state.run, p = E.spots(r).find(x => x.id === id);
      ui.spot = id;
      ui.build = false;
      if (p.here && !p.open.ok) { let q = r; while (q.place[id]) q = E.take(q, id); apply(q); }
      else if (p.kind === 'build') ui.build = p.open.ok;
      else apply(E.put(r, id));
    },
    more() { if (E.spots(state.run).find(x => x.id === ui.spot).kind === 'build') ui.build = true; else apply(E.put(state.run, ui.spot)); },
    told() { state.told = state.run.seed + ':' + state.run.age; },
    less() { apply(E.take(state.run, ui.spot)); },
    clear() { let r = state.run; for (const id in r.place) while (r.place[id]) r = E.take(r, id); apply(r); },
    work(id) { apply(E.put(state.run, 'build', id)); ui.build = false; },
    closebuild() { ui.build = false; },
    decide(id) { apply(E.decide(state.run, id)); },
    end() { state.card = true; apply(E.endTurn(state.run)); },
    onward() { state.card = null; },
    fall(id) { apply(E.onFall(state.run, id)); ui.sel = null; },
    learn(id) { apply(E.learn(state.run, id)); },
    then() { ui.today = false; },
    today() { ui.today = true; },
    finish() { apply(E.finishAge(state.run)); ui.sel = null; },
    ...DeepUI.actions,
  };
  DeepUI.init({ ui, state: () => state, apply, esc, icon, ICONS, boardMap, boardHud, live: text => { live.textContent = text; } });

  app.addEventListener('click', e => {
    const el = e.target.closest('[data-do]');
    if (!el || el.disabled) return;
    const action = el.dataset.do;
    E = engineOf(state.run);
    DO[action](el.dataset.id);
    save();
    render();
    if (action === 'pin' && matchMedia('(max-width: 899px)').matches) panel.querySelector('.card')?.scrollIntoView({ block: 'nearest' });
    if (action === 'pin') panel.scrollTop = 0;
    if (action === 'scout') {
      sail(ui.sel);
      panel.querySelector('[data-k="settle"]')?.focus({ preventScroll: true });
      live.textContent = 'Scouted. ' + panel.querySelector('.card').textContent;
    }
  });

  panel.addEventListener('toggle', e => { const f = e.target.querySelector?.('.over'); if (e.target.open && f) layoutLabels(f, f); }, true);

  let queued = 0;
  addEventListener('resize', () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => render()); });

  // the app can close the page at any moment: send what is left
  addEventListener('pagehide', () => store.flush(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(true); });

  window.__game = {
    get run() { return state.run; },
    set(run) { state = { run, card: null }; ui.start = false; ui.sel = null; ui.build = false; save(); render(); },
  };

  function start(data) {
    const kept = store.read(), s = valid(data) ? data : kept;
    if (s) state = restore(s);
    ui.start = !s || s.run.phase === 'over'; // straight back to where the player left
    ui.up = true;
    render();
    store.connect();
    document.fonts?.ready.then(() => render());
  }

  window.claude?.hot?.snapshot?.(() => state);
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? {});
})();
