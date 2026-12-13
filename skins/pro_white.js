(function () {
/* The professional interfaces (ES5, shipped inside every pro_*.js of the online library).
   One engine, one config per interface: a photo background, its own menu (curve / glass / rail / top / dock / solid / under),
   a welcome, the real apps of the box (no قنواتي tile: its sections live in the menu) and real cards
   (continue watching, the newest films and series, the last channels). Every part opens something. */
var PRO = (function () {
  var H = NX.h, F = H.F, B = H.B, esc = H.esc, ic = H.ic;
  var NAV = [['home', 'home', 'الرئيسية'], ['m', 'film', 'الأفلام'], ['s', 'ser', 'المسلسلات'], ['live', 'live', 'القنوات المباشرة'], ['apps', 'apps', 'التطبيقات'], ['games', 'game', 'الألعاب'], ['my', 'fav', 'المفضلة'], ['set', 'set', 'الإعدادات']];
  var G = {
    home: '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>',
    film: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M3 7l3-4h3l-3 4m5 0l3-4h3l-3 4"/>',
    ser: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M8 2l4 4 4-4M10 10v5l4-2.5z"/>',
    live: '<circle cx="12" cy="12" r="2"/><path d="M8 8a6 6 0 000 8m8-8a6 6 0 010 8M5 5a10 10 0 000 14m14-14a10 10 0 010 14"/>',
    apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    game: '<path d="M6 8h12a4 4 0 014 4v2a3 3 0 01-5.2 2L15 14H9l-1.8 2A3 3 0 012 14v-2a4 4 0 014-4z"/><path d="M7 11v3M5.5 12.5h3"/>',
    fav: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
    set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
    srch: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'
  };
  function g(n, s, w) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round" style="flex:none">' + G[n] + '</svg>'; }
  function img(c, f) { if (!f) return ''; if (f.indexOf('p3:') === 0) return 'p3/' + f.slice(3); return NX.store.base + 'img/' + f; }
  function hexA(h, a) { var m = /^#([0-9a-f]{6})$/i.exec(h); if (!m) return h; var n = parseInt(m[1], 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  var NAVW = { curve: 340, glass: 356, rail: 150, solid: 360, under: 330 };
  function area(c) {
    var t = c.nav;
    if (t === 'curve') return { l: 40, r: 390, t: 40, b: 30 }; if (t === 'glass') return { l: 50, r: 410, t: 40, b: 40 }; if (t === 'rail') return { l: 50, r: 200, t: 40, b: 40 };
    if (t === 'top') return { l: 70, r: 70, t: 150, b: 40 }; if (t === 'dock') return { l: 70, r: 70, t: 40, b: 180 }; if (t === 'solid') return { l: 50, r: 410, t: 40, b: 40 }; if (t === 'under') return { l: 50, r: 380, t: 40, b: 40 };
    return { l: 70, r: 70, t: 40, b: 40 };
  }
  /* ---------------------------------------------------------------- the menu */
  function nav(c) {
    var t = c.nav, a = c.acc, ink = c.ink || '#fff';
    function items(fs, pad) { return NAV.map(function (n, i) { return F('h:' + n[0], 'pr-n' + (i === 0 ? ' on' : ''), g(n[1], fs) + '<b>' + n[2] + '</b>', ' style="padding:' + pad + 'px 30px"'); }).join(''); }
    var logo = '<div class="pr-logo">' + esc(c.logo || 'شاشتي') + '<i>' + (t === 'top' ? '●' : '.') + '</i></div>';
    var foot = c.foot === false ? '' : '<div class="pr-foot">' + (c.foot || 'مشاهدة أذكى<br>لحياة أجمل …') + '<i></i></div>';
    if (t === 'curve') return '<div class="pr-nav nv-curve">' + items(38, 17) + foot + '</div>';
    if (t === 'glass') return '<div class="pr-nav nv-glass">' + logo + items(34, 14) + foot + '</div>';
    if (t === 'rail') return '<div class="pr-nav nv-rail">' + NAV.map(function (n, i) { return F('h:' + n[0], 'pr-n' + (i === 0 ? ' on' : ''), g(n[1], 40) + '<b>' + n[2] + '</b>'); }).join('') + '</div>';
    if (t === 'top') return '<div class="pr-nav nv-top">' + logo + '<div class="pr-tabs">' + NAV.slice(0, 7).map(function (n, i) { return F('h:' + n[0], 'pr-n' + (i === 0 ? ' on' : ''), '<b>' + n[2].replace('القنوات المباشرة', 'البث المباشر') + '</b>'); }).join('') + '</div><div class="pr-tools">' + F('h:search', 'pr-n pr-ic', g('srch', 40)) + F('h:set', 'pr-n pr-ic', g('set', 40)) + '</div></div>';
    if (t === 'dock') return '<div class="pr-nav nv-dock">' + NAV.map(function (n, i) { return F('h:' + n[0], 'pr-n' + (i === 0 ? ' on' : ''), g(n[1], 38) + '<b>' + n[2] + '</b>'); }).join('') + '</div>';
    if (t === 'solid') return '<div class="pr-nav nv-solid">' + logo + items(34, 16) + foot + '</div>';
    if (t === 'under') return '<div class="pr-nav nv-under">' + items(34, 16) + foot + '</div>';
    return '';
  }
  /* ---------------------------------------------------------------- the welcome */
  function sub(c, d) {
    var s = (c.hero && c.hero.s) || '';
    if (s === '@pray') return d.next && d.next.n ? esc(d.next.n) + ' بعد ' + B('left') + ' · ' + esc(d.city) + ' ' + B('temp') : esc(d.city) + ' ' + B('temp');
    if (s === '@date') return B('day') + ' · ' + B('greg');
    if (s === '@match') { var m = H.match(d); return m.none ? 'لا توجد مباريات قريبة' : esc(m.h) + ' × ' + esc(m.a) + ' · ' + (m.state === 'in' ? esc(m.hs) + ' - ' + esc(m.as) + ' مباشر' : esc(m.when)); }
    return esc(s);
  }
  function cta(c) {
    if (c.noCta) return '';
    var k = c.ctaGo || 'resume', last = window.Hub && Hub.lastCh && Hub.lastCh();
    var t = k === 'resume' ? (last ? 'كمّل: ' + esc(last.n) : esc(c.cta || 'ابدأ المشاهدة')) : esc(c.cta || 'ابدأ المشاهدة');
    return F('h:' + (k === 'resume' && !last ? 'live' : k), 'pr-cta', '<span>' + g('play', 28) + '</span><b>' + t + '</b>');
  }
  function extra(c, d) {
    if (c.extra === 'mini') {
      var l = window.Hub && Hub.lastCh && Hub.lastCh();
      return F('h:' + (l ? 'resume' : 'live'), 'pr-mini', (l && l.logo ? '<img src="' + esc(l.logo) + '" alt="">' : g('live', 90, 1.6)) + '<em>' + (l ? '● آخر قناة' : '● مباشر') + '</em><b>' + (l ? esc(l.n) + ' · OK للمتابعة' : 'القنوات المباشرة · OK للفتح') + '</b>');
    }
    if (c.extra === 'wx') {
      var m = H.match(d);
      return '<div class="pr-wx">' +
        F('w:wx', 'pr-w', '<b>' + B('temp') + '</b><small>' + esc(d.wx ? d.wx.d : 'الطقس') + ' · ' + esc(d.city) + '</small>') +
        F('w:pray', 'pr-w pr-wa', '<b>' + esc(d.next.n || 'الصلاة') + '</b><small>بعد ' + B('left') + '</small>') +
        F('w:match', 'pr-w', '<b>' + (m.none ? '—' : m.state === 'in' ? esc(m.hs) + ' - ' + esc(m.as) : esc(m.when)) + '</b><small>' + (m.none ? 'لا توجد مباريات قريبة' : esc(m.h) + ' × ' + esc(m.a)) + '</small>') + '</div>';
    }
    return '';
  }
  /* ---------------------------------------------------------------- the apps of the box */
  var TS = { rect: [200, 128, '22px'], circle: [140, 140, '50%'], squircle: [150, 150, '42px'], tall: [180, 230, '26px'], wide: [250, 130, '18px'], pill: [230, 110, '60px'], sharp: [210, 130, '4px'] };
  function tile(a) {
    var lab = '<b>' + esc(a.label) + '</b>';
    if (a.banner) return '<i class="bn" style="background-image:url(\'' + esc(a.banner) + '\')"></i>';
    if (a.icon) return '<img src="' + esc(a.icon) + '" alt="">' + lab;
    return H.appIcon(a, 54, 1.8) + lab;
  }
  function appsRow(c, d) {
    var l = d.apps.filter(function (a) { return a.pkg !== '__live' && a.pkg !== '__vod'; });
    return '<div class="nx-track pr-tr"><div class="nx-rail">' + l.map(function (a) { return F('app:' + a.pkg, 'app pr-t' + (a.isNew ? ' new' : ''), tile(a)); }).join('') + '</div></div>';
  }
  /* ---------------------------------------------------------------- the cards: real things to watch, else the sections */
  var SEC = [['m', 'film', 'الأفلام', 'أحدث الأفلام'], ['s', 'ser', 'المسلسلات', 'كل المسلسلات'], ['live', 'live', 'البث المباشر', 'القنوات المجانية'], ['my', 'fav', 'المفضلة', 'قائمتي']];
  function cardsRow(c, W, Hh) {
    var st = c.cards || 'land', gp = 26, n = st === 'poster' ? Math.floor(W / (Hh * 0.68 + gp)) : st === 'wide' ? 3 : 4;
    var w = st === 'poster' ? Math.floor(Hh * 0.68) : Math.floor((W - gp * (n - 1)) / n);
    var l = window.Hub && Hub.cards ? Hub.cards(n) : [], out = '';
    if (l.length) out = l.map(function (x, i) {
      var bg = x.img ? 'background-image:url(\'' + esc(x.img) + '\');background-size:' + (x.k === 'ch' ? 'contain;background-repeat:no-repeat;background-position:center 30%' : 'cover') : '';
      return F('h:c' + i, 'pr-c' + (x.k === 'ch' ? ' ch' : ''), '<i style="' + bg + '"></i><div><b>' + esc(x.n) + '</b><small>' + esc(x.sub) + '</small></div><span>' + g('play', 18) + '</span>', ' style="width:' + w + 'px;height:' + Hh + 'px"');
    }).join('');
    if (l.length < n) out += SEC.slice(0, n - l.length).map(function (s) {
      return F('h:' + s[0], 'pr-c sec', '<em>' + g(s[1], st === 'poster' ? 70 : 84, 1.5) + '</em><div><b>' + s[2] + '</b><small>' + s[3] + '</small></div><span>' + g('play', 18) + '</span>', ' style="width:' + w + 'px;height:' + Hh + 'px"');
    }).join('');
    return { html: '<div class="pr-cr' + (st === 'poster' ? ' po' : '') + '">' + out + '</div>', real: l.length > 0 };
  }
  function lab(t) { return '<div class="pr-lab"><i></i>' + t + '</div>'; }
  /* ---------------------------------------------------------------- the whole screen */
  function T(c) {
    return function (d) {
      var A = area(c), W = 1920 - A.l - A.r, ts = TS[c.tiles || 'rect'], avail = 1080 - A.t - A.b, ch = c.cardH || 250;
      var heroH = c.heroH || Math.min(440, avail - (52 + ts[1] + 40 + (c.appsPanel ? 56 : 0)) - (52 + ch) - 24), tight = heroH < 400 && !c.heroFs;
      var hero = c.hero || { t: 'مرحباً', t2: 'بك', s: '' }, cr = cardsRow(c, W, ch);
      return '<div class="pr-bg" style="background-image:url(\'' + img(c, c.bg) + '\')' + (c.bgF ? ';filter:' + c.bgF : '') + '"></div><div class="pr-sh"></div>' +
        '<div class="pr-a" style="left:' + A.l + 'px;right:' + A.r + 'px;top:' + A.t + 'px;bottom:' + A.b + 'px">' +
        '<div class="pr-hero' + (tight ? ' tight' : '') + '" style="height:' + heroH + 'px">' +
        (c.noClock ? '' : '<div class="pr-clk"><b dir="ltr">' + B('hh') + ':' + B('mm') + '</b><small>' + B('day') + ' ، ' + B('greg') + '</small></div>') +
        '<div class="pr-ht"><div class="t1">' + esc(hero.t) + ' <span>' + esc(hero.t2) + '</span></div><div class="t2">' + sub(c, d) + '</div>' + cta(c) + '</div>' + extra(c, d) + '</div>' +
        '<div>' + lab(c.appsT || 'تطبيقاتك') + (c.appsPanel ? '<div class="pr-ap">' + appsRow(c, d) + '</div>' : appsRow(c, d)) + '</div>' +
        '<div>' + lab(cr.real ? 'كمّل المشاهدة والجديد' : 'الأقسام') + cr.html + '</div></div>' + nav(c);
    };
  }
  /* ---------------------------------------------------------------- its sheet */
  function css(id, c) {
    var S = '#nx[data-s=' + id + ']', a = c.acc, a2 = c.acc2 || a, ink = c.ink || '#fff', ai = c.actInk || '#fff', ts = TS[c.tiles || 'rect'], hf = c.heroF || "'Cairo'";
    var A = area(c), light = !!c.light;
    var r = [
      S + ' { background: ' + (c.base || '#07080c') + '; color: ' + ink + '; font-family: \'Cairo\', \'Tajawal\', sans-serif; }',
      S + ' .pr-bg { position: absolute; inset: 0; background-size: cover; background-position: ' + (c.bgPos || 'center') + '; }',
      S + ' .pr-sh { position: absolute; inset: 0; background: ' + (c.shade || 'linear-gradient(90deg,rgba(0,0,0,.8) 0%,rgba(0,0,0,.4) 35%,rgba(0,0,0,0) 60%),linear-gradient(0deg,rgba(0,0,0,.88) 0%,rgba(0,0,0,.5) 45%,rgba(0,0,0,0) 70%)') + '; }',
      S + ' .pr-a { position: absolute; display: flex; flex-direction: column; justify-content: space-between; direction: rtl; }',
      S + ' .pr-hero { position: relative; flex: none; }',
      S + ' .pr-clk { position: absolute; left: 0; top: 0; color: ' + ink + '; text-align: left; }',
      S + ' .pr-clk b { display: block; font: 700 64px/1 ' + (c.clockF || "'ReadexPro','Cairo'") + '; }',
      S + ' .pr-clk small { display: block; font: 400 26px \'Cairo\'; opacity: .85; margin-top: 8px; }',
      S + ' .pr-ht { position: absolute; ' + (c.heroPos || 'left:40px;top:150px') + '; text-align: left; color: ' + ink + '; max-width: 1000px; }',
      S + ' .pr-hero.tight .pr-ht { ' + (c.heroPos || 'left:40px;top:108px') + '; }',
      S + ' .pr-ht .t1 { font: ' + (/Lalezar|Rakkas|Aref|Baloo/.test(hf) ? 400 : 900) + ' ' + (c.heroFs || 118) + 'px/1.05 ' + hf + ', \'Cairo\'; text-shadow: 0 6px 30px rgba(0,0,0,' + (light ? 0 : 0.5) + '); white-space: nowrap; }',
      S + ' .pr-hero.tight .t1 { font-size: ' + (c.heroFs || 88) + 'px; }',
      S + ' .pr-ht .t1 span { color: ' + a + '; }',
      S + ' .pr-ht .t2 { font: 600 36px \'Cairo\'; margin-top: 14px; opacity: .92; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 900px; }',
      S + ' .pr-hero.tight .t2 { font-size: 30px; margin-top: 6px; }',
      S + ' .pr-cta { display: inline-flex; align-items: center; gap: 20px; margin-top: 34px; padding: 16px 40px 16px 22px; border-radius: 50px; background: ' + (c.ctaBg || '#fff') + '; color: ' + (c.ctaInk || '#111') + '; box-shadow: 0 0 0 4px ' + hexA(a, 0.33) + ', 0 14px 40px rgba(0,0,0,.5); max-width: 760px; }',
      S + ' .pr-hero.tight .pr-cta { margin-top: 18px; padding-top: 10px; padding-bottom: 10px; }',
      S + ' .pr-cta b { font: 800 34px \'Cairo\'; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      S + ' .pr-cta span { width: 62px; height: 62px; border-radius: 50%; background: ' + a + '; color: ' + ai + '; display: flex; align-items: center; justify-content: center; flex: none; }',
      S + ' .pr-cta.nxf { transform: scale(1.06); box-shadow: 0 0 0 6px ' + a + ', 0 18px 50px ' + hexA(a, 0.5) + '; }',
      S + ' .pr-mini { position: absolute; right: 0; top: 20px; width: 520px; height: 292px; border-radius: 24px; overflow: hidden; background: rgba(0,0,0,.55); box-shadow: 0 0 0 4px ' + a + ', 0 20px 50px rgba(0,0,0,.6); display: flex; align-items: center; justify-content: center; color: #fff; }',
      S + ' .pr-mini img { max-width: 60%; max-height: 55%; object-fit: contain; }',
      S + ' .pr-mini em { position: absolute; top: 14px; right: 14px; padding: 4px 14px; border-radius: 14px; background: #e11; font: 800 20px \'Cairo\'; font-style: normal; }',
      S + ' .pr-mini b { position: absolute; bottom: 0; left: 0; right: 0; padding: 14px 18px; background: linear-gradient(transparent, rgba(0,0,0,.85)); font: 800 26px \'Cairo\'; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      S + ' .pr-mini.nxf { transform: scale(1.04); box-shadow: 0 0 0 7px ' + a + ', 0 20px 50px rgba(0,0,0,.6); }',
      S + ' .pr-wx { position: absolute; ' + (c.wxPos || 'right:0;top:150px') + '; display: flex; gap: 18px; }',
      S + ' .pr-w { padding: 18px 26px; border-radius: 24px; background: rgba(0,0,0,.5); border: 2px solid rgba(255,255,255,.14); min-width: 200px; max-width: 300px; color: #fff; }',
      S + ' .pr-w b { display: block; font: 900 44px \'Cairo\'; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      S + ' .pr-w small { display: block; font: 400 22px \'Cairo\'; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      S + ' .pr-wa { border-color: ' + a + '; } ' + S + ' .pr-wa b { color: ' + a + '; }',
      S + ' .pr-w.nxf { background: ' + a + '; color: ' + ai + '; border-color: ' + a + '; transform: scale(1.05); } ' + S + ' .pr-w.nxf b { color: ' + ai + '; }',
      S + ' .pr-lab { display: flex; align-items: center; gap: 16px; font: 700 34px \'Cairo\'; color: ' + ink + '; margin: 0 6px 18px; }',
      S + ' .pr-lab i { width: 8px; height: 38px; border-radius: 4px; background: ' + a + '; }',
      S + ' .pr-tr { padding: 20px 20px; margin: -20px -20px; }',
      S + ' .pr-tr .nx-rail { gap: 26px; align-items: center; }',
      S + ' .pr-ap { padding: 26px; border-radius: 30px; background: ' + (c.appsPanel || 'none') + '; border: 2px solid rgba(255,255,255,.1); }',
      S + ' .pr-t { width: ' + ts[0] + 'px; height: ' + ts[1] + 'px; border-radius: ' + ts[2] + '; background: ' + (light ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.12)') + '; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,' + (light ? 0.12 : 0.4) + '); color: ' + (light ? ink : '#fff') + '; }',
      S + ' .pr-t img { width: ' + Math.round(Math.min(ts[0], ts[1]) * 0.5) + 'px; height: ' + Math.round(Math.min(ts[0], ts[1]) * 0.5) + 'px; object-fit: contain; }',
      S + ' .pr-t .bn { position: absolute; inset: 0; background-size: cover; background-position: center; }',
      S + ' .pr-t b { font: 700 ' + (ts[1] < 120 ? 20 : 22) + 'px \'Cairo\'; max-width: 88%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: center; }',
      S + ' .pr-t.nxf { transform: scale(1.08); box-shadow: 0 0 0 5px ' + a + ', 0 18px 40px ' + hexA(a, 0.4) + '; }',
      S + ' .pr-cr { display: flex; gap: 26px; }',
      S + ' .pr-c { flex: none; position: relative; border-radius: ' + (c.cardR || '26px') + '; overflow: hidden; background: linear-gradient(135deg, ' + hexA(a, 0.55) + ', rgba(0,0,0,.6)); box-shadow: 0 14px 30px rgba(0,0,0,.5); color: #fff; }',
      S + ' .pr-c > i { position: absolute; inset: 0; background-position: center; }',
      S + ' .pr-c.ch > i { background-color: rgba(255,255,255,.08); inset: 10% 15% 34%; }',
      S + ' .pr-c::after { content: ""; position: absolute; inset: 0; background: linear-gradient(transparent 45%, rgba(0,0,0,.85)); }',
      S + ' .pr-c > em { position: absolute; top: 22%; left: 0; right: 0; display: flex; justify-content: center; color: #fff; opacity: .9; z-index: 1; }',
      S + ' .pr-c > div { position: absolute; right: 22px; left: 78px; bottom: 18px; z-index: 1; min-width: 0; }',
      S + ' .pr-c b { display: block; font: 700 32px/1.25 \'Cairo\'; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      /* posters are narrow: the name gets the whole width and two lines, never cut in the middle of a word */
      S + ' .pr-cr.po .pr-c > div { left: 14px; right: 14px; bottom: 14px; } ' + S + ' .pr-cr.po .pr-c > span { display: none; }',
      S + ' .pr-cr.po .pr-c b { font-size: 24px; line-height: 1.3; white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }',
      S + ' .pr-cr.po .pr-c small { font-size: 19px; }',
      S + ' .pr-c small { display: block; font: 400 22px \'Cairo\'; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      S + ' .pr-c > span { position: absolute; left: 20px; bottom: 22px; width: 44px; height: 44px; border-radius: 50%; background: rgba(255,255,255,.15); border: 2px solid rgba(255,255,255,.5); display: flex; align-items: center; justify-content: center; z-index: 1; }',
      S + ' .pr-c.nxf { transform: scale(1.04); box-shadow: 0 0 0 5px ' + a + ', 0 20px 40px rgba(0,0,0,.6); }',
      /* the menu */
      S + ' .pr-nav { position: absolute; direction: rtl; color: ' + ink + '; }',
      S + ' .pr-n { display: flex; align-items: center; gap: 22px; color: ' + ink + '; opacity: .88; }',
      S + ' .pr-n b { font: 700 31px \'Cairo\'; white-space: nowrap; }',
      S + ' .pr-n.on { opacity: 1; color: ' + a + '; }',
      S + ' .pr-n.nxf { opacity: 1; background: ' + a + '; color: ' + ai + '; }',
      S + ' .pr-logo { font: 900 42px ' + (c.logoF || "'Cairo'") + '; color: ' + ink + '; white-space: nowrap; } ' + S + ' .pr-logo i { color: ' + a + '; font-style: normal; }',
      S + ' .pr-foot { position: absolute; bottom: 40px; right: 40px; left: 20px; opacity: .85; font: 600 26px/1.4 \'Cairo\'; } ' + S + ' .pr-foot i { display: block; height: 4px; width: 140px; margin-top: 10px; border-radius: 2px; background: ' + a + '; }',
      S + ' .nv-curve { right: 0; top: 0; bottom: 0; width: 340px; background: ' + (c.navBg || 'linear-gradient(90deg,rgba(13,15,20,.93),#05060a)') + '; border-radius: ' + (c.navR || '260px 0 0 260px / 540px 0 0 540px') + '; box-shadow: -14px 0 0 ' + hexA(a, 0.8) + ', -30px 0 60px rgba(0,0,0,.6); padding-top: 150px; }',
      S + ' .nv-curve .pr-n.nxf { background: linear-gradient(90deg, ' + a + ', ' + a2 + '); border-radius: 46px 0 0 46px; box-shadow: 0 0 30px ' + hexA(a, 0.66) + '; }',
      S + ' .nv-glass { right: 36px; top: 36px; bottom: 36px; width: 330px; background: ' + (c.navBg || 'rgba(11,13,20,.66)') + '; border: 2px solid rgba(255,255,255,.13); border-radius: 44px; padding-top: 130px; box-shadow: 0 30px 80px rgba(0,0,0,.5); }',
      S + ' .nv-glass .pr-logo { position: absolute; top: 44px; right: 40px; }',
      S + ' .nv-glass .pr-n { margin: 0 18px; padding-right: 22px !important; border-radius: 30px; }',
      S + ' .nv-glass .pr-n b { font-size: 29px; }',
      S + ' .nv-glass .pr-n.nxf { box-shadow: 0 10px 30px ' + hexA(a, 0.5) + '; }',
      S + ' .nv-rail { right: 0; top: 0; bottom: 0; width: 150px; background: ' + (c.navBg || 'rgba(5,7,12,.86)') + '; border-left: 2px solid rgba(255,255,255,.08); padding-top: 150px; display: flex; flex-direction: column; align-items: center; gap: 20px; }',
      S + ' .nv-rail .pr-n { position: relative; width: 86px; height: 86px; border-radius: ' + (c.railR || '26px') + '; justify-content: center; }',
      S + ' .nv-rail .pr-n b { display: none; position: absolute; right: 110px; padding: 10px 26px; border-radius: 30px; background: ' + a + '; color: ' + ai + '; font-size: 30px; }',
      S + ' .nv-rail .pr-n.nxf { box-shadow: 0 0 34px ' + a + '; } ' + S + ' .nv-rail .pr-n.nxf b { display: block; }',
      S + ' .nv-top { left: 0; right: 0; top: 0; height: 130px; display: flex; align-items: center; justify-content: space-between; padding: 0 70px; background: ' + (c.navBg || 'linear-gradient(rgba(0,0,0,.8),rgba(0,0,0,0))') + '; }',
      S + ' .pr-tabs { display: flex; gap: 10px; } ' + S + ' .nv-top .pr-n { padding: 14px 28px; border-radius: 40px; } ' + S + ' .nv-top .pr-n b { font-size: 30px; }',
      S + ' .pr-tools { display: flex; gap: 14px; } ' + S + ' .nv-top .pr-ic { padding: 12px; border-radius: 50%; }',
      S + ' .nv-top .pr-n.nxf { box-shadow: 0 8px 30px ' + hexA(a, 0.5) + '; }',
      S + ' .nv-dock { left: 50%; transform: translateX(-50%); bottom: 34px; height: 120px; display: flex; align-items: center; gap: 12px; padding: 0 24px; border-radius: 60px; background: ' + (c.navBg || 'rgba(11,13,20,.73)') + '; border: 2px solid rgba(255,255,255,.13); box-shadow: 0 20px 60px rgba(0,0,0,.6); }',
      S + ' .nv-dock .pr-n { gap: 14px; padding: 0 22px; height: 84px; border-radius: 42px; } ' + S + ' .nv-dock .pr-n b { display: none; font-size: 30px; }',
      S + ' .nv-dock .pr-n.nxf { padding: 0 30px; } ' + S + ' .nv-dock .pr-n.nxf b { display: block; }',
      S + ' .nv-solid { right: 0; top: 0; bottom: 0; width: 360px; background: ' + (c.navBg || '#0c0d10') + '; padding-top: 140px; border-left: 6px solid ' + a + '; }',
      S + ' .nv-solid .pr-logo { position: absolute; top: 50px; right: 40px; }',
      S + ' .nv-solid .pr-n.nxf { background: ' + hexA(a, 0.2) + '; color: ' + ink + '; border-right: 10px solid ' + a + '; padding-right: 20px !important; }',
      S + ' .nv-under { right: 0; top: 0; bottom: 0; width: 330px; padding-top: 150px; background: ' + (c.navBg || 'linear-gradient(270deg,rgba(0,0,0,.85),rgba(0,0,0,0))') + '; }',
      S + ' .nv-under .pr-n.nxf { background: none; color: ' + a + '; } ' + S + ' .nv-under .pr-n.nxf b { border-bottom: 4px solid ' + a + '; }'
    ];
    if (/Baloo/.test(hf)) r.unshift("@font-face { font-family: 'Baloo'; src: url('fonts/BalooBhaijaan2.ttf'); }");
    return r.join('\n');
  }
  return {
    add: function (id, name, desc, c) {
      NX.css(id, css(id, c));
      var t = {}; t[id] = T(c);
      var v = {}; v[id] = { bg: c.base || '#07080c', panel: c.navBg && /^#[0-9a-f]{6}$/i.test(c.navBg) ? c.navBg : (c.light ? '#ffffff' : '#111318'), ink: c.ink || '#ffffff', ink2: c.light ? 'rgba(15,23,42,.7)' : 'rgba(255,255,255,.75)', acc: c.acc, acc2: c.acc2 || c.acc, line: 'rgba(255,255,255,.2)', font: "'Cairo',sans-serif", head: c.heroF || "'Cairo',sans-serif", r: c.cardR || '26px', dark: c.light ? 0 : 1, photo: img(c, c.bg), side: 'own', sf: { glass: 'glass', curve: 'curve', solid: 'solid', under: 'under', rail: 'neon' }[c.nav] || '' };
      NX.reg({ list: [[id, name, desc, 'pro']], vars: v, T: t });
    }
  };
})();

PRO.add("pro_white", "الصباح الأبيض", "نسخة نهارية فاتحة: ضباب أبيض، حروف داكنة، وشريط أبيض بتحديد أزرق.", {"bg":"p3:b20.jpg","nav":"glass","acc":"#2563eb","ink":"#0f172a","navBg":"rgba(255,255,255,.8)","shade":"linear-gradient(90deg,rgba(255,255,255,.87) 0%,rgba(255,255,255,.6) 35%,rgba(255,255,255,0) 62%),linear-gradient(0deg,rgba(255,255,255,.93) 0%,rgba(255,255,255,.6) 45%,rgba(255,255,255,0) 70%)","base":"#f5f5f5","light":1,"hero":{"t":"صباح","t2":"النور","s":"@date"},"ctaBg":"#0f172a","ctaInk":"#fff","tiles":"circle"});
})();
