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
    if (!nw.length) nw = [['الأخبار تطلع هنا أول ما يتصل الإنترنت', '', '']];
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
  var PP = 'p3/';
  var SK = [];
  function W(kind, st, inner, cls) {
    return F('w:' + kind, 'q3w ' + (cls || ''), inner, ' style="' + st + '"');
  }
  function GL(kind, st, inner, cls) {
    return W(kind, st, inner, 'q3g ' + (cls || ''));
  }
  function DK(kind, st, inner, cls) {
    return W(kind, st, inner, 'q3g q3dk ' + (cls || ''));
  }
  function clk(D, sz, extra) {
    return '<div class="q3tm" style="font-size:' + sz + 'px">' + D.time + '</div><div class="q3dt" style="font-size:' + Math.round(sz / 6) + 'px">' + D.day + ' · ' + A(D.greg) + '</div><div class="q3hj" style="font-size:' + Math.round(sz / 7.5) + 'px">' + A(D.hijri) + ' هـ</div>' + (extra || '');
  }
  function prs(D, sz) {
    return D.prayers.map(function (p, i) {
      return '<div class="q3pr' + (i === D.next ? ' on' : '') + '" style="font-size:' + sz + 'px"><span>' + p[0] + '</span><b>' + A(p[1]) + '</b></div>';
    }).join('');
  }
  function nxt(D, sz) {
    var p = D.prayers[D.next] || D.prayers[0];
    return '<div class="q3lb">الصلاة القادمة</div><div class="q3nm" style="font-size:' + sz + 'px">' + p[0] + '</div><div class="q3nt" style="font-size:' + Math.round(sz * 1.4) + 'px">' + A(p[1]) + '</div><div class="q3lb">بعد ' + D.left + '</div>';
  }
  function mbox(D, sz) {
    var L = D.live;
    return '<div class="q3lb">' + esc(L.comp || 'المباريات') + (L.min ? ' · ' + esc(A(L.min)) : '') + '</div><div class="q3mt" style="font-size:' + sz + 'px"><span>' + esc(L.home || '—') + '</span><b>' + D.sc('-') + '</b><span>' + esc(L.away || '—') + '</span></div>';
  }
  function nbox(D, n, sz) {
    return '<div class="q3lb">آخر الأخبار</div>' + D.news.slice(0, n).map(function (x) {
      return '<div class="q3nw" style="font-size:' + sz + 'px">' + esc(x[0]) + '</div>';
    }).join('');
  }
  function vbox(D, sz) {
    return '<div class="q3vs" style="font-size:' + sz + 'px">' + D.vq + '</div><div class="q3lb">' + esc(D.verseRef) + '</div>';
  }
  function wbox(D) {
    return ic('sun', 34, 1.5) + ' <b class="q3wt">' + D.temp + '</b> ' + esc(D.city) + ' · ' + esc(D.wx);
  }
  function apps(D, st, mode) {
    return '<div class="q3ap ' + (mode || '') + '" style="' + st + '">' + RAIL('q3tr', 'q3t', D.apps, function (a) {
      return '<i>' + AI(a, 28, 1.6) + '</i><span>' + esc(a[0]) + '</span>';
    }) + '</div>';
  }
  function crest(k, st) {
    return '<img class="q3cr ' + k + '" src="' + PP + 'c_' + k + '.png" alt="" style="' + st + '">';
  }
  function wrap(s, inner) {
    return '<div class="q3s" style="--q:' + s.q + ';--k:' + (s.k || '#fff') + ';--g:' + (s.g || 'rgba(10,14,24,.55)') + '">' + inner + '</div>';
  }
  function artPhoto(file, ov) {
    return '<div class="q3a" style="background-image:url(' + PP + file + ')"></div><div class="q3a" style="background:' + ov + '"></div>';
  }
  function hx(c, a) {
    c = c.replace('#', '');
    var n = parseInt(c, 16);
    return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  var NAT = function NAT(s) {
    return s;
  };
  function add(id, name, desc, kind, vars, art, tpl, extra) {
    SK.push({
      id: id,
      name: name,
      desc: desc,
      kind: kind,
      vars: vars,
      art: art,
      tpl: tpl,
      extra: extra
    });
  }
  function V(bg, ink, acc, acc2, dark, font, head) {
    return {
      bg: bg,
      panel: dark ? 'rgba(10,14,24,.6)' : 'rgba(255,255,255,.7)',
      ink: ink,
      ink2: ink + 'b3',
      acc: acc,
      acc2: acc2 || acc,
      line: acc + '66',
      font: font || "'Cairo',sans-serif",
      head: head || "'Cairo',sans-serif",
      r: '26px',
      dark: dark
    };
  }
  add('sh_hus', 'العتبة الحسينية', 'صحن الحضرة الحسينية بصورة حقيقية ومواقيت كربلاء', 'f3', V('#05070d', '#ffffff', '#ffd98a', '#e8c26a', 1, "'Cairo',sans-serif", "'Amiri',serif"), artPhoto('s_hus.jpg', 'linear-gradient(90deg,rgba(5,7,13,.86),rgba(5,7,13,.1) 55%,rgba(5,7,13,.55))'), function (D, s) {
    return wrap(s, W('clock', 'right:90px;top:60px;text-align:right', clk(D, 190)) + DK('pray', 'left:70px;top:80px;width:430px;padding:26px 30px', '<div class="q3hd">مواقيت الصلاة · كربلاء</div>' + prs(D, 27) + '<div class="q3lb" style="margin-top:12px">' + D.prayers[D.next][0] + ' بعد ' + D.left + '</div>') + W('verse', 'left:70px;right:70px;top:760px;text-align:center', '<div class="q3vs" style="font-size:46px;text-shadow:0 4px 24px rgba(0,0,0,.7)">' + D.vq + '</div>') + apps(D, 'left:70px;right:70px;top:930px;height:120px'));
  });
  add('sh_abb', 'العتبة العباسية', 'قبة العباس وأقواس الذهب بصورة حقيقية', 'f3', V('#10151f', '#ffffff', '#e0b559', '#ffd98a', 1, "'Cairo',sans-serif", "'Amiri',serif"), '<div class="q3a" style="background:radial-gradient(ellipse at 50% 30%,#2b3a55,#0a0e16 75%)"></div><div class="q3arch" style="background-image:url(' + PP + 's_abb.jpg)"></div>', function (D, s) {
    return wrap(s, W('clock', 'left:70px;top:60px', clk(D, 170)) + DK('pray', 'left:70px;top:400px;width:470px;padding:24px 26px', '<div class="q3hd">مواقيت الصلاة</div>' + prs(D, 24)) + DK('verse', 'right:70px;top:80px;width:540px;padding:28px 36px;text-align:center', vbox(D, 36)) + DK('occ', 'right:70px;top:440px;width:540px;padding:24px 34px', '<div class="q3lb">المناسبة القادمة</div><div class="q3nw" style="font-size:26px">' + esc((D.occ[0] || ['', '', ''])[0]) + '</div><div class="q3lb">' + esc((D.occ[0] || ['', '', ''])[1]) + ' · ' + esc((D.occ[0] || ['', '', ''])[2]) + '</div>') + apps(D, 'left:70px;right:70px;top:940px;height:110px'));
  });
  add('sh_naj', 'العتبة العلوية', 'صحن أمير المؤمنين في النجف بصورة حقيقية', 'f3', V('#0b1220', '#ffffff', '#e8c26a', '#ffd98a', 1, "'Cairo',sans-serif", "'Amiri',serif"), artPhoto('s_naj.jpg', 'linear-gradient(rgba(8,12,22,.7),rgba(8,12,22,.05) 40%,rgba(8,12,22,.7))'), function (D, s) {
    return wrap(s, W('clock', 'right:90px;top:60px;text-align:right', clk(D, 200)) + W('verse', 'left:90px;top:80px;width:760px', '<div class="q3vs" style="font-size:50px;text-shadow:0 4px 24px rgba(0,0,0,.7)">' + D.vq + '</div><div class="q3lb">' + esc(D.verseRef) + '</div>') + DK('pray', 'left:70px;right:70px;top:740px;padding:14px 26px;display:flex;justify-content:space-between', D.prayers.map(function (p, i) {
      return '<div class="q3pb' + (i === D.next ? ' on' : '') + '"><div>' + p[0] + '</div><b>' + A(p[1]) + '</b></div>';
    }).join('')) + apps(D, 'left:70px;right:70px;top:930px;height:120px'));
  });
  add('sh_kad', 'العتبة الكاظمية', 'الكاظمين ليلاً بصورة حقيقية مع حلقات المعلومات', 'f3', V('#050912', '#ffffff', '#ffd98a', '#e8c26a', 1, "'Cairo',sans-serif", "'Amiri',serif"), artPhoto('s_kad.jpg', 'radial-gradient(ellipse at 50% 40%,transparent 30%,rgba(3,6,14,.78))'), function (D, s) {
    return wrap(s, W('clock', 'left:90px;top:80px;width:440px;height:440px', clk(D, 130), 'q3orb') + W('pray', 'right:90px;top:70px;width:520px;height:520px', nxt(D, 80), 'q3orb') + DK('verse', 'left:90px;top:640px;width:760px;padding:26px 40px;text-align:center;border-radius:60px', '<div class="q3vs" style="font-size:40px">' + D.vq + '</div>') + W('wx', 'right:90px;top:640px;width:300px;height:300px', ic('sun', 44, 1.4) + '<b style="font:500 70px/1 Teko">' + D.temp + '</b><span>' + esc(D.city) + '</span>', 'q3orb') + apps(D, 'left:70px;right:70px;top:960px;height:100px'));
  });
  add('sh_ask', 'العسكريان (سامراء)', 'مرقد الإمامين العسكريين بصورة حقيقية', 'f3', V('#0b0f18', '#ffffff', '#e8c26a', '#ffd98a', 1, "'Cairo',sans-serif", "'Amiri',serif"), '<div class="q3a" style="background:#0b0f18"></div><div class="q3a" style="clip-path:polygon(0 0,100% 0,78% 100%,0 100%);right:620px;background:url(' + PP + 's_ask.jpg) center/cover"></div>', function (D, s) {
    return wrap(s, W('clock', 'left:80px;top:40px', clk(D, 150)) + DK('verse', 'left:80px;top:640px;width:620px;padding:24px 34px;text-align:center', vbox(D, 36)) + W('pray', 'right:80px;top:70px;width:520px', '<div class="q3hd">مواقيت الصلاة · سامراء</div>' + D.prayers.map(function (p, i) {
      return '<div class="q3pc' + (i === D.next ? ' on' : '') + '"><span>' + p[0] + '</span><b>' + A(p[1]) + '</b></div>';
    }).join('')) + apps(D, 'left:80px;right:80px;top:940px;height:110px'));
  });
  var CLUBS = [['tot', 'توتنهام هوتسبير', '#13204f', '#2d4ea8', '#cfe0ff', 'A', 'AUDERE EST FACERE'], ['liv', 'ليفربول', '#7b0a1a', '#d3122c', '#ffd84a', 'B', 'لن تسير وحدك'], ['mci', 'مانشستر سيتي', '#0e2347', '#6cabdd', '#e8f4ff', 'C', 'SUPERBIA IN PROELIO'], ['mun', 'مانشستر يونايتد', '#3b0710', '#da291c', '#fbe122', 'D', 'مسرح الأحلام'], ['che', 'تشيلسي', '#031b46', '#0a56c4', '#e1b84a', 'E', 'الأزرق هو اللون'], ['ars', 'أرسنال', '#3c0508', '#ef0107', '#e8d6a8', 'F', 'VICTORIA CONCORDIA CRESCIT'], ['rma', 'ريال مدريد', '#14284d', '#febe10', '#ffffff', 'G', 'هلا مدريد'], ['fcb', 'برشلونة', '#13214f', '#a50044', '#edbb00', 'D', 'أكثر من مجرد نادي'], ['psg', 'باريس سان جيرمان', '#07163a', '#da291c', '#dfe9ff', 'C', 'ICI C’EST PARIS'], ['bay', 'بايرن ميونخ', '#4a0613', '#dc052d', '#8cc8ff', 'A', 'MIA SAN MIA'], ['mil', 'ميلان', '#120305', '#fb090b', '#ffffff', 'E', 'ROSSONERI'], ['int', 'إنتر ميلان', '#04122e', '#0068a8', '#ffd200', 'F', 'نيراتزوري'], ['juv', 'يوفنتوس', '#0a0a0c', '#4a4a52', '#ffffff', 'G', 'FINO ALLA FINE'], ['rom', 'روما', '#3a0a14', '#a8283c', '#f0bc42', 'B', 'ROMA CAPUT MUNDI']];
  function clubArt(c, pitch) {
    if (pitch) return '<div class="q3a" style="background:radial-gradient(ellipse at 50% 45%,#2f8a3f,#0d3a1f 78%)"></div><svg class="q3a" viewBox="0 0 1920 1080" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="5"><rect x="90" y="70" width="1740" height="940"/><line x1="960" y1="70" x2="960" y2="1010"/><circle cx="960" cy="540" r="190"/><rect x="90" y="300" width="300" height="480"/><rect x="1530" y="300" width="300" height="480"/></svg><div class="q3a" style="background:' + hx(c[2], .3) + '"></div>';
    return artPhoto('st_' + (c[0] === 'int' ? 'mil' : c[0]) + '.jpg', 'linear-gradient(180deg,' + hx(c[2], .82) + ',' + hx(c[2], .38) + ' 40%,' + hx(c[2], .88) + ')') + '<div class="q3a" style="background:radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(0,0,0,.55))"></div>';
  }
  var CL = {
    A: function A(D, c, s) {
      return wrap(s, crest(c[0], 'left:50%;top:40px;margin-left:-60px;width:120px;height:120px') + W('clock', 'left:70px;top:60px', clk(D, 150)) + GL('match', 'left:520px;right:520px;top:190px;padding:20px 40px;text-align:center', mbox(D, 40) + '<div class="q3lb" style="font-size:24px;margin-top:6px">' + esc(c[1]) + '</div>') + DK('pray', 'right:70px;top:190px;width:420px;padding:22px 26px', '<div class="q3hd">الصلاة</div>' + prs(D, 22)) + DK('news', 'left:70px;top:640px;width:700px;padding:20px 28px', nbox(D, 2, 24)) + apps(D, 'left:70px;right:70px;top:930px;height:120px', 'glass') + '<div class="q3sl">' + esc(c[6]) + '</div>');
    },
    B: function B(D, c, s) {
      return wrap(s, '<div class="q3dg" style="background:linear-gradient(105deg,' + c[3] + ' 0 70%,transparent 70.2%)"></div>' + crest(c[0], 'left:-120px;top:300px;width:760px;height:760px;opacity:.22') + W('clock', 'right:90px;top:60px;text-align:right', clk(D, 200)) + crest(c[0], 'left:90px;top:640px;width:200px;height:200px') + '<div class="q3big" style="left:320px;top:690px">' + esc(c[1]) + '</div>' + GL('pray', 'left:80px;top:130px;width:520px;padding:18px 28px', '<div class="q3hd">مواقيت الصلاة</div>' + prs(D, 24)) + GL('match', 'right:90px;top:560px;width:760px;padding:22px 30px;text-align:center', mbox(D, 36)) + W('news', 'right:90px;top:760px;width:760px', nbox(D, 2, 24), 'q3tl') + apps(D, 'left:70px;right:70px;top:950px;height:110px'));
    },
    C: function C(D, c, s) {
      return wrap(s, W('clock', 'left:760px;top:350px;width:400px;height:400px', crest(c[0], 'position:static;width:110px;height:110px') + '<div class="q3tm" style="font-size:96px">' + D.time + '</div><div class="q3dt" style="font-size:20px">' + D.day + ' · ' + A(D.greg) + '</div>', 'q3orb') + '<div class="q3big" style="left:140px;top:96px;font-size:56px">' + esc(c[1]) + '</div><div class="q3sl" style="left:140px;right:auto;top:176px;text-align:left">' + esc(c[6]) + '</div>' + DK('pray', 'left:120px;top:320px;width:330px;padding:16px 14px', '<div class="q3hd">الصلاة</div>' + prs(D, 20)) + DK('match', 'right:120px;top:320px;width:400px;padding:22px 20px;text-align:center', mbox(D, 24)) + apps(D, 'left:300px;right:300px;top:920px;height:110px'));
    },
    D: function D(_D, c, s) {
      return wrap(s, '<div class="q3mh" style="background:linear-gradient(' + c[3] + ',transparent)"></div><div class="q3big q3mast" style="top:36px">' + crest(c[0], 'position:static;width:170px;height:170px;vertical-align:middle') + ' ' + esc(c[1]) + '</div>' + W('clock', 'left:130px;top:230px', clk(_D, 110)) + DK('news', 'left:80px;top:560px;width:900px;padding:30px 44px', nbox(_D, 2, 34)) + DK('pray', 'right:80px;top:330px;width:420px;padding:22px 26px', '<div class="q3hd">مواقيت الصلاة</div>' + prs(_D, 22)) + DK('match', 'right:80px;top:760px;width:420px;padding:20px 26px;text-align:center;border:3px dashed rgba(255,255,255,.7)', mbox(_D, 26)) + apps(_D, 'left:80px;right:80px;top:950px;height:110px'));
    },
    E: function E(D, c, s) {
      return wrap(s, '<div class="q3disc" style="background:' + hx(c[2], .7) + ';border-color:' + c[4] + '"></div>' + crest(c[0], 'left:795px;top:210px;width:330px;height:330px') + W('clock', 'left:660px;top:570px;width:600px;text-align:center', clk(D, 130) + '<div class="q3big" style="position:static;font-size:44px">' + esc(c[1]) + '</div>') + GL('pray', 'left:70px;top:200px;width:420px;padding:22px 26px', '<div class="q3hd">الصلاة</div>' + prs(D, 22)) + GL('match', 'right:70px;top:200px;width:420px;padding:26px;text-align:center', mbox(D, 30)) + GL('news', 'right:70px;top:500px;width:420px;padding:22px 26px', nbox(D, 2, 22)) + apps(D, 'left:300px;right:300px;top:950px;height:100px'));
    },
    F: function F(D, c, s) {
      return wrap(s, '<div class="q3tab">' + RAIL('q3tr q3top', 'q3t q3pill', D.apps, function (a) {
        return AI(a, 22, 1.9) + '<span>' + esc(a[0]) + '</span>';
      }) + '</div>' + GL('pray', 'left:70px;top:150px;width:1000px;padding:30px 40px', '<div class="q3hd" style="font-size:44px">' + crest(c[0], 'position:static;width:64px;height:64px;vertical-align:middle') + ' ' + esc(c[1]) + '</div>' + prs(D, 32)) + GL('match', 'right:70px;top:150px;width:690px;padding:34px 40px;text-align:center', mbox(D, 36)) + GL('news', 'right:70px;top:560px;width:690px;padding:24px 36px', nbox(D, 2, 24)) + W('clock', 'left:70px;top:920px', '<div class="q3sl" style="position:static;text-align:left">' + esc(c[6]) + ' · ' + D.day + ' ' + D.time + '</div>'));
    },
    G: function G(D, c, s) {
      return wrap(s, '<div class="q3tk">' + '<div class="q3tkl"><div class="q3lb" style="color:' + c[3] + '">تذكرة · ' + esc(D.live.comp || 'المباريات') + '</div><div class="q3tkc">' + crest(c[0], 'position:static;width:150px;height:150px') + '<span>' + esc(c[1]) + '</span></div><div class="q3tkm">' + esc(D.live.home || '—') + ' <b>' + D.sc('-') + '</b> ' + esc(D.live.away || '—') + '</div></div><div class="q3tkr" style="background:linear-gradient(135deg,' + c[3] + ',' + c[2] + ')">' + clk(D, 110) + '</div></div>' + GL('pray', 'left:60px;top:70px;width:400px;padding:20px 22px', '<div class="q3hd">الصلاة</div>' + prs(D, 21)) + GL('news', 'right:60px;top:70px;width:400px;padding:22px 24px', nbox(D, 2, 21)) + apps(D, 'left:70px;right:70px;top:930px;height:120px', 'glass'));
    }
  };
  CLUBS.forEach(function (c) {
    var lay = c[5],
      pitch = lay === 'C';
    add('cl_' + c[0], c[1], 'شعار ' + c[1] + ' وملعبه بصور حقيقية ومباراة حقيقية من الخلاصة', 'c3', V(c[2], '#ffffff', c[4], c[3], 1, "'Cairo',sans-serif", "'Cairo',sans-serif"), clubArt(c, pitch), function (D, s) {
      return CL[lay](D, c, s);
    }, {
      q: c[4],
      g: hx(c[2], .55)
    });
  });
  function nat(id, name, desc, kind, file, vars, q, tpl, k) {
    add(id, name, desc, kind, vars, '<div class="q3a" style="background-image:url(' + PP + file + ')"></div>', tpl, {
      q: q,
      k: k || '#fff',
      g: 'rgba(255,255,255,.16)'
    });
  }
  nat('na_forest', 'غابة الضباب', 'أشجار صنوبر وضباب وضوء الصباح', 'n3', 'b20.jpg', V('#2f5446', '#ffffff', '#ffd98a', '#cfe3d0', 1), '#ffd98a', function (D, s) {
    return wrap(s, W('clock', 'left:130px;top:430px', clk(D, 250), 'q3thin') + GL('wx', 'right:90px;top:80px;padding:18px 30px;font-size:24px', wbox(D)) + apps(D, 'left:90px;right:90px;top:800px;height:110px', 'soft') + W('pray', 'left:90px;right:90px;top:960px', D.prayers.map(function (p, i) {
      return '<span class="q3pl' + (i === D.next ? ' on' : '') + '">' + p[0] + ' <b>' + A(p[1]) + '</b></span>';
    }).join('')));
  });
  nat('na_beach', 'شاطئ الغروب', 'غروب فوق البحر وساعة بالنص', 'n3', 'b21.jpg', V('#1e4a63', '#ffffff', '#ffe3a0', '#ffb470', 1), '#ffe3a0', function (D, s) {
    return wrap(s, W('clock', 'left:0;right:0;top:110px;text-align:center', clk(D, 300), 'q3thin') + GL('pray', 'left:90px;top:900px;padding:20px 34px;font-size:26px', 'المغرب <b class="q3big2">' + A(D.prayers[4][1]) + '</b> بعد ' + D.left) + GL('wx', 'right:90px;top:900px;padding:20px 34px;font-size:26px', wbox(D)) + apps(D, 'left:300px;right:300px;top:690px;height:110px', 'soft'));
  });
  nat('na_lake', 'بحيرة الجبال', 'جبال وبحيرة ساكنة عند الفجر', 'n3', 'b22.jpg', V('#26304e', '#ffffff', '#ffe3b0', '#e8a9a0', 1), '#ffe3b0', function (D, s) {
    return wrap(s, W('clock', 'left:90px;top:60px', clk(D, 200), 'q3thin') + GL('pray', 'right:90px;top:90px;width:440px;padding:26px 32px', nxt(D, 56)) + GL('wx', 'right:90px;top:480px;width:440px;padding:22px 32px;font-size:24px', wbox(D)) + apps(D, 'left:90px;right:90px;top:920px;height:110px', 'glass'));
  });
  nat('na_hills', 'التلال الخضراء', 'تلال خضراء وسماء صافية', 'n3', 'b23.jpg', V('#6fae52', '#1f3d22', '#1f6f3a', '#8fc766', 0), '#1f6f3a', function (D, s) {
    return wrap(s, W('clock', 'left:90px;top:80px', clk(D, 190), 'q3dkink') + GL('wx', 'right:90px;top:90px;padding:20px 32px;font-size:26px', wbox(D), 'q3lt') + GL('pray', 'left:90px;right:90px;top:740px;padding:20px 36px;font-size:26px', 'الصلاة القادمة: <b>' + D.prayers[D.next][0] + '</b> <b class="q3big2">' + A(D.prayers[D.next][1]) + '</b> · بعد ' + D.left + '<span class="q3ver">' + D.vq + '</span>', 'q3lt') + apps(D, 'left:90px;right:90px;top:900px;height:120px', 'ink'));
  }, '#1f3d22');
  nat('na_autumn', 'غابة الخريف', 'أوراق الخريف وضوء ذهبي دافئ', 'n3', 'b24.jpg', V('#7a3a14', '#ffffff', '#ffd27a', '#ff8a3d', 1), '#ffd27a', function (D, s) {
    return wrap(s, GL('clock', 'left:80px;top:80px;width:520px;padding:34px 40px', clk(D, 150)) + GL('pray', 'left:80px;top:470px;width:520px;padding:26px 40px', prs(D, 26)) + GL('wx', 'right:80px;top:90px;padding:20px 32px;font-size:26px', wbox(D)) + W('verse', 'right:80px;top:700px;width:760px;text-align:center', '<div class="q3vs" style="font-size:50px;text-shadow:0 4px 24px rgba(0,0,0,.45)">' + D.vq + '</div>') + apps(D, 'right:80px;top:930px;width:1000px;height:110px', 'soft'));
  });
  function night(id, name, desc, file, acc, tpl, k) {
    add(id, name, desc, 't3', V('#050914', k || '#dfe8ff', acc, acc, 1), '<div class="q3a" style="background-image:url(' + PP + file + ')"></div>', tpl, {
      q: acc,
      k: k || '#dfe8ff',
      g: 'rgba(255,255,255,.08)'
    });
  }
  night('nt_moon', 'قمر على الماء', 'ليل هادئ وقمر فوق ماء ساكن', 'b25.jpg', '#cfd8ef', function (D, s) {
    return wrap(s, W('clock', 'left:0;right:0;top:400px;text-align:center', clk(D, 220), 'q3thin') + W('pray', 'left:0;right:0;top:1000px;text-align:center;font-size:24px', 'الصلاة القادمة · ' + D.prayers[D.next][0] + ' <b class="q3big2">' + A(D.prayers[D.next][1]) + '</b> · بعد ' + D.left) + apps(D, 'left:420px;right:420px;top:880px;height:100px', 'soft'));
  });
  night('nt_stars', 'سماء النجوم', 'نجوم وسحب وصلوات كأنها كوكبة', 'b26.jpg', '#9fb4ff', function (D, s) {
    var P = [0, -70, 30, -40, 60, -10];
    return wrap(s, W('clock', 'left:100px;top:90px', clk(D, 170), 'q3thin') + D.prayers.map(function (p, i) {
      var on = i === D.next;
      return W('pray' + i, 'left:' + (1000 + i * 130) + 'px;top:' + (300 + P[i] + (i % 2 ? -80 : 24)) + 'px;width:120px;text-align:center;font-size:' + (on ? 24 : 19) + 'px', p[0] + '<br><b class="q3big2" style="font-size:' + (on ? 32 : 24) + 'px">' + A(p[1]) + '</b>', 'q3st' + (on ? ' on' : ''));
    }).join('') + apps(D, 'right:100px;top:930px;width:900px;height:110px', 'soft'));
  });
  night('nt_lamp', 'غرفة بمصباح', 'غرفة مظلمة ومصباح دافئ', 'b27.jpg', '#ffcf8a', function (D, s) {
    return wrap(s, W('clock', 'left:620px;top:150px;width:560px;text-align:center', clk(D, 200), 'q3thin') + GL('pray', 'left:640px;top:560px;width:520px;padding:20px 30px;text-align:center', nxt(D, 54), 'q3warm') + apps(D, 'left:100px;top:940px;width:900px;height:110px', 'soft') + W('verse', 'right:100px;top:880px;width:640px;text-align:center', '<div class="q3vs" style="font-size:36px;opacity:.85">' + D.vq + '</div>'));
  }, '#e8c690');
  night('nt_fly', 'غابة اليراعات', 'غابة داكنة ويراعات تتلألأ', 'b28.jpg', '#c8ff7a', function (D, s) {
    return wrap(s, W('clock', 'left:0;right:0;top:600px;text-align:center', clk(D, 170), 'q3thin') + GL('wx', 'left:90px;top:80px;padding:14px 26px;font-size:22px', wbox(D)) + apps(D, 'right:90px;top:70px;width:560px;height:110px', 'soft') + W('pray', 'left:0;right:0;top:960px;text-align:center;font-size:24px', D.prayers[D.next][0] + ' <b class="q3big2">' + A(D.prayers[D.next][1]) + '</b> · بعد ' + D.left));
  }, '#d8f5e4');
  night('nt_min', 'بسيطة بتوهج', 'خلفية داكنة وتوهج ناعم وساعة وحيدة', 'b29.jpg', '#9fb0ff', function (D, s) {
    return wrap(s, W('clock', 'left:0;right:0;top:300px;text-align:center', clk(D, 280), 'q3thin') + W('pray', 'left:0;right:0;top:820px;text-align:center;font-size:28px', D.prayers[D.next][0] + ' <b class="q3big2">' + A(D.prayers[D.next][1]) + '</b> بعد ' + D.left) + apps(D, 'left:420px;right:420px;top:930px;height:100px', 'soft'));
  });
  var PL = [['pl_ron', 'كريستيانو رونالدو', 'ron', 'كريستيانو', 'رونالدو', '7', 'البرتغال', '#3a0a0f', '#d2232a', '#0b7a3b', '#ffd24a', 'مهاجم', 'فونشال · 5 شباط 1985', [['5', 'الكرة الذهبية'], ['5', 'دوري أبطال أوروبا'], ['1', 'كأس أمم أوروبا 2016']], 'PA'], ['pl_mes', 'ليونيل ميسي', 'mes', 'ليونيل', 'ميسي', '10', 'الأرجنتين', '#0a2540', '#6cb4ee', '#ffffff', '#ffd24a', 'جناح / صانع ألعاب', 'روساريو · 24 حزيران 1987', [['8', 'الكرة الذهبية'], ['1', 'كأس العالم 2022'], ['2', 'بطولتا كوبا أمريكا']], 'PB'], ['pl_yam', 'لامين يامال', 'yam', 'لامين', 'يامال', '19', 'إسبانيا', '#3a0710', '#e8212e', '#ffc400', '#ffc400', 'جناح أيمن', 'إسبلوغيس · 13 تموز 2007', [['1', 'كأس أمم أوروبا 2024'], ['1', 'أفضل لاعب شاب باليورو'], ['16', 'سنة · أصغر لاعب باليورو']], 'PC'], ['pl_ney', 'نيمار جونيور', 'ney', 'نيمار', 'جونيور', '10', 'البرازيل', '#04180b', '#12803a', '#f4d00c', '#f4d00c', 'جناح / مهاجم', 'موغي داس كروزيس · 5 شباط 1992', [['79', 'هدفاً — هداف البرازيل التاريخي'], ['1', 'ذهبية أولمبياد 2016'], ['1', 'دوري أبطال أوروبا 2015']], 'PD'], ['pl_kro', 'توني كروس', 'kro', 'توني', 'كروس', '8', 'ألمانيا', '#0c0c10', '#5a5a68', '#d21f26', '#ffd24a', 'لاعب وسط', 'غرايفسفالد · 4 كانون الثاني 1990', [['6', 'دوري أبطال أوروبا'], ['1', 'كأس العالم 2014'], ['2024', 'اعتزل بعد اليورو']], 'PA'], ['pl_mba', 'كيليان مبابي', 'mba', 'كيليان', 'مبابي', '10', 'فرنسا', '#08143a', '#1e4fd8', '#e5222e', '#ffffff', 'مهاجم', 'باريس · 20 كانون الأول 1998', [['1', 'كأس العالم 2018'], ['8', 'أهداف — هداف مونديال 2022'], ['3', 'أهداف في نهائي 2022']], 'PB']];
  function plArt(p, mode) {
    var bg = '<div class="q3a" style="background:linear-gradient(135deg,' + p[7] + ',' + p[8] + ' 60%,' + p[7] + ')"></div><div class="q3a" style="background:radial-gradient(circle at 28% 50%,rgba(255,255,255,.35),transparent 60%)"></div>';
    var ph = PP + 'p_' + p[2] + '.jpg';
    if (mode === 'PA') return bg + '<div class="q3ph" style="right:0;width:1100px;background-image:url(' + ph + ');-webkit-mask-image:linear-gradient(90deg,transparent,#000 38%);mask-image:linear-gradient(90deg,transparent,#000 38%)"></div><div class="q3a" style="background:linear-gradient(90deg,transparent 40%,' + hx(p[8], .35) + ')"></div>';
    if (mode === 'PC') return bg + '<div class="q3ph" style="left:0;width:980px;background-image:url(' + ph + ');-webkit-mask-image:linear-gradient(270deg,transparent,#000 38%);mask-image:linear-gradient(270deg,transparent,#000 38%)"></div>';
    if (mode === 'PD') return bg + '<div class="q3ph" style="right:80px;width:900px;background-image:url(' + ph + ');-webkit-mask-image:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent);mask-image:linear-gradient(90deg,transparent,#000 30%,#000 70%,transparent)"></div>';
    return bg + '<div class="q3a" style="background:radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(0,0,0,.6))"></div>';
  }
  function hon(p, sz) {
    return p[13].map(function (h) {
      return '<div class="q3hn"><b style="font-size:' + sz * 1.9 + 'px">' + A(h[0]) + '</b><span style="font-size:' + sz + 'px">' + h[1] + '</span></div>';
    }).join('');
  }
  var PLAY = {
    PA: function PA(D, p, s) {
      return wrap(s, '<div class="q3big" style="left:90px;top:190px;font-size:40px;color:' + p[10] + '">' + p[3] + '</div><div class="q3big" style="left:90px;top:230px;font-size:190px">' + p[4] + '</div><div class="q3sub" style="left:90px;top:460px">' + p[6] + ' · ' + p[11] + '<br>' + p[12] + '</div>' + GL('honors', 'left:90px;top:600px;width:620px;padding:18px 30px', hon(p, 26)) + W('clock', 'right:90px;top:60px;text-align:right', clk(D, 70)) + apps(D, 'left:90px;right:90px;top:960px;height:100px', 'soft'));
    },
    PB: function PB(D, p, s) {
      return wrap(s, '<div class="q3card" style="background:linear-gradient(160deg,' + p[8] + ',' + p[7] + ' 70%);border-color:' + p[10] + '"><img src="' + PP + 'p_' + p[2] + '.jpg" alt=""><i style="background:linear-gradient(transparent 45%,' + hx(p[7], .95) + ' 88%)"></i><em>' + p[5] + '</em><span>' + p[11] + '</span><div><b>' + p[1] + '</b><small>' + p[6] + '</small></div></div>' + GL('honors', 'left:70px;top:150px;width:560px;padding:24px 34px', '<div class="q3hd">أبرز الإنجازات</div>' + hon(p, 24)) + GL('bio', 'right:70px;top:150px;width:560px;padding:26px 36px;font-size:26px;line-height:1.9', '<div class="q3hd">نبذة</div>' + p[12] + '<br>' + p[6] + ' · ' + p[11]) + W('clock', 'right:70px;top:640px;text-align:right', clk(D, 90)) + apps(D, 'left:70px;right:70px;top:960px;height:100px', 'soft'));
    },
    PC: function PC(D, p, s) {
      return wrap(s, '<div class="q3big" style="right:90px;top:80px;font-size:130px;text-align:right">' + p[1] + '</div><div class="q3sub" style="right:90px;top:260px;text-align:right">' + p[6] + ' · ' + p[11] + ' · ' + p[12] + '</div>' + W('honors', 'right:90px;top:330px;width:880px', p[13].map(function (h, i) {
        return '<div class="q3bar"><div><b>' + A(h[0]) + '</b><span>' + h[1] + '</span></div><i><u style="width:' + [92, 70, 55][i] + '%;background:linear-gradient(90deg,' + p[10] + ',' + p[9] + ')"></u></i></div>';
      }).join('')) + W('clock', 'left:140px;top:70px', clk(D, 70)) + apps(D, 'left:90px;right:90px;top:960px;height:100px', 'soft'));
    },
    PD: function PD(D, p, s) {
      return wrap(s, '<div class="q3sub" style="left:90px;top:190px;color:' + p[10] + '">' + p[6] + ' · ' + p[5] + '</div><div class="q3big" style="left:90px;top:230px;font-size:150px;line-height:1.1">' + p[1] + '</div>' + W('honors', 'left:90px;top:640px;width:980px;display:flex;gap:26px', p[13].map(function (h) {
        return '<div class="q3hc">' + ic('trophy', 46, 1.4) + '<b>' + A(h[0]) + '</b><span>' + h[1] + '</span></div>';
      }).join('')) + W('clock', 'left:1130px;top:60px', clk(D, 70)) + apps(D, 'left:90px;right:90px;top:960px;height:100px', 'soft'));
    }
  };
  PL.forEach(function (p) {
    add(p[0], p[1], 'صورة ' + p[1] + ' الحقيقية مع إنجازاته', 'p3', V(p[7], '#ffffff', p[10], p[9], 1, "'Cairo',sans-serif", "'Cairo',sans-serif"), plArt(p, p[14]), function (D, s) {
      return PLAY[p[14]](D, p, s);
    }, {
      q: p[10],
      g: hx(p[7], .5)
    });
  });
  var TOP = [['pl_eng', 'أشهر ٥ بالإنجليزي', 'الدوري الإنجليزي', '#2a0845', '#d20a8b', '#00ff85', 'haa', ['إيرلينغ هالاند', 'بوكايو ساكا', 'ديكلان رايس', 'كول بالمر', 'مارتن أوديغارد']], ['pl_esp', 'أشهر ٥ بالإسباني', 'الدوري الإسباني', '#1a0a2e', '#ee2b3f', '#ffd24a', 'yam', ['لامين يامال', 'فينيسيوس جونيور', 'جود بيلينغهام', 'روبرت ليفاندوفسكي', 'كيليان مبابي']], ['pl_ita', 'أشهر ٥ بالإيطالي', 'الدوري الإيطالي', '#06203f', '#0a6ad0', '#38e1c4', 'lau', ['لاوتارو مارتينيز', 'رافائيل لياو', 'ماركوس ثورام', 'روميلو لوكاكو', 'باولو ديبالا']], ['pl_ger', 'أشهر ٥ بالألماني', 'البوندسليغا', '#2a0508', '#d70d1d', '#ffffff', 'kan', ['هاري كين', 'جمال موسيالا', 'فلوريان فيرتس', 'مايكل أوليس', 'باتريك شيك']], ['pl_fra', 'أشهر ٥ بالفرنسي', 'الدوري الفرنسي', '#05103a', '#1d3fd0', '#ff4a5c', 'dem', ['عثمان ديمبيلي', 'أشرف حكيمي', 'فيتينيا', 'ديزيريه دوي', 'برادلي باركولا']]];
  TOP.forEach(function (t) {
    add(t[0], t[1], 'قائمة أشهر خمسة لاعبين في ' + t[2] + ' وصورة أبرزهم', 'p3', V(t[3], '#ffffff', t[5], t[4], 1, "'Cairo',sans-serif", "'Cairo',sans-serif"), '<div class="q3a" style="background:linear-gradient(135deg,' + t[3] + ',' + t[4] + ' 60%,' + t[3] + ')"></div><div class="q3ph" style="right:0;width:1000px;background-image:url(' + PP + 'p_' + t[6] + '.jpg);-webkit-mask-image:linear-gradient(90deg,transparent,#000 40%);mask-image:linear-gradient(90deg,transparent,#000 40%)"></div><div class="q3a" style="background:linear-gradient(90deg,transparent 45%,' + hx(t[4], .3) + ')"></div>', function (D, s) {
      return wrap(s, '<div class="q3sub" style="left:90px;top:60px;color:' + t[5] + '">أشهر ٥ لاعبين</div><div class="q3big" style="left:90px;top:90px;font-size:100px">' + t[2] + '</div>' + W('list', 'left:90px;top:270px;width:1100px', t[7].map(function (n, i) {
        return '<div class="q3rk' + (i === 0 ? ' f' : '') + '"><b>' + A(i + 1) + '</b><span>' + n + '</span></div>';
      }).join('')) + W('clock', 'right:90px;top:60px;text-align:right', clk(D, 70)) + apps(D, 'left:90px;right:90px;top:960px;height:100px', 'soft'));
    }, {
      q: t[5],
      g: hx(t[3], .5)
    });
  });
  var ALL = [['pl_all', 'ميسي', 'mes'], ['', 'رونالدو', 'ron'], ['', 'مبابي', 'mba'], ['', 'نيمار', 'ney'], ['', 'زلاتان', 'zla'], ['', 'كروس', 'kro'], ['', 'يامال', 'yam'], ['', 'هالاند', 'haa'], ['', 'لاوتارو', 'lau']];
  var MZ = [[10, 10, 640, 480], [660, 10, 600, 480], [1270, 10, 640, 230], [1270, 250, 640, 240], [10, 500, 420, 470], [440, 500, 300, 230], [440, 740, 300, 230], [750, 500, 520, 470], [1280, 500, 630, 470]];
  var ALLC = ['#6cb4ee', '#d2232a', '#1e4fd8', '#f4d00c', '#f0b400', '#e8e8ee', '#e8212e', '#6cabdd', '#0068a8'];
  add('pl_all', 'نجوم الكرة العالمية', 'جدار من صور أشهر النجوم: ميسي ورونالدو ومبابي ونيمار وزلاتان وكروس ويامال وهالاند ولاوتارو', 'p3', V('#0a0a12', '#ffffff', '#ffd24a', '#ffffff', 1, "'Cairo',sans-serif", "'Cairo',sans-serif"), '<div class="q3a" style="background:#0a0a12"></div>' + MZ.map(function (z, i) {
    var a = ALL[i];
    return '<div class="q3tile" style="left:' + z[0] + 'px;top:' + z[1] + 'px;width:' + z[2] + 'px;height:' + z[3] + 'px;background-image:url(' + PP + 'p_' + a[2] + '.jpg)"><i style="background:linear-gradient(150deg,' + hx(ALLC[i], .4) + ',rgba(0,0,0,.2)),linear-gradient(transparent 50%,rgba(0,0,0,.75))"></i><b style="font-size:' + (z[2] * z[3] > 200000 ? 84 : 48) + 'px">' + a[1] + '</b></div>';
  }).join(''), function (D, s) {
    return wrap(s, W('clock', 'left:660px;top:340px;width:600px;text-align:center;padding:16px 44px;border-radius:44px', clk(D, 120), 'q3g q3dk') + apps(D, 'left:560px;right:560px;top:1010px;height:60px', 'mini'));
  }, {
    q: '#ffd24a',
    g: 'rgba(8,8,16,.6)'
  });
  var LIST = SK.map(function (s) {
      return [s.id, s.name, s.desc, s.kind];
    }),
    VARS = {},
    T = {},
    ART = {};
  SK.forEach(function (s) {
    VARS[s.id] = s.vars;
    var ex = s.extra || {};
    s.q = ex.q || s.vars.acc;
    s.k = ex.k;
    s.g = ex.g;
    T[s.id] = function (d) {
      return s.tpl(adapt(d), s);
    };
    ART[s.id] = s.art;
  });
  NX.reg({
    list: LIST,
    vars: VARS,
    T: T,
    art: ART
  });
})();