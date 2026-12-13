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
  T.slabs = function (d) {
    var D = adapt(d);
    return "\n<div class=\"nxi q-p\" data-a=\"w:clock\" style=\"width:330px;background:linear-gradient(170deg,#6a3df0,#2c1a8c)\"><div class=\"q-tag\">".concat(D.city, " \xB7 ").concat(D.temp, "</div><div style=\"font-family:Teko;font-size:130px;line-height:.9;font-weight:600;margin-top:16px;direction:ltr\">").concat(D.time, "</div><div style=\"font-size:26px;font-weight:800;margin-top:10px;line-height:1.5\">").concat(D.day, "<br>").concat(A(D.greg), "<br><span style=\"color:#ffd66b\">").concat(A(D.hijri), " \u0647\u0640</span></div><div class=\"q-vt\">\u0627\u0644\u0648\u0642\u062A</div><div class=\"q-ghost\">").concat(ic('sun', 380, 1), "</div></div>\n<div class=\"nxi q-p\" data-a=\"w:pray\" style=\"width:290px;background:linear-gradient(170deg,#e8458d,#a0194f)\"><div class=\"q-tag\">\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</div><div style=\"font-size:56px;font-weight:900;margin-top:10px;line-height:1.1\">").concat(D.prayers[D.next][0], "</div><div class=\"q-num\">").concat(D.prayers[D.next][1], "</div><div style=\"font-size:24px;font-weight:700;margin-top:6px\">\u0628\u0639\u062F ").concat(D.left, "</div><div class=\"q-vt\">\u0627\u0644\u0635\u0644\u0627\u0629</div><div class=\"q-ghost\">").concat(ic('mosque', 380, 1), "</div></div>\n<div class=\"nxi q-p\" data-a=\"w:match\" style=\"width:640px;background:linear-gradient(160deg,#ff8a3d,#d84315);padding:56px 50px\"><div class=\"q-tag\">").concat(D.live.comp, " \xB7 \u25CF \u0645\u0628\u0627\u0634\u0631 ").concat(D.live.min, "</div><div style=\"display:flex;justify-content:space-between;align-items:center;margin-top:34px;text-align:center;font-size:36px;font-weight:900\"><div>").concat(D.live.home, "</div><div style=\"font-family:Teko;font-size:210px;line-height:.9;font-weight:600\">").concat(D.sc(":"), "</div><div>").concat(D.live.away, "</div></div><div style=\"margin-top:34px;font-size:26px;font-weight:700;line-height:1.9;border-top:3px solid rgba(255,255,255,.5);padding-top:12px\">").concat(D.matches.map(function (m) {
      return "<div style=\"display:flex;justify-content:space-between\"><span>".concat(m[0], " \xD7 ").concat(m[1], "</span><span>").concat(m[2], "</span></div>");
    }).join(''), "</div><div class=\"q-vt\" style=\"font-size:54px\">\u0627\u0644\u0631\u064A\u0627\u0636\u0629</div><div class=\"q-ghost\" style=\"left:auto;right:-60px\">").concat(ic('ball', 460, .9), "</div></div>\n<div class=\"nxi q-p\" data-a=\"w:news\" style=\"width:290px;background:linear-gradient(170deg,#13b5a4,#0a6b62)\"><div class=\"q-tag\">\u0622\u062E\u0631 \u0627\u0644\u0623\u062E\u0628\u0627\u0631</div><div style=\"font-size:25px;font-weight:700;line-height:1.55;margin-top:12px\">").concat(D.news.slice(0, 3).map(function (n) {
      return "<div style=\"border-bottom:1px solid rgba(255,255,255,.35);padding:8px 0\">".concat(n[0].slice(0, 46), "\u2026</div>");
    }).join(''), "</div><div class=\"q-vt\">\u0627\u0644\u0623\u062E\u0628\u0627\u0631</div><div class=\"q-ghost\">").concat(ic('news', 380, 1), "</div></div>\n<div class=\"q-p\" style=\"width:370px;background:linear-gradient(170deg,#2b2f45,#0d0f1c);padding:44px 28px\"><div class=\"q-tag\" style=\"margin-bottom:12px\">\u0627\u0644\u062A\u0637\u0628\u064A\u0642\u0627\u062A</div>").concat(RAIL("q-grd", "q-ap", D.apps, function (a, i) {
      return "".concat(AI(a, 42, 1.7), "<span>").concat(a[0], "</span>");
    }, 1), "<div style=\"margin-top:22px;font-size:25px;line-height:1.7;font-weight:500;opacity:.9\">").concat(D.vq, "</div></div>");
  };
  NX.css("slabs", "#nx[data-s=slabs] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=slabs] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=slabs] { background: linear-gradient(0deg, rgba(43,47,69,.82), rgba(43,47,69,.28) 55%, rgba(43,47,69,.6)); }\nbody.nx-photo #nx[data-s=slabs] .p { opacity: .9; }\n#nxArt[data-s=slabs] { background:#000; }\nbody.nx-on #nx[data-s=slabs] { font-family:Cairo; color:#fff; display:flex; }\n#nx[data-s=slabs] .q-p { position:relative;height:1080px;overflow:hidden;padding:56px 34px;display:flex;flex-direction:column }\n#nx[data-s=slabs] .q-p::before { content:'';position:absolute;inset:0;background:radial-gradient(circle at 20% 110%,rgba(255,255,255,.28),transparent 55%);pointer-events:none }\n#nx[data-s=slabs] .q-p .q-vt { writing-mode:vertical-rl;transform:rotate(180deg);font-size:42px;font-weight:900;letter-spacing:4px;opacity:.9;margin-top:auto;text-align:right }\n#nx[data-s=slabs] .q-p .q-num { font-family:Teko;font-size:96px;line-height:1;font-weight:600 }\n#nx[data-s=slabs] .q-p .q-ghost { position:absolute;left:-40px;bottom:-60px;opacity:.12 }\n#nx[data-s=slabs] .nxf { box-shadow:inset 0 0 0 0 }\n#nx[data-s=slabs] .q-tag { font-size:20px;letter-spacing:3px;font-weight:800;opacity:.75 }\n#nx[data-s=slabs] .q-pr { display:flex;justify-content:space-between;font-size:32px;font-weight:700;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.3) }\n#nx[data-s=slabs] .q-pr.q-on { background:#fff;color:#c2185b;padding:6px 14px;border-radius:12px;border:0 }\n#nx[data-s=slabs] .q-ap { display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(255,255,255,.14);border-radius:24px;font-size:21px;font-weight:800 }\n#nx[data-s=slabs] .q-ap.nxf { background:#fff;color:#4527a0;transform:scale(1.07);box-shadow:0 14px 30px rgba(0,0,0,.3) }\n#nx[data-s=slabs] .q-grd { height: 640px; }\n#nx[data-s=slabs] .q-grd .nx-rail { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }\n#nx[data-s=slabs] .q-grd .q-ap { height: 150px; }\n#nx[data-s=slabs] .q-p.nxi.nxf { filter: brightness(1.18); box-shadow: inset 0 0 0 8px #fff; transform: none; }");
  NX.reg({
    list: [['slabs', 'الشرائح', 'ألواح ملوّنة طويلة لكل ودجت', 'n2']],
    vars: {"slabs": {
      bg: '#2b2f45',
      panel: '#0d0f1c',
      ink: '#ffffff',
      ink2: '#c5cae0',
      acc: '#ffd66b',
      acc2: '#e8458d',
      line: '#ffd66b66',
      font: "'Cairo',sans-serif",
      head: "'Cairo',sans-serif",
      r: '0px',
      dark: 1
    }},
    T: T
  });
})();
