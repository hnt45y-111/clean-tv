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
  T.arcade = function (d) {
    var D = adapt(d);
    var cx = 960,
      cy = 470;
    var arches = '';
    for (var k = 0; k < 7; k++) {
      var t = k / 7,
        w = 1500 * Math.pow(.66, k),
        h = 900 * Math.pow(.66, k),
        top = cy + h * .5 - h,
        l = cx - w / 2;
      var col = ['#0e5a5e', '#117a78', '#0e5a5e', '#117a78', '#0e5a5e', '#117a78', '#0e5a5e'][k];
      arches += "<path d=\"M".concat(l, " ").concat(cy + h * .5, " L").concat(l, " ").concat(top + w * .4, " Q").concat(l, " ").concat(top - w * .05, " ").concat(cx, " ").concat(top - w * .2, " Q").concat(l + w, " ").concat(top - w * .05, " ").concat(l + w, " ").concat(top + w * .4, " L").concat(l + w, " ").concat(cy + h * .5, "Z\" fill=\"").concat(col, "\" stroke=\"#e9c26a\" stroke-width=\"").concat(6 - k * .6, "\"/>");
      arches += "<path d=\"M".concat(l + w * .07, " ").concat(cy + h * .5, " L").concat(l + w * .07, " ").concat(top + w * .42, " Q").concat(l + w * .07, " ").concat(top + w * .02, " ").concat(cx, " ").concat(top - w * .12, " Q").concat(l + w * .93, " ").concat(top + w * .02, " ").concat(l + w * .93, " ").concat(top + w * .42, " L").concat(l + w * .93, " ").concat(cy + h * .5, "Z\" fill=\"none\" stroke=\"rgba(233,194,106,.35)\" stroke-width=\"2\"/>");
    }
    var floor = "<polygon points=\"0,1080 1920,1080 ".concat(cx + 60, ",").concat(cy + 240, " ").concat(cx - 60, ",").concat(cy + 240, "\" fill=\"#0a3a40\"/>").concat(Array.from({
      length: 9
    }, function (_, i) {
      var y = cy + 240 + Math.pow(i / 8, 1.8) * (840 - 240);
      return "<line x1=\"".concat(cx - 60 - (y - cy - 240) * 1.5, "\" y1=\"").concat(y, "\" x2=\"").concat(cx + 60 + (y - cy - 240) * 1.5, "\" y2=\"").concat(y, "\" stroke=\"#e9c26a\" stroke-opacity=\".35\" stroke-width=\"2\"/>");
    }).join('')).concat(Array.from({
      length: 9
    }, function (_, i) {
      var f = (i - 4) / 4;
      return "<line x1=\"".concat(cx + f * 60, "\" y1=\"").concat(cy + 240, "\" x2=\"").concat(cx + f * 1100, "\" y2=\"1080\" stroke=\"#e9c26a\" stroke-opacity=\".3\" stroke-width=\"2\"/>");
    }).join(''));
    var niche = "<ellipse cx=\"".concat(cx, "\" cy=\"").concat(cy + 60, "\" rx=\"150\" ry=\"260\" fill=\"url(#qx-gl)\"/><defs><radialGradient id=\"qx-gl\"><stop offset=\"0\" stop-color=\"#fff3c4\"/><stop offset=\".5\" stop-color=\"#ffd66b\" stop-opacity=\".7\"/><stop offset=\"1\" stop-color=\"#ffd66b\" stop-opacity=\"0\"/></radialGradient></defs>");
    var lamp = function lamp(x, y) {
      return "<g><line x1=\"".concat(x, "\" y1=\"0\" x2=\"").concat(x, "\" y2=\"").concat(y, "\" stroke=\"#e9c26a\" stroke-width=\"3\"/><path d=\"M").concat(x - 26, " ").concat(y, " L").concat(x + 26, " ").concat(y, " L").concat(x + 16, " ").concat(y + 50, " L").concat(x - 16, " ").concat(y + 50, "Z\" fill=\"#e9c26a\"/><circle cx=\"").concat(x, "\" cy=\"").concat(y + 30, "\" r=\"38\" fill=\"url(#qx-gl)\"/></g>");
    };
    return "<svg class=\"q-ab dec\" style=\"left:0;top:0\" width=\"1920\" height=\"1080\">".concat(arches).concat(niche).concat(floor).concat(lamp(300, 0)).concat(lamp(1620, 0)).concat(lamp(560, 0)).concat(lamp(1360, 0), "</svg>\n<div class=\"q-ab nxi\" data-a=\"w:verse\" style=\"left:960px;top:290px;transform:translateX(-50%);text-align:center;width:320px;font-family:Amiri;font-size:42px;line-height:1.8;color:#fff7d6;text-shadow:0 0 18px #ffd66b\">").concat(D.vq, "</div>\n<div class=\"q-ab\" style=\"left:960px;top:560px;transform:translateX(-50%);text-align:center;font-size:20px;color:#2b1d05;font-weight:800;opacity:0\">.</div>\n<div class=\"nxi q-pl\" data-a=\"w:clock\" style=\"left:56px;top:300px;width:300px;font-size:24px\"><div style=\"font-size:92px;line-height:1;direction:ltr;text-align:center\">").concat(D.time, "</div><div style=\"font-size:22px;text-align:center;margin-top:4px\">").concat(D.day, "<br>").concat(A(D.hijri), " \u0647\u0640</div></div>\n<div class=\"nxi q-pl\" data-a=\"w:pray\" style=\"right:56px;top:300px;width:340px;font-size:26px\"><div style=\"font-size:24px;opacity:.8\">\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</div><div style=\"font-size:60px;line-height:1.1\">").concat(D.prayers[D.next][0], "</div><div style=\"font-size:44px;direction:ltr;text-align:right\">").concat(D.prayers[D.next][1], "</div><div style=\"font-size:22px;margin-top:2px\">\u0628\u0639\u062F ").concat(D.left, "</div></div>\n<div class=\"nxi q-pl\" data-a=\"w:pray2\" style=\"left:56px;top:560px;width:300px;font-size:24px;line-height:1.7;background:linear-gradient(#cfa94f,#8e6a22)\">").concat(D.prayers.map(function (p, i) {
      return "<div style=\"display:flex;justify-content:space-between;".concat(i == D.next ? 'background:#fff3c4;padding:0 8px;border-radius:6px' : '', "\"><span>").concat(p[0], "</span><span>").concat(A(p[1]), "</span></div>");
    }).join(''), "</div>\n<div class=\"nxi q-pl\" data-a=\"w:match\" style=\"right:56px;top:560px;width:340px;font-size:22px;line-height:1.6\"><div style=\"opacity:.8\">\u25CF \u0645\u0628\u0627\u0634\u0631 ").concat(D.live.min, "</div><div style=\"font-size:28px\">").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</div><div style=\"margin-top:6px;font-weight:500\">").concat(D.news[0][0], "</div></div>\n").concat(RAIL("q-aps", "q-tile", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 34, 1.8), "</i>").concat(a[0]);
    }));
  };
  NX.css("arcade", "#nx[data-s=arcade] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=arcade] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=arcade] { background: linear-gradient(0deg, rgba(11,42,46,.82), rgba(11,42,46,.28) 55%, rgba(11,42,46,.6)); }\n#nxArt[data-s=arcade] { background:#0b2a2e; }\nbody.nx-on #nx[data-s=arcade] { font-family:Cairo; color:#fff; }\n#nx[data-s=arcade] .q-ab { position:absolute }\n#nx[data-s=arcade] .q-pl { position:absolute;background:linear-gradient(#e9c26a,#b78a32);color:#2b1d05;border-radius:10px;padding:10px 18px;box-shadow:0 8px 20px rgba(0,0,0,.5),inset 0 0 0 3px rgba(255,255,255,.35);font-weight:800 }\n#nx[data-s=arcade] .q-tile { position:absolute;width:150px;text-align:center;font-size:20px;font-weight:800 }\n#nx[data-s=arcade] .q-tile i { display:grid;place-items:center;width:96px;height:62px;margin:0 auto 4px;background:linear-gradient(#1fb5a8,#0b6f6f);border:3px solid #e9c26a;border-radius:6px;transform:perspective(200px) rotateX(35deg) }\n#nx[data-s=arcade] .q-tile.nxf i { background:#ffd66b;color:#12304a;box-shadow:0 0 30px #ffd66b }\n#nx[data-s=arcade] .q-aps { position: absolute; left: 380px; right: 380px; top: 820px; height: 150px; }\n#nx[data-s=arcade] .q-aps .nx-rail { gap: 40px; height: 100%; padding: 0 20px; }\n#nx[data-s=arcade] .q-aps .q-tile { position: relative; left: auto; top: auto; flex: none; width: 150px; }");
  NX.reg({
    list: [['arcade', 'الأروقة', 'أقواس متداخلة بمنظور ومحراب مضيء فيه الآية', 'f2']],
    vars: {"arcade": {
      bg: '#0b2a2e',
      panel: '#0e5a5e',
      ink: '#ffffff',
      ink2: '#bfe3df',
      acc: '#e9c26a',
      acc2: '#1fb5a8',
      line: '#e9c26a66',
      font: "'Cairo',sans-serif",
      head: "'Amiri',serif",
      r: '10px',
      dark: 1
    }},
    T: T
  });
})();
