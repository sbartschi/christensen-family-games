/* Full game test against a fake in-memory Firebase.
   Node:    node tests/match-game.test.js
   Browser: serve the project folder and open tests/index.html
   This does NOT prove anything about the connection to the real Firebase database. */
(function () {
  'use strict';
  var isNode = typeof module !== 'undefined' && module.exports;
  var FM, data;
  if (isNode) {
    globalThis.window = globalThis.window || {};
    require('../family-match-game/data.js');
    data = globalThis.window.GAME_DATA;
    delete globalThis.window;
    FM = require('../family-match-game/engine.js');
  } else {
    FM = window.FamilyMatch;
    data = window.GAME_DATA;
  }
  var CONFIG = { databaseURL: 'https://fake.test', root: 'familyMatchGame' };

  /* Mimics GET, PUT, PATCH, DELETE, and ETag conditional writes, including dropping empty objects and arrays. */
  function fakeFirebase() {
    var tree = {}, log = [], state = { offline: false };
    function parts(p) { return p.split('/').filter(Boolean); }
    function read(p) {
      var n = tree;
      parts(p).forEach(function (k) { n = n && typeof n === 'object' ? n[k] : undefined; });
      return n === undefined ? null : JSON.parse(JSON.stringify(n));
    }
    function clean(v) {
      if (v === null || typeof v !== 'object') return v;
      var out = Array.isArray(v) ? [] : {}, any = false;
      Object.keys(v).forEach(function (k) {
        if (/[.$#\[\]\/]/.test(k)) throw new Error('Invalid key ' + k);
        var c = clean(v[k]);
        if (c !== null && c !== undefined) { out[k] = c; any = true; }
      });
      return any ? out : null;
    }
    function write(p, v) {
      var k = parts(p), trail = [tree];
      for (var i = 0; i < k.length - 1; i++) {
        var n = trail[i];
        if (!n[k[i]] || typeof n[k[i]] !== 'object') n[k[i]] = {};
        trail.push(n[k[i]]);
      }
      var c = clean(v);
      if (c === null) delete trail[k.length - 1][k[k.length - 1]];
      else trail[k.length - 1][k[k.length - 1]] = c;
      for (var j = k.length - 2; j >= 0; j--) if (!Object.keys(trail[j][k[j]] || {}).length) delete trail[j][k[j]];
    }
    function etag(v) { return v === null ? 'null_etag' : 'e:' + JSON.stringify(v); }
    function fetch(url, o) {
      return Promise.resolve().then(function () {
        if (state.offline) throw new Error('offline');
        var path = url.replace('https://fake.test/', '').replace(/\.json$/, '');
        log.push(o.method + ' ' + path);
        var body = o.body === undefined ? undefined : JSON.parse(o.body), h = o.headers || {}, status = 200, result = null;
        if (o.method === 'GET') result = read(path);
        else if (o.method === 'PUT') {
          if (h['if-match'] && h['if-match'] !== etag(read(path))) { status = 412; result = read(path); }
          else { write(path, body); result = body; }
        } else if (o.method === 'PATCH') { Object.keys(body).forEach(function (k) { write(path + '/' + k, body[k]); }); result = body; }
        else if (o.method === 'DELETE') write(path, null);
        var tag = etag(read(path));
        return {
          ok: status < 300, status: status,
          headers: { get: function (n) { return n.toLowerCase() === 'etag' && h['X-Firebase-ETag'] ? tag : null; } },
          json: function () { return Promise.resolve(result); }
        };
      });
    }
    return { fetch: fetch, read: read, log: log, state: state };
  }
  function memory() {
    var m = {};
    return { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
  }
  function check(ok, name, results) {
    results.push({ ok: !!ok, name: name });
    if (!ok) throw new Error('Failed: ' + name);
  }

  async function run(results) {
    var fb = fakeFirebase(), time = 1000000, confetti = 0, sawFinal = false;
    var db = FM.createDB(CONFIG, fb.fetch);
    var hostStore = memory();
    function makeHost() {
      var h = new FM.Host(data, db, {
        storage: hostStore, now: function () { return time; },
        onChange: function () { if (h.S.phase === 'final' && !sawFinal) { sawFinal = true; confetti++; } }
      });
      return h;
    }
    var host = makeHost();
    await host.init();
    var code = host.code;
    check(/^[A-HJ-NP-Z]{4}$/.test(code), 'game code is 4 uppercase letters without I or O', results);
    var codes = [];
    for (var c = 0; c < 3000; c++) codes.push(FM.newCode());
    check(codes.every(function (x) { return /^[A-HJ-NP-Z]{4}$/.test(x); }), '3,000 generated codes never use I or O', results);
    check(FM.joinUrl({ origin: 'https://u.github.io', pathname: '/christensen-family-games/family-match-game/host.html' }, 'ABCD') ===
      'https://u.github.io/christensen-family-games/family-match-game/play.html?g=ABCD', 'join link keeps the subfolder', results);

    var stores = [], phones = [];
    for (var i = 0; i < 6; i++) { stores.push(memory()); phones.push(new FM.Player(db, code, stores[i])); }

    var race = await Promise.all([phones[0].claim(0), phones[5].claim(0)]);
    check(race.filter(Boolean).length === 1, 'two phones claiming the same name at once: exactly one wins', results);
    if (!race[0]) { var t = phones[0]; phones[0] = phones[5]; phones[5] = t; var s = stores[0]; stores[0] = stores[5]; stores[5] = s; }
    check(!(await phones[5].claim(0)), 'a claimed name cannot be claimed later', results);
    for (var j = 1; j < 5; j++) check(await phones[j].claim(j), 'phone ' + (j + 1) + ' claims a name', results);
    check(await phones[5].claim(5), 'sixth phone claims a different name', results);
    await host.poll();
    check(host.joined().length === 6, 'host sees 6 joined players', results);

    await host.remove(5);
    await phones[5].poll();
    check(phones[5].me === null && phones[5].removed, 'a removed player is sent back to the name list', results);

    await host.setRounds(5);
    await host.start();
    check(host.S.order.length === 5 && new Set(host.S.order).size === 5, '5 rounds with no repeated questions', results);
    var all = async function () { for (var p = 0; p < 5; p++) await phones[p].poll(); };
    await all();
    var q = host.S.order[0];
    check(phones[0].view.phase === 'round' && phones[0].view.question === data.questions[q], 'phones receive the question', results);
    check(!('rows' in fb.read('familyMatchGame/' + code + '/views/p0')) && !('correct' in fb.read('familyMatchGame/' + code + '/views/p0')), 'phone view holds no correct answers during the round', results);
    check(JSON.stringify(fb.read('familyMatchGame/' + code + '/host')).indexOf('"a":') < 0, 'saved host state holds no answer key', results);

    function answers(phone, n) { return phone.view.targets.slice(0, n).map(function (k) { return [k, data.people[k].a[host.S.order[host.S.r]]]; }); }
    async function fill(phone, n) { for (var x of answers(phone, n)) await phone.choose(x[0], x[1]); }

    check(phones.slice(0, 5).every(function (ph) { return ph.view.targets.length === 5 && ph.view.targets.indexOf(ph.me.i) < 0; }), 'each phone gets 5 people to match, never itself', results);
    await fill(phones[0], 13);
    time += 10000;
    await phones[0].lock();
    await host.poll();

    var refreshed = new FM.Player(db, code, stores[1]);
    await fill(phones[1], 4);
    check(await refreshed.restore(), 'a refreshed phone rejoins as the same name', results);
    await refreshed.poll();
    check(refreshed.me.i === 1 && Object.keys(refreshed.assign).length === 4, 'a refreshed phone keeps its picks', results);
    phones[1] = refreshed;

    var hostAgain = makeHost();
    await hostAgain.init();
    check(hostAgain.code === code && hostAgain.S.phase === 'round' && hostAgain.S.locks.p0.left === 50 && hostAgain.secondsLeft() === 50, 'host recovers its state after a refresh', results);
    host = hostAgain;

    await db.put(code + '/picks/p2', { id: phones[2].me.id, game: host.S.game, round: 0, locked: true, assign: { p0: 'Not a real answer' } });
    await host.poll();
    check(!host.S.locks.p2, 'a submission with an invalid answer is rejected', results);
    await db.put(code + '/picks/p2', { id: phones[2].me.id, game: host.S.game, round: 0, locked: true, assign: { p99: data.people[0].a[q] } });
    await host.poll();
    check(!host.S.locks.p2, 'a submission with an invalid name is rejected', results);
    await db.put(code + '/picks/p2', { id: 'someone-else', game: host.S.game, round: 0, locked: true, assign: {} });
    await host.poll();
    check(!host.S.locks.p2, 'a submission from the wrong phone is rejected', results);
    await db.remove(code + '/picks/p2');

    /* Phones 2 to 5 never lock: time runs out. */
    time += 49000;
    await host.poll();
    check(host.S.phase === 'round', 'round is still open at 1 second left', results);
    time += 3000;
    await host.poll();
    check(host.S.phase === 'reveal', 'timeout ends the round', results);
    check(host.S.result.p0.correct === 5 && host.S.result.p0.pts === 500 + 75, 'full score with speed bonus (50 seconds left = 575)', results);
    check(host.S.result.p1.correct === 4 && host.S.result.p1.pts === 400, 'timed-out picks count with no speed bonus', results);
    check(host.S.result.p3.pts === 0, 'a player with no picks scores 0', results);
    await all();
    check(phones[1].view.correct === 4 && phones[1].view.rows.length === 13 && phones[1].view.place === 2, 'phone reveal shows score, place, and the answers', results);

    await host.next();
    await all();
    await db.put(code + '/picks/p2', { id: phones[2].me.id, game: host.S.game, round: 0, locked: true, assign: { p0: data.people[0].a[host.S.order[0]] } });
    await host.poll();
    check(!host.S.locks.p2, 'a late submission from the previous round is dropped', results);

    while (host.S.phase !== 'final') {
      await all();
      for (var p = 0; p < 5; p++) { await fill(phones[p], 13 - p); await phones[p].lock(); }
      await host.poll();
      check(host.S.phase === 'reveal', 'round ' + (host.S.r + 1) + ' ends when everyone has locked in', results);
      await host.next();
    }
    await all();
    var board = host.board();
    check(board.length === 5 && board[0].pts >= board[1].pts && board[1].pts >= board[2].pts, 'final leaderboard is ranked', results);
    check(phones.slice(0, 5).every(function (ph) { return ph.view.phase === 'final' && ph.view.place >= 1; }), 'every phone gets the final screen', results);
    check(confetti === 1, 'host reaches the final screen once (where confetti is triggered)', results);

    await host.playAgain();
    await host.start();
    await all();
    await phones[0].choose(phones[0].view.targets[0], data.people[phones[0].view.targets[0]].a[host.S.order[0]]);
    await host.endRound();
    check(host.S.phase === 'reveal' && host.S.result.p0.correct === 1 && host.S.result.p0.pts === 100, 'the host can end a round early and unfinished picks count', results);
    await host.endGame();
    await host.playAgain();
    check(host.S.phase === 'lobby' && host.joined().length === 5, 'play again keeps the players', results);

    /* A player drops out mid-round and rejoins on a different phone with no saved name. */
    await host.start();
    await all();
    await fill(phones[0], 3);
    await phones[0].lock();
    await host.poll();
    await fill(phones[1], 2);
    host.S.scores.p1 = 500;
    var newPhone = new FM.Player(db, code, memory()), newPhone2 = new FM.Player(db, code, memory());
    await newPhone.takeOver(1);
    await host.poll();
    await newPhone.poll();
    check(newPhone.me.i === 1 && Object.keys(newPhone.assign).length === 2 && !newPhone.locked, 'a new phone rejoins a joined name and keeps its picks', results);
    check(host.S.scores.p1 === 500, 'rejoining keeps the score', results);
    await phones[1].poll();
    check(phones[1].me === null && phones[1].removed, 'the old phone is signed out', results);
    await newPhone2.takeOver(0);
    await host.poll();
    await newPhone2.poll();
    check(newPhone2.locked, 'a player who already locked in stays locked after rejoining', results);
    time += 62000;
    await host.poll();
    check(host.S.result.p1.correct === 2, 'rejoined picks are scored at timeout', results);
    phones[0] = newPhone2; phones[1] = newPhone;

    await host.endGame();
    await all();
    check(host.S.phase === 'lobby' && host.joined().length === 5 && phones[0].view.phase === 'lobby', 'ending a game mid-way returns everyone to the lobby', results);

    await host.addBots(8);
    check(host.joined().length === 13, 'practice players fill the open names', results);
    await host.setRounds(12);
    await host.start();
    check(host.S.order.length === 12, '12 rounds can be selected', results);
    for (var step = 0; step < 100 && host.S.phase !== 'final'; step++) {
      if (host.S.phase === 'round') { time += 62000; await host.poll(); } else await host.next();
    }
    check(host.S.phase === 'final' && host.board().length === 13, 'a full 12-round game with practice players finishes', results);

    fb.state.offline = true;
    var failed = false;
    await host.playAgain().catch(function () { failed = true; });
    fb.state.offline = false;
    await host.poll();
    check(failed && fb.read('familyMatchGame/' + code + '/public/phase') === 'lobby', 'host recovers after the connection drops', results);

    await host.newGameCode();
    check(host.code !== code && fb.read('familyMatchGame/' + code) === null, 'new game code replaces the old room', results);
    check(fb.log.every(function (l) { return l.split(' ')[1].indexOf('familyMatchGame/') === 0; }), 'every request stayed under familyMatchGame', results);
  }

  async function main() {
    var results = [], error = null;
    try { await run(results); } catch (e) { error = e; }
    var lines = results.map(function (r) { return (r.ok ? 'PASS ' : 'FAIL ') + r.name; });
    if (error) lines.push('STOPPED: ' + error.message);
    lines.push(results.filter(function (r) { return r.ok; }).length + ' passed, ' + (error ? 'run failed' : '0 failed'));
    lines.push('Fake database only: this does not prove the real Firebase connection.');
    if (isNode) { console.log(lines.join('\n')); process.exitCode = error ? 1 : 0; }
    return { ok: !error, text: lines.join('\n') };
  }
  if (isNode) main(); else window.runMatchTests = main;
})();
