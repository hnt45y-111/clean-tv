(function () {
/* The twelve free designs (ES5): no fixed menu; the sections are the design itself, the shared side bar
   (Right at the edge or the Menu key) gives everything else. Every part opens something real. */
var FREE = (function () {
  var H = NX.h, F = H.F, B = H.B, esc = H.esc;
  var G = {
    film: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 7l3-4h3l-3 4m5 0l3-4h3l-3 4"/>',
    ser: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M8 2l4 4 4-4M10 10v5l4-2.5z"/>',
    live: '<circle cx="12" cy="12" r="2"/><path d="M8 8a6 6 0 000 8m8-8a6 6 0 010 8M5 5a10 10 0 000 14m14-14a10 10 0 010 14"/>',
    apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    game: '<path d="M6 8h12a4 4 0 014 4v2a3 3 0 01-5.2 2L15 14H9l-1.8 2A3 3 0 012 14v-2a4 4 0 014-4z"/><path d="M7 11v3M5.5 12.5h3"/>',
    mosq: '<path d="M12 2c-4 3-6 5-6 9h12c0-4-2-6-6-9zM4 11h16v10H4zM10 21v-5a2 2 0 014 0v5"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/>',
    fav: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>'
  };
  function g(n, s) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none">' + G[n] + '</svg>'; }
  function img(f) { if (!f) return ''; if (f.indexOf('p3:') === 0) return 'p3/' + f.slice(3); return NX.store.base + 'img/' + f; }
  /* the sections: what they open, their cover */
  var SEC = [['h:m', 'film', 'الأفلام', 'reel.jpg'], ['h:s', 'ser', 'المسلسلات', 'castle.jpg'], ['h:live', 'live', 'البث المباشر', 'p3:st_rma.jpg'], ['h:apps', 'apps', 'التطبيقات', 'tvm.jpg'], ['h:games', 'game', 'الألعاب', 'p3:b29.jpg'], ['w:pray', 'mosq', 'الصلاة', 'p3:s_naj.jpg'], ['w:match', 'ball', 'الرياضة', 'p3:st_liv.jpg'], ['h:my', 'fav', 'المفضلة', 'city.jpg']];
  function sub(s, d) {
    if (s[1] === 'mosq') return d.next && d.next.n ? esc(d.next.n) + ' بعد ' + B('left') : 'مواقيت الصلاة';
    if (s[1] === 'ball') { var m = H.match(d); return m.none ? 'لا توجد مباريات قريبة' : esc(m.h) + ' × ' + esc(m.a) + (m.state === 'in' ? ' · ' + esc(m.hs) + ' - ' + esc(m.as) : ' · ' + esc(m.when)); }
    if (s[1] === 'live') { var l = window.Hub && Hub.lastCh && Hub.lastCh(); return l ? 'آخر قناة: ' + esc(l.n) : 'القنوات المجانية'; }
    if (s[1] === 'apps') return d.apps.length + ' تطبيق';
    return { film: 'أحدث الأفلام', ser: 'كل المسلسلات', game: 'ألعاب الجهاز', fav: 'قائمتي' }[s[1]] || '';
  }
  function bgi(f, x) { return '<div class="fr-bg" style="background-image:url(\'' + img(f) + '\');' + (x || '') + '"></div>'; }
  function sec(s, cls, inner, extra) { return F(s[0], cls, inner, extra); }
  function cover(s) { return 'background-image:url(\'' + img(s[3]) + '\')'; }
  function clock(cls) { return '<div class="' + (cls || 'fr-clk') + '"><b dir="ltr">' + B('hh') + ':' + B('mm') + '</b><small>' + B('day') + ' ، ' + B('greg') + '</small></div>'; }
  function cards(n) { return window.Hub && Hub.cards ? Hub.cards(n) : []; }
  function apps(d) { return d.apps.filter(function (a) { return a.pkg !== '__live' && a.pkg !== '__vod'; }); }
  function appIn(a) { return a.icon ? '<img src="' + esc(a.icon) + '" alt="">' : H.appIcon(a, 54, 1.8); }
  var L = {};
  /* 1 الأضواء: a big show that changes by itself, the sections under it */
  L.spot = function (c, d) {
    var cs = cards(5), i = cs.length ? Math.floor(Date.now() / 8000) % cs.length : -1, x = i >= 0 ? cs[i] : null;
    return (x && x.img ? '<div class="fr-bg" style="background-image:url(\'' + esc(x.img) + '\')"></div>' : bgi('castle.jpg')) + '<div class="fr-sh sp"></div>' +
      '<div class="sp-top"><b>' + esc(c.logo || 'شاشتي') + '</b><span dir="ltr">' + B('hh') + ':' + B('mm') + '</span><span>' + B('day') + ' ، ' + B('greg') + '</span><span>' + esc(d.city) + ' ' + B('temp') + '</span></div>' +
      '<div class="sp-h"><em>' + (x ? esc(x.sub) : 'الأفلام والمسلسلات') + '</em><h1>' + (x ? esc(x.n) : 'شاهد الجديد') + '</h1><p>' + (x ? 'اضغط شاهد حتى تكمل من وين ما وكفت' : 'أضف حساب IPTV من مدير الشاشات لتظهر أفلامك هنا') + '</p>' +
      '<div class="sp-b">' + F(x ? 'h:c' + i : 'h:m', 'sp-go', '▶ شاهد') + F(x && x.k === 's' ? 'h:s' : x && x.k === 'ch' ? 'h:live' : 'h:m', 'sp-in', 'التفاصيل') + '</div>' +
      '<div class="sp-dots">' + (cs.length ? cs : [0]).map(function (z, j) { return '<i' + (j === i || (!cs.length && !j) ? ' class="on"' : '') + '></i>'; }).join('') + '</div></div>' +
      '<div class="sp-row">' + SEC.slice(0, 6).map(function (s) { return sec(s, 'sp-c', '<b>' + s[2] + '</b>', ' style="' + cover(s) + '"'); }).join('') + '</div>';
  };
  /* 2 الأعمدة: tall picture columns, the focused one opens wide */
  L.cols = function (c, d) {
    return '<div class="co">' + SEC.slice(0, 7).map(function (s) {
      return sec(s, 'co-c', '<i class="sh"></i><span class="ic">' + g(s[1], 48) + '</span><b class="vt">' + s[2] + '</b><div class="op"><em>● ' + sub(s, d) + '</em><h2>' + s[2] + '</h2><u>ادخل</u></div>', ' style="' + cover(s) + '"');
    }).join('') + '</div>';
  };
  /* 3 فسيفساء الصور: picture tiles of every size, one for the time, weather and prayer */
  L.bento = function (c, d) {
    var P = [[670, 30, 760, 500, 0], [1450, 30, 440, 240, 1], [1450, 290, 440, 240, 6], [30, 550, 420, 500, 2], [470, 550, 420, 240, 3], [470, 810, 420, 240, 4], [910, 550, 980, 500, 5]];
    return '<div class="fr-bg" style="background:#0b0c10"></div>' + F('w:clock', 'bt bt-clk', '<b dir="ltr">' + B('hh') + ':' + B('mm') + '</b><small>' + B('day') + ' ، ' + B('greg') + '</small><em>' + esc(d.next.n || '') + (d.next.n ? ' بعد ' + B('left') : '') + '</em><small>' + esc(d.city) + ' ' + B('temp') + '</small>', ' style="left:30px;top:30px;width:620px;height:500px"') +
      P.map(function (p) { var s = SEC[p[4]]; return sec(s, 'bt', '<b>' + s[2] + '</b>', ' style="left:' + p[0] + 'px;top:' + p[1] + 'px;width:' + p[2] + 'px;height:' + p[3] + 'px;' + cover(s) + '"'); }).join('');
  };
  /* 4 المدار: the time in a glass circle, the sections around it */
  L.orbit = function (c, d) {
    return bgi('p3:b26.jpg') + '<div class="fr-sh" style="background:rgba(5,6,12,.55)"></div>' +
      F('w:clock', 'ob-c', '<b dir="ltr">' + B('hh') + ':' + B('mm') + '</b><small>' + B('day') + ' ، ' + B('greg') + '</small><em>' + esc(d.next.n || '') + (d.next.n ? ' بعد ' + B('left') : '') + '</em>') +
      SEC.map(function (s, i) { var a = (i / SEC.length) * Math.PI * 2 - Math.PI / 2, x = 960 + Math.cos(a) * 400, y = 540 + Math.sin(a) * 400; return sec(s, 'ob-b', '<i style="' + cover(s) + '"></i><b>' + s[2] + '</b>', ' style="left:' + Math.round(x - 70) + 'px;top:' + Math.round(y - 70) + 'px"'); }).join('');
  };
  /* 5 اللوحة الفنية: the whole screen is a framed picture, a small clock and a thin bar */
  L.art = function (c, d) {
    return bgi('p3:b21.jpg') + '<div class="ar-fr"></div>' + clock('ar-clk') +
      '<div class="ar-bar">' + SEC.map(function (s) { return sec(s, 'ar-i', g(s[1], 26) + '<b>' + s[2] + '</b>'); }).join('') + '</div>';
  };
  /* 6 المعاينة الجانبية: half the screen previews the focused line, a numbered list beside it */
  L.side = function (c, d) {
    return '<div class="fr-bg" style="background:#06101f"></div><div class="sv-list">' + clock('sv-clk') + SEC.map(function (s, i) {
      return sec(s, 'sv-i', '<span class="n">0' + (i + 1) + '</span><b>' + s[2] + '</b><small>' + sub(s, d) + '</small><div class="pv" style="' + cover(s) + '"><div><h2>' + s[2] + '</h2><p>' + sub(s, d) + '</p></div></div>');
    }).join('') + '</div>';
  };
  /* 7 العرض الدوّار: big cards in perspective, the focused one in the middle */
  L.flow = function (c, d) {
    var m = H.match(d);
    return bgi('city.jpg', 'filter:blur(18px) brightness(.45);transform:scale(1.1)') + '<div class="fl-top"><b dir="ltr">' + B('hh') + ':' + B('mm') + '</b> · ' + B('day') + ' ، ' + B('greg') + '</div>' +
      '<div class="nx-track fl-tr"><div class="nx-rail fl-r">' + SEC.map(function (s) { return sec(s, 'fl-c', '<b>' + s[2] + '</b><small>' + sub(s, d) + '</small>', ' style="' + cover(s) + '"'); }).join('') + '</div></div>' +
      '<div class="fl-bot">' + (m.none ? esc(d.city) + ' ' + B('temp') : esc(m.h) + ' × ' + esc(m.a) + ' · ' + (m.state === 'in' ? 'مباشر الآن' : esc(m.when))) + '</div>';
  };
  /* 8 المجلة الفاخرة: a magazine page */
  L.mag = function (c, d) {
    return '<div class="fr-bg" style="background:#f4efe6"></div><div class="mg-h"><small>' + B('day') + ' ، ' + B('greg') + '</small><h1>الليلة</h1><p>كل ما تحتاجه للسهرة: الأفلام والمسلسلات والبث المباشر، والصلاة القادمة ' + esc(d.next.n || '') + ' بعد ' + B('left') + '.</p></div>' +
      '<div class="mg-l">' + SEC.slice(0, 6).map(function (s, i) { return sec(s, 'mg-i', '<span>٠' + '١٢٣٤٥٦'.charAt(i) + '</span><b>' + s[2] + '</b>'); }).join('') + '</div>' +
      sec(SEC[0], 'mg-p p1', '', ' style="' + cover(SEC[0]) + '"') + sec(SEC[2], 'mg-p p2', '', ' style="' + cover(SEC[2]) + '"') + sec(SEC[5], 'mg-p p3', '', ' style="' + cover(SEC[5]) + '"') +
      '<div class="mg-clk" dir="ltr">' + B('hh') + ':' + B('mm') + '</div>';
  };
  /* 9 رزمة البطاقات: the sections as a deck, the focused card comes to the front */
  L.stack = function (c, d) {
    return bgi('p3:b28.jpg') + '<div class="fr-sh" style="background:rgba(0,0,0,.5)"></div>' + clock('st-clk') +
      '<div class="st-n"><em>الصلاة القادمة: ' + esc(d.next.n || '') + '</em><small>بعد ' + B('left') + ' · ' + esc(d.city) + ' ' + B('temp') + '</small></div>' +
      '<div class="st-d">' + SEC.map(function (s, i) { return sec(s, 'st-c', '<b>' + s[2] + '</b><small>' + sub(s, d) + '</small>', ' style="' + cover(s) + ';top:' + (40 + i * 70) + 'px;right:' + (i * 34) + 'px;z-index:' + (20 - i) + '"'); }).join('') + '</div>';
  };
  /* 10 خط اليوم: the day as one line: prayers and matches by their hour, the sections under it */
  L.day = function (c, d) {
    var ev = (d.prayers || []).map(function (p) { return { m: p.min, t: H.N(p.t), n: p.n, on: p.on, a: 'w:pray' }; });
    (d.matches || []).slice(0, 2).forEach(function (m) { var hm = /(\d+):(\d+)/.exec(m.when || ''); ev.push({ m: hm ? (+hm[1] % 12 + (/م/.test(m.when) ? 12 : 0)) * 60 + +hm[2] : 1200, t: esc(m.when), n: esc(m.h) + ' × ' + esc(m.a), a: 'w:match' }); });
    ev.sort(function (a, b) { return a.m - b.m; });
    var now = d.nowMin || 0, x0 = 120, x1 = 1800, pos = function (m) { return x1 - (m / 1440) * (x1 - x0); };
    return bgi('tvm.jpg', 'filter:brightness(.4)') + '<div class="dy-clk">' + clock('dy-c') + '</div><div class="dy-ax"></div><div class="dy-now" style="left:' + Math.round(pos(now)) + 'px"></div>' +
      ev.map(function (e, i) { return F(e.a, 'dy-e' + (e.on ? ' on' : '') + (i % 2 ? ' dn' : ''), '<b>' + e.t + '</b><small>' + e.n + '</small>', ' style="left:' + Math.round(pos(e.m)) + 'px"'); }).join('') +
      '<div class="dy-row">' + SEC.slice(0, 6).map(function (s) { return sec(s, 'dy-s', '<b>' + s[2] + '</b>', ' style="' + cover(s) + '"'); }).join('') + '</div>';
  };
  /* 11 التلفاز داخل الصورة: the menu shows inside the television of the room */
  L.room = function (c, d) {
    return bgi('room.jpg', 'filter:brightness(.8)') + '<div class="rm-g">' + esc(d.greet || 'مساء الخير').split(' ')[0] + ' <span>' + esc((d.greet || 'مساء الخير').split(' ').slice(1).join(' ')) + '</span></div>' +
      '<div class="rm-tv"><div class="rm-t"><span>' + esc(c.logo || 'شاشتي') + '</span><span dir="ltr">' + B('hh') + ':' + B('mm') + '</span></div><div class="rm-gr">' + SEC.slice(0, 6).map(function (s) { return sec(s, 'rm-c', '<b>' + s[2] + '</b>', ' style="' + cover(s) + '"'); }).join('') + '</div></div>';
  };
  /* 12 فقاعات التطبيقات: tight circles like a watch, the real apps and the sections */
  L.bubbles = function (c, d) {
    var items = SEC.map(function (s) { return F(s[0], 'bb', '<i style="' + cover(s) + '"></i><b>' + s[2] + '</b>'); }).concat(apps(d).slice(0, 20).map(function (a) { return F('app:' + a.pkg, 'app bb ap', appIn(a) + '<b>' + esc(a.label) + '</b>'); }));
    return bgi('tvm.jpg', 'filter:blur(26px) brightness(.5);transform:scale(1.15)') + '<div class="bb-clk"><b dir="ltr">' + B('hh') + ':' + B('mm') + '</b><small>' + B('day') + ' ، ' + B('greg') + '</small></div><div class="bb-g">' + items.join('') + '</div>';
  };
  function css(id, c) {
    var S = '#nx[data-s=' + id + ']', a = c.acc, ink = c.ink || '#fff';
    var ring = 'box-shadow: 0 0 0 5px ' + a + ', 0 20px 50px rgba(0,0,0,.6); ';
    return [
      S + ' { background: #000; color: ' + ink + '; font-family: \'Cairo\', sans-serif; direction: rtl; }',
      S + ' .fr-bg { position: absolute; inset: 0; background-size: cover; background-position: center; } ' + S + ' .fr-sh { position: absolute; inset: 0; }',
      S + ' .nxi { background-size: cover; background-position: center; }',
      S + ' .fr-clk b, ' + S + ' .co-clk b { display: block; font: 700 64px/1 \'ReadexPro\'; } ' + S + ' .fr-clk small, ' + S + ' .co-clk small { display: block; font: 26px \'Cairo\'; opacity: .85; }',
      /* spotlight */
      S + ' .fr-sh.sp { background: linear-gradient(90deg, rgba(0,0,0,0) 30%, rgba(0,0,0,.85)), linear-gradient(0deg, #000 0%, rgba(0,0,0,0) 55%); }',
      S + ' .sp-top { position: absolute; right: 90px; top: 60px; font: 600 30px \'ReadexPro\'; display: flex; gap: 40px; opacity: .9; } ' + S + ' .sp-top b { font-weight: 900; }',
      S + ' .sp-h { position: absolute; right: 90px; top: 200px; width: 900px; } ' + S + ' .sp-h em { font: 700 28px \'Cairo\'; color: ' + a + '; font-style: normal; }',
      S + ' .sp-h h1 { margin: 0; font: 900 110px/1.1 \'Cairo\'; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } ' + S + ' .sp-h p { font: 30px/1.6 \'Cairo\'; opacity: .85; margin: 16px 0 30px; }',
      S + ' .sp-b { display: flex; gap: 20px; } ' + S + ' .sp-go, ' + S + ' .sp-in { padding: 18px 50px; border-radius: 12px; font: 800 32px \'Cairo\'; } ' + S + ' .sp-go { background: #fff; color: #000; } ' + S + ' .sp-in { background: rgba(255,255,255,.2); }',
      S + ' .sp-go.nxf, ' + S + ' .sp-in.nxf { ' + ring + 'transform: scale(1.06); }',
      S + ' .sp-dots { display: flex; gap: 12px; margin-top: 40px; } ' + S + ' .sp-dots i { width: 18px; height: 18px; border-radius: 9px; background: rgba(255,255,255,.35); } ' + S + ' .sp-dots i.on { width: 60px; background: #fff; }',
      S + ' .sp-row { position: absolute; right: 90px; left: 90px; bottom: 60px; display: flex; gap: 26px; } ' + S + ' .sp-c { flex: 1; height: 200px; border-radius: 18px; position: relative; overflow: hidden; }',
      S + ' .sp-c::after, ' + S + ' .bt::after, ' + S + ' .dy-s::after, ' + S + ' .rm-c::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 35%, rgba(0,0,0,.8)); }',
      S + ' .sp-c b, ' + S + ' .bt b, ' + S + ' .dy-s b, ' + S + ' .rm-c b { position: absolute; right: 18px; bottom: 14px; left: 12px; font: 800 30px \'Cairo\'; z-index: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      S + ' .sp-c.nxf, ' + S + ' .bt.nxf, ' + S + ' .dy-s.nxf, ' + S + ' .rm-c.nxf { ' + ring + 'transform: scale(1.04); z-index: 2; }',
      /* columns */
      S + ' .co { position: absolute; inset: 0; display: flex; gap: 10px; padding: 10px; } ' + S + ' .co-c { flex: 1; border-radius: 24px; position: relative; overflow: hidden; transition: flex .35s ease; }',
      S + ' .co-c .sh { position: absolute; inset: 0; background: rgba(0,0,0,.5); } ' + S + ' .co-c.nxf { flex: 6; } ' + S + ' .co-c.nxf .sh { background: linear-gradient(90deg, rgba(0,0,0,0), rgba(0,0,0,.8)); }',
      S + ' .co-c .ic { position: absolute; top: 40px; left: 50%; transform: translateX(-50%); } ' + S + ' .co-c .vt { position: absolute; bottom: 140px; left: 50%; transform: translateX(-50%) rotate(-90deg); white-space: nowrap; font: 800 40px \'Cairo\'; }',
      S + ' .co-c .op { display: none; position: absolute; right: 60px; top: 50px; left: 40px; } ' + S + ' .co-c.nxf .op { display: block; } ' + S + ' .co-c.nxf .vt, ' + S + ' .co-c.nxf .ic { display: none; }',
      S + ' .co-c .op em { font: 700 30px \'Cairo\'; color: ' + a + '; font-style: normal; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } ' + S + ' .co-c .op h2 { margin: 0; font: 900 110px \'Cairo\'; white-space: nowrap; }',
      S + ' .co-c .op .ck { font: 700 60px \'ReadexPro\'; margin-bottom: 120px; } ' + S + ' .co-c .op u { display: inline-block; margin-top: 30px; padding: 16px 46px; border-radius: 40px; background: ' + a + '; color: #111; font: 800 32px \'Cairo\'; text-decoration: none; }',
      S + ' .co-clk { position: absolute; left: 60px; bottom: 40px; text-align: left; text-shadow: 0 4px 20px #000; }',
      /* bento */
      S + ' .bt { position: absolute; border-radius: 28px; overflow: hidden; } ' + S + ' .bt-clk { background: #16181f; padding: 40px; } ' + S + ' .bt-clk::after { display: none; }',
      S + ' .bt-clk b { display: block; font: 800 150px/1 \'ReadexPro\'; position: static; } ' + S + ' .bt-clk small { display: block; font: 32px \'Cairo\'; opacity: .8; margin-top: 10px; } ' + S + ' .bt-clk em { display: block; margin-top: 40px; font: 700 34px \'Cairo\'; color: ' + a + '; font-style: normal; }',
      /* orbit */
      S + ' .ob-c { position: absolute; left: 785px; top: 365px; width: 350px; height: 350px; border-radius: 50%; background: rgba(255,255,255,.08); border: 2px solid rgba(255,255,255,.2); display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }',
      S + ' .ob-c b { font: 200 100px/1 \'ReadexPro\'; } ' + S + ' .ob-c small { font: 26px \'Cairo\'; opacity: .85; margin-top: 10px; } ' + S + ' .ob-c em { font: 24px \'Cairo\'; color: ' + a + '; font-style: normal; margin-top: 8px; } ' + S + ' .ob-c.nxf { ' + ring + '}',
      S + ' .ob-b { position: absolute; width: 140px; text-align: center; } ' + S + ' .ob-b i { display: block; width: 140px; height: 140px; border-radius: 50%; background-size: cover; background-position: center; box-shadow: 0 10px 30px rgba(0,0,0,.5); transition: transform .25s; }',
      S + ' .ob-b b { display: block; font: 800 28px \'Cairo\'; margin-top: 8px; white-space: nowrap; } ' + S + ' .ob-b.nxf i { transform: scale(1.25); box-shadow: 0 0 0 5px ' + a + ', 0 0 40px ' + a + '; }',
      /* art */
      S + ' .ar-fr { position: absolute; inset: 0; box-shadow: inset 0 0 0 26px #1a140d, inset 0 0 0 30px #b08d57, inset 0 0 80px rgba(0,0,0,.6); }',
      S + ' .ar-clk { position: absolute; left: 70px; bottom: 150px; text-shadow: 0 4px 20px rgba(0,0,0,.6); } ' + S + ' .ar-clk b { font: 200 120px/1 \'ReadexPro\'; display: block; } ' + S + ' .ar-clk small { font: 30px \'Cairo\'; }',
      S + ' .ar-bar { position: absolute; left: 50%; transform: translateX(-50%); bottom: 50px; display: flex; gap: 6px; padding: 10px; border-radius: 24px; background: rgba(0,0,0,.4); }',
      S + ' .ar-i { display: flex; align-items: center; gap: 8px; padding: 12px 18px; border-radius: 16px; } ' + S + ' .ar-i b { font: 700 24px \'Cairo\'; white-space: nowrap; } ' + S + ' .ar-i.nxf { background: #fff; color: #111; }',
      /* side preview */
      S + ' .sv-list { position: absolute; right: 0; top: 0; bottom: 0; width: 640px; padding: 50px 60px; background: linear-gradient(90deg, rgba(6,16,31,.7), #06101f); }',
      S + ' .sv-clk { text-align: right; margin-bottom: 30px; } ' + S + ' .sv-clk b { font: 700 54px \'ReadexPro\'; color: ' + a + '; display: block; } ' + S + ' .sv-clk small { font: 24px \'Cairo\'; opacity: .8; }',
      S + ' .sv-i { display: flex; align-items: baseline; gap: 24px; padding: 14px 0; border-bottom: 1px solid rgba(255,255,255,.12); } ' + S + ' .sv-i .n { font: 24px \'ReadexPro\'; opacity: .6; } ' + S + ' .sv-i b { font: 600 36px \'Cairo\'; white-space: nowrap; }',
      S + ' .sv-i small { margin-right: auto; font: 22px \'Cairo\'; color: ' + a + '; opacity: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 260px; } ' + S + ' .sv-i.nxf b { color: ' + a + '; font-size: 48px; font-weight: 800; } ' + S + ' .sv-i.nxf small { opacity: 1; }',
      S + ' .sv-i .pv { display: none; position: fixed; left: 0; top: 0; width: 1280px; height: 1080px; background-size: cover; background-position: center; } ' + S + ' .sv-i.nxf .pv { display: block; }',
      S + ' .sv-i .pv div { position: absolute; left: 60px; bottom: 70px; right: 60px; text-shadow: 0 4px 20px #000; } ' + S + ' .sv-i .pv h2 { margin: 0; font: 900 90px \'Cairo\'; } ' + S + ' .sv-i .pv p { font: 30px \'Cairo\'; margin: 0; }',
      /* flow */
      S + ' .fl-top { position: absolute; top: 70px; left: 0; right: 0; text-align: center; font: 30px \'Cairo\'; } ' + S + ' .fl-top b { font: 700 40px \'ReadexPro\'; }',
      S + ' .fl-tr { position: absolute; left: 0; right: 0; top: 230px; height: 600px; padding: 40px 0; perspective: 1600px; } ' + S + ' .fl-r { gap: 40px; align-items: center; padding: 0 760px; }',
      S + ' .fl-c { flex: none; width: 400px; height: 520px; border-radius: 26px; position: relative; overflow: hidden; transform: rotateY(-35deg) scale(.82); opacity: .7; transition: transform .35s, opacity .35s; }',
      S + ' .fl-c::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 50%, rgba(0,0,0,.85)); } ' + S + ' .fl-c.nxf { transform: none; opacity: 1; ' + ring + '} ' + S + ' .fl-c.nxf ~ .fl-c { transform: rotateY(35deg) scale(.82); }',
      S + ' .fl-c b { position: absolute; right: 26px; bottom: 50px; font: 900 44px \'Cairo\'; z-index: 1; } ' + S + ' .fl-c small { position: absolute; right: 26px; left: 20px; bottom: 18px; font: 22px \'Cairo\'; z-index: 1; opacity: .85; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      S + ' .fl-bot { position: absolute; bottom: 80px; left: 0; right: 0; text-align: center; font: 28px \'Cairo\'; opacity: .8; }',
      /* magazine */
      S + ' { } ' + S + ' .mg-h { position: absolute; right: 80px; top: 60px; width: 640px; color: #1a1714; } ' + S + ' .mg-h small { font: 26px \'Amiri\'; } ' + S + ' .mg-h h1 { margin: 0; font: 700 160px/1.05 \'Amiri\'; } ' + S + ' .mg-h p { font: 30px/1.6 \'Amiri\'; margin: 10px 0; }',
      S + ' .mg-l { position: absolute; right: 80px; top: 500px; width: 640px; color: #1a1714; } ' + S + ' .mg-i { display: flex; gap: 30px; align-items: baseline; padding: 8px 0; border-bottom: 2px solid #1a1714; } ' + S + ' .mg-i span { font: 26px \'Amiri\'; color: ' + a + '; } ' + S + ' .mg-i b { font: 700 36px \'Amiri\'; }',
      S + ' .mg-i.nxf b, ' + S + ' .mg-i.nxf span { color: ' + a + '; } ' + S + ' .mg-i.nxf { border-bottom-color: ' + a + '; }',
      S + ' .mg-p { position: absolute; } ' + S + ' .mg-p.p1 { left: 60px; top: 60px; width: 560px; height: 700px; } ' + S + ' .mg-p.p2 { left: 650px; top: 60px; width: 440px; height: 420px; } ' + S + ' .mg-p.p3 { left: 650px; top: 510px; width: 440px; height: 510px; } ' + S + ' .mg-p.nxf { ' + ring + '}',
      S + ' .mg-clk { position: absolute; left: 90px; top: 800px; font: 800 130px \'ReadexPro\'; color: #1a1714; }',
      /* stack */
      S + ' .st-clk { position: absolute; left: 80px; top: 70px; } ' + S + ' .st-clk b { font: 800 110px/1 \'ReadexPro\'; } ' + S + ' .st-n { position: absolute; left: 80px; top: 330px; } ' + S + ' .st-n em { display: block; font: 700 40px \'Cairo\'; color: ' + a + '; font-style: normal; } ' + S + ' .st-n small { font: 28px \'Cairo\'; opacity: .85; }',
      S + ' .st-d { position: absolute; right: 120px; top: 120px; width: 1000px; height: 880px; } ' + S + ' .st-c { position: absolute; width: 760px; height: 300px; border-radius: 26px; overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,.6); transition: transform .3s; }',
      S + ' .st-c::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(0,0,0,0) 40%, rgba(0,0,0,.75)); } ' + S + ' .st-c b { position: absolute; right: 30px; top: 30px; font: 900 56px \'Cairo\'; z-index: 1; } ' + S + ' .st-c small { position: absolute; right: 30px; top: 110px; font: 26px \'Cairo\'; z-index: 1; max-width: 60%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      S + ' .st-c.nxf { z-index: 40 !important; transform: translateX(-120px) scale(1.06); ' + ring + '}',
      /* day */
      S + ' .dy-clk { position: absolute; right: 100px; top: 70px; text-align: right; } ' + S + ' .dy-c b { font: 800 110px/1 \'ReadexPro\'; display: block; } ' + S + ' .dy-c small { font: 30px \'Cairo\'; opacity: .85; }',
      S + ' .dy-ax { position: absolute; left: 100px; right: 100px; top: 500px; height: 4px; background: rgba(255,255,255,.35); border-radius: 2px; } ' + S + ' .dy-now { position: absolute; top: 470px; width: 4px; height: 64px; background: ' + a + '; border-radius: 2px; }',
      S + ' .dy-e { position: absolute; top: 380px; transform: translateX(-50%); text-align: center; width: 190px; } ' + S + ' .dy-e.dn { top: 530px; } ' + S + ' .dy-e::before { content: ""; position: absolute; left: 50%; margin-left: -12px; width: 24px; height: 24px; border-radius: 50%; background: #fff; top: 108px; } ' + S + ' .dy-e.dn::before { top: -42px; }',
      S + ' .dy-e b { display: block; font: 700 40px \'ReadexPro\'; } ' + S + ' .dy-e small { display: block; font: 24px \'Cairo\'; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } ' + S + ' .dy-e.on b { color: ' + a + '; } ' + S + ' .dy-e.nxf { color: ' + a + '; transform: translateX(-50%) scale(1.15); }',
      S + ' .dy-row { position: absolute; left: 60px; right: 60px; bottom: 60px; display: flex; gap: 22px; } ' + S + ' .dy-s { flex: 1; height: 260px; border-radius: 20px; position: relative; overflow: hidden; }',
      /* room tv */
      S + ' .rm-g { position: absolute; right: 80px; top: 70px; font: 900 90px \'Cairo\'; text-shadow: 0 6px 30px #000; } ' + S + ' .rm-g span { color: ' + a + '; }',
      S + ' .rm-tv { position: absolute; left: 1012px; top: 322px; width: 552px; height: 416px; background: rgba(5,6,10,.92); transform: perspective(2000px) rotateY(-4deg); border-radius: 4px; padding: 26px 30px; box-shadow: 0 0 60px rgba(79,160,255,.4); }',
      S + ' .rm-t { display: flex; justify-content: space-between; font: 700 30px \'ReadexPro\'; } ' + S + ' .rm-gr { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; margin-top: 22px; } ' + S + ' .rm-c { height: 140px; border-radius: 12px; position: relative; overflow: hidden; } ' + S + ' .rm-c b { font-size: 22px; right: 10px; bottom: 8px; }',
      /* bubbles */
      S + ' .bb-clk { position: absolute; right: 100px; top: 80px; text-align: right; } ' + S + ' .bb-clk b { font: 200 130px/1 \'ReadexPro\'; display: block; } ' + S + ' .bb-clk small { font: 32px \'Cairo\'; opacity: .85; }',
      S + ' .bb-g { position: absolute; left: 80px; top: 120px; width: 1000px; display: flex; flex-wrap: wrap; gap: 18px 22px; justify-content: center; } ' + S + ' .bb { width: 150px; height: 150px; border-radius: 50%; position: relative; overflow: hidden; background: rgba(255,255,255,.12); display: flex; flex-direction: column; align-items: center; justify-content: center; transition: transform .25s; }',
      S + ' .bb > i { position: absolute; inset: 0; background-size: cover; background-position: center; } ' + S + ' .bb > i::after { content: ""; position: absolute; inset: 0; background: rgba(0,0,0,.3); } ' + S + ' .bb img { width: 64px; height: 64px; object-fit: contain; }',
      S + ' .bb b { position: relative; z-index: 1; font: 700 20px \'Cairo\'; max-width: 120px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 2px 6px #000; } ' + S + ' .bb.nxf { transform: scale(1.25); z-index: 3; ' + ring + '}'
    ].join('\n');
  }
  return {
    add: function (id, name, desc, c) {
      NX.css(id, css(id, c));
      var t = {}; t[id] = function (d) { return L[c.lay](c, d); };
      var v = {}; v[id] = { bg: c.base || '#07080c', panel: c.panel || '#111318', ink: c.ink || '#ffffff', ink2: c.ink2 || 'rgba(255,255,255,.75)', acc: c.acc, acc2: c.acc2 || c.acc, line: 'rgba(255,255,255,.2)', font: "'Cairo',sans-serif", head: c.head || "'Cairo',sans-serif", r: c.r || '22px', dark: c.light ? 0 : 1, photo: c.photo ? img(c.photo) : '', sf: c.sf || '' };
      NX.reg({ list: [[id, name, desc, 'pro']], vars: v, T: t });
    }
  };
})();

FREE.add("pro_mag", "المجلة الفاخرة", "تخطيط مجلة: عنوان ضخم بخط كلاسيكي وصور غير متناظرة وأرقام للأقسام.", {"lay":"mag","acc":"#b3261e","base":"#f4efe6","panel":"#fbf7f0","ink":"#1a1714","ink2":"#5b5349","light":1,"head":"'Amiri',serif","r":"0px","sf":"rule"});
})();
