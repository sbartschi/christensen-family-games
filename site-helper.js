/* Site helper for the Christensen Family Games site.
   1. Adds an "All games" button, pinned top-left, on host and teacher screens (never on phones or join pages)
   2. Exposes window.sgConfetti() for final leaderboards; it does nothing when the device is set to reduce motion */
(function () {
  var inFrame = false;
  try { inFrame = window.parent !== window; } catch (e) { inFrame = true; }

  function isPlayerPage() {
    return /(^|\/)play\.html$/.test(location.pathname) || /[?&](play|join)=/.test(location.search);
  }

  var css = document.createElement('style');
  css.textContent =
    'html.sg-home{--sg-top:44px;padding-top:var(--sg-top)}' +
    '#sgHome{position:fixed;left:12px;top:calc(8px + env(safe-area-inset-top,0px));z-index:9998;display:inline-flex;align-items:center;gap:6px;' +
    'font:800 13px/1 Figtree,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#FBF1DC;background:rgba(7,34,44,.9);' +
    'border:1px solid rgba(251,241,220,.35);border-radius:999px;padding:8px 13px;text-decoration:none;box-shadow:0 6px 16px rgba(0,0,0,.25)}' +
    '#sgHome:hover{border-color:#FF9A3D}#sgHome:focus-visible{outline:3px solid #FF9A3D;outline-offset:2px}' +
    '@media (max-width:700px){#sgHome{display:none}html.sg-home{--sg-top:0px}}' +
    '#sgConfetti{position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:99999}';
  document.head.appendChild(css);

  if (!inFrame && !isPlayerPage()) {
    document.documentElement.classList.add('sg-home');
    var a = document.createElement('a');
    a.id = 'sgHome';
    a.href = '../';
    a.textContent = '\u2190 All games';
    a.setAttribute('aria-label', 'Back to all family games');
    document.body.appendChild(a);
  }

  window.sgConfetti = function () {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var c = document.getElementById('sgConfetti');
    if (!c) {
      c = document.createElement('canvas');
      c.id = 'sgConfetti';
      c.setAttribute('aria-hidden', 'true');
      document.body.appendChild(c);
    }
    var ctx = c.getContext('2d'), W = (c.width = innerWidth), H = (c.height = innerHeight);
    var cols = ['#FF9A3D', '#E8527A', '#2FA37C', '#E7A93B', '#FBF1DC', '#46B085'], P = [];
    for (var i = 0; i < 180; i++) {
      P.push({
        x: Math.random() * W, y: -20 - Math.random() * H * 0.5,
        w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
        vy: 2 + Math.random() * 3, vx: -1.5 + Math.random() * 3,
        r: Math.random() * 6, vr: -0.2 + Math.random() * 0.4, c: cols[i % cols.length]
      });
    }
    var t0 = performance.now();
    (function frame(now) {
      ctx.clearRect(0, 0, W, H);
      var alive = false;
      P.forEach(function (p) {
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        if (p.y < H + 20) alive = true;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (alive && now - t0 < 6000) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    })(t0);
  };
})();
