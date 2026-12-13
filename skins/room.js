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
  T.room = function (d) {
    var D = adapt(d);
    var hA = (D.h12 + D.mi / 60) * 30,
      mA = D.mi * 6,
      pt = function pt(a, l) {
        return [100 + Math.sin(a * Math.PI / 180) * l, 100 - Math.cos(a * Math.PI / 180) * l];
      };
    var h = pt(hA, 48),
      m = pt(mA, 72);
    var tk = '';
    for (var i = 0; i < 12; i++) {
      var a = pt(i * 30, 84),
        b = pt(i * 30, i % 3 ? 92 : 78);
      tk += "<line x1=\"".concat(a[0], "\" y1=\"").concat(a[1], "\" x2=\"").concat(b[0], "\" y2=\"").concat(b[1], "\" stroke=\"#3b2a1a\" stroke-width=\"").concat(i % 3 ? 3 : 6, "\"/>");
    }
    return "<div class=\"q-fl\"></div><div class=\"q-sk\"></div><div class=\"q-rug\"></div>\n<div class=\"q-win\"><div style=\"position:absolute;left:60px;top:40px;width:90px;height:90px;border-radius:50%;background:radial-gradient(#fff6c0,#ffc94d);box-shadow:0 0 40px #ffd65a\"></div><div style=\"position:absolute;left:190px;top:80px;width:150px;height:50px;border-radius:50px;background:#fff;box-shadow:40px -18px 0 #fff,80px 6px 0 #fff\"></div></div>\n<div class=\"q-cur\" style=\"left:80px\"></div><div class=\"q-cur\" style=\"left:510px\"></div>\n<div class=\"nxi q-pl\" data-a=\"w:wx\" style=\"left:140px;top:480px;font-size:26px;display:flex;gap:12px;align-items:center\">".concat(ic('sun', 32, 2), " ").concat(D.temp, " ").concat(D.city, " \xB7 ").concat(D.wx, "</div>\n<svg class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:640px;top:80px;filter:drop-shadow(0 12px 14px rgba(60,30,10,.4))\" width=\"230\" height=\"230\" viewBox=\"0 0 200 200\"><circle cx=\"100\" cy=\"100\" r=\"98\" fill=\"#8a5a2b\"/><circle cx=\"100\" cy=\"100\" r=\"90\" fill=\"#fffaf0\"/>").concat(tk, "<line x1=\"100\" y1=\"100\" x2=\"").concat(h[0], "\" y2=\"").concat(h[1], "\" stroke=\"#3b2a1a\" stroke-width=\"8\" stroke-linecap=\"round\"/><line x1=\"100\" y1=\"100\" x2=\"").concat(m[0], "\" y2=\"").concat(m[1], "\" stroke=\"#3b2a1a\" stroke-width=\"5\" stroke-linecap=\"round\"/><circle cx=\"100\" cy=\"100\" r=\"7\" fill=\"#C0392B\"/></svg>\n<div class=\"q-pl\" style=\"left:660px;top:330px;font-size:34px;font-family:Lalezar;font-weight:400;letter-spacing:1px;direction:ltr\">").concat(D.time, " ").concat(D.ampm === 'م' ? 'PM' : 'AM', "</div>\n<div class=\"nxi q-fr\" data-a=\"w:news\" style=\"left:930px;top:90px;width:250px;height:340px;font-size:20px;line-height:1.5\"><div style=\"font-weight:800;color:#a02a1a;font-size:23px;margin-bottom:4px\">\u0623\u062E\u0628\u0627\u0631 \u0627\u0644\u062C\u0631\u064A\u062F\u0629</div>").concat($(D.news.slice(0, 3), function (n) {
      return "<div style=\"border-top:1px solid #d8c9a8;padding:5px 0\">".concat(n[0], "</div>");
    }), "</div>\n<div class=\"nxi q-fr\" data-a=\"w:verse\" style=\"left:1210px;top:110px;width:330px;height:260px;text-align:center;display:flex;flex-direction:column;justify-content:center\"><div style=\"font-family:Amiri;font-size:34px;line-height:1.7\">").concat(D.vq, "</div><div style=\"font-size:17px;color:#8a6a1d\">").concat(D.verseRef, "</div></div>\n<div class=\"nxi q-cal\" data-a=\"w:pray\"><div class=\"q-h\">").concat(D.day, " \xB7 \u0627\u0644\u0635\u0644\u0627\u0629</div>").concat($(D.prayers, function (p, i) {
      return "<div class=\"q-r ".concat(i == D.next ? 'q-on' : '', "\">").concat(p[0], "<span>").concat(A(p[1]), "</span></div>");
    }), "</div>\n<div class=\"q-lamp\"><div class=\"q-sh\"></div><div class=\"q-p\"></div></div>\n<div class=\"q-pot\" style=\"left:360px;top:790px\"></div><svg style=\"position:absolute;left:320px;top:600px\" width=\"200\" height=\"200\" viewBox=\"0 0 200 200\"><g fill=\"#3E8E4F\"><path d=\"M100 200C60 140 50 80 70 20C100 70 110 130 100 200Z\"/><path d=\"M100 200C130 150 170 120 190 60C140 80 110 130 100 200Z\"/><path d=\"M100 200C70 160 20 150 5 100C60 100 90 140 100 200Z\"/></g></svg>\n<div class=\"q-tv\">").concat(RAIL("q-sc", "q-ap", D.apps, function (a, i) {
      return "".concat(AI(a, 44, 1.7), "<span>").concat(a[0], "</span>");
    }), "</div>\n<div class=\"q-cab\"></div>\n<div class=\"nxi q-rad\" data-a=\"w:match\"><div class=\"q-d\"><div style=\"font-size:19px\">").concat(D.live.comp, " \xB7 \u25CF ").concat(D.live.min, "</div><div style=\"font-size:30px;font-weight:800\">").concat(D.live.home, " ").concat(D.sc("-"), " ").concat(D.live.away, "</div></div><i class=\"q-kn\" style=\"right:30px\"></i><i class=\"q-kn\" style=\"left:30px\"></i></div>");
  };
  NX.css("room", "#nx[data-s=room] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=room] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\nbody.nx-photo #nx[data-s=room] .q-fl,\nbody.nx-photo #nx[data-s=room] .q-sk,\nbody.nx-photo #nx[data-s=room] .q-rug,\nbody.nx-photo #nx[data-s=room] .q-win,\nbody.nx-photo #nx[data-s=room] .q-cur,\nbody.nx-photo #nx[data-s=room] .q-lamp,\nbody.nx-photo #nx[data-s=room] .q-pot,\nbody.nx-photo #nx[data-s=room] .q-cab { display: none; }\n#nxVeil[data-s=room] { background: linear-gradient(0deg, rgba(226,201,160,.82), rgba(226,201,160,.28) 55%, rgba(226,201,160,.6)); }\n#nxArt[data-s=room] { background:linear-gradient(#EFDDBF,#E2C9A0 70%); }\nbody.nx-on #nx[data-s=room] { font-family:Tajawal; color:#3b2a1a; }\n#nx[data-s=room] .q-fl { position:absolute;left:0;right:0;bottom:0;height:300px;background:repeating-linear-gradient(90deg,#B07A47 0 150px,#8f5f33 150px 153px,#BC864F 153px 300px);box-shadow:inset 0 30px 40px rgba(60,30,10,.35) }\n#nx[data-s=room] .q-sk { position:absolute;left:0;right:0;bottom:290px;height:26px;background:#fff7e8;border-top:3px solid #d9c3a0;box-shadow:0 6px 12px rgba(60,30,10,.25) }\n#nx[data-s=room] .q-rug { position:absolute;left:380px;width:1160px;bottom:30px;height:210px;border-radius:50%;background:radial-gradient(ellipse,#C1473A 0 55%,#8a2b22 56% 62%,#E8C27A 63% 66%,#C1473A 67%);transform:perspective(600px) rotateX(58deg);box-shadow:0 20px 40px rgba(0,0,0,.35) }\n#nx[data-s=room] .q-win { position:absolute;left:110px;top:90px;width:430px;height:380px;border:16px solid #8a5a2b;border-radius:14px 14px 4px 4px;background:linear-gradient(#7ec4ff,#d8f0ff 70%,#bfe3a8 71%);box-shadow:0 14px 30px rgba(60,30,10,.35),inset 0 0 0 4px #b58450;overflow:hidden }\n#nx[data-s=room] .q-win::before { content:'';position:absolute;left:50%;top:0;bottom:0;width:12px;margin-left:-6px;background:#8a5a2b }\n#nx[data-s=room] .q-win::after { content:'';position:absolute;top:50%;left:0;right:0;height:12px;margin-top:-6px;background:#8a5a2b }\n#nx[data-s=room] .q-cur { position:absolute;top:60px;width:90px;height:420px;background:linear-gradient(90deg,#c0463a,#e0685a) }\n#nx[data-s=room] .q-pl { position:absolute;background:#7a4a24;color:#ffe9c4;border-radius:6px;padding:8px 18px;font-weight:700;box-shadow:0 8px 16px rgba(0,0,0,.3) }\n#nx[data-s=room] .q-fr { position:absolute;background:#fffaf0;border:14px solid #c79a3b;box-shadow:0 14px 26px rgba(60,30,10,.4),inset 0 0 0 4px #8a6a1d;padding:16px 20px }\n#nx[data-s=room] .q-cal { position:absolute;right:80px;top:80px;width:260px;height:390px;background:#fff;box-shadow:0 14px 26px rgba(60,30,10,.4);border-radius:6px;overflow:hidden }\n#nx[data-s=room] .q-cal .q-h { background:#C0392B;color:#fff;font-size:26px;font-weight:800;text-align:center;padding:10px }\n#nx[data-s=room] .q-cal .q-r { display:flex;justify-content:space-between;padding:7px 18px;font-size:24px;border-bottom:1px dashed #ddd }\n#nx[data-s=room] .q-cal .q-r.q-on { background:#ffe7a8;font-weight:800;color:#a02a1a }\n#nx[data-s=room] .q-tv { position:absolute;left:560px;top:490px;width:800px;height:420px;background:#14161a;border-radius:26px;padding:22px;box-shadow:0 30px 50px rgba(0,0,0,.5),inset 0 0 0 3px #2a2d33 }\n#nx[data-s=room] .q-sc { width:100%;height:100%;border-radius:12px;background:linear-gradient(135deg,#1c2a5a,#4a2c7a);display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:repeat(2,1fr);gap:12px;padding:16px }\n#nx[data-s=room] .q-ap { border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#fff;font-size:17px;font-weight:700;background:rgba(255,255,255,.14) }\n#nx[data-s=room] .q-ap.nxf { background:#fff;color:#1c2a5a;box-shadow:0 0 0 4px #FFC857;transform:scale(1.08) }\n#nx[data-s=room] .q-cab { position:absolute;left:520px;top:915px;width:880px;height:95px;background:#8a5a2b;border-radius:10px;box-shadow:0 20px 30px rgba(0,0,0,.4),inset 0 6px 0 #a87340 }\n#nx[data-s=room] .q-cab::before,\n#nx[data-s=room] .q-cab::after { content:'';position:absolute;top:30px;width:340px;height:50px;border:3px solid #6a4119;border-radius:8px }\n#nx[data-s=room] .q-cab::before { left:30px }\n#nx[data-s=room] .q-cab::after { right:30px }\n#nx[data-s=room] .q-rad { position:absolute;right:100px;top:660px;width:340px;height:200px;background:#6a3f1c;border-radius:20px;box-shadow:0 20px 30px rgba(0,0,0,.4),inset 0 0 0 6px #8a5a2b;padding:18px }\n#nx[data-s=room] .q-rad .q-d { background:linear-gradient(#2b1b04,#4a2f08);border-radius:10px;color:#FFC457;text-shadow:0 0 10px rgba(255,170,40,.8);padding:8px 12px;text-align:center;height:112px }\n#nx[data-s=room] .q-kn { position:absolute;bottom:16px;width:44px;height:44px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#d9b878,#7a5a1e) }\n#nx[data-s=room] .q-lamp { position:absolute;left:150px;top:520px;width:200px;text-align:center }\n#nx[data-s=room] .q-lamp .q-sh { width:150px;height:110px;margin:0 auto;background:linear-gradient(#ffe9a8,#f6c458);clip-path:polygon(18% 0,82% 0,100% 100%,0 100%);box-shadow:0 0 80px 40px rgba(255,210,100,.45) }\n#nx[data-s=room] .q-lamp .q-p { width:8px;height:300px;background:#4a3320;margin:0 auto }\n#nx[data-s=room] .q-pot { position:absolute;width:120px;height:110px;background:linear-gradient(90deg,#b5603a,#d98a5a);clip-path:polygon(10% 0,90% 0,78% 100%,22% 100%) }\n#nx[data-s=room] .q-tv .q-sc { display: block; padding: 0; }\n#nx[data-s=room] .q-sc .nx-rail { height: 100%; gap: 12px; padding: 14px; }\n#nx[data-s=room] .q-sc .q-ap { flex: none; width: 168px; height: 100%; }\n#nx[data-s=room] .q-sc .q-ap span { font-size: 17px; }\n#nx[data-s=room] .q-sc .q-ap.nxf { transform: scale(1.04); }\n#nx[data-s=room] .q-rad.nxf,\n#nx[data-s=room] .q-cal.nxf,\n#nx[data-s=room] .q-fr.nxf,\n#nx[data-s=room] .q-pl.nxf { box-shadow: 0 0 0 6px #FFC857, 0 14px 30px rgba(0,0,0,.45); }");
  NX.reg({
    list: [['room', 'الغرفة', 'غرفة معيشة مرسومة: الشباك للطقس والتلفزيون للتطبيقات والراديو للمباراة', 'n2']],
    vars: {"room": {
      bg: '#E2C9A0',
      panel: '#FFFAF0',
      ink: '#3b2a1a',
      ink2: '#8a6a1d',
      acc: '#C0392B',
      acc2: '#C79A3B',
      line: '#C0392B66',
      font: "'Tajawal',sans-serif",
      head: "'Lalezar','Tajawal',sans-serif",
      r: '14px',
      dark: 0
    }},
    T: T
  });
})();
