/* «المصحف مع التلاوة»: an optional download. Once it is on the box, the surah being recited opens as a Mushaf page
   and a mark follows the ayah being read. The text is not inside the app: it is downloaded once (about 1.3 MB) and kept
   in the WebView's IndexedDB, so the people who do not want it carry nothing.
   The mark follows the recitation by its length: each ayah takes a share of the surah's time in proportion to its letters,
   plus a short pause after it. That works with every reciter. ES5 on purpose (old TV WebViews). */
(function () {
  'use strict';
  var URL = 'https://raw.githubusercontent.com/hnt45y-111/clean-tv/main/packs/mushaf-uthmani.json';
  var DB = 'cleantv-mushaf', ST = 'k', KEY = 'text';
  var C = null, text = null, state = 'none', pct = 0;
  var rd = { open: false, s: -1, ay: -1, w: null, total: 0, shift: 0, manual: 0, el: null, inner: null, focus: 0, timer: null };
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var AR = function (n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }); };
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }

  /* ---------------- storage: IndexedDB (big enough and kept), localStorage only as a fallback */
  function idb(cb) {
    try {
      var r = window.indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
      r.onsuccess = function () { cb(r.result); };
      r.onerror = function () { cb(null); };
    } catch (e) { cb(null); }
  }
  function put(str, cb) {
    idb(function (db) {
      if (!db) { try { localStorage.setItem('mushafText', str); cb(true); } catch (e) { cb(false); } return; }
      try { var tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).put(str, KEY); tx.oncomplete = function () { cb(true); }; tx.onerror = function () { cb(false); }; } catch (e) { cb(false); }
    });
  }
  function get(cb) {
    idb(function (db) {
      if (!db) { cb(ls('mushafText')); return; }
      try { var q = db.transaction(ST, 'readonly').objectStore(ST).get(KEY); q.onsuccess = function () { cb(q.result || ls('mushafText')); }; q.onerror = function () { cb(null); }; } catch (e) { cb(null); }
    });
  }
  function del(cb) {
    ls('mushafText', null); ls('mushafReady', null);
    idb(function (db) { if (!db) return cb && cb(); try { var tx = db.transaction(ST, 'readwrite'); tx.objectStore(ST).delete(KEY); tx.oncomplete = function () { if (cb) cb(); }; } catch (e) { if (cb) cb(); } });
  }
  function valid(o) { if (!o || !o.s || o.s.length !== 114) return false; var n = 0; for (var i = 0; i < 114; i++) n += o.s[i].length; return n === 6236; }

  function load(cb) {
    if (text) return cb(true);
    get(function (str) { try { var o = JSON.parse(str); if (valid(o)) { text = o.s; state = 'ready'; return cb(true); } } catch (e) {} state = 'none'; ls('mushafReady', null); cb(false); });
  }
  function download(done) {
    if (state === 'downloading') return;
    state = 'downloading'; pct = 0; paint();
    var x = new XMLHttpRequest();
    x.open('GET', URL + '?t=' + Math.floor(Date.now() / 86400000), true);
    x.timeout = 120000;
    x.onprogress = function (e) { pct = e.lengthComputable ? Math.round(e.loaded / e.total * 100) : Math.min(95, Math.round(e.loaded / 13500)); paint(); };
    x.onload = function () {
      var o = null; try { o = JSON.parse(x.responseText); } catch (e) {}
      if (x.status !== 200 || !valid(o)) { state = 'none'; paint(); C.toast('ما تحمّل المصحف · تأكد من الإنترنت وجرّب مرة ثانية'); return; }
      put(JSON.stringify(o), function (ok) {
        if (!ok) { state = 'none'; paint(); C.toast('ما كدر يخزن المصحف على الجهاز'); return; }
        text = o.s; state = 'ready'; ls('mushafReady', '1'); C.toast('تحمّل المصحف ✓ صار يفتح ويّا التلاوة'); if (done) done();
      });
    };
    x.onerror = x.ontimeout = function () { state = 'none'; paint(); C.toast('ما تحمّل المصحف · تأكد من الإنترنت'); };
    x.send();
  }

  /* ---------------- where the reciter is: each ayah's share of the surah, by its letters */
  function weight(a) { return a.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ\s]/g, '').length + 9; }   /* + a short breath after every ayah */
  function weights(s) {
    var v = text[s], w = [], t = 0, i;
    /* every surah but الفاتحة (where it is the first ayah) and التوبة starts with the basmala */
    if (s !== 0 && s !== 8) t += weight('بسم الله الرحمن الرحيم');
    var start = t;
    for (i = 0; i < v.length; i++) { t += weight(v[i]); w.push(t); }
    return { end: w, start: start, total: t };
  }
  function ayahAt(frac) {
    var t = frac * rd.w.total; if (t < rd.w.start) return -1;
    for (var i = 0; i < rd.w.end.length; i++) if (t < rd.w.end[i]) return i;
    return rd.w.end.length - 1;
  }

  /* ---------------- the reader */
  function el() {
    if (rd.el) return rd.el;
    rd.el = $('qmReader'); return rd.el;
  }
  function paint() {
    var e = el(); if (!e || !rd.open) return;
    if (state !== 'ready') {
      e.innerHTML = '<div class="mr-get"><div class="mr-ic">۞</div><h2>المصحف مع التلاوة</h2>' +
        '<p>تنفتح السورة على الشاشة كصفحة مصحف، وعلامة تمشي ويّا الآية اللي يقرأها القارئ. تشتغل ويّا كل القرّاء.<br>ميزة اختيارية: تتحمّل مرة وحدة (حوالي ١٫٣ ميغا) وتبقى على الجهاز.</p>' +
        (state === 'downloading' ? '<div class="mr-pg"><i style="width:' + pct + '%"></i></div><div class="mr-pt">جاري التحميل… ' + AR(pct) + '٪</div>'
          : '<div class="mr-btn focus" data-mr="get">⬇ تحميل المصحف</div><div class="mr-note">رجوع للإلغاء</div>') + '</div>';
      return;
    }
  }
  function drawSurah(s) {
    rd.s = s; rd.ay = -1; rd.shift = 0; rd.w = weights(s);
    var v = text[s], h = '<div class="mr-page"><div class="mr-head"><span>' + esc(C.surahName(s)) + '</span></div>';
    if (s !== 0 && s !== 8) h += '<div class="mr-bas">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</div>';
    h += '<div class="mr-txt" id="mrTxt">';
    for (var i = 0; i < v.length; i++) h += '<span class="mr-a" data-a="' + i + '">' + esc(v[i]) + ' <b class="mr-n">' + AR(i + 1) + '</b></span> ';
    h += '</div></div>';
    el().innerHTML = '<div class="mr-view" id="mrView"><div class="mr-in" id="mrIn">' + h + '</div></div>' +
      '<div class="mr-foot"><span id="mrRec"></span><div class="mr-tr"><i id="mrTr"></i></div><span class="mr-k">OK إيقاف/تشغيل · ↑↓ تمرير · رجوع للسور</span></div>';
    rd.inner = $('mrIn'); rd.spans = rd.inner.querySelectorAll('.mr-a');
    rd.view = $('mrView').clientHeight || 900;
  }
  function follow() {
    if (!rd.open || state !== 'ready') return;
    var q = C.now(); if (!q) return;
    if (q.s >= 0 && q.s !== rd.s) drawSurah(q.s);
    if (rd.s < 0) return;
    var r = $('mrRec'); if (r) r.textContent = (q.reciter || '') + (q.state === 'paused' ? ' · متوقف مؤقتاً' : q.state === 'loading' ? ' · جاري التحميل…' : '');
    var tr = $('mrTr'); if (tr) tr.style.transform = 'scaleX(' + (q.dur ? Math.min(1, q.pos / q.dur) : 0) + ')';
    if (!q.dur || q.s !== rd.s) return;
    var a = ayahAt(Math.min(1, q.pos / q.dur));
    if (a === rd.ay) return;
    if (rd.ay >= 0 && rd.spans[rd.ay]) rd.spans[rd.ay].classList.remove('on');
    rd.ay = a;
    var sp = rd.spans[a]; if (!sp) return;
    sp.classList.add('on');
    if (Date.now() > rd.manual) scrollTo(sp.offsetTop - rd.view * 0.35);
  }
  function scrollTo(y) {
    var max = Math.max(0, rd.inner.scrollHeight - rd.view + 60);
    rd.shift = Math.max(0, Math.min(max, Math.round(y)));
    rd.inner.style.transform = 'translateY(' + (-rd.shift) + 'px)';
  }

  window.Mushaf = {
    init: function (api) { C = api; if (ls('mushafReady')) state = 'ready'; },
    ready: function () { return state === 'ready'; },
    isOpen: function () { return rd.open; },
    /* open over the Quran screen: the page of what is playing (or the surah given) */
    open: function (s) {
      var e = el(); if (!e) return;
      rd.open = true; rd.s = -1; e.classList.add('on');
      var go = function () {
        if (state !== 'ready') { paint(); return; }
        var q = C.now(); drawSurah(q && q.s >= 0 ? q.s : (s == null ? 0 : s)); follow();
      };
      if (state === 'ready') load(function (ok) { if (!ok) state = 'none'; go(); }); else go();
      clearInterval(rd.timer); rd.timer = setInterval(follow, 500);
    },
    close: function () { rd.open = false; clearInterval(rd.timer); var e = el(); if (e) { e.classList.remove('on'); e.innerHTML = ''; } rd.inner = null; rd.spans = null; },
    key: function (k) {
      if (k === 'back') { Mushaf.close(); C.closed(); return; }
      if (state !== 'ready') { if (k === 'ok' && state !== 'downloading') download(function () { Mushaf.open(); }); return; }
      if (k === 'ok') { C.toggle(); return; }
      if (k === 'ArrowDown' || k === 'ArrowUp') { if (!rd.inner) return; rd.manual = Date.now() + 8000; scrollTo(rd.shift + (k === 'ArrowDown' ? 1 : -1) * rd.view * 0.6); return; }
      if (k === 'ArrowLeft') { C.next(); return; }
      if (k === 'ArrowRight') { C.prev(); return; }
    },
    tap: function (t) { while (t && t.nodeType === 1 && !t.getAttribute('data-mr')) t = t.parentNode; if (t && t.getAttribute && t.getAttribute('data-mr') === 'get') { Mushaf.key('ok'); return true; } Mushaf.key('ok'); return true; },
    remove: function () { del(); text = null; state = 'none'; C.toast('انحذف المصحف من الجهاز'); }
  };
})();
