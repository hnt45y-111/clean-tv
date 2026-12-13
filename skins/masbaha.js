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
  T.masbaha = function (d) {
    var D = adapt(d);
    var pts = function pts(i) {
      var t = i / 5;
      var x = 170 + t * 1580;
      var y = 400 + Math.sin(t * Math.PI) * 190;
      return [x, y];
    };
    var cols = ['#2a8f86,#0b3f3b', '#2a8f86,#0b3f3b', '#5b4fb5,#221a5c', '#2a8f86,#0b3f3b', '#e0a82e,#7a4f00', '#2a8f86,#0b3f3b'];
    var path = 'M0 300';
    var pp = [];
    for (var i = 0; i <= 40; i++) {
      var t = i / 40;
      pp.push([t * 1920, t < .0 ? 400 : 400 + Math.sin(Math.min(Math.max((t * 1920 - 170) / 1580, 0), 1) * Math.PI) * 190]);
    }
    var str = "<path d=\"".concat(pp.map(function (p, i) {
      return (i ? 'L' : 'M') + p[0] + ' ' + p[1];
    }).join(' '), "\" stroke=\"#e9c26a\" stroke-width=\"5\" fill=\"none\" opacity=\".8\"/>");
    var small = '';
    for (var _i5 = 0; _i5 <= 40; _i5++) {
      var _t = _i5 / 40;
      var x = _t * 1920;
      var y = 400 + Math.sin(Math.min(Math.max((x - 170) / 1580, 0), 1) * Math.PI) * 190;
      if (x < 110 || x > 1810) continue;
      small += "<circle cx=\"".concat(x, "\" cy=\"").concat(y + 0, "\" r=\"9\" fill=\"url(#qx-sb)\"/>");
    }
    var beads = D.prayers.map(function (p, i) {
      var _pts = pts(i),
        _pts2 = _slicedToArray(_pts, 2),
        x = _pts2[0],
        y = _pts2[1];
      var on = i == D.next;
      var d = on ? 250 : 176;
      return "<div class=\"nxi q-bead\" data-a=\"w:pray".concat(i, "\" style=\"left:").concat(x - d / 2, "px;top:").concat(y - d / 2 + (on ? 60 : 0), "px;width:").concat(d, "px;height:").concat(d, "px;background:radial-gradient(circle at 32% 28%,").concat(cols[i].split(',')[0], ",").concat(cols[i].split(',')[1], " 78%);box-shadow:0 18px 36px rgba(0,0,0,.6)").concat(on ? ',0 0 80px rgba(255,214,107,.8)' : '', "\"><div style=\"font-size:").concat(on ? 40 : 30, "px;line-height:1\">").concat(p[0], "</div><div style=\"font-size:").concat(on ? 30 : 23, "px;opacity:.9\">").concat(A(p[1]), "</div>").concat(on ? "<div style=\"font-size:21px;margin-top:4px\">\u0628\u0639\u062F ".concat(D.left, "</div>") : '', "</div>");
    }).join('');
    var tx = 960,
      ty = 700;
    var tassel = "<svg class=\"q-ab\" style=\"left:0;top:0\" width=\"1920\" height=\"1080\"><defs><radialGradient id=\"qx-sb\" cx=\".3\" cy=\".3\"><stop offset=\"0\" stop-color=\"#fff3c4\"/><stop offset=\"1\" stop-color=\"#b8892a\"/></radialGradient></defs>".concat(str).concat(small, "</svg>");
    var dh = D.dhikrs[D.tasbihI] || D.dhikrs[0];
    return "".concat(tassel).concat(beads, "\n<div class=\"q-ab nxi\" data-a=\"w:clock\" style=\"left:70px;top:60px;font-family:Teko;font-size:190px;line-height:1;direction:ltr;font-weight:500\">").concat(D.time, "</div>\n<div class=\"q-ab\" style=\"left:80px;top:250px;font-size:28px;font-weight:500\">").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 <span style=\"color:#ffd66b\">").concat(A(D.hijri), " \u0647\u0640</span></div>\n<div class=\"q-ab nxi\" data-a=\"w:verse\" style=\"right:80px;top:40px;width:760px;text-align:center;font-family:Amiri;font-size:42px;line-height:1.8\">").concat(D.vq, "</div>\n<div class=\"q-ab nxi\" data-a=\"w:tasbih\" style=\"left:1450px;top:700px;width:400px;background:rgba(255,255,255,.08);border:2px solid rgba(233,194,106,.5);border-radius:28px;padding:18px 24px;text-align:center\"><div style=\"font-size:24px;opacity:.8\">\u0627\u0644\u0645\u0633\u0628\u062D\u0629</div><div style=\"font-family:Teko;font-size:110px;line-height:1;color:#ffd66b\">").concat(D.tasbih, "</div><div style=\"font-size:30px;font-weight:800\">").concat(typeof dh == 'string' ? dh : dh[0], "</div></div>\n<div class=\"q-ab nxi\" data-a=\"w:match\" style=\"left:70px;top:700px;width:470px;background:rgba(255,255,255,.08);border-radius:24px;padding:14px 22px;font-size:22px;line-height:1.6\"><b>\u25CF ").concat(D.live.comp, "</b><br><span style=\"font-size:28px;font-weight:800\">").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</span><br><span style=\"opacity:.8\">").concat(D.news[0][0], "</span></div>\n").concat(RAIL("q-aps", "q-sm", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 34, 1.8), "</i>").concat(a[0]);
    }));
  };
  NX.css("masbaha", "#nx[data-s=masbaha] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=masbaha] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=masbaha] { background: linear-gradient(0deg, rgba(43,26,60,.82), rgba(43,26,60,.28) 55%, rgba(43,26,60,.6)); }\n#nxArt[data-s=masbaha] { background:radial-gradient(ellipse at 50% 30%,#2b1a3c,#0d0813 75%); }\nbody.nx-on #nx[data-s=masbaha] { font-family:Cairo; color:#fff; }\n#nx[data-s=masbaha] .q-ab { position:absolute }\n#nx[data-s=masbaha] .q-bead { position:absolute;border-radius:50%;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;color:#fff }\n#nx[data-s=masbaha] .q-sm { position:absolute;width:104px;text-align:center;font-size:18px;font-weight:800 }\n#nx[data-s=masbaha] .q-sm i { display:grid;place-items:center;width:70px;height:70px;margin:0 auto 4px;border-radius:50%;background:radial-gradient(circle at 30% 28%,#7fe3d6,#0f6e69 70%);box-shadow:0 8px 14px rgba(0,0,0,.5) }\n#nx[data-s=masbaha] .q-sm.nxf i { background:radial-gradient(circle at 30% 28%,#fff6c9,#e0a82e 70%);color:#3b2600;transform:scale(1.2);box-shadow:0 0 30px #ffd66b }\n#nx[data-s=masbaha] .q-aps { position: absolute; left: 560px; width: 840px; bottom: 30px; height: 120px; }\n#nx[data-s=masbaha] .q-aps .nx-rail { gap: 14px; height: 100%; padding: 0 8px; }\n#nx[data-s=masbaha] .q-aps .q-sm { position: relative; flex: none; }\n#nx[data-s=masbaha] .q-bead.nxf { filter: brightness(1.3); transform: scale(1.06); }");
  NX.reg({
    list: [['masbaha', 'المسبحة', 'خرز على خيط والصلاة القادمة خرزة كبيرة متوهجة مع عدّاد التسبيح', 'f2']],
    vars: {"masbaha": {
      bg: '#2b1a3c',
      panel: '#3a2650',
      ink: '#ffffff',
      ink2: '#cdbfe0',
      acc: '#e9c26a',
      acc2: '#2a8f86',
      line: '#e9c26a66',
      font: "'Cairo',sans-serif",
      head: "'Amiri',serif",
      r: '28px',
      dark: 1
    }},
    T: T
  });
})();
