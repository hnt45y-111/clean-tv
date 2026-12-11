/* The side bar every interface shares (ES5). Its look follows the interface in use: colours, font and corners
   come from the --s-* variables nx.js paints, and data-sf adds the interface's own touch (side.css).
   Old interfaces: hidden; Right at the edge of the screen (or the Menu key) slides it in.
   The professional interfaces (VARS[id].side === 'pin'): always on the screen, Right at the edge moves into it.
   Opening الأفلام / المسلسلات / القنوات / المفضلة keeps it docked next to قنواتي. */
(function () {
  'use strict';
  var I = {
    home: '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>',
    film: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 7l3-4h3l-3 4m5 0l3-4h3l-3 4"/>',
    ser: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M8 2l4 4 4-4M10 10v5l4-2.5z"/>',
    live: '<circle cx="12" cy="12" r="2"/><path d="M8 8a6 6 0 000 8m8-8a6 6 0 010 8M5 5a10 10 0 000 14m14-14a10 10 0 010 14"/>',
    apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5A2.5 2.5 0 006.5 23H20v-5"/><path d="M12 7v6M9 10h6"/>',
    game: '<path d="M6 8h12a4 4 0 014 4v2a3 3 0 01-5.2 2L15 14H9l-1.8 2A3 3 0 012 14v-2a4 4 0 014-4z"/><path d="M7 11v3M5.5 12.5h3"/>',
    fav: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
    set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>'
  };
  var ITEMS = [['home', 'home', 'الرئيسية'], ['m', 'film', 'الأفلام'], ['s', 'ser', 'المسلسلات'], ['live', 'live', 'القنوات المباشرة'], ['apps', 'apps', 'التطبيقات'], ['quran', 'book', 'القرآن الكريم'], ['my', 'fav', 'المفضلة'], ['set', 'set', 'الإعدادات']];
  var METRO = ['#e4002b', '#1e6fd9', '#00a651', '#f7a600', '#8e44ad', '#e4002b', '#1e6fd9', '#00a651'];
  var GAMES = /game|xbox|geforce|boosteroid|steam|moonlight|luna|play\.games|pubg|fifa|emulat/i;
  /* which touch each interface gets; the professional ones say it themselves in their VARS (sf) */
  var SF = { sh56: 'retro', jareeda: 'rule', mihrab: 'arch', ataba: 'arch', hijri: 'arch', salat: 'arch', mushaf: 'arch', neon: 'neon', arcade: 'neon', astro: 'neon', malab: 'skew', bulletin: 'news', metro: 'metro', room: 'wood' };
  var el = null, fi = 0, act = 0, from = 'main';
  function $(id) { return document.getElementById(id); }
  function body() { return document.body.classList; }
  function sid() { return window.NX && NX.on() ? NX.id() : ''; }
  function vars() { var id = sid(); return (id && window.NX && NX.vars[id]) || {}; }
  function flavour() { var id = sid(), v = vars(); if (v.sf) return v.sf; if (SF[id]) return SF[id]; if (/^(cl|na|pl)_/.test(id)) return 'glass'; return ''; }
  function pinned() { return vars().side === 'pin'; }
  function build() {
    if (el) return el;
    el = document.createElement('div'); el.id = 'side';
    var h = '<div class="sd-deco"></div>';
    ITEMS.forEach(function (it, i) { h += '<div class="sd-it" data-i="' + i + '" style="--mc:' + METRO[i] + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + I[it[1]] + '</svg><b>' + it[2] + '</b></div>'; });
    h += '<div class="sd-hint">↑↓ للتنقل · OK للفتح · رجوع للإغلاق</div>';
    el.innerHTML = h;
    ($('stage') || document.body).appendChild(el);
    el.addEventListener('click', function (e) { var t = e.target; while (t && t !== el && !(t.classList && t.classList.contains('sd-it'))) t = t.parentNode; if (t && t !== el) { fi = +t.getAttribute('data-i'); go(); } });
    return el;
  }
  function paint() {
    build(); el.setAttribute('data-sf', flavour());
    var its = el.querySelectorAll('.sd-it');
    for (var i = 0; i < its.length; i++) { its[i].classList.toggle('f', i === fi); its[i].classList.toggle('on', i === act); }
    /* a wide font (Orbitron, Lalezar) must not cut a name: shrink that one name until it fits */
    if (true) {
      var bs = el.querySelectorAll('.sd-it b');
      for (var j = 0; j < bs.length; j++) { bs[j].style.fontSize = ''; var fs = 31; while (bs[j].scrollWidth > bs[j].clientWidth + 1 && fs > 20) { fs -= 1; bs[j].style.fontSize = fs + 'px'; } }
    }
  }
  /* ---- قنواتي and the player take the interface's colours: its accent on a dark surface made from its own colours ---- */
  function rgb(h) { var m = /^#([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function hex(c) { return '#' + c.map(function (x) { x = Math.max(0, Math.min(255, Math.round(x))); return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function lum(c) { return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
  var lastTh = '';
  function theme() {
    var st = document.documentElement.style, id = sid(), v = vars(), keys = ['--hx-acc', '--hx-acc-rgb', '--hx-bg', '--hx-bg-rgb', '--hx-panel', '--hx-panel2', '--hx-on-acc', '--hx-head', '--hx-font', '--hx-ink', '--hx-ink2', '--hx-line', '--hx-r', '--hx-photo'];
    var acc = rgb(v.acc), bg = rgb(v.bg), ink = rgb(v.ink);
    body().remove('hx-th'); document.body.removeAttribute('data-sf');
    if (!id || !acc || !bg || !ink) { keys.forEach(function (k) { st.removeProperty(k); }); save('', '', '', '', ''); return; }
    /* قنواتي: exactly the interface's own palette */
    var pan = rgb(v.panel) || mix(bg, ink, 0.07), pan2 = mix(pan, ink, 0.1);
    st.setProperty('--hx-acc', v.acc); st.setProperty('--hx-acc-rgb', acc.join(','));
    st.setProperty('--hx-bg', v.bg); st.setProperty('--hx-bg-rgb', bg.join(','));
    st.setProperty('--hx-panel', hex(pan)); st.setProperty('--hx-panel2', hex(pan2));
    st.setProperty('--hx-ink', v.ink); st.setProperty('--hx-ink2', v.ink2 || hex(mix(ink, bg, 0.35))); st.setProperty('--hx-line', v.line || hex(mix(bg, ink, 0.2)));
    st.setProperty('--hx-on-acc', lum(acc) > 0.55 ? hex(mix(bg, [0, 0, 0], lum(bg) > 0.5 ? 0.85 : 0.3)) : '#ffffff');
    st.setProperty('--hx-font', v.font || "'Tajawal'"); st.setProperty('--hx-head', v.head || v.font || "'Tajawal'"); st.setProperty('--hx-r', v.r || '18px');
    if (v.photo) st.setProperty('--hx-photo', 'url("' + v.photo + '")'); else st.removeProperty('--hx-photo');
    body().add('hx-th'); document.body.setAttribute('data-sf', flavour());
    /* the native player draws over the picture: it keeps a dark surface made from the interface's colours */
    var dbg = lum(bg) > 0.22 ? mix(lum(ink) < 0.3 ? ink : bg, [0, 0, 0], 0.5) : bg, pacc = lum(acc) < 0.32 ? mix(acc, [255, 255, 255], 0.35) : acc;
    var tint = mix(dbg, pacc, 0.06);
    save(hex(pacc), hex(dbg), hex(mix(tint, [255, 255, 255], 0.06)), hex(mix(tint, [255, 255, 255], 0.12)), lum(pacc) > 0.55 ? hex(mix(dbg, [0, 0, 0], 0.3)) : '#ffffff');
  }
  /* the native player reads these when it opens */
  function save(a, b, p1, p2, o) {
    var sig = [a, b, p1, p2, o].join('|'); if (sig === lastTh) return; lastTh = sig;
    var A = window.Android; if (!A || !A.setPref) return;
    try { A.setPref('thAcc', a); A.setPref('thBg', b); A.setPref('thPan', p1); A.setPref('thPan2', p2); A.setPref('thOn', o); } catch (e) {}
  }
  /* the interface changed: the bar takes its look, and a professional interface keeps it on the screen */
  function sync() { build(); body().toggle('side-pin', pinned()); paint(); theme(); }
  function layer() { return window.__getLayer ? window.__getLayer() : 'main'; }
  function setLayer(l) { if (window.__setLayer) window.__setLayer(l); }
  function open() {
    if (vars().side === 'own' && !body().contains('side-dock')) return;   /* a professional interface has its own menu on the screen */
    sync(); from = layer(); fi = act;
    body().add(body().contains('side-dock') || pinned() ? 'side-focus' : 'side-open');
    setLayer('side'); paint();
  }
  function leave() {
    body().remove('side-open'); body().remove('side-focus');
    setLayer(window.Hub && Hub.on() ? 'hub' : (from === 'side' ? 'main' : from));
  }
  function hubOpen(tab) {
    act = ITEMS.map(function (x) { return x[0]; }).indexOf(tab); if (act < 0) act = 0;
    body().remove('side-open'); body().remove('side-focus'); body().remove('side-dock'); paint();
    if (window.__okBlock) window.__okBlock(1200);
    setLayer('main');
    setTimeout(function () { try { if (window.Hub) Hub.open(tab); } catch (e) { document.body.classList.remove('hub-on'); } }, 60);
  }
  function go() {
    var id = ITEMS[fi][0]; act = fi;
    if (id === 'm' || id === 's' || id === 'live' || id === 'my') return hubOpen(id);
    body().remove('side-open'); body().remove('side-focus');
    if (window.Hub && Hub.on()) Hub.close();
    body().remove('side-dock'); setLayer('main'); act = 0; paint();
    if (id === 'home') { if (window.NX && NX.on()) NX.home(); return; }
    if (id === 'apps') { if (window.__appsList) window.__appsList('كل التطبيقات', null); return; }
    if (id === 'quran') { if (window.openQuran) window.openQuran(); return; }
    if (id === 'set') { if (window.NXS && NXS.open) NXS.open(); else if (window.openSettings) window.openSettings(); }
  }
  function key(k) {
    if (k === 'ArrowUp') { fi = (fi + ITEMS.length - 1) % ITEMS.length; paint(); }
    else if (k === 'ArrowDown') { fi = (fi + 1) % ITEMS.length; paint(); }
    else if (k === 'ok') go();
    else if (k === 'back' || k === 'ArrowLeft') leave();
  }
  /* inside قنواتي: Right that moves nothing (the focus stayed where it was) steps into the docked bar */
  function hubKey(k) {
    return false;   /* the section takes the whole screen; Back returns to the home with the bar */
    if (k !== 'ArrowRight' || !body().contains('side-dock')) return false;
    var f = document.querySelector('#hubModal .focus'), r0 = f ? f.getBoundingClientRect() : null, t0 = f ? f.textContent : '';
    Hub.key(k);
    var g = document.querySelector('#hubModal .focus'), r1 = g ? g.getBoundingClientRect() : null;
    if (!r0 || r0 && r1 && Math.abs(r0.left - r1.left) < 2 && Math.abs(r0.top - r1.top) < 2 && t0 === (g ? g.textContent : '')) open();
    return true;
  }
  window.Side = {
    open: open, close: leave, key: key, hubKey: hubKey, sync: sync, go: function (i) { fi = i; go(); },
    isOpen: function () { return layer() === 'side'; },
    /* qanawati closed by its own Back: the bar is no longer docked */
    hubClosed: function () { body().remove('side-dock'); body().remove('side-focus'); act = 0; if (el) paint(); }
  };
  /* the remote's Menu key opens the bar from anywhere on the home screen */
  document.addEventListener('keydown', function (e) {
    if (!(e.key === 'ContextMenu' || e.key === 'Menu' || e.keyCode === 93 || e.keyCode === 82)) return;
    var l = layer(); if (l !== 'main' && l !== 'side') return;
    e.preventDefault(); e.stopPropagation();
    if (l === 'side') leave(); else open();
  }, true);
  var hc = window.__closeHub;
  window.__closeHub = function () { if (hc) hc.apply(this, arguments); window.Side.hubClosed(); };
  if (window.NX && !NX._sideUse) { var u = NX.use; NX._sideUse = 1; NX.use = function () { var r = u.apply(NX, arguments); try { sync(); } catch (e) {} return r; }; }
  try { document.fonts.ready.then(function () { if (el) paint(); }); } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();
})();
