/* «المباريات»: today's matches with the channel, the commentator, the stadium and the referee, in the blue «دليل الرسيفر» look.
   Scores and times: Sofascore (unofficial, free). Channel and commentator: Yallakora's match centre (unofficial, best effort).
   The screen only shows; what is followed and what appears on the screen is set in the home screen settings (المباريات). ES5 only. */
(function () {
  'use strict';
  var SS = 'https://api.sofascore.com/api/v1/';
  function $(id) { return document.getElementById(id); }
  function A() { return window.Android || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function hm(t) { var d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()); }
  function fetchText(u) { return window.__fetchText ? window.__fetchText(u) : fetch(u).then(function (r) { return r.text(); }); }
  function fetchJSON(u) { return fetchText(u).then(function (t) { try { return JSON.parse(t); } catch (e) { return null; } }, function () { return null; }); }
  function cfg() { try { return (JSON.parse(localStorage.getItem('settings') || '{}').mt) || {}; } catch (e) { return {}; } }

  /* the competitions shown (the big ones and the Arab leagues); the followed teams always come first */
  var LG = { 17: 'الدوري الإنجليزي', 8: 'الدوري الإسباني', 23: 'الدوري الإيطالي', 35: 'الدوري الألماني', 34: 'الدوري الفرنسي', 7: 'دوري أبطال أوروبا', 679: 'الدوري الأوروبي', 17015: 'دوري المؤتمر الأوروبي',
    955: 'الدوري السعودي', 808: 'الدوري المصري', 971: 'دوري الإمارات', 825: 'دوري نجوم قطر', 463: 'دوري أبطال آسيا', 16: 'كأس العالم', 1: 'كأس أوروبا', 133: 'كوبا أمريكا', 357: 'كأس العالم للأندية', 10783: 'دوري الأمم الأوروبية', 308: 'تصفيات كأس العالم - آسيا' };
  var LG_ORDER = [16, 1, 7, 357, 17, 8, 23, 35, 34, 955, 679, 17015, 463, 308, 808, 971, 825, 133, 10783];
  var ARAB = { IQ: 'العراق', SA: 'السعودية', EG: 'مصر', AE: 'الإمارات', QA: 'قطر', KW: 'الكويت', JO: 'الأردن', MA: 'المغرب', DZ: 'الجزائر', TN: 'تونس', OM: 'عُمان', BH: 'البحرين', LB: 'لبنان', SY: 'سوريا', LY: 'ليبيا', PS: 'فلسطين', SD: 'السودان', YE: 'اليمن' };

  var st = { on: false, day: 0, i: 0, o: 0, z: 'list', rows: [], ev: [], yk: [], det: {}, busy: false, t: 0, err: '' };
  var ROWS = 9;

  function nk(s) { return String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^ال|\sال/g, ' ').replace(/fc|sc|cf|club|نادي|منتخب/g, '').replace(/[^a-z0-9ء-ي]+/g, ''); }
  function arName(t) { var f = t && t.fieldTranslations && t.fieldTranslations.nameTranslation; return (f && f.ar) || t.shortName || t.name || ''; }
  function teamImg(t) { return t && t.id ? 'https://api.sofascore.app/api/v1/team/' + t.id + '/image' : ''; }
  function follows(e, teams) {
    if (!teams || !teams.length) return false;
    var n = [e.homeTeam.name, e.homeTeam.shortName, e.awayTeam.name, e.awayTeam.shortName].map(function (x) { return String(x || '').toLowerCase().replace(/-/g, ' '); });
    return teams.some(function (t) { t = String(t).toLowerCase().replace(/-/g, ' '); return n.some(function (y) { return y && (y === t || (t.length > 3 && y.indexOf(t) >= 0)); }); });
  }
  function dayStart(off) { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() + off * 86400000; }
  function ymd(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate()); }

  /* ---------------------------------------------------------------- data */
  function load(force) {
    if (st.busy) return; st.busy = true; st.err = '';
    var s0 = dayStart(st.day), s1 = s0 + 86400000, days = [ymd(s0), ymd(s1 - 1)].filter(function (x, i, a) { return a.indexOf(x) === i; });
    Promise.all(days.map(function (d) { return fetchJSON(SS + 'sport/football/scheduled-events/' + d); })).then(function (rs) {
      var seen = {}, out = [], any = false, teams = cfg().teams || [];
      rs.forEach(function (j) { if (!j || !j.events) return; any = true; j.events.forEach(function (e) {
        var t = e.startTimestamp * 1000; if (t < s0 || t >= s1 || seen[e.id]) return; seen[e.id] = 1;
        var ut = e.tournament && e.tournament.uniqueTournament || {}, cat = e.tournament && e.tournament.category || {};
        var fol = follows(e, teams), big = LG[ut.id], arab = ARAB[cat.alpha2];
        if (!fol && !big && !arab) return;
        e._g = fol ? 0 : big ? 1 + LG_ORDER.indexOf(ut.id) : 100; e._lg = big || (arab ? (e.tournament.name + ' · ' + arab) : e.tournament.name); e._f = fol;
        out.push(e);
      }); });
      if (!any) st.err = 'ما گدرت أجيب المباريات، تأكد من الإنترنت';
      out.sort(function (a, b) { return a._g - b._g || a.startTimestamp - b.startTimestamp; });
      st.ev = out; st.t = Date.now(); build(); st.busy = false; draw();
      if (any) loadYK();
    }, function () { st.busy = false; st.err = 'ما گدرت أجيب المباريات، تأكد من الإنترنت'; draw(); });
  }
  /* Yallakora: who broadcasts and who comments (the page is read as text; when its shape changes the rows simply stay without them) */
  function loadYK() {
    var d = new Date(dayStart(st.day));
    fetchText('https://www.yallakora.com/match-center/?date=' + (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear()).then(function (h) { st.yk = ykParse(String(h || '')); build(); draw(); }, function () {});
  }
  function strip(s) { return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
  function ykParse(h) {
    var out = [], parts = h.split(/class="[^"]*\bliItem\b/);
    for (var i = 1; i < parts.length; i++) {
      var p = parts[i];
      var a = (p.match(/class="[^"]*\bteamA\b[^"]*"[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/) || [])[1], b = (p.match(/class="[^"]*\bteamB\b[^"]*"[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/) || [])[1];
      var ch = (p.match(/class="[^"]*\bchannel\b[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span|p)>/) || [])[1];
      var hr = (p.match(/href="([^"]*\/match\/[^"]*)"/) || [])[1];
      if (a && b) out.push({ a: nk(strip(a)), b: nk(strip(b)), ch: strip(ch), href: hr ? (hr.charAt(0) === '/' ? 'https://www.yallakora.com' + hr : hr) : '' });
    }
    return out;
  }
  function ykOf(e) {
    var h = nk(arName(e.homeTeam)), w = nk(arName(e.awayTeam)), best = null;
    st.yk.forEach(function (y) {
      var m1 = y.a && h && (y.a.indexOf(h) >= 0 || h.indexOf(y.a) >= 0), m2 = y.b && w && (y.b.indexOf(w) >= 0 || w.indexOf(y.b) >= 0);
      if (m1 && m2) best = y; else if (!best && (m1 || m2) && y.a && y.b) { var m3 = (y.b.indexOf(h) >= 0 || h.indexOf(y.b) >= 0) && (y.a.indexOf(w) >= 0 || w.indexOf(y.a) >= 0); if (m3) best = y; }
    });
    return best;
  }
  /* the focused match: stadium, referee (Sofascore) and the commentator (Yallakora's match page) */
  var detT = null;
  function details(e) {
    clearTimeout(detT); if (!e) return;
    var D = st.det[e.id]; if (D && Date.now() - D.t < (live(e) ? 20000 : 600000)) return;
    detT = setTimeout(function () {
      st.det[e.id] = st.det[e.id] || {}; st.det[e.id].t = Date.now();
      fetchJSON(SS + 'event/' + e.id).then(function (j) {
        var x = j && j.event; if (!x) return; var D = st.det[e.id];
        D.stad = x.venue ? ((x.venue.stadium && x.venue.stadium.name) || x.venue.name || '') + (x.venue.city && x.venue.city.name ? ' · ' + x.venue.city.name : '') : '';
        D.ref = x.referee ? x.referee.name : ''; D.round = x.roundInfo && x.roundInfo.round ? 'الجولة ' + x.roundInfo.round : '';
        D.ev = x; draw();
      });
      if (live(e) || e.status.type === 'finished') fetchJSON(SS + 'event/' + e.id + '/incidents').then(function (j) { if (j && j.incidents) { st.det[e.id].inc = j.incidents; draw(); } });
      var y = ykOf(e);
      if (y && y.href && !st.det[e.id].com) fetchText(y.href).then(function (h) {
        h = String(h || ''); var m = h.match(/المعلق[\s\S]{0,300}?>\s*([^<>\n]{3,60}?)\s*</);
        var c = m ? strip(m[1]).replace(/^[:\-–\s]+/, '') : ''; if (c && !/المعلق/.test(c)) { st.det[e.id].com = c; draw(); }
      }, function () {});
    }, 350);
  }

  /* ---------------------------------------------------------------- drawing */
  function live(e) { return e && e.status && e.status.type === 'inprogress'; }
  function minute(e) {
    var c = e.status.code, t = e.time || {}, base = c === 6 ? 0 : c === 7 ? 45 : c === 41 ? 90 : c === 42 ? 105 : -1;
    if (c === 31) return 'استراحة'; if (c === 50) return 'ترجيح';
    if (base < 0 || !t.currentPeriodStartTimestamp) return e.status.description || 'مباشر';
    var m = base + Math.floor((Date.now() / 1000 - t.currentPeriodStartTimestamp) / 60) + 1, end = c === 6 ? 45 : c === 7 ? 90 : c === 41 ? 105 : 120;
    return m > end ? end + '+' + (m - end) + "'" : m + "'";
  }
  function mid(e) {
    var s = e.status.type, hs = e.homeScore && e.homeScore.current, as = e.awayScore && e.awayScore.current;
    if (s === 'notstarted') return '<b class="mt-t">' + hm(e.startTimestamp * 1000) + '</b>';
    if (s === 'postponed' || s === 'canceled') return '<b class="mt-t x">' + (s === 'postponed' ? 'مؤجلة' : 'ملغية') + '</b>';
    return '<b class="mt-s"><i>' + (hs == null ? 0 : hs) + '</i><u>-</u><i>' + (as == null ? 0 : as) + '</i></b><small class="' + (live(e) ? 'lv' : '') + '">' + (live(e) ? '● ' + minute(e) : 'انتهت') + '</small>';
  }
  function logo(t) { var u = teamImg(t); return '<span class="mt-lg"><b>' + esc(arName(t).slice(0, 2)) + '</b>' + (u ? '<img src="' + u + '" alt="" onload="this.parentNode.className+=\' im\'" onerror="this.parentNode.removeChild(this)">' : '') + '</span>'; }
  function build() {
    var rows = [], lastLg = '', fol = false;
    st.ev.forEach(function (e) {
      var lg = e._f ? 'فرقك' : e._lg;
      if (lg !== lastLg) { rows.push({ h: 1, n: lg }); lastLg = lg; }
      rows.push({ e: e });
      if (e._f) fol = true;
    });
    st.rows = rows;
    if (st.i >= rows.length || (rows[st.i] && rows[st.i].h)) st.i = nextIdx(-1, 1);
  }
  function nextIdx(i, d) { for (var j = i + d; j >= 0 && j < st.rows.length; j += d) if (!st.rows[j].h) return j; return i < 0 ? 0 : i; }
  function draw() {
    if (!st.on) return;
    var dd = ['أمس', 'اليوم', 'بكرة', 'بعد بكرة'], d0 = new Date();
    $('mtHm').textContent = two(d0.getHours()) + ':' + two(d0.getMinutes());
    var th = ''; [-1, 0, 1, 2].forEach(function (d) { th += '<span class="mt-day' + (d === st.day ? ' on' : '') + (st.z === 'day' && d === st.day ? ' focus' : '') + '">' + dd[d + 1] + '</span>'; });
    $('mtDays').innerHTML = th;
    if (st.i < st.o) st.o = st.i; if (st.i >= st.o + ROWS) st.o = st.i - ROWS + 1; if (st.o > 0 && st.rows[st.o - 1] && st.rows[st.o - 1].h && st.i - (st.o - 1) < ROWS) st.o--;
    var h = '';
    for (var k = st.o; k < Math.min(st.rows.length, st.o + ROWS); k++) {
      var R = st.rows[k];
      if (R.h) { h += '<div class="mt-h">' + esc(R.n) + '</div>'; continue; }
      var e = R.e, y = ykOf(e), D = st.det[e.id] || {};
      var sub = [y && y.ch ? '📺 ' + esc(y.ch) : '', D.com ? '🎙 ' + esc(D.com) : ''].filter(function (x) { return x; }).join('  ·  ');
      h += '<div class="mt-r' + (k === st.i && st.z === 'list' ? ' focus' : '') + (live(e) ? ' live' : '') + (sub ? ' hs' : '') + '"><div class="mt-tm">' + logo(e.homeTeam) + '<b>' + esc(arName(e.homeTeam)) + '</b></div><div class="mt-mid">' + mid(e) + '</div><div class="mt-tm aw"><b>' + esc(arName(e.awayTeam)) + '</b>' + logo(e.awayTeam) + '</div>' + (sub ? '<div class="mt-sub">' + sub + '</div>' : '') + '</div>';
    }
    if (!st.rows.length) h = '<div class="mt-empty">' + (st.busy ? 'جاري جلب المباريات…' : st.err || 'ماكو مباريات مهمة بهذا اليوم') + '</div>';
    $('mtList').innerHTML = h;
    drawDet();
  }
  function drawDet() {
    var R = st.rows[st.i], e = R && R.e, el = $('mtDet');
    if (!e) { el.innerHTML = ''; return; }
    details(e);
    var D = st.det[e.id] || {}, y = ykOf(e), x = D.ev || e;
    var h = '<small class="mt-k">' + esc(e._lg) + (D.round ? ' · ' + esc(D.round) : '') + '</small>' +
      '<div class="mt-big"><div>' + logo(e.homeTeam) + '<b>' + esc(arName(e.homeTeam)) + '</b></div><div class="mt-mid">' + mid(x.status ? x : e) + '</div><div>' + logo(e.awayTeam) + '<b>' + esc(arName(e.awayTeam)) + '</b></div></div>' +
      '<div class="mt-info">' +
      '<p><em>الموعد</em><span>' + hm(e.startTimestamp * 1000) + '</span></p>' +
      '<p><em>القناة الناقلة</em><span>' + esc(y && y.ch || '—') + '</span></p>' +
      '<p><em>المعلق</em><span>' + esc(D.com || '—') + '</span></p>' +
      '<p><em>الملعب</em><span>' + esc(D.stad || '—') + '</span></p>' +
      '<p><em>الحكم</em><span>' + esc(D.ref || '—') + '</span></p></div>';
    var inc = (D.inc || []).filter(function (i) { return /goal|card|varDecision|substitution|inGamePenalty/.test(i.incidentType); }).slice(0, 8);
    if (inc.length) {
      h += '<div class="mt-inc">' + inc.map(function (i) {
        var ic = i.incidentType === 'goal' ? '⚽' : i.incidentType === 'card' ? (/red/i.test(i.incidentClass) ? '🟥' : '🟨') : i.incidentType === 'varDecision' ? '📺' : i.incidentType === 'inGamePenalty' ? '🎯' : '🔁';
        var who = i.player ? (i.player.shortName || i.player.name) : i.playerIn ? (i.playerIn.shortName || i.playerIn.name) : '';
        return '<p class="' + (i.isHome ? 'h' : 'a') + '"><span>' + ic + ' ' + esc(who) + (i.incidentType === 'goal' ? ' (' + i.homeScore + '-' + i.awayScore + ')' : '') + '</span><em>' + i.time + (i.addedTime ? '+' + i.addedTime : '') + "'</em></p>";
      }).join('') + '</div>';
    }
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }

  /* ---------------------------------------------------------------- open / keys */
  var tick = null;
  function open() {
    var m = $('mtModal'); if (!m) return;
    st.on = true; st.z = 'list'; st.i = 0; st.o = 0; m.classList.add('on');
    if (window.__setLayer) window.__setLayer('matches');
    if (!$('mtList')) m.innerHTML = '<div class="mt-top"><div class="mt-brand"><span>⚽</span><b>المباريات</b></div><div class="mt-days" id="mtDays"></div><b class="mt-hm" id="mtHm"></b></div>' +
      '<div class="mt-list" id="mtList"></div><div class="mt-det" id="mtDet"></div>' +
      '<div class="mt-note">النتائج: Sofascore · القنوات والمعلقين: يلا كورة · ما تتحكم بالمباريات من هنا: الإعدادات ← المباريات</div>';
    build(); draw();
    if (!st.ev.length || Date.now() - st.t > 60000) load();
    clearInterval(tick); tick = setInterval(function () { if (!st.on) return clearInterval(tick); if (st.ev.some(live) && Date.now() - st.t > 20000) load(); else draw(); }, 5000);
  }
  function close() { st.on = false; clearInterval(tick); var m = $('mtModal'); if (m) m.classList.remove('on'); if (window.__closeHub) window.__closeHub(); }
  function key(k) {
    if (k === 'back') return close();
    if (st.z === 'day') {
      if (k === 'ArrowLeft' && st.day < 2) { st.day++; st.ev = []; st.rows = []; st.i = 0; st.o = 0; load(); }
      else if (k === 'ArrowRight' && st.day > -1) { st.day--; st.ev = []; st.rows = []; st.i = 0; st.o = 0; load(); }
      else if (k === 'ArrowDown' || k === 'ok') st.z = 'list';
      return draw();
    }
    if (k === 'ArrowDown') st.i = nextIdx(st.i, 1);
    else if (k === 'ArrowUp') { var j = nextIdx(st.i, -1); if (j === st.i) st.z = 'day'; st.i = j; }
    else if (k === 'ok') { var R = st.rows[st.i]; if (R && R.e) { st.det[R.e.id] = null; } load(true); }
    draw();
  }
  window.Matches = { open: open, close: close, key: key, on: function () { return st.on; }, _parse: ykParse };
})();
