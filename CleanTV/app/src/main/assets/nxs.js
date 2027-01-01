/* v26 «إعدادات الواجهة»: a settings app laid out like a smart TV's own (sections on the side, the options in the middle) in the colours,
   fonts and corners of the chosen interface, with a live picture of the home screen that changes with every choice.
   The sections and their rows come from app.js (nxsCats); this file only draws them and moves the focus. ES5. */
(function () {
  'use strict';
  var C = null, el = null, open = false, cats = [], ci = 0, ri = 0, col = 'cat', rows = [], pvT = null, clockT = null;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function ic(n, s) { return window.NX ? NX.icon(n, s || 26, 1.8) : ''; }

  /* while one of the new interfaces shows the settings in its own design (nvs.js), what is meant for this page goes there */
  function nvs() { return !open && window.NVS && NVS.isOpen() ? NVS : null; }
  function build() {
    if (el) return;
    el = document.createElement('div'); el.id = 'nxs';
    el.innerHTML = '<div class="xs-head"><div class="xs-ic">' + ic('sliders', 40) + '</div><div><h1>إعدادات الواجهة</h1><p id="xsSub"></p></div><div class="xs-ver" id="xsVer"></div><div class="xs-x" title="إغلاق">✕</div></div>' +
      '<div class="xs-grid" id="xsGrid"></div><div class="xs-body"><nav class="xs-rail" id="xsRail"></nav><section class="xs-list"><h2 id="xsTitle"></h2><p id="xsDesc"></p><div class="xs-rows"><div id="xsRows"></div></div></section>' +
      '<aside class="xs-pv"><div class="xs-pv-l">' + ic('tv', 22) + ' المعاينة المباشرة <span id="xsPvName"></span></div><div class="xs-frame"><div id="xsPv"></div></div>' +
      '<div class="xs-keys"><span><b>↑↓</b> تنقّل</span><span><b>← →</b> تغيير القيمة</span><span><b>OK</b> اختيار</span><span><b>رجوع</b> للأقسام والخروج</span></div></aside></div>';
    $('stage').appendChild(el);
    wireTouch();
  }
  /* the first page of the settings: every part of the screen is a folder with all of its options inside */
  var GC = 4;
  function drawGrid() {
    el.classList.toggle('root', col === 'root');
    if (col !== 'root') { $('xsGrid').innerHTML = ''; return; }
    $('xsGrid').innerHTML = cats.map(function (c, i) {
      return '<div class="xs-fold' + (i === ci ? ' f' : '') + '"><div class="xs-fi">' + ic(c.ic, 44) + '</div><b>' + esc(c.t) + '</b><small>' + esc(c.sub || '') + '</small></div>';
    }).join('');
    $('xsTitle').textContent = ''; $('xsSub').textContent = 'اختر المجلد · OK للدخول';
  }
  function drawRail() {
    if (el) el.classList.toggle('root', col === 'root');
    if (col === 'root') { drawGrid(); return; }
    $('xsGrid').innerHTML = '';
    $('xsRail').innerHTML = cats.map(function (c, i) {
      return '<div class="xs-cat' + (i === ci ? ' on' : '') + (i === ci && col === 'cat' ? ' f' : '') + '">' + ic(c.ic, 28) + '<span>' + esc(c.t) + '</span></div>';
    }).join('');
  }
  function drawRows(keepScroll) {
    var c = cats[ci]; rows = c.rows() || [];
    if (ri >= rows.length) ri = rows.length - 1;
    if (ri < 0) ri = 0;
    while (rows[ri] && rows[ri].head && ri < rows.length - 1) ri++;
    $('xsTitle').textContent = c.t; $('xsDesc').textContent = c.sub || '';
    $('xsRows').innerHTML = rows.map(function (r, i) {
      if (r.card) return '<div class="xs-card">' + r.card + '</div>';
      if (r.head) return '<div class="xs-h">' + esc(r.label) + '</div>';
      var v = r.value == null ? '' : String(r.value);
      return '<div class="xs-row' + (i === ri && col === 'row' ? ' f' : '') + (/^✓/.test(v) ? ' sel' : '') + '"><div class="xs-l"><span>' + esc(r.label) + '</span>' + (r.desc ? '<small>' + esc(r.desc) + '</small>' : '') + '</div>' +
        (v ? '<div class="xs-v' + (/^(شغّال|شغّالة|مفعّل|ظاهر|✓)/.test(v) ? ' on' : '') + '">' + esc(v) + '</div>' : '') + '</div>';
    }).join('');
    scroll();
  }
  function scroll() {
    var box = $('xsRows'), f = box.querySelector('.xs-row.f') || box.children[ri];
    var y = f ? Math.max(0, f.offsetTop - 300) : 0;
    /* the first row that can take focus keeps the cards and headings above it on screen */
    var first = true; for (var k = 0; k < ri && rows && k < rows.length; k++) if (!rows[k].head && !rows[k].card) { first = false; break; }
    if (first && f && f.offsetTop < 700) y = 0;
    box.style.transform = 'translateY(' + (-y) + 'px)';
  }
  function head() {
    $('xsSub').textContent = col === 'root' ? 'اختر المجلد · OK للدخول' : 'الواجهة الحالية: ' + C.skinName();
    $('xsVer').textContent = 'الإصدار ' + C.version();
    $('xsPvName').textContent = '· ' + C.skinName();
  }
  /* the live picture: a copy of the real home screen (with its background), scaled into the frame */
  var SKIP = { nxs: 1, boot: 1, toast: 1, saver: 1, pairBox: 1, editHud: 1, profModal: 1, wizModal: 1, partyModal: 1, recapModal: 1, bedtimeModal: 1 };
  /* the small screen is only worth its memory where a choice changes what the home screen looks like */
  var PVCATS = { skin: 1, bg: 1, widgets: 1, toolbar: 1, look: 1, apps: 1 };
  function snap() {
    clearTimeout(pvT);
    var c = cats[ci], need = !!(c && (PVCATS[c.id] || c.pv));
    if (el) el.classList.toggle('nopv', !need);
    if (!need) { var b0 = $('xsPv'); if (b0 && b0.innerHTML) b0.innerHTML = ''; return; }
    pvT = setTimeout(function () {
      var box = $('xsPv'); if (!box || !open) return;
      /* an interface that is not on this box yet: its picture from the online library instead of a live copy */
      var rw = rows[ri];
      if (rw && rw.img) { var pn = $('xsPvName'); if (pn) pn.textContent = '· ' + rw.label; box.innerHTML = '<div class="xs-cloud"><img src="' + rw.img + '" alt=""><span>OK للتكبير وتفاصيل أكثر</span></div>'; return; }
      var frag = document.createElement('div'); frag.className = 'xs-shot';
      var kids = $('stage').children;
      for (var i = 0; i < kids.length; i++) {
        var k = kids[i]; if (SKIP[k.id] || (k.classList && k.classList.contains('modal'))) continue;
        var cl; if (k.id === 'nv' && window.NV) { cl = k.cloneNode(false); cl.innerHTML = NV.snapshot(); } else cl = k.cloneNode(true);
        frag.appendChild(cl);
      }
      box.innerHTML = ''; box.appendChild(frag);
    }, 140);
  }
  function enterCat(i) {
    if (i === ci) return;
    if (cats[ci] && cats[ci].leave) cats[ci].leave();
    var from = ci; ci = i; ri = 0; drawRail(); drawRows(); snap();
    if (window.moPlay) { moPlay($('xsTitle'), i > from ? 'mo-b' : 'mo-t', 450); moPlay($('xsRows'), 'mo-stag', 900); }
  }
  function act(k) {
    var r = rows[ri]; if (!r || r.head || !r.act) return;
    var res = r.act(k);
    if (!open) return;
    if (res === false || C.getLayer() !== 'nxs') { if (C.getLayer() !== 'nxs') hide(); return; }
    head(); drawRows(); snap();
  }
  function step(d) {
    var i = ri; do { i += d; } while (i >= 0 && i < rows.length && rows[i].head);
    if (i < 0 || i >= rows.length) return;
    ri = i; drawRows(); var r = rows[ri]; if (r && r.focus) { r.focus(); head(); snap(); }
  }
  function hide() {
    sh = null; var shEl = $('xsSheet'); if (shEl) { shEl.className = ''; shEl.innerHTML = ''; }
    open = false; clearInterval(clockT);
    if (el) { if (window.moClose) moClose(el); else el.classList.remove('on'); }
    var pv = $('xsPv'); if (pv) pv.innerHTML = '';   /* the copy of the home screen is dropped (memory, and no second set of ids) */
    document.body.classList.remove('nxs-on');
    if (cats[ci] && cats[ci].leave) cats[ci].leave();
  }
  /* touch: tap a section or a row; drag the rows up and down; the × in the corner closes */
  function upTo(t, cls) { while (t && t !== el && t.nodeType === 1) { if (t.classList.contains(cls)) return t; t = t.parentNode; } return null; }
  var dr = null;
  function wireTouch() {
    var box = el.querySelector('.xs-rows');
    box.addEventListener('touchstart', function (e) { var r = $('xsRows'); if (!e.touches || e.touches.length !== 1) return; var m = /translateY\((-?[\d.]+)px\)/.exec(r.style.transform || ''); dr = { y: e.touches[0].clientY, s: m ? +m[1] : 0, on: false, k: box.getBoundingClientRect().height / (box.offsetHeight || 1) }; }, { passive: true });
    box.addEventListener('touchmove', function (e) {
      if (!dr || !e.touches) return; var dy = (e.touches[0].clientY - dr.y) / dr.k;
      if (!dr.on && Math.abs(dy) > 10) { dr.on = true; $('xsRows').style.transition = 'none'; }
      if (!dr.on) return; e.preventDefault();
      var r = $('xsRows'), min = Math.min(0, box.clientHeight - r.scrollHeight - 20), s = Math.max(min, Math.min(0, dr.s + dy));
      r.style.transform = 'translateY(' + s + 'px)';
    }, { passive: false });
    var end = function () { if (dr && dr.on) { $('xsRows').style.transition = ''; window.__tSwiped = Date.now(); } dr = null; };
    box.addEventListener('touchend', end, { passive: true }); box.addEventListener('touchcancel', end, { passive: true });
  }
  function shTap(t) {
    var bb = upTo(t, 'xs-shb'), th = t && t.getAttribute && t.getAttribute('data-t');
    if (bb) shGo(+bb.getAttribute('data-i'));
    else if (th != null) { sh.i = +th; shDraw(); }
    else if (upTo(t, 'xs-ar')) { sh.i = (sh.i + (upTo(t, 'xs-ar').className.indexOf(' l') > 0 ? 1 : sh.imgs.length - 1)) % sh.imgs.length; shDraw(); }
    else if (!upTo(t, 'xs-sc')) shGo(1);
    return true;
  }
  function tapAt(t) {
    if (sh) return shTap(t);
    if (upTo(t, 'xs-x')) { NXS.close(); return true; }
    var fo = upTo(t, 'xs-fold');
    if (fo) { var fs = $('xsGrid').children, fi = Array.prototype.indexOf.call(fs, fo); if (fi >= 0) { ci = fi; NXS.key('ok'); } return true; }
    var c = upTo(t, 'xs-cat');
    if (c) { var cs = $('xsRail').children, i = Array.prototype.indexOf.call(cs, c); if (i >= 0) { col = 'cat'; enterCat(i); drawRail(); } return true; }
    var r = upTo(t, 'xs-row');
    if (r) {
      var all = $('xsRows').children, j = Array.prototype.indexOf.call(all, r); if (j < 0 || !rows[j] || rows[j].head) return true;
      var keep = $('xsRows').style.transform;
      col = 'row'; ri = j; drawRail(); drawRows(); $('xsRows').style.transform = keep;
      if (rows[ri].focus) { rows[ri].focus(); head(); snap(); }
      /* a tap is OK: a value that cycles moves on to the next one */
      act('ok'); if (open) $('xsRows').style.transform = keep;
      return true;
    }
    return !!upTo(t, 'xs-body') || !!upTo(t, 'xs-head') || !!upTo(t, 'xs-grid');
  }
  /* a picture sheet: the interface the user stands on is shown big (home screen and settings), with two choices under it */
  var sh = null;
  var SHCAP = ['الشاشة الرئيسية', 'التنقل بين التطبيقات', 'الودجات والتفاصيل', 'الإعدادات'];
  function shDraw() {
    var o = $('xsSheet'), host = nvs() ? $('nvs') : el; if (!o) { o = document.createElement('div'); o.id = 'xsSheet'; } if (o.parentNode !== host) host.appendChild(o);
    if (!sh) { o.className = ''; o.innerHTML = ''; return; }
    o.className = 'on';
    var n = sh.imgs.length, cur = sh.imgs[sh.i];
    o.innerHTML = '<div class="xs-sc"><h3>' + esc(sh.t) + '</h3><p>' + esc(sh.d || '') + '</p><div class="xs-meta">' + sh.meta.map(function (m) { return '<span><small>' + esc(m[0]) + '</small>' + esc(m[1]) + '</span>'; }).join('') + sh.sw.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('') + '</div>' +
      '<div class="xs-big' + (sh.z === 'img' ? ' f' : '') + '"><b class="xs-ar l">‹</b><figure><img src="' + cur + '" alt="" onerror="this.parentNode.className=\'bad\'"><figcaption>' + esc(SHCAP[sh.i] || '') + ' · ' + (sh.i + 1) + ' / ' + n + '</figcaption></figure><b class="xs-ar r">›</b></div>' +
      '<div class="xs-th">' + sh.imgs.map(function (u, i) { return '<img class="' + (i === sh.i ? 'on' : '') + '" data-t="' + i + '" src="' + u + '" alt="">'; }).join('') + '</div>' +
      '<div class="xs-sb"><button class="xs-shb' + (sh.z === 'btn' && sh.f === 0 ? ' f' : '') + '" data-i="0">' + esc(sh.y || 'تطبيق') + '</button><button class="xs-shb' + (sh.z === 'btn' && sh.f === 1 ? ' f' : '') + '" data-i="1">رجوع</button></div></div>';
  }
  function shGo(i) { var g = sh; sh = null; shDraw(); if (i === 0 && g && g.go) g.go(); }
  /* ← → flip the pictures, ↓ goes to the two buttons, ↑ back to the pictures */
  function shKey(k) {
    var n = sh.imgs.length;
    if (sh.z === 'img') {
      if (k === 'ArrowLeft') sh.i = (sh.i + 1) % n;
      else if (k === 'ArrowRight') sh.i = (sh.i + n - 1) % n;
      else if (k === 'ArrowDown') sh.z = 'btn';
      else if (k === 'ok') sh.z = 'btn';
      else if (k === 'back') return shGo(1);
    } else {
      if (k === 'ArrowLeft' || k === 'ArrowRight') sh.f = 1 - sh.f;
      else if (k === 'ArrowUp') sh.z = 'img';
      else if (k === 'ok') return shGo(sh.f);
      else if (k === 'back') return shGo(1);
    }
    shDraw();
  }
  var NXS = {
    sheetOn: function () { return !!sh; }, sheetKey: function (k) { if (sh) shKey(k); }, sheetTap: function (t) { if (sh) shTap(t); }, sheetOff: function () { sh = null; },
    sheet: function (o) { if (!open && !nvs()) return; sh = { t: o.title, d: o.desc, imgs: o.imgs || [], y: o.yes, go: o.go, f: 0, i: 0, z: 'img', meta: o.meta || [], sw: o.sw || [] }; shDraw(); },
    tap: function (t) { return open ? tapAt(t) : false; },
    init: function (api) { C = api; },
    open: function (cat) {
      if (window.NV && NV.on() && window.NVS) return NVS.open(cat);
      if (!C) return;
      build(); cats = C.cats(); ci = 0; ri = 0; col = 'root';
      if (cat) for (var i = 0; i < cats.length; i++) if (cats[i].id === cat) { ci = i; col = 'row'; }
      open = true; C.setLayer('nxs'); el.classList.add('on'); document.body.classList.add('nxs-on');
      head(); drawRail(); if (col !== 'root') { drawRows(); snap(); } else el.classList.add('nopv');
      if (window.moPlay) moPlay(col === 'root' ? $('xsGrid') : $('xsRows'), 'mo-stag', 900);
      clearInterval(clockT); clockT = setInterval(snap, 15000);
    },
    close: function () { if (!open) { if (nvs()) NVS.close(); return; } hide(); if (C.getLayer() === 'nxs') C.setLayer('main'); C.refreshNav(); if (window.NX && NX.on()) NX.refresh(true); },
    isOpen: function () { return open; },
    redraw: function () { if (open) { head(); drawRows(); snap(); } else if (nvs()) NVS.redraw(); },
    /* the apps section moves a row with the app it carries */
    moveRow: function (d) { if (nvs()) NVS.moveRow(d); else ri += d; },
    setRow: function (i) { if (nvs()) NVS.setRow(i); else ri = i; },
    key: function (k) {
      if (sh) return shKey(k);
      if (col === 'root') {
        var n = cats.length, j = ci;
        if (k === 'ArrowLeft') j = Math.min(n - 1, ci + 1);
        else if (k === 'ArrowRight') j = Math.max(0, ci - 1);
        else if (k === 'ArrowDown') j = Math.min(n - 1, ci + GC);
        else if (k === 'ArrowUp') j = Math.max(0, ci - GC);
        else if (k === 'ok') { col = 'row'; ri = 0; drawRail(); drawRows(); head(); snap(); var r0 = rows[ri]; if (r0 && r0.focus) r0.focus(); if (window.moPlay) moPlay($('xsRows'), 'mo-stag', 900); return; }
        else if (k === 'back') { NXS.close(); return; }
        if (j !== ci) { ci = j; drawGrid(); }
        return;
      }
      if (col === 'cat') {
        if (k === 'ArrowDown') enterCat(Math.min(cats.length - 1, ci + 1));
        else if (k === 'ArrowUp') enterCat(Math.max(0, ci - 1));
        else if (k === 'ok' || k === 'ArrowLeft') { col = 'row'; drawRail(); drawRows(); var r = rows[ri]; if (r && r.focus) { r.focus(); head(); snap(); } }
        else if (k === 'back') { col = 'root'; head(); drawRail(); }
        return;
      }
      if (k === 'ArrowDown') step(1);
      else if (k === 'ArrowUp') step(-1);
      else if (k === 'ok' || k === 'ArrowLeft' || k === 'ArrowRight') act(k);
      else if (k === 'back') { if (cats[ci] && cats[ci].leave) cats[ci].leave(); col = 'root'; head(); drawRail(); }
    }
  };
  window.NXS = NXS;
})();
