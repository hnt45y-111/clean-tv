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
  T.cubes = function (d) {
    var D = adapt(d);
    return "".concat(RAIL("q-cb", "q-cube", D.apps, function (a, i) {
      return "<div class=\"q-cbx q-c".concat(i % 9, "\"><u></u><s></s><em>").concat(AI(a, 56, 1.8), "</em></div><b>").concat(a[0], "</b>");
    }), "\n<div class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:70px;top:36px;font-family:Teko;font-size:250px;font-weight:700;line-height:.9;color:#e8458d;text-shadow:8px 8px 0 #FFC857;direction:ltr\">").concat(D.time, "</div>\n<div style=\"position:absolute;left:80px;top:290px;width:430px;font-size:30px;line-height:1.35;font-weight:800\">").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 <span style=\"color:#6F5AE0\">").concat(A(D.hijri), " \u0647\u0640</span></div>\n<div class=\"nxi q-pl\" data-a=\"w:pray\" style=\"left:70px;top:370px;width:430px\"><h5>").concat(ic('mosque', 24, 2), " \u0627\u0644\u0635\u0644\u0627\u0629 \xB7 \u0628\u0639\u062F ").concat(D.left, "</h5>").concat($(D.prayers, function (p, i) {
      return "<div class=\"q-pr ".concat(i == D.next ? 'q-on' : '', "\">").concat(p[0], "<span>").concat(A(p[1]), "</span></div>");
    }), "</div>\n<div class=\"nxi q-pl\" data-a=\"w:match\" style=\"left:540px;top:60px;width:480px;background:#5CD6C8;color:#fff\"><h5 style=\"color:#fff\">").concat(D.live.comp, " \xB7 \u25CF ").concat(D.live.min, "</h5><div style=\"display:flex;justify-content:space-around;align-items:center;text-align:center;font-size:25px;font-weight:700\"><span>").concat(D.live.home, "</span><b style=\"font-size:78px;font-weight:800\">").concat(D.sc("-"), "</b><span>").concat(D.live.away, "</span></div></div>\n<div class=\"nxi q-pl\" data-a=\"w:news\" style=\"left:540px;top:380px;width:480px\"><h5>").concat(ic('news', 24, 2), " \u0627\u0644\u0623\u062E\u0628\u0627\u0631</h5>").concat($(D.news.slice(0, 2), function (n) {
      return "<div style=\"font-size:21px;line-height:1.5;padding:3px 0\">".concat(n[0], "</div>");
    }), "</div>\n<div class=\"nxi q-pl\" data-a=\"w:verse\" style=\"left:540px;top:700px;width:480px;background:#8E7BFF;color:#fff\"><div style=\"font-size:34px;line-height:1.6;font-weight:700\">").concat(D.vq, "</div></div>\n<div class=\"nxi q-pl\" data-a=\"w:wx\" style=\"left:70px;top:740px;width:430px;display:flex;gap:20px;align-items:center;color:#F0A93A\">").concat(ic('sun', 70, 1.8), "<div style=\"color:#2b2a4c\"><div style=\"font-family:Teko;font-size:70px;line-height:1;font-weight:700\">").concat(D.temp, "</div><div style=\"font-size:21px\">").concat(D.city, " \xB7 ").concat(D.wx, "</div></div></div>");
  };
  NX.css("cubes", "#nx[data-s=cubes] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=cubes] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=cubes] { background: linear-gradient(0deg, rgba(255,217,196,.82), rgba(255,217,196,.28) 55%, rgba(255,217,196,.6)); }\n#nxArt[data-s=cubes] { background:linear-gradient(160deg,#FFF1DC,#FFD9C4 55%,#E8C8F5); }\nbody.nx-on #nx[data-s=cubes] { font-family:'Baloo Bhaijaan 2'; color:#2b2a4c; }\n#nx[data-s=cubes] .q-lab { position:absolute;width:150px;text-align:center;font-size:23px;font-weight:800;background:#fff;border-radius:12px;padding:0 6px;box-shadow:0 5px 0 rgba(43,42,76,.15) }\n#nx[data-s=cubes] .q-pl { position:absolute;background:#fff;border-radius:28px;padding:20px 28px;box-shadow:0 12px 0 rgba(43,42,76,.12) }\n#nx[data-s=cubes] .q-pl h5 { font-size:24px;color:#8a7bd1;margin-bottom:6px }\n#nx[data-s=cubes] .q-pr { display:flex;justify-content:space-between;font-size:24px;font-weight:700 }\n#nx[data-s=cubes] .q-pr.q-on { color:#e8458d }\n#nx[data-s=cubes] .q-cb { position: absolute; left: 1060px; right: 40px; top: 120px; height: 760px; }\n#nx[data-s=cubes] .q-cb .nx-rail { gap: 26px; height: 100%; padding: 0 20px; align-items: flex-end; }\n#nx[data-s=cubes] .q-cube { flex: none; width: 190px; height: 330px; position: relative; text-align: center; }\n#nx[data-s=cubes] .q-cube:nth-child(odd) { margin-bottom: 150px; }\n#nx[data-s=cubes] .q-cube:nth-child(3n) { margin-bottom: 60px; }\n#nx[data-s=cubes] .q-cbx { position: absolute; left: 20px; bottom: 60px; width: 150px; height: 150px; transform-style: preserve-3d; }\n#nx[data-s=cubes] .q-cbx::before { content: ''; position: absolute; left: 0; top: 0; width: 150px; height: 150px; transform: translateY(-50px) rotate(45deg) scale(1, .58); background: var(--t, #FF7A9A); }\n#nx[data-s=cubes] .q-cbx u { position: absolute; left: 0; top: 24px; width: 75px; height: 126px; background: var(--l, #E85A7E); transform: skewY(30deg); transform-origin: top left; }\n#nx[data-s=cubes] .q-cbx s { position: absolute; right: 0; top: 24px; width: 75px; height: 126px; background: var(--r, #C94468); transform: skewY(-30deg); transform-origin: top right; }\n#nx[data-s=cubes] .q-cbx em { position: absolute; left: 0; right: 0; top: -30px; color: #fff; text-align: center; font-style: normal; transform: scale(1, .85); }\n#nx[data-s=cubes] .q-cbx.q-c0 { --t: #FF7A9A; --l: #E85A7E; --r: #C94468; }\n#nx[data-s=cubes] .q-cbx.q-c1 { --t: #5CD6C8; --l: #35B8AA; --r: #259A8E; }\n#nx[data-s=cubes] .q-cbx.q-c2 { --t: #8E7BFF; --l: #6F5AE0; --r: #5646BA; }\n#nx[data-s=cubes] .q-cbx.q-c3 { --t: #FFC857; --l: #F0A93A; --r: #D08B24; }\n#nx[data-s=cubes] .q-cbx.q-c4 { --t: #5CB6FF; --l: #3D96E6; --r: #2C78C0; }\n#nx[data-s=cubes] .q-cbx.q-c5 { --t: #FF9A5C; --l: #EE7B3A; --r: #CB5F26; }\n#nx[data-s=cubes] .q-cbx.q-c6 { --t: #7ED67E; --l: #55BA55; --r: #3F9A3F; }\n#nx[data-s=cubes] .q-cbx.q-c7 { --t: #C97BFF; --l: #A858E6; --r: #8944BF; }\n#nx[data-s=cubes] .q-cbx.q-c8 { --t: #FFD6A0; --l: #F2B876; --r: #D69A58; }\n#nx[data-s=cubes] .q-cube b { position: absolute; left: 0; right: 0; bottom: 0; background: #fff; border-radius: 12px; font-size: 23px; font-weight: 800; padding: 0 6px; box-shadow: 0 5px 0 rgba(43,42,76,.15); }\n#nx[data-s=cubes] .q-cube.nxf { transform: translateY(-24px); }\n#nx[data-s=cubes] .q-cube.nxf b { background: #FFC857; }\n#nx[data-s=cubes] .q-cube.nxf .q-cbx { filter: drop-shadow(0 0 22px #FFC857); }");
  NX.reg({
    list: [['cubes', 'المكعبات', 'تطبيقات على مكعبات ثلاثية الأبعاد', 'n2']],
    vars: {"cubes": {
      bg: '#FFD9C4',
      panel: '#ffffff',
      ink: '#2b2a4c',
      ink2: '#8a7bd1',
      acc: '#e8458d',
      acc2: '#6F5AE0',
      line: '#e8458d66',
      font: "'Baloo Bhaijaan 2',sans-serif",
      head: "'Baloo Bhaijaan 2',sans-serif",
      r: '28px',
      dark: 0
    }},
    T: T
  });
})();
