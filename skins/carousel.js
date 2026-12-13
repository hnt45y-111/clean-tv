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
  T.carousel = function (d) {
    var D = adapt(d);
    var gr = ['#7B61FF,#3D2FA0', '#FF5C8A,#A02350', '#35C2B9,#0E6E73', '#FFA630,#B35A00', '#4DA8FF,#1B4F9A', '#FF7A59,#A0361B', '#8E44AD,#4A235A', '#27AE60,#145A32', '#E84393,#8E1F5E'];
    var order = [5, 4, 3, 2, 1, 0, 8].map(function (i) {
      return i;
    });
    var focus = 3;
    var set = [1, 2, 3, 4, 5, 6, 7].map(function (n, j) {
      return {
        i: [6, 5, 4, 3, 2, 1, 0][j] % 9,
        off: j - 3
      };
    });
    var cards = RAIL("q-cov", "q-cd", D.apps, function (a, i) {
      return "".concat(AI(a, 150, 1.4), "<span>").concat(a[0], "</span>");
    }, 0, 1);
    return "<div class=\"q-fl\"></div>\n<div class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:70px;top:46px;font-weight:300;font-size:110px;line-height:1;direction:ltr\">".concat(D.time, "<span style=\"font-size:36px;font-weight:700;margin-left:12px\">").concat(D.ampm === 'م' ? 'PM' : 'AM', "</span></div>\n<div class=\"nxi\" data-a=\"w:wx\" style=\"position:absolute;right:70px;top:56px;text-align:right;font-size:30px;font-weight:700\">").concat(D.day, " \xB7 ").concat(A(D.greg), "<div style=\"font-size:24px;color:#ffd66b\">").concat(A(D.hijri), " \u0647\u0640 \xB7 ").concat(D.city, " ").concat(D.temp, " ").concat(D.wx, "</div></div>\n<div class=\"q-sc\">").concat(cards, "</div>\n<div style=\"position:absolute;left:0;right:0;top:780px;text-align:center\"><div style=\"font-size:26px;color:#aab\">\u0627\u0636\u063A\u0637 OK \u0644\u0644\u0641\u062A\u062D \xB7 \u2190 \u2192 \u0644\u0644\u062A\u0646\u0642\u0644</div></div>\n<div style=\"position:absolute;left:60px;right:60px;bottom:50px;display:flex;justify-content:center;gap:18px\"><div class=\"nxi q-chip\" data-a=\"w:pray\">").concat(ic('mosque', 28, 1.6), " ").concat(D.prayers[D.next][0], " ").concat(A(D.prayers[D.next][1]), " \xB7 \u0628\u0639\u062F ").concat(D.left, "</div><div class=\"nxi q-chip\" data-a=\"w:match\">").concat(ic('ball', 28, 1.6), " ").concat(D.live.home, " ").concat(D.sc("-"), " ").concat(D.live.away, " \u25CF ").concat(D.live.min, "</div><div class=\"nxi q-chip\" data-a=\"w:news\">").concat(ic('news', 28, 1.6), " ").concat(D.news[0][0].slice(0, 38), "\u2026</div><div class=\"nxi q-chip\" data-a=\"w:verse\">").concat(ic('book', 28, 1.6), " ").concat(D.verse.slice(0, 22), "\u2026</div></div>");
  };
  NX.css("carousel", "#nx[data-s=carousel] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=carousel] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\nbody.nx-photo #nx[data-s=carousel] .q-fl { display: none; }\n#nxVeil[data-s=carousel] { background: linear-gradient(0deg, rgba(20,18,43,.82), rgba(20,18,43,.28) 55%, rgba(20,18,43,.6)); }\n#nxArt[data-s=carousel] { background:radial-gradient(ellipse at 50% 55%,#2a2f4a 0,#12141f 55%,#07080d 100%); }\nbody.nx-on #nx[data-s=carousel] { font-family:Cairo; color:#fff; }\n#nx[data-s=carousel] .q-fl { position:absolute;left:-200px;right:-200px;top:690px;height:500px;background:radial-gradient(ellipse at 50% 0,rgba(255,255,255,.14),transparent 60%);transform:perspective(600px) rotateX(60deg) }\n#nx[data-s=carousel] .q-sc { position:absolute;left:0;right:0;top:130px;height:600px;perspective:2000px }\n#nx[data-s=carousel] .q-cd { position:absolute;left:50%;top:0;width:360px;height:520px;margin-left:-180px;border-radius:30px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;box-shadow:0 30px 60px rgba(0,0,0,.6);-webkit-box-reflect:below 8px linear-gradient(transparent 62%,rgba(255,255,255,.22));border:2px solid rgba(255,255,255,.25) }\n#nx[data-s=carousel] .q-cd span { font-size:40px;font-weight:900;text-shadow:0 4px 12px rgba(0,0,0,.4) }\n#nx[data-s=carousel] .q-chip { display:flex;gap:10px;align-items:center;padding:10px 24px;border-radius:40px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.25);font-size:24px }\n#nx[data-s=carousel] .q-sc .nx-track { position: absolute; inset: 0; overflow: visible; }\n#nx[data-s=carousel] .q-sc .nx-rail { position: absolute; inset: 0; transition: none !important; transform: none !important; display: block; }\n#nx[data-s=carousel] .q-cd { transition: transform .45s cubic-bezier(.2,.8,.2,1), opacity .3s; opacity: 0; pointer-events: none; transform: translateX(0) scale(.6); }\n#nx[data-s=carousel] .q-cd[data-o=\"0\"] { opacity: 1; z-index: 10; pointer-events: auto; transform: translateZ(120px) scale(1.12); }\n#nx[data-s=carousel] .q-cd[data-o=\"1\"] { opacity: .92; z-index: 9; pointer-events: auto; transform: translateX(-330px) translateZ(-170px) rotateY(30deg); }\n#nx[data-s=carousel] .q-cd[data-o=\"-1\"] { opacity: .92; z-index: 9; pointer-events: auto; transform: translateX(330px) translateZ(-170px) rotateY(-30deg); }\n#nx[data-s=carousel] .q-cd[data-o=\"2\"] { opacity: .8; z-index: 8; pointer-events: auto; transform: translateX(-660px) translateZ(-340px) rotateY(60deg); }\n#nx[data-s=carousel] .q-cd[data-o=\"-2\"] { opacity: .8; z-index: 8; pointer-events: auto; transform: translateX(660px) translateZ(-340px) rotateY(-60deg); }\n#nx[data-s=carousel] .q-cd[data-o=\"3\"] { opacity: .55; z-index: 7; pointer-events: auto; transform: translateX(-990px) translateZ(-510px) rotateY(90deg) ; }\n#nx[data-s=carousel] .q-cd[data-o=\"-3\"] { opacity: .55; z-index: 7; pointer-events: auto; transform: translateX(990px) translateZ(-510px) rotateY(-90deg); }\n#nx[data-s=carousel] .q-cd.nxf { outline: none; }\n#nx[data-s=carousel] .q-cd[data-o=\"0\"] span { font-size: 54px; }\n#nx[data-s=carousel] .q-cd:nth-child(9n+1) { background: linear-gradient(160deg,#7B61FF,#3D2FA0); }\n#nx[data-s=carousel] .q-cd:nth-child(9n+2) { background: linear-gradient(160deg,#FF5C8A,#A02350); }\n#nx[data-s=carousel] .q-cd:nth-child(9n+3) { background: linear-gradient(160deg,#35C2B9,#0E6E73); }\n#nx[data-s=carousel] .q-cd:nth-child(9n+4) { background: linear-gradient(160deg,#FFA630,#B35A00); }\n#nx[data-s=carousel] .q-cd:nth-child(9n+5) { background: linear-gradient(160deg,#4DA8FF,#1B4F9A); }\n#nx[data-s=carousel] .q-cd:nth-child(9n+6) { background: linear-gradient(160deg,#FF7A59,#A0361B); }\n#nx[data-s=carousel] .q-cd:nth-child(9n+7) { background: linear-gradient(160deg,#8E44AD,#4A235A); }\n#nx[data-s=carousel] .q-cd:nth-child(9n+8) { background: linear-gradient(160deg,#27AE60,#145A32); }\n#nx[data-s=carousel] .q-cd:nth-child(9n) { background: linear-gradient(160deg,#E84393,#8E1F5E); }");
  NX.reg({
    list: [['carousel', 'الكاروسيل', 'ملصقات التطبيقات تدور بعمق ثلاثي الأبعاد', 'n2']],
    vars: {"carousel": {
      bg: '#14122b',
      panel: '#1d1a3d',
      ink: '#ffffff',
      ink2: '#aab0d0',
      acc: '#7B61FF',
      acc2: '#ffd66b',
      line: '#7B61FF66',
      font: "'Tajawal',sans-serif",
      head: "'Cairo',sans-serif",
      r: '24px',
      dark: 1
    }},
    T: T
  });
})();
