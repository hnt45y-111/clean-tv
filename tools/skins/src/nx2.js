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
  var LIST = [['room', 'الغرفة', 'غرفة معيشة مرسومة: الشباك للطقس والتلفزيون للتطبيقات والراديو للمباراة', 'n2'], ['bulletin', 'النشرة', 'استوديو نشرات مع شريط عاجل وقائمة قنوات للتطبيقات', 'n2'], ['balloon', 'المناطيد', 'كل تطبيق منطاد، والصلوات رايات معلّقة', 'n2'], ['metro', 'المترو', 'خريطة مترو: خط للتطبيقات وخط للصلاة وخط للرياضة وخط للأخبار', 'n2'], ['timeline', 'الخط الزمني', 'يومك كله على خط واحد مع قوس الشمس', 'n2'], ['poster', 'الملصق', 'ساعة عملاقة وقائمة تطبيقات بخط كبير', 'n2'], ['citynight', 'المدينة الليلية', 'أفق مدينة بالنيون وواجهات محلات للتطبيقات', 'n2'], ['rain', 'نافذة المطر', 'زجاج شباك ممطر وخط يد', 'n2'], ['rug', 'السجادة', 'سجادة عراقية وميدالية الساعة في النص', 'n2'], ['carousel', 'الكاروسيل', 'ملصقات التطبيقات تدور بعمق ثلاثي الأبعاد', 'n2'], ['slabs', 'الشرائح', 'ألواح ملوّنة طويلة لكل ودجت', 'n2'], ['film', 'الفيلم', 'شريط فيلم مائل وكلاكيت للوقت وترجمة للأخبار', 'n2'], ['cubes', 'المكعبات', 'تطبيقات على مكعبات ثلاثية الأبعاد', 'n2'], ['ink', 'الحبر والماء', 'ورق وألوان مائية وختم أحمر على الصلاة القادمة', 'n2'], ['chalk', 'السبورة', 'سبورة طباشير مع جدول الصلوات', 'n2'], ['sahn', 'الصحن', 'مشهد مزار بقبة ذهبية ومنارات والصلوات على المباني', 'f2'], ['arcade', 'الأروقة', 'أقواس متداخلة بمنظور ومحراب مضيء فيه الآية', 'f2'], ['astro', 'الأسطرلاب', 'أسطرلاب نحاسي بحلقة ٢٤ ساعة وعلامات الصلوات', 'f2'], ['masbaha', 'المسبحة', 'خرز على خيط والصلاة القادمة خرزة كبيرة متوهجة مع عدّاد التسبيح', 'f2'], ['malwiya', 'الملوية', 'برج سامراء الحلزوني تعلّق عليه الصلوات', 'f2']];
  var VARS = {
    room: {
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
    },
    bulletin: {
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
    },
    balloon: {
      bg: '#a9e1ff',
      panel: '#ffffff',
      ink: '#2d3a63',
      ink2: '#6b77a3',
      acc: '#FF5C8A',
      acc2: '#FFA630',
      line: '#FF5C8A66',
      font: "'Baloo Bhaijaan 2',sans-serif",
      head: "'Baloo Bhaijaan 2',sans-serif",
      r: '24px',
      dark: 0
    },
    metro: {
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
    },
    timeline: {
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
    },
    poster: {
      bg: '#F2EEE6',
      panel: '#ffffff',
      ink: '#111111',
      ink2: '#555555',
      acc: '#FF5A1F',
      acc2: '#111111',
      line: '#FF5A1F66',
      font: "'Tajawal',sans-serif",
      head: "'Lalezar','Tajawal',sans-serif",
      r: '0px',
      dark: 0
    },
    citynight: {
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
    },
    rain: {
      bg: '#1b2340',
      panel: '#222b50',
      ink: '#ffffff',
      ink2: '#b7c0e6',
      acc: '#ffd66b',
      acc2: '#7fd0ff',
      line: '#ffd66b66',
      font: "'Katibeh','Tajawal',sans-serif",
      head: "'Katibeh','Tajawal',sans-serif",
      r: '20px',
      dark: 1
    },
    rug: {
      bg: '#7A1420',
      panel: '#12204f',
      ink: '#EADFC4',
      ink2: '#E8C27A',
      acc: '#E8C27A',
      acc2: '#EADFC4',
      line: '#E8C27A66',
      font: "'Tajawal',sans-serif",
      head: "'Reem Kufi','Tajawal',sans-serif",
      r: '8px',
      dark: 1
    },
    carousel: {
      bg: '#14122b',
      panel: '#1d1a3d',
      ink: '#ffffff',
      ink2: '#aab0d0',
      acc: '#7B61FF',
      acc2: '#ffd66b',
      line: '#7B61FF66',
      font: "'Tajawal',sans-serif",
      head: "'Cairo',sans-serif",
      r: '24px',
      dark: 1
    },
    slabs: {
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
    },
    film: {
      bg: '#141210',
      panel: '#1b1b1b',
      ink: '#ffffff',
      ink2: '#d8cfb8',
      acc: '#ffd66b',
      acc2: '#E5322D',
      line: '#ffd66b66',
      font: "'Cairo',sans-serif",
      head: "'Cairo',sans-serif",
      r: '8px',
      dark: 1
    },
    cubes: {
      bg: '#FFD9C4',
      panel: '#ffffff',
      ink: '#2b2a4c',
      ink2: '#8a7bd1',
      acc: '#e8458d',
      acc2: '#6F5AE0',
      line: '#e8458d66',
      font: "'Baloo Bhaijaan 2',sans-serif",
      head: "'Baloo Bhaijaan 2',sans-serif",
      r: '28px',
      dark: 0
    },
    ink: {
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
    },
    chalk: {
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
    },
    sahn: {
      bg: '#2a3b78',
      panel: '#10224a',
      ink: '#ffffff',
      ink2: '#d6dcff',
      acc: '#ffd66b',
      acc2: '#1fb5a8',
      line: '#ffd66b66',
      font: "'Cairo',sans-serif",
      head: "'Amiri',serif",
      r: '16px',
      dark: 1
    },
    arcade: {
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
    },
    astro: {
      bg: '#1a2342',
      panel: '#8c6420',
      ink: '#f6e7c1',
      ink2: '#cdb98a',
      acc: '#d9b25a',
      acc2: '#fff3c4',
      line: '#d9b25a66',
      font: "'Cairo',sans-serif",
      head: "'Amiri',serif",
      r: '14px',
      dark: 1
    },
    masbaha: {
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
    },
    malwiya: {
      bg: '#6b4a8a',
      panel: '#1b2a5e',
      ink: '#ffffff',
      ink2: '#ffe9c4',
      acc: '#e9c26a',
      acc2: '#1fb5a8',
      line: '#e9c26a66',
      font: "'Cairo',sans-serif",
      head: "'Amiri',serif",
      r: '24px',
      dark: 1
    }
  };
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
  T.balloon = function (d) {
    var D = adapt(d);
    var bc = [['#FF5C8A', '#FFC4D6'], ['#35C2B9', '#B5F0EB'], ['#7B61FF', '#D3C9FF'], ['#FFA630', '#FFE2B0'], ['#4DA8FF', '#C7E5FF'], ['#FF7A59', '#FFD0C2'], ['#35C2B9', '#B5F0EB'], ['#FF5C8A', '#FFC4D6'], ['#7B61FF', '#D3C9FF']];
    var pos = [[1560, 520, 1], [1290, 640, .9], [1040, 560, 1], [800, 470, 1.55], [560, 680, .95], [330, 640, 1], [120, 590, .8], [1780, 700, .8], [1480, 860, .7]];
    var bal = function bal(i) {
      var c = bc[i % 6];
      return "<svg width=\"150\" height=\"240\" viewBox=\"0 0 150 240\"><defs><linearGradient id=\"qx-g".concat(i, "\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"").concat(c[0], "\"/><stop offset=\".5\" stop-color=\"").concat(c[1], "\"/><stop offset=\"1\" stop-color=\"").concat(c[0], "\"/></linearGradient></defs><path d=\"M75 4C130 4 148 56 138 100C128 140 98 168 90 176H60C52 168 22 140 12 100C2 56 20 4 75 4Z\" fill=\"url(#qx-g").concat(i, ")\"/><path d=\"M75 4C58 40 56 130 60 176M75 4C92 40 94 130 90 176M75 4C30 40 24 130 60 176M75 4C120 40 126 130 90 176\" stroke=\"rgba(255,255,255,.45)\" stroke-width=\"3\" fill=\"none\"/><path d=\"M60 176L52 206M90 176L98 206\" stroke=\"#7a4a24\" stroke-width=\"3\"/><rect x=\"48\" y=\"204\" width=\"54\" height=\"30\" rx=\"5\" fill=\"#9a6232\"/><rect x=\"48\" y=\"212\" width=\"54\" height=\"5\" fill=\"#7a4a24\"/></svg>");
    };
    var b = RAIL("q-bds", "q-bd", D.apps, function (a, i) {
      return "".concat(bal(i), "<div class=\"q-bi\">").concat(AI(a, 40, 1.9), "</div><div class=\"q-lb\">").concat(a[0], "</div>");
    });
    var flags = D.prayers.map(function (p, i) {
      var on = i == D.next;
      return "<div style=\"position:absolute;right:".concat(900 + i * 170, "px;top:").concat(on ? 6 : Math.abs(Math.sin(i * 1.2)) * 26 + 8, "px;width:140px;height:").concat(on ? 190 : 160, "px;background:").concat(on ? '#FF5C8A' : ['#FFC857', '#35C2B9', '#7B61FF', '#4DA8FF', '#FFA630', '#FF7A59'][i], ";clip-path:polygon(0 0,100% 0,50% 100%);color:#fff;text-align:center;padding-top:14px;font-weight:800;font-size:").concat(on ? 32 : 26, "px;line-height:1.1;transform:rotate(").concat(i % 2 ? 3 : -3, "deg)\">").concat(p[0], "<br><span style=\"font-size:").concat(on ? 36 : 28, "px\">").concat(A(p[1]), "</span></div>");
    }).join('');
    return "<div class=\"q-cl\" style=\"left:700px;top:270px;width:240px;height:70px;box-shadow:60px -26px 0 #fff,120px 6px 0 #fff\"></div><div class=\"q-cl\" style=\"left:1100px;top:180px;width:220px;height:60px;opacity:.8;box-shadow:50px -22px 0 #fff\"></div>\n<div class=\"q-hill\" style=\"left:-300px;width:1400px;height:420px;background:#7ED28F\"></div><div class=\"q-hill\" style=\"left:700px;width:1600px;height:460px;background:#55BF77\"></div><div class=\"q-hill\" style=\"left:250px;width:1500px;height:330px;background:#38A869\"></div>\n<div style=\"position:absolute;right:0;top:0;width:1920px;height:210px\"><svg width=\"1100\" height=\"60\" style=\"position:absolute;right:850px;top:0\" viewBox=\"0 0 1100 60\"><path d=\"M0 4Q550 70 1100 4\" stroke=\"#7a4a24\" stroke-width=\"5\" fill=\"none\"/></svg>".concat(flags, "</div>\n<div class=\"nxi q-sun\" data-a=\"w:clock\"><b>").concat(D.time, "</b><div style=\"font-size:30px;font-weight:700;color:#7a4a24\">").concat(D.day, " \xB7 ").concat(A(D.greg), "</div><div style=\"font-size:26px;color:#E8452C;font-weight:800\">").concat(A(D.hijri), " \u0647\u0640</div></div>\n").concat(b, "\n<div class=\"nxi\" data-a=\"w:verse\" style=\"position:absolute;left:60px;top:230px;width:540px;background:#fff;border-radius:60px;padding:26px 44px;box-shadow:0 10px 0 rgba(40,60,120,.15);text-align:center\"><div style=\"font-size:38px;line-height:1.55;font-weight:700\">").concat(D.vq, "</div><div style=\"font-size:21px;color:#8a93b8\">").concat(D.verseRef, "</div></div>\n<div class=\"nxi\" data-a=\"w:match\" style=\"position:absolute;left:60px;bottom:90px;width:430px;background:#9a6232;border:8px solid #7a4a24;border-radius:14px;padding:12px 18px;color:#fff3de;box-shadow:0 12px 0 rgba(0,0,0,.18)\"><div style=\"font-size:21px;font-weight:700\">").concat(D.live.comp, " \xB7 \u25CF ").concat(D.live.min, "</div><div style=\"display:flex;justify-content:space-around;align-items:center;text-align:center;font-size:23px\"><span>").concat(D.live.home, "</span><b style=\"font-size:70px;font-weight:800;line-height:1\">").concat(D.sc("-"), "</b><span>").concat(D.live.away, "</span></div></div>\n<div class=\"nxi\" data-a=\"w:news\" style=\"position:absolute;left:520px;bottom:110px;background:#fff;border-radius:16px;padding:10px 24px;font-size:23px;font-weight:700;box-shadow:0 8px 0 rgba(40,60,120,.18);width:520px;line-height:1.4\">").concat(ic('news', 26, 2), " ").concat(D.news[0][0], "</div>");
  };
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
  T.poster = function (d) {
    var D = adapt(d);
    var _D$time$split = D.time.split(':'),
      _D$time$split2 = _slicedToArray(_D$time$split, 2),
      h = _D$time$split2[0],
      m = _D$time$split2[1];
    return "<div class=\"q-blk\"></div><div class=\"nxi q-big\" data-a=\"w:clock\">".concat(h, "<i>:</i>").concat(m, "</div>\n<div style=\"position:absolute;left:70px;top:760px;font-weight:800;font-size:26px\">").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 ").concat(A(D.hijri), " \u0647\u0640</div>\n").concat(RAIL("q-menu", "q-mi", D.apps, function (a, i) {
      return "<small>".concat(A("0" + (i + 1)), "</small>").concat(a[0]);
    }, 1), "\n<div class=\"q-row\" style=\"top:810px\"><div class=\"nxi\" data-a=\"w:pray\"><small>\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</small><b>").concat(D.prayers[D.next][1], "</b><span style=\"font-size:26px;font-weight:800\">").concat(D.prayers[D.next][0], " \xB7 \u0628\u0639\u062F ").concat(D.left, "</span></div>\n<div class=\"nxi\" data-a=\"w:match\"><small>").concat(D.live.comp, " \xB7 \u0645\u0628\u0627\u0634\u0631 ").concat(D.live.min, "</small><b>").concat(D.sc("—"), "</b><span style=\"font-size:26px;font-weight:800\">").concat(D.live.home, " \xD7 ").concat(D.live.away, "</span></div>\n<div class=\"nxi\" data-a=\"w:wx\"><small>").concat(D.city, "</small><b>").concat(D.temp, "</b><span style=\"font-size:26px;font-weight:800\">").concat(D.wx, "</span></div>\n<div class=\"nxi\" data-a=\"w:verse\"><small>\u0622\u064A\u0629</small><div style=\"font-size:34px;line-height:1.5;font-weight:800;margin-top:4px\">").concat(D.verse, "</div></div></div>\n<div class=\"nxi q-tk\" data-a=\"w:news\"><b>\u0627\u0644\u0623\u062E\u0628\u0627\u0631</b>").concat(D.news.map(function (n) {
      return "<span>".concat(n[0], "</span>");
    }).join(''), "</div>");
  };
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
  T.rain = function (d) {
    var D = adapt(d);
    var sd = 11;
    var r = function r() {
      return (sd = sd * 16807 % 2147483647) / 2147483647;
    };
    var cols = ['#ff7a59', '#ffc857', '#35c2b9', '#7b61ff', '#ff5c8a', '#4da8ff'];
    var bk = '';
    for (var i = 0; i < 20; i++) {
      var s = 70 + r() * 170;
      bk += "<div class=\"q-bk\" style=\"left:".concat(r() * 1900, "px;top:").concat(380 + r() * 640, "px;width:").concat(s, "px;height:").concat(s, "px;background:").concat(cols[i % 6], ";opacity:").concat(.28 + r() * .5, "\"></div>");
    }
    for (var _i2 = 0; _i2 < 10; _i2++) {
      bk += "<div class=\"q-bk\" style=\"left:".concat(r() * 1900, "px;top:").concat(300 + r() * 300, "px;width:26px;height:").concat(200 + r() * 300, "px;background:").concat(cols[_i2 % 6], ";opacity:.35;border-radius:20px\"></div>");
    }
    var dr = '';
    for (var _i3 = 0; _i3 < 140; _i3++) {
      var w = 5 + r() * 17;
      dr += "<div class=\"q-dr\" style=\"left:".concat(r() * 1920, "px;top:").concat(r() * 1080, "px;width:").concat(w, "px;height:").concat(w * 1.35, "px\"></div>");
    }
    for (var _i4 = 0; _i4 < 26; _i4++) {
      dr += "<div class=\"q-st\" style=\"left:".concat(r() * 1920, "px;top:").concat(r() * 900, "px;height:").concat(80 + r() * 260, "px\"></div>");
    }
    var cloud = "<svg style=\"position:absolute;right:130px;top:60px\" width=\"300\" height=\"200\" viewBox=\"0 0 300 200\" fill=\"none\" stroke=\"#fff\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M70 120C30 120 20 80 52 70C50 30 110 20 130 52C150 28 205 40 200 80C245 78 250 130 205 130H70Z\"/><path d=\"M80 150L70 180M120 150L110 190M160 150L150 180M200 150L190 190\" stroke-dasharray=\"2 12\"/></svg>";
    return "".concat(bk, "<div class=\"q-fog\"></div>").concat(dr, "\n<div class=\"q-w nxi\" data-a=\"w:clock\" style=\"left:110px;top:70px;font-size:250px;line-height:1;direction:rtl\">").concat(A(D.time), "</div>\n<div class=\"q-w\" style=\"left:130px;top:320px;font-size:54px\">").concat(D.day, "\u060C ").concat(A(D.greg), "</div><div class=\"q-w\" style=\"left:130px;top:390px;font-size:44px;color:#ffd66b\">").concat(A(D.hijri), " \u0647\u0640</div>\n<div class=\"q-w nxi\" data-a=\"w:verse\" style=\"left:130px;top:500px;width:760px;font-size:62px;line-height:1.5\">").concat(D.vq, "<div style=\"font-size:30px;opacity:.7\">").concat(D.verseRef, "</div></div>\n").concat(cloud, "<div class=\"q-w nxi\" data-a=\"w:wx\" style=\"right:90px;top:250px;font-size:120px;text-align:left;direction:ltr;width:340px\">").concat(A(D.temp), "</div><div class=\"q-w\" style=\"right:90px;top:380px;font-size:40px;width:340px;text-align:left;direction:ltr\">").concat(D.city, " \xB7 ").concat(D.wx, "</div>\n<div class=\"q-w nxi\" data-a=\"w:pray\" style=\"right:90px;top:450px;width:760px;font-size:44px;line-height:1.55\"><div style=\"font-size:66px;color:#ffd66b\">").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(A(D.left), " \u2199</div>").concat(D.prayers.map(function (p, i) {
      return "<span style=\"display:inline-block;width:240px;opacity:".concat(i == D.next ? 1 : .75, "\">").concat(p[0], " ").concat(A(p[1]), "</span>");
    }).join(''), "</div>\n<div class=\"q-w nxi\" data-a=\"w:match\" style=\"right:90px;top:700px;width:760px;font-size:46px;line-height:1.4\">").concat(D.live.home, " <span style=\"font-size:70px\">").concat(D.sc("–"), "</span> ").concat(D.live.away, "<div style=\"font-size:30px;opacity:.8\">").concat(D.live.comp, " \xB7 \u0645\u0628\u0627\u0634\u0631 ").concat(A(D.live.min), "</div></div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 48, 1.4), "</i>").concat(a[0]);
    }));
  };
  T.rug = function (d) {
    var D = adapt(d);
    var fr = '';
    for (var x = 0; x < 1920; x += 9) {
      fr += "<line x1=\"".concat(x, "\" y1=\"0\" x2=\"").concat(x, "\" y2=\"44\" stroke=\"#EADFC4\"/><line x1=\"").concat(x, "\" y1=\"1036\" x2=\"").concat(x, "\" y2=\"1080\" stroke=\"#EADFC4\"/>");
    }
    var cx = 960,
      cy = 540;
    var dia = "<pattern id=\"qx-dia\" width=\"70\" height=\"70\" patternUnits=\"userSpaceOnUse\"><rect width=\"70\" height=\"70\" fill=\"#7A1420\"/><polygon points=\"35,6 64,35 35,64 6,35\" fill=\"#EADFC4\"/><polygon points=\"35,18 52,35 35,52 18,35\" fill=\"#14224f\"/><circle cx=\"35\" cy=\"35\" r=\"5\" fill=\"#E8C27A\"/></pattern><pattern id=\"qx-dots\" width=\"44\" height=\"44\" patternUnits=\"userSpaceOnUse\"><rect width=\"44\" height=\"44\" fill=\"#12204f\"/><path d=\"M22 6L38 22L22 38L6 22Z\" fill=\"none\" stroke=\"#2b3f86\" stroke-width=\"2\"/><circle cx=\"22\" cy=\"22\" r=\"3\" fill=\"#2b3f86\"/></pattern>";
    var med = "<polygon points=\"".concat(cx, ",150 ").concat(cx + 450, ",").concat(cy, " ").concat(cx, ",930 ").concat(cx - 450, ",").concat(cy, "\" fill=\"#8E1B2B\" stroke=\"#E8C27A\" stroke-width=\"6\"/><polygon points=\"").concat(cx, ",200 ").concat(cx + 395, ",").concat(cy, " ").concat(cx, ",880 ").concat(cx - 395, ",").concat(cy, "\" fill=\"#12204f\" stroke=\"#EADFC4\" stroke-width=\"4\"/><polygon points=\"").concat(cx, ",260 ").concat(cx + 330, ",").concat(cy, " ").concat(cx, ",820 ").concat(cx - 330, ",").concat(cy, "\" fill=\"#7A1420\" stroke=\"#E8C27A\" stroke-width=\"4\"/><circle cx=\"").concat(cx, "\" cy=\"").concat(cy, "\" r=\"232\" fill=\"#EADFC4\" stroke=\"#E8C27A\" stroke-width=\"8\"/><circle cx=\"").concat(cx, "\" cy=\"").concat(cy, "\" r=\"212\" fill=\"none\" stroke=\"#7A1420\" stroke-width=\"3\" stroke-dasharray=\"10 8\"/>");
    var corner = function corner(x, y, w, h, flipX, flipY) {
      return "<g transform=\"translate(".concat(x, ",").concat(y, ")\"><polygon points=\"").concat([[40, 0], [w - 40, 0], [w, 40], [w, h - 40], [w - 40, h], [40, h], [0, h - 40], [0, 40]].map(function (p) {
        return p.join(',');
      }).join(' '), "\" fill=\"#7A1420\" stroke=\"#E8C27A\" stroke-width=\"5\"/><polygon points=\"").concat([[52, 12], [w - 52, 12], [w - 12, 52], [w - 12, h - 52], [w - 52, h - 12], [52, h - 12], [12, h - 52], [12, 52]].map(function (p) {
        return p.join(',');
      }).join(' '), "\" fill=\"none\" stroke=\"#EADFC4\" stroke-width=\"2\"/></g>");
    };
    var apps = '';
    return "<svg width=\"1920\" height=\"1080\" viewBox=\"0 0 1920 1080\"><defs>".concat(dia, "</defs><rect x=\"0\" y=\"44\" width=\"1920\" height=\"992\" fill=\"#7A1420\"/><rect x=\"70\" y=\"100\" width=\"1780\" height=\"880\" fill=\"none\" stroke=\"url(#qx-dia)\" stroke-width=\"64\"/><rect x=\"118\" y=\"148\" width=\"1684\" height=\"784\" fill=\"none\" stroke=\"#EADFC4\" stroke-width=\"6\"/><rect x=\"132\" y=\"162\" width=\"1656\" height=\"756\" fill=\"none\" stroke=\"#E8C27A\" stroke-width=\"3\"/><rect x=\"146\" y=\"176\" width=\"1628\" height=\"728\" fill=\"url(#qx-dots)\"/>").concat(fr).concat(med).concat(corner(176, 196, 390, 300)).concat(corner(1354, 196, 390, 300)).concat(corner(176, 584, 390, 300)).concat(corner(1354, 584, 390, 300), "</svg>\n<div class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:").concat(cx - 210, "px;top:").concat(cy - 190, "px;width:420px;text-align:center;color:#5a0f1b;border-radius:50%\"><div style=\"font-family:'Reem Kufi';font-size:130px;line-height:1;direction:ltr;font-weight:700\">").concat(D.time, "</div><div style=\"font-size:30px;font-weight:800\">").concat(D.day, "</div><div style=\"font-size:24px\">").concat(A(D.greg), "</div><div style=\"font-size:24px;color:#8E1B2B;font-weight:800\">").concat(A(D.hijri), " \u0647\u0640</div></div>\n<div class=\"nxi q-pn\" data-a=\"w:pray\" style=\"left:1354px;top:196px;width:390px;height:300px\"><h5>\u0627\u0644\u0635\u0644\u0627\u0629 \xB7 ").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(D.left, "</h5>").concat($(D.prayers, function (p, i) {
      return "<div class=\"q-pr ".concat(i == D.next ? 'q-on' : '', "\">").concat(p[0], "<span>").concat(A(p[1]), "</span></div>");
    }), "</div>\n<div class=\"nxi q-pn\" data-a=\"w:match\" style=\"left:176px;top:196px;width:390px;height:300px\"><h5>").concat(D.live.comp, " \xB7 \u0645\u0628\u0627\u0634\u0631</h5><div style=\"display:flex;justify-content:space-around;align-items:center;text-align:center;font-size:25px;margin-top:20px\"><span>").concat(D.live.home, "</span><b style=\"font-family:'Reem Kufi';font-size:84px;color:#fff\">").concat(D.sc("-"), "</b><span>").concat(D.live.away, "</span></div><div style=\"text-align:center;font-size:21px;color:#E8C27A\">\u25CF ").concat(D.live.min, "</div></div>\n<div class=\"nxi q-pn\" data-a=\"w:news\" style=\"left:176px;top:584px;width:390px;height:300px\"><h5>\u0627\u0644\u0623\u062E\u0628\u0627\u0631</h5>").concat($(D.news.slice(0, 3), function (n) {
      return "<div style=\"font-size:20px;line-height:1.4;border-top:1px solid rgba(232,194,122,.4);padding:4px 0\">".concat(n[0], "</div>");
    }), "</div>\n<div class=\"nxi q-pn\" data-a=\"w:verse\" style=\"left:1354px;top:584px;width:390px;height:300px;text-align:center\"><h5>\u0622\u064A\u0629 \xB7 ").concat(D.temp, " ").concat(D.city, "</h5><div style=\"font-family:Amiri;font-size:36px;line-height:1.7;margin-top:6px\">").concat(D.vq, "</div></div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 36, 1.8), "</i>").concat(a[0]);
    }));
  };
  T.carousel = function (d) {
    var D = adapt(d);
    var gr = ['#7B61FF,#3D2FA0', '#FF5C8A,#A02350', '#35C2B9,#0E6E73', '#FFA630,#B35A00', '#4DA8FF,#1B4F9A', '#FF7A59,#A0361B', '#8E44AD,#4A235A', '#27AE60,#145A32', '#E84393,#8E1F5E'];
    var order = [5, 4, 3, 2, 1, 0, 8].map(function (i) {
      return i;
    });
    var focus = 3;
    var set = [1, 2, 3, 4, 5, 6, 7].map(function (n, j) {
      return {
        i: [6, 5, 4, 3, 2, 1, 0][j] % 9,
        off: j - 3
      };
    });
    var cards = RAIL("q-cov", "q-cd", D.apps, function (a, i) {
      return "".concat(AI(a, 150, 1.4), "<span>").concat(a[0], "</span>");
    }, 0, 1);
    return "<div class=\"q-fl\"></div>\n<div class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:70px;top:46px;font-weight:300;font-size:110px;line-height:1;direction:ltr\">".concat(D.time, "<span style=\"font-size:36px;font-weight:700;margin-left:12px\">").concat(D.ampm === 'م' ? 'PM' : 'AM', "</span></div>\n<div class=\"nxi\" data-a=\"w:wx\" style=\"position:absolute;right:70px;top:56px;text-align:right;font-size:30px;font-weight:700\">").concat(D.day, " \xB7 ").concat(A(D.greg), "<div style=\"font-size:24px;color:#ffd66b\">").concat(A(D.hijri), " \u0647\u0640 \xB7 ").concat(D.city, " ").concat(D.temp, " ").concat(D.wx, "</div></div>\n<div class=\"q-sc\">").concat(cards, "</div>\n<div style=\"position:absolute;left:0;right:0;top:780px;text-align:center\"><div style=\"font-size:26px;color:#aab\">\u0627\u0636\u063A\u0637 OK \u0644\u0644\u0641\u062A\u062D \xB7 \u2190 \u2192 \u0644\u0644\u062A\u0646\u0642\u0644</div></div>\n<div style=\"position:absolute;left:60px;right:60px;bottom:50px;display:flex;justify-content:center;gap:18px\"><div class=\"nxi q-chip\" data-a=\"w:pray\">").concat(ic('mosque', 28, 1.6), " ").concat(D.prayers[D.next][0], " ").concat(A(D.prayers[D.next][1]), " \xB7 \u0628\u0639\u062F ").concat(D.left, "</div><div class=\"nxi q-chip\" data-a=\"w:match\">").concat(ic('ball', 28, 1.6), " ").concat(D.live.home, " ").concat(D.sc("-"), " ").concat(D.live.away, " \u25CF ").concat(D.live.min, "</div><div class=\"nxi q-chip\" data-a=\"w:news\">").concat(ic('news', 28, 1.6), " ").concat(D.news[0][0].slice(0, 38), "\u2026</div><div class=\"nxi q-chip\" data-a=\"w:verse\">").concat(ic('book', 28, 1.6), " ").concat(D.verse.slice(0, 22), "\u2026</div></div>");
  };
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
  T.film = function (d) {
    var D = adapt(d);
    var gr = ["#e8458d,#a0194f", "#ff8a3d,#d84315", "#13b5a4,#0a6b62", "#6a3df0,#2c1a8c", "#4da8ff,#1b4f9a", "#f4c20d,#9a6b00", "#27ae60,#145a32", "#e84393,#8e1f5e", "#8e44ad,#4a235a"];
    var lead = "<svg class=\"nxi\" data-a=\"w:pray\" style=\"position:absolute;left:60px;top:40px\" width=\"420\" height=\"420\" viewBox=\"0 0 420 420\"><circle cx=\"210\" cy=\"210\" r=\"196\" fill=\"#e9dfc6\"/><circle cx=\"210\" cy=\"210\" r=\"196\" fill=\"none\" stroke=\"#111\" stroke-width=\"8\"/><circle cx=\"210\" cy=\"210\" r=\"150\" fill=\"none\" stroke=\"#111\" stroke-width=\"4\"/><line x1=\"210\" y1=\"14\" x2=\"210\" y2=\"406\" stroke=\"#111\" stroke-width=\"3\"/><line x1=\"14\" y1=\"210\" x2=\"406\" y2=\"210\" stroke=\"#111\" stroke-width=\"3\"/><path d=\"M210 210 L210 14 A196 196 0 0 1 380 112Z\" fill=\"rgba(0,0,0,.18)\"/><text x=\"210\" y=\"258\" text-anchor=\"middle\" font-size=\"150\" font-weight=\"900\" font-family=\"Cairo\" fill=\"#111\">".concat(D.leftShort.split(':')[1], "</text><text x=\"210\" y=\"330\" text-anchor=\"middle\" font-size=\"34\" font-weight=\"900\" font-family=\"Cairo\" fill=\"#111\">\u062F\u0642\u064A\u0642\u0629 \xB7 ").concat(D.prayers[4][0], "</text><text x=\"210\" y=\"106\" text-anchor=\"middle\" font-size=\"30\" font-weight=\"900\" font-family=\"Cairo\" fill=\"#111\">\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</text></svg>");
    return "".concat(lead, "\n<div class=\"nxi q-cl\" data-a=\"w:clock\"><div class=\"q-bar\"></div><div class=\"q-row\"><span>SCENE</span><b>").concat(D.day, "</b></div><div class=\"q-row\"><span>TAKE</span><b style=\"font-size:46px;font-family:Cairo;font-weight:900;direction:ltr\">").concat(D.time, "</b></div><div class=\"q-row\"><span>DATE</span><b>").concat(A(D.greg), "</b></div><div class=\"q-row\" style=\"border:0\"><span>").concat(D.city, "</span><b>").concat(D.temp, " ").concat(D.wx, "</b></div></div>\n<div class=\"nxi\" data-a=\"w:match\" style=\"position:absolute;left:560px;top:90px;width:520px\"><div style=\"display:inline-block;background:#E5322D;padding:2px 18px;font-weight:900;font-size:26px;border-radius:6px\">\u25CF \u0645\u0628\u0627\u0634\u0631 ").concat(D.live.min, "</div><div style=\"font-size:30px;font-weight:700;margin-top:10px\">").concat(D.live.comp, "</div><div style=\"display:flex;align-items:center;gap:26px;font-size:36px;font-weight:900\"><span>").concat(D.live.home, "</span><span style=\"font-size:130px;line-height:1;color:#ffd66b\">").concat(D.sc(":"), "</span><span>").concat(D.live.away, "</span></div><div style=\"font-size:26px;opacity:.85;margin-top:6px\">").concat(D.occ[0] ? D.occ[0][0] + " · " + D.occ[0][2] : "", "</div></div>\n").concat(RAIL("q-strip", "q-fr", D.apps, function (a, i) {
      return "".concat(AI(a, 68, 1.7)).concat(a[0]);
    }), "\n<div class=\"nxi q-sub\" data-a=\"w:news\">").concat(D.news[0][0], "<br><span>").concat(D.vq, "</span></div>");
  };
  T.cubes = function (d) {
    var D = adapt(d);
    return "".concat(RAIL("q-cb", "q-cube", D.apps, function (a, i) {
      return "<div class=\"q-cbx q-c".concat(i % 9, "\"><u></u><s></s><em>").concat(AI(a, 56, 1.8), "</em></div><b>").concat(a[0], "</b>");
    }), "\n<div class=\"nxi\" data-a=\"w:clock\" style=\"position:absolute;left:70px;top:36px;font-family:Teko;font-size:250px;font-weight:700;line-height:.9;color:#e8458d;text-shadow:8px 8px 0 #FFC857;direction:ltr\">").concat(D.time, "</div>\n<div style=\"position:absolute;left:80px;top:290px;width:430px;font-size:30px;line-height:1.35;font-weight:800\">").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 <span style=\"color:#6F5AE0\">").concat(A(D.hijri), " \u0647\u0640</span></div>\n<div class=\"nxi q-pl\" data-a=\"w:pray\" style=\"left:70px;top:370px;width:430px\"><h5>").concat(ic('mosque', 24, 2), " \u0627\u0644\u0635\u0644\u0627\u0629 \xB7 \u0628\u0639\u062F ").concat(D.left, "</h5>").concat($(D.prayers, function (p, i) {
      return "<div class=\"q-pr ".concat(i == D.next ? 'q-on' : '', "\">").concat(p[0], "<span>").concat(A(p[1]), "</span></div>");
    }), "</div>\n<div class=\"nxi q-pl\" data-a=\"w:match\" style=\"left:540px;top:60px;width:480px;background:#5CD6C8;color:#fff\"><h5 style=\"color:#fff\">").concat(D.live.comp, " \xB7 \u25CF ").concat(D.live.min, "</h5><div style=\"display:flex;justify-content:space-around;align-items:center;text-align:center;font-size:25px;font-weight:700\"><span>").concat(D.live.home, "</span><b style=\"font-size:78px;font-weight:800\">").concat(D.sc("-"), "</b><span>").concat(D.live.away, "</span></div></div>\n<div class=\"nxi q-pl\" data-a=\"w:news\" style=\"left:540px;top:380px;width:480px\"><h5>").concat(ic('news', 24, 2), " \u0627\u0644\u0623\u062E\u0628\u0627\u0631</h5>").concat($(D.news.slice(0, 2), function (n) {
      return "<div style=\"font-size:21px;line-height:1.5;padding:3px 0\">".concat(n[0], "</div>");
    }), "</div>\n<div class=\"nxi q-pl\" data-a=\"w:verse\" style=\"left:540px;top:700px;width:480px;background:#8E7BFF;color:#fff\"><div style=\"font-size:34px;line-height:1.6;font-weight:700\">").concat(D.vq, "</div></div>\n<div class=\"nxi q-pl\" data-a=\"w:wx\" style=\"left:70px;top:740px;width:430px;display:flex;gap:20px;align-items:center;color:#F0A93A\">").concat(ic('sun', 70, 1.8), "<div style=\"color:#2b2a4c\"><div style=\"font-family:Teko;font-size:70px;line-height:1;font-weight:700\">").concat(D.temp, "</div><div style=\"font-size:21px\">").concat(D.city, " \xB7 ").concat(D.wx, "</div></div></div>");
  };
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
  T.sahn = function (d) {
    var D = adapt(d);
    var st = '';
    var s = 7;
    var r = function r() {
      return (s = s * 16807 % 2147483647) / 2147483647;
    };
    for (var i = 0; i < 70; i++) st += "<circle cx=\"".concat(r() * 1920, "\" cy=\"").concat(r() * 420, "\" r=\"").concat(r() * 1.8 + .4, "\" fill=\"#fff\" opacity=\"").concat(.3 + r() * .6, "\"/>");
    var arch = function arch(x, y, w, h, f) {
      return "<path d=\"M".concat(x, " ").concat(y + h, " L").concat(x, " ").concat(y + w / 2, " Q").concat(x, " ").concat(y, " ").concat(x + w / 2, " ").concat(y - w * .35, " Q").concat(x + w, " ").concat(y, " ").concat(x + w, " ").concat(y + w / 2, " L").concat(x + w, " ").concat(y + h, "Z\" fill=\"").concat(f, "\"/>");
    };
    var mina = function mina(x, h) {
      return "<g><rect x=\"".concat(x - 18, "\" y=\"").concat(780 - h, "\" width=\"36\" height=\"").concat(h, "\" fill=\"#e8c27a\"/><rect x=\"").concat(x - 26, "\" y=\"").concat(780 - h + 60, "\" width=\"52\" height=\"14\" fill=\"#c99a4c\"/><rect x=\"").concat(x - 26, "\" y=\"").concat(780 - h + 150, "\" width=\"52\" height=\"14\" fill=\"#c99a4c\"/><path d=\"M").concat(x - 24, " ").concat(780 - h, " Q").concat(x, " ").concat(780 - h - 60, " ").concat(x + 24, " ").concat(780 - h, "Z\" fill=\"#1fb5a8\"/><rect x=\"").concat(x - 3, "\" y=\"").concat(780 - h - 110, "\" width=\"6\" height=\"56\" fill=\"#ffd66b\"/><circle cx=\"").concat(x, "\" cy=\"").concat(780 - h - 112, "\" r=\"7\" fill=\"#ffd66b\"/></g>");
    };
    var svg = "<svg class=\"q-ab dec\" style=\"left:0;top:0\" width=\"1920\" height=\"1080\" viewBox=\"0 0 1920 1080\">\n".concat(st, "<circle cx=\"1620\" cy=\"150\" r=\"64\" fill=\"#fbe9b0\"/><circle cx=\"1646\" cy=\"136\" r=\"58\" fill=\"#1d3170\"/>\n<ellipse cx=\"960\" cy=\"800\" rx=\"1100\" ry=\"60\" fill=\"#e8b36a\" opacity=\".5\"/>\n<rect x=\"260\" y=\"600\" width=\"1400\" height=\"200\" fill=\"#e8c27a\"/>\n<rect x=\"260\" y=\"600\" width=\"1400\" height=\"14\" fill=\"#c99a4c\"/>\n").concat(mina(300, 420)).concat(mina(1620, 420)).concat(mina(440, 330)).concat(mina(1480, 330), "\n<g><rect x=\"690\" y=\"380\" width=\"540\" height=\"420\" fill=\"#ecc886\"/>\n<ellipse cx=\"960\" cy=\"380\" rx=\"230\" ry=\"190\" fill=\"#f3c751\"/><path d=\"M730 380 Q960 80 1190 380Z\" fill=\"#f3c751\"/><path d=\"M820 300 Q960 150 1100 300\" stroke=\"#fff3c4\" stroke-width=\"10\" fill=\"none\" opacity=\".5\"/>\n<rect x=\"954\" y=\"70\" width=\"12\" height=\"90\" fill=\"#ffd66b\"/><circle cx=\"960\" cy=\"64\" r=\"12\" fill=\"#ffd66b\"/>\n<rect x=\"730\" y=\"378\" width=\"460\" height=\"22\" fill=\"#1fb5a8\"/></g>\n<g><rect x=\"800\" y=\"470\" width=\"320\" height=\"330\" fill=\"#14867f\"/>").concat(arch(830, 500, 260, 300, '#0b4f68')).concat(arch(860, 540, 200, 260, '#071d33'), "</g>\n<rect x=\"260\" y=\"800\" width=\"1400\" height=\"280\" fill=\"#1a6e86\"/>\n<g opacity=\".5\">").concat(Array.from({
      length: 12
    }, function (_, i) {
      return "<rect x=\"".concat(700 + i * 40, "\" y=\"").concat(840 + i * 8, "\" width=\"").concat(220 - i * 10, "\" height=\"6\" rx=\"3\" fill=\"#ffe9a8\"/>");
    }).join(''), "</g>\n<rect x=\"0\" y=\"800\" width=\"260\" height=\"280\" fill=\"#143a52\"/><rect x=\"1660\" y=\"800\" width=\"260\" height=\"280\" fill=\"#143a52\"/>\n<path d=\"M0 780 L260 780 L260 600 L0 640Z\" fill=\"#c99a4c\" opacity=\".0\"/></svg>");
    return "".concat(svg, "\n<div class=\"q-ab nxi\" data-a=\"w:clock\" style=\"left:70px;top:46px;font-size:150px;line-height:1;font-weight:800;direction:ltr;text-shadow:0 8px 30px rgba(0,0,0,.5)\">").concat(D.time, "</div>\n<div class=\"q-ab\" style=\"left:78px;top:210px;font-size:30px;font-weight:500\">").concat(D.day, " \xB7 ").concat(A(D.greg), "<br><span style=\"color:#ffd66b;font-weight:800\">").concat(A(D.hijri), " \u0647\u0640</span></div>\n<div class=\"q-ab nxi\" data-a=\"w:verse\" style=\"right:70px;top:50px;width:520px;text-align:center;font-family:Amiri;font-size:40px;line-height:1.8;text-shadow:0 4px 18px rgba(0,0,0,.6)\">").concat(D.vq, "<div style=\"font-size:22px;font-family:Cairo;opacity:.8\">").concat(D.verseRef, "</div></div>\n<div class=\"q-pr\" style=\"left:960px;top:690px;transform:translateX(-50%);width:220px;display:none\"></div>\n").concat(D.prayers.map(function (p, i) {
      var on = i == D.next;
      var x = [330, 520, 720, 1190, 1420, 1610][i] || 0;
      return "<div class=\"nxi q-pr ".concat(on ? 'q-on' : '', "\" data-a=\"w:pray").concat(i, "\" style=\"left:").concat(x - 60, "px;top:").concat(on ? 470 : 560 + i % 2 * 20, "px;min-width:130px\">").concat(p[0], "<small>").concat(A(p[1]), "</small></div>");
    }).join(''), "\n<div class=\"q-ab\" style=\"left:960px;top:620px;transform:translateX(-50%);text-align:center;font-size:28px;font-weight:800;color:#12304a;display:none\"></div>\n<div class=\"q-ab\" style=\"left:960px;top:830px;transform:translateX(-50%);text-align:center;font-size:30px;font-weight:800;text-shadow:0 2px 10px #000\">").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(D.left, "</div>\n<div class=\"q-ab nxi\" data-a=\"w:match\" style=\"left:70px;top:840px;font-size:26px;font-weight:800;background:rgba(8,40,60,.7);padding:10px 22px;border-radius:18px;border:2px solid rgba(255,214,120,.5)\">\u25CF ").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</div>\n<div class=\"q-ab nxi\" data-a=\"w:news\" style=\"left:70px;top:920px;font-size:22px;width:560px;line-height:1.6;opacity:.9;text-shadow:0 2px 8px #000\">").concat(D.news[0][0], "</div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 40, 1.7), "</i>").concat(a[0]);
    }));
  };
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
  T.astro = function (d) {
    var D = adapt(d);
    var s = 11;
    var r = function r() {
      return (s = s * 16807 % 2147483647) / 2147483647;
    };
    var st = '';
    for (var i = 0; i < 120; i++) st += "<circle cx=\"".concat(r() * 1920, "\" cy=\"").concat(r() * 1080, "\" r=\"").concat(r() * 1.6 + .3, "\" fill=\"#fff\" opacity=\"").concat(.2 + r() * .6, "\"/>");
    var C = [640, 540],
      R = 430;
    var ring = '',
      ticks = '',
      names = '';
    for (var h = 0; h < 24; h++) {
      var a = h / 24 * 2 * Math.PI - Math.PI / 2;
      var x1 = C[0] + Math.cos(a) * (R - 30),
        y1 = C[1] + Math.sin(a) * (R - 30),
        x2 = C[0] + Math.cos(a) * (R - (h % 6 == 0 ? 64 : 46)),
        y2 = C[1] + Math.sin(a) * (R - (h % 6 == 0 ? 64 : 46));
      ticks += "<line x1=\"".concat(x1, "\" y1=\"").concat(y1, "\" x2=\"").concat(x2, "\" y2=\"").concat(y2, "\" stroke=\"#2b1b04\" stroke-width=\"").concat(h % 6 == 0 ? 5 : 3, "\"/>");
      if (h % 3 == 0) {
        var tx = C[0] + Math.cos(a) * (R - 92),
          ty = C[1] + Math.sin(a) * (R - 92);
        names += "<text x=\"".concat(tx, "\" y=\"").concat(ty + 9, "\" text-anchor=\"middle\" font-family=\"Cairo\" font-weight=\"800\" font-size=\"26\" fill=\"#2b1b04\">").concat(A(String(h)), "</text>");
      }
    }
    for (var m = 0; m < 96; m++) {
      var _a = m / 96 * 2 * Math.PI;
      ticks += "<line x1=\"".concat(C[0] + Math.cos(_a) * (R - 30), "\" y1=\"").concat(C[1] + Math.sin(_a) * (R - 30), "\" x2=\"").concat(C[0] + Math.cos(_a) * (R - 38), "\" y2=\"").concat(C[1] + Math.sin(_a) * (R - 38), "\" stroke=\"#2b1b04\" stroke-width=\"1.5\"/>");
    }
    var pm = '';
    D.prayers.forEach(function (p, i) {
      var mins = p[2];
      var a = mins / 1440 * 2 * Math.PI - Math.PI / 2;
      var on = i == D.next;
      var rr = R + 34;
      var x = C[0] + Math.cos(a) * (R + 10),
        y = C[1] + Math.sin(a) * (R + 10);
      pm += "<circle cx=\"".concat(x, "\" cy=\"").concat(y, "\" r=\"").concat(on ? 20 : 12, "\" fill=\"").concat(on ? '#fff3c4' : '#2b1b04', "\" stroke=\"#d9b25a\" stroke-width=\"4\"/>");
    });
    var an = D.nowMin / 1440 * 2 * Math.PI - Math.PI / 2;
    var ali = "<g><line x1=\"".concat(C[0] - Math.cos(an) * R * .95, "\" y1=\"").concat(C[1] - Math.sin(an) * R * .95, "\" x2=\"").concat(C[0] + Math.cos(an) * (R + 6), "\" y2=\"").concat(C[1] + Math.sin(an) * (R + 6), "\" stroke=\"#fff3c4\" stroke-width=\"10\" stroke-linecap=\"round\"/><circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"26\" fill=\"#fff3c4\" stroke=\"#8c6420\" stroke-width=\"6\"/></g>");
    var svg = "<svg class=\"q-ab\" style=\"left:0;top:0\" width=\"1920\" height=\"1080\">".concat(st, "\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R + 60, "\" fill=\"#6f4d16\" opacity=\".6\"/>\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R + 44, "\" fill=\"url(#qx-br)\" stroke=\"#fff3c4\" stroke-width=\"3\"/><defs><radialGradient id=\"qx-br\" cx=\".35\" cy=\".3\"><stop offset=\"0\" stop-color=\"#f4d98a\"/><stop offset=\".6\" stop-color=\"#cfa447\"/><stop offset=\"1\" stop-color=\"#8c6420\"/></radialGradient></defs>\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R, "\" fill=\"#e7c86f\" stroke=\"#2b1b04\" stroke-width=\"6\"/>\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R - 110, "\" fill=\"none\" stroke=\"#2b1b04\" stroke-width=\"2\" stroke-dasharray=\"6 8\"/>\n<circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1], "\" r=\"").concat(R - 190, "\" fill=\"none\" stroke=\"#2b1b04\" stroke-width=\"3\"/>\n<g stroke=\"#2b1b04\" stroke-width=\"2\" fill=\"none\" opacity=\".7\"><line x1=\"").concat(C[0] - R + 40, "\" y1=\"").concat(C[1], "\" x2=\"").concat(C[0] + R - 40, "\" y2=\"").concat(C[1], "\"/><line x1=\"").concat(C[0], "\" y1=\"").concat(C[1] - R + 40, "\" x2=\"").concat(C[0], "\" y2=\"").concat(C[1] + R - 40, "\"/><ellipse cx=\"").concat(C[0], "\" cy=\"").concat(C[1] + 40, "\" rx=\"").concat(R - 200, "\" ry=\"").concat(R - 250, "\"/></g>\n").concat(ticks).concat(names).concat(pm).concat(ali, "\n<path d=\"M").concat(C[0] - 40, " ").concat(C[1] - R - 60, " a40 40 0 1 1 80 0\" fill=\"none\" stroke=\"#d9b25a\" stroke-width=\"14\"/><circle cx=\"").concat(C[0], "\" cy=\"").concat(C[1] - R - 110, "\" r=\"22\" fill=\"none\" stroke=\"#d9b25a\" stroke-width=\"12\"/></svg>");
    var nx = D.prayers[D.next];
    return "".concat(svg, "\n<div class=\"q-ab\" style=\"left:").concat(C[0] - 170, "px;top:").concat(C[1] + 80, "px;width:340px;text-align:center;color:#2b1b04;font-weight:800\"><div style=\"font-size:24px\">\u0627\u0644\u0635\u0644\u0627\u0629 \u0627\u0644\u0642\u0627\u062F\u0645\u0629</div><div style=\"font-size:64px;line-height:1.05\">").concat(nx[0], "</div><div style=\"font-size:30px\">\u0628\u0639\u062F ").concat(D.left, "</div></div>\n<div class=\"q-ab\" style=\"left:").concat(C[0] - 170, "px;top:").concat(C[1] - 190, "px;width:340px;text-align:center;color:#2b1b04;font-weight:800;font-family:Teko;font-size:150px;line-height:1;direction:ltr;font-weight:500\">").concat(D.time, "</div>\n<div class=\"nxi q-br\" data-a=\"w:clock\" style=\"right:70px;top:60px;width:560px\"><div style=\"font-size:26px\">").concat(D.day, " \xB7 ").concat(A(D.greg), "</div><div style=\"font-size:40px\">").concat(A(D.hijri), " \u0647\u0640</div></div>\n<div class=\"nxi q-br\" data-a=\"w:verse\" style=\"right:70px;top:230px;width:560px;font-family:Amiri;font-size:34px;line-height:1.8;font-weight:700\">").concat(D.vq, "</div>\n<div class=\"nxi q-br\" data-a=\"w:pray\" style=\"right:70px;top:430px;width:560px;font-size:22px;line-height:1.7\">").concat(D.prayers.map(function (p, i) {
      return "<div style=\"display:flex;justify-content:space-between;".concat(i == D.next ? 'background:#fff3c4;border-radius:8px;padding:0 10px' : '', "\"><span>").concat(p[0], "</span><span>").concat(A(p[1]), "</span></div>");
    }).join(''), "</div>\n<div class=\"nxi q-br\" data-a=\"w:match\" style=\"right:70px;top:680px;width:560px;font-size:22px\"><div>\u25CF ").concat(D.live.comp, " \xB7 ").concat(D.live.min, "</div><div style=\"font-size:30px\">").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</div></div>\n<div class=\"q-ab\" style=\"left:1210px;top:620px;display:none\"></div>\n\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 36, 1.8), "</i>").concat(a[0]);
    }), "\n");
  };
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
  T.malwiya = function (d) {
    var D = adapt(d);
    var s = 5;
    var r = function r() {
      return (s = s * 16807 % 2147483647) / 2147483647;
    };
    var st = '';
    for (var i = 0; i < 60; i++) st += "<circle cx=\"".concat(r() * 1920, "\" cy=\"").concat(r() * 380, "\" r=\"").concat(r() * 1.6 + .3, "\" fill=\"#fff\" opacity=\"").concat(.3 + r() * .6, "\"/>");
    var X = 640,
      tp = 150,
      base = 980;
    var tiers = '';
    var n = 5;
    for (var k = 0; k < n; k++) {
      var h = (base - tp - 120) / n;
      var y = base - (k + 1) * h;
      var w = 300 - k * 44;
      tiers += "<rect x=\"".concat(X - w / 2, "\" y=\"").concat(y, "\" width=\"").concat(w, "\" height=\"").concat(h, "\" fill=\"#e3b97a\"/>");
      for (var j = 0; j < 7; j++) {
        var yy = y + h - (j + 1) * h / 8;
        tiers += "<path d=\"M".concat(X - w / 2, " ").concat(yy + 8, " L").concat(X + w / 2, " ").concat(yy - 8, "\" stroke=\"#b8894a\" stroke-width=\"6\" opacity=\".75\"/>");
      }
      ;
      tiers += "<rect x=\"".concat(X - w / 2 - 8, "\" y=\"").concat(y - 8, "\" width=\"").concat(w + 16, "\" height=\"14\" fill=\"#c99a4c\"/>");
    }
    var tower = "<svg class=\"q-ab dec\" style=\"left:0;top:0\" width=\"1920\" height=\"1080\">".concat(st, "\n<circle cx=\"1530\" cy=\"170\" r=\"70\" fill=\"#fbe9b0\" opacity=\".95\"/><circle cx=\"1560\" cy=\"154\" r=\"64\" fill=\"#5b4a8c\"/>\n<path d=\"M0 960 Q300 900 640 940 T1300 930 T1920 950 L1920 1080 L0 1080Z\" fill=\"#6b3f3a\"/>\n<path d=\"M0 1010 Q400 970 900 1000 T1920 1000 L1920 1080 L0 1080Z\" fill=\"#4a2a2f\"/>\n<ellipse cx=\"").concat(X, "\" cy=\"").concat(base, "\" rx=\"260\" ry=\"26\" fill=\"#c99a4c\"/>\n<rect x=\"").concat(X - 220, "\" y=\"").concat(base - 100, "\" width=\"440\" height=\"100\" fill=\"#d9ac6a\"/><rect x=\"").concat(X - 220, "\" y=\"").concat(base - 100, "\" width=\"440\" height=\"10\" fill=\"#b8894a\"/>\n").concat(tiers, "\n<path d=\"M").concat(X - 44, " ").concat(tp + 40, " Q").concat(X, " ").concat(tp - 40, " ").concat(X + 44, " ").concat(tp + 40, "Z\" fill=\"#1fb5a8\"/><rect x=\"").concat(X - 3, "\" y=\"").concat(tp - 70, "\" width=\"6\" height=\"60\" fill=\"#ffd66b\"/><circle cx=\"").concat(X, "\" cy=\"").concat(tp - 74, "\" r=\"9\" fill=\"#ffd66b\"/>\n<line x1=\"").concat(X + 170, "\" y1=\"0\" x2=\"").concat(X + 170, "\" y2=\"0\"/></svg>");
    var ys = [780, 670, 560, 450, 340, 230].reverse();
    var tags = D.prayers.map(function (p, i) {
      var y = ys[i];
      var on = i == D.next;
      var left = i % 2 == 0;
      return "<div class=\"nxi q-tag ".concat(on ? 'q-on' : '', "\" data-a=\"w:pray").concat(i, "\" style=\"left:").concat(X + (on ? 190 : 170), "px;top:").concat(y, "px\">").concat(p[0], " ").concat(A(p[1]), "</div><div class=\"q-ab\" style=\"left:").concat(X + 110, "px;top:").concat(y + (on ? 24 : 22), "px;width:").concat(on ? 80 : 60, "px;height:3px;background:#e9c26a\"></div>");
    }).join('');
    return "".concat(tower).concat(tags, "\n<div class=\"q-ab nxi\" data-a=\"w:clock\" style=\"right:90px;top:50px;font-family:Teko;font-size:230px;line-height:1;direction:ltr;font-weight:500;text-shadow:0 6px 30px rgba(0,0,0,.4)\">").concat(D.time, "</div>\n<div class=\"q-ab\" style=\"right:100px;top:270px;font-size:30px;font-weight:500;width:900px;direction:rtl;text-align:right;white-space:nowrap\">").concat(D.day, " \xB7 ").concat(A(D.greg), " \xB7 <span style=\"color:#ffd66b;font-weight:800\">").concat(A(D.hijri), " \u0647\u0640</span></div>\n<div class=\"nxi q-card\" data-a=\"w:verse\" style=\"right:90px;top:340px;width:760px;font-family:Amiri;font-size:40px;line-height:1.8;text-align:center\">").concat(D.vq, "</div>\n<div class=\"nxi q-card\" data-a=\"w:match\" style=\"right:90px;top:560px;width:370px;font-size:22px;line-height:1.7\"><b>").concat(D.live.comp, "</b><br><span style=\"font-size:27px;font-weight:800\">").concat(D.live.home, " ").concat(D.sc("–"), " ").concat(D.live.away, "</span></div>\n<div class=\"nxi q-card\" data-a=\"w:news\" style=\"right:480px;top:560px;width:370px;font-size:22px;line-height:1.6\">").concat(D.news[0][0], "</div>\n").concat(RAIL("q-aps", "q-ap", D.apps, function (a, i) {
      return "<i>".concat(AI(a, 34, 1.8), "</i>").concat(a[0]);
    }, 1), "\n<div class=\"q-ab\" style=\"left:90px;top:60px;font-size:28px;font-weight:800;background:rgba(15,20,50,.55);padding:8px 24px;border-radius:30px;border:2px solid rgba(233,194,106,.5)\">").concat(D.prayers[D.next][0], " \u0628\u0639\u062F ").concat(D.left, "</div>");
  };
  NX.reg({
    list: LIST,
    vars: VARS,
    T: T
  });
})();