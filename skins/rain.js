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
  T.rain = function (d) {
    var D = adapt(d);
    var sd = 11;
    var r = function r() {
      return (sd = sd * 16807 % 2147483647) / 2147483647;
    };
    var cols = ['#ff7a59', '#ffc857', '#35c2b9', '#7b61ff', '#ff5c8a', '#4da8ff'];
    var bk = '';
    for (var i = 0; i < 20; i++) {
      var s = 70 + r() * 170;
      bk += "<div class=\"q-bk\" style=\"left:".concat(r() * 1900, "px;top:").concat(380 + r() * 640, "px;width:").concat(s, "px;height:").concat(s, "px;background:").concat(cols[i % 6], ";opacity:").concat(.28 + r() * .5, "\"></div>");
    }
    for (var _i2 = 0; _i2 < 10; _i2++) {
      bk += "<div class=\"q-bk\" style=\"left:".concat(r() * 1900, "px;top:").concat(300 + r() * 300, "px;width:26px;height:").concat(200 + r() * 300, "px;background:").concat(cols[_i2 % 6], ";opacity:.35;border-radius:20px\"></div>");
    }
    var dr = '';
    for (var _i3 = 0; _i3 < 140; _i3++) {
      var w = 5 + r() * 17;
      dr += "<div class=\"q-dr\" style=\"left:".concat(r() * 1920, "px;top:").concat(r() * 1080, "px;width:").concat(w, "px;height:").concat(w * 1.35, "px\"></div>");
    }
    for (var _i4 = 0; _i4 < 26; _i4++) {
      dr += "<div class=\"q-st\" style=\"left:".concat(r() * 1920, "px;top:").concat(r() * 900, "px;height:").concat(80 + r() * 260, "px\"></div>");
    }
    var cloud = "<svg style=\"position:absolute;right:130px;top:60px\" width=\"300\" height=\"200\" viewBox=\"0 0 300 200\" fill=\"none\" stroke=\"#fff\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70 120C30 120 20 80 52 70C50 30 110 20 130 52C150 28 205 40 200 80C245 78 250 130 205 130H70Z\"/><path d=\"M80 150L70 180M120 150L110 190M160 150L150 180M200 150L190 190\" stroke-dasharray=\"2 12\"/></svg>";
    return "".concat(bk, "<div class=\"q-fog\"></div>").concat(dr, "\n<div class=\"q-w nxi\" data-a=\"w:clock\" style=\"left:110px;top:70px;font-size:250px;line-height:1;direction:rtl\">").concat(A(D.time), "</div>\n<div class=\"q-w\" style=\"left:130px;top:320px;font-size:54px\">").concat(D.day, "\u060C ").concat(A(D.greg), "</div><div class=\"q-w\" style=\"left:130px;top:390px;font-size:44px;color:#ffd66b\">").concat(A(D.hijri), " \u0647\u0640</div>\n<div class=\"q-w nxi\" data-a=\"w:verse\" style=\"left:130px;top:500px;width:760px;font-size:62px;line-height:1.5\">").concat(D.vq, "<div style=\"font-size:30px;opacity:.7\">").concat(D.verseRef, "</div></div>\n").concat(cloud, "<div class=\"q-w nxi\" data-a=\"w:wx\" style=\"right:90px;top:250px;font-size:120px;text-align:left;direction:ltr;width:340px\">").concat(A(D.temp), "</div><div class=\"q-w\" style=\"right:90px;top:380px;font-size:40px;width:340px;text-align:left;direction:ltr\">").concat(D.city, " \xB7 ").concat(D.wx, "</div>\n<div class=\"q-w nxi\" data-a=\"w:pray\" style=\"right:90px;top:450px;width:760px;font-size:44px;line-height:1.55\"><div style=\"font-size:66px;color:#ffd66b\">").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(A(D.left), " \u2199</div>").concat(D.prayers.map(function (p, i) {
      return "<span style=\"display:inline-block;width:240px;opacity:".concat(i == D.next ? 1 : .75, "\">").concat(p[0], " ").concat(A(p[1]), "</span>");
    }).join(''), "</div>\n<div class=\"q-w nxi\" data-a=\"w:match\" style=\"right:90px;top:700px;width:760px;font-size:46px;line-height:1.4\">").concat(D.live.home, " <span style=\"font-size:70px\">").concat(D.sc("–"), "</span> ").concat(D.live.away, "<div style=\"font-size:30px;opacity:.8\">").concat(D.live.comp, " \xB7 \u0645\u0628\u0627\u0634\u0631 ").concat(A(D.live.min), "</div></div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 48, 1.4), "</i>").concat(a[0]);
    }));
  };
  NX.css("rain", "#nx[data-s=rain] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=rain] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\nbody.nx-photo #nx[data-s=rain] .q-bk,\nbody.nx-photo #nx[data-s=rain] .q-fog { display: none; }\n#nxVeil[data-s=rain] { background: linear-gradient(0deg, rgba(27,35,64,.82), rgba(27,35,64,.28) 55%, rgba(27,35,64,.6)); }\n#nxArt[data-s=rain] { background:linear-gradient(160deg,#0a1124,#18264a 60%,#1d2f5c); }\nbody.nx-on #nx[data-s=rain] { font-family:Katibeh,'Aref Ruqaa'; color:#fff; }\n#nx[data-s=rain] .q-bk { position:absolute;border-radius:50%;filter:blur(26px) }\n#nx[data-s=rain] .q-fog { position:absolute;inset:0;background:linear-gradient(rgba(190,205,230,.1),rgba(190,205,230,.2));backdrop-filter:blur(7px) }\n#nx[data-s=rain] .q-dr { position:absolute;border-radius:50% 50% 50% 50%/62% 62% 38% 38%;background:radial-gradient(circle at 35% 28%,rgba(255,255,255,.7),rgba(255,255,255,.1) 55%,rgba(0,0,0,.28));box-shadow:inset 0 0 5px rgba(255,255,255,.45),0 3px 5px rgba(0,0,0,.45) }\n#nx[data-s=rain] .q-st { position:absolute;width:3px;border-radius:3px;background:linear-gradient(rgba(255,255,255,0),rgba(255,255,255,.4),rgba(255,255,255,.05)) }\n#nx[data-s=rain] .q-w { position:absolute;text-shadow:0 0 14px rgba(255,255,255,.55);color:rgba(255,255,255,.95) }\n#nx[data-s=rain] .q-ap { position:absolute;bottom:80px;width:150px;text-align:center;font-size:30px }\n#nx[data-s=rain] .q-ap i { display:grid;place-items:center;width:100px;height:100px;border-radius:50%;margin:0 auto 4px;border:3px dashed rgba(255,255,255,.7) }\n#nx[data-s=rain] .q-ap.nxf i { border:3px solid #ffd66b;box-shadow:0 0 30px rgba(255,214,107,.7),inset 0 0 20px rgba(255,214,107,.3);color:#ffd66b }\n#nx[data-s=rain] .q-ap.nxf { color:#ffd66b }\n#nx[data-s=rain] .q-aps { position: absolute; left: 50px; right: 50px; bottom: 30px; height: 200px; }\n#nx[data-s=rain] .q-aps .nx-rail { gap: 22px; height: 100%; padding: 0 20px; align-items: flex-end; }\n#nx[data-s=rain] .q-aps .q-ap { position: relative; left: auto; bottom: auto; flex: none; }\n#nx[data-s=rain] .q-w.nxf { text-shadow: 0 0 30px #ffd66b; outline: 3px dashed rgba(255,214,107,.7); outline-offset: 10px; }");
  NX.reg({
    list: [['rain', 'نافذة المطر', 'زجاج شباك ممطر وخط يد', 'n2']],
    vars: {"rain": {
      bg: '#1b2340',
      panel: '#222b50',
      ink: '#ffffff',
      ink2: '#b7c0e6',
      acc: '#ffd66b',
      acc2: '#7fd0ff',
      line: '#ffd66b66',
      font: "'Katibeh','Tajawal',sans-serif",
      head: "'Katibeh','Tajawal',sans-serif",
      r: '20px',
      dark: 1
    }},
    T: T
  });
})();
