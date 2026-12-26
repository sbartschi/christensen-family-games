/* Family Match Game: shared logic for host.html, play.html, and the tests. No screen code here.
   Database layout, all under <root>/<CODE>/ :
     public      host writes: names, who has joined, phase (read by phones before they claim a name)
     clock       host writes: seconds left in the current round
     claims/pN   phones write once (conditional write); the host removes
     picks/pN    phones write their own matches
     views/pN    host writes each phone's private view
     host        host's saved state, used to recover after a refresh (contains no answers) */
(function (root) {
  'use strict';

  var ROUND_SECONDS = 60;
  var PER_ROUND = 7; // how many people each phone matches in a round
  var LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O

  function key(i) { return 'p' + i; }
  function list(x) { return !x ? [] : Array.isArray(x) ? x : Object.keys(x).map(function (k) { return x[k]; }); }
  function newCode(random) {
    random = random || Math.random;
    var c = '';
    for (var i = 0; i < 4; i++) c += LETTERS[Math.floor(random() * LETTERS.length)];
    return c;
  }
  function randomId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function joinUrl(loc, code) {
    return loc.origin + loc.pathname.replace(/[^\/]*$/, '') + 'play.html?g=' + code;
  }
  function shuffle(a, random) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1)), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pool(data, q) {
    var seen = Object.create(null), out = [];
    data.people.forEach(function (p) { var v = p.a[q]; if (!seen[v]) { seen[v] = 1; out.push(v); } });
    var numeric = out.every(function (v) { return /^\d+$/.test(v); });
    return out.sort(function (a, b) { return numeric ? a - b : a.localeCompare(b); });
  }
  function scoreFor(correct, count, secondsLeft) {
    return correct * 100 + Math.round(correct / count * secondsLeft * 1.5);
  }

  /* ---------- Firebase Realtime Database over REST ---------- */
  function createDB(config, fetchImpl, onStatus) {
    var base = config.databaseURL.replace(/\/$/, '') + '/' + config.root;
    var doFetch = fetchImpl || function (u, o) { return root.fetch(u, o); };
    function request(method, path, body, headers) {
      var opts = { method: method, headers: headers || {}, cache: 'no-store' };
      if (body !== undefined) opts.body = JSON.stringify(body);
      var timer;
      if (root.AbortController) {
        var ctl = new root.AbortController();
        opts.signal = ctl.signal;
        timer = setTimeout(function () { ctl.abort(); }, 8000);
      }
      return doFetch(base + '/' + path + '.json', opts).then(function (res) {
        if (res.status !== 412 && !res.ok) {
          var e = new Error(res.status === 401 || res.status === 403 ? 'Permission denied by the database' : 'Database error ' + res.status);
          e.status = res.status;
          throw e;
        }
        return res.json().then(function (data) {
          if (timer) clearTimeout(timer);
          if (onStatus) onStatus(true);
          return { status: res.status, data: data, etag: res.headers.get('ETag') };
        });
      }).catch(function (e) {
        if (timer) clearTimeout(timer);
        if (onStatus) onStatus(false, e);
        throw e;
      });
    }
    return {
      get: function (p) { return request('GET', p).then(function (r) { return r.data; }); },
      put: function (p, v) { return request('PUT', p, v); },
      patch: function (p, v) { return request('PATCH', p, v); },
      remove: function (p) { return request('DELETE', p); },
      /* Write only if nothing is there yet. Resolves true if this caller won. */
      create: function (p, v) {
        return request('GET', p, undefined, { 'X-Firebase-ETag': 'true' }).then(function (r) {
          if (r.data !== null) return false;
          if (!r.etag) throw new Error('The database did not return an ETag');
          return request('PUT', p, v, { 'if-match': r.etag }).then(function (w) { return w.status !== 412; });
        });
      }
    };
  }

  /* ---------- Host engine ---------- */
  function Host(data, db, options) {
    options = options || {};
    this.data = data;
    this.db = db;
    this.now = options.now || Date.now;
    this.random = options.random || Math.random;
    this.storage = options.storage || null;
    this.onChange = options.onChange || function () {};
    this.code = null;
    this.S = null;
    this.claims = {};
    this.locked = {};
    this.dirty = false;
    this.chain = Promise.resolve();
  }
  var H = Host.prototype;

  /* The people this player matches this round: a random 7 others (everyone else if there are fewer). */
  H.targetsFor = function (i) {
    var saved = this.S.targets && this.S.targets[key(i)];
    return saved ? list(saved) : this.data.people.map(function (_, j) { return j; });
  };
  H._pickTargets = function () {
    var self = this, all = this.data.people.map(function (_, j) { return j; }), out = {};
    if (all.length < 2) return out;
    all.forEach(function (i) {
      var others = all.filter(function (j) { return j !== i; });
      out[key(i)] = shuffle(others, self.random).slice(0, PER_ROUND).sort(function (a, b) { return a - b; });
    });
    return out;
  };

  /* Run one thing at a time so polling and button taps never overlap. */
  H.run = function (fn) {
    var self = this;
    var p = this.chain.then(function () { return fn.call(self); });
    this.chain = p.catch(function () {});
    return p;
  };
  H.fresh = function (keep) {
    return {
      v: keep ? keep.v : 0, game: keep ? keep.game : 0, phase: 'lobby', rounds: keep ? keep.rounds : 5,
      order: [], r: 0, endsAt: 0, scores: {}, locks: {}, bots: {}, result: {}
    };
  };
  H.init = function () {
    return this.run(function () {
      var self = this;
      var saved = this.storage && this.storage.getItem('fmgHostCode');
      var look = saved ? this.db.get(saved + '/host') : Promise.resolve(null);
      return look.then(function (state) {
        if (!state) return self._create();
        self.code = saved;
        var s = self.fresh();
        Object.keys(state).forEach(function (k) { s[k] = state[k]; });
        s.order = list(s.order);
        ['scores', 'locks', 'bots', 'result'].forEach(function (k) { s[k] = s[k] || {}; });
        self.S = s;
        return self.db.get(self.code + '/claims').then(function (c) {
          self.claims = c || {};
          return self._commit();
        });
      });
    });
  };
  H._create = function (previous) {
    var self = this, tries = 0;
    function pick() {
      var code = newCode(self.random);
      return self.db.get(code + '/public').then(function (x) {
        if (x && ++tries < 20) return pick();
        return code;
      });
    }
    return pick().then(function (code) {
      var state = self.fresh(previous);
      return self.db.remove(code).then(function () {
        self.code = code; self.S = state; self.claims = {}; self.locked = {};
        if (self.storage) self.storage.setItem('fmgHostCode', code);
        return self._commit();
      });
    });
  };
  H.joined = function () {
    var claims = this.claims;
    return this.data.people.map(function (_, i) { return i; }).filter(function (i) { return claims[key(i)]; });
  };
  H.secondsLeft = function () {
    if (!this.S || this.S.phase !== 'round') return 0;
    return Math.max(0, Math.ceil((this.S.endsAt - this.now()) / 1000));
  };
  H.board = function () {
    var self = this, S = this.S;
    var ids = this.data.people.map(function (_, i) { return i; }).filter(function (i) {
      return self.claims[key(i)] || S.scores[key(i)] !== undefined;
    });
    return ids.map(function (i) {
      var r = S.result[key(i)];
      return { i: i, n: self.data.people[i].n, pts: S.scores[key(i)] || 0, gained: r ? r.pts : 0 };
    }).sort(function (a, b) { return b.pts - a.pts || a.n.localeCompare(b.n); });
  };
  H.viewFor = function (i, board) {
    var S = this.S, k = key(i), claim = this.claims[k];
    var v = { v: S.v, id: claim.id, phase: S.phase, game: S.game, round: S.r, total: S.order.length };
    var place = board.map(function (b) { return b.i; }).indexOf(i) + 1;
    if (S.phase === 'lobby') {
      v.joined = this.joined().length;
    } else if (S.phase === 'round') {
      var q = S.order[S.r];
      v.question = this.data.questions[q];
      v.pool = pool(this.data, q);
      v.locked = !!S.locks[k];
      v.targets = this.targetsFor(i);
    } else if (S.phase === 'reveal') {
      var q2 = S.order[S.r], r = S.result[k] || { correct: 0, pts: 0, assign: {} };
      var mine = r.assign || {};
      v.question = this.data.questions[q2];
      v.correct = r.correct; v.gained = r.pts; v.place = place; v.points = S.scores[k] || 0;
      v.targets = this.targetsFor(i);
      v.rows = this.data.people.map(function (p, j) {
        var yours = mine[key(j)] || '';
        return { right: p.a[q2], yours: yours, ok: yours === p.a[q2] };
      });
    } else {
      v.place = place; v.points = S.scores[k] || 0;
    }
    return v;
  };
  H._commit = function () {
    this.S.v++;
    this.dirty = true;
    this.onChange();
    return this._publish();
  };
  H._publish = function () {
    var self = this, S = this.S, board = this.board();
    var update = {
      host: S,
      'public': {
        v: S.v, phase: S.phase, game: S.game,
        names: this.data.people.map(function (p) { return p.n; }),
        joined: this.joined()
      },
      clock: { game: S.game, round: S.r, left: this.secondsLeft() }
    };
    this.data.people.forEach(function (_, i) {
      update['views/' + key(i)] = self.claims[key(i)] ? self.viewFor(i, board) : null;
    });
    return this.db.patch(this.code, update).then(function () { self.dirty = false; });
  };
  /* Called about once a second. */
  H.poll = function () {
    return this.run(function () {
      var self = this, S = this.S;
      if (!S) return Promise.resolve();
      return this.db.get(this.code).then(function (room) {
        room = room || {};
        var claims = room.claims || {};
        var changed = JSON.stringify(self._ids(claims)) !== JSON.stringify(self._ids(self.claims));
        self.claims = claims;
        if (S.phase === 'round') {
          if (self._collect(room.picks || {})) changed = true;
          var joined = self.joined();
          var all = joined.length > 0 && joined.every(function (i) { return S.locks[key(i)]; });
          /* Give phones 1.5 seconds after zero for their last picks to arrive. */
          if (all || self.now() >= S.endsAt + 1500) { self._score(room.picks || {}); changed = true; }
        }
        if (changed) return self._commit();
        if (self.dirty || !room['public']) return self._publish();
        if (S.phase === 'round') return self.db.put(self.code + '/clock', { game: S.game, round: S.r, left: self.secondsLeft() });
      });
    });
  };
  H._ids = function (claims) {
    return this.data.people.map(function (_, i) { return claims[key(i)] ? claims[key(i)].id : ''; });
  };
  /* A submission counts only if it is from this player, this game, this round, with real names and real answers. */
  H.validPick = function (i, pick) {
    var S = this.S, claim = this.claims[key(i)];
    if (!claim || !pick || pick.id !== claim.id || pick.game !== S.game || pick.round !== S.r) return false;
    var answers = pool(this.data, S.order[S.r]), count = this.data.people.length;
    var a = pick.assign || {};
    return typeof a === 'object' && Object.keys(a).every(function (k) {
      var m = /^p(\d+)$/.exec(k);
      return m && +m[1] < count && String(+m[1]) === m[1] && answers.indexOf(a[k]) >= 0;
    });
  };
  H._collect = function (picks) {
    var self = this, S = this.S, changed = false;
    var elapsed = (this.now() - (S.endsAt - ROUND_SECONDS * 1000)) / 1000;
    this.joined().forEach(function (i) {
      var k = key(i);
      if (S.locks[k]) return;
      if (self.claims[k].bot) {
        var bot = S.bots[k] || (S.bots[k] = self._bot());
        if (elapsed >= bot.at) {
          S.locks[k] = { left: Math.max(0, ROUND_SECONDS - bot.at), assign: self._botAssign(bot.skill, i) };
          changed = true;
        }
        return;
      }
      var p = picks[k];
      if (p && p.locked && self.validPick(i, p)) {
        S.locks[k] = { left: self.secondsLeft(), assign: p.assign || {} };
        changed = true;
      }
    });
    return changed;
  };
  H._bot = function () {
    return { at: 5 + Math.floor(this.random() * 30), skill: 0.3 + this.random() * 0.5 };
  };
  H._botAssign = function (skill, i) {
    var self = this, q = this.S.order[this.S.r], answers = pool(this.data, q), out = {};
    this.targetsFor(i).forEach(function (j) {
      var p = self.data.people[j];
      out[key(j)] = self.random() < skill ? p.a[q] : answers[Math.floor(self.random() * answers.length)];
    });
    return out;
  };
  H._score = function (picks) {
    var self = this, S = this.S, q = S.order[S.r];
    S.result = {};
    this.joined().forEach(function (i) {
      var k = key(i), lock = S.locks[k];
      if (!lock && self.claims[k].bot) lock = { left: 0, assign: self._botAssign(0.5, i) };
      /* Timed out: score what the phone had filled in, with no speed bonus. */
      if (!lock && self.validPick(i, picks[k])) lock = { left: 0, assign: picks[k].assign || {} };
      var assign = (lock && lock.assign) || {}, correct = 0;
      var targets = self.targetsFor(i), count = targets.length;
      targets.forEach(function (j) { if (assign[key(j)] === self.data.people[j].a[q]) correct++; });
      var pts = scoreFor(correct, count, lock ? lock.left : 0);
      S.result[k] = { correct: correct, pts: pts, assign: assign };
      S.scores[k] = (S.scores[k] || 0) + pts;
    });
    S.phase = 'reveal';
  };
  H._startRound = function () {
    var S = this.S;
    S.phase = 'round'; S.locks = {}; S.bots = {}; S.result = {};
    S.endsAt = this.now() + ROUND_SECONDS * 1000;
    S.targets = this._pickTargets();
  };
  H.setRounds = function (n) {
    return this.run(function () {
      if (this.S.phase !== 'lobby' || n !== Math.floor(n) || n < 1 || n > this.data.questions.length) return;
      this.S.rounds = n;
      return this._commit();
    });
  };
  H.start = function () {
    return this.run(function () {
      var S = this.S;
      if (S.phase !== 'lobby' || !this.joined().length) return;
      S.game++; S.r = 0; S.scores = {};
      S.order = shuffle(this.data.questions.map(function (_, i) { return i; }), this.random).slice(0, S.rounds);
      this._startRound();
      return this._commit();
    });
  };
  /* The host ends a round early. Locked-in picks keep their speed bonus; unfinished picks count as they are. */
  H.endRound = function () {
    return this.run(function () {
      var self = this, S = this.S;
      if (S.phase !== 'round') return;
      return this.db.get(this.code).then(function (room) {
        var picks = (room && room.picks) || {};
        self._collect(picks);
        self._score(picks);
        return self._commit();
      });
    });
  };
  H.next = function () {
    return this.run(function () {
      var S = this.S;
      if (S.phase !== 'reveal') return;
      if (S.r + 1 >= S.order.length) S.phase = 'final';
      else { S.r++; this._startRound(); }
      return this._commit();
    });
  };
  /* Skip the remaining rounds and go to the final leaderboard. */
  H.finish = function () {
    return this.run(function () {
      if (this.S.phase !== 'reveal') return;
      this.S.phase = 'final';
      return this._commit();
    });
  };
  H._toLobby = function () {
    this.S = this.fresh({ game: this.S.game, v: this.S.v, rounds: this.S.rounds });
    return this._commit();
  };
  H.playAgain = function () {
    return this.run(function () {
      if (this.S.phase !== 'final') return;
      return this._toLobby();
    });
  };
  /* Stop a game at any point and return to the lobby with the same players and code. */
  H.endGame = function () {
    return this.run(function () {
      if (this.S.phase === 'lobby') return;
      return this._toLobby();
    });
  };
  H.addBots = function (n) {
    return this.run(function () {
      var self = this;
      var free = this.data.people.map(function (_, i) { return i; }).filter(function (i) { return !self.claims[key(i)]; });
      return shuffle(free, this.random).slice(0, n || 4).reduce(function (p, i) {
        return p.then(function () {
          var claim = { id: 'bot-' + randomId(), bot: true };
          return self.db.create(self.code + '/claims/' + key(i), claim).then(function (won) { if (won) self.claims[key(i)] = claim; });
        });
      }, Promise.resolve()).then(function () { return self._commit(); });
    });
  };
  H.remove = function (i) {
    return this.run(function () {
      var self = this, k = key(i), u = {};
      u['claims/' + k] = null; u['picks/' + k] = null;
      return this.db.patch(this.code, u).then(function () {
        delete self.claims[k];
        delete self.S.scores[k]; delete self.S.locks[k]; delete self.S.bots[k]; delete self.S.result[k];
        return self._commit();
      });
    });
  };
  H.newGameCode = function () {
    return this.run(function () {
      var self = this, old = this.code;
      if (this.S.phase !== 'lobby') return;
      var keep = { game: this.S.game, v: this.S.v, rounds: this.S.rounds };
      return this._create(keep).then(function () { return self.db.remove(old); });
    });
  };

  /* ---------- Phone ---------- */
  function Player(db, code, storage) {
    this.db = db; this.code = code; this.storage = storage;
    this.me = null;          // {i, id}
    this.pub = null; this.view = null; this.clock = null;
    this.missing = false; this.removed = false;
    this.assign = {}; this.locked = false; this.roundKey = '';
    this.unsent = false; this.chain = Promise.resolve();
  }
  var P = Player.prototype;
  P.storeKey = function () { return 'fmg:' + this.code; };
  P.restore = function () {
    var self = this, saved = null;
    try { saved = JSON.parse(this.storage.getItem(this.storeKey())); } catch (e) { saved = null; }
    if (!saved) return Promise.resolve(false);
    return this.db.get(this.code + '/claims/' + key(saved.i)).then(function (c) {
      if (c && c.id === saved.id) { self.me = saved; return true; }
      self.storage.removeItem(self.storeKey());
      return false;
    });
  };
  P.claim = function (i) {
    var self = this, me = { i: i, id: randomId() };
    return this.db.create(this.code + '/claims/' + key(i), { id: me.id }).then(function (won) {
      if (won) self._become(me);
      return won;
    });
  };
  /* Rejoin a name that is already joined, for someone who dropped out. The score stays with the name. */
  P.takeOver = function (i) {
    var self = this, me = { i: i, id: randomId() };
    return this.db.put(this.code + '/claims/' + key(i), { id: me.id }).then(function () { self._become(me); return true; });
  };
  P._become = function (me) {
    this.me = me; this.removed = false; this.view = null; this.assign = {}; this.locked = false; this.roundKey = ''; this.unsent = false;
    this.storage.setItem(this.storeKey(), JSON.stringify(me));
  };
  P.forget = function () {
    var saved = null;
    try { saved = JSON.parse(this.storage.getItem(this.storeKey())); } catch (e) { saved = null; }
    /* Another tab on this device may have rejoined; leave its saved name alone. */
    if (!saved || !this.me || saved.id === this.me.id) this.storage.removeItem(this.storeKey());
    this.me = null; this.view = null; this.assign = {}; this.locked = false; this.roundKey = ''; this.unsent = false;
  };
  P.poll = function () {
    var self = this, base = this.code + '/';
    if (!this.me) {
      return this.db.get(base + 'public').then(function (p) {
        self.missing = !p;
        if (p) { p.names = list(p.names); p.joined = list(p.joined); }
        self.pub = p;
      });
    }
    var me = this.me, k = key(me.i);
    return Promise.all([this.db.get(base + 'public'), this.db.get(base + 'views/' + k), this.db.get(base + 'clock')]).then(function (r) {
      var pub = r[0], view = r[1];
      self.clock = r[2];
      self.missing = !pub;
      if (pub) { pub.names = list(pub.names); pub.joined = list(pub.joined); self.pub = pub; }
      if (!view || view.id !== me.id) {
        /* The view may simply not be written yet. Only the claim decides whether we were removed. */
        return self.db.get(base + 'claims/' + k).then(function (c) {
          if (self.me === me && (!c || c.id !== me.id)) { self.removed = true; self.forget(); }
        });
      }
      view.pool = list(view.pool);
      view.rows = list(view.rows);
      view.targets = list(view.targets);
      if (view.phase === 'round') {
        var rk = view.game + ':' + view.round;
        if (rk !== self.roundKey) {
          return self.db.get(base + 'picks/' + k).then(function (p) {
            /* The claim is ours, so picks saved for this name and round are ours too, even from a dropped phone. */
            var current = p && p.game === view.game && p.round === view.round;
            self.assign = (current && p.assign) || {};
            self.locked = !!(view.locked || (current && p.locked));
            self.unsent = false;
            self.roundKey = rk; self.view = view;
            if (current && p.id !== me.id) self.send().catch(function () {});
          });
        }
        if (view.locked) self.locked = true;
        if (self.unsent) self.send().catch(function () {});
      }
      self.view = view;
    });
  };
  P.choose = function (j, answer) {
    if (this.locked) return Promise.resolve();
    this.assign[key(j)] = answer;
    return this.send();
  };
  P.lock = function () {
    if (this.locked) return Promise.resolve();
    this.locked = true;
    return this.send();
  };
  /* Writes are sent in order, and each one carries the newest picks. */
  P.send = function () {
    var self = this;
    if (!this.me || !this.view) return Promise.resolve();
    var game = this.view.game, round = this.view.round, rk = game + ':' + round;
    this.unsent = true;
    var p = this.chain.then(function () {
      if (!self.me || self.roundKey !== rk) return;
      var body = { id: self.me.id, game: game, round: round, assign: self.assign, locked: self.locked };
      return self.db.put(self.code + '/picks/' + key(self.me.i), body).then(function () { self.unsent = false; });
    });
    this.chain = p.catch(function () {});
    return p;
  };

  var api = {
    ROUND_SECONDS: ROUND_SECONDS, key: key, newCode: newCode, joinUrl: joinUrl, pool: pool,
    scoreFor: scoreFor, createDB: createDB, Host: Host, Player: Player
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FamilyMatch = api;
})(typeof window !== 'undefined' ? window : globalThis);
