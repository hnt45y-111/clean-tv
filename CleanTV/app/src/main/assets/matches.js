/* «المباريات»: yesterday's, today's and the coming days' matches with the channel, the score, the scorers, the line-ups,
   the match statistics and the league table, in the blue «دليل الرسيفر» look.
   Source: Yallakora's match centre, read as text (unofficial, best effort). Sofascore was the source before, but it answers 403
   to the app, which left every day empty. Times on Yallakora are Cairo's and are turned into the screen's own clock.
   The screen only shows; what is followed is set in the home screen settings (المباريات). ES5 only. */
(function () {
  'use strict';
  var YK = 'https://www.yallakora.com';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function h12(h, m) { return ((h % 12) || 12) + ':' + two(m) + (h < 12 ? ' ص' : ' م'); }   /* the 12-hour clock: 9:30 م */
  function hm(t) { var d = new Date(t); return h12(d.getHours(), d.getMinutes()); }
  function fetchText(u) {
    var p = window.__fetchText ? window.__fetchText(u) : fetch(u).then(function (r) { return r.text(); });
    return p.then(function (t) { t = String(t || ''); if (t.indexOf('ERR:') === 0) throw new Error(t); return t; });
  }
  function cfg() { try { return (JSON.parse(localStorage.getItem('settings') || '{}').mt) || {}; } catch (e) { return {}; } }
  function strip(s) { return String(s || '').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
  function img(u) { return u ? String(u).replace(/\\/g, '/').replace(/ /g, '%20') : ''; }
  function nk(s) { return String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^ال|\sال/g, ' ').replace(/fc|sc|cf|club|نادي|منتخب/g, '').replace(/[^a-z0-9ء-ي]+/g, ''); }

  var st = { on: false, day: 0, i: 0, o: 0, z: 'list', tab: 0, sc: 0, rows: [], ev: [], det: {}, tb: {}, busy: false, t: 0, err: '' };
  var ROWS = 9, TABS = ['الملخص', 'الإحصائيات', 'التشكيلة', 'الترتيب'];

  /* ---------------------------------------------------------------- time: Yallakora writes Cairo's clock */
  function lastDow(y, m, dow) { var d = new Date(Date.UTC(y, m + 1, 0)); while (d.getUTCDay() !== dow) d.setUTCDate(d.getUTCDate() - 1); return d.getUTCDate(); }
  function cairoOff(y, m, d) {   /* m 0-based; Egypt keeps summer time from the last Friday of April to the last Thursday of October */
    var a = Date.UTC(y, 3, lastDow(y, 3, 5)), b = Date.UTC(y, 9, lastDow(y, 9, 4)), t = Date.UTC(y, m, d);
    return t >= a && t <= b ? 3 : 2;
  }
  function dayDate(off) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + off); return d; }
  function kickoff(d, time) {
    var m = String(time || '').match(/(\d{1,2}):(\d{2})/); if (!m) return 0;
    var y = d.getFullYear(), mo = d.getMonth(), da = d.getDate();
    return Date.UTC(y, mo, da, +m[1], +m[2]) - cairoOff(y, mo, da) * 3600000;
  }

  /* ---------------------------------------------------------------- parsing (pure functions, tested in node) */
  function parseDay(h, d) {
    var out = [], blocks = String(h || '').split(/<div class="[^"]*\bmatchCard\b[^"]*">/);
    for (var b = 1; b < blocks.length; b++) {
      var B = blocks[b];
      var lg = strip((B.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1]);
      var lgImg = img((B.match(/class="imgCntnr">\s*<img src="([^"]+)"/) || [])[1]);
      var stUrl = ((B.match(/href="(\/(?:tour|group)-standing\/[^"#]+)/) || [])[1] || '').replace(/\)+$/, '');
      var re = /<div liveScoreMatchId="(\d+)" class="item ([a-zA-Z]*) ?liItem">([\s\S]*?)(?=<div liveScoreMatchId=|$)/g, m;
      while ((m = re.exec(B))) {
        var p = m[3];
        var A = p.match(/class="teams teamA">[\s\S]*?<img src="([^"]*)"[\s\S]*?<p>([\s\S]*?)<\/p>/) || [];
        var Bt = p.match(/class="teams teamB">[\s\S]*?<img src="([^"]*)"[\s\S]*?<p>([\s\S]*?)<\/p>/) || [];
        if (!A[2] || !Bt[2]) continue;
        var sc = []; p.replace(/<span class="score">([^<]*)<\/span>/g, function (x, v) { sc.push(v.trim()); });
        var time = strip((p.match(/<span class="time">([^<]*)<\/span>/) || [])[1]);
        var stTxt = strip((p.match(/class="matchStatus">([\s\S]*?)<\/div>/) || [])[1]);
        var cls = m[2], state = cls === 'finish' ? 'post' : cls === 'future' ? 'pre' : 'live';
        if (/انتهت/.test(stTxt)) state = 'post'; else if (/مؤجل|ملغ/.test(stTxt)) state = 'off';
        var href = (p.match(/href="([^"]*\/match\/[^"#]*)/) || [])[1] || '';
        out.push({ id: m[1], lg: lg, lgImg: lgImg, stUrl: stUrl ? YK + stUrl : '', href: href ? (href.charAt(0) === '/' ? YK + href : href) : '',
          ch: strip((p.match(/class="channel[^"]*">([\s\S]*?)<\/div>/) || [])[1]), round: strip((p.match(/class="date">([\s\S]*?)<\/div>/) || [])[1]),
          status: stTxt, state: state, a: { n: strip(A[2]), img: img(A[1]) }, b: { n: strip(Bt[2]), img: img(Bt[1]) },
          sa: /^\d+$/.test(sc[0] || '') ? +sc[0] : null, sb: /^\d+$/.test(sc[1] || '') ? +sc[1] : null, time: time, at: kickoff(d, time) });
      }
    }
    return out;
  }
  function parseMatch(h) {
    h = String(h || ''); var r = { goals: [], com: '', stad: '', ref: '', date: '' };
    function side(cls) {
      var i = h.indexOf('class="team ' + cls + ' playerScorers"'); if (i < 0) return;
      var j = h.indexOf(cls === 'teamA' ? 'class="resultDiv playerScorers"' : 'class="tabs"', i); var s = h.slice(i, j > 0 ? j : i + 6000);
      var g = /<div class="goal ([^"]*)">([\s\S]*?)<\/div>/g, m;
      while ((m = g.exec(s))) {
        var who = strip((m[2].match(/class="playerName">([\s\S]*?)<\/span>/) || [])[1]), mins = [];
        m[2].replace(/<span class="time">([^<]*)<\/span>/g, function (x, v) { if (v.trim()) mins.push(v.trim()); });
        if (who) r.goals.push({ home: cls === 'teamA', who: who, min: mins.join('، '), og: /owngoal/.test(m[1]), pen: /penalty/i.test(m[1]) });
      }
    }
    side('teamA'); side('teamB');
    var t = strip(h);
    function after(re) { var m = t.match(re); return m ? m[1].replace(/^[:\-–\s]+/, '').trim() : ''; }
    r.com = after(/المعلق\s*[:：]?\s*([^|،\n]{3,40}?)(?:\s{2}|$| الملعب| الحكم| القناة)/);
    r.stad = after(/(?:الملعب|الاستاد|ستاد)\s*[:：]\s*([^|،\n]{3,50}?)(?:\s{2}|$| المعلق| الحكم| القناة)/);
    r.ref = after(/الحكم\s*[:：]\s*([^|،\n]{3,40}?)(?:\s{2}|$| المعلق| الملعب| القناة)/);
    r.date = strip((h.match(/class="tourNameBtn matchDateInfo">([\s\S]*?)<\/div>/) || [])[1]);
    return r;
  }
  function parseSquad(h) {
    h = String(h || '').replace(/<script[\s\S]*?<\/script>/g, '');
    var r = { a: { form: '', coach: '', main: [], sub: [] }, b: { form: '', coach: '', main: [], sub: [] } };
    var f = []; h.replace(/class="team(A|B) form(\d)(\d)(\d)(\d?)/g, function (x, s, a, b, c, d) { f.push([s, [a, b, c, d].filter(function (v) { return v; }).join('-')]); });
    f.forEach(function (x) { r[x[0] === 'A' ? 'a' : 'b'].form = r[x[0] === 'A' ? 'a' : 'b'].form || x[1]; });
    var co = []; h.replace(/class="coach"><span>([^<]*)<\/span>/g, function (x, v) { co.push(v.trim()); }); r.a.coach = co[0] || ''; r.b.coach = co[1] || '';
    function players(s) { var o = [], m, re = /<div class="playerNum">([^<]*)<\/div>\s*<p class="playerName">([^<]*)<\/p>/g; while ((m = re.exec(s))) o.push({ n: m[1].trim(), name: m[2].trim() }); return o; }
    function part(kind) {
      var i = h.indexOf('class="matchSquad ' + kind + '"'); if (i < 0) return;
      /* the team A list comes first, then <div class="teamB"> with team B's own matchSquad of the same kind */
      var j = h.indexOf('class="matchSquad ' + kind + '"', i + 10), sa = h.slice(i, j > 0 ? j : i + 20000), sb = '';
      if (j > 0) { var e1 = h.indexOf('<h3', j), e2 = h.indexOf('class="matchSquad', j + 10), e = Math.min(e1 > 0 ? e1 : 1e9, e2 > 0 ? e2 : 1e9); sb = h.slice(j, e < 1e9 ? e : j + 20000); }
      var ka = kind === 'main' ? 'main' : 'sub';
      r.a[ka] = players(sa); r.b[ka] = players(sb);
    }
    part('main'); part('sub');
    return r;
  }
  function parseStats(h) {
    var o = [], m, re = /<div class="team teamA">\s*([^<]*?)\s*<\/div>\s*<div class="desc">([^<]*)<\/div>\s*<div class="team teamB">\s*([^<]*?)\s*<\/div>/g;
    while ((m = re.exec(String(h || '')))) o.push({ k: m[2].trim(), a: m[1].trim(), b: m[3].trim() });
    return o;
  }
  function parseTable(h) {
    var o = [], parts = String(h || '').split(/<div class="wRow"/);
    for (var i = 1; i < parts.length; i++) {
      var p = parts[i], d = [];
      p.replace(/<div class="item dtls">\s*([^<]*?)\s*<\/div>/g, function (x, v) { d.push(v.trim()); });
      var nm = strip((p.match(/<p>([\s\S]*?)<\/p>/) || [])[1]);
      if (!nm || d.length < 7) continue;
      o.push({ pos: strip((p.match(/class="item arrng">([\s\S]*?)<\/div>/) || [])[1]), n: nm, img: img((p.match(/<img src="([^"]*)"/) || [])[1]), p: d[0], w: d[1], dr: d[2], l: d[3], gf: d[4], ga: d[5], pts: d[6] });
    }
    return o;
  }

  /* ---------------------------------------------------------------- data */
  function follows(e, teams) {
    if (!teams || !teams.length) return false;
    var n = [nk(e.a.n), nk(e.b.n)];
    return teams.some(function (t) { t = nk(t); return t && n.some(function (y) { return y && (y === t || (t.length > 3 && y.indexOf(t) >= 0)); }); });
  }
  function load() {
    if (st.busy) return; st.busy = true; st.err = '';
    var day = st.day, d = dayDate(day);
    fetchText(YK + '/matches-center/?date=' + (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear()).then(function (h) {
      if (day !== st.day) { st.busy = false; return load(); }
      var list = parseDay(h, d), teams = cfg().teams || [];
      list.forEach(function (e, i) { e._f = follows(e, teams); e._o = i; });
      list.sort(function (a, b) { return (b._f - a._f) || (a._o - b._o); });
      if (!list.length && !/matchCard|noLiveMatch/.test(h)) st.err = 'تعذّرت قراءة صفحة المباريات، حاول بعد قليل';
      st.ev = list; st.t = Date.now(); st.busy = false; build(); draw();
    }, function () { st.busy = false; st.err = 'تعذّر جلب المباريات، تحقّق من الإنترنت'; draw(); });
  }
  var detT = null;
  function details(e, full) {
    clearTimeout(detT); if (!e) return;
    var D = st.det[e.id], fresh = D && Date.now() - D.t < (e.state === 'live' ? 30000 : 600000);
    if (fresh && (!full || D.full)) return;
    detT = setTimeout(function () {
      D = st.det[e.id] = st.det[e.id] || {}; D.t = Date.now();
      if (e.href) fetchText(e.href).then(function (h) { D.m = parseMatch(h); draw(); }, function () {});
      if (!full) return;
      D.full = true;
      fetchText(YK + '/Match/EuroMatchStats2?matchID=' + e.id).then(function (h) { D.stats = parseStats(h); draw(); }, function () { D.stats = []; draw(); });
      fetchText(YK + '/Match/Matchsquad2?matchID=' + e.id).then(function (h) { D.sq = parseSquad(h); draw(); }, function () { D.sq = null; draw(); });
      if (e.stUrl && !st.tb[e.stUrl]) { st.tb[e.stUrl] = { rows: null }; fetchText(e.stUrl).then(function (h) { st.tb[e.stUrl] = { rows: parseTable(h), t: Date.now() }; draw(); }, function () { st.tb[e.stUrl] = { rows: [] }; draw(); }); }
    }, full ? 0 : 300);
  }

  /* ---------------------------------------------------------------- drawing */
  function build() {
    var rows = [], lastLg = '';
    st.ev.forEach(function (e) {
      var lg = e._f ? 'فرقك' : e.lg;
      if (lg !== lastLg) { rows.push({ h: 1, n: lg, img: e._f ? '' : e.lgImg }); lastLg = lg; }
      rows.push({ e: e });
    });
    st.rows = rows;
    if (st.i >= rows.length || (rows[st.i] && rows[st.i].h)) st.i = nextIdx(-1, 1);
  }
  function nextIdx(i, d) { for (var j = i + d; j >= 0 && j < st.rows.length; j += d) if (!st.rows[j].h) return j; return i < 0 ? 0 : i; }
  function logo(t) { return '<span class="mt-lg"><b>' + esc(String(t.n).slice(0, 2)) + '</b>' + (t.img ? '<img src="' + esc(t.img) + '" alt="" onload="this.parentNode.className+=\' im\'" onerror="this.parentNode.removeChild(this)">' : '') + '</span>'; }
  function mid(e) {
    if (e.state === 'pre') return '<b class="mt-t">' + (e.at ? hm(e.at) : esc(e.time)) + '</b>';
    if (e.state === 'off') return '<b class="mt-t x">' + esc(e.status || 'مؤجلة') + '</b>';
    return '<b class="mt-s"><i>' + (e.sa == null ? 0 : e.sa) + '</i><u>-</u><i>' + (e.sb == null ? 0 : e.sb) + '</i></b><small class="' + (e.state === 'live' ? 'lv' : '') + '">' + (e.state === 'live' ? '● ' + esc(e.status || 'مباشر') : 'انتهت') + '</small>';
  }
  function draw() {
    if (!st.on) return;
    var dd = ['أمس', 'اليوم', 'بكرة', 'بعد بكرة'], d0 = new Date();
    $('mtHm').textContent = h12(d0.getHours(), d0.getMinutes());
    var th = ''; [-1, 0, 1, 2].forEach(function (d) { th += '<span class="mt-day' + (d === st.day ? ' on' : '') + (st.z === 'day' && d === st.day ? ' focus' : '') + '">' + dd[d + 1] + '</span>'; });
    $('mtDays').innerHTML = th;
    $('mtModal').classList.toggle('mt-full', st.z === 'det');
    if (st.i < st.o) st.o = st.i; if (st.i >= st.o + ROWS) st.o = st.i - ROWS + 1; if (st.o > 0 && st.rows[st.o - 1] && st.rows[st.o - 1].h && st.i - (st.o - 1) < ROWS) st.o--;
    var h = '';
    for (var k = st.o; k < Math.min(st.rows.length, st.o + ROWS); k++) {
      var R = st.rows[k];
      if (R.h) { h += '<div class="mt-h">' + (R.img ? '<img src="' + esc(R.img) + '" alt="" onerror="this.style.display=\'none\'">' : '') + esc(R.n) + '</div>'; continue; }
      var e = R.e, sub = e.ch ? (e.state === 'live' ? '<b class="lv">● ' + esc(e.status || 'مباشر') + '</b>  ·  ' : e.state === 'post' ? 'انتهت  ·  ' : '') + '📺 ' + esc(e.ch) : '';
      h += '<div class="mt-r' + (k === st.i && st.z === 'list' ? ' focus' : '') + (e.state === 'live' ? ' live' : '') + (sub ? ' hs' : '') + '"><div class="mt-tm">' + logo(e.a) + '<b>' + esc(e.a.n) + '</b></div><div class="mt-mid">' + mid(e) + '</div><div class="mt-tm aw"><b>' + esc(e.b.n) + '</b>' + logo(e.b) + '</div>' + (sub ? '<div class="mt-sub">' + sub + '</div>' : '') + '</div>';
    }
    if (!st.rows.length) h = '<div class="mt-empty">' + (st.busy ? 'جارٍ جلب المباريات…' : st.err || 'لا توجد مباريات في هذا اليوم') + '</div>';
    $('mtList').innerHTML = h;
    drawDet();
  }
  function info(k, v) { return v ? '<p><em>' + k + '</em><span>' + esc(v) + '</span></p>' : ''; }
  function goalsHtml(D) {
    var g = (D.m && D.m.goals) || []; if (!g.length) return '';
    return '<div class="mt-inc">' + g.map(function (x) { return '<p class="' + (x.home ? 'h' : 'a') + '"><span>⚽ ' + esc(x.who) + (x.og ? ' (عكسي)' : x.pen ? ' (جزاء)' : '') + '</span><em>' + esc(x.min) + "'</em></p>"; }).join('') + '</div>';
  }
  function head(e) {
    return '<small class="mt-k">' + esc(e.lg) + (e.round ? ' · ' + esc(e.round) : '') + '</small>' +
      '<div class="mt-big"><div>' + logo(e.a) + '<b>' + esc(e.a.n) + '</b></div><div class="mt-mid">' + mid(e) + '</div><div>' + logo(e.b) + '<b>' + esc(e.b.n) + '</b></div></div>';
  }
  function summary(e, D) {
    var M = D.m || {}, when = e.at ? hm(e.at) + ' بتوقيت شاشتك' : e.time;
    return '<div class="mt-info">' + info('الموعد', when) + info('القناة الناقلة', e.ch || 'غير معلنة') + info('المعلق', M.com) + info('الملعب', M.stad) + info('الحكم', M.ref) + info('البطولة', e.lg) + info('الجولة', e.round) + info('الحالة', e.status) + '</div>' + goalsHtml(D);
  }
  function statsHtml(D) {
    if (!D.stats) return '<div class="mt-wait">جاري جلب الإحصائيات…</div>';
    if (!D.stats.length) return '<div class="mt-wait">الإحصائيات تنزل أول ما تبدي المباراة</div>';
    return '<div class="mt-st">' + D.stats.map(function (s) {
      var a = parseFloat(s.a) || 0, b = parseFloat(s.b) || 0, t = a + b, pa = t ? Math.round(a / t * 100) : 50;
      return '<div class="mt-sr"><b>' + esc(s.a) + '</b><span>' + esc(s.k) + '</span><b>' + esc(s.b) + '</b><i><u style="width:' + pa + '%"></u></i></div>';
    }).join('') + '</div>';
  }
  function squadHtml(e, D) {
    var S = D.sq;
    if (S === undefined) return '<div class="mt-wait">جاري جلب التشكيلة…</div>';
    if (!S || (!S.a.main.length && !S.b.main.length)) return '<div class="mt-wait">التشكيلة تنعلن قبل المباراة بساعة تقريباً</div>';
    function col(t, x) {
      return '<div class="mt-xi"><h4>' + esc(t.n) + (x.form ? ' <small>' + esc(x.form) + '</small>' : '') + '</h4>' +
        x.main.map(function (p) { return '<p><i>' + esc(p.n) + '</i>' + esc(p.name) + '</p>'; }).join('') +
        (x.sub.length ? '<h5>الاحتياط</h5>' + x.sub.slice(0, 9).map(function (p) { return '<p class="s"><i>' + esc(p.n) + '</i>' + esc(p.name) + '</p>'; }).join('') : '') +
        (x.coach ? '<h5>المدرب · ' + esc(x.coach) + '</h5>' : '') + '</div>';
    }
    return '<div class="mt-xis">' + col(e.a, S.a) + col(e.b, S.b) + '</div>';
  }
  function tableHtml(e) {
    var T = e.stUrl && st.tb[e.stUrl];
    if (!e.stUrl) return '<div class="mt-wait">لا يوجد جدول ترتيب لهذه البطولة</div>';
    if (!T || !T.rows) return '<div class="mt-wait">جاري جلب جدول الترتيب…</div>';
    if (!T.rows.length) return '<div class="mt-wait">تعذّرت قراءة جدول الترتيب</div>';
    var na = nk(e.a.n), nb = nk(e.b.n);
    return '<div class="mt-tb"><p class="hd"><i>#</i><b>الفريق</b><span>لعب</span><span>فاز</span><span>تعادل</span><span>خسر</span><span>له</span><span>عليه</span><span>نقاط</span></p>' +
      T.rows.map(function (r) { var me = nk(r.n), on = me && (me === na || me === nb || na.indexOf(me) >= 0 || nb.indexOf(me) >= 0);
        return '<p' + (on ? ' class="me"' : '') + '><i>' + esc(r.pos) + '</i><b>' + (r.img ? '<img src="' + esc(r.img) + '" alt="" onerror="this.style.display=\'none\'">' : '') + esc(r.n) + '</b><span>' + esc(r.p) + '</span><span>' + esc(r.w) + '</span><span>' + esc(r.dr) + '</span><span>' + esc(r.l) + '</span><span>' + esc(r.gf) + '</span><span>' + esc(r.ga) + '</span><span class="pt">' + esc(r.pts) + '</span></p>'; }).join('') + '</div>';
  }
  function drawDet() {
    var R = st.rows[st.i], e = R && R.e, el = $('mtDet');
    if (!e) { el.innerHTML = ''; el._h = ''; return; }
    details(e, st.z === 'det');
    var D = st.det[e.id] || {}, h = head(e);
    if (st.z !== 'det') h += summary(e, D) + '<div class="mt-hint">اضغط OK للإحصائيات والتشكيلة وجدول الترتيب</div>';
    else {
      h += '<div class="mt-tabs">' + TABS.map(function (t, i) { return '<span class="' + (i === st.tab ? 'on' : '') + '">' + t + '</span>'; }).join('') + '</div><div class="mt-pane" id="mtPane">' +
        (st.tab === 0 ? summary(e, D) : st.tab === 1 ? statsHtml(D) : st.tab === 2 ? squadHtml(e, D) : tableHtml(e)) + '</div>' +
        '<div class="mt-hint">يمين ويسار بين الأقسام · أعلى وأسفل للتمرير</div>';
    }
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
    var pn = $('mtPane'); if (pn) {
      if (st.tab === 3 && st.sc === 0 && !drawDet.jumped) { var me = pn.querySelector('.me'); if (me) { pn.scrollTop = Math.max(0, me.offsetTop - 160); st.sc = pn.scrollTop; drawDet.jumped = 1; } }
      else pn.scrollTop = st.sc;
    }
  }

  /* ---------------------------------------------------------------- open / keys */
  var tick = null;
  function open() {
    var m = $('mtModal'); if (!m) return;
    st.on = true; st.z = 'list'; st.i = 0; st.o = 0; m.classList.add('on');
    if (window.__setLayer) window.__setLayer('matches');
    if (!$('mtList')) m.innerHTML = '<div class="mt-top"><div class="mt-brand"><span>⚽</span><b>المباريات</b></div><div class="mt-days" id="mtDays"></div><b class="mt-hm" id="mtHm"></b></div>' +
      '<div class="mt-list" id="mtList"></div><div class="mt-det" id="mtDet"></div>' +
      '<div class="mt-note">المصدر: يلا كورة · الأوقات محوّلة لتوقيت شاشتك · الفرق المتابَعة: الإعدادات ← المباريات</div>';
    build(); draw();
    if (!st.ev.length || Date.now() - st.t > 60000) load();
    clearInterval(tick); tick = setInterval(function () {
      if (!st.on) return clearInterval(tick);
      if (st.ev.some(function (e) { return e.state === 'live'; }) && Date.now() - st.t > 30000) load(); else draw();
    }, 5000);
  }
  function close() { st.on = false; clearInterval(tick); var m = $('mtModal'); if (m) { m.classList.remove('mt-full'); if (window.moClose) moClose(m); else m.classList.remove('on'); } if (window.__closeHub) window.__closeHub(); }
  function setDay(d) { st.day = d; st.ev = []; st.rows = []; st.i = 0; st.o = 0; load(); }
  function key(k) {
    if (st.z === 'det') {
      if (k === 'back') { st.z = 'list'; st.tab = 0; st.sc = 0; return draw(); }
      if (k === 'ArrowLeft' && st.tab < TABS.length - 1) { st.tab++; st.sc = 0; drawDet.jumped = 0; }
      else if (k === 'ArrowRight' && st.tab > 0) { st.tab--; st.sc = 0; drawDet.jumped = 0; }
      else if (k === 'ArrowDown' || k === 'ArrowUp') { var pn = $('mtPane'); if (pn) { st.sc = Math.max(0, Math.min(pn.scrollHeight - pn.clientHeight, st.sc + (k === 'ArrowDown' ? 160 : -160))); drawDet.jumped = 1; } }
      return drawDet();
    }
    if (k === 'back') return close();
    if (st.z === 'day') {
      if (k === 'ArrowLeft' && st.day < 2) setDay(st.day + 1);
      else if (k === 'ArrowRight' && st.day > -1) setDay(st.day - 1);
      else if (k === 'ArrowDown' || k === 'ok') st.z = 'list';
      return draw();
    }
    if (k === 'ArrowDown') st.i = nextIdx(st.i, 1);
    else if (k === 'ArrowUp') { var j = nextIdx(st.i, -1); if (j === st.i) st.z = 'day'; st.i = j; }
    else if (k === 'ok') { var R = st.rows[st.i]; if (R && R.e) { st.z = 'det'; st.tab = 0; st.sc = 0; drawDet.jumped = 0; } }
    draw();
  }
  window.Matches = { open: open, close: close, key: key, on: function () { return st.on; }, _p: { day: parseDay, match: parseMatch, squad: parseSquad, stats: parseStats, table: parseTable, kickoff: kickoff } };
})();
