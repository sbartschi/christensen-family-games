/* Turns the saved sign-ups into game data. The newest sign-up for a name wins. */
(function (root) {
  'use strict';
  function clean(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 60); }
  function build(signups, questions) {
    var byName = Object.create(null), order = [];
    var list = Object.keys(signups || {}).map(function (k) { return signups[k]; })
      .filter(function (s) { return s && clean(s.name) && s.answers; })
      .sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    list.forEach(function (s) {
      var k = clean(s.name).toLowerCase();
      /* A name keeps its first position, so players already in a game do not shift. */
      if (!byName[k]) order.push(k);
      byName[k] = s;
    });
    /* Answers that differ only by capitals or periods share one spelling. */
    var spelling = questions.map(function () { return Object.create(null); });
    var people = order.map(function (k) {
      var s = byName[k];
      return { n: clean(s.name), a: questions.map(function (q, i) {
        var v = clean(s.answers[q.id]) || '(no answer)';
        var same = v.toLowerCase().replace(/[.’']/g, '');
        return spelling[i][same] || (spelling[i][same] = v);
      }) };
    });
    var ideas = list.map(function (s) { return clean(s.suggestion); }).filter(function (v, i, all) { return v && all.indexOf(v) === i; });
    return { questions: questions.map(function (q) { return q.game; }), people: people, suggestions: ideas };
  }
  function load() {
    var c = root.GAME_CONFIG;
    var edits = root.Edits ? root.Edits.load('bartschi') : Promise.resolve();
    return root.fetch(c.databaseURL + '/' + c.root + '/signups.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('Database error ' + r.status);
      return r.json();
    }).then(function (s) {
      return edits.then(function () {
        if (root.Edits) root.Edits.questions(root.FAMILY_QUESTIONS);
        return build(s, root.FAMILY_QUESTIONS);
      });
    });
  }
  var api = { build: build, load: load, clean: clean };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Roster = api;
})(typeof window !== 'undefined' ? window : globalThis);
