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
  T.sahn = function (d) {
    var D = adapt(d);
    var st = '';
    var s = 7;
    var r = function r() {
      return (s = s * 16807 % 2147483647) / 2147483647;
    };
    for (var i = 0; i < 70; i++) st += "<circle cx=\"".concat(r() * 1920, "\" cy=\"").concat(r() * 420, "\" r=\"").concat(r() * 1.8 + .4, "\" fill=\"#fff\" opacity=\"").concat(.3 + r() * .6, "\"/>");
    var arch = function arch(x, y, w, h, f) {
      return "<path d=\"M".concat(x, " ").concat(y + h, " L").concat(x, " ").concat(y + w / 2, " Q").concat(x, " ").concat(y, " ").concat(x + w / 2, " ").concat(y - w * .35, " Q").concat(x + w, " ").concat(y, " ").concat(x + w, " ").concat(y + w / 2, " L").concat(x + w, " ").concat(y + h, "Z\" fill=\"").concat(f, "\"/>");
    };
    var mina = function mina(x, h) {
      return "<g><rect x=\"".concat(x - 18, "\" y=\"").concat(780 - h, "\" width=\"36\" height=\"").concat(h, "\" fill=\"#e8c27a\"/><rect x=\"").concat(x - 26, "\" y=\"").concat(780 - h + 60, "\" width=\"52\" height=\"14\" fill=\"#c99a4c\"/><rect x=\"").concat(x - 26, "\" y=\"").concat(780 - h + 150, "\" width=\"52\" height=\"14\" fill=\"#c99a4c\"/><path d=\"M").concat(x - 24, " ").concat(780 - h, " Q").concat(x, " ").concat(780 - h - 60, " ").concat(x + 24, " ").concat(780 - h, "Z\" fill=\"#1fb5a8\"/><rect x=\"").concat(x - 3, "\" y=\"").concat(780 - h - 110, "\" width=\"6\" height=\"56\" fill=\"#ffd66b\"/><circle cx=\"").concat(x, "\" cy=\"").concat(780 - h - 112, "\" r=\"7\" fill=\"#ffd66b\"/></g>");
    };
    var svg = "<svg class=\"q-ab dec\" style=\"left:0;top:0\" width=\"1920\" height=\"1080\" viewBox=\"0 0 1920 1080\">\n".concat(st, "<circle cx=\"1620\" cy=\"150\" r=\"64\" fill=\"#fbe9b0\"/><circle cx=\"1646\" cy=\"136\" r=\"58\" fill=\"#1d3170\"/>\n<ellipse cx=\"960\" cy=\"800\" rx=\"1100\" ry=\"60\" fill=\"#e8b36a\" opacity=\".5\"/>\n<rect x=\"260\" y=\"600\" width=\"1400\" height=\"200\" fill=\"#e8c27a\"/>\n<rect x=\"260\" y=\"600\" width=\"1400\" height=\"14\" fill=\"#c99a4c\"/>\n").concat(mina(300, 420)).concat(mina(1620, 420)).concat(mina(440, 330)).concat(mina(1480, 330), "\n<g><rect x=\"690\" y=\"380\" width=\"540\" height=\"420\" fill=\"#ecc886\"/>\n<ellipse cx=\"960\" cy=\"380\" rx=\"230\" ry=\"190\" fill=\"#f3c751\"/><path d=\"M730 380 Q960 80 1190 380Z\" fill=\"#f3c751\"/><path d=\"M820 300 Q960 150 1100 300\" stroke=\"#fff3c4\" stroke-width=\"10\" fill=\"none\" opacity=\".5\"/>\n<rect x=\"954\" y=\"70\" width=\"12\" height=\"90\" fill=\"#ffd66b\"/><circle cx=\"960\" cy=\"64\" r=\"12\" fill=\"#ffd66b\"/>\n<rect x=\"730\" y=\"378\" width=\"460\" height=\"22\" fill=\"#1fb5a8\"/></g>\n<g><rect x=\"800\" y=\"470\" width=\"320\" height=\"330\" fill=\"#14867f\"/>").concat(arch(830, 500, 260, 300, '#0b4f68')).concat(arch(860, 540, 200, 260, '#071d33'), "</g>\n<rect x=\"260\" y=\"800\" width=\"1400\" height=\"280\" fill=\"#1a6e86\"/>\n<g opacity=\".5\">").concat(Array.from({
      length: 12
    }, function (_, i) {
      return "<rect x=\"".concat(700 + i * 40, "\" y=\"").concat(840 + i * 8, "\" width=\"").concat(220 - i * 10, "\" height=\"6\" rx=\"3\" fill=\"#ffe9a8\"/>");
    }).join(''), "</g>\n<rect x=\"0\" y=\"800\" width=\"260\" height=\"280\" fill=\"#143a52\"/><rect x=\"1660\" y=\"800\" width=\"260\" height=\"280\" fill=\"#143a52\"/>\n<path d=\"M0 780 L260 780 L260 600 L0 640Z\" fill=\"#c99a4c\" opacity=\".0\"/></svg>");
    return "".concat(svg, "\n<div class=\"q-ab nxi\" data-a=\"w:clock\" style=\"left:70px;top:46px;font-size:150px;line-height:1;font-weight:800;direction:ltr;text-shadow:0 8px 30px rgba(0,0,0,.5)\">").concat(D.time, "</div>\n<div class=\"q-ab\" style=\"left:78px;top:210px;font-size:30px;font-weight:500\">").concat(D.day, " \xB7 ").concat(A(D.greg), "<br><span style=\"color:#ffd66b;font-weight:800\">").concat(A(D.hijri), " \u0647\u0640</span></div>\n<div class=\"q-ab nxi\" data-a=\"w:verse\" style=\"right:70px;top:50px;width:520px;text-align:center;font-family:Amiri;font-size:40px;line-height:1.8;text-shadow:0 4px 18px rgba(0,0,0,.6)\">").concat(D.vq, "<div style=\"font-size:22px;font-family:Cairo;opacity:.8\">").concat(D.verseRef, "</div></div>\n<div class=\"q-pr\" style=\"left:960px;top:690px;transform:translateX(-50%);width:220px;display:none\"></div>\n").concat(D.prayers.map(function (p, i) {
      var on = i == D.next;
      var x = [330, 520, 720, 1190, 1420, 1610][i] || 0;
      return "<div class=\"nxi q-pr ".concat(on ? 'q-on' : '', "\" data-a=\"w:pray").concat(i, "\" style=\"left:").concat(x - 60, "px;top:").concat(on ? 470 : 560 + i % 2 * 20, "px;min-width:130px\">").concat(p[0], "<small>").concat(A(p[1]), "</small></div>");
    }).join(''), "\n<div class=\"q-ab\" style=\"left:960px;top:620px;transform:translateX(-50%);text-align:center;font-size:28px;font-weight:800;color:#12304a;display:none\"></div>\n<div class=\"q-ab\" style=\"left:960px;top:830px;transform:translateX(-50%);text-align:center;font-size:30px;font-weight:800;text-shadow:0 2px 10px #000\">").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(D.left, "</div>\n<div class=\"q-ab nxi\" data-a=\"w:match\" style=\"left:70px;top:840px;font-size:26px;font-weight:800;background:rgba(8,40,60,.7);padding:10px 22px;border-radius:18px;border:2px solid rgba(255,214,120,.5)\">\u25CF ").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</div>\n<div class=\"q-ab nxi\" data-a=\"w:news\" style=\"left:70px;top:920px;font-size:22px;width:560px;line-height:1.6;opacity:.9;text-shadow:0 2px 8px #000\">").concat(D.news[0][0], "</div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 40, 1.7), "</i>").concat(a[0]);
    }));
  };
  NX.css("sahn", "#nx[data-s=sahn] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=sahn] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=sahn] { background: linear-gradient(0deg, rgba(42,59,120,.82), rgba(42,59,120,.28) 55%, rgba(42,59,120,.6)); }\n#nxArt[data-s=sahn] { background:linear-gradient(#10224a,#2a3b78 40%,#e09a5a 78%,#f6c77a); }\nbody.nx-on #nx[data-s=sahn] { font-family:Cairo; color:#fff; }\n#nx[data-s=sahn] .q-ab { position:absolute }\n#nx[data-s=sahn] .q-pr { position:absolute;text-align:center;font-weight:800;font-size:26px;background:rgba(10,30,50,.55);border:2px solid rgba(255,214,120,.6);border-radius:16px;padding:6px 16px;backdrop-filter:blur(4px) }\n#nx[data-s=sahn] .q-pr.q-on { background:#ffd66b;color:#12304a;font-size:32px;box-shadow:0 0 40px rgba(255,214,107,.8) }\n#nx[data-s=sahn] .q-pr small { display:block;font-size:22px;font-weight:500 }\n#nx[data-s=sahn] .q-ap { position:absolute;width:128px;text-align:center;font-size:20px;font-weight:800 }\n#nx[data-s=sahn] .q-ap i { display:grid;place-items:center;width:84px;height:84px;margin:0 auto 4px;border-radius:50%;background:rgba(8,40,60,.75);border:2px solid rgba(255,214,120,.7) }\n#nx[data-s=sahn] .q-ap.nxf i { background:#ffd66b;color:#12304a;transform:scale(1.2);box-shadow:0 0 30px #ffd66b }\n#nx[data-s=sahn] .q-aps { position: absolute; right: 40px; bottom: 30px; width: 1100px; height: 130px; }\n#nx[data-s=sahn] .q-aps .nx-rail { gap: 12px; height: 100%; padding: 0 8px; }\n#nx[data-s=sahn] .q-aps .q-ap { position: relative; flex: none; }\n#nx[data-s=sahn] .q-pr.nxf { background: #ffd66b; color: #12304a; box-shadow: 0 0 40px rgba(255,214,107,.8); }");
  NX.reg({
    list: [['sahn', 'الصحن', 'مشهد مزار بقبة ذهبية ومنارات والصلوات على المباني', 'f2']],
    vars: {"sahn": {
      bg: '#2a3b78',
      panel: '#10224a',
      ink: '#ffffff',
      ink2: '#d6dcff',
      acc: '#ffd66b',
      acc2: '#1fb5a8',
      line: '#ffd66b66',
      font: "'Cairo',sans-serif",
      head: "'Amiri',serif",
      r: '16px',
      dark: 1
    }},
    T: T
  });
})();
