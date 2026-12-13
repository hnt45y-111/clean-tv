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
  T.rug = function (d) {
    var D = adapt(d);
    var fr = '';
    for (var x = 0; x < 1920; x += 9) {
      fr += "<line x1=\"".concat(x, "\" y1=\"0\" x2=\"").concat(x, "\" y2=\"44\" stroke=\"#EADFC4\"/><line x1=\"").concat(x, "\" y1=\"1036\" x2=\"").concat(x, "\" y2=\"1080\" stroke=\"#EADFC4\"/>");
    }
    var cx = 960,
      cy = 540;
    var dia = "<pattern id=\"qx-dia\" width=\"70\" height=\"70\" patternUnits=\"userSpaceOnUse\"><rect width=\"70\" height=\"70\" fill=\"#7A1420\"/><polygon points=\"35,6 64,35 35,64 6,35\" fill=\"#EADFC4\"/><polygon points=\"35,18 52,35 35,52 18,35\" fill=\"#14224f\"/><circle cx=\"35\" cy=\"35\" r=\"5\" fill=\"#E8C27A\"/></pattern><pattern id=\"qx-dots\" width=\"44\" height=\"44\" patternUnits=\"userSpaceOnUse\"><rect width=\"44\" height=\"44\" fill=\"#12204f\"/><path d=\"M22 6L38 22L22 38L6 22Z\" fill=\"none\" stroke=\"#2b3f86\" stroke-width=\"2\"/><circle cx=\"22\" cy=\"22\" r=\"3\" fill=\"#2b3f86\"/></pattern>";
    var med = "<polygon points=\"".concat(cx, ",150 ").concat(cx + 450, ",").concat(cy, " ").concat(cx, ",930 ").concat(cx - 450, ",").concat(cy, "\" fill=\"#8E1B2B\" stroke=\"#E8C27A\" stroke-width=\"6\"/><polygon points=\"").concat(cx, ",200 ").concat(cx + 395, ",").concat(cy, " ").concat(cx, ",880 ").concat(cx - 395, ",").concat(cy, "\" fill=\"#12204f\" stroke=\"#EADFC4\" stroke-width=\"4\"/><polygon points=\"").concat(cx, ",260 ").concat(cx + 330, ",").concat(cy, " ").concat(cx, ",820 ").concat(cx - 330, ",").concat(cy, "\" fill=\"#7A1420\" stroke=\"#E8C27A\" stroke-width=\"4\"/><circle cx=\"").concat(cx, "\" cy=\"").concat(cy, "\" r=\"232\" fill=\"#EADFC4\" stroke=\"#E8C27A\" stroke-width=\"8\"/><circle cx=\"").concat(cx, "\" cy=\"").concat(cy, "\" r=\"212\" fill=\"none\" stroke=\"#7A1420\" stroke-width=\"3\" stroke-dasharray=\"10 8\"/>");
    var corner = function corner(x, y, w, h, flipX, flipY) {
      return "<g transform=\"translate(".concat(x, ",").concat(y, ")\"><polygon points=\"").concat([[40, 0], [w - 40, 0], [w, 40], [w, h - 40], [w - 40, h], [40, h], [0, h - 40], [0, 40]].map(function (p) {
        return p.join(',');
      }).join(' '), "\" fill=\"#7A1420\" stroke=\"#E8C27A\" stroke-width=\"5\"/><polygon points=\"").concat([[52, 12], [w - 52, 12], [w - 12, 52], [w - 12, h - 52], [w - 52, h - 12], [52, h - 12], [12, h - 52], [12, 52]].map(function (p) {
        return p.join(',');
      }).join(' '), "\" fill=\"none\" stroke=\"#EADFC4\" stroke-width=\"2\"/></g>");
    };
    var apps = '';
    return "<svg width=\"1920\" height=\"1080\" viewBox=\"0 0 1920 1080\"><defs>".concat(dia, "</defs><rect x=\"0\" y=\"44\" width=\"1920\" height=\"992\" fill=\"#7A1420\"/><rect x=\"70\" y=\"100\" width=\"1780\" height=\"880\" fill=\"none\" stroke=\"url(#qx-dia)\" stroke-width=\"64\"/><rect x=\"118\" y=\"148\" width=\"1684\" height=\"784\" fill=\"none\" stroke=\"#EADFC4\" stroke-width=\"6\"/><rect x=\"132\" y=\"162\" width=\"1656\" height=\"756\" fill=\"none\" stroke=\"#E8C27A\" stroke-width=\"3\"/><rect x=\"146\" y=\"176\" width=\"1628\" height=\"728\" fill=\"url(#qx-dots)\"/>").concat(fr).concat(med).concat(corner(176, 196, 390, 300)).concat(corner(1354, 196, 390, 300)).concat(corner(176, 584, 390, 300)).concat(corner(1354, 584, 390, 300), "</svg>\n<div class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:").concat(cx - 210, "px;top:").concat(cy - 190, "px;width:420px;text-align:center;color:#5a0f1b;border-radius:50%\"><div style=\"font-family:'Reem Kufi';font-size:130px;line-height:1;direction:ltr;font-weight:700\">").concat(D.time, "</div><div style=\"font-size:30px;font-weight:800\">").concat(D.day, "</div><div style=\"font-size:24px\">").concat(A(D.greg), "</div><div style=\"font-size:24px;color:#8E1B2B;font-weight:800\">").concat(A(D.hijri), " \u0647\u0640</div></div>\n<div class=\"nxi q-pn\" data-a=\"w:pray\" style=\"left:1354px;top:196px;width:390px;height:300px\"><h5>\u0627\u0644\u0635\u0644\u0627\u0629 \xB7 ").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(D.left, "</h5>").concat($(D.prayers, function (p, i) {
      return "<div class=\"q-pr ".concat(i == D.next ? 'q-on' : '', "\">").concat(p[0], "<span>").concat(A(p[1]), "</span></div>");
    }), "</div>\n<div class=\"nxi q-pn\" data-a=\"w:match\" style=\"left:176px;top:196px;width:390px;height:300px\"><h5>").concat(D.live.comp, " \xB7 \u0645\u0628\u0627\u0634\u0631</h5><div style=\"display:flex;justify-content:space-around;align-items:center;text-align:center;font-size:25px;margin-top:20px\"><span>").concat(D.live.home, "</span><b style=\"font-family:'Reem Kufi';font-size:84px;color:#fff\">").concat(D.sc("-"), "</b><span>").concat(D.live.away, "</span></div><div style=\"text-align:center;font-size:21px;color:#E8C27A\">\u25CF ").concat(D.live.min, "</div></div>\n<div class=\"nxi q-pn\" data-a=\"w:news\" style=\"left:176px;top:584px;width:390px;height:300px\"><h5>\u0627\u0644\u0623\u062E\u0628\u0627\u0631</h5>").concat($(D.news.slice(0, 3), function (n) {
      return "<div style=\"font-size:20px;line-height:1.4;border-top:1px solid rgba(232,194,122,.4);padding:4px 0\">".concat(n[0], "</div>");
    }), "</div>\n<div class=\"nxi q-pn\" data-a=\"w:verse\" style=\"left:1354px;top:584px;width:390px;height:300px;text-align:center\"><h5>\u0622\u064A\u0629 \xB7 ").concat(D.temp, " ").concat(D.city, "</h5><div style=\"font-family:Amiri;font-size:36px;line-height:1.7;margin-top:6px\">").concat(D.vq, "</div></div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 36, 1.8), "</i>").concat(a[0]);
    }));
  };
  NX.css("rug", "#nx[data-s=rug] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=rug] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=rug] { background: linear-gradient(0deg, rgba(122,20,32,.82), rgba(122,20,32,.28) 55%, rgba(122,20,32,.6)); }\n#nxArt[data-s=rug] { background:#7A1420; }\nbody.nx-on #nx[data-s=rug] { font-family:Tajawal; color:#F3E7C9; }\n#nx[data-s=rug] svg:not(.g) { position:absolute;left:0;top:0 }\n#nx[data-s=rug] .q-pn { position:absolute;color:#F3E7C9;padding:18px 26px }\n#nx[data-s=rug] .q-pn h5 { font-family:'Reem Kufi';font-size:26px;color:#E8C27A;margin-bottom:4px;text-align:center }\n#nx[data-s=rug] .q-pr { display:flex;justify-content:space-between;font-size:23px;line-height:1.4 }\n#nx[data-s=rug] .q-pr.q-on { color:#fff;font-weight:800;background:rgba(232,194,122,.25);padding:0 8px;border-radius:6px }\n#nx[data-s=rug] .q-ap { position:absolute;width:104px;text-align:center;font-size:18px;font-weight:700;color:#F3E7C9 }\n#nx[data-s=rug] .q-ap i { display:grid;place-items:center;width:84px;height:84px;margin:0 auto 4px;background:#F3E7C9;color:#7A1420;clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);padding-top:4px }\n#nx[data-s=rug] .q-ap.nxf i { background:#E8C27A;color:#3a0a12;transform:scale(1.25);filter:drop-shadow(0 0 14px #E8C27A) }\n#nx[data-s=rug] .q-aps { position: absolute; left: 640px; width: 640px; top: 770px; height: 130px; }\n#nx[data-s=rug] .q-aps .nx-rail { gap: 14px; height: 100%; padding: 0 8px; }\n#nx[data-s=rug] .q-aps .q-ap { position: relative; left: auto; top: auto; flex: none; }");
  NX.reg({
    list: [['rug', 'السجادة', 'سجادة عراقية وميدالية الساعة في النص', 'n2']],
    vars: {"rug": {
      bg: '#7A1420',
      panel: '#12204f',
      ink: '#EADFC4',
      ink2: '#E8C27A',
      acc: '#E8C27A',
      acc2: '#EADFC4',
      line: '#E8C27A66',
      font: "'Tajawal',sans-serif",
      head: "'Reem Kufi','Tajawal',sans-serif",
      r: '8px',
      dark: 1
    }},
    T: T
  });
})();
