/* Question edits made on preview.html. They are saved online per family and laid over the built-in text.
   Each edit is keyed by the original text, so changing or reordering the source files cannot attach it to the wrong question. */
window.Edits = (function () {
  var BASE = 'https://penny-project-fb5da-default-rtdb.firebaseio.com/familyMatchGame/edits/';
  var all = {};
  function key(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return 'k' + h + '_' + t.length; }
  function get(ns, original) { var v = (all[ns] || {})[key(original)]; return v === undefined ? original : v; }
  return {
    key: key, get: get,
    load: function (family) {
      var timeout = new Promise(function (r) { setTimeout(function () { r(null); }, 5000); });
      var read = fetch(BASE + family + '.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      return Promise.race([read, timeout]).then(function (d) { all = d || {}; return all; });
    },
    /* value null removes the edit */
    save: function (family, ns, original, value) {
      return fetch(BASE + family + '/' + ns + '/' + key(original) + '.json', value === null ? { method: 'DELETE' } : { method: 'PUT', body: JSON.stringify(value) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          all[ns] = all[ns] || {};
          if (value === null) delete all[ns][key(original)]; else all[ns][key(original)] = value;
        });
    },
    list: function (ns, arr) { arr.forEach(function (t, i) { arr[i] = get(ns, t); }); },
    questions: function (qs) { qs.forEach(function (q) { q.label = get('label', q.label); q.game = get('match', q.game); }); }
  };
})();
