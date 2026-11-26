/* Screen helpers shared by host.html and play.html. */
(function () {
  'use strict';
  var COLORS = ['#B3263E', '#17503A', '#2E6DA4', '#8A5A00', '#6B3FA0', '#B25B1E', '#0F7B7B'];
  var toastTimer, wasOnline = true;

  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function avatar(name) {
    var h = 0;
    for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % COLORS.length;
    return '<span class="av" aria-hidden="true" style="background:' + COLORS[h] + '">' + esc(name.charAt(0)) + '</span>';
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3500);
  }
  function status(online, error) {
    document.getElementById('offline').hidden = online;
    if (online !== wasOnline) {
      toast(online ? 'Back online' :
        error && (error.status === 401 || error.status === 403) ? 'Permission denied by the database' :
        'Connection problem. Trying again.');
    }
    wasOnline = online;
  }
  /* Call fn, wait for it to finish, wait one second, repeat. */
  function every(fn) {
    var timer, busy = false;
    function go() {
      clearTimeout(timer);
      if (busy) return;
      busy = true;
      fn().catch(function (e) { console.warn(e.message); }).then(function () {
        busy = false;
        timer = setTimeout(go, 1000);
      });
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) go(); });
    go();
  }
  window.UI = { esc: esc, avatar: avatar, toast: toast, status: status, every: every };
})();
