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
  T.metro = function (d) {
    var D = adapt(d);
    var along = function along(pts, t) {
      var L = 0;
      var seg = [];
      for (var i = 1; i < pts.length; i++) {
        var _d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        seg.push(_d);
        L += _d;
      }
      var d = t * L;
      for (var _i = 0; _i < seg.length; _i++) {
        if (d <= seg[_i]) {
          var k = d / seg[_i];
          return [pts[_i][0] + (pts[_i + 1][0] - pts[_i][0]) * k, pts[_i][1] + (pts[_i + 1][1] - pts[_i][1]) * k];
        }
        d -= seg[_i];
      }
      return pts[pts.length - 1];
    };
    var line = function line(pts, c) {
      return "<polyline points=\"".concat(pts.map(function (p) {
        return p.join(',');
      }).join(' '), "\" fill=\"none\" stroke=\"").concat(c, "\" stroke-width=\"22\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>");
    };
    var st = function st(p, c, big) {
      return "<circle cx=\"".concat(p[0], "\" cy=\"").concat(p[1], "\" r=\"").concat(big ? 24 : 15, "\" fill=\"#fff\" stroke=\"").concat(big ? '#17202e' : c, "\" stroke-width=\"").concat(big ? 10 : 7, "\"/>");
    };
    var L1 = [[1800, 880], [160, 880]],
      L2 = [[1820, 360], [1500, 360], [1380, 480], [820, 480]],
      L3 = [[420, 480], [420, 640], [300, 760], [160, 760]],
      L4 = [[1380, 480], [1380, 590], [1280, 690], [820, 690]];
    var s = '',
      l = '';
    s += line(L1, '#1E6FD9') + line(L2, '#1AA260') + line(L4, '#F28C28') + line(L3, '#E5322D');
    (function (p, i) {
      var q = along(L2, (i + .5) / 6),
        on = i == D.next;
      s += st(q, '#1AA260', on);
      l += "<div class=\"q-lbl\" style=\"right:".concat(1920 - q[0] - 70, "px;top:").concat(q[1] - (on ? 96 : 78), "px;width:140px;text-align:center;line-height:1.1;").concat(on ? 'font-weight:900;font-size:27px;' : '', "\">").concat(p[0], "<br><span style=\"font-family:Teko;font-size:").concat(on ? 34 : 28, "px\">").concat(A(p[1]), "</span></div>");
    });
    var ms = [[D.live.home + ' ' + D.live.hs + '-' + D.live.as + ' ' + D.live.away, 'مباشر ' + D.live.min]].concat(D.matches.slice(0, 2).map(function (m) {
      return [m[0] + ' × ' + m[1], m[2]];
    }));
    ms.forEach(function (m, i) {
      var q = along(L3, (i + .5) / 3);
      s += st(q, '#E5322D', i == 0);
      l += "<div class=\"q-lbl\" style=\"left:".concat(q[0] + 34, "px;top:").concat(q[1] - 18, "px;font-size:").concat(i ? 21 : 24, "px;").concat(i == 0 ? 'font-weight:900;' : '', "\">").concat(m[0], " <span style=\"color:#E5322D\">\xB7 ").concat(m[1], "</span></div>");
    });
    D.news.slice(0, 3).forEach(function (n, i) {
      var q = along(L4, (i + .5) / 3);
      s += st(q, '#F28C28');
      l += "<div style=\"position:absolute;left:".concat(q[0] - 11, "px;top:").concat(q[1] - 15, "px;width:22px;text-align:center;font-weight:900;font-size:18px;color:#F28C28\">").concat(i + 1, "</div>");
    });
    l += "<div class=\"nxi\" data-a=\"w:news\" style=\"position:absolute;left:400px;top:50px;width:390px;font-size:19px;line-height:1.5;font-weight:700\"><div style=\"color:#F28C28;font-weight:900\">\u062E\u0637 \u0627\u0644\u0623\u062E\u0628\u0627\u0631</div>".concat(D.news.slice(0, 3).map(function (n, i) {
      return "<div>".concat(i + 1, ". ").concat(n[0], "</div>");
    }).join(''), "</div>");
    s += st([1380, 480], '#17202e', true);
    return "<svg width=\"1920\" height=\"1080\" viewBox=\"0 0 1920 1080\">".concat(s, "</svg>").concat(l, "\n<div class=\"nxi q-cl\" data-a=\"w:clock\"><b>").concat(D.time, "</b><div style=\"font-weight:900;font-size:24px\">").concat(D.day, "</div><div style=\"font-size:16px\">").concat(A(D.hijri), " \u0647\u0640</div></div>\n<div class=\"nxi q-ln\" data-a=\"w:pray\" style=\"right:90px;top:250px;background:#1AA260\"><b>2</b>\u062E\u0637 \u0627\u0644\u0635\u0644\u0627\u0629 \xB7 ").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(D.left, "</div>\n<div class=\"q-ln\" style=\"right:700px;top:60px;background:#17202e;font-size:46px;padding:10px 40px\"><b style=\"width:56px;height:56px;font-size:30px;color:#17202e\">M</b>\u0645\u062A\u0631\u0648 \u0627\u0644\u0634\u0627\u0634\u0629</div>\n<div class=\"nxi q-ln\" data-a=\"w:match\" style=\"left:90px;top:392px;background:#E5322D\"><b>3</b>\u062E\u0637 \u0627\u0644\u0631\u064A\u0627\u0636\u0629</div>\n<div class=\"q-ln\" style=\"right:840px;top:560px;background:#F28C28;display:none\"><b>4</b>\u0627\u0644\u0623\u062E\u0628\u0627\u0631</div>\n<div class=\"q-ln\" style=\"right:70px;top:780px;background:#1E6FD9\"><b>1</b>\u062E\u0637 \u0627\u0644\u062A\u0637\u0628\u064A\u0642\u0627\u062A</div>\n").concat(RAIL("q-stn", "q-st", D.apps, function (a, i) {
      return "<i class=\"q-dot\"></i><span class=\"q-ico\">".concat(AI(a, 26, 2), "</span><b>").concat(a[0], "</b>");
    }), "\n<div class=\"nxi\" data-a=\"w:verse\" style=\"position:absolute;right:520px;top:160px;width:600px;font-size:30px;line-height:1.7;font-weight:700;text-align:center\">").concat(D.vq, "<div style=\"font-size:19px;opacity:.6\">").concat(D.verseRef, "</div></div>\n<div style=\"position:absolute;left:70px;bottom:50px;display:flex;gap:16px;align-items:center;font-weight:700;font-size:26px\">").concat(ic('sun', 44, 1.8), " ").concat(D.temp, " \xB7 ").concat(D.city, " \xB7 ").concat(D.wx, "</div>");
  };
  NX.css("metro", "#nx[data-s=metro] * { margin: 0; padding: 0; box-sizing: border-box; }\n#nx[data-s=metro] .nxi.nxf:not(.app) { outline: 5px solid var(--s-acc); outline-offset: 5px; }\n#nxVeil[data-s=metro] { background: linear-gradient(0deg, rgba(246,243,236,.82), rgba(246,243,236,.28) 55%, rgba(246,243,236,.6)); }\n#nxArt[data-s=metro] { background:#F6F3EC; }\nbody.nx-on #nx[data-s=metro] { font-family:Cairo; color:#17202e; }\n#nx[data-s=metro] svg:not(.g) { position:absolute;left:0;top:0 }\n#nx[data-s=metro] .q-lbl { position:absolute;font-weight:700;font-size:23px;white-space:nowrap;background:#F6F3EC;padding:0 6px }\n#nx[data-s=metro] .q-ln { position:absolute;display:flex;align-items:center;gap:12px;font-weight:900;font-size:26px;color:#fff;padding:6px 22px;border-radius:40px }\n#nx[data-s=metro] .q-ln b { background:#fff;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:20px }\n#nx[data-s=metro] .q-cl { position:absolute;left:70px;top:50px;width:290px;height:290px;border-radius:50%;background:#fff;border:14px solid #17202e;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 14px 0 rgba(0,0,0,.08) }\n#nx[data-s=metro] .q-cl b { font-family:Teko;font-size:118px;line-height:.9;font-weight:700;direction:ltr }\n#nx[data-s=metro] .q-you { position:absolute;background:#17202e;color:#fff;padding:6px 18px;border-radius:10px;font-weight:900;font-size:23px }\n#nx[data-s=metro] .q-you::after { content:'';position:absolute;left:50%;bottom:-12px;margin-left:-12px;border:12px solid transparent;border-top-color:#17202e;border-bottom:0 }\n#nx[data-s=metro] .q-stn { position: absolute; left: 100px; right: 90px; top: 846px; height: 150px; }\n#nx[data-s=metro] .q-stn .nx-rail { gap: 0; height: 100%; padding: 0 20px; }\n#nx[data-s=metro] .q-st { flex: none; width: 150px; height: 100%; display: flex; flex-direction: column; align-items: center; position: relative; padding-top: 0; text-align: center; font-size: 22px; font-weight: 700; }\n#nx[data-s=metro] .q-st::before { content: ''; position: absolute; left: 0; right: 0; top: 24px; height: 22px; background: #1E6FD9; }\n#nx[data-s=metro] .q-st .q-dot { position: relative; width: 36px; height: 36px; border-radius: 50%; background: #fff; border: 8px solid #1E6FD9; margin-top: 17px; z-index: 1; }\n#nx[data-s=metro] .q-st .q-ico { margin-top: 10px; }\n#nx[data-s=metro] .q-st b { font-weight: 700; }\n#nx[data-s=metro] .q-st.nxf .q-dot { width: 50px; height: 50px; margin-top: 10px; border-color: #17202e; }\n#nx[data-s=metro] .q-st.nxf b { font-size: 27px; font-weight: 900; }\n#nx[data-s=metro] .q-st.nxf { transform: none; }\n#nx[data-s=metro] .q-st.nxf .q-ico { color: #E5322D; }\n#nx[data-s=metro] .q-ln.nxf,\n#nx[data-s=metro] .q-cl.nxf { outline: 6px solid #E5322D; }");
  NX.reg({
    list: [['metro', 'المترو', 'خريطة مترو: خط للتطبيقات وخط للصلاة وخط للرياضة وخط للأخبار', 'n2']],
    vars: {"metro": {
      bg: '#F6F3EC',
      panel: '#ffffff',
      ink: '#17202e',
      ink2: '#5a6678',
      acc: '#1E6FD9',
      acc2: '#E5322D',
      line: '#1E6FD966',
      font: "'Cairo',sans-serif",
      head: "'Cairo',sans-serif",
      r: '18px',
      dark: 0
    }},
    T: T
  });
})();
