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
  T.balloon = function (d) {
    var D = adapt(d);
    var bc = [['#FF5C8A', '#FFC4D6'], ['#35C2B9', '#B5F0EB'], ['#7B61FF', '#D3C9FF'], ['#FFA630', '#FFE2B0'], ['#4DA8FF', '#C7E5FF'], ['#FF7A59', '#FFD0C2'], ['#35C2B9', '#B5F0EB'], ['#FF5C8A', '#FFC4D6'], ['#7B61FF', '#D3C9FF']];
    var pos = [[1560, 520, 1], [1290, 640, .9], [1040, 560, 1], [800, 470, 1.55], [560, 680, .95], [330, 640, 1], [120, 590, .8], [1780, 700, .8], [1480, 860, .7]];
    var bal = function bal(i) {
      var c = bc[i % 6];
      return "<svg width=\"150\" height=\"240\" viewBox=\"0 0 150 240\"><defs><linearGradient id=\"qx-g".concat(i, "\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"").concat(c[0], "\"/><stop offset=\".5\" stop-color=\"").concat(c[1], "\"/><stop offset=\"1\" stop-color=\"").concat(c[0], "\"/></linearGradient></defs><path d=\"M75 4C130 4 148 56 138 100C128 140 98 168 90 176H60C52 168 22 140 12 100C2 56 20 4 75 4Z\" fill=\"url(#qx-g").concat(i, ")\"/><path d=\"M75 4C58 40 56 130 60 176M75 4C92 40 94 130 90 176M75 4C30 40 24 130 60 176M75 4C120 40 126 130 90 176\" stroke=\"rgba(255,255,255,.45)\" stroke-width=\"3\" fill=\"none\"/><path d=\"M60 176L52 206M90 176L98 206\" stroke=\"#7a4a24\" stroke-width=\"3\"/><rect x=\"48\" y=\"204\" width=\"54\" height=\"30\" rx=\"5\" fill=\"#9a6232\"/><rect x=\"48\" y=\"212\" width=\"54\" height=\"5\" fill=\"#7a4a24\"/></svg>");
    };
    var b = RAIL("q-bds", "q-bd", D.apps, function (a, i) {
      return "".concat(bal(i), "<div class=\"q-bi\">").concat(AI(a, 40, 1.9), "</div><div class=\"q-lb\">").concat(a[0], "</div>");
    });
    var flags = D.prayers.map(function (p, i) {
      var on = i == D.next;
      return "<div style=\"position:absolute;right:".concat(900 + i * 170, "px;top:").concat(on ? 6 : Math.abs(Math.sin(i * 1.2)) * 26 + 8, "px;width:140px;height:").concat(on ? 190 : 160, "px;background:").concat(on ? '#FF5C8A' : ['#FFC857', '#35C2B9', '#7B61FF', '#4DA8FF', '#FFA630', '#FF7A59'][i], ";clip-path:polygon(0 0,100% 0,50% 100%);color:#fff;text-align:center;padding-top:14px;font-weight:800;font-size:").concat(on ? 32 : 26, "px;line-height:1.1;transform:rotate(").concat(i % 2 ? 3 : -3, "deg)\">").concat(p[0], "<br><span style=\"font-size:").concat(on ? 36 : 28, "px\">").concat(A(p[1]), "</span></div>");
    }).join('');
    return "<div class=\"q-cl\" style=\"left:700px;top:270px;width:240px;height:70px;box-shadow:60px -26px 0 #fff,120px 6px 0 #fff\"></div><div class=\"q-cl\" style=\"left:1100px;top:180px;width:220px;height:60px;opacity:.8;box-shadow:50px -22px 0 #fff\"></div>\n<div class=\"q-hill\" style=\"left:-300px;width:1400px;height:420px;background:#7ED28F\"></div><div class=\"q-hill\" style=\"left:700px;width:1600px;height:460px;background:#55BF77\"></div><div class=\"q-hill\" style=\"left:250px;width:1500px;height:330px;background:#38A869\"></div>\n<div style=\"position:absolute;right:0;top:0;width:1920px;height:210px\"><svg width=\"1100\" height=\"60\" style=\"position:absolute;right:850px;top:0\" viewBox=\"0 0 1100 60\"><path d=\"M0 4Q550 70 1100 4\" stroke=\"#7a4a24\" stroke-width=\"5\" fill=\"none\"/></svg>".concat(flags, "</div>\n<div class=\"nxi q-sun\" data-a=\"w:clock\"><b>").concat(D.time, "</b><div style=\"font-size:30px;font-weight:700;color:#7a4a24\">").concat(D.day, " \xB7 ").concat(A(D.greg), "</div><div style=\"font-size:26px;color:#E8452C;font-weight:800\">").concat(A(D.hijri), " \u0647\u0640</div></div>\n").concat(b, "\n<div class=\"nxi\" data-a=\"w:verse\" style=\"position:absolute;left:60px;top:230px;width:540px;background:#fff;border-radius:60px;padding:26px 44px;box-shadow:0 10px 0 rgba(40,60,120,.15);text-align:center\"><div style=\"font-size:38px;line-height:1.55;font-weight:700\">").concat(D.vq, "</div><div style=\"font-size:21px;color:#8a93b8\">").concat(D.verseRef, "</div></div>\n<div class=\"nxi\" data-a=\"w:match\" style=\"position:absolute;left:60px;bottom:90px;width:430px;background:#9a6232;border:8px solid #7a4a24;border-radius:14px;padding:12px 18px;color:#fff3de;box-shadow:0 12px 0 rgba(0,0,0,.18)\"><div style=\"font-size:21px;font-weight:700\">").concat(D.live.comp, " \xB7 \u25CF ").concat(D.live.min, "</div><div style=\"display:flex;justify-content:space-around;align-items:center;text-align:center;font-size:23px\"><span>").concat(D.live.home, "</span><b style=\"font-size:70px;font-weight:800;line-height:1\">").concat(D.sc("-"), "</b><span>").concat(D.live.away, "</span></div></div>\n<div class=\"nxi\" data-a=\"w:news\" style=\"position:absolute;left:520px;bottom:110px;background:#fff;border-radius:16px;padding:10px 24px;font-size:23px;font-weight:700;box-shadow:0 8px 0 rgba(40,60,120,.18);width:520px;line-height:1.4\">").concat(ic('news', 26, 2), " ").concat(D.news[0][0], "</div>");
  };
  NX.css("balloon", "#nx[data-s=balloon] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=balloon] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\nbody.nx-photo #nx[data-s=balloon] .q-cl,\nbody.nx-photo #nx[data-s=balloon] .q-hill { display: none; }\n#nxVeil[data-s=balloon] { background: linear-gradient(0deg, rgba(169,225,255,.82), rgba(169,225,255,.28) 55%, rgba(169,225,255,.6)); }\n#nxArt[data-s=balloon] { background:linear-gradient(180deg,#5cc3ff 0%,#a9e1ff 45%,#ffe6c4 78%,#ffcf9e 100%); }\nbody.nx-on #nx[data-s=balloon] { font-family:'Baloo Bhaijaan 2'; color:#2d3a63; }\n#nx[data-s=balloon] .q-cl { position:absolute;background:#fff;border-radius:100px;opacity:.95 }\n#nx[data-s=balloon] .q-sun { position:absolute;right:90px;top:30px;width:340px;height:340px;border-radius:50%;background:radial-gradient(circle,#FFF3B0 0 55%,#FFD23F 56%);box-shadow:0 0 0 24px rgba(255,236,140,.35),0 0 0 54px rgba(255,236,140,.2);display:flex;flex-direction:column;align-items:center;justify-content:center }\n#nx[data-s=balloon] .q-sun b { font-size:130px;font-weight:800;line-height:1;direction:ltr;color:#E8452C }\n#nx[data-s=balloon] .q-bd { position:absolute;filter:drop-shadow(0 14px 12px rgba(40,60,120,.28)) }\n#nx[data-s=balloon] .q-lb { position:absolute;width:190px;text-align:center;font-size:23px;font-weight:800;background:#fff;border-radius:14px;padding:2px 8px;box-shadow:0 6px 0 rgba(40,60,120,.18) }\n#nx[data-s=balloon] .q-hill { position:absolute;bottom:-60px;border-radius:50% }\n#nx[data-s=balloon] .q-bun { position:absolute;left:40px;top:0 }\n#nx[data-s=balloon] .q-bds { position: absolute; left: 0; right: 0; top: 330px; height: 520px; }\n#nx[data-s=balloon] .q-bds .nx-rail { gap: 30px; padding: 0 60px; height: 100%; align-items: flex-start; }\n#nx[data-s=balloon] .q-bd { position: relative; flex: none; width: 190px; height: 100%; filter: drop-shadow(0 14px 12px rgba(40,60,120,.28)); }\n#nx[data-s=balloon] .q-bd svg { display: block; margin: 0 auto; width: 150px; height: 240px; }\n#nx[data-s=balloon] .q-bd:nth-child(3n+1) { margin-top: 40px; }\n#nx[data-s=balloon] .q-bd:nth-child(3n+2) { margin-top: 150px; }\n#nx[data-s=balloon] .q-bd:nth-child(3n) { margin-top: 90px; }\n#nx[data-s=balloon] .q-bi { position: absolute; left: 0; right: 0; top: 56px; text-align: center; color: #fff; }\n#nx[data-s=balloon] .q-lb { position: absolute; left: 0; right: 0; top: 246px; width: auto; margin: 0 8px; }\n#nx[data-s=balloon] .q-bd.nxf { outline: none; transform: translateY(-26px) scale(1.18); z-index: 4; filter: drop-shadow(0 0 28px #fff) drop-shadow(0 14px 12px rgba(40,60,120,.4)); }\n#nx[data-s=balloon] .q-bd.nxf .q-lb { background: #FFC857; }\n#nx[data-s=balloon] .q-sun.nxf { box-shadow: 0 0 0 24px rgba(255,236,140,.55), 0 0 0 60px rgba(255,255,255,.4); }");
  NX.reg({
    list: [['balloon', 'المناطيد', 'كل تطبيق منطاد، والصلوات رايات معلّقة', 'n2']],
    vars: {"balloon": {
      bg: '#a9e1ff',
      panel: '#ffffff',
      ink: '#2d3a63',
      ink2: '#6b77a3',
      acc: '#FF5C8A',
      acc2: '#FFA630',
      line: '#FF5C8A66',
      font: "'Baloo Bhaijaan 2',sans-serif",
      head: "'Baloo Bhaijaan 2',sans-serif",
      r: '24px',
      dark: 0
    }},
    T: T
  });
})();
