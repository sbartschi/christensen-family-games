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
  function qrSvg(text) {
    var q = window.qrcode(0, 'M');
    q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
  }
  /* Pop-up over the game. It lives outside the game screen, so polling never closes it. */
  var modalReturn = null;
  function closeModal() {
    var m = document.getElementById('modal');
    if (!m) return;
    m.parentNode.removeChild(m);
    if (modalReturn && modalReturn.focus) modalReturn.focus();
  }
  /* actions: [{label, cls, run}]. A button without "run" just closes the pop-up. */
  function modal(title, body, actions) {
    closeModal();
    modalReturn = document.activeElement;
    var m = document.createElement('div');
    m.id = 'modal';
    m.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><h2 id="modalTitle">' + esc(title) + '</h2>' + body + '<div class="sheet-btns"></div></div>';
    actions.forEach(function (a) {
      var b = document.createElement('button');
      b.className = 'btn ' + (a.cls || '');
      b.textContent = a.label;
      b.onclick = function () { closeModal(); if (a.run) a.run(); };
      m.querySelector('.sheet-btns').appendChild(b);
    });
    m.addEventListener('click', function (e) { if (e.target === m) closeModal(); });
    document.body.appendChild(m);
    m.querySelector('button').focus();
  }
  function showJoin(url, code) {
    modal('Join or rejoin',
      '<div class="qr-big">' + qrSvg(url) + '</div><p>Scan with a phone camera, or enter this code on the games page</p><div class="code-big">' + esc(code) + '</div>' +
      '<p>Dropped out? Scan, then tap your own name. Your score is saved.</p>',
      [{ label: 'Close' }]);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
  /* Positions of the names in alphabetical order. Only the display is sorted; positions identify players. */
  function az(names) {
    return names.map(function (_, i) { return i; }).sort(function (a, b) { return names[a].localeCompare(names[b]); });
  }
  window.UI = { az: az, esc: esc, avatar: avatar, toast: toast, status: status, every: every, qrSvg: qrSvg, modal: modal, closeModal: closeModal, showJoin: showJoin };
})();
