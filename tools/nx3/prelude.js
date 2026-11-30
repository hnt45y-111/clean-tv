/* v26.2: photo and scene interfaces (shrines, clubs, players, nature, night) on the same engine as nx.js.
   Each template builds its scene from live data through adapt(); apps sit in scrolling rails so any number of apps works,
   every part is a focusable .nxi (remote + touch), and the backgrounds follow the user's choice (scene art or photos). */
(function () {
  'use strict';
  var NX = window.NX; if (!NX || !NX.reg) return;
  var H = NX.h, F = H.F, ic = H.ic, match = H.match, verse = H.verse, vq = H.vq, news = H.news, occ = H.occ, esc = H.esc, P = NX.P;
  if (!Array.from) Array.from = function (a, f) { var r = [], n = a.length != null ? a.length : 0, i; for (i = 0; i < n; i++) r.push(f ? f(a[i], i) : a[i]); return r; };
  if (!String.prototype.padStart) String.prototype.padStart = function (n, c) { var s = String(this); c = c || ' '; while (s.length < n) s = c + s; return s; };
  if (!Math.hypot) Math.hypot = function (a, b) { return Math.sqrt(a * a + b * b); };
  function A(s) { return String(s == null ? '' : s).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function $(arr, f) { return arr.map(f).join(''); }
  function AI(a, s, w) { return a[3] ? '<img class="cust" src="' + esc(a[3]) + '" alt="">' : ic(a[1], s, w); }
  /* a row (or a column / grid when v) of app tiles; flow = cover-flow row */
  function RAIL(track, tile, list, inner, v, flow) {
    return '<div class="nx-track ' + track + '"><div class="nx-rail"' + (v ? ' data-v="1"' : '') + (flow ? ' data-flow="1"' : '') + '>' +
      list.map(function (a, i) { return F('app:' + a[2], 'app ' + tile + (a[4] ? ' new' : ''), inner(a, i)); }).join('') + '</div></div>';
  }
  function adapt(d) {
    var m = match(d), v = verse(d), pr = (d.prayers || []).map(function (p) { return [p.n, p.t, p.min]; }), nx = 0, i;
    (d.prayers || []).forEach(function (p, k) { if (p.on) nx = k; });
    if (!pr.length) pr = [['الفجر', '—', 305], ['الشروق', '—', 392], ['الظهر', '—', 716], ['العصر', '—', 891], ['المغرب', '—', 1021], ['العشاء', '—', 1100]];
    var live = m.none ? { home: '', away: '', hs: '–', as: '–', min: '', comp: m.lg } :
      { home: m.h, away: m.a, hs: m.state === 'in' ? m.hs : '–', as: m.state === 'in' ? m.as : '–', min: m.state === 'in' ? m.clk : (m.when || ''), comp: m.lg };
    var nw = news(d, 4).map(function (n) { return [n.t, n.src || '', n.d || '']; });
    if (!nw.length) nw = [['الأخبار تطلع هنا أول ما يتصل الإنترنت', '', '']];
    var ap = (d.apps || []).map(function (a) { return [a.label, NX.glyph(a), a.pkg, a.custom || '', a.isNew]; });
    var ms = (d.matches || []).slice(0, 3).map(function (x) { return [x.h, x.a, x.when || '']; });
    if (!ms.length) ms = [['—', '—', '']];
    var inGame = !m.none && m.state === 'in';
    return {
      sc: function (sep) { return inGame ? live.hs + sep + live.as : 'VS'; },
      time: d.time.hm, ampm: d.time.ap, h24: d.time.h24, h12: d.h12, mi: d.mi, day: d.day, greg: d.greg, hijri: d.hijri, city: d.city,
      temp: d.wx ? d.wx.t : '—', wx: d.wx ? d.wx.d : '', prayers: pr, next: nx, left: d.next.left, leftShort: d.next.short || '00:00', nowMin: d.nowMin,
      verse: v.text, vq: vq(v), verseRef: v.src, live: live, matches: ms, news: nw, apps: ap, relApps: ap,
      occ: occ(d, 4).map(function (o) { return [o.name, o.date, o.left, o.kind]; }),
      dhikrs: d.tasbih.list, tasbih: d.tasbih.n, tasbihI: d.tasbih.i, dua: d.dua
    };
  }
