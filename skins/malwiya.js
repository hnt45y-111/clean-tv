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
  T.malwiya = function (d) {
    var D = adapt(d);
    var s = 5;
    var r = function r() {
      return (s = s * 16807 % 2147483647) / 2147483647;
    };
    var st = '';
    for (var i = 0; i < 60; i++) st += "<circle cx=\"".concat(r() * 1920, "\" cy=\"").concat(r() * 380, "\" r=\"").concat(r() * 1.6 + .3, "\" fill=\"#fff\" opacity=\"").concat(.3 + r() * .6, "\"/>");
    var X = 640,
      tp = 150,
      base = 980;
    var tiers = '';
    var n = 5;
    for (var k = 0; k < n; k++) {
      var h = (base - tp - 120) / n;
      var y = base - (k + 1) * h;
      var w = 300 - k * 44;
      tiers += "<rect x=\"".concat(X - w / 2, "\" y=\"").concat(y, "\" width=\"").concat(w, "\" height=\"").concat(h, "\" fill=\"#e3b97a\"/>");
      for (var j = 0; j < 7; j++) {
        var yy = y + h - (j + 1) * h / 8;
        tiers += "<path d=\"M".concat(X - w / 2, " ").concat(yy + 8, " L").concat(X + w / 2, " ").concat(yy - 8, "\" stroke=\"#b8894a\" stroke-width=\"6\" opacity=\".75\"/>");
      }
      ;
      tiers += "<rect x=\"".concat(X - w / 2 - 8, "\" y=\"").concat(y - 8, "\" width=\"").concat(w + 16, "\" height=\"14\" fill=\"#c99a4c\"/>");
    }
    var tower = "<svg class=\"q-ab dec\" style=\"left:0;top:0\" width=\"1920\" height=\"1080\">".concat(st, "\n<circle cx=\"1530\" cy=\"170\" r=\"70\" fill=\"#fbe9b0\" opacity=\".95\"/><circle cx=\"1560\" cy=\"154\" r=\"64\" fill=\"#5b4a8c\"/>\n<path d=\"M0 960 Q300 900 640 940 T1300 930 T1920 950 L1920 1080 L0 1080Z\" fill=\"#6b3f3a\"/>\n<path d=\"M0 1010 Q400 970 900 1000 T1920 1000 L1920 1080 L0 1080Z\" fill=\"#4a2a2f\"/>\n<ellipse cx=\"").concat(X, "\" cy=\"").concat(base, "\" rx=\"260\" ry=\"26\" fill=\"#c99a4c\"/>\n<rect x=\"").concat(X - 220, "\" y=\"").concat(base - 100, "\" width=\"440\" height=\"100\" fill=\"#d9ac6a\"/><rect x=\"").concat(X - 220, "\" y=\"").concat(base - 100, "\" width=\"440\" height=\"10\" fill=\"#b8894a\"/>\n").concat(tiers, "\n<path d=\"M").concat(X - 44, " ").concat(tp + 40, " Q").concat(X, " ").concat(tp - 40, " ").concat(X + 44, " ").concat(tp + 40, "Z\" fill=\"#1fb5a8\"/><rect x=\"").concat(X - 3, "\" y=\"").concat(tp - 70, "\" width=\"6\" height=\"60\" fill=\"#ffd66b\"/><circle cx=\"").concat(X, "\" cy=\"").concat(tp - 74, "\" r=\"9\" fill=\"#ffd66b\"/>\n<line x1=\"").concat(X + 170, "\" y1=\"0\" x2=\"").concat(X + 170, "\" y2=\"0\"/></svg>");
    var ys = [780, 670, 560, 450, 340, 230].reverse();
    var tags = D.prayers.map(function (p, i) {
      var y = ys[i];
      var on = i == D.next;
      var left = i % 2 == 0;
      return "<div class=\"nxi q-tag ".concat(on ? 'q-on' : '', "\" data-a=\"w:pray").concat(i, "\" style=\"left:").concat(X + (on ? 190 : 170), "px;top:").concat(y, "px\">").concat(p[0], " ").concat(A(p[1]), "</div><div class=\"q-ab\" style=\"left:").concat(X + 110, "px;top:").concat(y + (on ? 24 : 22), "px;width:").concat(on ? 80 : 60, "px;height:3px;background:#e9c26a\"></div>");
    }).join('');
    return "".concat(tower).concat(tags, "\n<div class=\"q-ab nxi\" data-a=\"w:clock\" style=\"right:90px;top:50px;font-family:Teko;font-size:230px;line-height:1;direction:ltr;font-weight:500;text-shadow:0 6px 30px rgba(0,0,0,.4)\">").concat(D.time, "</div>\n<div class=\"q-ab\" style=\"right:100px;top:270px;font-size:30px;font-weight:500;width:900px;direction:rtl;text-align:right;white-space:nowrap\">").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 <span style=\"color:#ffd66b;font-weight:800\">").concat(A(D.hijri), " \u0647\u0640</span></div>\n<div class=\"nxi q-card\" data-a=\"w:verse\" style=\"right:90px;top:340px;width:760px;font-family:Amiri;font-size:40px;line-height:1.8;text-align:center\">").concat(D.vq, "</div>\n<div class=\"nxi q-card\" data-a=\"w:match\" style=\"right:90px;top:560px;width:370px;font-size:22px;line-height:1.7\"><b>").concat(D.live.comp, "</b><br><span style=\"font-size:27px;font-weight:800\">").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</span></div>\n<div class=\"nxi q-card\" data-a=\"w:news\" style=\"right:480px;top:560px;width:370px;font-size:22px;line-height:1.6\">").concat(D.news[0][0], "</div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 34, 1.8), "</i>").concat(a[0]);
    }, 1), "\n<div class=\"q-ab\" style=\"left:90px;top:60px;font-size:28px;font-weight:800;background:rgba(15,20,50,.55);padding:8px 24px;border-radius:30px;border:2px solid rgba(233,194,106,.5)\">").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(D.left, "</div>");
  };
  NX.css("malwiya", "#nx[data-s=malwiya] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=malwiya] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=malwiya] { background: linear-gradient(0deg, rgba(107,74,138,.82), rgba(107,74,138,.28) 55%, rgba(107,74,138,.6)); }\n#nxArt[data-s=malwiya] { background:linear-gradient(#1b2a5e 0%,#6b4a8a 45%,#e58a5a 80%,#f4c277 100%); }\nbody.nx-on #nx[data-s=malwiya] { font-family:Cairo; color:#fff; }\n#nx[data-s=malwiya] .q-ab { position:absolute }\n#nx[data-s=malwiya] .q-tag { position:absolute;background:linear-gradient(145deg,#e9c26a,#a87820);color:#2b1b04;font-weight:800;border-radius:12px 40px 40px 12px;padding:6px 26px 6px 18px;font-size:27px;box-shadow:0 8px 18px rgba(0,0,0,.45) }\n#nx[data-s=malwiya] .q-tag.q-on { background:#fff3c4;font-size:34px;box-shadow:0 0 40px #ffd66b }\n#nx[data-s=malwiya] .q-card { position:absolute;background:rgba(15,20,50,.55);border:2px solid rgba(233,194,106,.5);border-radius:24px;padding:16px 24px;backdrop-filter:blur(6px) }\n#nx[data-s=malwiya] .q-ap { width:120px;text-align:center;font-size:19px;font-weight:800 }\n#nx[data-s=malwiya] .q-ap i { display:grid;place-items:center;width:72px;height:72px;margin:0 auto 4px;border-radius:50%;background:rgba(255,255,255,.14);border:2px solid rgba(233,194,106,.7) }\n#nx[data-s=malwiya] .q-ap.nxf i { background:#ffd66b;color:#3b2600;transform:scale(1.18);box-shadow:0 0 28px #ffd66b }\n#nx[data-s=malwiya] .q-aps { position: absolute; right: 90px; bottom: 40px; width: 540px; height: 280px; }\n#nx[data-s=malwiya] .q-aps .nx-rail { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px 18px; }");
  NX.reg({
    list: [['malwiya', 'الملوية', 'برج سامراء الحلزوني تعلّق عليه الصلوات', 'f2']],
    vars: {"malwiya": {
      bg: '#6b4a8a',
      panel: '#1b2a5e',
      ink: '#ffffff',
      ink2: '#ffe9c4',
      acc: '#e9c26a',
      acc2: '#1fb5a8',
      line: '#e9c26a66',
      font: "'Cairo',sans-serif",
      head: "'Amiri',serif",
      r: '24px',
      dark: 1
    }},
    T: T
  });
})();
