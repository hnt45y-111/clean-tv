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
  T.film = function (d) {
    var D = adapt(d);
    var gr = ["#e8458d,#a0194f", "#ff8a3d,#d84315", "#13b5a4,#0a6b62", "#6a3df0,#2c1a8c", "#4da8ff,#1b4f9a", "#f4c20d,#9a6b00", "#27ae60,#145a32", "#e84393,#8e1f5e", "#8e44ad,#4a235a"];
    var lead = "<svg class=\"nxi\" data-a=\"w:pray\" style=\"position:absolute;left:60px;top:40px\" width=\"420\" height=\"420\" viewBox=\"0 0 420 420\"><circle cx=\"210\" cy=\"210\" r=\"196\" fill=\"#e9dfc6\"/><circle cx=\"210\" cy=\"210\" r=\"196\" fill=\"none\" stroke=\"#111\" stroke-width=\"8\"/><circle cx=\"210\" cy=\"210\" r=\"150\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><line x1=\"210\" y1=\"14\" x2=\"210\" y2=\"406\" stroke=\"#111\" stroke-width=\"3\"/><line x1=\"14\" y1=\"210\" x2=\"406\" y2=\"210\" stroke=\"#111\" stroke-width=\"3\"/><path d=\"M210 210 L210 14 A196 196 0 0 1 380 112Z\" fill=\"rgba(0,0,0,.18)\"/><text x=\"210\" y=\"258\" text-anchor=\"middle\" font-size=\"150\" font-weight=\"900\" font-family=\"Cairo\" fill=\"#111\">".concat(D.leftShort.split(':')[1], "</text><text x=\"210\" y=\"330\" text-anchor=\"middle\" font-size=\"34\" font-weight=\"900\" font-family=\"Cairo\" fill=\"#111\">\u062F\u0642\u064A\u0642\u0629 \xB7 ").concat(D.prayers[4][0], "</text><text x=\"210\" y=\"106\" text-anchor=\"middle\" font-size=\"30\" font-weight=\"900\" font-family=\"Cairo\" fill=\"#111\">\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</text></svg>");
    return "".concat(lead, "\n<div class=\"nxi q-cl\" data-a=\"w:clock\"><div class=\"q-bar\"></div><div class=\"q-row\"><span>SCENE</span><b>").concat(D.day, "</b></div><div class=\"q-row\"><span>TAKE</span><b style=\"font-size:46px;font-family:Cairo;font-weight:900;direction:ltr\">").concat(D.time, "</b></div><div class=\"q-row\"><span>DATE</span><b>").concat(A(D.greg), "</b></div><div class=\"q-row\" style=\"border:0\"><span>").concat(D.city, "</span><b>").concat(D.temp, " ").concat(D.wx, "</b></div></div>\n<div class=\"nxi\" data-a=\"w:match\" style=\"position:absolute;left:560px;top:90px;width:520px\"><div style=\"display:inline-block;background:#E5322D;padding:2px 18px;font-weight:900;font-size:26px;border-radius:6px\">\u25CF \u0645\u0628\u0627\u0634\u0631 ").concat(D.live.min, "</div><div style=\"font-size:30px;font-weight:700;margin-top:10px\">").concat(D.live.comp, "</div><div style=\"display:flex;align-items:center;gap:26px;font-size:36px;font-weight:900\"><span>").concat(D.live.home, "</span><span style=\"font-size:130px;line-height:1;color:#ffd66b\">").concat(D.sc(":"), "</span><span>").concat(D.live.away, "</span></div><div style=\"font-size:26px;opacity:.85;margin-top:6px\">").concat(D.occ[0] ? D.occ[0][0] + " · " + D.occ[0][2] : "", "</div></div>\n").concat(RAIL("q-strip", "q-fr", D.apps, function (a, i) {
      return "".concat(AI(a, 68, 1.7)).concat(a[0]);
    }), "\n<div class=\"nxi q-sub\" data-a=\"w:news\">").concat(D.news[0][0], "<br><span>").concat(D.vq, "</span></div>");
  };
  NX.css("film", "#nx[data-s=film] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=film] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=film] { background: linear-gradient(0deg, rgba(20,18,16,.82), rgba(20,18,16,.28) 55%, rgba(20,18,16,.6)); }\n#nxArt[data-s=film] { background:radial-gradient(ellipse at 50% 40%,#2a2218,#0a0907 70%); }\nbody.nx-on #nx[data-s=film] { font-family:Cairo; color:#fff; }\n#nx[data-s=film] .q-strip { position:absolute;left:-200px;width:2400px;height:300px;background:#141210;transform:rotate(-7deg);transform-origin:center;box-shadow:0 30px 60px rgba(0,0,0,.7);display:flex;align-items:center;padding:0 220px;gap:18px }\n#nx[data-s=film] .q-strip::before,\n#nx[data-s=film] .q-strip::after { content:'';position:absolute;left:0;right:0;height:22px;background:repeating-linear-gradient(90deg,transparent 0 16px,#d8cfb8 16px 34px,transparent 34px 50px);opacity:.85 }\n#nx[data-s=film] .q-strip::before { top:12px }\n#nx[data-s=film] .q-strip::after { bottom:12px }\n#nx[data-s=film] .q-fr { width:236px;height:200px;flex:none;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;font-size:24px;font-weight:900;box-shadow:inset 0 0 0 4px rgba(0,0,0,.25) }\n#nx[data-s=film] .q-fr.nxf { transform:scale(1.28);z-index:3;box-shadow:0 0 0 6px #ffd66b,0 0 60px rgba(255,214,107,.7) }\n#nx[data-s=film] .q-sub { position:absolute;left:260px;right:260px;bottom:56px;text-align:center;font-size:40px;font-weight:700;color:#fff;text-shadow:3px 3px 0 #000,-3px -3px 0 #000,3px -3px 0 #000,-3px 3px 0 #000;line-height:1.5 }\n#nx[data-s=film] .q-sub span { color:#ffd66b }\n#nx[data-s=film] .q-cl { position:absolute;right:70px;top:50px;width:560px;background:#1b1b1b;border:6px solid #fff;font-family:'Special Elite',Cairo;box-shadow:12px 12px 0 rgba(0,0,0,.6) }\n#nx[data-s=film] .q-cl .q-bar { height:56px;background:repeating-linear-gradient(115deg,#fff 0 40px,#111 40px 80px);border-bottom:6px solid #fff }\n#nx[data-s=film] .q-cl .q-row { display:flex;justify-content:space-between;padding:6px 20px;border-bottom:2px solid rgba(255,255,255,.4);font-size:27px }\n#nx[data-s=film] .q-cl .q-row b { color:#ffd66b }\n#nx[data-s=film] .q-strip { overflow: visible; left: -60px; width: 2040px; top: 500px; }\n#nx[data-s=film] .q-strip .nx-rail { gap: 18px; padding: 0 0; height: 100%; align-items: center; }\n#nx[data-s=film] .q-strip { display: block; padding: 0; }\n#nx[data-s=film] .q-strip .nx-rail { padding: 0 150px 0 0; }\n#nx[data-s=film] .q-strip .q-fr { flex: none; }");
  NX.reg({
    list: [['film', 'الفيلم', 'شريط فيلم مائل وكلاكيت للوقت وترجمة للأخبار', 'n2']],
    vars: {"film": {
      bg: '#141210',
      panel: '#1b1b1b',
      ink: '#ffffff',
      ink2: '#d8cfb8',
      acc: '#ffd66b',
      acc2: '#E5322D',
      line: '#ffd66b66',
      font: "'Cairo',sans-serif",
      head: "'Cairo',sans-serif",
      r: '8px',
      dark: 1
    }},
    T: T
  });
})();
