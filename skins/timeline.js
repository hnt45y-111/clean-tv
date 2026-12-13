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
  T.timeline = function (d) {
    var D = adapt(d);
    var X = function X(m) {
        return 1800 - m / 1440 * 1680;
      },
      AX = 560,
      AY = 620;
    var axis = 'linear-gradient(90deg,#0b1030 0%,#243a8a 17%,#ff9a52 27%,#7fd0ff 38%,#8fd8ff 62%,#ff8a4b 72%,#4a2b7a 85%,#0b1030 100%)';
    var tick = '';
    for (var h = 0; h <= 24; h++) {
      var x = X(h * 60);
      tick += "<div style=\"position:absolute;right:".concat(1920 - x, "px;top:").concat(AY + 18, "px;width:2px;height:").concat(h % 6 ? 10 : 22, "px;background:rgba(255,255,255,.55)\"></div>").concat(h % 3 == 0 ? "<div style=\"position:absolute;right:".concat(1920 - x - 30, "px;top:").concat(AY + 42, "px;width:60px;text-align:center;font-family:Teko;font-size:26px;color:#9aa4e6\">").concat(String(h % 24).padStart(2, '0'), ":00</div>") : '');
    }
    var sr = 392,
      ss = 1021,
      cx = (X(sr) + X(ss)) / 2,
      rx = (X(sr) - X(ss)) / 2,
      ry = 330;
    var th = (D.nowMin - sr) / (ss - sr) * Math.PI,
      sx = cx + rx * Math.cos(th),
      sy = AY - ry * Math.sin(th);
    var arc = "<svg style=\"position:absolute;left:0;top:0\" width=\"1920\" height=\"1080\"><path d=\"M".concat(cx + rx, " ").concat(AY, " A").concat(rx, " ").concat(ry, " 0 0 0 ").concat(cx - rx, " ").concat(AY, "\" fill=\"none\" stroke=\"rgba(255,220,140,.5)\" stroke-width=\"3\" stroke-dasharray=\"3 12\" stroke-linecap=\"round\"/></svg><div style=\"position:absolute;left:").concat(sx - 46, "px;top:").concat(sy - 46, "px;width:92px;height:92px;border-radius:50%;background:radial-gradient(#fff7c8,#FFC857);box-shadow:0 0 0 14px rgba(255,200,87,.25),0 0 80px #FFC857\"></div>");
    var cards = '';
    D.prayers.forEach(function (p, i) {
      var x = X(p[2]),
        on = i == D.next;
      var lo = i % 2 ? 96 : 0;
      cards += "<div class=\"q-pin\" style=\"right:".concat(1920 - x - 1, "px;top:").concat(AY + 18, "px;height:").concat(60 + lo, "px\"></div><div class=\"nxi q-card ").concat(on ? 'q-on' : '', "\" data-a=\"w:pray").concat(i, "\" style=\"width:170px;right:").concat(1920 - x - 85, "px;top:").concat(AY + 80 + lo, "px;").concat(on ? 'z-index:3' : '', "\">").concat(p[0], "<b>").concat(A(p[1]), "</b></div>");
    });
    var mx = X(1200);
    return "<div class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:60px;top:44px\"><div style=\"font-family:Teko;font-size:210px;line-height:.9;font-weight:400;direction:ltr\">".concat(D.time, "</div><div style=\"font-size:30px;font-weight:700;color:#FFC857\">").concat(D.day, " \xB7 ").concat(A(D.greg), "</div><div style=\"font-size:24px;color:#9aa4e6\">").concat(A(D.hijri), " \u0647\u0640</div></div>\n<div class=\"nxi\" data-a=\"w:wx\" style=\"position:absolute;right:70px;top:50px;text-align:left;direction:ltr;display:flex;gap:18px;align-items:center\">").concat(ic('sun', 64, 1.4), "<div><div style=\"font-family:Teko;font-size:84px;line-height:1\">").concat(D.temp, "</div><div style=\"font-size:22px;color:#9aa4e6\">").concat(D.city, " \xB7 ").concat(D.wx, "</div></div></div>\n").concat(arc, "\n<div style=\"position:absolute;right:").concat(X(D.nowMin) < 0 ? 0 : 1920 - X(D.nowMin) - 1, "px;top:").concat(AY - 40, "px;width:3px;height:80px;background:#FFC857;box-shadow:0 0 14px #FFC857\"></div>\n<div style=\"position:absolute;left:70px;right:120px;top:").concat(AY, "px;height:18px;border-radius:18px;background:").concat(axis, ";box-shadow:0 0 30px rgba(127,208,255,.25)\"></div>\n<div class=\"q-dot\" style=\"right:").concat(1920 - X(D.nowMin) - 10, "px;top:").concat(AY - 1, "px;background:#FFC857\"></div>").concat(tick).concat(cards, "\n<div class=\"q-pin\" style=\"right:").concat(1920 - mx - 1, "px;top:").concat(AY - 130, "px;height:130px\"></div><div class=\"nxi q-card\" data-a=\"w:match\" style=\"right:").concat(1920 - mx - 130, "px;top:").concat(AY - 250, "px;width:260px;background:rgba(229,50,45,.28);border-color:#ff7a72\">").concat(ic('ball', 34, 1.8), "<div style=\"font-size:20px\">").concat(D.live.comp, " \xB7 8:00 \u0645</div><div style=\"font-size:23px;font-weight:800\">").concat(D.matches[0][0], " \xD7 ").concat(D.matches[0][1], "</div></div>\n<div class=\"nxi\" data-a=\"w:verse\" style=\"position:absolute;right:70px;top:300px;width:470px;font-size:28px;line-height:1.7;font-weight:300;color:#e6e9ff\">").concat(D.vq, "<div style=\"font-size:19px;color:#8a93c8\">").concat(D.verseRef, "</div></div>\n<div class=\"nxi\" data-a=\"w:news\" style=\"position:absolute;left:560px;top:40px;width:760px;display:flex;flex-direction:column;gap:6px;font-size:21px;line-height:1.45\">").concat(D.news.slice(0, 3).map(function (n) {
      return "<div style=\"border-right:4px solid #FFC857;padding-right:12px;color:#d6dbff\">".concat(n[0], "</div>");
    }).join(''), "</div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 34, 1.6), "</i>").concat(a[0]);
    }));
  };
  NX.css("timeline", "#nx[data-s=timeline] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=timeline] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=timeline] { background: linear-gradient(0deg, rgba(11,16,48,.82), rgba(11,16,48,.28) 55%, rgba(11,16,48,.6)); }\n#nxArt[data-s=timeline] { background:radial-gradient(ellipse at 50% 100%,#1b2352,#0a0e26 70%); }\nbody.nx-on #nx[data-s=timeline] { font-family:Almarai; color:#fff; }\n#nx[data-s=timeline] .q-card { position:absolute;width:190px;text-align:center;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.28);border-radius:20px;padding:10px 8px;backdrop-filter:blur(8px) }\n#nx[data-s=timeline] .q-card b { display:block;font-family:Teko;font-size:44px;line-height:1;font-weight:600 }\n#nx[data-s=timeline] .q-card.q-on { background:#FFC857;color:#2a1b00;border:0;box-shadow:0 0 50px rgba(255,200,87,.6);transform:scale(1.15) }\n#nx[data-s=timeline] .q-pin { position:absolute;width:2px;background:rgba(255,255,255,.5) }\n#nx[data-s=timeline] .q-dot { position:absolute;width:20px;height:20px;border-radius:50%;background:#fff;border:5px solid #0a0e26 }\n#nx[data-s=timeline] .q-ap { position:absolute;bottom:34px;width:118px;text-align:center;font-size:19px;color:#cdd3f5 }\n#nx[data-s=timeline] .q-ap i { display:grid;place-items:center;width:70px;height:70px;border-radius:50%;margin:0 auto 6px;border:1.5px solid rgba(255,255,255,.4) }\n#nx[data-s=timeline] .q-ap.nxf { color:#fff;font-weight:800 }\n#nx[data-s=timeline] .q-ap.nxf i { background:#FFC857;color:#2a1b00;border:0;transform:scale(1.18) }\n#nx[data-s=timeline] .q-aps { position: absolute; left: 70px; right: 70px; bottom: 30px; height: 140px; }\n#nx[data-s=timeline] .q-aps .nx-rail { gap: 18px; height: 100%; padding: 6px 4px; }\n#nx[data-s=timeline] .q-aps .q-ap { position: relative; right: auto; left: auto; flex: none; }\n#nx[data-s=timeline] .nxi.q-card.nxf,\n#nx[data-s=timeline] .nxi.nxf { outline: 4px solid #FFC857; outline-offset: 4px; }");
  NX.reg({
    list: [['timeline', 'الخط الزمني', 'يومك كله على خط واحد مع قوس الشمس', 'n2']],
    vars: {"timeline": {
      bg: '#0b1030',
      panel: '#151a45',
      ink: '#ffffff',
      ink2: '#9aa4e6',
      acc: '#FFC857',
      acc2: '#7fd0ff',
      line: '#FFC85766',
      font: "'Tajawal',sans-serif",
      head: "'Teko','Tajawal',sans-serif",
      r: '18px',
      dark: 1
    }},
    T: T
  });
})();
