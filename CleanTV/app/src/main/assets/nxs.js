/* v26 «إعدادات الواجهة»: a settings app laid out like a smart TV's own (sections on the side, the options in the middle) in the colours,
   fonts and corners of the chosen interface, with a live picture of the home screen that changes with every choice.
   The sections and their rows come from app.js (nxsCats); this file only draws them and moves the focus. ES5. */
(function () {
  'use strict';
  var C = null, el = null, open = false, cats = [], ci = 0, ri = 0, col = 'cat', rows = [], pvT = null, clockT = null;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function ic(n, s) { return window.NX ? NX.icon(n, s || 26, 1.8) : ''; }

  function build() {
    if (el) return;
    el = document.createElement('div'); el.id = 'nxs';
    el.innerHTML = '<div class="xs-head"><div class="xs-ic">' + ic('sliders', 40) + '</div><div><h1>إعدادات الواجهة</h1><p id="xsSub"></p></div><div class="xs-ver" id="xsVer"></div><div class="xs-x" title="إغلاق">✕</div></div>' +
      '<div class="xs-body"><nav class="xs-rail" id="xsRail"></nav><section class="xs-list"><h2 id="xsTitle"></h2><p id="xsDesc"></p><div class="xs-rows"><div id="xsRows"></div></div></section>' +
      '<aside class="xs-pv"><div class="xs-pv-l">' + ic('tv', 22) + ' المعاينة المباشرة <span id="xsPvName"></span></div><div class="xs-frame"><div id="xsPv"></div></div>' +
      '<div class="xs-keys"><span><b>↑↓</b> تنقّل</span><span><b>← →</b> تغيير القيمة</span><span><b>OK</b> اختيار</span><span><b>رجوع</b> للأقسام والخروج</span></div></aside></div>';
    $('stage').appendChild(el);
    wireTouch();
  }
  function drawRail() {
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
    box.style.transform = 'translateY(' + (-y) + 'px)';
  }
  function head() {
    $('xsSub').textContent = 'الواجهة الحالية: ' + C.skinName();
    $('xsVer').textContent = 'الإصدار ' + C.version();
    $('xsPvName').textContent = '· ' + (cats[ci] && cats[ci].pv ? 'شاشة التوقف' : C.skinName());
  }
  /* the live picture: a copy of the real home screen (with its background), scaled into the frame */
  var SKIP = { nxs: 1, boot: 1, toast: 1, saver: 1, pairBox: 1, editHud: 1, profModal: 1, wizModal: 1, partyModal: 1, recapModal: 1, bedtimeModal: 1 };
  /* a section can show something else than the home screen: the screensaver looks show the look under the focus, running live */
  function lookPv(box) {
    var c = cats[ci], v = c && c.pv ? c.pv(col === 'row' ? rows[ri] : null) : null;
    if (!v) { box.removeAttribute('data-pv'); return false; }
    if (box.getAttribute('data-pv') === v) return true;
    box.setAttribute('data-pv', v);
    box.innerHTML = '<iframe class="xs-shot" src="saver.html?inline=1&look=' + encodeURIComponent(v) + '" style="width:1920px;height:1080px;border:0;background:#000" tabindex="-1"></iframe>';
    return true;
  }
  function snap() {
    clearTimeout(pvT);
    pvT = setTimeout(function () {
      var box = $('xsPv'); if (!box || !open) return;
      if (lookPv(box)) return;
      var frag = document.createElement('div'); frag.className = 'xs-shot';
      var kids = $('stage').children;
      for (var i = 0; i < kids.length; i++) {
        var k = kids[i]; if (SKIP[k.id] || (k.classList && k.classList.contains('modal'))) continue;
        var cl = k.cloneNode(true); frag.appendChild(cl);
      }
      box.innerHTML = ''; box.appendChild(frag);
    }, cats[ci] && cats[ci].pv ? 650 : 140);
  }
  function enterCat(i) {
    if (i === ci) return;
    if (cats[ci] && cats[ci].leave) cats[ci].leave();
    ci = i; ri = 0; drawRail(); drawRows(); snap();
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
    ri = i; drawRows(); var r = rows[ri]; if (r && r.focus) { r.focus(); head(); snap(); } else if (cats[ci] && cats[ci].pv) snap();
  }
  function hide() {
    open = false; clearInterval(clockT);
    if (el) el.classList.remove('on');
    var pv = $('xsPv'); if (pv) { pv.innerHTML = ''; pv.removeAttribute('data-pv'); }   /* the copy of the home screen is dropped (memory, and no second set of ids) */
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
  function tapAt(t) {
    if (upTo(t, 'xs-x')) { NXS.close(); return true; }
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
    return !!upTo(t, 'xs-body') || !!upTo(t, 'xs-head');
  }
  var NXS = {
    tap: function (t) { return open ? tapAt(t) : false; },
    init: function (api) { C = api; },
    open: function (cat) {
      if (!C) return;
      build(); cats = C.cats(); ci = 0; ri = 0; col = 'cat';
      if (cat) for (var i = 0; i < cats.length; i++) if (cats[i].id === cat) { ci = i; col = 'row'; }
      open = true; C.setLayer('nxs'); el.classList.add('on'); document.body.classList.add('nxs-on');
      head(); drawRail(); drawRows(); snap();
      clearInterval(clockT); clockT = setInterval(snap, 15000);
    },
    close: function () { if (!open) return; hide(); if (C.getLayer() === 'nxs') C.setLayer('main'); C.refreshNav(); if (window.NX && NX.on()) NX.refresh(true); },
    isOpen: function () { return open; },
    /* the apps section moves a row with the app it carries */
    moveRow: function (d) { ri += d; },
    setRow: function (i) { ri = i; },
    key: function (k) {
      if (col === 'cat') {
        if (k === 'ArrowDown') enterCat(Math.min(cats.length - 1, ci + 1));
        else if (k === 'ArrowUp') enterCat(Math.max(0, ci - 1));
        else if (k === 'ok' || k === 'ArrowLeft') { col = 'row'; drawRail(); drawRows(); var r = rows[ri]; if (r && r.focus) { r.focus(); head(); snap(); } else if (cats[ci] && cats[ci].pv) snap(); }
        else if (k === 'back') NXS.close();
        return;
      }
      if (k === 'ArrowDown') step(1);
      else if (k === 'ArrowUp') step(-1);
      else if (k === 'ok' || k === 'ArrowLeft' || k === 'ArrowRight') act(k);
      else if (k === 'back') { if (cats[ci] && cats[ci].leave) cats[ci].leave(); col = 'cat'; drawRail(); drawRows(); head(); snap(); }
    }
  };
  window.NXS = NXS;
})();
