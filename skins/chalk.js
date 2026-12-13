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
  T.chalk = function (d) {
    var D = adapt(d);
    var sd = 3;
    var r = function r() {
      return (sd = sd * 16807 % 2147483647) / 2147483647;
    };
    var dust = Array.from({
      length: 10
    }, function () {
      return "<div class=\"q-dust\" style=\"left:".concat(r() * 1800, "px;top:").concat(r() * 900, "px;width:").concat(200 + r() * 400, "px;height:").concat(100 + r() * 200, "px\"></div>");
    }).join('');
    var chalk = "<i class=\"q-ch\" style=\"left:300px;width:90px;background:#f6f6ee\"></i><i class=\"q-ch\" style=\"left:420px;width:70px;background:#ffe066\"></i><i class=\"q-ch\" style=\"left:520px;width:80px;background:#ff9fb3\"></i><i class=\"q-ch\" style=\"right:200px;width:120px;height:26px;background:#d8c8a8;border-radius:6px;border-bottom:10px solid #3a3a3a\"></i>";
    var lines = function lines(x, y, w, rows, rh) {
      var s = '';
      for (var i = 0; i <= rows; i++) s += "<path d=\"M".concat(x, " ").concat(y + i * rh + Math.sin(i) * 2, " L").concat(x + w, " ").concat(y + i * rh + Math.cos(i) * 2, "\" stroke=\"#f6f6ee\" stroke-width=\"3\" stroke-linecap=\"round\"/>");
      s += "<path d=\"M".concat(x, " ").concat(y, " L").concat(x + 1, " ").concat(y + rows * rh, "\" stroke=\"#f6f6ee\" stroke-width=\"3\"/><path d=\"M").concat(x + w, " ").concat(y, " L").concat(x + w - 1, " ").concat(y + rows * rh, "\" stroke=\"#f6f6ee\" stroke-width=\"3\"/><path d=\"M").concat(x + w * .55, " ").concat(y, " L").concat(x + w * .55 + 1, " ").concat(y + rows * rh, "\" stroke=\"#f6f6ee\" stroke-width=\"3\"/>");
      return s;
    };
    var sun = "<g stroke=\"#ffe066\" stroke-width=\"5\" fill=\"none\" stroke-linecap=\"round\"><circle cx=\"70\" cy=\"70\" r=\"30\"/>".concat(Array.from({
      length: 10
    }, function (_, i) {
      var a = i * 36 * Math.PI / 180;
      return "<path d=\"M".concat(70 + Math.cos(a) * 42, " ").concat(70 + Math.sin(a) * 42, " L").concat(70 + Math.cos(a) * 58, " ").concat(70 + Math.sin(a) * 58, "\"/>");
    }).join(''), "</g>");
    return "<svg width=\"0\" height=\"0\"><filter id=\"qx-r\"><feTurbulence baseFrequency=\".05\" numOctaves=\"2\" seed=\"2\"/><feDisplacementMap in=\"SourceGraphic\" scale=\"3.5\"/></filter></svg>\n<div class=\"q-bd\"><div class=\"q-rough\" style=\"position:absolute;inset:0\">".concat(dust, "\n<svg style=\"position:absolute;left:0;top:0\" width=\"1850\" height=\"900\" viewBox=\"0 0 1850 900\" fill=\"none\"><path d=\"M1130 150 C1300 168 1500 140 1740 160\" stroke=\"#ffe066\" stroke-width=\"5\" stroke-linecap=\"round\"/>").concat(lines(1060, 300, 690, 6, 58).replace(/#f6f6ee/g, '#e8e8dc'), "\n<path d=\"M70 200 C260 182 520 214 760 190\" stroke=\"#f6f6ee\" stroke-width=\"4\" stroke-linecap=\"round\" transform=\"translate(0,170)\"/><g transform=\"translate(70,540)\">").concat(sun, "</g><path d=\"M880 340 C1000 310 1030 380 990 420\" stroke=\"#ff9fb3\" stroke-width=\"4\" transform=\"translate(-30,60)\"/></svg>\n<div class=\"q-c\" style=\"right:80px;top:40px;font-size:96px;font-family:'Aref Ruqaa';font-weight:700;color:#ffe066\">\u062C\u062F\u0648\u0644 \u0627\u0644\u064A\u0648\u0645</div>\n<div class=\"q-c nxi\" data-a=\"w:clock\" style=\"left:70px;top:20px;font-size:230px;line-height:1.1;direction:rtl\">").concat(A(D.time), "</div>\n<div class=\"q-c\" style=\"left:90px;top:250px;font-size:50px\">").concat(D.day, " \xB7 ").concat(A(D.greg), "</div><div class=\"q-c\" style=\"left:90px;top:314px;font-size:42px;color:#ffe066\">").concat(A(D.hijri), " \u0647\u0640</div>\n<div class=\"q-c nxi\" data-a=\"w:verse\" style=\"left:90px;top:385px;width:700px;font-size:46px;line-height:1.5\">").concat(D.vq, "</div>\n<div class=\"q-c nxi\" data-a=\"w:wx\" style=\"left:180px;top:545px;font-size:56px;line-height:1.1\">").concat(A(D.temp), " \xB7 ").concat(D.city, "<br><span style=\"font-size:38px\">").concat(D.wx, "</span></div>\n<div class=\"q-c nxi\" data-a=\"w:match\" style=\"left:660px;top:545px;font-size:44px;line-height:1.3;width:380px\"><span style=\"font-size:34px;color:#ff9fb3\">").concat(D.live.comp, "</span><br>").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</div>\n<div class=\"q-c nxi\" data-a=\"w:pray\" style=\"right:100px;top:292px;width:700px;font-size:40px\">").concat(D.prayers.map(function (p, i) {
      return "<div style=\"display:flex;height:58px;align-items:center;".concat(i == D.next ? 'color:#ffe066;' : '', "\"><span style=\"width:380px;padding-right:20px\">").concat(p[0]).concat(i == D.next ? ' ←' : '', "</span><span style=\"padding-right:20px\">").concat(A(p[1]), "</span></div>");
    }).join(''), "</div>\n<div class=\"q-c\" style=\"right:100px;top:660px;font-size:30px;color:#ffe066;width:700px;white-space:nowrap;overflow:hidden\">").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(A(D.left), " \xB7 ").concat(D.news[0][0].slice(0, 40), "\u2026</div></div>\n\n</div><div class=\"q-tray\"></div>").concat(chalk, "\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<div class=\"q-bx\">".concat(AI(a, 56, 1.8), "</div>").concat(a[0]);
    }));
  };
  NX.css("chalk", "#nx[data-s=chalk] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=chalk] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=chalk] { background: linear-gradient(0deg, rgba(28,58,44,.82), rgba(28,58,44,.28) 55%, rgba(28,58,44,.6)); }\nbody.nx-photo #nx[data-s=chalk] .bd { background: rgba(20,50,36,.55); box-shadow: none; }\nbody.nx-photo #nx[data-s=chalk] .tray { display: none; }\n#nxArt[data-s=chalk] { background:#3b2412; }\nbody.nx-on #nx[data-s=chalk] { font-family:Katibeh,'Aref Ruqaa'; }\n#nx[data-s=chalk] .q-bd { position:absolute;left:40px;right:40px;top:40px;bottom:100px;background:radial-gradient(ellipse at 30% 20%,#2f5a47,#1c3a2c 70%);border:22px solid #8a5a2b;border-radius:6px;box-shadow:inset 0 0 90px rgba(0,0,0,.55),0 20px 40px rgba(0,0,0,.6);overflow:hidden }\n#nx[data-s=chalk] .q-dust { position:absolute;border-radius:50%;background:rgba(255,255,255,.07);filter:blur(30px) }\n#nx[data-s=chalk] .q-tray { position:absolute;left:40px;right:40px;bottom:30px;height:70px;background:linear-gradient(#a8743a,#7a4a22);border-radius:0 0 14px 14px;box-shadow:0 12px 20px rgba(0,0,0,.6) }\n#nx[data-s=chalk] .q-ch { position:absolute;bottom:62px;height:20px;border-radius:4px }\n#nx[data-s=chalk] .q-c { position:absolute;color:#f6f6ee;text-shadow:0 0 3px rgba(255,255,255,.6) }\n#nx[data-s=chalk] .q-rough { filter:url(#r) }\n#nx[data-s=chalk] .q-ap { position:absolute;width:210px;text-align:center;font-size:36px }\n#nx[data-s=chalk] .q-ap .q-bx { height:124px;border:5px solid #f6f6ee;border-radius:18px 10px 20px 8px;display:grid;place-items:center;margin-bottom:6px }\n#nx[data-s=chalk] .q-ap.nxf .q-bx { border-color:#ffe066;color:#ffe066;transform:rotate(-3deg) scale(1.08) }\n#nx[data-s=chalk] .q-ap.nxf { color:#ffe066 }\n#nx[data-s=chalk] .q-aps { position: absolute; left: 80px; right: 80px; bottom: 120px; height: 160px; z-index: 3; }\n#nx[data-s=chalk] .q-aps .nx-rail { gap: 22px; height: 100%; padding: 0 10px; }\n#nx[data-s=chalk] .q-aps .q-ap { position: relative; left: auto; top: auto; flex: none; width: 176px; text-align: center; font-size: 32px; color: #f6f6ee; text-shadow: 0 0 3px rgba(255,255,255,.6); }\n#nx[data-s=chalk] .q-aps .q-bx { height: 104px; border: 5px solid #f6f6ee; border-radius: 16px 8px 18px 8px; display: grid; place-items: center; margin-bottom: 4px; background: rgba(20,50,36,.7); }\n#nx[data-s=chalk] .q-aps .q-ap.nxf { color: #ffe066; }\n#nx[data-s=chalk] .q-aps .q-ap.nxf .q-bx { border-color: #ffe066; transform: rotate(-3deg) scale(1.08); }\n#nx[data-s=chalk] .q-c.nxf { outline: 4px dashed #ffe066; outline-offset: 8px; }");
  NX.reg({
    list: [['chalk', 'السبورة', 'سبورة طباشير مع جدول الصلوات', 'n2']],
    vars: {"chalk": {
      bg: '#1c3a2c',
      panel: '#2f5a47',
      ink: '#f6f6ee',
      ink2: '#d8d8c8',
      acc: '#ffe066',
      acc2: '#ff9fb3',
      line: '#ffe06666',
      font: "'Katibeh','Tajawal',sans-serif",
      head: "'Aref Ruqaa',serif",
      r: '10px',
      dark: 1
    }},
    T: T
  });
})();
