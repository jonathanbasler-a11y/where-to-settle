// Keeps the game. Always in the browser; on claude.ai also in the player's private part of the page's
// database, because the app may throw the page away together with its browser storage.
(function (root) {
  'use strict';
  const KEY = 'where-to-settle:v3', BEST = 'where-to-settle:best', WAIT = 10000, PAUSE = 400;
  const open = s => !!(s && s.run && s.run.phase !== 'over');
  const same = (a, b) => a.run.seed === b.run.seed && (a.run.path || 'ages') === (b.run.path || 'ages');

  /** on: {valid(state), load(state), change()}. claude and storage are passed in so that tests can replace them. */
  function make(on, { claude = root.claude, storage = () => root.localStorage, now = Date.now, wait = WAIT, pause = PAUSE, me = Math.random().toString(36).slice(2) } = {}) {
    const S = { where: 'device', other: null }; // where: looking, account, device, nowhere
    let mine = null, doc = null, ready = false, busy = false, dirty = false, timer = 0, tries = 0, last = '';
    const local = (key, text) => { try { const s = storage(); return text === undefined ? s.getItem(key) : (s.setItem(key, text), true); } catch (e) { return null; } };
    const say = where => { if (where === 'device' && !local(KEY + ':test', '1')) where = 'nowhere'; if (S.where !== where) { S.where = where; on.change(); } };
    const parse = text => { try { const s = JSON.parse(text); return on.valid(s) ? s : null; } catch (e) { return null; } };

    // --- best scores, one for each way to play
    const bestKey = path => path === 'ages' ? BEST : BEST + ':' + path, bests = {};
    S.best = (path, score = 0) => {
      const was = bests[path] ?? (bests[path] = Number(local(bestKey(path))) || 0);
      if (score > was) { bests[path] = score; local(bestKey(path), String(score)); }
      return bests[path];
    };

    // --- this browser
    S.read = () => (mine = parse(local(KEY)));
    S.write = state => {
      if (!state.run) return;
      const text = JSON.stringify(state);
      if (text === last) return; // a tap that changed nothing
      last = text;
      mine = { ...state, at: now(), by: me };
      const kept = local(KEY, JSON.stringify(mine));
      if (!kept && S.where === 'device') S.where = 'nowhere';
      dirty = true;
      later(pause);
    };

    // --- the account: one document, one write at a time, never before the first answer has come
    const later = ms => { timer = timer || setTimeout(S.flush, ms); }; // quick taps share one write, but never push it back
    S.flush = force => { // force: the page is going away, so do not wait for a write that is under way
      clearTimeout(timer); timer = 0;
      if (!doc || !ready || (busy && force !== true) || !dirty || S.other || !mine) return;
      busy = true; dirty = false;
      const { at, by, ...game } = mine;
      doc.set({ v: 1, at, by, game: JSON.stringify(game), best: { ...bests } }).then(() => { tries = 0; say('account'); }, e => {
        dirty = true;
        if (['unavailable', 'resource_exhausted'].includes(e && e.code) && tries < 6) tries++; else { doc = null; say('device'); }
      }).then(() => { busy = false; if (dirty && doc) later(tries ? 1000 * 2 ** tries : pause); });
    };
    function take(d, sure) {
      for (const p in d.best || {}) S.best(p, Number(d.best[p]) || 0);
      if (d.by === me) return;
      const game = parse(d.game), at = Number(d.at) || 0;
      if (!game) return;
      if (at > (mine && mine.at || 0)) { mine = { ...game, at, by: d.by }; dirty = false; S.other = null; local(KEY, JSON.stringify(mine)); on.load(game); }
      else if (sure && !ready && open(game) && open(mine) && !same(game, mine)) { S.other = game; on.change(); } // two different games: ask
    }
    S.connect = async () => {
      if (!claude || !claude.use) return say('device');
      say('looking');
      const late = setTimeout(() => say('device'), wait);
      try {
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && await user.id();
        if (!id) { clearTimeout(late); return say('device'); }
        doc = db.doc('data/users/' + id + '/save');
        doc.onSnapshot(snap => {
          const sure = !(snap.metadata && snap.metadata.fromCache);
          if (snap.exists) take(snap.data(), sure);
          if (!sure || ready) return;
          ready = true;
          clearTimeout(late);
          say('account');
          const stored = snap.exists ? Number(snap.data().at) || 0 : -1;
          if (mine && (mine.at || 0) > stored) { dirty = true; S.flush(); }
        }, () => { doc = null; clearTimeout(late); say('device'); });
      } catch (e) { doc = null; clearTimeout(late); say('device'); }
    };
    /** Two different games were found: go on with the one from the account, or keep the one on the screen. */
    S.choose = other => {
      const game = S.other;
      S.other = null; dirty = true; later(pause);
      if (other && game) on.load(game);
      return !!(other && game);
    };
    return S;
  }
  root.Save = { make };
  if (typeof module !== 'undefined') module.exports = root.Save;
})(globalThis);
