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
  T.bulletin = function (d) {
    var D = adapt(d);
    var g = '';
    for (var r = 160; r <= 720; r += 80) g += "<circle cx=\"1330\" cy=\"520\" r=\"".concat(r, "\" fill=\"none\" stroke=\"rgba(120,170,255,.14)\" stroke-width=\"2\"/>");
    for (var i = 0; i < 14; i++) {
      var a = i * Math.PI / 7;
      g += "<line x1=\"1330\" y1=\"520\" x2=\"".concat(1330 + 720 * Math.cos(a), "\" y2=\"").concat(520 + 720 * Math.sin(a), "\" stroke=\"rgba(120,170,255,.1)\"/>");
    }
    return "<svg class=\"q-bg\" viewBox=\"0 0 1920 1080\"><polygon points=\"0,0 760,0 380,1080 0,1080\" fill=\"rgba(229,50,45,.14)\"/><polygon points=\"0,0 420,0 40,1080 0,1080\" fill=\"rgba(229,50,45,.18)\"/>".concat(g, "</svg>\n<div class=\"q-logo\"><i>LIVE</i><b><span>\u0627\u0644\u0634\u0627\u0634\u0629 24</span></b></div>\n<div class=\"nxi q-clk\" data-a=\"w:clock\"><b>").concat(D.time, "</b><div style=\"font-size:26px;font-weight:800;line-height:1.2\">").concat(D.ampm === 'م' ? 'مساءً' : 'صباحاً', "<br>").concat(D.city, " ").concat(D.temp, "</div></div>\n<div class=\"q-head\"><small>").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 ").concat(A(D.hijri), " \u0647\u0640</small><h1>\u0646\u0634\u0631\u0629 \u0627\u0644\u064A\u0648\u0645</h1></div>\n").concat(RAIL("q-chs", "q-ch", D.apps, function (a, i) {
      return "<b>".concat(i + 1, "</b>").concat(a[0]);
    }, 1), "\n<div class=\"nxi q-pan\" data-a=\"w:match\" style=\"top:520px;left:70px\"><h5>").concat(D.live.comp, " \xB7 \u0645\u0628\u0627\u0634\u0631 ").concat(D.live.min, "</h5><div class=\"q-sc\"><div>").concat(D.live.home, "</div><b>").concat(D.sc(":"), "</b><div>").concat(D.live.away, "</div></div></div>\n<div class=\"q-pan\" style=\"top:300px;left:670px;width:520px;display:none\"></div>\n<div class=\"nxi q-pan\" data-a=\"w:pray\" style=\"top:230px;left:70px;width:560px\"><h5>\u0627\u0644\u0637\u0642\u0633 \u0648\u0627\u0644\u0635\u0644\u0627\u0629</h5><div style=\"display:flex;justify-content:space-between;padding:6px 26px 22px;gap:24px;font-size:23px;font-weight:700\"><div style=\"text-align:center\">").concat(ic('sun', 50, 1.6), "<div style=\"font-family:Teko;font-size:62px;line-height:1\">").concat(D.temp, "</div>").concat(D.wx, "</div><div style=\"flex:1;line-height:1.55\">").concat(D.prayers.slice(2).map(function (p, i) {
      return "<div style=\"display:flex;justify-content:space-between;".concat(i + 2 == D.next ? 'color:#FFD400' : '', "\"><span>").concat(p[0], "</span><span style=\"font-family:Teko;font-size:28px\">").concat(p[1], "</span></div>");
    }).join(''), "</div></div></div>\n<div class=\"nxi q-low\" data-a=\"w:verse\"><div class=\"q-a\">\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629<br><span style=\"font-size:22px;font-weight:600;opacity:.9\">\u0628\u0639\u062F ").concat(D.left, "</span></div><div class=\"q-b\"><span>").concat(D.prayers[D.next][0], "</span><span style=\"font-family:Teko;font-size:72px\">").concat(D.prayers[D.next][1], "</span><span style=\"font-size:28px;font-weight:700;margin-right:auto\">").concat(D.vq, "</span></div></div>\n<div class=\"nxi q-tk\" data-a=\"w:news\"><b>\u0639\u0627\u062C\u0644</b>").concat(D.news.map(function (n) {
      return "<span>".concat(n[0], " \u25C6</span>");
    }).join(''), "</div>");
  };
  NX.css("bulletin", "#nx[data-s=bulletin] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=bulletin] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\nbody.nx-photo #nx[data-s=bulletin] svg.q-bg { display: none; }\n#nxVeil[data-s=bulletin] { background: linear-gradient(0deg, rgba(12,29,87,.82), rgba(12,29,87,.28) 55%, rgba(12,29,87,.6)); }\n#nxArt[data-s=bulletin] { background:linear-gradient(115deg,#060d28,#0c1d57 55%,#17368a); }\nbody.nx-on #nx[data-s=bulletin] { font-family:Cairo; color:#fff; }\n#nx[data-s=bulletin] svg.q-bg { position:absolute;inset:0 }\n#nx[data-s=bulletin] .q-logo { position:absolute;right:70px;top:46px;display:flex;align-items:center;gap:16px }\n#nx[data-s=bulletin] .q-logo b { background:#E5322D;padding:8px 22px;font-family:Teko;font-size:44px;letter-spacing:2px;transform:skewX(-12deg) }\n#nx[data-s=bulletin] .q-logo b span { display:inline-block;transform:skewX(12deg) }\n#nx[data-s=bulletin] .q-logo i { font-style:normal;font-size:26px;font-weight:800;letter-spacing:4px;border:3px solid #fff;padding:0 14px }\n#nx[data-s=bulletin] .q-clk { position:absolute;left:70px;top:36px;background:#fff;color:#0c1d57;padding:8px 34px;clip-path:polygon(0 0,100% 0,92% 100%,0 100%);display:flex;gap:20px;align-items:center }\n#nx[data-s=bulletin] .q-clk b { font-family:Teko;font-size:76px;font-weight:700;line-height:1 }\n#nx[data-s=bulletin] .q-head { position:absolute;right:300px;top:230px;width:1000px }\n#nx[data-s=bulletin] .q-head small { display:block;font-size:34px;color:#7fc1ff;font-weight:800;letter-spacing:3px }\n#nx[data-s=bulletin] .q-head h1 { font-size:150px;font-weight:900;line-height:1.05;text-shadow:8px 8px 0 #E5322D }\n#nx[data-s=bulletin] .q-chs { position:absolute;right:70px;top:170px;width:210px }\n#nx[data-s=bulletin] .q-ch { display:flex;align-items:center;gap:12px;height:68px;margin-bottom:6px;background:rgba(255,255,255,.1);padding:0 12px;font-size:21px;font-weight:700;clip-path:polygon(0 0,100% 0,100% 100%,8% 100%) }\n#nx[data-s=bulletin] .q-ch b { width:42px;height:42px;background:#fff;color:#0c1d57;display:grid;place-items:center;font-family:Teko;font-size:28px }\n#nx[data-s=bulletin] .q-ch.nxf { background:#E5322D;transform:translateX(-18px) }\n#nx[data-s=bulletin] .q-ch.nxf b { background:#0c1d57;color:#fff }\n#nx[data-s=bulletin] .q-pan { position:absolute;left:70px;width:560px;background:rgba(5,12,40,.82);border-top:8px solid #E5322D;clip-path:polygon(0 0,100% 0,100% 88%,94% 100%,0 100%) }\n#nx[data-s=bulletin] .q-pan h5 { background:#E5322D;display:inline-block;padding:2px 22px;font-size:25px;font-weight:800;transform:translateY(-8px) }\n#nx[data-s=bulletin] .q-sc { display:flex;align-items:center;justify-content:space-around;padding:6px 16px 22px;text-align:center;font-size:26px;font-weight:700 }\n#nx[data-s=bulletin] .q-sc b { font-family:Teko;font-size:110px;line-height:1;font-weight:700 }\n#nx[data-s=bulletin] .q-low { position:absolute;left:0;right:0;bottom:92px;height:112px;display:flex }\n#nx[data-s=bulletin] .q-low .q-a { background:#E5322D;width:420px;padding:12px 40px;clip-path:polygon(0 0,100% 0,92% 100%,0 100%);font-size:30px;font-weight:800;line-height:1.3 }\n#nx[data-s=bulletin] .q-low .q-b { flex:1;background:#fff;color:#0c1d57;padding:10px 40px;font-size:42px;font-weight:900;display:flex;align-items:center;gap:30px }\n#nx[data-s=bulletin] .q-tk { position:absolute;left:0;right:0;bottom:0;height:78px;background:#0a1442;border-top:4px solid #E5322D;display:flex;align-items:center;font-size:30px;font-weight:600;overflow:hidden;white-space:nowrap }\n#nx[data-s=bulletin] .q-tk b { background:#FFD400;color:#111;height:100%;padding:0 34px;display:flex;align-items:center;font-weight:900;font-size:34px }\n#nx[data-s=bulletin] .q-tk span { padding:0 40px }\n#nx[data-s=bulletin] .q-chs { height: 700px; }\n#nx[data-s=bulletin] .q-chs .nx-rail { display: block; }\n#nx[data-s=bulletin] .q-ch { flex: none; }\n#nx[data-s=bulletin] .q-tk.nxf { background: #14246a; }\n#nx[data-s=bulletin] .q-low.nxf .q-b { background: #FFD400; }");
  NX.reg({
    list: [['bulletin', 'النشرة', 'استوديو نشرات مع شريط عاجل وقائمة قنوات للتطبيقات', 'n2']],
    vars: {"bulletin": {
      bg: '#0c1d57',
      panel: '#0a1442',
      ink: '#ffffff',
      ink2: '#9db4f0',
      acc: '#E5322D',
      acc2: '#FFD400',
      line: '#E5322D66',
      font: "'Cairo',sans-serif",
      head: "'Cairo',sans-serif",
      r: '6px',
      dark: 1
    }},
    T: T
  });
})();
