function _slicedToArray(e, i) { return _iterableToArrayLimit(e, i) || _unsupportedIterableToArray(e, i) || _nonIterableRest(); }
function _nonIterableRest() { throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method."); }
function _unsupportedIterableToArray(t, e) { if (t) { if ("string" == typeof t) return _arrayLikeToArray(t, e); var o = {}.toString.call(t).slice(8, -1); return "Object" === o && t.constructor && (o = t.constructor.name), "Map" === o || "Set" === o ? Array.from(t) : "Arguments" === o || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(o) ? _arrayLikeToArray(t, e) : void 0; } }
function _arrayLikeToArray(r, a) { (null == a || a > r.length) && (a = r.length); for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e]; return n; }
function _iterableToArrayLimit(r, t) { var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"]; if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r; if (null != e) { var l, n, i, a, u = [], o = !0, f = !1; try { if (i = (e = e.call(r)).next, 0 === t) { if (Object(e) !== e) return; o = !1; } else for (; !(o = (l = i.call(e)).done) && (u.push(l.value), u.length !== t); o = !0); } catch (r) { f = !0, n = r; } finally { try { if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return; } finally { if (f) throw n; } } return u; } }
(function () {
'use strict';
var NX = window.NX;
if (!NX || !NX.reg) return;
var H = NX.h,
    F = H.F,
    ic = H.ic,
    match = H.match,
    verse = H.verse,
    vq = H.vq,
    news = H.news,
    occ = H.occ,
    esc = H.esc,
    P = NX.P;
if (!Array.from) Array.from = function (a, f) {
    var r = [],
      n = a.length != null ? a.length : 0,
      i;
    for (i = 0; i < n; i++) r.push(f ? f(a[i], i) : a[i]);
    return r;
  };
if (!String.prototype.padStart) String.prototype.padStart = function (n, c) {
    var s = String(this);
    c = c || ' ';
    while (s.length < n) s = c + s;
    return s;
  };
if (!Math.hypot) Math.hypot = function (a, b) {
    return Math.sqrt(a * a + b * b);
  };
function A(s) {
    return String(s == null ? '' : s).replace(/\d/g, function (d) {
      return '٠١٢٣٤٥٦٧٨٩'[d];
    });
  }
function $(arr, f) {
    return arr.map(f).join('');
  }
function AI(a, s, w) {
    return a[3] ? '<img class="cust" src="' + esc(a[3]) + '" alt="">' : ic(a[1], s, w);
  }
function RAIL(track, tile, list, inner, v, flow) {
    return '<div class="nx-track ' + track + '"><div class="nx-rail"' + (v ? ' data-v="1"' : '') + (flow ? ' data-flow="1"' : '') + '>' + list.map(function (a, i) {
      return F('app:' + a[2], 'app ' + tile + (a[4] ? ' new' : ''), inner(a, i));
    }).join('') + '</div></div>';
  }
function adapt(d) {
    var m = match(d),
      v = verse(d),
      pr = (d.prayers || []).map(function (p) {
        return [p.n, p.t, p.min];
      }),
      nx = 0,
      i;
    (d.prayers || []).forEach(function (p, k) {
      if (p.on) nx = k;
    });
    if (!pr.length) pr = [['الفجر', '—', 305], ['الشروق', '—', 392], ['الظهر', '—', 716], ['العصر', '—', 891], ['المغرب', '—', 1021], ['العشاء', '—', 1100]];
    var live = m.none ? {
      home: '',
      away: '',
      hs: '–',
      as: '–',
      min: '',
      comp: m.lg
    } : {
      home: m.h,
      away: m.a,
      hs: m.state === 'in' ? m.hs : '–',
      as: m.state === 'in' ? m.as : '–',
      min: m.state === 'in' ? m.clk : m.when || '',
      comp: m.lg
    };
    var nw = news(d, 4).map(function (n) {
      return [n.t, n.src || '', n.d || ''];
    });
    if (!nw.length) nw = [['تظهر الأخبار هنا عند الاتصال بالإنترنت', '', '']];
    var ap = (d.apps || []).map(function (a) {
      return [a.label, NX.glyph(a), a.pkg, a.custom || '', a.isNew];
    });
    var ms = (d.matches || []).slice(0, 3).map(function (x) {
      return [x.h, x.a, x.when || ''];
    });
    if (!ms.length) ms = [['—', '—', '']];
    var inGame = !m.none && m.state === 'in';
    return {
      sc: function sc(sep) {
        return inGame ? live.hs + sep + live.as : 'VS';
      },
      time: d.time.hm,
      ampm: d.time.ap,
      h24: d.time.h24,
      h12: d.h12,
      mi: d.mi,
      day: d.day,
      greg: d.greg,
      hijri: d.hijri,
      city: d.city,
      temp: d.wx ? d.wx.t : '—',
      wx: d.wx ? d.wx.d : '',
      prayers: pr,
      next: nx,
      left: d.next.left,
      leftShort: d.next.short || '00:00',
      nowMin: d.nowMin,
      verse: v.text,
      vq: vq(v),
      verseRef: v.src,
      live: live,
      matches: ms,
      news: nw,
      apps: ap,
      relApps: ap,
      occ: occ(d, 4).map(function (o) {
        return [o.name, o.date, o.left, o.kind];
      }),
      dhikrs: d.tasbih.list,
      tasbih: d.tasbih.n,
      tasbihI: d.tasbih.i,
      dua: d.dua
    };
  }
  var T = {};
  T.poster = function (d) {
    var D = adapt(d);
    var _D$time$split = D.time.split(':'),
      _D$time$split2 = _slicedToArray(_D$time$split, 2),
      h = _D$time$split2[0],
      m = _D$time$split2[1];
    return "<div class=\"q-blk\"></div><div class=\"nxi q-big\" data-a=\"w:clock\">".concat(h, "<i>:</i>").concat(m, "</div>\n<div style=\"position:absolute;left:70px;top:760px;font-weight:800;font-size:26px\">").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 ").concat(A(D.hijri), " \u0647\u0640</div>\n").concat(RAIL("q-menu", "q-mi", D.apps, function (a, i) {
      return "<small>".concat(A("0" + (i + 1)), "</small>").concat(a[0]);
    }, 1), "\n<div class=\"q-row\" style=\"top:810px\"><div class=\"nxi\" data-a=\"w:pray\"><small>\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</small><b>").concat(D.prayers[D.next][1], "</b><span style=\"font-size:26px;font-weight:800\">").concat(D.prayers[D.next][0], " \xB7 \u0628\u0639\u062F ").concat(D.left, "</span></div>\n<div class=\"nxi\" data-a=\"w:match\"><small>").concat(D.live.comp, " \xB7 \u0645\u0628\u0627\u0634\u0631 ").concat(D.live.min, "</small><b>").concat(D.sc("—"), "</b><span style=\"font-size:26px;font-weight:800\">").concat(D.live.home, " \xD7 ").concat(D.live.away, "</span></div>\n<div class=\"nxi\" data-a=\"w:wx\"><small>").concat(D.city, "</small><b>").concat(D.temp, "</b><span style=\"font-size:26px;font-weight:800\">").concat(D.wx, "</span></div>\n<div class=\"nxi\" data-a=\"w:verse\"><small>\u0622\u064A\u0629</small><div style=\"font-size:34px;line-height:1.5;font-weight:800;margin-top:4px\">").concat(D.verse, "</div></div></div>\n<div class=\"nxi q-tk\" data-a=\"w:news\"><b>\u0627\u0644\u0623\u062E\u0628\u0627\u0631</b>").concat(D.news.map(function (n) {
      return "<span>".concat(n[0], "</span>");
    }).join(''), "</div>");
  };
  NX.css("poster", "#nx[data-s=poster] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=poster] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=poster] { background: linear-gradient(0deg, rgba(242,238,230,.82), rgba(242,238,230,.28) 55%, rgba(242,238,230,.6)); }\n#nxArt[data-s=poster] { background:#F2EEE6; }\nbody.nx-on #nx[data-s=poster] { color:#111; font-family:Tajawal; }\n#nx[data-s=poster] .q-blk { position:absolute;left:640px;top:90px;width:560px;height:640px;background:#FF5A1F }\n#nx[data-s=poster] .q-big { position:absolute;left:-40px;top:-90px;font-family:Anton;font-size:860px;line-height:1;color:transparent;-webkit-text-stroke:6px #111;direction:ltr;letter-spacing:-14px;white-space:nowrap }\n#nx[data-s=poster] .q-big i { font-style:normal;color:#111;-webkit-text-stroke:0 }\n#nx[data-s=poster] .q-menu { position:absolute;right:60px;top:70px;width:520px }\n#nx[data-s=poster] .q-menu div { font-family:Lalezar;font-size:70px;line-height:1.12;display:flex;align-items:center;gap:16px;padding:0 20px }\n#nx[data-s=poster] .q-menu div small { font-family:Tajawal;font-size:20px;font-weight:800;opacity:.5;width:34px }\n#nx[data-s=poster] .q-menu div.nxf { background:#111;color:#F2EEE6 }\n#nx[data-s=poster] .q-menu div.nxf::after { content:'←';margin-right:auto;color:#FF5A1F }\n#nx[data-s=poster] .q-row { position:absolute;left:60px;right:60px;top:790px;display:grid;grid-template-columns:1.2fr 1.3fr 1fr 1.5fr;gap:34px }\n#nx[data-s=poster] .q-row>div { border-top:6px solid #111;padding-top:10px }\n#nx[data-s=poster] .q-row small { font-size:20px;font-weight:800;letter-spacing:2px;opacity:.6 }\n#nx[data-s=poster] .q-row b { display:block;font-family:Anton;font-size:76px;line-height:1.05;font-weight:400;direction:ltr;text-align:right }\n#nx[data-s=poster] .q-tk { position:absolute;left:0;right:0;bottom:0;height:64px;background:#111;color:#F2EEE6;display:flex;align-items:center;gap:60px;padding:0 60px;font-size:26px;font-weight:500;white-space:nowrap;overflow:hidden }\n#nx[data-s=poster] .q-tk b { background:#FF5A1F;color:#111;padding:2px 18px;font-weight:800 }\n#nx[data-s=poster] .q-menu { height: 700px; overflow: hidden; }\n#nx[data-s=poster] .q-menu .nx-rail { display: block; }\n#nx[data-s=poster] .q-mi { font-family: Lalezar; font-size: 70px; line-height: 1.12; display: flex; align-items: center; gap: 16px; padding: 0 20px; }\n#nx[data-s=poster] .q-mi small { font-family: Tajawal; font-size: 20px; font-weight: 800; opacity: .5; width: 34px; }\n#nx[data-s=poster] .q-mi.nxf { background: #111; color: #F2EEE6; }\n#nx[data-s=poster] .q-mi.nxf::after { content: '←'; margin-right: auto; color: #FF5A1F; }\n#nx[data-s=poster] .q-row > .nxi.nxf { background: rgba(255,90,31,.15); }\n#nx[data-s=poster] .q-big { font-size: 560px; letter-spacing: -8px; top: -30px; left: 30px; }\n#nx[data-s=poster] .q-big.nxf { outline: none; }");
  NX.reg({
    list: [['poster', 'الملصق', 'ساعة عملاقة وقائمة تطبيقات بخط كبير', 'n2']],
    vars: {"poster": {
      bg: '#F2EEE6',
      panel: '#ffffff',
      ink: '#111111',
      ink2: '#555555',
      acc: '#FF5A1F',
      acc2: '#111111',
      line: '#FF5A1F66',
      font: "'Tajawal',sans-serif",
      head: "'Lalezar','Tajawal',sans-serif",
      r: '0px',
      dark: 0
    }},
    T: T
  });
})();
