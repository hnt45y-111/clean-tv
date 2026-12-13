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
  T.ink = function (d) {
    var D = adapt(d);
    var blots = [['#8ecbd4', 700, 520, 130, 150, .65], ['#f2b29a', 560, 440, 1180, 330, .6], ['#c8b4e6', 640, 420, 520, 640, .5], ['#b9d9a0', 420, 320, 1520, 740, .45]];
    var wc = "<svg class=\"q-wc dec\" width=\"1920\" height=\"1080\"><defs><filter id=\"qx-w\"><feTurbulence type=\"fractalNoise\" baseFrequency=\".012\" numOctaves=\"3\" seed=\"4\"/><feDisplacementMap in=\"SourceGraphic\" scale=\"120\"/><feGaussianBlur stdDeviation=\"18\"/></filter></defs>".concat(blots.map(function (_ref) {
      var _ref2 = _slicedToArray(_ref, 6),
        c = _ref2[0],
        w = _ref2[1],
        h = _ref2[2],
        x = _ref2[3],
        y = _ref2[4],
        o = _ref2[5];
      return "<ellipse cx=\"".concat(x + w / 2, "\" cy=\"").concat(y + h / 2, "\" rx=\"").concat(w / 2, "\" ry=\"").concat(h / 2, "\" fill=\"").concat(c, "\" opacity=\"").concat(o, "\" filter=\"url(#qx-w)\"/>");
    }).join(''), "</svg>");
    var noise = "<svg class=\"q-n dec\" width=\"1920\" height=\"1080\"><filter id=\"qx-g\"><feTurbulence type=\"fractalNoise\" baseFrequency=\".8\" numOctaves=\"2\"/><feColorMatrix values=\"0 0 0 0 .3 0 0 0 0 .25 0 0 0 0 .2 0 0 0 .7 0\"/></filter><rect width=\"1920\" height=\"1080\" filter=\"url(#qx-g)\"/></svg>";
    var sx = function sx(i) {
      return 1700 - i * (1500 / 5);
    };
    var pr = '<svg style="position:absolute;left:0;top:0" width="1920" height="1080"><path d="M170 600 C700 590 1200 612 1750 598" stroke="#15181f" stroke-width="2" fill="none"/>';
    D.prayers.forEach(function (p, i) {
      var on = i == D.next;
      pr += "<circle cx=\"".concat(sx(i), "\" cy=\"").concat(600 + (i % 2 ? 4 : -4), "\" r=\"").concat(on ? 0 : 10 + i * 1.5, "\" fill=\"#15181f\"/>");
    });
    pr += '</svg>';
    var pl = '';
    D.prayers.forEach(function (p, i) {
      var on = i == D.next;
      pl += "<div style=\"position:absolute;right:".concat(1920 - sx(i) - 70, "px;top:").concat(on ? 635 : 625, "px;width:140px;text-align:center;font-size:").concat(on ? 30 : 25, "px;").concat(on ? 'font-weight:500' : 'font-weight:300', "\">").concat(on ? '' : p[0] + '<br>', "<span style=\"font-size:").concat(on ? 0 : 23, "px\">").concat(on ? '' : A(p[1]), "</span></div>");
    });
    return "".concat(wc).concat(noise).concat(pr, "\n<div class=\"q-ink nxi\" data-a=\"w:verse\" style=\"position:absolute;right:130px;top:110px;font-size:").concat(D.verse.length <= 36 ? 150 : D.verse.length <= 70 ? 112 : D.verse.length <= 120 ? 80 : 58, "px;line-height:1.4;width:1000px\">").concat(D.verse, "<div style=\"font-size:24px;font-weight:300;font-family:Tajawal;margin-top:10px\">").concat(D.verseRef, "</div></div>\n<div class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:110px;top:60px;font-weight:200;font-size:210px;line-height:1;direction:ltr;letter-spacing:-6px\">").concat(D.time, "</div>\n<div style=\"position:absolute;left:120px;top:290px;font-size:30px;font-weight:400\">").concat(D.day, " \xB7 ").concat(A(D.greg), "</div><div style=\"position:absolute;left:120px;top:336px;font-size:26px;font-weight:300;color:#7a1f1f\">").concat(A(D.hijri), " \u0647\u0640 \xB7 ").concat(D.city, " \xB7 ").concat(D.temp, "</div>\n").concat(pl, "<div class=\"nxi q-seal\" data-a=\"w:pray\" style=\"right:").concat(1920 - sx(D.next) - 72, "px;top:622px;width:144px;height:92px;font-size:44px\">").concat(D.prayers[D.next][0], "</div>\n<div style=\"position:absolute;right:").concat(1920 - sx(D.next) - 110, "px;top:730px;width:220px;text-align:center;font-size:24px;font-weight:300\">").concat(A(D.prayers[D.next][1]), " \xB7 \u0628\u0639\u062F ").concat(A(D.left), "</div>\n<div class=\"nxi\" data-a=\"w:match\" style=\"position:absolute;left:120px;top:760px;width:640px;font-size:25px;font-weight:300;line-height:1.9\">").concat(D.live.home, " <b style=\"font-weight:500;font-size:32px\">").concat(D.sc("—"), "</b> ").concat(D.live.away, " <span style=\"opacity:.6\">\xB7 ").concat(D.live.comp, "</span><br><span style=\"opacity:.75\">").concat(D.news[0][0], "</span></div>\n\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<div class=\"q-ic\">".concat(AI(a, 36, 1.4), "</div>").concat(a[0]);
    }));
  };
  NX.css("ink", "#nx[data-s=ink] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=ink] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=ink] { background: linear-gradient(0deg, rgba(246,241,231,.82), rgba(246,241,231,.28) 55%, rgba(246,241,231,.6)); }\n#nxArt[data-s=ink] { background:#F6F1E7; }\nbody.nx-on #nx[data-s=ink] { color:#15181f; font-family:Tajawal; }\n#nx[data-s=ink] .q-wc { position:absolute;inset:0;mix-blend-mode:multiply }\n#nx[data-s=ink] .q-n { position:absolute;inset:0;opacity:.18;pointer-events:none }\n#nx[data-s=ink] .q-ink { font-family:'Aref Ruqaa';font-weight:700;color:#12151c }\n#nx[data-s=ink] .q-seal { position:absolute;background:#C62828;color:#fff3e0;font-family:'Aref Ruqaa';display:flex;align-items:center;justify-content:center;border-radius:6px;transform:rotate(-4deg);box-shadow:inset 0 0 0 3px rgba(255,255,255,.25) }\n#nx[data-s=ink] .q-ap { position:absolute;bottom:60px;width:130px;text-align:center;font-size:20px;font-weight:300 }\n#nx[data-s=ink] .q-ap i { display:grid;place-items:center;width:76px;height:76px;margin:0 auto 6px;border-radius:50%;border:2px solid #15181f }\n#nx[data-s=ink] .q-ap.nxf i { background:#C62828;color:#fff;border-color:#C62828;transform:scale(1.2) }\n#nx[data-s=ink] .q-aps { position: absolute; left: 130px; right: 130px; bottom: 30px; height: 130px; }\n#nx[data-s=ink] .q-aps .nx-rail { gap: 30px; height: 100%; padding: 0 8px; }\n#nx[data-s=ink] .q-aps .q-ap { position: relative; bottom: auto; left: auto; flex: none; width: 130px; text-align: center; font-size: 20px; font-weight: 300; }\n#nx[data-s=ink] .q-aps .q-ic { display: grid; place-items: center; width: 76px; height: 76px; margin: 0 auto 6px; border-radius: 50%; border: 2px solid #15181f; }\n#nx[data-s=ink] .q-aps .q-ap.nxf .q-ic { background: #C62828; color: #fff; border-color: #C62828; transform: scale(1.2); }\n#nx[data-s=ink] .q-seal.nxf { box-shadow: 0 0 0 6px #15181f; }\n#nx[data-s=ink] .q-ink.nxf { text-shadow: 0 0 1px #C62828; }");
  NX.reg({
    list: [['ink', 'الحبر والماء', 'ورق وألوان مائية وختم أحمر على الصلاة القادمة', 'n2']],
    vars: {"ink": {
      bg: '#F6F1E7',
      panel: '#ffffff',
      ink: '#15181f',
      ink2: '#6b6358',
      acc: '#C62828',
      acc2: '#15181f',
      line: '#C6282866',
      font: "'Tajawal',sans-serif",
      head: "'Aref Ruqaa',serif",
      r: '6px',
      dark: 0
    }},
    T: T
  });
})();
