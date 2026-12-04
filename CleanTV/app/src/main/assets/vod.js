/* تطبيق الأفلام والمسلسلات: the films and the series of the user's own IPTV account (Xtream), and nothing else.
   The account is typed in the phone app and stays on the TV. The name of the app is the user's (settings.vodName). ES5 on purpose (old TV WebViews). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var COLS = 6, PAGE = 60, TTL = 6 * 3600000;
  var TABS = [{ id: 'm', n: '🎬 أفلام' }, { id: 's', n: '📺 مسلسلات' }, { id: 'fav', n: '⭐ المفضلة' }, { id: 'search', n: '🔎 بحث', tool: 1 }, { id: 'favm', n: '➕ إضافة للمفضلة', tool: 1 }, { id: 'cinema', n: '🎭 وضع السينما', tool: 1 }, { id: 'refresh', n: '🔄 تحديث', tool: 1 }];
  var st = { f: 'tab', tab: 0, ti: 0, ci: 0, gi: 0, off: 0, q: '', favm: false, sub: null, msg: '', list: [], cats: [], key: '' };
  var D = { k: '', m: null, s: null, err: '', busy: false };
  function S() { return (window.__getSettings && window.__getSettings()) || {}; }
  function appName() { return String(S().vodName || '').trim() || 'الأفلام والمسلسلات'; }
  function toast(t) { if (window.toastMsg) window.toastMsg(t); }

  /* ---------------------------------------------------------------- the account */
  function xt() {
    var x = S().xtream; if (!x || !x.host || !x.user || !x.pass || x.vod === false) return null;
    var h = String(x.host).trim(); if (!/^https?:\/\//i.test(h)) h = 'http://' + h; h = h.replace(/^(https?:\/\/[^\/?#]+).*$/i, '$1');
    try { var kb = localStorage.getItem('xtBase|' + h); if (kb) h = kb; } catch (e) {}
    return { host: h, host0: String(x.host).trim(), user: String(x.user).trim(), pass: String(x.pass).trim() };
  }
  function xtUa(x) { try { return (window.Android && window.Android.getPref && window.Android.getPref('uaOk|' + x.host.replace(/^https?:\/\//i, '').replace(/[:\/].*$/, ''))) || ''; } catch (e) { return ''; } }
  function q(x, a, extra) { return '/player_api.php?username=' + encodeURIComponent(x.user) + '&password=' + encodeURIComponent(x.pass) + '&action=' + a + (extra || ''); }
  function xtJson(x, a, extra) {
    var p = window.__xtFetch ? window.__xtFetch(x, q(x, a, extra)) : (window.__fetchText ? window.__fetchText(x.host + q(x, a, extra)) : Promise.resolve('ERR:no'));
    return p.then(function (t) { if (String(t).indexOf('ERR:') === 0) D.err = String(t).slice(4); try { return JSON.parse(t); } catch (e) { return null; } }, function () { return null; });
  }
  function pack(cats, list, mk) {
    var names = {}, order = [], seen = {}, items = [];
    (cats || []).forEach(function (o) { names[o.category_id] = o.category_name; });
    (list || []).forEach(function (o) { var c = String(o.category_id == null ? '' : o.category_id); if (!seen[c]) { seen[c] = 1; order.push({ id: c, n: names[c] || 'بدون تصنيف' }); } var it = mk(o); it.c = c; items.push(it); });
    return { cats: order, items: items };
  }
  /* playlist links the user gets from his own provider (an M3U link): films and series listed in it, played directly */
  function links() { var t = String(S().vodLinks || ''); return t.split(/\s+/).filter(function (l) { return /^https?:\/\//i.test(l); }).slice(0, 6); }
  function parseM3(text) {
    var out = [], cur = null, lines = String(text || '').replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
    lines.forEach(function (ln) {
      ln = ln.trim(); if (!ln) return;
      if (ln.indexOf('#EXTINF') === 0) cur = { n: (ln.match(/,(.*)$/) || [0, ''])[1].trim(), g: (ln.match(/group-title="([^"]*)"/) || [0, ''])[1].trim(), l: (ln.match(/tvg-logo="([^"]*)"/) || [0, ''])[1] };
      else if (ln.charAt(0) !== '#' && /^https?:/i.test(ln) && cur) { cur.u = ln; out.push(cur); cur = null; }
    });
    return out;
  }
  function pullLinks() {
    var L = links(), VI = (S().vodItems || []).filter(function (o) { return o && /^https?:/i.test(o.u || ''); });
    if (!L.length && !VI.length) return Promise.resolve(null);
    var key = L.join('|') + '#' + VI.length;
    try { var c = JSON.parse(localStorage.getItem('vodLk') || 'null'); if (c && c.k === key && Date.now() - c.t < TTL) return Promise.resolve(c); } catch (e) {}
    return Promise.all(L.map(function (u) { return window.__fetchText ? window.__fetchText(u) : Promise.resolve('ERR:no'); })).then(function (rs) {
      var items = [], bad = '';
      rs.forEach(function (t) { if (String(t).indexOf('#EXT') >= 0) items = items.concat(parseM3(t)); else bad = String(t).indexOf('ERR:') === 0 ? String(t).slice(4) : 'الرابط ما يرجّع قائمة M3U'; });
      VI.forEach(function (o) { items.push({ n: o.n || 'فيديو', g: 'روابط مباشرة', l: '', u: o.u, vi: 1 }); });
      if (!items.length) { D.err = bad || 'القائمة فاضية'; return null; }
      var M = [], Sr = [], isS = function (it) { return !it.vi && /مسلسل|series|episode|season|حلقة|موسم|\bS\d{1,2}\s?E\d{1,3}\b/i.test(it.g + ' ' + it.n); };
      items.forEach(function (it) { var o = { t: 'ml', n: it.n, id: it.u, u: it.u, img: it.l || '', c: 'L:' + (it.g || 'بدون تصنيف') }; (isS(it) ? Sr : M).push(o); });
      var mk = function (a) { var seen = {}, cats = []; a.forEach(function (o) { if (!seen[o.c]) { seen[o.c] = 1; cats.push({ id: o.c, n: o.c.slice(2) }); } }); return { cats: cats, items: a }; };
      var res = { k: key, t: Date.now(), m: mk(M), s: mk(Sr) };
      try { localStorage.setItem('vodLk', JSON.stringify(res)); } catch (e) {}
      return res;
    }, function () { return null; });
  }
  function mkM(o) { return { t: 'xm', n: String(o.name || '').trim(), id: o.stream_id, ext: o.container_extension || 'mp4', img: o.stream_icon || '', r: o.rating || '', a: +o.added || 0 }; }
  function mkS(o) { return { t: 'xs', n: String(o.name || '').trim(), id: o.series_id, img: o.cover || '', r: o.rating || '', a: +o.last_modified || 0, y: String(o.releaseDate || o.release_date || '').slice(0, 4), gn: o.genre || '' }; }
  /* a very big account: the whole list at once is too much for the TV, so each category is fetched when it is opened */
  function lazy(cats) { return { lazy: true, done: {}, busy: {}, cats: cats.map(function (o) { return { id: String(o.category_id), n: o.category_name || 'بدون تصنيف' }; }), items: [] }; }
  function lazyLoad(tab, src, cid) {
    var x = xt(); if (!x || src.busy[cid]) return; src.busy[cid] = 1; st.msg = 'جاري تحميل القسم…';
    xtJson(x, tab === 'm' ? 'get_vod_streams' : 'get_series', '&category_id=' + encodeURIComponent(cid)).then(function (arr) {
      src.busy[cid] = 0; src.done[cid] = 1; st.msg = (arr && arr.length) ? '' : 'القسم فاضي أو السيرفر ما رد' + (D.err ? ': ' + D.err : '');
      (arr || []).forEach(function (o) { var it = (tab === 'm' ? mkM : mkS)(o); it.c = cid; src.items.push(it); });
      st.key = ''; draw();
    });
  }
  function mergeP(a, b) { return !b ? a : !a ? b : { cats: a.cats.concat(b.cats), items: a.items.concat(b.items) }; }
  function pull(force) {
    var x = xt();
    if (!x) {
      if (!links().length) { D.m = D.s = null; D.k = ''; draw(); return Promise.resolve(); }
      D.err = ''; return pullLinks().then(function (r) { D.k = 'links'; D.m = r ? r.m : { cats: [], items: [] }; D.s = r ? r.s : { cats: [], items: [] }; st.msg = ''; st.key = ''; draw(); });
    }
    var key = x.host0 + '|' + x.user;
    /* what was fetched before shows at once (even when old); an old copy is checked again quietly and only what is new changes */
    if (!force && D.k === key && D.m) { draw(); if (Date.now() - (D.t || 0) > TTL) fetchXt(x, key, 0); return Promise.resolve(); }
    if (!force) { var c = readCache(key); if (c) { D.k = key; D.m = c.m; D.s = c.s; D.t = c.t || 0; draw(); if (Date.now() - D.t > TTL) fetchXt(x, key, 0); return Promise.resolve(); } }
    return fetchXt(x, key, force ? 2 : 1);
  }
  /* the cache: the page's own storage refuses big accounts (a few megabytes), so the screen keeps a file of it too */
  var CK = 'vodXt2';
  function readCache(key) {
    var raw = '';
    try { raw = localStorage.getItem(CK) || ''; } catch (e) {}
    if (!raw) { try { raw = (window.Android && window.Android.cacheGet && window.Android.cacheGet(CK)) || ''; } catch (e) {} }
    try { var c = raw ? JSON.parse(raw) : null; return c && c.k === key && c.m && c.s ? c : null; } catch (e) { return null; }
  }
  function writeCache(o) {
    var t = JSON.stringify(o, function (k, v) { return k === '_new' || k === 'byCat' || k === 'busy' || k === '_newN' || k === '_bcN' ? undefined : v; });
    var ok = false;
    try { if (t.length < 2400000) { localStorage.setItem(CK, t); ok = true; } } catch (e) {}
    if (!ok) { try { localStorage.removeItem(CK); } catch (e) {} }
    try { if (window.Android && window.Android.cacheSet) window.Android.cacheSet(CK, ok ? '' : t); } catch (e) {}
  }
  function ids(src) { var o = {}; ((src && src.items) || []).forEach(function (i) { o[i.id] = 1; }); return o; }
  function newCount(old, now) { if (!old || !now) return 0; var o = ids(old), n = 0; (now.items || []).forEach(function (i) { if (!o[i.id]) n++; }); return n; }
  /* mode: 0 = quiet check in the background, 1 = first load (a message while it comes), 2 = the user pressed «تحديث» */
  function fetchXt(x, key, mode) {
    if (D.busy) return D.busyP || Promise.resolve(); D.busy = true; D.err = '';
    if (mode === 1) { st.msg = 'جاري تحميل الأفلام والمسلسلات من حسابك…'; draw(); }
    var oldM = D.k === key ? D.m : null, oldS = D.k === key ? D.s : null;
    var done = function () { D.busy = false; D.busyP = null; };
    return D.busyP = Promise.all([xtJson(x, 'get_vod_categories'), xtJson(x, 'get_vod_streams'), xtJson(x, 'get_series_categories'), xtJson(x, 'get_series'), pullLinks()]).then(function (r) {
      done();
      var m = (r[1] == null && r[0] && r[0].length) ? lazy(r[0]) : pack(r[0], r[1], mkM);
      var s = (r[3] == null && r[2] && r[2].length) ? lazy(r[2]) : pack(r[2], r[3], mkS);
      if (r[4]) { if (!m.lazy) m = mergeP(m, r[4].m); if (!s.lazy) s = mergeP(s, r[4].s); }
      var n = m.items.length + s.items.length, lz = m.lazy || s.lazy;
      /* the server did not answer: what is on the screen stays */
      if (!n && !lz) { if (oldM) { if (mode === 2) toast('تعذّر التحديث' + (D.err ? ': ' + D.err : '') + ' — بقت القائمة السابقة'); st.msg = ''; draw(); return; } }
      var nm = newCount(oldM, m), ns = newCount(oldS, s);
      /* a quiet check that found the same lists: leave the screen as it is (no redraw, no jump) */
      if (mode === 0 && oldM && !lz && !nm && !ns && m.items.length === oldM.items.length && s.items.length === (oldS ? oldS.items.length : 0)) { D.t = Date.now(); writeCache({ k: key, t: D.t, m: D.m, s: D.s }); return; }
      D.k = key; D.m = m; D.s = s; D.t = Date.now();
      if (n) writeCache({ k: key, t: D.t, m: m, s: s });
      if (mode === 2) toast(lz ? 'الحساب كبير: الأقسام تنزل وحدة وحدة لما تفتحها' : !n ? 'تعذّر التحديث' + (D.err ? ': ' + D.err : '') : oldM ? (nm || ns ? 'جديد: ' + nm + ' فيلم · ' + ns + ' مسلسل' : 'ماكو شي جديد') : 'تم: ' + m.items.length + ' فيلم · ' + s.items.length + ' مسلسل');
      st.msg = ''; st.key = ''; draw();
    }, function () { done(); st.msg = ''; draw(); });
  }

  /* ---------------------------------------------------------------- favourites */
  function favs() { try { return JSON.parse(localStorage.getItem((window.__pk ? window.__pk('vodFav') : 'vodFav')) || '[]') || []; } catch (e) { return []; } }
  function fk(it) { return it.t + ':' + it.id; }
  function toggleFav(it) {
    var l = favs(), k = fk(it), had = l.some(function (f) { return fk(f) === k; });
    l = had ? l.filter(function (f) { return fk(f) !== k; }) : [{ t: it.t, n: it.n, id: it.id, u: it.u, ext: it.ext, img: it.img, c: it.c }].concat(l).slice(0, 300);
    try { localStorage.setItem((window.__pk ? window.__pk('vodFav') : 'vodFav'), JSON.stringify(l)); } catch (e) {}
    return !had;
  }

  /* ---------------------------------------------------------------- what is on the screen */
  function compute() {
    var tab = TABS[st.tab].id, src = tab === 'm' ? D.m : tab === 's' ? D.s : null;
    if (st.sub) { st.cats = []; return; }
    if (tab === 'fav') { st.cats = []; st.list = favs(); return; }
    if (src && src.lazy) {
      st.cats = src.cats.slice(); if (st.ci >= st.cats.length) st.ci = 0;
      var lc = st.cats[st.ci] ? st.cats[st.ci].id : null;
      if (lc != null && !src.done[lc]) lazyLoad(tab, src, lc);
      var ll = src.items.filter(function (i) { return i.c === lc; });
      if (st.q) { var lw = st.q.toLowerCase(); ll = src.items.filter(function (i) { return i.n.toLowerCase().indexOf(lw) >= 0; }); }
      st.list = ll; return;
    }
    st.cats = src ? [{ id: '*', n: 'الكل (' + src.items.length + ')' }].concat(src.cats) : [];
    if (st.ci >= st.cats.length) st.ci = 0;
    var cid = st.cats[st.ci] ? st.cats[st.ci].id : '*', all = src ? src.items : [];
    var l = cid === '*' ? all : all.filter(function (i) { return i.c === cid; });
    if (st.q) { var w = st.q.toLowerCase(); l = all.filter(function (i) { return i.n.toLowerCase().indexOf(w) >= 0; }); }
    st.list = l;
  }
  function emptyMsg() {
    if (st.msg) return st.msg;
    if (!xt() && !links().length) return 'هذا التطبيق يعرض أفلام ومسلسلات حساب IPTV أو رابط قائمة من مزوّدك فقط.\nأضف الحساب من تطبيق مدير الشاشة ← قنواتي الخاصة ← حساب IPTV';
    if (TABS[st.tab].id === 'fav') return 'ماكو شي بالمفضلة. فعّل «➕ إضافة للمفضلة» واضغط OK على أي فيلم أو مسلسل';
    if (st.q) return 'ماكو نتيجة لـ «' + st.q + '»';
    if (D.err) return 'تعذّر جلب المحتوى من الحساب (' + D.err + ')\nتأكد من بيانات الحساب ثم اضغط «🔄 تحديث»';
    return 'الحساب ما بيه محتوى بهذا القسم';
  }
  /* menu rows are built once, afterwards only their classes change (same trick as قنواتي) */
  function row(el, items) {
    var sig = '', i, k = el.children;
    for (i = 0; i < items.length; i++) sig += items[i].s + '\u0001';
    if (el._sig !== sig || !k || k.length !== items.length) { el._sig = sig; var h = ''; for (i = 0; i < items.length; i++) h += items[i].h; el.innerHTML = h; return; }
    for (i = 0; i < items.length; i++) if (k[i].className !== items[i].c) k[i].className = items[i].c;
  }
  function draw() {
    try { if (window.__hubData) window.__hubData(); } catch (e) {}
    if (!$('vodModal')) return;
    compute();
    $('vdTitle').textContent = appName();
    var ti = TABS.map(function (t, i) { var cc = 'vd-tab' + (t.tool ? ' tool' : '') + ((!t.tool && i === st.tab) || (t.id === 'favm' && st.favm) || (t.id === 'search' && st.q) || (t.id === 'cinema' && cinemaOn()) ? ' on' : '') + (st.f === 'tab' && i === st.ti ? ' focus' : ''); return { s: t.n, c: cc, h: '<div class="' + cc + '">' + t.n + '</div>' }; });
    row($('vdTabs'), ti);
    var from = Math.max(0, Math.min(st.ci - 4, st.cats.length - 10)), ci = [];
    for (var i = from; i < Math.min(st.cats.length, from + 10); i++) { var cc = 'vd-sec' + (i === st.ci ? ' on' : '') + (st.f === 'cat' && i === st.ci ? ' focus' : ''); ci.push({ s: st.cats[i].n, c: cc, h: '<div class="' + cc + '">' + esc(st.cats[i].n) + '</div>' }); }
    row($('vdSecs'), ci); $('vodModal').setAttribute('data-nocat', st.cats.length ? '0' : '1');
    var n = st.list.length; if (st.gi >= n) st.gi = Math.max(0, n - 1);
    var pg = Math.floor(st.gi / PAGE), a = pg * PAGE, slice = st.list.slice(a, a + PAGE), g = $('vdGrid');
    var key = st.tab + '|' + st.ci + '|' + st.q + '|' + (st.sub ? st.sub.title : '') + '|' + pg + '|' + n + '|' + (st.favm ? 1 : 0) + '|' + (slice[0] ? slice[0].n : '');
    if (key !== st.key) {
      st.key = key; try { g.classList.remove('fresh'); void g.offsetWidth; g.classList.add('fresh'); } catch (e) {} var FK = {}; favs().forEach(function (f) { FK[fk(f)] = 1; });
      g.innerHTML = n ? slice.map(function (it) {
        var img = it.img ? '<img class="vd-img" loading="lazy" decoding="async" src="' + esc(it.img) + '" alt="" onerror="this.parentNode.removeChild(this)">' : '';
        return '<div class="vd-card' + (it.t === 'xe' ? ' ep' : '') + '"><div class="vd-art"><b>' + esc(String(it.n).replace(/^ال/, '').slice(0, 2)) + '</b>' + img + (FK[fk(it)] ? '<i class="vd-star">★</i>' : '') + (it.t === 'xs' ? '<i class="vd-tag">مسلسل</i>' : '') + '</div><div class="vd-n">' + esc(it.n) + '</div></div>';
      }).join('') : '<div class="vd-empty">' + esc(emptyMsg()).replace(/\n/g, '<br>') + '</div>';
    }
    var kids = g.children, pf = g.querySelector('.focus'), want = (st.f === 'grid' && n) ? kids[st.gi - a] : null;
    if (pf && pf !== want) pf.classList.remove('focus');
    if (want && want !== pf) want.classList.add('focus');
    var wrap = $('vdGridWrap');
    if (want && wrap) { var H = wrap.clientHeight, t = want.offsetTop, h = want.offsetHeight, o = st.off; if (t - o < 12) o = Math.max(0, t - 12); else if (t + h - o > H - 12) o = t + h - H + 12; st.off = o; } else if (!want) st.off = 0;
    g.style.transform = 'translateY(' + (-st.off) + 'px)';
    $('vdSub').textContent = st.sub ? st.sub.title : st.q ? 'نتائج البحث' : '';
    $('vdCount').textContent = n ? (st.gi + 1) + ' / ' + n : '';
    $('vdHint').textContent = st.favm ? 'وضع المفضلة: OK يضيف العنصر أو يشيله · اطفيه من «➕ إضافة للمفضلة»' : 'الأسهم للتنقل · OK تشغيل · داخل الفيلم: يمين/يسار تقديم وتأخير، OK إيقاف مؤقت · رجوع للخروج';
  }

  /* ---------------------------------------------------------------- playing */
  function cinemaOn() { try { return localStorage.getItem('vodCinema') === '1'; } catch (e) { return false; } }
  /* a one-button show before a film: curtains open over a countdown, then the film starts — purely visual, nothing is skipped */
  function playCinema(go) {
    var fx = $('cinemaFx'); if (!fx) return go();
    var n = 3;
    fx.innerHTML = '<div class="cn-l"></div><div class="cn-r"></div><div class="cn-n">' + n + '</div>';
    fx.classList.add('on');
    var t = setInterval(function () {
      n--;
      if (n > 0) fx.innerHTML = '<div class="cn-l"></div><div class="cn-r"></div><div class="cn-n">' + n + '</div>';
      else { clearInterval(t); fx.classList.add('open'); setTimeout(function () { fx.classList.remove('on', 'open'); fx.innerHTML = ''; go(); }, 900); }
    }, 700);
  }
  function toPlayer(item) {
    if (!window.Android || !window.Android.playLive) return toast('التشغيل يحتاج الشاشة نفسها');
    if (window.__logWatch) window.__logWatch('vod', item.n);
    var go = function () { window.Android.playLive(JSON.stringify({ vod: 1, list: [item], folders: [], fold: 0 }), 0); };
    if (cinemaOn()) playCinema(go); else go();
  }
  function play(it) {
    if (st.favm && it.t !== 'xe') { var on = toggleFav(it); st.key = ''; toast(on ? '⭐ انضاف للمفضلة: ' + it.n : 'انشال من المفضلة: ' + it.n); return draw(); }
    if (it.t === 'ml') return toPlayer({ n: it.n, u: it.u });
    var x = xt(); if (!x) return toast('أضف حساب IPTV من مدير الشاشة');
    var base = x.host + '/', cred = encodeURIComponent(x.user) + '/' + encodeURIComponent(x.pass) + '/', ua = xtUa(x);
    if (it.t === 'xm') return toPlayer({ n: it.n, ua: ua, u: base + 'movie/' + cred + it.id + '.' + (it.ext || 'mp4') });
    if (it.t === 'xe') return toPlayer({ n: it.n, ua: ua, u: base + 'series/' + cred + it.id + '.' + (it.ext || 'mp4') });
    if (it.t === 'xs') {
      toast('جاري تحميل الحلقات…');
      xtJson(x, 'get_series_info', '&series_id=' + it.id).then(function (j) {
        var eps = [], seasons = (j && j.episodes) || {};
        Object.keys(seasons).sort(function (a, b) { return a - b; }).forEach(function (sn) { (seasons[sn] || []).forEach(function (e) { eps.push({ t: 'xe', id: e.id, ext: e.container_extension || 'mp4', img: (e.info && e.info.movie_image) || it.img, n: 'م' + sn + ' · ح' + (e.episode_num || '') + (e.title ? ' · ' + e.title : '') }); }); });
        if (!eps.length) return toast('ماكو حلقات لهذا المسلسل');
        st.sub = { title: it.n, back: { list: st.list, gi: st.gi, ci: st.ci } }; st.list = eps; st.gi = 0; st.off = 0; st.key = ''; st.f = 'grid'; draw();
      });
    }
  }

  /* ---------------------------------------------------------------- search box and keys */
  function box() { return $('vdSearch'); }
  function startSearch() { var b = box(); if (!b) return; b.classList.add('on'); b.value = st.q || ''; b.focus(); }
  function endSearch(clear) { var b = box(); if (!b) return; b.blur(); if (clear) { b.value = ''; st.q = ''; } b.classList.toggle('on', !!st.q); }
  document.addEventListener('DOMContentLoaded', function () { var b = box(); if (b) b.addEventListener('input', function () { st.q = b.value.replace(/^\s+|\s+$/g, ''); st.gi = 0; st.off = 0; st.sub = null; st.key = ''; if (TABS[st.tab].id === 'fav') st.tab = 0; draw(); }); });
  function reset() { st.gi = 0; st.off = 0; st.sub = null; st.key = ''; }
  function key(k) {
    if (k === 'back') {
      if (st.sub) { var b = st.sub.back; st.sub = null; st.gi = b.gi; st.ci = b.ci; st.off = 0; st.key = ''; return draw(); }
      if (st.q) { endSearch(true); reset(); return draw(); }
      if (st.f === 'grid') { st.f = st.cats.length ? 'cat' : 'tab'; return draw(); }
      if (st.f === 'cat') { st.f = 'tab'; return draw(); }
      if (window.__closeVod) window.__closeVod(); return;
    }
    var n = st.list.length;
    if (st.f === 'tab') {
      if (k === 'ArrowRight') st.ti = Math.max(0, st.ti - 1);
      else if (k === 'ArrowLeft') st.ti = Math.min(TABS.length - 1, st.ti + 1);
      else if (k === 'ArrowDown') st.f = st.cats.length ? 'cat' : (n ? 'grid' : 'tab');
      else if (k === 'ok') {
        var id = TABS[st.ti].id;
        if (id === 'search') return startSearch();
        if (id === 'favm') { st.favm = !st.favm; toast(st.favm ? 'اضغط OK على أي فيلم أو مسلسل حتى ينضاف للمفضلة' : 'انطفى وضع المفضلة'); }
        else if (id === 'cinema') { var on = !cinemaOn(); try { localStorage.setItem('vodCinema', on ? '1' : '0'); } catch (e) {} toast(on ? '🎭 وضع السينما شغّال: ستارة وعدّ تنازلي قبل كل فيلم' : 'وضع السينما انطفى'); }
          else if (id === 'refresh') { toast('جاري التحديث…'); reset(); return pull(true); }
        else { st.tab = st.ti; st.ci = 0; endSearch(true); reset(); }
      }
      return draw();
    }
    if (st.f === 'cat') {
      if (k === 'ArrowUp') { if (st.ci === 0) st.f = 'tab'; else { st.ci--; reset(); } }
      else if (k === 'ArrowDown') { if (st.ci < st.cats.length - 1) { st.ci++; reset(); } }
      else if ((k === 'ArrowLeft' || k === 'ok') && n) st.f = 'grid';
      return draw();
    }
    if (k === 'ArrowRight') { if (st.gi % COLS === 0) st.f = st.cats.length ? 'cat' : 'grid'; else st.gi--; }
    else if (k === 'ArrowLeft') { if (st.gi + 1 < n && st.gi % COLS < COLS - 1) st.gi++; }
    else if (k === 'ArrowUp') { if (st.gi - COLS >= 0) st.gi -= COLS; else st.f = 'tab'; }
    else if (k === 'ArrowDown') { if (st.gi + COLS < n) st.gi += COLS; else if (st.gi < n - 1) st.gi = n - 1; }
    else if (k === 'ok') { if (st.list[st.gi]) play(st.list[st.gi]); return; }
    draw();
  }
  /* a quiet signal on the app icon: did the account bring more films or episodes since the last time this app was opened? */
  function vodSig() { try { return D.m && D.s ? D.m.items.length + D.s.items.length : 0; } catch (e) { return 0; } }
  /* what the merged app (hub.js) needs: the account, its lists, and the address that plays an item */
  function urlOf(it) {
    if (it.t === 'ml') return { n: it.n, u: it.u };
    var x = xt(); if (!x) return null;
    var base = x.host + '/', cred = encodeURIComponent(x.user) + '/' + encodeURIComponent(x.pass) + '/', ua = xtUa(x);
    if (it.t === 'xm') return { n: it.n, ua: ua, u: base + 'movie/' + cred + it.id + '.' + (it.ext || 'mp4') };
    if (it.t === 'xe') return { n: it.n, ua: ua, u: base + 'series/' + cred + it.id + '.' + (it.ext || 'mp4') };
    return null;
  }
  window.Vod = {
    api: { data: function () { return D; }, pull: pull, xt: xt, json: function (a, extra) { var x = xt(); return x ? xtJson(x, a, extra) : Promise.resolve(null); }, urlOf: urlOf, favs: favs, toggleFav: toggleFav, fk: fk,
      lazyLoad: function (tab, cid, cb) { var src = tab === 'm' ? D.m : D.s; if (!src || !src.lazy) return cb && cb(); if (src.done[cid]) return cb && cb(); lazyLoad(tab, src, cid); var n = 0, t = setInterval(function () { if (src.done[cid] || ++n > 60) { clearInterval(t); if (cb) cb(); } }, 300); },
      links: links, cinema: cinemaOn, playCinema: playCinema },
    PKG: '__vod', name: appName,
    prefetch: function () { try { pull(false); } catch (e) {} },
    hasNew: function () { try { return vodSig() > (+localStorage.getItem('vodSeenSig') || 0); } catch (e) { return false; } },
    open: function () { st.f = 'tab'; st.ti = st.tab; st.sub = null; st.key = ''; $('vodModal').classList.add('on'); if (window.__setLayer) window.__setLayer('vod'); try { localStorage.setItem('vodSeenSig', String(vodSig())); if (window.__refreshBadges) window.__refreshBadges(); } catch (e) {} pull(false); },
    /* jumps straight to one category of the account's films or series (used by «شنو أشوف الليلة؟») */
    openCategory: function (tabId, re) {
      Vod.open();
      var pick = function () {
        st.tab = tabId; st.ti = tabId; st.sub = null; st.q = ''; st.key = ''; compute();
        var i = 0; for (var k = 0; k < st.cats.length; k++) if (re.test(st.cats[k].n)) { i = k; break; }
        st.ci = i; compute(); st.f = st.list.length ? 'grid' : (st.cats.length ? 'cat' : 'tab'); draw();
      };
      if (D.m) pick(); else pull(false).then(pick);
    },
    key: key,
    data: function () { return D; }, go: function (it) { if (it.t === 'xs') { Vod.open(); play(it); } else play(it); }, favs: favs, toggleFav: toggleFav,
    _t: { state: st, data: D }
  };
})();
