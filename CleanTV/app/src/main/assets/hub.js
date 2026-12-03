/* «قنواتي»: one app for the live channels, the films and the series.
   Live channels come from live.js (free list + the user's own lists + the IPTV account), films and series from vod.js.
   This file only draws and navigates; playing goes to the native player (Android.playLive). ES5 on purpose (old TV WebViews). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function S() { return (window.__getSettings && window.__getSettings()) || {}; }
  function L() { return window.Live && window.Live.api; }
  function V() { return window.Vod && window.Vod.api; }
  function toast(t) { if (window.toastMsg) window.toastMsg(t); }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pk(k) { return window.__pk ? window.__pk(k) : k; }
  function b64(s) { try { return decodeURIComponent(escape(atob(String(s || '')))); } catch (e) { try { return atob(String(s || '')); } catch (e2) { return String(s || ''); } } }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function hm(t) { var d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()); }
  function span(p) { return '<span dir="ltr">' + hm(p.s) + ' - ' + hm(p.e) + '</span>'; }
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var TABS = [{ id: 'home', n: 'الرئيسية' }, { id: 'live', n: 'بث مباشر' }, { id: 'm', n: 'أفلام' }, { id: 's', n: 'مسلسلات' }, { id: 'my', n: 'قائمتي' }];
  var SRC = [{ id: 'free', n: 'المجانية' }, { id: 'iptv', n: 'IPTV' }, { id: 'all', n: 'الكل' }];
  var st = {
    tab: 1, z: 'top', ti: 1,          /* z: the zone that has the focus: top | rows | fold | ch | cat | grid | det */
    r: 0, rc: [],                      /* home / my list / search: row and the column in each row */
    fi: 0, chi: 0, fo: 0, co: 0,       /* live: folder, channel, and the first one drawn of each */
    ci: 0, gi: 0, go: 0,               /* films / series: category chip, card, first row drawn */
    mv: false, q: '', det: null, dz: 0, di: 0, ei: 0, eo: 0
  };
  function src() { if (!hasXt()) return 'free'; var v = ''; try { v = localStorage.getItem('hubSrc') || ''; } catch (e) {} return v === 'free' || v === 'iptv' ? v : 'all'; }
  function setSrc(v) { try { localStorage.setItem('hubSrc', v); } catch (e) {} st.fi = 0; st.chi = 0; st.fo = 0; st.co = 0; memo.k = ''; }
  function hasXt() { var a = L(); return !!(a && a.xt()); }
  function hasVod() { var a = V(); return !!(a && (a.xt() || a.links().length)); }

  /* ================================================================ live: folders and channels */
  var memo = { k: '', folders: [], nos: {} };
  var ICON = { all: '📺', news: '📰', sport: '⚽', movies: '🎬', docs: '🌍', ent: '🎭', mbc: '✨', karbala: '🕌', kids: '🧸', quran: '📖', xshahid: '🎞', xosn: '📡', fav: '⭐', recent: '🕘' };
  function chKey(c) { return c.u + '|' + c.n; }
  function folders() {
    var a = L(); if (!a) return [];
    var s = src(), cu = a.custom(), xtl = null, ord = a.ord();
    cu.lists.forEach(function (x) { if (x.key === 'xt') xtl = x; });
    var k = s + '|' + cu.key + '|' + (window.CHANNELS || []).length + '|' + JSON.stringify(ord.cats).length + '|' + a.favs().length + '|' + a.recents().length + '|' + st.ver;
    if (memo.k === k) return memo.folders;
    var out = [], free = s !== 'iptv', ip = s !== 'free';
    if (free) a.cats().forEach(function (c) {
      if (c.kind === 'my' || c.kind === 'sites' || c.id === 'fav' || c.id === 'recent') return;
      if ((c.id === 'xshahid' || c.id === 'xosn') && !ip) return;
      out.push({ id: c.id, n: c.n, ic: ICON[c.id] || '📡', get: (function (id) { return function () { var l = a.rawFilter(id); return s === 'free' ? l.filter(function (x) { return !x.xt; }) : l; }; })(c.id) });
    });
    else if (xtl) ['xshahid', 'xosn'].forEach(function (id) { if (a.acctPick(id === 'xshahid' ? 'shahid' : 'osn').length) out.push({ id: id, n: id === 'xshahid' ? 'شاهد' : 'OSN', ic: ICON[id], get: function () { return a.rawFilter(id); } }); });
    cu.lists.forEach(function (Ls) {
      var isX = Ls.key === 'xt'; if (isX ? !ip : !free) return;
      if (!Ls.items.length) { out.push({ id: 'my:' + Ls.key, n: Ls.name, ic: isX ? '📡' : '📁', note: Ls.note || 'القائمة فاضية', iptv: isX, get: function () { return []; } }); return; }
      var gs = a.groupsOf(Ls);
      if (gs) gs.forEach(function (g) { out.push({ id: 'my:' + Ls.key + '§' + g.n, n: g.n, ic: isX ? '📡' : '📁', iptv: isX, cnt: g.count, get: function () { return Ls.items.filter(function (c) { return (c.grp || 'بدون مجموعة') === g.n; }); } }); });
      else out.push({ id: 'my:' + Ls.key, n: Ls.name, ic: isX ? '📡' : '📁', iptv: isX, cnt: Ls.items.length, get: function () { return Ls.items; } });
    });
    out = a.sortBy(out, ord.cats, function (f) { return f.id; });
    var fv = a.favs(), rc = a.recents();
    if (rc.length) out.unshift({ id: 'recent', n: 'آخر ما شاهدت', ic: ICON.recent, pin: 1, get: function () { return a.recents(); } });
    if (fv.length) out.unshift({ id: 'fav', n: 'المفضلة', ic: ICON.fav, pin: 1, get: function () { return a.favs(); } });
    memo.k = k; memo.folders = out; memo.items = {}; memo.nos = null;
    return out;
  }
  function itemsOf(f) {
    if (!f) return [];
    if (memo.items && memo.items[f.id]) return memo.items[f.id];
    var l = f.get() || [], a = L();
    if (!f.pin && l.length > 1) l = a.sortBy(l, a.ord().ch[f.id], chKey);
    if (memo.items) memo.items[f.id] = l;
    return l;
  }
  /* every channel has one number (as on a receiver): counted over the folders in their order, the first time a channel is met */
  function numbers() {
    if (memo.nos) return memo.nos;
    var nos = {}, n = 0;
    folders().forEach(function (f) { if (f.pin) return; itemsOf(f).forEach(function (c) { var k = chKey(c); if (!nos[k]) nos[k] = ++n; }); });
    memo.nos = nos; return nos;
  }
  function noOf(c) { return numbers()[chKey(c)] || 0; }
  /* logos of the free channels: their ids are iptv-org ids, so the logo addresses are read once from the public iptv-org list and kept on the TV (only ours, a few hundred) */
  var LOGO = jget('chLogo2', null);
  function logoPull() {
    if (LOGO && Date.now() - LOGO.t < 20 * 86400000 && LOGO.n === (window.CHANNELS || []).length) return;
    if (!window.__fetchText || logoPull.busy) return; logoPull.busy = 1;
    var want = {}; (window.CHANNELS || []).forEach(function (c) { if (c.i) want[c.i] = 1; });
    window.__fetchText('https://iptv-org.github.io/api/logos.json').then(function (t) {
      return String(t).charAt(0) === '[' ? t : window.__fetchText('https://iptv-org.github.io/api/channels.json');
    }).then(function (t) {
      var arr = null; try { arr = JSON.parse(t); } catch (e) {}
      if (!arr || !arr.length) return;
      var m = {}, rank = {};
      arr.forEach(function (o) {
        var id = o && (o.channel || o.id), u = o && (o.url || o.logo);
        if (!id || !want[id] || !u) return;
        var f = String(o.format || u.split('.').pop() || '').toUpperCase(), r = (f === 'SVG' ? 0 : 2) + (o.feed ? 0 : 1) + ((+o.width || 0) >= 200 ? 1 : 0);
        if (rank[id] == null || r > rank[id]) { rank[id] = r; m[id] = u; }
      });
      LOGO = { t: Date.now(), n: (window.CHANNELS || []).length, m: m }; jset('chLogo2', LOGO); memo.k = ''; if (on()) draw();
    }, function () {}).then(function () { logoPull.busy = 0; });
  }
  function logoOf(c) { return c.l || (c.i && LOGO && LOGO.m[c.i]) || ''; }
  function logoHtml(c, cls) {
    var u = logoOf(c), ini = String(c.n || '').replace(/^ال/, '').replace(/\s/g, '').slice(0, 2);
    return '<span class="' + cls + '" style="background:hsl(' + (L() ? L().hue(String(c.n)) : 30) + ',26%,20%)"><b>' + esc(ini) + '</b>' + (u ? '<img loading="lazy" decoding="async" src="' + esc(u) + '" alt="" onerror="this.parentNode.removeChild(this)">' : '') + '</span>';
  }

  /* ================================================================ programme guide (only what the subscription gives) */
  var EPG = {}, epgQ = [], epgBusy = 0;
  function epgOf(c) {
    if (!c || !c.sid) return null;
    var e = EPG[c.sid];
    if (e && Date.now() - e.t < 15 * 60000) return e;
    if (!e || !e.busy) { EPG[c.sid] = { t: 0, busy: 1, l: e ? e.l : null }; epgQ.push(c.sid); epgRun(); }
    return EPG[c.sid];
  }
  function epgRun() {
    var a = L(), x = a && a.xt(); if (!x || !window.__xtFetch) return;
    while (epgBusy < 2 && epgQ.length) {
      var sid = epgQ.pop(); epgBusy++;
      (function (sid) {
        window.__xtFetch(x, '/player_api.php?username=' + encodeURIComponent(x.user) + '&password=' + encodeURIComponent(x.pass) + '&action=get_short_epg&stream_id=' + sid + '&limit=4').then(function (t) {
          var l = []; try { var j = JSON.parse(t); (j.epg_listings || j || []).forEach(function (o) { var s = (+o.start_timestamp || Date.parse(String(o.start).replace(' ', 'T')) / 1000) * 1000, e = (+o.stop_timestamp || Date.parse(String(o.end || o.stop).replace(' ', 'T')) / 1000) * 1000; if (s && e) l.push({ t: b64(o.title), d: b64(o.description), s: s, e: e }); }); } catch (er) {}
          var now = Date.now(); l = l.filter(function (p) { return p.e > now; }).sort(function (p, q) { return p.s - q.s; });
          EPG[sid] = { t: Date.now(), l: l };
        }, function () { EPG[sid] = { t: Date.now(), l: [] }; }).then(function () { epgBusy--; epgRun(); if (on()) drawEpgOnly(); });
      })(sid);
    }
  }
  function nowNext(c) {
    var e = epgOf(c); if (!e || !e.l) return null;
    var now = Date.now(), l = e.l.filter(function (p) { return p.e > now; });
    return { now: l[0] && l[0].s <= now ? l[0] : null, next: l[0] && l[0].s > now ? l[0] : l[1] || null, all: l, none: !l.length && !!e.t };
  }
  function pct(p) { var n = Date.now(); return Math.max(0, Math.min(100, Math.round((n - p.s) * 100 / Math.max(1, p.e - p.s)))); }

  /* ================================================================ films and series */
  function vdata() { var a = V(); return a ? a.data() : {}; }
  function vsrc(t) { var d = vdata(); return t === 'm' ? d.m : d.s; }
  function vcats(t) { var s = vsrc(t); if (!s) return []; return s.lazy ? s.cats.slice() : [{ id: '*', n: 'الكل' }].concat(s.cats); }
  function vitems(t, cid) {
    var s = vsrc(t); if (!s) return [];
    if (st.q) { var w = st.q.toLowerCase(); return s.items.filter(function (i) { return i.n.toLowerCase().indexOf(w) >= 0; }); }
    if (s.lazy) { if (cid != null && !s.done[cid]) V().lazyLoad(t, cid, function () { st.vk = ''; if (on()) draw(); }); return s.items.filter(function (i) { return i.c === cid; }); }
    return cid === '*' ? s.items : s.items.filter(function (i) { return i.c === cid; });
  }
  function newest(t, n) { var s = vsrc(t); if (!s || !s.items.length) return []; return s.items.slice().sort(function (a, b) { return (b.a || 0) - (a.a || 0); }).slice(0, n); }
  function vfk(it) { return it.t + ':' + it.id; }
  /* what was played and how far: kept by the player (vodPos), listed on the home screen */
  function cont() { return jget(pk('hubCont'), []); }
  function noteCont(it) { var k = vfk(it), l = cont().filter(function (o) { return vfk(o) !== k; }); l.unshift({ t: it.t, n: it.n, id: it.id, ext: it.ext, img: it.img, u: it.u, sn: it.sn, sid: it.sid, at: Date.now() }); jset(pk('hubCont'), l.slice(0, 20)); }
  function progOf(it) {
    try { var u = V().urlOf(it); if (!u || !window.Android || !window.Android.vodPos) return 0; var r = String(window.Android.vodPos(u.u) || '').split(','), p = +r[0], d = +r[1]; return d > 0 ? Math.min(100, Math.round(p * 100 / d)) : 0; } catch (e) { return 0; }
  }

  /* ================================================================ playing */
  function packLive(cur, fid) {
    var a = L(), fs = folders(), chans = [], pos = {}, out = [], fold = 0, nos = numbers(), total = 0;
    var FK = {}; a.favs().forEach(function (x) { FK[chKey(x)] = 1; });
    fs.forEach(function (f) { if (!f.pin) total += f.cnt || 0; });
    function add(c) {
      var k = chKey(c);
      if (pos[k] === undefined) { pos[k] = chans.length; chans.push({ n: c.n, u: c.u, i: c.i || '', s: a.subOf(c), r: c.r || '', ua: c.ua || '', l: logoOf(c), yt: a.isYT(c.u), no: nos[k] || 0, sid: c.sid || '', f: FK[k] ? 1 : 0 }); }
      return pos[k];
    }
    fs.forEach(function (f) {
      if (f.note) return;
      /* a very big account: the player gets the folder that is open and the small ones; the rest stay here, so the hand-over stays light */
      if (total > 2500 && f.iptv && f.id !== fid && (f.cnt || 0) > 60) return;
      var l = itemsOf(f); if (!l.length) return;
      if (f.id === fid) fold = out.length;
      out.push({ n: f.n, idx: l.map(add) });
    });
    if (pos[chKey(cur)] === undefined) { out.unshift({ n: 'القناة', idx: [add(cur)] }); fold = 0; }
    var x = a.xt(), p = { list: chans, folders: out, fold: fold, idx: pos[chKey(cur)] };
    if (x) p.xt = { h: x.host, u: x.user, p: x.pass };
    return p;
  }
  function playCh(c, fid) {
    var a = L(); if (!a || !c || !c.u) return;
    if (!window.Android || !window.Android.playLive) return toast('التشغيل يحتاج الشاشة نفسها');
    a.pushRecent(c); if (window.__logWatch) window.__logWatch('live', c.n);
    var p = packLive(c, fid); memo.k = '';
    window.Android.playLive(JSON.stringify(p), p.idx);
  }
  function playVod(it, list, idx, title) {
    var a = V(); if (!a) return;
    if (!window.Android || !window.Android.playLive) return toast('التشغيل يحتاج الشاشة نفسها');
    list = list || [it]; idx = idx || 0;
    var items = list.map(function (e) { var u = a.urlOf(e) || {}; return { n: e.n, u: u.u || '', ua: u.ua || '', img: e.img || '', t: title || '' }; }).filter(function (e) { return e.u; });
    if (!items.length) return toast('أضف حساب IPTV من مدير الشاشة');
    noteCont(it.t === 'xe' && st.det ? { t: 'xs', n: st.det.it.n, id: st.det.it.id, img: st.det.it.img } : it);
    if (window.__logWatch) window.__logWatch('vod', it.n);
    var go = function () { window.Android.playLive(JSON.stringify({ vod: 1, list: items, folders: [{ n: title || it.n, idx: items.map(function (x, i) { return i; }) }], fold: 0, title: title || '' }), Math.min(idx, items.length - 1)); };
    if (a.cinema()) a.playCinema(go); else go();
  }

  /* ================================================================ details of a film or a series */
  function openDet(it) {
    st.det = { it: it, info: null, seasons: null, sn: 0, eps: [] }; st.z = 'det'; st.dz = 0; st.di = 0; st.ei = 0; st.eo = 0;
    var a = V(), d = st.det;
    if (it.t === 'xm' && a.xt()) a.json('get_vod_info', '&vod_id=' + it.id).then(function (j) { if (st.det !== d) return; d.info = (j && j.info) || {}; draw(); });
    if (it.t === 'xs') a.json('get_series_info', '&series_id=' + it.id).then(function (j) {
      if (st.det !== d) return;
      d.info = (j && j.info) || {}; var ss = (j && j.episodes) || {};
      d.seasons = Object.keys(ss).sort(function (p, q) { return p - q; }).map(function (sn) { return { n: sn, eps: (ss[sn] || []).map(function (e) { return { t: 'xe', id: e.id, ext: e.container_extension || 'mp4', img: (e.info && e.info.movie_image) || it.img, n: 'الحلقة ' + (e.episode_num || '') + (e.title && !/^\s*$/.test(e.title) ? ' · ' + e.title : ''), du: (e.info && (e.info.duration || '')) || '' }; }) }; });
      try { var last = jget(pk('hubSn'), {})[it.id]; d.seasons.forEach(function (s, i) { if (s.n == last) d.sn = i; }); } catch (e) {}
      if (!d.seasons.length) toast('ماكو حلقات لهذا المسلسل');
      draw();
    });
    draw();
  }
  function detBtns() {
    var d = st.det, a = V(), fav = a.favs().some(function (f) { return vfk(f) === vfk(d.it); });
    var b = [];
    if (d.it.t !== 'xs') b.push({ id: 'play', n: '▶ تشغيل' });
    else if (d.seasons && d.seasons.length) b.push({ id: 'play', n: '▶ شغّل الحلقة 1' });
    b.push({ id: 'fav', n: fav ? '★ بالمفضلة' : '☆ أضف للمفضلة' });
    return b;
  }

  /* ================================================================ drawing */
  function on() { var m = $('hubModal'); return m && m.classList.contains('on'); }
  function clock() {
    var d = new Date(), c = $('hbClock'); if (!c) return;
    c.innerHTML = '<b>' + two(d.getHours()) + ':' + two(d.getMinutes()) + '</b><span>' + DAYS[d.getDay()] + '، ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + '</span>';
  }
  function topItems() {
    var l = TABS.map(function (t, i) { return { k: 'tab', i: i, n: t.n, on: i === st.tab }; });
    if (hasXt()) SRC.forEach(function (s) { l.push({ k: 'src', id: s.id, n: s.n, on: src() === s.id }); });
    l.push({ k: 'search', n: st.q ? '🔎 ' + st.q : '🔎 بحث', on: !!st.q });
    if (TABS[st.tab].id === 'live') l.push({ k: 'order', n: st.mv ? '✔ إنهاء الترتيب' : '↕ ترتيب', on: st.mv });
    l.push({ k: 'refresh', n: '🔄' });
    return l;
  }
  function drawTop() {
    var t = topItems(), h = '<div class="hb-tabs">', hs = '', ho = '';
    t.forEach(function (x, i) {
      var c = (x.on ? ' on' : '') + (st.z === 'top' && st.ti === i ? ' focus' : '');
      if (x.k === 'tab') h += '<div class="hb-tab' + c + '">' + esc(x.n) + '</div>';
      else if (x.k === 'src') hs += '<div class="hb-src' + c + '">' + esc(x.n) + '</div>';
      else ho += '<div class="hb-tool' + c + '">' + esc(x.n) + '</div>';
    });
    h += '</div>' + (hs ? '<div class="hb-srcs"><i>المصدر</i>' + hs + '</div>' : '') + '<div class="hb-tools">' + ho + '</div>';
    var el = $('hbNav'); if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  function draw() {
    if (!on()) return;
    if (st.ti >= topItems().length) st.ti = 0;
    drawTop(); clock();
    var id = st.q && TABS[st.tab].id !== 'live' && TABS[st.tab].id !== 'm' && TABS[st.tab].id !== 's' ? 'search' : TABS[st.tab].id;
    $('hubModal').setAttribute('data-tab', st.det ? 'det' : id);
    if (st.det) return drawDet();
    if (id === 'live') return drawLive();
    if (id === 'm' || id === 's') return drawVod(id);
    return drawRows(id);
  }
  function body(h, key) { var b = $('hbBody'); if (b._k !== key) { b._k = key; b.innerHTML = h; try { b.classList.remove('fresh'); void b.offsetWidth; b.classList.add('fresh'); } catch (e) {} return true; } return false; }
  function hint(t) { var h = $('hbHint'); if (h && h._t !== t) { h._t = t; h.innerHTML = t; } }
  var KEYS = '<i class="k r"></i>مفضلة<i class="k g"></i>تحديث<i class="k y"></i>ترتيب<i class="k b"></i>بحث';

  /* ---- live: folders | channels | preview (as the mockup) */
  function drawLive() {
    var fs = folders(), a = L();
    if (st.fi >= fs.length) st.fi = Math.max(0, fs.length - 1);
    var f = fs[st.fi], list = st.q ? searchCh(st.q) : itemsOf(f);
    if (st.chi >= list.length) st.chi = Math.max(0, list.length - 1);
    var FR = 11, CR = 8;
    if (st.fi < st.fo) st.fo = st.fi; if (st.fi >= st.fo + FR) st.fo = st.fi - FR + 1;
    if (st.chi < st.co) st.co = st.chi; if (st.chi >= st.co + CR) st.co = st.chi - CR + 1;
    var FK = {}; a.favs().forEach(function (x) { FK[chKey(x)] = 1; });
    var fh = '';
    for (var i = st.fo; i < Math.min(fs.length, st.fo + FR); i++) {
      var F = fs[i], c = (i === st.fi ? ' on' : '') + (st.z === 'fold' && i === st.fi ? ' focus' : '') + (st.mv && st.z === 'fold' && i === st.fi ? ' moving' : '');
      fh += '<div class="hb-f' + c + (F.iptv ? ' ip' : '') + '"><i>' + F.ic + '</i><span>' + esc(F.n) + '</span><em>' + (F.note ? '…' : (F.cnt != null ? F.cnt : itemsOf(F).length)) + '</em></div>';
    }
    if (!fs.length) fh = '<div class="hb-empty">ماكو قنوات</div>';
    var ch = '';
    for (var j = st.co; j < Math.min(list.length, st.co + CR); j++) {
      var C = list[j], cc = (st.z === 'ch' && j === st.chi ? ' focus' : '') + (st.mv && st.z === 'ch' && j === st.chi ? ' moving' : ''), nn = nowNext(C);
      ch += '<div class="hb-c' + cc + '" data-i="' + j + '"><em class="hb-no">' + (noOf(C) || '') + '</em>' + logoHtml(C, 'hb-lg') + '<div class="hb-ct"><b>' + esc(C.n) + '</b><small class="hb-now">' + epgLine(nn, C) + '</small>' + (nn && nn.now ? '<i class="hb-bar"><u style="width:' + pct(nn.now) + '%"></u></i>' : '') + '</div>' + (C.xt ? '<em class="hb-tag">IPTV</em>' : '') + '<i class="hb-st' + (FK[chKey(C)] ? ' on' : '') + '">★</i></div>';
    }
    if (!list.length) ch = '<div class="hb-empty">' + esc(st.q ? 'ماكو قناة بهذا الاسم' : f && f.note ? f.note : 'ماكو قنوات بهذا القسم') + '</div>';
    var cur = list[st.chi];
    var h = '<div class="hb-live"><div class="hb-fl">' + fh + '</div><div class="hb-cl"><div class="hb-ch-h"><b>' + esc(st.q ? 'نتائج البحث: ' + st.q : f ? f.n : '') + '</b><span>' + list.length + ' قناة</span></div><div class="hb-cs">' + ch + '</div></div><div class="hb-pv" id="hbPv"></div></div>';
    var b = $('hbBody'); if (!b.querySelector('.hb-live')) { b._k = 'live'; b.innerHTML = h; } else { b.querySelector('.hb-fl').innerHTML = fh; b.querySelector('.hb-ch-h').innerHTML = '<b>' + esc(st.q ? 'نتائج البحث: ' + st.q : f ? f.n : '') + '</b><span>' + list.length + ' قناة</span>'; b.querySelector('.hb-cs').innerHTML = ch; }
    drawPv(cur);
    hint(st.mv ? 'وضع الترتيب: ▲▼ تحرّك ' + (st.z === 'fold' ? 'الفولدر' : 'القناة') + ' · OK أو رجوع للتثبيت' : '◀ ▶ بين الفولدرات والقنوات · OK تشغيل · ' + KEYS);
  }
  function epgLine(nn, C) { if (!C.sid) return esc(L().subOf(C)); if (!nn || (!nn.now && !nn.none && !nn.next)) return 'جاري جلب الدليل…'; if (nn.now) return esc(nn.now.t) + ' · ' + span(nn.now); return nn.none ? 'الاشتراك ما يوفر دليل لهذي القناة' : 'التالي: ' + esc(nn.next.t); }
  function drawPv(c) {
    var el = $('hbPv'); if (!el) return;
    if (!c) { el.innerHTML = ''; return; }
    var nn = nowNext(c), h = '<div class="hb-pv-art">' + logoHtml(c, 'hb-pv-lg') + '<span class="hb-live-b">● مباشر</span>' + (noOf(c) ? '<em>' + noOf(c) + '</em>' : '') + '</div><h3>' + esc(c.n) + '</h3><p class="hb-pv-s">' + esc(L().subOf(c)) + '</p>';
    if (!c.sid) h += '<div class="hb-g"><p class="hb-dim">' + (c.xt ? 'هذي القناة بدون رقم دليل' : 'دليل البرامج يجي من اشتراك IPTV') + '</p></div>';
    else if (!nn || (!nn.now && !nn.next && !nn.none)) h += '<div class="hb-g"><p class="hb-dim">جاري جلب دليل البرامج…</p></div>';
    else if (nn.none) h += '<div class="hb-g"><p class="hb-dim">الاشتراك ما يوفر دليل برامج لهذي القناة</p></div>';
    else {
      h += '<div class="hb-g">';
      if (nn.now) h += '<div class="hb-gn"><small>يعرض الآن · ' + span(nn.now) + '</small><b>' + esc(nn.now.t) + '</b><i class="hb-bar"><u style="width:' + pct(nn.now) + '%"></u></i>' + (nn.now.d ? '<p>' + esc(nn.now.d.slice(0, 160)) + '</p>' : '') + '</div>';
      nn.all.slice(nn.now ? 1 : 0, (nn.now ? 1 : 0) + 3).forEach(function (p) { h += '<div class="hb-gx"><small>' + hm(p.s) + '</small><span>' + esc(p.t) + '</span></div>'; });
      h += '</div>';
    }
    h += '<div class="hb-pv-k">OK للمشاهدة · <i class="k r"></i> مفضلة</div>';
    if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  function drawEpgOnly() { if (TABS[st.tab].id === 'live' && !st.det && !(st.q && false)) drawLive(); else if (st.det) {} }
  function searchCh(q) {
    q = String(q).toLowerCase(); var out = [], seen = {};
    folders().forEach(function (f) { if (f.pin || f.note) return; itemsOf(f).forEach(function (c) { var k = chKey(c); if (!seen[k] && String(c.n).toLowerCase().indexOf(q) >= 0) { seen[k] = 1; out.push(c); } }); });
    return out.slice(0, 400);
  }

  /* ---- films / series: chips + posters */
  var GC = 6, GR = 2;
  function drawVod(t) {
    var a = V(), d = vsrc(t);
    if (!hasVod()) { body('<div class="hb-empty big">الأفلام والمسلسلات تجي من اشتراك IPTV أو رابط قائمة من مزوّدك.<br>أضف الحساب من تطبيق «مدير الشاشة» ← قنواتي الخاصة ← حساب IPTV</div>', 'novod'); hint('رجوع للخروج'); return; }
    if (!d) { a.pull(); body('<div class="hb-empty big">جاري تحميل ' + (t === 'm' ? 'الأفلام' : 'المسلسلات') + ' من حسابك…</div>', 'load' + t); hint(''); return; }
    var cs = st.q ? [{ id: '?', n: 'نتائج البحث: ' + st.q }] : vcats(t); if (st.ci >= cs.length) st.ci = 0;
    var cid = cs[st.ci] ? cs[st.ci].id : '*', list = vitems(t, cid), n = list.length;
    if (st.gi >= n) st.gi = Math.max(0, n - 1);
    var row = Math.floor(st.gi / GC); if (row < st.go) st.go = row; if (row >= st.go + GR) st.go = row - GR + 1;
    var from = Math.max(0, Math.min(st.ci - 3, cs.length - 9)), chips = '';
    for (var i = from; i < Math.min(cs.length, from + 9); i++) chips += '<div class="hb-chip' + (i === st.ci ? ' on' : '') + (st.z === 'cat' && i === st.ci ? ' focus' : '') + '">' + esc(cs[i].n) + '</div>';
    var FK = {}; a.favs().forEach(function (f) { FK[vfk(f)] = 1; });
    var g = '', s0 = st.go * GC;
    for (var j = s0; j < Math.min(n, s0 + GC * GR); j++) g += poster(list[j], st.z === 'grid' && j === st.gi, FK[vfk(list[j])]);
    if (!n) g = '<div class="hb-empty">' + esc(st.q ? 'ماكو نتيجة لـ «' + st.q + '»' : d.lazy && !d.done[cid] ? 'جاري تحميل القسم…' : 'ماكو شي بهذا القسم') + '</div>';
    var h = '<div class="hb-vod"><div class="hb-chips">' + chips + '</div><div class="hb-vh"><b>' + esc(cs[st.ci] ? cs[st.ci].n : '') + '</b><span>' + (n ? (st.gi + 1) + ' / ' + n : '') + '</span></div><div class="hb-grid">' + g + '</div></div>';
    var b = $('hbBody'); if (b._k !== 'vod') { b._k = 'vod'; } b.innerHTML = h;
    hint('▲▼◀▶ للتنقل · OK التفاصيل والتشغيل · <i class="k r"></i> مفضلة · <i class="k b"></i> بحث · رجوع للخروج');
  }
  function poster(it, f, fav, prog) {
    var img = it.img ? '<img loading="lazy" decoding="async" src="' + esc(it.img) + '" alt="" onerror="this.parentNode.removeChild(this)">' : '';
    return '<div class="hb-p' + (f ? ' focus' : '') + '"><div class="hb-pa"><b>' + esc(String(it.n).replace(/^ال/, '').slice(0, 2)) + '</b>' + img + (fav ? '<i class="hb-pf">★</i>' : '') + (it.r && +it.r ? '<i class="hb-pr">★ ' + (+it.r).toFixed(1) + '</i>' : '') + (prog ? '<i class="hb-pp"><u style="width:' + prog + '%"></u></i>' : '') + '</div><div class="hb-pn">' + esc(it.n) + '</div></div>';
  }

  /* ---- home, my list and search: a big poster on top, rows under it */
  function rowsOf(id) {
    var a = L(), v = V(), rows = [];
    if (id === 'search') {
      var q = st.q.toLowerCase();
      rows.push({ n: 'قنوات', k: 'ch', l: searchCh(st.q).slice(0, 30) });
      if (hasVod()) { ['m', 's'].forEach(function (t) { var s = vsrc(t); if (s) rows.push({ n: t === 'm' ? 'أفلام' : 'مسلسلات', k: 'v', l: s.items.filter(function (i) { return i.n.toLowerCase().indexOf(q) >= 0; }).slice(0, 30) }); }); }
      return rows.filter(function (r) { return r.l.length; });
    }
    if (id === 'my') {
      rows.push({ n: '⭐ القنوات المفضلة', k: 'ch', l: a.favs() });
      if (v) { rows.push({ n: '🎬 الأفلام المفضلة', k: 'v', l: v.favs().filter(function (f) { return f.t !== 'xs'; }) }); rows.push({ n: '📺 المسلسلات المفضلة', k: 'v', l: v.favs().filter(function (f) { return f.t === 'xs'; }) }); }
      rows.push({ n: '🕘 آخر القنوات', k: 'ch', l: a.recents() });
      return rows.filter(function (r) { return r.l.length; });
    }
    var hero = heroItem(); if (hero) rows.push({ n: '', k: 'hero', l: [hero] });
    var c = cont(); if (c.length && hasVod()) rows.push({ n: 'متابعة المشاهدة', k: 'v', l: c, prog: 1 });
    if (a.favs().length) rows.push({ n: 'قنواتك المفضلة', k: 'ch', l: a.favs().slice(0, 30) });
    if (a.recents().length) rows.push({ n: 'آخر ما شاهدت', k: 'ch', l: a.recents() });
    var fs = folders().filter(function (f) { return !f.pin && !f.note; });
    var sp = fs.filter(function (f) { return f.id === 'sport'; })[0]; if (sp && itemsOf(sp).length) rows.push({ n: '⚽ رياضة', k: 'ch', l: itemsOf(sp).slice(0, 30), fid: sp.id });
    var nw = fs.filter(function (f) { return f.id === 'news'; })[0]; if (nw && itemsOf(nw).length) rows.push({ n: '📰 أخبار', k: 'ch', l: itemsOf(nw).slice(0, 30), fid: nw.id });
    if (hasVod()) { var nm = newest('m', 24), ns = newest('s', 24); if (nm.length) rows.push({ n: 'أحدث الأفلام', k: 'v', l: nm }); if (ns.length) rows.push({ n: 'أحدث المسلسلات', k: 'v', l: ns }); }
    if (rows.length < 3 && fs[0]) rows.push({ n: fs[0].n, k: 'ch', l: itemsOf(fs[0]).slice(0, 30), fid: fs[0].id });
    return rows.filter(function (r) { return r.l.length; });
  }
  function heroItem() {
    var nm = hasVod() ? newest('m', 6).concat(newest('s', 4)).filter(function (i) { return i.img; }) : [];
    if (nm.length) { var k = Math.floor(Date.now() / 600000) % nm.length; return { v: nm[k] }; }
    var r = L().recents()[0] || (folders().filter(function (f) { return !f.pin; })[0] ? itemsOf(folders().filter(function (f) { return !f.pin; })[0])[0] : null);
    return r ? { c: r } : null;
  }
  function drawRows(id) {
    var rows = rowsOf(id), a = L(), v = V();
    st.rows = rows;
    if (st.r >= rows.length) st.r = Math.max(0, rows.length - 1);
    if (!rows.length) { body('<div class="hb-empty big">' + (id === 'my' ? 'قائمتك فاضية: اضغط الزر الأحمر على أي قناة أو فيلم حتى يجي هنا' : id === 'search' ? 'ماكو نتيجة لـ «' + esc(st.q) + '»' : 'جاري التحميل…') + '</div>', 'empty' + id); hint('رجوع للخروج'); return; }
    var FKc = {}; a.favs().forEach(function (x) { FKc[chKey(x)] = 1; });
    var FKv = {}; if (v) v.favs().forEach(function (x) { FKv[vfk(x)] = 1; });
    var h = '', first = Math.max(0, st.r - (rows[0].k === 'hero' && st.r > 0 ? 1 : 0));
    if (st.r > 0 && rows[0].k === 'hero') first = st.r;
    for (var r = first; r < Math.min(rows.length, first + 3); r++) {
      var R = rows[r], c = st.rc[r] || 0; if (c >= R.l.length) c = st.rc[r] = R.l.length - 1;
      if (R.k === 'hero') { h += heroHtml(R.l[0], st.z === 'rows' && st.r === r ? c : -1); continue; }
      var per = R.k === 'ch' ? 7 : 7, off = Math.max(0, Math.min(c - 3, R.l.length - per)), cells = '';
      for (var i = off; i < Math.min(R.l.length, off + per); i++) {
        var it = R.l[i], f = st.z === 'rows' && st.r === r && i === c;
        if (R.k === 'ch') cells += '<div class="hb-tile' + (f ? ' focus' : '') + '">' + logoHtml(it, 'hb-tl') + (FKc[chKey(it)] ? '<i class="hb-pf">★</i>' : '') + '<b>' + esc(it.n) + '</b><small>' + (noOf(it) ? noOf(it) + ' · ' : '') + esc(a.subOf(it)) + '</small></div>';
        else cells += poster(it, f, FKv[vfk(it)], R.prog ? progOf(it) : 0);
      }
      h += '<div class="hb-row' + (st.r === r ? ' cur' : '') + '"><h4>' + esc(R.n) + '<span>' + R.l.length + '</span></h4><div class="hb-rl ' + (R.k === 'ch' ? 'ch' : 'pv') + '">' + cells + '</div></div>';
    }
    $('hbBody')._k = 'rows'; $('hbBody').innerHTML = '<div class="hb-rows">' + h + '</div>';
    hint('▲▼ بين الصفوف · ◀▶ داخل الصف · OK تشغيل · <i class="k r"></i> مفضلة · <i class="k b"></i> بحث · رجوع للخروج');
  }
  function heroHtml(H, fb) {
    var it = H.v || H.c, img = H.v ? it.img : '', btn = H.v ? (it.t === 'xs' ? ['▶ شوف الحلقات', 'ℹ التفاصيل'] : ['▶ تشغيل', 'ℹ التفاصيل']) : ['▶ شاهد الآن', '📺 كل القنوات'];
    var meta = H.v ? [(it.t === 'xs' ? 'مسلسل' : 'فيلم'), it.y || '', it.r && +it.r ? '★ ' + (+it.r).toFixed(1) : '', it.gn || ''].filter(function (x) { return x; }).join(' · ') : 'بث مباشر · ' + esc(L().subOf(it));
    return '<div class="hb-hero">' + (img ? '<div class="hb-hbg" style="background-image:url(\'' + esc(img).replace(/'/g, '%27') + '\')"></div><img class="hb-hpo" src="' + esc(img) + '" alt="" onerror="this.parentNode.removeChild(this)">' : '<div class="hb-hbg ch">' + logoHtml(it, 'hb-hlg') + '</div>') +
      '<div class="hb-htx"><span class="hb-hk">' + (H.v ? 'جديد على حسابك' : 'آخر ما شاهدت') + '</span><h2>' + esc(it.n) + '</h2><p>' + esc(meta) + '</p><div class="hb-hb">' +
      btn.map(function (b, i) { return '<div class="hb-btn' + (i === 0 ? ' pri' : '') + (fb === i ? ' focus' : '') + '">' + b + '</div>'; }).join('') + '</div></div></div>';
  }

  /* ---- details */
  function drawDet() {
    var d = st.det, it = d.it, inf = d.info || {}, a = V();
    var bs = detBtns(); if (st.di >= bs.length) st.di = 0;
    var meta = [it.t === 'xs' ? 'مسلسل' : 'فيلم', inf.releasedate || inf.releaseDate || it.y || '', inf.duration || '', (inf.rating || it.r) && +(inf.rating || it.r) ? '★ ' + (+(inf.rating || it.r)).toFixed(1) : '', inf.genre || it.gn || ''].filter(function (x) { return x; }).map(esc).join(' · ');
    var h = '<div class="hb-det"><div class="hb-dbg" style="background-image:url(\'' + esc((inf.backdrop_path && inf.backdrop_path[0]) || it.img || '').replace(/'/g, '%27') + '\')"></div><div class="hb-dpo">' + (it.img ? '<img src="' + esc(it.img) + '" alt="" onerror="this.parentNode.removeChild(this)">' : '') + '</div><div class="hb-dtx"><h2>' + esc(it.n) + '</h2><p class="hb-dm">' + meta + '</p>' +
      (inf.plot || inf.description ? '<p class="hb-dp">' + esc(String(inf.plot || inf.description).slice(0, 360)) + '</p>' : d.info ? '' : '<p class="hb-dim">جاري جلب التفاصيل…</p>') +
      (inf.cast ? '<p class="hb-dim">بطولة: ' + esc(String(inf.cast).slice(0, 120)) + '</p>' : '') +
      '<div class="hb-hb">' + bs.map(function (b, i) { return '<div class="hb-btn' + (b.id === 'play' ? ' pri' : '') + (st.dz === 0 && st.di === i ? ' focus' : '') + '">' + esc(b.n) + '</div>'; }).join('') + '</div>';
    if (it.t === 'xs') {
      if (!d.seasons) h += '<p class="hb-dim">جاري تحميل الحلقات…</p>';
      else if (d.seasons.length) {
        h += '<div class="hb-sns">' + d.seasons.map(function (s, i) { return '<div class="hb-chip' + (i === d.sn ? ' on' : '') + (st.dz === 1 && i === d.sn ? ' focus' : '') + '">الموسم ' + esc(s.n) + '</div>'; }).join('') + '</div>';
        var eps = d.seasons[d.sn].eps, ER = 4; if (st.ei >= eps.length) st.ei = 0; if (st.ei < st.eo) st.eo = st.ei; if (st.ei >= st.eo + ER) st.eo = st.ei - ER + 1;
        h += '<div class="hb-eps">';
        for (var i = st.eo; i < Math.min(eps.length, st.eo + ER); i++) { var e = eps[i], pg = progOf(e); h += '<div class="hb-ep' + (st.dz === 2 && i === st.ei ? ' focus' : '') + '">' + (e.img ? '<img src="' + esc(e.img) + '" alt="" onerror="this.parentNode.removeChild(this)">' : '<i class="hb-ep0">▶</i>') + '<b>' + esc(e.n) + '</b>' + (e.du ? '<small>' + esc(e.du) + '</small>' : '') + (pg ? '<i class="hb-pp"><u style="width:' + pg + '%"></u></i>' : '') + '</div>'; }
        h += '</div><p class="hb-dim">' + eps.length + ' حلقة</p>';
      }
    }
    h += '</div></div>';
    $('hbBody')._k = 'det'; $('hbBody').innerHTML = h;
    hint('▲▼ بين الأزرار والمواسم والحلقات · OK تشغيل · رجوع للرجوع للقائمة');
  }

  /* ================================================================ keys */
  function moveIn(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return i; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; return j; }
  function liveMove(d) {
    var a = L(), fs = folders(), ord = a.ord();
    if (st.z === 'fold') {
      var F = fs[st.fi]; if (!F || F.pin) return toast('هذا الفولدر ثابت فوق');
      var ids = fs.filter(function (f) { return !f.pin; }).map(function (f) { return f.id; }), i = ids.indexOf(F.id), j = moveIn(ids, i, d);
      if (j === i) return; ord.cats = ids.concat((ord.cats || []).filter(function (x) { return ids.indexOf(x) < 0; })); a.saveOrd(); memo.k = ''; st.fi += j - i;
    } else if (st.z === 'ch') {
      var f = fs[st.fi]; if (!f || f.pin || st.q) return toast('الترتيب داخل الفولدرات بس');
      var l = itemsOf(f).map(chKey), k = moveIn(l, st.chi, d); if (k === st.chi) return;
      ord.ch[f.id] = l; a.saveOrd(); memo.k = ''; st.chi = k;
    }
  }
  function favCur() {
    var id = TABS[st.tab].id, a = L(), v = V();
    function fc(c) { var on = a.toggleFav(c); memo.k = ''; toast(on ? '⭐ انضافت للمفضلة: ' + c.n : 'انشالت من المفضلة: ' + c.n); }
    function fv(it) { if (it.t === 'xe') return; var on = v.toggleFav(it); toast(on ? '⭐ انضاف للمفضلة: ' + it.n : 'انشال من المفضلة: ' + it.n); }
    if (st.det) return fv(st.det.it);
    if (id === 'live' && st.z === 'ch') { var list = st.q ? searchCh(st.q) : itemsOf(folders()[st.fi]); if (list[st.chi]) fc(list[st.chi]); return; }
    if ((id === 'm' || id === 's') && st.z === 'grid') { var cs = st.q ? [{ id: '?' }] : vcats(id), l2 = vitems(id, cs[st.ci] ? cs[st.ci].id : '*'); if (l2[st.gi]) fv(l2[st.gi]); return; }
    if (st.z === 'rows' && st.rows) { var R = st.rows[st.r]; if (!R) return; var it = R.l[st.rc[st.r] || 0]; if (R.k === 'ch') fc(it); else if (R.k === 'v') fv(it); else if (it.v) fv(it.v); else fc(it.c); }
  }
  function refresh() {
    var a = L(), v = V(); toast('جاري تحديث القنوات والأفلام…');
    if (a) a.pull(true); if (v && hasVod()) v.pull(true); memo.k = ''; EPG = {};
    setTimeout(function () { memo.k = ''; draw(); }, 2500);
  }
  function startSearch() {
    var b = $('hbSearch'); b.classList.add('on'); b.value = st.q || ''; st.typing = true;
    setTimeout(function () { try { b.focus(); } catch (e) {} }, 30);
  }
  function endSearch() { var b = $('hbSearch'); st.typing = false; try { b.blur(); } catch (e) {} b.classList.toggle('on', !!st.q); }
  function digit(n) {
    /* typing a number on the live screen jumps to that channel (as on a receiver) */
    if (TABS[st.tab].id !== 'live') return;
    st.num = (st.num || '') + n; clearTimeout(st.numT);
    var nb = $('hbNum'); nb.textContent = st.num; nb.classList.add('on');
    st.numT = setTimeout(function () {
      var want = +st.num; st.num = ''; nb.classList.remove('on');
      var fs = folders(), done = false;
      fs.forEach(function (f, fi) { if (done || f.pin) return; itemsOf(f).forEach(function (c, ci) { if (!done && noOf(c) === want) { done = true; st.fi = fi; st.chi = ci; st.z = 'ch'; st.q = ''; } }); });
      if (!done) toast('ماكو قناة برقم ' + want); draw();
    }, 1400);
  }
  function okTop() {
    var t = topItems()[st.ti]; if (!t) return;
    if (t.k === 'tab') { st.tab = t.i; st.q = ''; st.mv = false; st.r = 0; st.rc = []; st.gi = 0; st.go = 0; st.ci = 0; if ((TABS[t.i].id === 'm' || TABS[t.i].id === 's') && V()) V().pull(); }
    else if (t.k === 'src') setSrc(t.id);
    else if (t.k === 'search') return startSearch();
    else if (t.k === 'order') { st.mv = !st.mv; if (st.mv) { st.z = 'fold'; toast('اختار الفولدر أو القناة وحرّكها بـ ▲▼'); } }
    else if (t.k === 'refresh') return refresh();
    draw();
  }
  function down() {
    var id = TABS[st.tab].id;
    if (st.det) { st.z = 'det'; return; }
    if (id === 'live') st.z = folders().length ? 'ch' : 'fold';
    else if (id === 'm' || id === 's') st.z = 'cat';
    else st.z = 'rows';
  }
  function key(k) {
    if (st.typing) { if (k === 'ok' || k === 'back' || k === 'ArrowDown') { if (k === 'back') { st.q = ''; $('hbSearch').value = ''; } endSearch(); st.gi = 0; st.chi = 0; st.co = 0; st.go = 0; st.r = 0; if (st.q) down(); draw(); } return; }
    if (/^d\d$/.test(k)) return digit(k.charAt(1));
    if (k === 'red') { favCur(); return draw(); }
    if (k === 'green') return refresh();
    if (k === 'blue') return startSearch();
    if (k === 'yellow') { if (TABS[st.tab].id === 'live') { st.mv = !st.mv; if (st.mv && st.z === 'top') st.z = 'fold'; } return draw(); }
    if (k === 'back') {
      if (st.mv) { st.mv = false; return draw(); }
      if (st.det) { st.det = null; st.z = TABS[st.tab].id === 'm' || TABS[st.tab].id === 's' ? 'grid' : 'rows'; return draw(); }
      if (st.q) { st.q = ''; $('hbSearch').value = ''; endSearch(); return draw(); }
      if (st.z !== 'top') { st.z = 'top'; st.ti = st.tab; return draw(); }
      return close();
    }
    if (st.z === 'top') {
      var n = topItems().length;
      if (k === 'ArrowLeft') st.ti = Math.min(n - 1, st.ti + 1);
      else if (k === 'ArrowRight') st.ti = Math.max(0, st.ti - 1);
      else if (k === 'ArrowDown') down();
      else if (k === 'ok') return okTop();
      return draw();
    }
    if (st.det) return detKey(k);
    var id = TABS[st.tab].id;
    if (id === 'live') return liveKey(k);
    if (id === 'm' || id === 's') return vodKey(k, id);
    return rowsKey(k);
  }
  function liveKey(k) {
    var fs = folders(), list = st.q ? searchCh(st.q) : itemsOf(fs[st.fi]);
    if (st.mv && (k === 'ArrowUp' || k === 'ArrowDown')) { liveMove(k === 'ArrowUp' ? -1 : 1); return draw(); }
    if (st.mv && k === 'ok') { st.mv = false; toast('تم حفظ الترتيب'); return draw(); }
    if (st.z === 'fold') {
      if (k === 'ArrowUp') { if (st.fi > 0) { st.fi--; st.chi = 0; st.co = 0; } else { st.z = 'top'; st.ti = st.tab; } }
      else if (k === 'ArrowDown') { if (st.fi < fs.length - 1) { st.fi++; st.chi = 0; st.co = 0; } }
      else if (k === 'ArrowLeft' || k === 'ok') { if (st.q) { st.q = ''; $('hbSearch').value = ''; endSearch(); } if (itemsOf(fs[st.fi]).length) st.z = 'ch'; }
      return draw();
    }
    if (k === 'ArrowUp') { if (st.chi > 0) st.chi--; else { st.z = 'top'; st.ti = st.tab; } }
    else if (k === 'ArrowDown') { if (st.chi < list.length - 1) st.chi++; }
    else if (k === 'ArrowRight') st.z = 'fold';
    else if (k === 'ok') { var c = list[st.chi]; if (c) playCh(c, st.q ? '' : fs[st.fi] && fs[st.fi].id); }
    draw();
  }
  function vodKey(k, t) {
    var cs = st.q ? [{ id: '?' }] : vcats(t), list = vitems(t, cs[st.ci] ? cs[st.ci].id : '*'), n = list.length;
    if (st.z === 'cat') {
      if (k === 'ArrowLeft') { st.ci = Math.min(cs.length - 1, st.ci + 1); st.gi = 0; st.go = 0; }
      else if (k === 'ArrowRight') { st.ci = Math.max(0, st.ci - 1); st.gi = 0; st.go = 0; }
      else if (k === 'ArrowUp') { st.z = 'top'; st.ti = st.tab; }
      else if (k === 'ArrowDown' || k === 'ok') { if (n) st.z = 'grid'; }
      return draw();
    }
    var col = st.gi % GC;
    if (k === 'ArrowLeft') { if (col < GC - 1 && st.gi < n - 1) st.gi++; }
    else if (k === 'ArrowRight') { if (col > 0) st.gi--; }
    else if (k === 'ArrowDown') { if (st.gi + GC < n) st.gi += GC; else if (Math.floor(st.gi / GC) < Math.floor((n - 1) / GC)) st.gi = n - 1; }
    else if (k === 'ArrowUp') { if (st.gi >= GC) st.gi -= GC; else st.z = 'cat'; }
    else if (k === 'ok') { if (list[st.gi]) openDet(list[st.gi]); return; }
    draw();
  }
  function rowsKey(k) {
    var rows = st.rows || [], R = rows[st.r]; if (!R) { if (k === 'ArrowUp') { st.z = 'top'; st.ti = st.tab; } return draw(); }
    var c = st.rc[st.r] || 0, max = R.k === 'hero' ? 1 : R.l.length - 1;
    if (k === 'ArrowLeft') st.rc[st.r] = Math.min(max, c + 1);
    else if (k === 'ArrowRight') st.rc[st.r] = Math.max(0, c - 1);
    else if (k === 'ArrowUp') { if (st.r > 0) st.r--; else { st.z = 'top'; st.ti = st.tab; } }
    else if (k === 'ArrowDown') { if (st.r < rows.length - 1) st.r++; }
    else if (k === 'ok') {
      var it = R.l[c];
      if (R.k === 'hero') {
        if (it.v) { if (c === 0 && it.v.t === 'xm') return playVod(it.v); return openDet(it.v); }
        if (c === 0) return playCh(it.c, 'recent');
        st.tab = 1; st.z = 'fold'; return draw();
      }
      if (R.k === 'ch') return playCh(it, R.fid || (rows[st.r].n.indexOf('مفضل') >= 0 ? 'fav' : 'recent'));
      if (it.t === 'xs' || (it.t === 'xm' && !R.prog)) return openDet(it);
      return playVod(it);
    }
    draw();
  }
  function detKey(k) {
    var d = st.det, bs = detBtns(), ss = d.seasons || [], eps = ss[d.sn] ? ss[d.sn].eps : [];
    if (k === 'ArrowUp') { if (st.dz > 0) st.dz--; else { st.z = 'top'; st.ti = st.tab; } }
    else if (k === 'ArrowDown') { if (st.dz === 0 && ss.length) st.dz = 1; else if (st.dz === 1 && eps.length) st.dz = 2; }
    else if (k === 'ArrowLeft') { if (st.dz === 0) st.di = Math.min(bs.length - 1, st.di + 1); else if (st.dz === 1) { d.sn = Math.min(ss.length - 1, d.sn + 1); st.ei = 0; st.eo = 0; } else st.ei = Math.min(eps.length - 1, st.ei + 1); }
    else if (k === 'ArrowRight') { if (st.dz === 0) st.di = Math.max(0, st.di - 1); else if (st.dz === 1) { d.sn = Math.max(0, d.sn - 1); st.ei = 0; st.eo = 0; } else if (st.ei > 0) st.ei--; }
    else if (k === 'ok') {
      if (st.dz === 0) { var b = bs[st.di]; if (b.id === 'fav') { favCur(); } else if (b.id === 'play') { if (d.it.t === 'xs') { if (eps.length) playEp(0); } else playVod(d.it); return; } }
      else if (st.dz === 1) { st.dz = 2; }
      else if (eps[st.ei]) return playEp(st.ei);
    }
    draw();
  }
  function playEp(i) {
    var d = st.det, s = d.seasons[d.sn]; var m = jget(pk('hubSn'), {}); m[d.it.id] = s.n; jset(pk('hubSn'), m);
    playVod(s.eps[i], s.eps, i, d.it.n + ' · الموسم ' + s.n);
  }

  /* ================================================================ open / close */
  var tick = null;
  function open(tab) {
    var m = $('hubModal'); if (!m) return;
    var i = -1; TABS.forEach(function (t, k) { if (t.id === tab) i = k; });
    if (i >= 0) st.tab = i; else if (!st.opened) st.tab = 1;
    st.opened = true; st.det = null; st.mv = false; st.z = TABS[st.tab].id === 'live' ? (folders().length ? 'ch' : 'fold') : 'top'; st.ti = st.tab;
    if (TABS[st.tab].id === 'home' || TABS[st.tab].id === 'my') st.z = 'rows';
    if (TABS[st.tab].id === 'm' || TABS[st.tab].id === 's') st.z = 'cat';
    try { logoPull(); } catch (e) {}
    try { if (L()) L().pull(false); if (window.Live && window.Live.prefetch) window.Live.prefetch(); if (V() && hasVod()) V().pull(); } catch (e) {}
    if (window.closeModal) try { window.closeModal(); } catch (e) {}
    m.classList.add('on'); memo.k = '';
    if (window.__setLayer) window.__setLayer('hub');
    try { localStorage.setItem('lvSeenSig', String(Date.now())); if (window.__refreshBadges) window.__refreshBadges(); } catch (e) {}
    clearInterval(tick); tick = setInterval(function () { if (!on()) return clearInterval(tick); clock(); if (TABS[st.tab].id === 'live' && !st.det) drawLive(); }, 30000);
    draw();
    /* lists that arrive later (the account, a slow link) redraw the screen */
    var n = 0, t = setInterval(function () { if (!on() || ++n > 20) return clearInterval(t); var k0 = memo.k; memo.k = ''; folders(); if (memo.k !== k0) draw(); }, 1500);
  }
  function close() {
    var m = $('hubModal'); if (m) m.classList.remove('on');
    endSearch(); clearInterval(tick);
    if (window.__closeHub) window.__closeHub();
  }
  document.addEventListener('DOMContentLoaded', function () {
    var b = $('hbSearch');
    if (b) b.addEventListener('input', function () { st.q = b.value.replace(/^\s+|\s+$/g, ''); st.chi = 0; st.co = 0; st.gi = 0; st.go = 0; st.r = 0; st.rc = []; draw(); });
  });
  /* the player's star button: add the playing channel to the favourites */
  window.__liveFav = function (u, n) {
    var a = L(); if (!a) return '';
    var c = null; folders().forEach(function (f) { if (!c) itemsOf(f).forEach(function (x) { if (!c && x.u === u && x.n === n) c = x; }); });
    var on2 = a.toggleFav(c || { n: n, u: u }); memo.k = ''; return on2 ? '1' : '0';
  };
  window.Hub = { open: open, close: close, key: key, draw: draw, on: on };

  /* everything that opened the old screens opens this one now */
  function hook() {
    if (window.Live && !window.Live._open) { window.Live._open = window.Live.open; window.Live.open = function () { open('live'); }; window.Live.search = function (v) { open('live'); st.q = v || ''; $('hbSearch').value = st.q; endSearch(); draw(); }; }
    if (window.Vod && !window.Vod._open) { window.Vod._open = window.Vod.open; window.Vod.open = function () { open('m'); }; }
  }
  hook();
})();
