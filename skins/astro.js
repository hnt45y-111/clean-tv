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
  T.astro = function (d) {
    var D = adapt(d);
    var s = 11;
    var r = function r() {
      return (s = s * 16807 % 2147483647) / 2147483647;
    };
    var st = '';
    for (var i = 0; i < 120; i++) st += "<circle cx=\"".concat(r() * 1920, "\" cy=\"").concat(r() * 1080, "\" r=\"").concat(r() * 1.6 + .3, "\" fill=\"#fff\" opacity=\"").concat(.2 + r() * .6, "\"/>");
    var C = [640, 540],
      R = 430;
    var ring = '',
      ticks = '',
      names = '';
    for (var h = 0; h < 24; h++) {
      var a = h / 24 * 2 * Math.PI - Math.PI / 2;
      var x1 = C[0] + Math.cos(a) * (R - 30),
        y1 = C[1] + Math.sin(a) * (R - 30),
        x2 = C[0] + Math.cos(a) * (R - (h % 6 == 0 ? 64 : 46)),
        y2 = C[1] + Math.sin(a) * (R - (h % 6 == 0 ? 64 : 46));
      ticks += "<line x1=\"".concat(x1, "\" y1=\"").concat(y1, "\" x2=\"").concat(x2, "\" y2=\"").concat(y2, "\" stroke=\"#2b1b04\" stroke-width=\"").concat(h % 6 == 0 ? 5 : 3, "\"/>");
      if (h % 3 == 0) {
        var tx = C[0] + Math.cos(a) * (R - 92),
          ty = C[1] + Math.sin(a) * (R - 92);
        names += "<text x=\"".concat(tx, "\" y=\"").concat(ty + 9, "\" text-anchor=\"middle\" font-family=\"Cairo\" font-weight=\"800\" font-size=\"26\" fill=\"#2b1b04\">").concat(A(String(h)), "</text>");
      }
    }
    for (var m = 0; m < 96; m++) {
      var _a = m / 96 * 2 * Math.PI;
      ticks += "<line x1=\"".concat(C[0] + Math.cos(_a) * (R - 30), "\" y1=\"").concat(C[1] + Math.sin(_a) * (R - 30), "\" x2=\"").concat(C[0] + Math.cos(_a) * (R - 38), "\" y2=\"").concat(C[1] + Math.sin(_a) * (R - 38), "\" stroke=\"#2b1b04\" stroke-width=\"1.5\"/>");
    }
    var pm = '';
    D.prayers.forEach(function (p, i) {
      var mins = p[2];
      var a = mins / 1440 * 2 * Math.PI - Math.PI / 2;
      var on = i == D.next;
      var rr = R + 34;
      var x = C[0] + Math.cos(a) * (R + 10),
        y = C[1] + Math.sin(a) * (R + 10);
      pm += "<circle cx=\"".concat(x, "\" cy=\"").concat(y, "\" r=\"").concat(on ? 20 : 12, "\" fill=\"").concat(on ? '#fff3c4' : '#2b1b04', "\" stroke=\"#d9b25a\" stroke-width=\"4\"/>");
    });
    var an = D.nowMin / 1440 * 2 * Math.PI - Math.PI / 2;
    var ali = "<g><line x1=\"".concat(C[0] - Math.cos(an) * R * .95, "\" y1=\"").concat(C[1] - Math.sin(an) * R * .95, "\" x2=\"").concat(C[0] + Math.cos(an) * (R + 6), "\" y2=\"").concat(C[1] + Math.sin(an) * (R + 6), "\" stroke=\"#fff3c4\" stroke-width=\"10\" stroke-linecap=\"round\"/><circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"26\" fill=\"#fff3c4\" stroke=\"#8c6420\" stroke-width=\"6\"/></g>");
    var svg = "<svg class=\"q-ab\" style=\"left:0;top:0\" width=\"1920\" height=\"1080\">".concat(st, "\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R + 60, "\" fill=\"#6f4d16\" opacity=\".6\"/>\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R + 44, "\" fill=\"url(#qx-br)\" stroke=\"#fff3c4\" stroke-width=\"3\"/><defs><radialGradient id=\"qx-br\" cx=\".35\" cy=\".3\"><stop offset=\"0\" stop-color=\"#f4d98a\"/><stop offset=\".6\" stop-color=\"#cfa447\"/><stop offset=\"1\" stop-color=\"#8c6420\"/></radialGradient></defs>\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R, "\" fill=\"#e7c86f\" stroke=\"#2b1b04\" stroke-width=\"6\"/>\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R - 110, "\" fill=\"none\" stroke=\"#2b1b04\" stroke-width=\"2\" stroke-dasharray=\"6 8\"/>\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R - 190, "\" fill=\"none\" stroke=\"#2b1b04\" stroke-width=\"3\"/>\n<g stroke=\"#2b1b04\" stroke-width=\"2\" fill=\"none\" opacity=\".7\"><line x1=\"").concat(C[0] - R + 40, "\" y1=\"").concat(C[1], "\" x2=\"").concat(C[0] + R - 40, "\" y2=\"").concat(C[1], "\"/><line x1=\"").concat(C[0], "\" y1=\"").concat(C[1] - R + 40, "\" x2=\"").concat(C[0], "\" y2=\"").concat(C[1] + R - 40, "\"/><ellipse cx=\"").concat(C[0], "\" cy=\"").concat(C[1] + 40, "\" rx=\"").concat(R - 200, "\" ry=\"").concat(R - 250, "\"/></g>\n").concat(ticks).concat(names).concat(pm).concat(ali, "\n<path d=\"M").concat(C[0] - 40, " ").concat(C[1] - R - 60, " a40 40 0 1 1 80 0\" fill=\"none\" stroke=\"#d9b25a\" stroke-width=\"14\"/><circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1] - R - 110, "\" r=\"22\" fill=\"none\" stroke=\"#d9b25a\" stroke-width=\"12\"/></svg>");
    var nx = D.prayers[D.next];
    return "".concat(svg, "\n<div class=\"q-ab\" style=\"left:").concat(C[0] - 170, "px;top:").concat(C[1] + 80, "px;width:340px;text-align:center;color:#2b1b04;font-weight:800\"><div style=\"font-size:24px\">\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</div><div style=\"font-size:64px;line-height:1.05\">").concat(nx[0], "</div><div style=\"font-size:30px\">\u0628\u0639\u062F ").concat(D.left, "</div></div>\n<div class=\"q-ab\" style=\"left:").concat(C[0] - 170, "px;top:").concat(C[1] - 190, "px;width:340px;text-align:center;color:#2b1b04;font-weight:800;font-family:Teko;font-size:150px;line-height:1;direction:ltr;font-weight:500\">").concat(D.time, "</div>\n<div class=\"nxi q-br\" data-a=\"w:clock\" style=\"right:70px;top:60px;width:560px\"><div style=\"font-size:26px\">").concat(D.day, " \xB7 ").concat(A(D.greg), "</div><div style=\"font-size:40px\">").concat(A(D.hijri), " \u0647\u0640</div></div>\n<div class=\"nxi q-br\" data-a=\"w:verse\" style=\"right:70px;top:230px;width:560px;font-family:Amiri;font-size:34px;line-height:1.8;font-weight:700\">").concat(D.vq, "</div>\n<div class=\"nxi q-br\" data-a=\"w:pray\" style=\"right:70px;top:430px;width:560px;font-size:22px;line-height:1.7\">").concat(D.prayers.map(function (p, i) {
      return "<div style=\"display:flex;justify-content:space-between;".concat(i == D.next ? 'background:#fff3c4;border-radius:8px;padding:0 10px' : '', "\"><span>").concat(p[0], "</span><span>").concat(A(p[1]), "</span></div>");
    }).join(''), "</div>\n<div class=\"nxi q-br\" data-a=\"w:match\" style=\"right:70px;top:680px;width:560px;font-size:22px\"><div>\u25CF ").concat(D.live.comp, " \xB7 ").concat(D.live.min, "</div><div style=\"font-size:30px\">").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</div></div>\n<div class=\"q-ab\" style=\"left:1210px;top:620px;display:none\"></div>\n\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 36, 1.8), "</i>").concat(a[0]);
    }), "\n");
  };
  NX.css("astro", "#nx[data-s=astro] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=astro] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=astro] { background: linear-gradient(0deg, rgba(26,35,66,.82), rgba(26,35,66,.28) 55%, rgba(26,35,66,.6)); }\n#nxArt[data-s=astro] { background:radial-gradient(ellipse at 38% 50%,#1a2342,#070a18 70%); }\nbody.nx-on #nx[data-s=astro] { font-family:Cairo; color:#f6e7c1; }\n#nx[data-s=astro] .q-ab { position:absolute }\n#nx[data-s=astro] .q-br { position:absolute;background:linear-gradient(145deg,#d9b25a,#8c6420);color:#2b1b04;border-radius:14px;box-shadow:0 10px 28px rgba(0,0,0,.6),inset 0 0 0 3px rgba(255,240,190,.4);padding:16px 24px;font-weight:800 }\n#nx[data-s=astro] .q-ap { position:absolute;width:118px;text-align:center;font-size:19px;font-weight:800 }\n#nx[data-s=astro] .q-ap i { display:grid;place-items:center;width:74px;height:74px;margin:0 auto 4px;border-radius:50%;background:linear-gradient(145deg,#d9b25a,#8c6420);color:#2b1b04;box-shadow:0 6px 14px rgba(0,0,0,.5) }\n#nx[data-s=astro] .q-ap.nxf i { background:#fff3c4;box-shadow:0 0 30px #ffd66b;transform:scale(1.18) }\n#nx[data-s=astro] .q-aps { position: absolute; left: 1170px; right: 60px; bottom: 40px; height: 130px; }\n#nx[data-s=astro] .q-aps .nx-rail { gap: 16px; height: 100%; padding: 0 8px; }\n#nx[data-s=astro] .q-aps .q-ap { position: relative; left: auto; top: auto; flex: none; }");
  NX.reg({
    list: [['astro', 'الأسطرلاب', 'أسطرلاب نحاسي بحلقة ٢٤ ساعة وعلامات الصلوات', 'f2']],
    vars: {"astro": {
      bg: '#1a2342',
      panel: '#8c6420',
      ink: '#f6e7c1',
      ink2: '#cdb98a',
      acc: '#d9b25a',
      acc2: '#fff3c4',
      line: '#d9b25a66',
      font: "'Cairo',sans-serif",
      head: "'Amiri',serif",
      r: '14px',
      dark: 1
    }},
    T: T
  });
})();
