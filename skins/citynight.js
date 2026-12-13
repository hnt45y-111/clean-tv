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
  T.citynight = function (d) {
    var D = adapt(d);
    var sd = 7;
    var rnd = function rnd() {
      return (sd = sd * 16807 % 2147483647) / 2147483647;
    };
    var layer = function layer(n, y, minH, maxH, fill, win, wW) {
      var s = '',
        x = -20;
      while (x < 1960) {
        var w = 70 + rnd() * 110,
          h = minH + rnd() * (maxH - minH);
        s += "<rect x=\"".concat(x, "\" y=\"").concat(y - h, "\" width=\"").concat(w, "\" height=\"").concat(h, "\" fill=\"").concat(fill, "\"/>");
        if (win) {
          for (var wy = y - h + 18; wy < y - 14; wy += 26) for (var wx = x + 10; wx < x + w - 14; wx += wW) {
            if (rnd() < .38) s += "<rect x=\"".concat(wx, "\" y=\"").concat(wy, "\" width=\"").concat(wW - 8, "\" height=\"14\" fill=\"").concat(['#ffd66b', '#ffb36b', '#7fe9ff', '#ffe9a8'][Math.floor(rnd() * 4)], "\" opacity=\"").concat(.55 + rnd() * .45, "\"/>");
          }
        }
        x += w + 4;
      }
      return s;
    };
    var city = layer(0, 800, 260, 520, '#1a1445', false, 0) + layer(1, 800, 200, 420, '#130e38', true, 24) + layer(2, 800, 120, 320, '#0a0724', true, 26);
    var stars = Array.from({
      length: 70
    }, function () {
      return "<circle cx=\"".concat(rnd() * 1920, "\" cy=\"").concat(rnd() * 420, "\" r=\"").concat(.6 + rnd() * 1.6, "\" fill=\"#fff\" opacity=\"").concat(.3 + rnd() * .7, "\"/>");
    }).join('');
    var bridge = "<path d=\"M0 800 Q480 650 960 800 T1920 800\" fill=\"none\" stroke=\"#ffd66b\" stroke-width=\"5\"/>".concat(Array.from({
      length: 30
    }, function (_, i) {
      var x = i * 66;
      return "<line x1=\"".concat(x, "\" y1=\"").concat(800 - Math.abs(Math.sin(x / 960 * Math.PI)) * 0, "\" x2=\"").concat(x, "\" y2=\"800\" stroke=\"rgba(255,214,107,.35)\"/>");
    }).join(''));
    return "<svg class=\"q-sc\" width=\"1920\" height=\"1080\" viewBox=\"0 0 1920 1080\"><defs><linearGradient id=\"qx-sky\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#070a2c\"/><stop offset=\".55\" stop-color=\"#2b1c6b\"/><stop offset=\"1\" stop-color=\"#9a3a8a\"/></linearGradient><linearGradient id=\"qx-rv\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#2a1a5e\"/><stop offset=\"1\" stop-color=\"#050416\"/></linearGradient></defs>\n<rect width=\"1920\" height=\"800\" fill=\"url(#qx-sky)\"/>".concat(stars, "<circle cx=\"1640\" cy=\"170\" r=\"70\" fill=\"#fff6d0\"/><circle cx=\"1668\" cy=\"156\" r=\"64\" fill=\"#2b1c6b\"/>\n").concat(city, "<rect y=\"800\" width=\"1920\" height=\"280\" fill=\"url(#qx-rv)\"/><g transform=\"translate(0 1600) scale(1 -1)\" opacity=\".3\" style=\"filter:blur(3px)\" clip-path=\"inset(0 0 0 0)\">").concat(city, "</g><rect y=\"1000\" width=\"1920\" height=\"80\" fill=\"url(#qx-rv)\" opacity=\".7\"/>").concat(bridge, "<rect y=\"798\" width=\"1920\" height=\"6\" fill=\"#ffd66b\" opacity=\".6\"/></svg>\n<div class=\"nxi q-neon\" data-a=\"w:clock\">").concat(D.time, "</div><div style=\"position:absolute;left:560px;width:800px;top:322px;text-align:center;font-size:28px;font-weight:700;color:#cfd4ff;text-shadow:0 0 10px #35e8ff\">").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 ").concat(A(D.hijri), " \u0647\u0640</div>\n<div class=\"nxi q-sign q-p\" data-a=\"w:pray\" style=\"left:60px;top:110px;width:470px\"><h5>\u25CF \u0645\u0648\u0627\u0642\u064A\u062A \u0627\u0644\u0635\u0644\u0627\u0629 \xB7 ").concat(D.left, "</h5>").concat($(D.prayers, function (p, i) {
      return "<div class=\"q-pr ".concat(i == D.next ? 'q-on' : '', "\">").concat(p[0], "<span>").concat(A(p[1]), "</span></div>");
    }), "</div>\n<div class=\"nxi q-sign\" data-a=\"w:match\" style=\"right:60px;top:90px;width:500px\"><h5>").concat(D.live.comp, " \xB7 LIVE ").concat(D.live.min, "</h5><div style=\"display:flex;justify-content:space-around;align-items:center;font-size:24px;text-align:center\"><span>").concat(D.live.home, "</span><b style=\"font-family:Lalezar;font-size:76px;font-weight:400;text-shadow:0 0 14px #35e8ff\">").concat(D.sc("-"), "</b><span>").concat(D.live.away, "</span></div></div>\n<div class=\"nxi q-sign\" data-a=\"w:news\" style=\"right:60px;top:290px;width:500px\"><h5>\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u0645\u062F\u064A\u0646\u0629</h5>").concat($(D.news.slice(0, 2), function (n) {
      return "<div style=\"font-size:21px;line-height:1.45;padding:3px 0\">".concat(n[0], "</div>");
    }), "</div>\n<div class=\"nxi\" data-a=\"w:verse\" style=\"position:absolute;left:560px;width:800px;top:390px;text-align:center;font-size:34px;line-height:1.6;color:#ffe9f8;text-shadow:0 0 14px #ff3df2\">").concat(D.vq, "</div>\n").concat(RAIL("q-shops", "q-shop", D.apps, function (a, i) {
      var c = ["#ff3df2", "#35e8ff", "#ffd400", "#ff7a59", "#7b61ff", "#7fe94a"][i % 6];
      return "<div class=\"q-aw\" style=\"background:".concat(c, "\"></div><div class=\"q-bx\" style=\"--c:").concat(c, "\">").concat(AI(a, 44, 1.7)).concat(a[0], "</div>");
    }), "\n<div style=\"position:absolute;left:60px;bottom:40px;font-size:24px;color:#cfd4ff;display:flex;gap:14px;align-items:center\">").concat(ic('sun', 34, 1.6), " ").concat(D.temp, " \xB7 ").concat(D.city, " \xB7 ").concat(D.wx, "</div>");
  };
  NX.css("citynight", "#nx[data-s=citynight] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=citynight] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\nbody.nx-photo #nx[data-s=citynight] svg.q-sc { display: none; }\n#nxVeil[data-s=citynight] { background: linear-gradient(0deg, rgba(26,20,69,.82), rgba(26,20,69,.28) 55%, rgba(26,20,69,.6)); }\n#nxArt[data-s=citynight] { background:#0a0822; }\nbody.nx-on #nx[data-s=citynight] { font-family:Tajawal; color:#fff; }\n#nx[data-s=citynight] svg.q-sc { position:absolute;left:0;top:0 }\n#nx[data-s=citynight] .q-neon { position:absolute;left:560px;top:96px;width:800px;text-align:center;font-family:Lalezar;font-size:210px;line-height:1;direction:ltr;color:#fff;text-shadow:0 0 12px #ff3df2,0 0 36px #ff3df2,0 0 80px #ff3df2 }\n#nx[data-s=citynight] .q-sign { position:absolute;background:rgba(10,8,34,.85);border:4px solid #35e8ff;box-shadow:0 0 24px #35e8ff,inset 0 0 24px rgba(53,232,255,.25);padding:14px 22px;border-radius:10px }\n#nx[data-s=citynight] .q-sign h5 { font-size:23px;color:#35e8ff;margin-bottom:4px;text-shadow:0 0 10px #35e8ff }\n#nx[data-s=citynight] .q-sign.q-p { border-color:#ff3df2;box-shadow:0 0 24px #ff3df2,inset 0 0 24px rgba(255,61,242,.25) }\n#nx[data-s=citynight] .q-sign.q-p h5 { color:#ff8ff8;text-shadow:0 0 10px #ff3df2 }\n#nx[data-s=citynight] .q-pr { display:flex;justify-content:space-between;font-size:23px;line-height:1.35 }\n#nx[data-s=citynight] .q-pr.q-on { color:#ffe14d;font-weight:700;text-shadow:0 0 10px #ffb400 }\n#nx[data-s=citynight] .q-shop { position:absolute;bottom:128px;width:178px;text-align:center }\n#nx[data-s=citynight] .q-aw { height:34px;border-radius:6px 6px 0 0;background:repeating-linear-gradient(90deg,var(--c) 0 22px,#fff 22px 44px) }\n#nx[data-s=citynight] .q-bx { background:#1c1646;height:104px;border:3px solid var(--c);border-top:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:21px;font-weight:700;box-shadow:0 0 18px var(--c) }\n#nx[data-s=citynight] .q-shop.nxf { transform:translateY(-16px) }\n#nx[data-s=citynight] .q-shop.nxf .q-bx { background:#fff7d6;color:#2a1b00;box-shadow:0 0 50px #ffd400 }\n#nx[data-s=citynight] .q-shops { position: absolute; left: 40px; right: 40px; top: 760px; height: 280px; }\n#nx[data-s=citynight] .q-shops .nx-rail { gap: 22px; height: 100%; padding: 0 20px; }\n#nx[data-s=citynight] .q-shops .q-shop { position: relative; right: auto; left: auto; top: auto; bottom: auto; flex: none; width: 190px; height: 100%; }\n#nx[data-s=citynight] .q-shop.nxf { transform: translateY(-14px); }");
  NX.reg({
    list: [['citynight', 'المدينة الليلية', 'أفق مدينة بالنيون وواجهات محلات للتطبيقات', 'n2']],
    vars: {"citynight": {
      bg: '#1a1445',
      panel: '#130e38',
      ink: '#ffffff',
      ink2: '#cfd4ff',
      acc: '#ff3df2',
      acc2: '#35e8ff',
      line: '#ff3df266',
      font: "'Tajawal',sans-serif",
      head: "'Lalezar','Tajawal',sans-serif",
      r: '10px',
      dark: 1
    }},
    T: T
  });
})();
