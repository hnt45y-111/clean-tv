/* v26 touch screens: the launcher also works with a finger.
   A tap opens the part under it (home, settings, lists, Quran, backgrounds, power); dragging slides the apps row and the settings.
   On the screens built only for the remote (قنواتي، الأفلام، تواصل…) a small remote appears in the corner: back, home, the arrows and OK.
   Nothing shows on a TV that is never touched. ES5. */
(function () {
  'use strict';
  var T = function () { return window.__touchApi; };
  var bar = null, pad = false, auto = false;
  var I = {
    back: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
    pad: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>',
    up: '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>', down: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>', right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>'
  };
  function build() {
    if (bar) return;
    bar = document.createElement('div'); bar.id = 'tbar';
    bar.innerHTML = '<div class="tb-pad"><b data-k="ArrowUp" class="u">' + I.up + '</b><b data-k="ArrowLeft" class="l">' + I.left + '</b><b data-k="ok" class="c">OK</b><b data-k="ArrowRight" class="r">' + I.right + '</b><b data-k="ArrowDown" class="d">' + I.down + '</b></div>' +
      '<div class="tb-row"><b data-k="back">' + I.back + '<span>رجوع</span></b><b data-k="home">' + I.home + '<span>الرئيسية</span></b><b data-k="pad" class="tg">' + I.pad + '<span>ريموت</span></b></div>';
    (document.getElementById('stage') || document.body).appendChild(bar);
    var press = function (e) {
      var b = e.target; while (b && b !== bar && !b.getAttribute('data-k')) b = b.parentNode;
      if (!b || b === bar) return;
      e.preventDefault(); e.stopPropagation();
      var k = b.getAttribute('data-k'), api = T(); if (!api) return;
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      if (k === 'pad') { pad = !pad; auto = false; bar.classList.toggle('open', pad); return; }
      if (k === 'home') api.home(); else api.key(k);
      sync();
    };
    bar.addEventListener('click', press, true);
  }
  /* the remote opens by itself on the screens that have no tap of their own */
  var REMOTE_ONLY = { live: 1, vod: 1, home: 1, chat: 1, wiz: 1, prof: 1, party: 1, edit: 1, pin: 1 };
  function sync() {
    var api = T(); if (!bar || !api) return;
    var l = api.layer();
    bar.classList.toggle('far', l === 'main');
    if (REMOTE_ONLY[l] && !pad) { pad = true; auto = true; bar.classList.add('open'); }
    if (!REMOTE_ONLY[l] && pad && auto) { pad = false; auto = false; bar.classList.remove('open'); }
  }
  document.addEventListener('touchstart', function () {
    if (!document.body.classList.contains('touch')) { document.body.classList.add('touch'); build(); }
    setTimeout(sync, 350);
  }, { passive: true, capture: true });
  document.addEventListener('click', function (e) {
    var api = T(); if (!api || (bar && bar.contains(e.target))) return;
    if (window.__tSwiped && Date.now() - window.__tSwiped < 300) { e.preventDefault(); e.stopPropagation(); return; }
    if (api.tap(e.target)) { e.preventDefault(); e.stopPropagation(); }
    setTimeout(sync, 300);
  }, true);
  setInterval(sync, 1500);
})();
