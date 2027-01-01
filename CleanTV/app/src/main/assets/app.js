(function () {
  'use strict';

  var TZ = 'Asia/Baghdad';
  var A = window.Android;
  var HAS_ANDROID = typeof A !== 'undefined';
  var DAY = 86400000;

  // In the phone app's live preview the design comes straight from the editor (never from shared storage), so every change shows.
  function pvCfg() { return PREVIEW && typeof PD === 'object' && PD && PD.cfg ? PD.cfg : null; }
  function load(k, d) {
    var c = pvCfg();
    if (c && (k in c || CONFIG_KEYS.indexOf(k) >= 0 || k === 'carcfg')) { var x = c[k]; return x == null ? d : JSON.parse(JSON.stringify(x)); }
    try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
  }
  var PREVIEW = /[?&]preview=1/.test(location.search);
  if (PREVIEW) { try { var PD = window.parent.__PREVIEW_DATA || {}; if (PD.cfg) PD = Object.assign({}, PD, { cfg: JSON.parse(JSON.stringify(PD.cfg)) }); if (PD.apps) window.__DEMO_APPS = PD.apps; if (PD.bg) window.__DEMO_BG = PD.bg; if (PD.tv) window.__DEMO_TV = true; } catch (e) {} }
  var CONFIG_KEYS = ['settings', 'layout', 'appOrder', 'appHidden', 'customIcons', 'cityIdx', 'hijriOffset', 'bgSource', 'bgPinned'];
  var cfgT = null;
  function save(k, v) {
    var pc = pvCfg(); if (pc && (k in pc || CONFIG_KEYS.indexOf(k) >= 0)) { pc[k] = v; return; }
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
    if (CONFIG_KEYS.indexOf(k) >= 0) { clearTimeout(cfgT); cfgT = setTimeout(pushConfig, 800); }
  }
  // The phone app ("مدير الشاشة") reads and replaces the look through these.
  function exportConfig() {
    var o = { v: 1, mode: 'tv' };
    CONFIG_KEYS.forEach(function (k) { var x = load(k, undefined); if (x !== undefined) o[k] = x; });
    var cc = load('carcfg', undefined); if (cc !== undefined) o.carcfg = cc;
    var st = load('cfgStamp', undefined); if (st) o.stamp = st;
    var lk = load('locks', {}) || {}, kd = load('kids', {}) || {};
    o.dev = { locks: { pkgs: lk.pkgs || [], hasPin: !!lk.pin }, sched: load('sched', {}) || {}, kidsLimit: kd.limit == null ? 120 : kd.limit, kidsOn: !!kd.on, kidsApps: kd.apps || [] };
    return o;
  }
  function pushConfig() { if (HAS_ANDROID && A.writeConfig) try { A.writeConfig(JSON.stringify(exportConfig())); } catch (e) {} }
  window.exportConfig = exportConfig;
  window.importConfig = function (o) {
    if (!o || typeof o !== 'object') return;
    CONFIG_KEYS.forEach(function (k) {
      if (o[k] === undefined) return;
      try { if (o[k] === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(o[k])); } catch (e) {}
    });
    if (o.carcfg !== undefined) try { localStorage.setItem('carcfg', JSON.stringify(o.carcfg)); } catch (e) {}
    if (o.stamp) try { localStorage.setItem('cfgStamp', JSON.stringify(o.stamp)); } catch (e) {}
    if (o.dev) applyDev(o.dev);
    pushConfig();
    if (o.mode && HAS_ANDROID && A.setMode && o.mode !== A.getMode()) { A.setMode(o.mode); return; }
    setTimeout(function () { location.reload(); }, 150);
  };
  // device settings sent from the phone: app lock, sleep / wake times, kids watch time
  function applyDev(d) {
    try {
      if (d.locks) {
        var lk = load('locks', {}) || {};
        if (d.locks.pkgs) lk.pkgs = d.locks.pkgs;
        if (d.locks.pin !== undefined) lk.pin = d.locks.pin;
        localStorage.setItem('locks', JSON.stringify(lk));
        if (HAS_ANDROID && A.setLocks) A.setLocks(lk.pin ? (lk.pkgs || []).join(',') : '');
      }
      if (d.sched) {
        localStorage.setItem('sched', JSON.stringify(d.sched));
        if (HAS_ANDROID && A.schedule) { A.schedule('sleep', d.sched.sleep || ''); A.schedule('wake', d.sched.wake || ''); }
      }
      if (d.kidsLimit !== undefined || d.kidsApps) {
        var kd = load('kids', { on: false, pin: '', apps: [], limit: 120, used: {}, launchAt: 0 }) || {};
        if (d.kidsLimit !== undefined) kd.limit = +d.kidsLimit || 0;
        if (d.kidsApps) kd.apps = d.kidsApps;
        if (d.kidsPin) kd.pin = d.kidsPin;
        localStorage.setItem('kids', JSON.stringify(kd));
      }
    } catch (e) {}
  }
  if (HAS_ANDROID && A.pendingConfig) {
    try { var pend = A.pendingConfig(); if (pend) { window.importConfig(JSON.parse(pend)); return; } } catch (e) {}
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // ---------- Stage ----------
  var stage = $('stage');
  var baseW = window.innerWidth, baseH = window.innerHeight;
  function fit() {
    // ignore height changes from the on-screen keyboard; only react to real screen changes
    if (Math.abs(window.innerWidth - baseW) > 2 || window.innerHeight > baseH) { baseW = window.innerWidth; baseH = window.innerHeight; }
    var s = Math.min(baseW / 1920, baseH / 1080);
    stage.style.transform = 'scale(' + s + ')';
    stage.style.left = ((baseW - 1920 * s) / 2) + 'px';
    stage.style.top = ((window.innerHeight - 1080 * s) / 2) + 'px';
  }
  window.addEventListener('resize', fit); fit();

  var toastEl = $('toast'), toastT;
  function toast(msg, ms) { toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 3000); }

  // ---------- Bridge ----------
  var cbs = {}, cbN = 0;
  window.__cb = function (id, text) { var f = cbs[id]; delete cbs[id]; if (f) f(text); };
  function bridgeAsync(method) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (resolve) {
      var id = 'c' + (++cbN); cbs[id] = resolve;
      A[method].apply(A, args.concat([id]));
    });
  }
  function getJSON(url) {
    var t0 = Date.now();
    var p = HAS_ANDROID ? bridgeAsync('fetchAsync', url).then(function (t) { try { return t ? JSON.parse(t) : null; } catch (e) { return null; } })
      : fetch(url).then(function (r) { return r.json(); }).catch(function () { return null; });
    return p.then(function (r) { noteNet(Date.now() - t0, r != null); return r; });
  }
  // ---------- Connection quality: read off real round-trips the app was already making, not a cosmetic icon ----------
  var netSamples = [];
  function noteNet(ms, ok) {
    netSamples.push(ok ? ms : -1); if (netSamples.length > 6) netSamples.shift();
    renderNetQuality();
  }
  function renderNetQuality() {
    var dot = $('netDot'), lbl = $('netLbl'); if (!dot) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { dot.className = 'net-dot show bad'; dot.title = 'غير متصل بالإنترنت'; lbl.textContent = 'غير متصل بالإنترنت'; lbl.className = 'net-lbl' + (settings.netLabel === false ? '' : ' show'); return; }
    if (!netSamples.length) { dot.classList.remove('show'); lbl.classList.remove('show'); return; }
    var recent = netSamples.slice(-3), fails = recent.filter(function (v) { return v < 0; }).length;
    var oks = recent.filter(function (v) { return v >= 0; });
    var cls, txt;
    if (fails === recent.length) { cls = 'bad'; txt = 'تعذّر الاتصال'; }
    else {
      var avg = oks.reduce(function (a, b) { return a + b; }, 0) / oks.length;
      if (avg < 700 && fails === 0) { cls = 'good'; txt = 'الاتصال ممتاز'; }
      else if (avg < 2200 && fails < 2) { cls = 'ok'; txt = 'الاتصال مقبول'; }
      else { cls = 'bad'; txt = 'الاتصال ضعيف'; }
    }
    dot.className = 'net-dot show ' + cls; dot.title = txt; lbl.textContent = txt; lbl.className = 'net-lbl' + (settings.netLabel === false ? '' : ' show');
  }

  // ---------- Formats ----------
  var nf = new Intl.NumberFormat('ar-IQ-u-nu-arab');
  var fmtTime = new Intl.DateTimeFormat('ar-IQ-u-nu-arab', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
  var fmtGreg = new Intl.DateTimeFormat('ar-IQ-u-nu-arab', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
  var fmtGregShort = new Intl.DateTimeFormat('ar-IQ-u-nu-arab', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
  var fmtDay = fmtGregShort;
  var fmtHour = new Intl.DateTimeFormat('ar-IQ-u-nu-arab', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
  var fmtKey = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ });
  var HCAL = 'islamic-umalqura';
  try { new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura'); } catch (e) { HCAL = 'islamic'; }
  var fmtHijri = new Intl.DateTimeFormat('ar-u-ca-' + HCAL + '-nu-arab', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
  var fmtHijriDM = new Intl.DateTimeFormat('ar-u-ca-' + HCAL + '-nu-arab', { day: 'numeric', month: 'long', timeZone: TZ });
  var fmtHijriNum = new Intl.DateTimeFormat('en-u-ca-' + HCAL + '-nu-latn', { day: 'numeric', month: 'numeric', timeZone: TZ });
  var hijriOffset = load('hijriOffset', 0);

  function hijriText(d) { return fmtHijri.format(new Date(d.getTime() + hijriOffset * DAY)).replace(/\s*هـ\s*$/, ''); }
  function hijriNum(d) {
    var p = fmtHijriNum.formatToParts(new Date(d.getTime() + hijriOffset * DAY)), m = 0, day = 0;
    p.forEach(function (x) { if (x.type === 'month') m = parseInt(x.value, 10); if (x.type === 'day') day = parseInt(x.value, 10); });
    return { m: m, d: day };
  }
  function dayKey(d) { return fmtKey.format(d); }
  function daysBetween(a, b) { return Math.round((Date.parse(dayKey(b)) - Date.parse(dayKey(a))) / DAY); }
  function relDay(d) { var x = daysBetween(new Date(), d); return x === 0 ? 'اليوم' : x === 1 ? 'غداً' : ''; }
  function daysLeftText(n) {
    if (n === 0) return 'اليوم'; if (n === 1) return 'غداً'; if (n === 2) return 'باقي يومين';
    if (n <= 10) return 'باقي ' + nf.format(n) + ' أيام';
    return 'باقي ' + nf.format(n) + ' يوم';
  }
  function clockParts(d) {
    var h = '', m = '', p = '';
    fmtTime.formatToParts(d).forEach(function (x) { if (x.type === 'hour') h = x.value; else if (x.type === 'minute') m = x.value; else if (x.type === 'dayPeriod') p = x.value; });
    return { hm: h + ':' + m, p: p === 'ص' ? 'صباحاً' : (p === 'م' ? 'مساءً' : p) };
  }

  // ---------- Clock ----------
  function tick() {
    var now = new Date(), c = clockParts(now);
    $('hm').textContent = c.hm; $('ampm').textContent = c.p;
    $('greg').textContent = fmtGreg.format(now);
    $('hijri').textContent = hijriText(now);
    applyTimeTint(); renderWisdom();
    if (typeof effSkin === 'function' && applySkin.last !== undefined && effSkin() !== applySkin.last) applySkin();
    if (window.NX && NX.on()) NX.refresh();
  }
  /* a living backdrop: the colour of the sky right now, over the user's own picture or skin — dawn, noon glare, sunset, night */
  var TINT_ANCHORS = [
    [0, 'rgba(10,12,35,.55)', 'rgba(4,5,12,.65)'], [4, 'rgba(28,22,48,.5)', 'rgba(62,30,40,.5)'], [6, 'rgba(255,172,92,.35)', 'rgba(255,110,70,.4)'],
    [9, 'rgba(255,221,150,.16)', 'rgba(200,212,255,.1)'], [13, 'rgba(255,255,255,.05)', 'rgba(200,220,255,.07)'], [17, 'rgba(255,200,120,.2)', 'rgba(255,140,90,.22)'],
    [19, 'rgba(255,120,80,.4)', 'rgba(120,40,90,.45)'], [21, 'rgba(60,40,90,.45)', 'rgba(15,15,40,.55)'], [24, 'rgba(10,12,35,.55)', 'rgba(4,5,12,.65)']
  ];
  function parseRgba(s) { var m = s.match(/[\d.]+/g); return [+m[0], +m[1], +m[2], +m[3]]; }
  function lerpRgba(a, b, t) { var pa = parseRgba(a), pb = parseRgba(b), o = []; for (var i = 0; i < 4; i++) o.push(pa[i] + (pb[i] - pa[i]) * t); return 'rgba(' + Math.round(o[0]) + ',' + Math.round(o[1]) + ',' + Math.round(o[2]) + ',' + o[3].toFixed(2) + ')'; }
  /* light mode: same classic look, minus glass blur, long animations, the live tint and rain. 'auto' turns on for TVs with about 1 GB of memory */
  function liteOn() {
    var m = settings.lite || 'auto'; if (m === 'on') return true; if (m === 'off') return false;
    try { var r = HAS_ANDROID && A.totalRamMb ? A.totalRamMb() : 0; return r > 0 && r <= 1536; } catch (e) { return false; }
  }
  function applyTimeTint() {
    var el = $('timeTint'); if (!el || settings.liveTint === false || liteOn()) { if (el) el.style.background = ''; return; }
    var h = nowHoursBaghdad(), i = 0;
    while (i < TINT_ANCHORS.length - 1 && TINT_ANCHORS[i + 1][0] <= h) i++;
    var a = TINT_ANCHORS[i], b = TINT_ANCHORS[Math.min(i + 1, TINT_ANCHORS.length - 1)], span = b[0] - a[0], t = span > 0 ? (h - a[0]) / span : 0;
    el.style.background = 'linear-gradient(180deg, ' + lerpRgba(a[1], b[1], t) + ', ' + lerpRgba(a[2], b[2], t) + ')';
  }

  // ---------- Prayer times ----------
  var cityIdx = load('cityIdx', 0);
  function hoursToText(h) {
    h = ((h % 24) + 24) % 24;
    var H = Math.floor(h), M = Math.round((h - H) * 60);
    if (M === 60) { H = (H + 1) % 24; M = 0; }
    var ap = H < 12 ? 'ص' : 'م', h12 = H % 12 === 0 ? 12 : H % 12;
    return nf.format(h12) + ':' + (M < 10 ? '٠' : '') + nf.format(M) + ' ' + ap;
  }
  function baghdadYMD(d) { var p = dayKey(d).split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
  function prayerFor(d) { var c = window.CITIES[cityIdx] || window.CITIES[0]; return window.PRAY.compute(baghdadYMD(d), c[1], c[2], 3); }
  function nowHoursBaghdad() { var d = new Date(Date.now() + 3 * 3600000); return d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600; }
  function renderAdhan() {
    if (!window.PRAY) return;
    var now = new Date(), t = prayerFor(now), h = nowHoursBaghdad();
    var list = [['الفجر', t.fajr], ['الظهر', t.dhuhr], ['المغرب', t.maghrib]];
    var next = null, recent = null;
    list.forEach(function (p) { if (!next && p[1] > h) next = p; if (h >= p[1] && h - p[1] < 10 / 60) recent = p; });
    var left;
    if (!next) { var tm = prayerFor(new Date(now.getTime() + DAY)); next = ['الفجر', tm.fajr]; left = tm.fajr + 24 - h; }
    else left = next[1] - h;
    var mins = Math.max(0, Math.round(left * 60)), lh = Math.floor(mins / 60), lm = mins % 60;
    var leftTxt = lh > 0 ? nf.format(lh) + ' ساعة' + (lm ? ' و' + nf.format(lm) + ' دقيقة' : '') : nf.format(lm) + ' دقيقة';
    var city = (window.CITIES[cityIdx] || window.CITIES[0])[0];
    $('adhanbox').innerHTML =
      '<div class="a-main"><span class="a-name">' + (recent ? 'حان أذان ' + recent[0] : next[0]) + '</span><span class="a-time t">' + hoursToText(recent ? recent[1] : next[1]) + '</span></div>' +
      '<div class="a-sub">موعد الأذان · ' + (recent ? 'الآن' : 'باقي <b>' + leftTxt + '</b>') + ' · ' + city + '</div>' +
      '<div class="a-all">الفجر <span class="t">' + hoursToText(t.fajr) + '</span> · الشروق <span class="t">' + hoursToText(t.sunrise) + '</span> · الظهر <span class="t">' + hoursToText(t.dhuhr) + '</span> · المغرب <span class="t">' + hoursToText(t.maghrib) + '</span></div>';
    if (((typeof layout !== 'undefined' && layout.adhanbox) || {}).view === 'nextonly') { var al = document.querySelector('#adhanbox .a-all'); if (al) al.style.display = 'none'; }
  }

  // ---------- Wisdom (every 15 minutes) ----------
  var Q_MS = 5 * 60000, lastWisdom = -1;
  function qms() { var v = +((typeof settings !== 'undefined' && settings.wisdomSec) || 60); return Math.max(20, v) * 1000; }
  function renderWisdom() {
    var list = window.WISDOM || []; if (!list.length) return;
    var i = (Math.floor(Date.now() / qms()) + (wisdomShift || 0)) % list.length;
    if (i === lastWisdom) return; lastWisdom = i;
    var w = list[i], el = $('wText');
    $('wKind').textContent = w[2] === 'ayah' ? 'آية قرآنية' : w[2] === 'verse' ? (window.FAITH && FAITH.rel === 'christian' ? 'من الكتاب المقدس' : 'من الكتاب') : w[2] === 'saying' ? 'حكمة اليوم' : 'حديث شريف';
    el.textContent = w[2] === 'ayah' ? '﴿ ' + w[0] + ' ﴾' : '« ' + w[0] + ' »';
    el.classList.toggle('long', w[0].length > 70);
    $('wSrc').textContent = w[1];
  }

  // ---------- Occasions ----------
  var occCache = { key: '', list: [] };
  function computeOccasions() {
    var today = new Date(), key = dayKey(today) + '|' + hijriOffset;
    if (occCache.key === key) return occCache.list;
    var map = hijriMap();
    var out = [];
    (window.OCCASIONS || []).forEach(function (o) {
      var hit = map[o[0] + '-' + o[1]]; if (!hit && o[1] === 30) hit = map[o[0] + '-29']; if (!hit) return;
      out.push({ name: o[2], kind: o[3], date: hit.date, left: hit.i });
    });
    var t0 = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    (window.GREG_OCC || []).forEach(function (o) {
      var d = o.date, left = Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - t0) / DAY);
      if (left >= 0 && left < 390) out.push({ name: o.name, kind: o.kind, date: d, left: left, greg: true, big: o.big });
    });
    out.sort(function (a, b) { return a.left - b.left; });
    occCache = { key: key, list: out }; return out;
  }
  function renderOccasions() {
    var list = computeOccasions(), n = list[0];
    if (n) $('nextOcc').innerHTML = '<span class="dot ' + n.kind + '"></span><span>' + (n.left === 0 ? 'اليوم: ' : daysLeftText(n.left) + ' على ') + '<b>' + esc(n.name) + '</b></span>';
    $('occasions').innerHTML = list.slice(0, 14).map(function (o) {
      var hd = fmtHijriDM.format(new Date(o.date.getTime() + hijriOffset * DAY));
      return '<div class="item occ ' + o.kind + (o.left === 0 ? ' today' : '') + '" data-kind="occ"><div class="o-name">' + esc(o.name) + '</div>' +
        '<div class="o-dates">' + (o.greg ? '<div class="h">' + fmtGregShort.format(o.date) + '</div>' : '<div class="h">' + hd + ' هـ</div><div>يصادف ' + fmtGregShort.format(o.date) + '</div>') + '</div>' +
        '<div class="o-left">' + daysLeftText(o.left) + '</div></div>';
    }).join('') || '<div class="item empty-card" data-kind="none">لا توجد مناسبات</div>';
    nav.refresh();
  }

  // ---------- Backgrounds ----------
  var BG_SOURCES = [
    ['shrines', 'العتبات المقدسة', ['Imam_Husayn_Shrine', 'Imam_Husayn_Shrine_in_2015', 'Imam_Husayn_Shrine_in_2017', 'Imam_Husayn_Shrine_in_2018', 'Imam_Husayn_Shrine_in_2019',
      'Al_Abbas_Mosque', 'Al_Abbas_Mosque_in_2016', 'Al_Abbas_Mosque_in_2017', 'Al_Abbas_Mosque_in_2020', 'Imam_Ali_Mosque', 'Imam_Ali_Mosque_in_2013',
      'Imam_Ali_Mosque_in_2018', 'Imam_Ali_Mosque_in_2023', 'Al-Kadhimiya_Mosque_in_2011', 'Al-Kadhimiya_Mosque_in_2014', 'Al-Kadhimiya_Mosque_in_2015',
      'Al-Askari_Shrine', 'Imam_Reza_Shrine', 'Fatima_Masumeh_Shrine', 'Bayn_al-Haramayn', 'Sayyidah_Zaynab_Mosque']],
    ['ahlulbayt', 'أهل البيت (ع) - لوحات فنية', ['Ali_in_art', 'Hussein_ibn_Ali_in_art', 'A_large_painting_depicting_the_Battle_of_Karbala', 'Assassination_of_Ali']],
    ['nabawi', 'المسجد النبوي الشريف', ['Al-Masjid_an-Nabawi', 'Al-Masjid_an-Nabawi_in_2011', 'Al-Masjid_an-Nabawi_in_2015', 'Green_Dome']],
    ['nature', 'مناظر طبيعية', ['Featured_pictures_of_landscapes', 'Featured_pictures_of_mountains', 'Quality_images_of_landscapes', 'Featured_pictures_of_twilights', 'Featured_pictures_of_nature']],
    ['mecca', 'مكة المكرمة', ['Masjid_al-Haram', 'Kaaba']],
    ['churches', 'الكنائس', ['Churches_in_Iraq', 'Church_interiors']],
    ['mandaean', 'المندائية', ['Mandaeism', 'Mandaeans']],
    ['paintings', 'لوحات فنية', ['Landscape_paintings']],
    ['calligraphy', 'الخط العربي', ['Islamic_calligraphy']],
    ['mine', 'صوري (من الجهاز أو الهاتف)', null]
  ];
  var BG_INTERVALS = [30, 60, 120, 180, 300, 600];
  function bgMs() { return ((settings && settings.bgInterval) || 300) * 1000; }
  function bgSources() {
    var s = settings && settings.bgSources;
    if (!s || !s.length) {
      var old = load('bgSource', 'religious');
      s = old === 'mine' ? ['mine'] : old === 'all' ? ['shrines', 'mine'] : ['shrines'];
    }
    return s;
  }
  function srcName(id) { for (var i = 0; i < BG_SOURCES.length; i++) if (BG_SOURCES[i][0] === id) return BG_SOURCES[i][1]; return id; }
  var bgPinned = load('bgPinned', null);
  var bundled = [], daily = {}, mine = [], bgList = [], bgCur = '', bgFlip = false, bgManual = 0;
  function seededShuffle(arr, seed) {
    var a = arr.slice(), s = seed % 2147483647; if (s <= 0) s += 2147483646;
    for (var i = a.length - 1; i > 0; i--) { s = s * 16807 % 2147483647; var j = s % (i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function dayNumber() { return Math.floor((Date.now() + 3 * 3600000) / DAY); }
  function allDaily() { var out = []; Object.keys(daily).forEach(function (k) { out = out.concat(daily[k] || []); }); return out; }
  function religiousPool() { return (daily.shrines || []).concat(bundled); }
  function buildBgList() {
    var fresh = [], rest = [];
    if (settings.bgPack && settings.bgPack.length && settings.bgMode !== 'palette') {
      bgList = seededShuffle(settings.bgPack.slice(), dayNumber() + 5);
      return;
    }
    bgSources().forEach(function (id) {
      if (id === 'mine') rest = rest.concat(mine);
      else if (id === 'shrines') { fresh = fresh.concat(daily.shrines || []); rest = rest.concat(bundled); }
      else fresh = fresh.concat(daily[id] || []);
    });
    if (!fresh.length && !rest.length) rest = bundled.length ? bundled : mine;
    bgList = seededShuffle(fresh, dayNumber() + 3).concat(seededShuffle(rest, dayNumber() + 7));
    try { save('bgListCache', bgList.slice(0, 80)); } catch (e) {}
  }
  function setBg(url) {
    if (!url || url === bgCur) return;
    var img = new Image();
    img.onload = function () {
      bgCur = url;
      var a = $('bgA'), b = $('bgB'), show = bgFlip ? a : b, hide = bgFlip ? b : a; bgFlip = !bgFlip;
      show.style.backgroundImage = 'url("' + url + '")'; show.classList.add('on'); hide.classList.remove('on');
      paintHero();
      $('credit').textContent = (url.indexOf('bg/') === 0 || url.indexOf('/daily/') >= 0) ? 'الصور: ويكيميديا كومنز' : '';
    };
    img.onerror = function () {
      bgBad[url] = 1;
      if (bgPinned === url) { bgPinned = null; save('bgPinned', null); }
      if (!bgPinned && bgList.length > 1 && bgSkips++ < bgList.length) { bgManual++; showBg(); }
    };
    img.src = url;
  }
  var bgBad = {}, bgSkips = 0;
  function showBg() {
    if (bgPinned) { setBg(bgPinned); return; }
    if (!bgList.length) return;
    var idx = (Math.floor(Date.now() / bgMs()) + bgManual) % bgList.length, tries = 0;
    while (bgBad[bgList[idx]] && tries++ < bgList.length) { bgManual++; idx = (idx + 1) % bgList.length; }
    if (bgList[idx] === bgCur) bgSkips = 0;
    setBg(bgList[idx]);
    var nxt = bgList[(idx + 1) % bgList.length]; if (nxt) { var p = new Image(); p.src = nxt; }
  }
  function loadMine() {
    mine = [];
    if (!HAS_ANDROID) { mine = window.__DEMO_MINE || []; return; }
    try { mine = JSON.parse(A.listSavedImages()) || []; } catch (e) {}
    if (A.hasImagesPermission()) { try { mine = mine.concat(JSON.parse(A.listMyImages()) || []); } catch (e) {} }
  }
  function loadBackgrounds() {
    if (HAS_ANDROID) { try { bundled = JSON.parse(A.listBgAssets()) || []; } catch (e) { bundled = []; } }
    else bundled = window.__DEMO_BG || [];
    var saved = load('dailyBg2', null);
    if (saved && saved.src) daily = saved.src;
    else { var old = load('dailyBg', null); daily = old && old.files ? { shrines: old.files } : {}; }
    loadMine(); buildBgList(); showBg();
    refreshDaily();
  }

  // New photos every day from Wikimedia Commons, for each chosen source
  var dailyBusy = false, dailyAgain = false;
  function refreshDaily() {
    if (!HAS_ANDROID) return;
    if (dailyBusy) { dailyAgain = true; return; }
    var day = dayNumber(), saved = load('dailyBg2', { day: 0, src: {} });
    if (saved.day !== day) saved = { day: day, src: {} };
    var todo = bgSources().filter(function (id) { return id !== 'mine' && !(saved.src[id] && saved.src[id].length >= 4); });
    if (!todo.length) return;
    dailyBusy = true;
    var chain = Promise.resolve();
    todo.forEach(function (id, si) {
      var src = BG_SOURCES.filter(function (x) { return x[0] === id; })[0]; if (!src || !src[2]) return;
      var cats = seededShuffle(src[2], day + si).slice(0, 4), art = id === 'ahlulbayt' || id === 'paintings' || id === 'calligraphy';
      chain = chain.then(function () {
        return Promise.all(cats.map(function (c) {
          return getJSON('https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=categorymembers&gcmtype=file&gcmlimit=150&gcmtitle=Category:' + encodeURIComponent(c) + '&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1920');
        })).then(function (res) {
          var cand = [];
          res.forEach(function (j) {
            var pages = j && j.query && j.query.pages; if (!pages) return;
            Object.keys(pages).forEach(function (k) {
              var i = pages[k].imageinfo && pages[k].imageinfo[0]; if (!i || i.mime !== 'image/jpeg' || !i.thumburl) return;
              var r = i.width / i.height;
              if (art ? (i.width >= 1200 && r > 1.15 && r < 2.2) : (i.width >= 1800 && r > 1.3 && r < 1.95)) cand.push(i.thumburl);
            });
          });
          var pick = seededShuffle(cand, day * 13 + si + 1).slice(0, 8), files = [], prefix = 'd' + day + '_' + id + '_';
          var c2 = Promise.resolve();
          pick.forEach(function (u, i) { c2 = c2.then(function () { return bridgeAsync('downloadAsync', u, prefix + i + '.jpg').then(function (p) { if (p) files.push(p); }); }); });
          return c2.then(function () { if (files.length) { saved.src[id] = files; save('dailyBg2', saved); daily = saved.src; buildBgList(); showBg(); } });
        });
      });
    });
    var done = function () { dailyBusy = false; if (dailyAgain) { dailyAgain = false; setTimeout(refreshDaily, 500); } };
    chain.then(function () { done(); A.cleanDaily('d' + day + '_'); }, done);
  }

  // Sources & interval chooser
  function openBgSources() {
    openList('مصادر الخلفيات', 'OK للاختيار أو الإلغاء · يمكن اختيار أكثر من مصدر', function () {
      var cur = bgSources(), rows = [{ head: true, label: 'المصادر' }];
      BG_SOURCES.forEach(function (src) {
        rows.push({ label: src[1], value: cur.indexOf(src[0]) >= 0 ? '✅ مختار' : '—', sw: cur.indexOf(src[0]) >= 0, act: function () {
          var list = bgSources().slice(), k = list.indexOf(src[0]);
          if (k >= 0) { if (list.length > 1) list.splice(k, 1); else toast('يجب أن يبقى مصدر واحد على الأقل'); } else list.push(src[0]);
          settings.bgSources = list; saveSettings(); bgPinned = null; save('bgPinned', null);
          if (src[0] === 'mine') loadMine();
          buildBgList(); bgCur = ''; showBg(); refreshDaily();
        } });
      });
      rows.push({ head: true, label: 'التبديل' });
      rows.push({ label: 'وقت تبديل الصورة', value: intervalText(settings.bgInterval || 300), act: function (k) {
        settings.bgInterval = cycle(BG_INTERVALS, settings.bgInterval || 300, k === 'ArrowRight' ? -1 : 1); saveSettings(); } });
      return rows;
    });
  }
  function intervalText(sec) { return sec < 60 ? nf.format(sec) + ' ثانية' : sec === 60 ? 'دقيقة' : sec === 120 ? 'دقيقتين' : nf.format(sec / 60) + ' دقائق'; }

  // Background picker
  var picker = { items: [], idx: 0, target: null };
  /* in the new interfaces a chosen picture goes to the «صوري» place of the interface, not behind the other homes */
  function nvPhotos() { return !!(window.NV && NV.on()) && !picker.target; }
  function nvPin(u, src) { var c = Object.assign({}, settings.nv || {}); c.pin = u || ''; if (src) c.src = src; settings.nv = c; saveSettings(); }
  function openPicker(target) {
    picker.target = target || null;
    loadMine();
    var names = bgSources().map(srcName).join('، ');
    var opts = [
      { kind: 'auto', html: 'تلقائي حسب المصادر<small>' + esc(names) + ' · كل ' + intervalText(settings.bgInterval || 300) + '</small>' },
      { kind: 'sources', html: '⚙ مصادر الخلفيات ووقت التبديل' },
      { kind: 'add', html: '＋ إضافة من الجهاز' }
    ];
    if (!picker.target && window.NX && NX.on()) opts.unshift({ kind: 'skin', html: 'رسم الواجهة نفسها<small>الخلفية الأصلية لواجهة «' + esc(NX.names[NX.id()]) + '»</small>' });
    var nvC = nvPhotos() ? NV.cfg() : null;
    if (nvC) { opts[0].html = 'تلقائي<small>صورك تتبدّل كل ' + intervalText(nvC.photoSec) + '</small>'; opts.splice(1, 0, { kind: 'nvown', html: 'صور الواجهة نفسها<small>الصور الأصلية لواجهة «' + esc(NV.name(NV.cur())) + '»</small>' }); }
    if (picker.target) opts = [{ kind: 'add', html: '＋ إضافة من الجهاز' }, { kind: 'reset', html: 'الأيقونة الأصلية<small>رجّع أيقونة التطبيق</small>' }];
    var imgs = (picker.target ? mine.concat(allDaily(), bundled) : allDaily().concat(mine, bundled)).map(function (u) { return { kind: 'img', url: u }; });
    picker.items = opts.concat(imgs.slice(0, 60));
    $('bgModal').querySelector('.m-title').textContent = picker.target === '__me' ? 'اختر صورتك' : picker.target ? 'اختر صورة للأيقونة' : 'الخلفيات';
    $('bgGridInner').innerHTML = picker.items.map(function (it, i) {
      var nxSkin = window.NX && NX.on() && settings.nxBg !== 'photo';
      var sel = (it.kind === 'skin' && nxSkin) || (it.kind === 'auto' && !bgPinned && !nxSkin) || (it.kind === 'img' && bgPinned === it.url && !nxSkin);
      if (nvC) sel = it.kind === 'img' ? nvC.pin === it.url : !nvC.pin && it.kind === (nvC.src === 'theme' ? 'nvown' : 'auto');
      if (it.kind === 'img') return '<div class="mitem' + (sel ? ' sel' : '') + '" data-i="' + i + '"><div class="thumb" data-src="' + esc(it.url) + '"></div></div>';
      return '<div class="mitem' + (sel && !picker.target ? ' sel' : '') + '" data-i="' + i + '"><div class="thumb opt' + (it.kind === 'add' ? ' add' : '') + '">' + it.html.replace('<small>', '<span><small>').replace('</small>', '</small></span>') + '</div></div>';
    }).join('');
    picker.idx = 0; layer = 'bg'; $('bgModal').classList.add('on'); pickerFocus();
  }
  function pickerFocus() {
    var els = qa('#bgGridInner .mitem');
    els.forEach(function (e, i) { e.classList.toggle('focus', i === picker.idx); });
    var rowN = Math.floor(picker.idx / 5), shift = Math.max(0, rowN - 2) * 206;
    $('bgGridInner').style.transform = 'translateY(' + (-shift) + 'px)';
    // lazy-load thumbnails near the focus
    els.forEach(function (e, i) {
      if (Math.abs(i - picker.idx) > 20) return;
      var t = e.querySelector('.thumb[data-src]'); if (t && !t.style.backgroundImage) t.style.backgroundImage = 'url("' + t.getAttribute('data-src') + '")';
    });
  }
  function pickerKey(k) {
    var n = picker.items.length;
    if (k === 'ArrowRight') picker.idx = Math.max(0, picker.idx - 1);
    else if (k === 'ArrowLeft') picker.idx = Math.min(n - 1, picker.idx + 1);
    else if (k === 'ArrowUp') picker.idx = Math.max(0, picker.idx - 5);
    else if (k === 'ArrowDown') picker.idx = Math.min(n - 1, picker.idx + 5);
    else if (k === 'ok') {
      var it = picker.items[picker.idx];
      if (it.kind === 'skin') { settings.nxBg = 'skin'; saveSettings(); closeModal(); toast('أُعيدت خلفية الواجهة الأصلية'); return; }
      if (nvPhotos() && /^(auto|nvown|img)$/.test(it.kind)) {
        nvPin(it.url, it.kind === 'auto' ? 'auto' : it.kind === 'nvown' ? 'theme' : ''); closeModal();
        toast(it.kind === 'img' ? 'تم تثبيت الصورة' : it.kind === 'auto' ? 'الصور صارت تلقائية' : 'رجعت صور الواجهة'); return;
      }
      if (it.kind === 'auto') {
        bgPinned = null; save('bgPinned', null); if (settings.nxBg !== 'photo') { settings.nxBg = 'photo'; saveSettings(); }
        buildBgList(); bgCur = ''; showBg(); closeModal(); toast('الخلفيات صارت تلقائية'); return;
      }
      if (it.kind === 'sources') { closeModal(); openBgSources(); return; }
      if (it.kind === 'add') { addFromDevice(); return; }
      if (picker.target) {
        if (it.kind === 'reset') delete customIcons[picker.target]; else customIcons[picker.target] = it.url;
        save('customIcons', customIcons); closeModal(); renderApps(); if (window.NX && NX.on()) NX.refresh(true); if (typeof renderOs === 'function') try { renderOs(); } catch (e) {} toast(picker.target === '__me' ? 'تم تغيير صورتك' : 'تم تغيير الأيقونة'); return;
      }
      bgPinned = it.url; save('bgPinned', bgPinned); setBg(bgPinned); if (settings.nxBg !== 'photo') { settings.nxBg = 'photo'; saveSettings(); } closeModal(); toast('تم تثبيت الخلفية'); return;
    } else if (k === 'back') { closeModal(); return; }
    pickerFocus();
  }
  function nextBg() { if (bgPinned) { bgPinned = null; save('bgPinned', null); } if (settings.nxBg !== 'photo') { settings.nxBg = 'photo'; saveSettings(); } bgManual++; bgCur = ''; showBg(); }
  function addFromDevice() {
    if (!HAS_ANDROID) { toast('إضافة من الجهاز'); return; }
    if (window.Files && window.FS) { window.Files.open({ pick: 'image', onPick: function (p) { try { A.importImage(p); } catch (e) { toast('ما تم اختيار صورة'); } } }); return; }
    if (A.pickImage()) return; // result arrives in onImagePicked
    if (!A.hasImagesPermission()) { A.requestImagesPermission(); toast('وافق على إذن الصور، ثم اضغط مرة أخرى', 4500); return; }
    loadMine();
    if (mine.length) { toast('وُجد ' + nf.format(mine.length) + ' صورة بالجهاز', 3000); openPicker(); }
    else toast('أرسل صورك إلى التلفاز بتطبيق LocalSend، ثم عُد إلى هنا', 5000);
  }
  window.onImagePicked = function (path) {
    if (!path) { toast('ما تم اختيار صورة'); return; }
    if (picker.target) { customIcons[picker.target] = path; save('customIcons', customIcons); loadMine(); closeModal(); renderApps(); if (window.NX && NX.on()) NX.refresh(true); toast(picker.target === '__me' ? 'تم تغيير صورتك' : 'تم تغيير الأيقونة'); return; }
    if (nvPhotos()) { loadMine(); nvPin(path); closeModal(); toast('تمت إضافة الصورة وتثبيتها'); return; }
    loadMine(); bgPinned = path; save('bgPinned', path); setBg(path); if (settings.nxBg !== 'photo') { settings.nxBg = 'photo'; saveSettings(); } closeModal(); toast('تمت إضافة الصورة وتثبيتها خلفية');
  };

  // ---------- Matches ----------
  var TEAMS = [86, 367, 83, 364, 360, 4375];
  var NAMES = {
    'Real Madrid':'ريال مدريد','Barcelona':'برشلونة','Tottenham Hotspur':'توتنهام','Liverpool':'ليفربول','Manchester United':'مانشستر يونايتد','Iraq':'العراق',
    'Valencia':'فالنسيا','Atlético Madrid':'أتلتيكو مدريد','Atletico Madrid':'أتلتيكو مدريد','Villarreal':'فياريال','Celta Vigo':'سيلتا فيغو','Alavés':'ألافيس',
    'Deportivo':'ديبورتيفو','Deportivo La Coruña':'ديبورتيفو','Sevilla':'إشبيلية','Real Betis':'ريال بيتيس','Athletic Club':'أتلتيك بلباو','Real Sociedad':'ريال سوسيداد',
    'Girona':'جيرونا','Getafe':'خيتافي','Osasuna':'أوساسونا','Mallorca':'مايوركا','Rayo Vallecano':'رايو فاليكانو','Espanyol':'إسبانيول','Levante':'ليفانتي','Elche':'إلتشي',
    'Real Oviedo':'ريال أوفييدو','Racing Santander':'راسينغ سانتاندير','Las Palmas':'لاس بالماس','Leganés':'ليغانيس','Valladolid':'بلد الوليد',
    'Crystal Palace':'كريستال بالاس','Everton':'إيفرتون','Aston Villa':'أستون فيلا','Brentford':'برينتفورد','Leeds United':'ليدز يونايتد','Ipswich Town':'إيبسويتش',
    'Sunderland':'سندرلاند','Fulham':'فولهام','Arsenal':'آرسنال','Chelsea':'تشيلسي','Manchester City':'مانشستر سيتي','Newcastle United':'نيوكاسل','West Ham United':'وست هام',
    'Brighton & Hove Albion':'برايتون','Wolverhampton Wanderers':'وولفرهامبتون','Nottingham Forest':'نوتنغهام فورست','AFC Bournemouth':'بورنموث','Burnley':'بيرنلي',
    'Leicester City':'ليستر سيتي','Southampton':'ساوثهامبتون','Bayern Munich':'بايرن ميونخ','Paris Saint-Germain':'باريس سان جيرمان','Juventus':'يوفنتوس',
    'Internazionale':'إنتر ميلان','AC Milan':'ميلان','Napoli':'نابولي','Borussia Dortmund':'دورتموند','Bayer Leverkusen':'ليفركوزن','RB Leipzig':'لايبزيغ',
    'PSV Eindhoven':'آيندهوفن','Club Brugge':'كلوب بروج','Sporting CP':'سبورتينغ لشبونة','Benfica':'بنفيكا','FC Porto':'بورتو','Ajax':'أياكس','Galatasaray':'غلطة سراي',
    'Fenerbahce':'فنربخشة','Celtic':'سلتيك','Atalanta':'أتالانتا','AS Roma':'روما','Sabah FK':'صباح الأذربيجاني','Monaco':'موناكو','Marseille':'مارسيليا','Olympiacos':'أولمبياكوس',
    'Australia':'أستراليا','Tajikistan':'طاجيكستان','Singapore':'سنغافورة','Saudi Arabia':'السعودية','Jordan':'الأردن','Iran':'إيران','Japan':'اليابان','South Korea':'كوريا الجنوبية',
    'Qatar':'قطر','United Arab Emirates':'الإمارات','Kuwait':'الكويت','Bahrain':'البحرين','Oman':'عُمان','Syria':'سوريا','Palestine':'فلسطين','Lebanon':'لبنان',
    'Uzbekistan':'أوزبكستان','Egypt':'مصر','Morocco':'المغرب','Tunisia':'تونس','Algeria':'الجزائر','China PR':'الصين','Thailand':'تايلاند','Vietnam':'فيتنام',
    'Indonesia':'إندونيسيا','Kyrgyzstan':'قيرغيزستان','India':'الهند','North Korea':'كوريا الشمالية','Yemen':'اليمن','Libya':'ليبيا','Sudan':'السودان',
    'Lazio':'لاتسيو','Fiorentina':'فيورنتينا','Bologna':'بولونيا','Torino':'تورينو','Genoa':'جنوى','Udinese':'أودينيزي','Cagliari':'كالياري','Lecce':'ليتشي','Parma':'بارما',
    'Como':'كومو','Verona':'فيرونا','Hellas Verona':'فيرونا','Sassuolo':'ساسولو','Cremonese':'كريمونيزي','Pisa':'بيزا','Empoli':'إمبولي','Monza':'مونزا','Venezia':'فينيسيا',
    'VfB Stuttgart':'شتوتغارت','Eintracht Frankfurt':'آينتراخت فرانكفورت','VfL Wolfsburg':'فولفسبورغ','Borussia Mönchengladbach':'مونشنغلادباخ','SC Freiburg':'فرايبورغ',
    'TSG Hoffenheim':'هوفنهايم','1. FC Union Berlin':'يونيون برلين','Werder Bremen':'فيردر بريمن','FC Augsburg':'أوغسبورغ','Mainz':'ماينز','1. FC Heidenheim 1846':'هايدنهايم',
    'FC St. Pauli':'سانت باولي','Hamburg SV':'هامبورغ','1. FC Köln':'كولن','Lyon':'ليون','Lille':'ليل','Nice':'نيس','Lens':'لانس','Rennes':'رين','Stade Rennais':'رين',
    'Nantes':'نانت','Strasbourg':'ستراسبورغ','Toulouse':'تولوز','Brest':'بريست','Stade Brestois 29':'بريست','Auxerre':'أوكسير','Angers':'أنجيه','Le Havre AC':'لوهافر',
    'Paris FC':'باريس إف سي','Lorient':'لوريان','Metz':'ميتز','Real Sociedad B':'ريال سوسيداد ب','Al-Shorta SC':'الشرطة','Al-Quwa Al-Jawiya':'القوة الجوية',
    'Al-Zawraa':'الزوراء','Al-Talaba':'الطلاب','Erbil':'أربيل','Duhok':'دهوك','Al Hilal':'الهلال','Al Nassr':'النصر','Al Ittihad':'الاتحاد','Al Ahli':'الأهلي',
    'Persepolis':'بيرسبوليس','Esteghlal':'استقلال','Sepahan':'سباهان','Al Sadd':'السد','Al Duhail':'الدحيل','Al Wahda':'الوحدة','Al Ain':'العين','Shabab Al Ahli':'شباب الأهلي'
  };
  var LEAGUES = {
    'esp.1':'الدوري الإسباني','eng.1':'الدوري الإنجليزي','uefa.champions':'دوري أبطال أوروبا','uefa.europa':'الدوري الأوروبي','uefa.europa.conf':'دوري المؤتمر الأوروبي',
    'esp.copa_del_rey':'كأس ملك إسبانيا','esp.super_cup':'كأس السوبر الإسباني','eng.fa':'كأس الاتحاد الإنجليزي','eng.league_cup':'كأس الرابطة الإنجليزية',
    'fifa.cwc':'كأس العالم للأندية','fifa.world':'كأس العالم','fifa.worldq.afc':'تصفيات كأس العالم - آسيا','afc.asian.cup':'كأس آسيا','afc.cupq':'تصفيات كأس آسيا',
    'fifa.friendly':'مباراة ودية','club.friendly':'مباراة ودية','uefa.super_cup':'كأس السوبر الأوروبي','fifa.arab':'كأس العرب',
    'ita.1':'الدوري الإيطالي','ger.1':'الدوري الألماني','fra.1':'الدوري الفرنسي','ita.coppa_italia':'كأس إيطاليا','ger.dfb_pokal':'كأس ألمانيا','fra.coupe_de_france':'كأس فرنسا',
    'ita.super_cup':'كأس السوبر الإيطالي','ger.super_cup':'كأس السوبر الألماني','fra.super_cup':'كأس الأبطال الفرنسي','afc.champions':'دوري أبطال آسيا للنخبة',
    'afc.cup':'دوري أبطال آسيا ٢','irq.1':'دوري نجوم العراق'
  };
  var matches = (load('matchesCache', { t: 0, list: [] }).list) || [];
  function parseEvents(json) {
    var out = [];
    if (!json || !json.events) return out;
    json.events.forEach(function (e) {
      var c = e.competitions && e.competitions[0]; if (!c || !c.competitors) return;
      var st = (c.status && c.status.type) || {};
      if (st.completed || st.state === 'post') return;
      var home = c.competitors.filter(function (x) { return x.homeAway === 'home'; })[0] || c.competitors[0];
      var away = c.competitors.filter(function (x) { return x.homeAway === 'away'; })[0] || c.competitors[1];
      if (!home || !away) return;
      function team(x) {
        var t = x.team || {};
        var sc = x.score && (x.score.displayValue != null ? x.score.displayValue : x.score);
        return { name: NAMES[t.displayName] || t.displayName || '', logo: (t.logos && t.logos[0] && t.logos[0].href) || t.logo || '', score: (typeof sc === 'string' || typeof sc === 'number') ? String(sc) : '' };
      }
      out.push({ id: e.id, date: e.date, slug: e.league ? e.league.slug : '', league: e.league ? (LEAGUES[e.league.slug] || (/[\u0600-\u06FF]/.test(e.league.name || '') ? e.league.name : 'مباراة رسمية')) : '', state: st.state || 'pre', clock: (c.status && c.status.displayClock) || '', home: team(home), away: team(away) });
    });
    return out;
  }
  function teamIds() { return settings.team && settings.team.ids && settings.team.ids.length ? settings.team.ids : TEAMS; }
  function matchKey() { return settings.team && settings.team.ids ? 'matchesCache_' + settings.team.ids.join('_') : 'matchesCache'; }
  function refreshMatches(force) {
    var cache = load(matchKey(), { t: 0, list: [] });
    if (!force && cache.list && cache.list.length && Date.now() - cache.t < 20 * 60000) { matches = cache.list; renderMatches(); return; }
    Promise.all(teamIds().map(function (id) { return getJSON('https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/' + id + '/schedule?fixture=true'); }))
      .then(function (res) {
        var all = {}, any = false;
        res.forEach(function (j) { if (j) any = true; parseEvents(j).forEach(function (m) { all[m.id] = m; }); });
        var list = Object.keys(all).map(function (k) { return all[k]; })
          .filter(function (m) { return Date.parse(m.date) > Date.now() - 3 * 3600000; })
          .sort(function (a, b) { return Date.parse(a.date) - Date.parse(b.date); }).slice(0, 14);
        if (any) { matches = list; save(matchKey(), { t: Date.now(), list: list }); scheduleAll(); }
        else if (force) toast('تعذّر تحديث المباريات، تحقّق من الإنترنت');
        renderMatches();
      });
  }
  function renderMatches() {
    var tr = document.getElementById('matches');
    var list = matches.filter(function (m) { return Date.parse(m.date) > Date.now() - 3 * 3600000; });
    tr.innerHTML = list.length ? list.map(function (m) {
      var d = new Date(m.date), live = m.state === 'in', rd = relDay(d);
      var mid = live ? '<span class="m-mid score">' + nf.format(+m.home.score || 0) + '-' + nf.format(+m.away.score || 0) + '</span>' : '<span class="m-mid">ضد</span>';
      return '<div class="item match" data-kind="match"><div class="m-comp">' + esc(m.league) + '</div><div class="m-teams">' +
        '<div class="m-team">' + (m.home.logo ? '<img src="' + esc(m.home.logo) + '" alt="">' : '') + '<span>' + esc(m.home.name) + '</span></div>' + mid +
        '<div class="m-team away">' + (m.away.logo ? '<img src="' + esc(m.away.logo) + '" alt="">' : '') + '<span>' + esc(m.away.name) + '</span></div></div>' +
        '<div class="m-when">' + (live ? '<span class="live">مباشر ' + esc(m.clock) + '</span>' : '<span>' + (rd || fmtDay.format(d)) + '</span><span class="rel t">' + fmtHour.format(d) + '</span>') + '</div></div>';
    }).join('') : '<div class="item empty-card" data-kind="none">لا توجد مباريات قادمة، أو الإنترنت غير متصل</div>';
    nav.refresh();
    renderClub();
  }
  // the club look: the club's own logo becomes the background (unless photos are chosen)
  function clubLogo(t) {
    if (!t) return '';
    if (t.logo !== undefined) return t.logo || '';
    return t.matchLabel || !(t.ids && t.ids[0]) ? '' : 'https://a.espncdn.com/i/teamlogos/soccer/500/' + t.ids[0] + '.png';
  }
  var clubBgKey = '';
  function renderClubBg() {
    var t = settings.team, on = settings.skin === 'club' && !!t && settings.clubBg !== 'photos', b = document.body, box = $('clubBg');
    b.classList.toggle('clubbg', on);
    if (!box) return;
    var lg = on ? clubLogo(t) : '', key = on ? lg + '|' + (t.name || '') : '';
    if (key === clubBgKey) return; clubBgKey = key;
    if (!on) { box.innerHTML = ''; return; }
    var nm = esc((t.name || '').split(' ')[0]);
    box.innerHTML = '<div class="cl-wm">' + nm + '</div>' + (lg ? '<img class="cl-amb" src="' + esc(lg) + '" alt=""><img class="cl-logo" src="' + esc(lg) + '" alt="" onerror="this.style.display=\'none\';this.previousSibling.style.display=\'none\'">' : '');
  }
  function renderClub() {
    var el = document.getElementById('clubcard'), t = settings.team;
    renderClubBg();
    if (!el) return;
    if (settings.skin !== 'club' || !t) { el.innerHTML = ''; return; }
    var next = matches.filter(function (m) { return Date.parse(m.date) > Date.now() - 2 * 3600000; })[0], h = '';
    var nm = t.name || '', fs = nm.length > 13 ? 92 : nm.length > 9 ? 112 : 132;
    h += '<div class="cc-nick">' + esc(t.nick || '') + '</div><div class="cc-name" style="font-size:' + fs + 'px">' + esc(nm) + '</div><div class="cc-bar"></div>';
    if (next) {
      var d = new Date(next.date), ms = d - Date.now(), left;
      if (next.state === 'in') left = 'مباشر الآن ' + nf.format(+next.home.score || 0) + '-' + nf.format(+next.away.score || 0);
      else if (ms < 3600000) left = 'باقي ' + nf.format(Math.max(1, Math.round(ms / 60000))) + ' دقيقة';
      else if (ms < 86400000) left = 'باقي ' + nf.format(Math.round(ms / 3600000)) + ' ساعة';
      else left = 'باقي ' + nf.format(Math.round(ms / 86400000)) + ' يوم';
      h += '<div class="cc-next"><span>' + esc(t.nextLabel || 'المباراة الجاية') + '</span><span class="vs">' + esc(next.home.name) + ' ضد ' + esc(next.away.name) + '</span><span class="cd">' + left + '</span></div>' +
        '<div class="cc-sub">' + esc(next.league) + ' · ' + (relDay(d) || fmtDay.format(d)) + ' · ' + fmtHour.format(d) + '</div>';
    } else h += '<div class="cc-sub">' + esc(t.motto || 'تظهر المباريات هنا فور الإعلان عنها') + '</div>';
    el.innerHTML = h;
  }


  // ---------- Apps ----------
  var DEFAULT_ORDER = ['com.google.android.youtube.tv','com.netflix.ninja','net.mbc.shahid.tv','com.disney.disneyplus','com.vodu.tv','tv.app1001.androidtv','com.todtv.tod','com.spotify.tv.android','com.google.android.youtube.tvmusic','iq.qicard.tv.prod','com.android.vending'];
  var apps = [], order = load('appOrder', null), hidden = load('appHidden', []), mode = 'normal';
  var LIVE_PKG = '__live';
  var LIVE_APP = { pkg: LIVE_PKG, label: 'قنواتي', color: '#D9822B', icon: 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='M51.66,32.48 L29.66,8.48 L26.34,11.52 L48.34,35.52 Z' fill='#EFE7D4'/><path d='M51.66,35.52 L73.66,11.52 L70.34,8.48 L48.34,32.48 Z' fill='#EFE7D4'/><rect x='8' y='34' width='84' height='58' rx='12' fill='#EFE7D4'/><rect x='15' y='41' width='70' height='44' rx='5' fill='#B5681F'/><path d='M52.37,46.17 A17,17 0 0 1 66.83,60.63 M66.83,65.37 A17,17 0 0 1 52.37,79.83 M47.63,79.83 A17,17 0 0 1 33.17,65.37 M33.17,60.63 A17,17 0 0 1 47.63,46.17' stroke='#EFE7D4' stroke-width='2.6' fill='none'/><path d='M51.60,51.61 A11.5,11.5 0 0 1 61.39,61.40 M61.39,64.60 A11.5,11.5 0 0 1 51.60,74.39 M48.40,74.39 A11.5,11.5 0 0 1 38.61,64.60 M38.61,61.40 A11.5,11.5 0 0 1 48.40,51.61' stroke='#EFE7D4' stroke-width='2.6' fill='none'/><path d='M50.84,57.06 A6,6 0 0 1 55.94,62.16 M55.94,63.84 A6,6 0 0 1 50.84,68.94 M49.16,68.94 A6,6 0 0 1 44.06,63.84 M44.06,62.16 A6,6 0 0 1 49.16,57.06' stroke='#EFE7D4' stroke-width='2.6' fill='none'/><circle cx='50' cy='63' r='2.2' fill='#D9822B'/><rect x='20' y='92' width='8' height='4' fill='#EFE7D4'/><rect x='72' y='92' width='8' height='4' fill='#EFE7D4'/></svg>") };
  var VOD_PKG = '__vod';
  var VOD_APP = { pkg: VOD_PKG, label: 'الأفلام والمسلسلات', color: '#B5681F', icon: 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect x='10' y='20' width='80' height='60' rx='10' fill='#EFE7D4'/><rect x='17' y='27' width='66' height='46' rx='4' fill='#15181B'/><path d='M43 38 L63 50 L43 62 Z' fill='#D9822B'/><rect x='10' y='20' width='80' height='6' fill='#B8BDC2'/></svg>") };
  /* «تواصل»: messages with the phone app, beside قنواتي */
  var CHAT_PKG = '__chat';
  var CHAT_APP = { pkg: CHAT_PKG, label: 'تواصل', color: '#8A6A35', icon: 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='M18 20 H82 A10 10 0 0 1 92 30 V60 A10 10 0 0 1 82 70 H46 L26 86 V70 H18 A10 10 0 0 1 8 60 V30 A10 10 0 0 1 18 20 Z' fill='#EFE7D4'/><circle cx='30' cy='45' r='5.5' fill='#8A6A35'/><circle cx='50' cy='45' r='5.5' fill='#8A6A35'/><circle cx='70' cy='45' r='5.5' fill='#8A6A35'/></svg>") };
  /* v26: «إعدادات الواجهة» sits with the apps and opens the interface settings like an app of its own */
  var UI_PKG = '__ui';
  var UI_APP = { pkg: UI_PKG, label: 'إعدادات الواجهة', color: '#5A3420', icon: 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#F6EAD0' stroke-width='1.8' stroke-linecap='round'><path d='M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12'/><circle cx='16' cy='6' r='2'/><circle cx='10' cy='12' r='2'/><circle cx='18' cy='18' r='2'/></svg>") };
  /* «المتصفح»: a pointer browser moved with the arrows (the TV has no mouse) */
  var WEB_PKG = '__web';
  var WEB_APP = { pkg: WEB_PKG, label: 'المتصفح', color: '#2D6A8A', icon: 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23EFE7D4' stroke-width='1.6' stroke-linecap='round'><circle cx='12' cy='12' r='9'/><path d='M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18'/></svg>").replace(/%2523/g, '%23') };
  /* «مدير الملفات»: files of the screen, USB drives and the paired phones (files.js) */
  var FILES_PKG = '__files';
  var FILES_APP = { pkg: FILES_PKG, label: 'مدير الملفات', color: '#1E2A3C', icon: 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='M12 28a8 8 0 0 1 8-8h20l8 9h32a8 8 0 0 1 8 8v39a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8z' fill='#22D3EE'/><path d='M12 40h76v36a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8z' fill='#0EA5C6'/><path d='M50 48v22M41 61l9 9 9-9' stroke='#EAFBFF' stroke-width='5' fill='none' stroke-linecap='round' stroke-linejoin='round'/></svg>") };
  /* «القرآن الكريم» as an app of its own, so every interface shows it with the apps */
  var QURAN_PKG = '__quran';
  var QURAN_APP = { pkg: QURAN_PKG, label: 'القرآن الكريم', color: '#1F5E4B', icon: 'data:image/svg+xml;utf8,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='M50 30C41 23 28 21 14 23v50c14-2 27 0 36 7 9-7 22-9 36-7V23c-14-2-27 0-36 7z' fill='#EFE7D4'/><path d='M50 30v50' stroke='#1F5E4B' stroke-width='3'/><path d='M22 33c9-1 18 1 24 5M22 43c9-1 18 1 24 5M22 53c9-1 18 1 24 5M54 38c6-4 15-6 24-5M54 48c6-4 15-6 24-5M54 58c6-4 15-6 24-5' stroke='#C9A24B' stroke-width='2.6' fill='none' stroke-linecap='round'/></svg>") };
  /* «الأدعية والزيارات» (duas.js): an app of its own, next to the Quran, in every interface */
  var DUAS_PKG = '__duas';
  var DUAS_APP = { pkg: DUAS_PKG, label: 'الأدعية والزيارات', color: '#7A5A1E', icon: 'duas/icon.jpg', banner: 'duas/banner.jpg' };
  function sortApps(list) {
    var ord = order || DEFAULT_ORDER;
    if (!list.some(function (a) { return a.pkg === LIVE_PKG; })) list.push(LIVE_APP);
    VOD_APP.label = String((settings && settings.vodName) || '').trim() || 'الأفلام والمسلسلات';
    /* films and series are a tab inside «قنواتي» now (hub.js): no tile of their own */
    list = list.filter(function (a) { return a.pkg !== VOD_PKG; });
    if (!list.some(function (a) { return a.pkg === CHAT_PKG; })) list.push(CHAT_APP);
    if (HAS_ANDROID && window.FS && !list.some(function (a) { return a.pkg === FILES_PKG; })) list.push(FILES_APP);
    if (!list.some(function (a) { return a.pkg === UI_PKG; })) list.push(UI_APP);
    if (settings && settings.religious === false) list = list.filter(function (a) { return a.pkg !== QURAN_PKG && a.pkg !== DUAS_PKG; });
    else {
      if (!list.some(function (a) { return a.pkg === QURAN_PKG; })) list.push(QURAN_APP);
      if (window.Duas && Duas.has() && !list.some(function (a) { return a.pkg === DUAS_PKG; })) list.push(DUAS_APP);
    }
    if (HAS_ANDROID && A.openBrowser && !list.some(function (a) { return a.pkg === WEB_PKG; })) list.push(WEB_APP);
    function rank(p) { var i = ord.indexOf(p); return i < 0 ? (p === LIVE_PKG ? -3 : p === VOD_PKG ? -2 : p === CHAT_PKG ? -1 : p === QURAN_PKG ? -0.8 : p === DUAS_PKG ? -0.7 : p === UI_PKG ? 1000 : 999) : i; }
    var cI = ord.indexOf(CHAT_PKG), uiR = cI >= 0 ? cI + .5 : -.5;
    return list.sort(function (a, b) { return (a.pkg === UI_PKG ? uiR : rank(a.pkg)) - (b.pkg === UI_PKG ? uiR : rank(b.pkg)) || a.label.localeCompare(b.label, 'ar'); });
  }
  var DEMO_FALLBACK = [['يوتيوب', '#e50914'], ['نتفلكس', '#b20710'], ['شاهد', '#1fb36a'], ['المتجر', '#01875f'], ['ديزني', '#113ccf'], ['سبوتيفاي', '#1db954'], ['الملفات', '#5b6b8c'], ['الإعدادات', '#607d8b'], ['كودي', '#17b2e7'], ['VLC', '#ff8800']];
  function loadApps(force) {
    if (HAS_ANDROID) {
      if (!force && apps.length && !A.appsChanged()) return;
      bridgeAsync('getAppsAsync').then(function (t) { var l = []; try { l = JSON.parse(t) || []; } catch (e) {} l.forEach(arLabel); apps = sortApps(l); renderApps(); if (typeof nav !== 'undefined') nav.restoreFocus(); if (window.__hideBoot) window.__hideBoot(); });
    } else if (window.__DEMO_APPS) { apps = sortApps(window.__DEMO_APPS.slice().map(arLabel)); renderApps(); }
    else if (PREVIEW) { apps = sortApps(DEMO_FALLBACK.map(function (n, i) { return arLabel({ pkg: 'demo.' + i, label: n[0], color: n[1] }); })); renderApps(); }
  }
  var AR_PKG = {
    'com.google.android.youtube.tv': 'يوتيوب', 'com.google.android.youtube.tvkids': 'يوتيوب أطفال', 'com.google.android.youtube.tvmusic': 'يوتيوب ميوزك',
    'com.netflix.ninja': 'نتفلكس', 'net.mbc.shahid.tv': 'شاهد', 'net.mbc.shahidTV': 'شاهد', 'com.disney.disneyplus': 'ديزني بلس', 'com.vodu.tv': 'فودو',
    'com.todtv.tod': 'تود', 'com.spotify.tv.android': 'سبوتيفاي', 'com.android.vending': 'المتجر', 'com.android.tv.settings': 'الإعدادات',
    'com.google.android.tvlauncher': 'الواجهة القديمة', 'com.google.android.apps.tv.launcherx': 'الواجهة القديمة', 'org.videolan.vlc': 'في إل سي',
    'org.xbmc.kodi': 'كودي', 'com.amazon.amazonvideo.livingroom': 'برايم فيديو', 'com.osn.go': 'أو إس إن', 'com.osn.osnplus': 'أو إس إن بلس',
    'com.google.android.videos': 'أفلام جوجل', 'com.google.android.play.games': 'ألعاب جوجل', 'com.android.chrome': 'كروم', 'com.google.android.apps.mediashell': 'البث',
    'com.google.android.katniss': 'المساعد', 'com.google.android.tv': 'التلفزيون المباشر', 'com.android.tv': 'التلفزيون المباشر', 'com.mediatek.wwtv.tvcenter': 'التلفزيون',
    'com.cleantv.remote': 'ريموت مدير الشاشات', 'com.estrongs.android.pop': 'مدير الملفات', 'com.lonelycatgames.Xplore': 'مدير الملفات', 'com.android.documentsui': 'الملفات',
    'com.spacetoon.go': 'سبيستون غو', 'com.anghami': 'أنغامي', 'com.starzplay.app': 'ستارز بلاي', 'com.wbd.watchit': 'واتش إت', 'com.weyyak.tv': 'وياك',
    'com.android.gallery3d': 'الصور', 'com.google.android.apps.photos': 'الصور', 'com.facebook.katana': 'فيسبوك', 'com.instagram.android': 'إنستغرام',
    'org.telegram.messenger': 'تيليجرام', 'com.whatsapp': 'واتساب', 'com.twitter.android': 'إكس', 'com.zhiliaoapp.musically': 'تيك توك', 'tv.twitch.android.app': 'تويتش',
    'com.apple.atve.androidtv.appletv': 'أبل تي في بلس', 'com.hbo.hbonow': 'إتش بي أو', 'com.wbd.stream': 'ماكس', 'tv.pluto.android': 'بلوتو',
    'com.liskovsoft.smarttubetv.beta': 'سمارت تيوب', 'com.teamsmart.videomanager.tv': 'سمارت تيوب', 'com.ss.android.ugc.trill': 'تيك توك'
  };
  var AR_WORDS = { 'Settings': 'الإعدادات', 'Files': 'الملفات', 'File Manager': 'مدير الملفات', 'Browser': 'المتصفح', 'Live TV': 'التلفزيون المباشر', 'Media Center': 'الوسائط',
    'Music': 'الموسيقى', 'Photos': 'الصور', 'Gallery': 'الصور', 'Videos': 'الفيديوهات', 'Movies': 'الأفلام', 'Play Store': 'المتجر', 'Google Play Store': 'المتجر', 'YouTube': 'يوتيوب',
    'Netflix': 'نتفلكس', 'Shahid': 'شاهد', 'Calculator': 'الحاسبة', 'Clock': 'الساعة', 'Camera': 'الكاميرا', 'Store': 'المتجر', 'Weather': 'الطقس', 'Games': 'الألعاب', 'IPTV': 'القنوات' };
  function arLabel(a) {
    if (!a) return a;
    if (AR_PKG[a.pkg]) a.label = AR_PKG[a.pkg];
    else if (a.label && AR_WORDS[a.label.trim()]) a.label = AR_WORDS[a.label.trim()];
    return a;
  }
  var customIcons = load('customIcons', {});
  function visibleApps() {
    if (mode === 'hide' || mode === 'kidsel') return apps;
    if (kids.on) return apps.filter(function (a) { return kids.apps.indexOf(a.pkg) >= 0; });
    if (window.NX && NX.editing && NX.editing()) return apps;   /* while editing the screen the hidden apps are drawn too (faded) so they can be shown again */
    return apps.filter(function (a) { return hidden.indexOf(a.pkg) < 0; });
  }
  function pinHash(p) { var h = 2166136261; String(p || '').split('').forEach(function (c) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }); return 'h' + h.toString(36); }
  function lockedApp(pkg) { var lk = load('locks', {}) || {}; return !!(lk.pin && (lk.pkgs || []).indexOf(pkg) >= 0); }
  function unlockThen(pkg, then) {
    var lk = load('locks', {}) || {};
    askPin('التطبيق مقفول · اكتب الرمز', function (p) {
      if (p && pinHash(p) === lk.pin) { if (HAS_ANDROID && A.unlockApp) A.unlockApp(pkg, 30); then(); }
      else if (p) toast('الرمز غلط');
    });
  }
  window.onLockedApp = function (pkg) { unlockThen(pkg, function () { if (HAS_ANDROID) A.launch(pkg); }); };
  window.toastMsg = function (t) { toast(t, 6000); };
  function launchApp(pkg) {
    if (lockedApp(pkg)) { unlockThen(pkg, function () { launchApp2(pkg); }); return; }
    launchApp2(pkg);
  }
  function launchApp2(pkg) {
    if (pkg === LIVE_PKG) { if (window.Live) window.Live.open(); return; }
    if (pkg === VOD_PKG) { if (window.Vod) window.Vod.open(); return; }
    if (pkg === CHAT_PKG) { if (window.Chat) window.Chat.open(); return; }
    if (pkg === FILES_PKG) { if (window.Files) window.Files.open(); return; }
    if (pkg === QURAN_PKG) { openQuran(); return; }
    if (pkg === DUAS_PKG) { openDuas(); return; }
    if (pkg === UI_PKG) { if (window.NXS) NXS.open(); return; }
    if (pkg === WEB_PKG) { if (HAS_ANDROID && A.openBrowser) A.openBrowser(''); return; }
    if (!kidsBeforeLaunch()) return;
    pushRecent(pkg);
    var la = apps.filter(function (a) { return a.pkg === pkg; })[0]; logWatch('app', la ? appName(la) : pkg);
    if (HAS_ANDROID) { if (!A.launch(pkg)) toast('تعذّر فتح هذا التطبيق'); } else toast('فتح: ' + pkg);
  }
  function shade(hex, f) {
    var n = parseInt((hex || '#3a4256').slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function c(v) { return Math.max(0, Math.min(255, Math.round(v * f))); }
    return 'rgb(' + c(r) + ',' + c(g) + ',' + c(b) + ')';
  }
  function renderApps() {
    var shp = (layout['row-apps'] || {}).shape || 'rounded', iconShape = ['rounded', 'rect', 'pill', 'wide'].indexOf(shp) < 0;
    /* imported CleanYourTV looks show the apps' TV banners (or, with uniform_tiles, the icon on a tinted card) */
    if (osSkin() && osCfg().shape) iconShape = osCfg().shape !== 'banner';
    $('apps').innerHTML = visibleApps().map(function (a) {
      var isHidden = mode === 'kidsel' ? kids.apps.indexOf(a.pkg) < 0 : hidden.indexOf(a.pkg) >= 0, inner;
      if (customIcons[a.pkg]) inner = '<div class="tile"><img class="custom" src="' + esc(customIcons[a.pkg]) + '" alt=""></div>';
      else if (a.banner && !(iconShape && a.icon)) inner = '<div class="tile"><img class="banner" src="' + a.banner + '" alt=""></div>';
      else inner = '<div class="tile ic" style="background:' + shade(a.color, .62) + '">' + (a.icon ? '<img src="' + a.icon + '" alt="">' : '') + '</div>';
      var isNew = !isHidden && mode === 'normal' && ((a.pkg === LIVE_PKG && window.Live && window.Live.hasNew && window.Live.hasNew()) || (a.pkg === VOD_PKG && window.Vod && window.Vod.hasNew && window.Vod.hasNew()) || (a.pkg === CHAT_PKG && window.Chat && window.Chat.unread() > 0));
      return '<div class="item app' + (isHidden ? ' hidden-app' : '') + '" data-kind="app" data-pkg="' + esc(a.pkg) + '">' + inner + (isNew ? '<i class="new-pulse" title="محتوى جديد"></i>' : '') + '<span class="badge">' + (mode === 'kidsel' ? 'غير مسموح' : 'مخفي') + '</span><div class="name">' + esc(appName(a)) + '</div></div>';
    }).join('') || '<div class="item empty-card" data-kind="none">جاري تحميل التطبيقات…</div>';
    $('apps-hint').textContent = mode === 'move' ? 'وضع الترتيب: OK على التطبيق، حرّكه بالأسهم، وOK للتثبيت' : mode === 'hide' ? 'وضع الإخفاء: OK لإخفاء التطبيق أو إظهاره'
      : mode === 'kidsel' ? 'تطبيقات الأطفال: OK للسماح أو المنع' : mode === 'icon' ? 'تغيير الأيقونة: اختر التطبيق واضغط OK'
      : kids.on ? (kids.limit ? 'باقي ' + nf.format(kidsRemaining()) + ' دقيقة مشاهدة اليوم' : '') : '';
    renderOs();
    nav.refresh();
    if (window.NV) NV.appsChanged();
    if (window.NX && NX.on()) NX.refresh();
  }
  function saveOrder() { order = apps.map(function (a) { return a.pkg; }); save('appOrder', order); }

  // ---------- Smart-TV system looks («واجهات حسب الشركة») and imported launchers (CleanYourTV) ----------
  /* Each look replaces the whole home: the old top bar is hidden and the maker's own bar takes its place (a side rail on
     Samsung Tizen and Roku, a floating bar on One UI, tabs on Google TV, VIDAA, Fire TV and PatchWall). Every button in it
     works. Layout runs left-to-right like the makers' screens; names stay Arabic. Text only, no logos.
     settings.os lets the phone app change any part: hidden buttons, labels, colours, icon shape, rows. */
  var OSI = {
    home: '<svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
    apps: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>',
    petal: '<svg viewBox="0 0 24 24"><path d="M12 12C9.5 7 4 6.5 4 10.5S9 14 12 12zM12 12c5-2.5 5.5-8 1.5-8S10 9 12 12zM12 12c2.5 5 8 5.5 8 1.5S15 10 12 12zM12 12c-5 2.5-5.5 8-1.5 8S14 15 12 12z"/></svg>',
    live: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 3l4 4 4-4"/></svg>',
    onair: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.6 18.4a9 9 0 0 1 0-12.8M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>',
    ambient: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M7.5 14.5c1.8-3.2 7.2-3.2 9 0M12 3v5"/></svg>',
    multi: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/></svg>',
    game: '<svg viewBox="0 0 24 24"><path d="M6.5 8h11A4.5 4.5 0 0 1 22 12.5v1a3 3 0 0 1-5.4 1.8L15 13.5H9l-1.6 1.8A3 3 0 0 1 2 13.5v-1A4.5 4.5 0 0 1 6.5 8z"/><path d="M7 10.5v3M5.5 12h3"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M18.5 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.6-3.4 8.1-8 9-4.6-.9-8-4.4-8-9V6z"/><path d="M12 9v4"/><circle cx="12" cy="16" r=".4"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
    mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    media: '<svg viewBox="0 0 24 24"><path d="M3 6.5h6l2 2h10V19H3z"/></svg>',
    movie: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9.5h18M8 5v4.5M16 5v4.5"/></svg>',
    kids: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></svg>',
    music: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
    hub: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7"/><rect x="7" y="12" width="10" height="8" rx="1.5"/><path d="M10 16h4"/></svg>'
  };
  /* item kinds: ic = round icon (its name shows when focused), tab = text, pill = icon and text, av = profile, sp = space,
     clk = clock. on = the page the screen is on. Each bar is a list of groups placed by the look's CSS. */
  function I(id, ic, l, on) { return { t: 'ic', id: id, ic: ic, l: l, on: on }; }
  function T(id, l, on, ic) { return { t: 'tab', id: id, l: l, on: on, ic: ic }; }
  function P(id, ic, l, on) { return { t: 'pill', id: id, ic: ic, l: l, on: on }; }
  var AV = { t: 'av', id: 'profile', l: 'الملف الشخصي' }, CLK = { t: 'clk' };
  var OS = {
    tizen: { rail: 1, bar: [[AV, I('search', 'search', 'البحث'), I('ambient', 'ambient', 'وضع الجمال'), I('apps', 'petal', 'التطبيقات'), I('home', 'home', 'الرئيسية', 1)], [I('menu', 'menu', 'القائمة'), I('shield', 'shield', 'حماية الأطفال')]],
      tabs: [T('live', 'مباشر', 0, 'onair'), T('apps', 'التطبيقات')], secs: [['الأخيرة', 1], ['مقترحة لك', 99]], kick: 'logo', btn: 'شاهد الآن', deco: 'متابعة المشاهدة' },
    oneui: { bar: [[AV, I('search', 'search', 'البحث'), I('multi', 'multi', 'عرض متعدد'), I('settings', 'settings', 'الإعدادات')],
        [I('ai', 'spark', 'المساعد'), P('home', 'home', 'لك', 1), I('live', 'live', 'التلفزيون المباشر'), I('games', 'game', 'الألعاب'), I('ambient', 'ambient', 'وضع الجمال'), I('apps', 'apps', 'التطبيقات')], [I('shield', 'shield', 'حماية الأطفال')]],
      secs: [['يُعرض الآن', 1], ['مقترح لك', 99]], kick: 'logo', btn: 'شاهد الآن', dots: 1 },
    webos: { bar: [[AV, I('search', 'search', 'البحث'), I('home', 'home', 'الرئيسية', 1), I('inputs', 'hub', 'لوحة المنزل')], [I('settings', 'settings', 'الإعدادات'), I('menu', 'menu', 'القائمة'), CLK]],
      secs: [['بطاقاتي', 99]], kick: 'greet', btn: 'افتح', cards: 'tall' },
    vidaa: { bar: [[T('home', 'الرئيسية', 1), T('apps', 'التطبيقات'), T('inputs', 'المداخل'), T('media', 'الوسائط')], [I('search', 'search', 'البحث'), I('wifi', 'wifi', 'الشبكة'), I('settings', 'settings', 'الإعدادات'), I('menu', 'menu', 'القائمة'), CLK]],
      secs: [['المفضلة', 99]], kick: 'مختار لك', btn: 'افتح' },
    googletv: { bar: [[I('search', 'search', 'البحث'), T('home', 'لك', 1), T('movies', 'أفلام'), T('shows', 'مسلسلات'), T('apps', 'تطبيقات'), T('library', 'مكتبة')], [I('bell', 'bell', 'الإشعارات'), AV, I('settings', 'settings', 'الإعدادات'), I('menu', 'menu', 'القائمة'), CLK]],
      nofeat: 1, apps: 'تطبيقاتك', kick: 'مقترح', btn: 'افتح' },
    androidtv: { bar: [[I('search', 'mic', 'البحث')], [CLK, I('inputs', 'input', 'المداخل'), I('wifi', 'wifi', 'الشبكة'), I('settings', 'settings', 'الإعدادات'), I('menu', 'menu', 'القائمة')]],
      secs: [['القنوات', 99]], apps: 'التطبيقات المفضلة', nohero: 1 },
    firetv: { bar: [[AV, I('home', 'home', 'الرئيسية', 1), I('search', 'search', 'البحث'), I('live', 'live', 'مباشر'), I('apps', 'apps', 'تطبيقاتي'), I('settings', 'settings', 'الإعدادات'), I('menu', 'menu', 'القائمة')], [CLK]],
      nofeat: 1, apps: 'تطبيقاتك وقنواتك', kick: 'مميّز', btn: 'افتح' },
    roku: { rail: 1, bar: [[T('home', 'الرئيسية', 1), T('watch', 'ماذا يُعرض'), T('search', 'البحث'), T('live', 'البث المباشر'), T('apps', 'متجر القنوات'), T('settings', 'الإعدادات')], [T('menu', 'خيارات ✱')]],
      grid: 4, nohero: 1, nofeat: 1, clock: 1 },
    patchwall: { bar: [[T('home', 'الرئيسية', 1), T('movies', 'أفلام'), T('shows', 'مسلسلات'), T('kids', 'أطفال'), T('apps', 'تطبيقات')], [I('search', 'search', 'البحث'), I('inputs', 'input', 'المداخل'), I('settings', 'settings', 'الإعدادات'), I('menu', 'menu', 'القائمة'), CLK]],
      secs: [['مختارات', 99]], kick: 'الأكثر مشاهدة', btn: 'افتح', cards: 'poster' }
  };
  var heroI = 0;
  function osSkin() { return OS[settings.skin] ? settings.skin : null; }
  function osCfg() { return settings.os || {}; }
  function osLtr() { var k = osSkin(); if (!k) return false; if (settings.appAlign === 'right') return false; if (settings.appAlign === 'left') return true; return osCfg().rtl !== true; }
  function osGrid() {
    var k = osSkin(); if (!k) return 0;
    return +osCfg().grid || OS[k].grid || 0;
  }
  function appName(a) { return (settings.appLabels && settings.appLabels[a.pkg]) || a.label; }
  function greetWord() { var h = new Date(Date.now() + 3 * 3600000).getUTCHours(); return h < 5 ? 'مساء الخير' : h < 12 ? 'صباح الخير' : h < 17 ? 'نهارك سعيد' : 'مساء الخير'; }
  function recentApps() { return load('recentApps', []) || []; }
  function pushRecent(pkg) { var l = recentApps().filter(function (p) { return p !== pkg; }); l.unshift(pkg); try { localStorage.setItem('recentApps', JSON.stringify(l.slice(0, 12))); } catch (e) {} }
  function cardHtml(a, cls, sec) {
    var art = customIcons[a.pkg] ? '<img class="oc-ic" src="' + esc(customIcons[a.pkg]) + '" alt="">'
      : a.banner ? '<img class="oc-bn" src="' + a.banner + '" alt="">' : a.icon ? '<img class="oc-ic" src="' + a.icon + '" alt="">' : '<span class="oc-lt">' + esc(appName(a)) + '</span>';
    return '<div class="item app ' + cls + '" data-kind="app" data-pkg="' + esc(a.pkg) + '">' + (sec ? '<div class="oc-sec">' + esc(sec) + '</div>' : '') +
      '<div class="oc-img" style="background:' + shade(a.color, .62) + '">' + art + '</div><div class="oc-t">' + esc(appName(a)) + '</div></div>';
  }
  function osItem(it) {
    var oc = osCfg(), lab = (oc.labels && oc.labels[it.id]) || it.l || '';
    if (it.t === 'clk') return '<span class="osb-clk" data-oclk></span>';
    if (it.id && (oc.barOff || []).indexOf(it.id) >= 0) return '';
    var on = oc.page ? oc.page === it.id : it.on;
    var inner = it.t === 'av' ? (ownerPic() ? '<span class="osb-av"><img src="' + esc(ownerPic()) + '" alt=""></span>' : '<span class="osb-av">' + esc((settings.owner || 'م').trim().charAt(0)) + '</span>') : it.t === 'tab' ? '' : (OSI[it.ic] || ICONS[it.ic] || '');
    if (it.t === 'tab') inner = '<span class="osb-l">' + esc(lab) + '</span>' + (it.ic ? '<i class="osb-ti">' + (OSI[it.ic] || '') + '</i>' : '');
    else if (it.t === 'pill') inner += '<span class="osb-l">' + esc(lab) + '</span>';
    else inner += '<span class="osb-tip">' + esc(lab) + '</span>';
    return '<div class="item osb osb-' + it.t + (on ? ' on' : '') + '" data-kind="osb" data-id="' + it.id + '"' + (it.id === 'live' ? ' data-lp="1"' : '') + '>' + inner + '</div>';
  }
  function renderOs() {
    var k = osSkin(), o = k ? OS[k] : null, b = document.body, oc = osCfg(), bar = $('row-osbar');
    b.classList.toggle('os', !!k);
    b.classList.toggle('ltr', osLtr());
    if (o && o.rail) bar.classList.add('vrow'); else bar.classList.remove('vrow');
    var gr = osGrid(); if (gr) b.setAttribute('data-grid', String(gr)); else b.removeAttribute('data-grid');
    b.setAttribute('data-osshape', oc.shape || '');
    var st = b.style;
    if (oc.accent) st.setProperty('--osac', oc.accent); else st.removeProperty('--osac');
    if (!k) { b.removeAttribute('data-osw'); b.classList.remove('osmatch'); ['row-osbar', 'osHero', 'osTabs', 'osFeat', 'osHead', 'osTitle', 'osDeco'].forEach(function (id) { $(id).innerHTML = ''; }); $('osGlow').style.background = ''; $('osArt').style.backgroundImage = ''; return; }
    var vis = visibleApps().filter(function (a) { return a.pkg; });
    {
      $('osHead').innerHTML = ''; $('osTitle').innerHTML = '';
      bar.innerHTML = o.bar.map(function (g, i) { return '<div class="osb-g osb-g' + (i + 1) + '">' + g.map(osItem).join('') + '</div>'; }).join('');
      $('osTabs').innerHTML = (o.tabs || []).map(osItem).join('');
      /* the top area shows a widget the user picks (news, hadith/ayah, weather, clock…), not a rotating app */
      var hero = null, hw = oc.heroW || (settings.religious === false ? 'news' : 'wisdom');
      if (hw === 'news' && !(settings.news && settings.news.on)) hw = 'clock';
      b.setAttribute('data-osw', oc.hero === false ? 'none' : hw);
      b.classList.toggle('osmatch', !!o.deco && oc.matches !== false);
      $('row-hero').style.display = hero ? '' : 'none';
      $('row-ostabs').style.display = o.tabs ? '' : 'none';
      $('row-feat').style.display = o.nofeat || oc.feat === false || !vis.length ? 'none' : '';
      if (hero) {
        var n = Math.min(5, vis.length), dots = '', kick = o.kick === 'greet' ? greetWord() : o.kick === 'logo' ? '' : o.kick || '';
        for (var i = 0; i < n; i++) dots += '<i' + (i === heroI % n ? ' class="on"' : '') + '></i>';
        var logo = o.kick === 'logo' ? (customIcons[hero.pkg] || hero.icon ? '<img class="oh-lg" src="' + esc(customIcons[hero.pkg] || hero.icon) + '" alt="">' : '') : '';
        $('osHero').innerHTML = '<div class="item app ohero" data-kind="app" data-pkg="' + esc(hero.pkg) + '">' + (kick ? '<div class="oh-k">' + esc(kick) + '</div>' : '') +
          '<div class="oh-t">' + esc(appName(hero)) + '</div>' + logo + '<div class="oh-b"><svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>' + esc((oc.labels && oc.labels.watch) || o.btn || 'افتح') + '</div>' + (o.dots ? '<div class="oh-dots">' + dots + '</div>' : '') + '</div>';
      } else $('osHero').innerHTML = '';
      /* cards: the apps opened last first («الأخيرة»), then the rest */
      var rec = recentApps(), byPkg = {}; vis.forEach(function (a) { byPkg[a.pkg] = a; });
      var cards = rec.map(function (p) { return byPkg[p]; }).filter(Boolean); vis.forEach(function (a) { if (cards.indexOf(a) < 0) cards.push(a); });
      var secs = oc.featTitle ? [[oc.featTitle, 99]] : o.secs || [['', 99]], si = 0, left = secs[0][1];
      $('osFeat').innerHTML = cards.slice(0, 9).map(function (a, i) {
        var lab = ''; if (i === 0) lab = secs[0][0]; else if (left <= 0 && si + 1 < secs.length) { si++; left = secs[si][1]; lab = secs[si][0]; }
        left--; return cardHtml(a, 'ocard' + (o.cards ? ' oc-' + o.cards : ''), lab);
      }).join('');
      $('osDeco').innerHTML = false ? '<div class="od-t">' + esc(o.deco) + '</div><div class="od-r">' + cards.slice(2, 8).map(function (a) { return '<i style="background:' + shade(a.color, .62) + '"></i>'; }).join('') + '</div>' : '';
    }
    var at = document.querySelector('#row-apps .row-title');
    if (at && at.firstChild) at.firstChild.nodeValue = (oc.appsTitle || o.apps || 'التطبيقات') + ' ';
    paintHero(); osClock();
    if (!bar.dataset.ri || bar.dataset.k !== k) { bar.dataset.k = k; bar.dataset.ri = '1'; if (typeof nav !== 'undefined') nav.railHome(); }
  }
  function paintHero() {
    var h = document.querySelector('#osHero .ohero'); if (!h) return;
    h.style.backgroundImage = bgCur ? 'url("' + bgCur + '")' : '';
  }
  function osClock() {
    var hm = $('hm') ? $('hm').textContent : '', ap = $('ampm') ? $('ampm').textContent : '';
    qa('[data-oclk]').forEach(function (e) { e.textContent = hm + (ap ? ' ' + ap : ''); });
  }
  setInterval(function () { if (osSkin()) osClock(); }, 15000);

  function hexA(h, a) { var c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  /* the focused app colours the glow, the big name above the dock and the cinematic shelf */
  function osFocus(el) { }

  /* ---- what each button in the makers' bars does ---- */
  var RE_VIDEO = /netflix|shahid|prime|amazon|disney|osn|youtube|vodu|starz|weyyak|watchit|tod|hbo|wbd|pluto|apple|kodi|vlc|iptv|smarttube|tv\.|video|movie|film/i;
  function openAppsList(title, re) {
    var all = visibleApps().filter(function (a) { return a.pkg; }), l = re ? all.filter(function (a) { return re.test(a.pkg + ' ' + a.label); }) : all;
    if (!l.length) l = all;
    openList(title, 'اختر التطبيق واضغط OK', function () {
      return l.map(function (a) { return { label: appName(a), value: '', act: function (k) { if (k !== 'ok') return; closeModal(); launchApp(a.pkg); return false; } }; });
    });
  }
  function liveApp() { for (var i = 0; i < apps.length; i++) if (/tvcenter|\.android\.tv$|livetv|live\.tv|tvplayer|\.tv\.tuner|iptv|channels/i.test(apps[i].pkg)) return apps[i].pkg; return null; }
  /* find the old launcher (and cleaner-style junk, and everything installed) and send each one to the system's remove screen */
  function openAppClean() {
    if (!HAS_ANDROID || !A.appsAudit) { toast('تعمل هذه الميزة على الشاشة نفسها فقط'); return; }
    var confirmPkg = '';
    function rowOf(o, why) {
      var hint = o.s ? (o.u ? 'نظام (محدَّث)' : 'نظام') : 'مثبّت';
      return { label: o.l + '  ·  ' + o.p, value: hint, act: function (k) {
        if (k === 'ArrowLeft' || k === 'ArrowRight') { A.appInfo(o.p); return false; }
        if (k !== 'ok') return;
        if (why && confirmPkg !== o.p) { confirmPkg = o.p; toast('«' + o.l + '» ' + why + ' · اضغط OK مرة أخرى للتأكيد', 6000); return false; }
        confirmPkg = '';
        A.uninstallApp(o.p);
        if (o.s && !o.u) toast('هذا تطبيق نظام: إن لم يُحذف، اضغط يمين/يسار وعطّله من معلومات التطبيق، أو من الحاسوب: adb shell pm uninstall -k --user 0 ' + o.p, 12000);
        return false;
      } };
    }
    openList('حذف التطبيقات غير اللازمة', 'OK حذف · يمين/يسار معلومات التطبيق', function () {
      var d = {}; try { d = JSON.parse(A.appsAudit()) || {}; } catch (e) {}
      var rows = [], L = d.launchers || [], J = d.junk || [], U = d.user || [];
      rows.push({ head: true, label: 'واجهات أخرى (الواجهة القديمة)' });
      if (L.length) L.forEach(function (o) { rows.push(rowOf(o, 'واجهة أخرى: بحذفها تبقى واجهتك وحدها')); }); else rows.push({ label: 'لا توجد واجهة أخرى', value: '', act: function () { return false; } });
      rows.push({ head: true, label: 'تطبيقات تنظيف وتسريع وحماية (غالباً ما تنفع)' });
      if (J.length) J.forEach(function (o) { rows.push(rowOf(o, '')); }); else rows.push({ label: 'لا توجد تطبيقات من هذا النوع', value: '', act: function () { return false; } });
      rows.push({ head: true, label: 'كل التطبيقات المثبّتة' });
      U.forEach(function (o) { rows.push(rowOf(o, '')); });
      return rows;
    });
  }
  function openOsMenu() {
    var rows = [
      ['قنواتي: البث المباشر المجاني', function () { window.Live.open(); }], ['الرسائل (تواصل)', function () { window.Chat.open(); }], ['خلفية الشاشة', function () { openPicker(); }], ['الثيمات والألوان', function () { openThemes(); }], ['إعدادات الواجهة', function () { openSettings(); }],
      ['تعديل الشاشة', function () { openEdit(); }], ['ترتيب التطبيقات', function () { setMode('move'); nav.goId('row-apps'); }], ['إخفاء التطبيقات', function () { setMode('hide'); nav.goId('row-apps'); }],
      ['تغيير أيقونة تطبيق', function () { setMode('icon'); nav.goId('row-apps'); }], ['وضع الأطفال', function () { toggleKids(); }],
      ['شاشة التوقف', function () { if (!PREVIEW) startSaver(); }], ['الطاقة', function () { openPower(); }], ['إعدادات الجهاز', function () { if (HAS_ANDROID) A.openSettings(); }], ['حذف الواجهة القديمة والتطبيقات غير اللازمة', function () { openAppClean(); }],
      ['تحديث', function () { toast('جارٍ التحديث…'); loadApps(true); showBg(); }]
    ];
    rows.splice(1, 0, ['تطبيق زر «مباشر»', function () { pickLiveApp(false); }], ['شريط النتائج المباشرة: ' + (settings.ticker === false ? 'متوقف' : 'مفعّل'), function () { settings.ticker = settings.ticker === false; saveSettings(); renderTicker(); toast(settings.ticker === false ? 'وقف شريط النتائج' : 'تم تشغيل شريط النتائج'); }]);
    if (settings.religious !== false) rows.splice(7, 0, ['القرآن الكريم', function () { openQuran(); }], ['الأدعية والزيارات', function () { openDuas(); }]);
    openList('القائمة', 'اختر واضغط OK', function () {
      return rows.map(function (r) { return { label: r[0], value: '', act: function (k) { if (k !== 'ok') return; closeModal(); r[1](); return false; } }; });
    });
  }
  function pickLiveApp(open) {
    var all = visibleApps().filter(function (a) { return a.pkg; }), cur = load('osLiveApp', null);
    openList('تطبيق زر «مباشر»', 'الافتراضي «قنواتي» · اضغط مطوّلاً على الزر لتغييره', function () {
      return all.filter(function (a) { return a.pkg !== LIVE_PKG; }).map(function (a) { return { label: appName(a), value: a.pkg === cur ? '✅' : '', act: function (k) { if (k !== 'ok') return; try { localStorage.setItem('osLiveApp', JSON.stringify(a.pkg)); } catch (e) {} closeModal(); toast('أصبح زر «مباشر» يفتح ' + appName(a)); if (open) launchApp(a.pkg); return false; } }; });
    });
  }
  function osLong(el) {
    if (el && el.getAttribute('data-id') === 'live') pickLiveApp(false);
  }
  function osAct(id) {
    if (id === 'home') { nav.home(); return; }
    if (id === 'search' || id === 'ai') return openSearch();
    if (id === 'settings') { if (HAS_ANDROID) A.openSettings(); else toast('إعدادات الجهاز'); return; }
    if (id === 'profile') return profiles().length > 1 ? openProfiles(false) : openSettings();
    if (id === 'menu') return openOsMenu();
    if (id === 'apps' || id === 'library') return openAppsList('كل التطبيقات', null);
    if (id === 'games') return openAppsList('الألعاب', /game|xbox|geforce|boosteroid|steam|moonlight|luna|play\.games|pubg|fifa|emulat/i);
    if (id === 'movies' || id === 'shows' || id === 'watch') return openAppsList(id === 'shows' ? 'المسلسلات' : id === 'watch' ? 'ماذا يُعرض' : 'الأفلام', RE_VIDEO);
    if (id === 'kids') return openAppsList('الأطفال', /kids|spacetoon|cartoon|baby|junior|toon|disney/i);
    if (id === 'media') return openAppsList('الوسائط', /file|gallery|photo|music|player|vlc|kodi|media|explorer|documents/i);
    if (id === 'music') return openAppsList('الموسيقى', /music|spotify|anghami|deezer|audio|radio|sound/i);
    if (id === 'live') {
      /* «مباشر» opens the app the user picked once (saved on this screen); hold OK on it to pick another */
      var lv = load('osLiveApp', null);
      if (lv && apps.some(function (a) { return a.pkg === lv; })) return launchApp(lv);
      return window.Live.open();
    }
    if (id === 'inputs') {
      if (HAS_ANDROID && IS_TV && id === 'inputs') return tvAction('tvinput');
      var lp = liveApp(); if (lp) return launchApp(lp);
      if (HAS_ANDROID && IS_TV) return tvAction('tvinput');
      return toast('لا يوجد بث تلفزيوني مباشر على هذا الجهاز');
    }
    if (id === 'ambient') { if (!PREVIEW) startSaver(); else toast('شاشة التوقف'); return; }
    if (id === 'multi') return openPicker();
    if (id === 'wifi') { if (HAS_ANDROID) A.openWifi(); else toast('الواي فاي'); return; }
    if (id === 'shield') return toggleKids();
    if (id === 'bell') return toast(settings.owner ? 'أهلاً ' + settings.owner + '، لا توجد إشعارات جديدة' : 'لا توجد إشعارات جديدة');
    if (id === 'power') return openPower();
  }

  // ---------- Icons ----------
  var ICONS = {
    ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.6h-5L8 10.4z"/><path d="M12 3v4.5M16 10.4l4.3-1.4M14.5 15l2.7 3.8M9.5 15l-2.7 3.8M8 10.4L3.7 9"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M5 5h14a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 19 17h-8l-4.5 3.5V17H5a2.5 2.5 0 0 1-2.5-2.5v-7A2.5 2.5 0 0 1 5 5z"/><path d="M7.5 11h.01M12 11h.01M16.5 11h.01"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    wifi: '<svg viewBox="0 0 24 24"><path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.6a10 10 0 0 1 14 0"/><path d="M8.5 16.3a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 17.5h7M17.5 14v7"/></svg>',
    power: '<svg viewBox="0 0 24 24"><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.8 0"/></svg>',
    input: '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4M9 10.5h6M12 8v5"/></svg>',
    picture: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    timer: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg>',
    bt: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10-5 4V3l5 4L7 17"/></svg>',
    cast: '<svg viewBox="0 0 24 24"><path d="M2 16a5 5 0 0 1 5 5M2 12a9 9 0 0 1 9 9M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/></svg>',
    net: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    broom: '<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 6V3M12 6V3M16 6V3M8 21v-3M12 21v-3M16 21v-3M9 10h6v4H9z"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    dim: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    restart: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
    move: '<svg viewBox="0 0 24 24"><path d="M5 9l-3 3 3 3M19 9l3 3-3 3M2 12h20"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    palette: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A4.6 4.6 0 0 0 22 10c0-3.9-4.5-7-10-7z"/><circle cx="7.5" cy="10.5" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V4.5"/><path d="M9 7h7M9 11h5"/></svg>',
    child: '<svg viewBox="0 0 24 24"><circle cx="12" cy="6" r="3"/><path d="M6 21v-6l-2-4h16l-2 4v6"/><path d="M10 21v-5h4v5"/></svg>',
    sliders: '<svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
    refresh: '<svg viewBox="0 0 24 24"><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.8-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/></svg>'
  };

  // ---------- Top glass bar ----------
  /* the top bar is customisable: settings.topTools is the user's ordered list, settings.inputsBtn shows «المداخل» in the exact centre */
  var TOP_TOOLS = {
    msgs: ['الرسائل', 'chat'], saver: ['شاشة التوقف', 'moon', 1], search: ['البحث', 'search'], settings: ['إعدادات الجهاز', 'settings'], wifi: ['الواي فاي', 'wifi'],
    net: ['الشبكة', 'net'], bt: ['البلوتوث', 'bt'], cast: ['Google Cast', 'cast'], mem: ['تنظيف الذاكرة', 'broom'], mute: ['كتم الصوت', 'mute'], sleep: ['مؤقت النوم', 'timer'],
    channels: ['قنواتي', 'picture'], matches: ['المباريات', 'ball'], edit: ['تعديل الشاشة', 'edit'], power: ['الطاقة', 'power'], tvpic: ['الصورة', 'picture', 1], tvsound: ['الصوت', 'sound', 1], tvdim: ['تعتيم', 'dim', 1], tvinput: ['المداخل', 'input', 1]
  };
  /* Google Cast: the button shows only on a box that has the system Cast receiver */
  var castMemo = null;
  function castOk() { if (castMemo === null) { try { castMemo = !!(HAS_ANDROID && A.castAvailable && A.castAvailable()); } catch (e) { castMemo = false; } } return castMemo; }
  function topToolList() {
    var l = settings.topTools && settings.topTools.length ? settings.topTools.slice() : null;
    if (!l) { l = ['channels', 'msgs', 'saver', 'search', 'settings', 'wifi', 'edit', 'power']; if (castOk()) l.splice(5, 0, 'cast'); if (tvShortcutsOn()) l = ['tvpic', 'tvsound', 'sleep', 'tvdim'].concat(l); }
    if (settings.inputsPos === 'list' && inputsOn() && l.indexOf('tvinput') < 0) l.unshift('tvinput');
    return l.filter(function (id) { return TOP_TOOLS[id] && !(id === 'cast' && !castOk()) && !(id === 'saver' && settings.saverOn === false) && !(id === 'tvinput' && !(IS_TV || PREVIEW || settings.inputsBtn === 'on')); });
  }
  function inputsOn() { var m = settings.inputsBtn || 'auto'; return m === 'on' || (m === 'auto' && tvShortcutsOn()); }
  /* where «المداخل» sits: 'list' (inside the ordered tools), 'center', 'right' / 'left' (alone in the top corner) or 'off' */
  function inputsPlace() {
    if (settings.topTools && settings.topTools.indexOf('tvinput') >= 0) return 'list';
    if (!inputsOn()) return 'off';
    var p = settings.inputsPos || 'center'; return p === 'list' ? 'list' : p;
  }
  var TOP_SHAPES = [['circle', 'دائري'], ['round', 'مربع مدوّر'], ['square', 'مربع حاد'], ['pill', 'حبّة بنص']];
  function topItem(id) {
    var t = TOP_TOOLS[id], lbl = t[0], ic = t[1];
    if (id === 'sleep') lbl = tvSleepLabel();
    if (id === 'msgs' && window.Chat && window.Chat.unread() > 0) lbl = 'الرسائل (' + nf.format(window.Chat.unread()) + ')';
    if (id === 'tvinput') return '<div class="item glass tvb inb" data-kind="top" data-id="tvinput">' + ICONS.input + '<span class="lbl">المداخل</span></div>';
    if (id === 'tvdim' && tvDim) lbl = 'تعتيم ' + nf.format(tvDim) + '٪';
    if (id === 'mute') { var m = false; try { m = HAS_ANDROID && A.isMuted ? A.isMuted() : false; } catch (e) {} lbl = m ? 'شغّل الصوت' : 'كتم الصوت'; ic = m ? 'mute' : 'sound'; }
    var pill = t[2] || id === 'sleep' && tvSleepLabel() !== 'مؤقت النوم';
    return '<div class="item glass' + (pill ? ' tvb' : '') + (id === 'saver' ? ' saverb' : '') + '" data-kind="top" data-id="' + id + '">' + (ICONS[ic] || ICONS.settings) + '<span class="lbl">' + lbl + '</span></div>';
  }
  window.__twTop = function () { try { renderTopbar(); if (typeof renderApps === 'function') renderApps(); if (typeof nav !== 'undefined') nav.refresh(); } catch (e) {} };
  function renderTopbar() {
    var l = topToolList(), tb = $('topbar'), pl = inputsPlace();
    var shape = settings.topShape || 'circle', gap = settings.topGap || 30;
    TOP_SHAPES.forEach(function (x) { tb.classList.remove('sh-' + x[0]); }); tb.classList.add('sh-' + shape);
    tb.style.setProperty('--tgu', gap + 'px');
    tb.classList.remove('split', 'corner', 'cn-left', 'cn-right');
    var inb = '<div class="item glass tvb inb cnr" data-kind="top" data-id="tvinput">' + ICONS.input + '<span class="lbl">المداخل</span></div>';
    if (pl === 'center') {
      var half = Math.ceil(l.length / 2);
      tb.classList.add('split');
      tb.innerHTML = '<div class="tg tg1">' + l.slice(0, half).map(topItem).join('') + '</div>' + inb.replace(' cnr', '') +
        '<div class="tg tg2">' + l.slice(half).map(topItem).join('') + '</div>';
    } else if (pl === 'right' || pl === 'left') {
      tb.classList.add('corner', 'cn-' + pl);
      tb.innerHTML = '<div class="tg">' + l.map(topItem).join('') + '</div>' + inb;
    } else tb.innerHTML = l.map(topItem).join('');
    fitTopbar();
  }
  /* many tools: the bar shrinks step by step so it never covers the clock or the other widgets */
  function fitTopbar() {
    var tb = $('topbar'); if (!tb) return;
    tb.classList.remove('c1', 'c2', 'c3');
    var hit = function () {
      var r = tb.getBoundingClientRect(), ids = ['timeblock', 'adhanbox', 'weather', 'wisdom'];
      var its = tb.querySelectorAll('.item:not(.cnr)'); if (!its.length) return false;
      var a = its[0].getBoundingClientRect(), z = its[its.length - 1].getBoundingClientRect();
      var L = Math.min(a.left, z.left), R = Math.max(a.right, z.right), T = r.top, Bm = r.bottom;
      for (var i = 0; i < ids.length; i++) {
        var e = document.getElementById(ids[i]); if (!e || !e.offsetWidth) continue;
        var q = e.getBoundingClientRect();
        if (q.left < R && q.right > L && q.top < Bm && q.bottom > T) return true;
      }
      return false;
    };
    var steps = ['c1', 'c2', 'c3'];
    for (var k = 0; k < steps.length && hit(); k++) tb.classList.add(steps[k]);
  }
  // ---------- TV-only shortcuts (picture source, picture, sound, sleep, dim) ----------
  var IS_TV = (function () { try { return HAS_ANDROID && A.isTv ? !!A.isTv() : !!window.__DEMO_TV; } catch (e) { return false; } })();
  var tvDim = 0;
  function tvShortcutsOn() { var m = settings.tvCtl || 'auto'; return IS_TV && m !== 'off'; }
  function tvSleepLabel() { var ms = 0; try { ms = HAS_ANDROID && A.tvSleepLeft ? A.tvSleepLeft() : 0; } catch (e) {} return ms > 0 ? 'نوم بعد ' + nf.format(Math.ceil(ms / 60000)) + ' د' : 'مؤقت النوم'; }
  function tvAction(id) {
    if (id === 'tvinput') {
      var list = []; try { list = JSON.parse(A.tvInputs()) || []; } catch (e) {}
      if (!list.length) { toast('لم يُعثر على مداخل في هذه الشاشة'); return; }
      openList('اختيار المصدر', 'اختر المدخل واضغط OK', function () {
        return list.map(function (x) { return { label: x.label, value: x.kind === 'hdmi' ? '🔌' : x.kind === 'tuner' ? '📡' : '', act: function () { closeModal(); if (!A.tvOpenInput(x.id, !!x.pass)) toast('تعذّر فتح هذا المدخل'); return false; } }; });
      });
    } else if (id === 'tvpic') { if (!A.tvPicture()) toast('تعذّر فتح إعدادات الصورة'); }
    else if (id === 'tvsound') { if (!A.tvSound()) toast('تعذّر فتح إعدادات الصوت'); }
    else if (id === 'tvsleep') {
      openList('مؤقت النوم', 'تنطفئ الشاشة تلقائياً بعد الوقت المحدد', function () {
        return [[0, 'إلغاء المؤقت'], [15, '١٥ دقيقة'], [30, '٣٠ دقيقة'], [60, 'ساعة'], [90, 'ساعة ونص'], [120, 'ساعتين']].map(function (x) {
          return { label: x[1], value: '', act: function () { A.tvSleep(x[0]); closeModal(); renderTopbar(); nav.refresh(); toast(x[0] ? 'الشاشة تنطفي بعد ' + x[1] : 'أُلغي مؤقت النوم'); return false; } };
        });
      });
    } else if (id === 'tvdim') {
      var steps = [0, 20, 40, 60]; tvDim = steps[(steps.indexOf(tvDim) + 1) % steps.length];
      A.tvDim(tvDim); renderTopbar(); nav.refresh(); toast(tvDim ? 'تعتيم الشاشة ' + nf.format(tvDim) + '٪' : 'عادت الإضاءة طبيعية');
    }
  }

  // ---------- News widget (club news, or Arabic headlines) ----------
  var NEWS_LG = { 86: 'esp.1', 83: 'esp.1', 1068: 'esp.1', 364: 'eng.1', 382: 'eng.1', 360: 'eng.1', 359: 'eng.1', 363: 'eng.1', 367: 'eng.1', 132: 'ger.1', 124: 'ger.1', 160: 'fra.1', 111: 'ita.1', 110: 'ita.1', 103: 'ita.1', 114: 'ita.1' };
  var newsItems = [], newsIdx = 0, newsLabel = '';
  function getTextAny(url) {
    try { if (PREVIEW && window.parent.__pvFetch) return window.parent.__pvFetch(url); } catch (e) {}
    return window.__saverFetch(url);
  }
  /* the news by subject: each subject tries its sources in turn (the first that answers wins) */
  var GN = function (t) { return 'https://news.google.com/rss/headlines/section/topic/' + t + '?hl=ar&gl=IQ&ceid=IQ:ar'; };
  var NEWS_CATS = {
    all: ['كل الأخبار', []],
    general: ['أخبار عامة', ['https://feeds.bbci.co.uk/arabic/rss.xml', 'https://news.google.com/rss?hl=ar&gl=IQ&ceid=IQ:ar']],
    politics: ['أخبار سياسية', ['https://arabic.rt.com/rss/middle_east/', 'https://feeds.bbci.co.uk/arabic/middleeast/rss.xml', GN('WORLD')]],
    sport: ['أخبار رياضية', ['https://arabic.rt.com/rss/sport/', 'https://feeds.bbci.co.uk/arabic/sports/rss.xml', GN('SPORTS')]],
    economy: ['أخبار اقتصادية', ['https://arabic.rt.com/rss/business/', 'https://feeds.bbci.co.uk/arabic/business/rss.xml', GN('BUSINESS')]]
  };
  function plainText(h) {
    h = String(h || ''); if (!h) return '';
    var d = document.createElement('div'); d.innerHTML = h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ''); return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function parseFeed(x, dfmt) {
    var out = []; if (!x) return out;
    var doc = new DOMParser().parseFromString(x, 'text/xml');
    Array.prototype.forEach.call(doc.getElementsByTagName('item'), function (it) {
      var g = function (n) { return ((it.getElementsByTagName(n)[0] || {}).textContent || '').trim(); };
      var th = it.getElementsByTagName('media:thumbnail')[0] || it.getElementsByTagName('thumbnail')[0] || it.getElementsByTagName('media:content')[0] || it.getElementsByTagName('enclosure')[0];
      var t = g('title').replace(/\s+-\s+[^-]+$/, ''), sm = plainText(g('description'));
      if (sm.indexOf(t) === 0 || sm.length < 25) sm = '';   /* Google's text is just the headline again */
      var d = g('pubDate');
      if (t) out.push({ t: t, s: sm.slice(0, 600), img: th ? (th.getAttribute('url') || '') : '', d: d && dfmt ? dfmt.format(new Date(d)) : '' });
    });
    return out;
  }
  function feedAny(urls, dfmt, i) {
    i = i || 0; if (i >= urls.length) return Promise.resolve([]);
    return getTextAny(urls[i]).then(function (x) { var r = parseFeed(x, dfmt); return r.length ? r : feedAny(urls, dfmt, i + 1); }, function () { return feedAny(urls, dfmt, i + 1); });
  }
  function newsSrc() { var n = settings.news || {}, s = n.src || 'auto'; if (s === 'auto') s = settings.team && settings.team.ids ? 'club' : 'arabic'; if (s === 'club' && !(settings.team && settings.team.ids)) s = 'arabic'; return s; }
  function newsOn() { var n = settings.news || {}; return !!n.on || (!!(window.NX && NX.has(settings.skin)) && n.on !== false); }
  function renderNews() {
    if (window.NX && NX.on()) NX.refresh();
    var el = $('newscard'), n = settings.news || {}; newsTimer();
    if (!n.on || !newsItems.length) { el.classList.remove('on'); el.innerHTML = ''; return; }
    var it = newsItems[newsIdx % newsItems.length];
    el.classList.add('on');
    el.innerHTML = (it.img ? '<div class="ni" style="background-image:url(&quot;' + esc(it.img) + '&quot;)"></div>' : '') +
      '<div class="nt"><small><span class="nsrc">' + esc(newsLabel) + '</span>' + (it.d ? '<span class="nd">' + esc(it.d) + '</span>' : '') + '</small><b>' + esc(it.t) + '</b></div><div class="bar"></div>';
    clampLayout(); try { fitTopbar(); } catch (e) {}
  }
  function refreshNews(force) {
    var n = settings.news || {};
    if (!newsOn()) { newsItems = []; renderNews(); return; }
    var src = newsSrc(), id = settings.team && settings.team.ids && settings.team.ids[0], key = 'newsCache_' + src + (src === 'club' ? '_' + id : '');
    newsLabel = src === 'club' ? 'أخبار ' + (settings.team.name || 'النادي') : 'بي بي سي عربي';
    var c = load(key, null);
    if (c && c.items && c.items.length) { newsItems = c.items; renderNews(); }
    if (!force && c && Date.now() - c.t < 30 * 60000) return;
    var dfmt = new Intl.DateTimeFormat('ar-IQ-u-nu-arab', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: TZ });
    var cat = n.cat || 'all';
    if (src !== 'club' && cat !== 'all') { key += '_' + cat; newsLabel = NEWS_CATS[cat][0]; }
    var c2 = load(key, null); if (c2 && c2.items && c2.items.length && c2 !== c) { newsItems = c2.items; renderNews(); if (!force && Date.now() - c2.t < 30 * 60000) return; }
    var job = src !== 'club' && cat !== 'all' ? feedAny(NEWS_CATS[cat][1], dfmt) : src === 'club'
      ? getTextAny('https://site.api.espn.com/apis/site/v2/sports/soccer/' + (NEWS_LG[id] || 'all') + '/news?team=' + id + '&limit=10').then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) {}
          return ((j && j.articles) || []).map(function (a) { return { t: a.headline, s: a.description || '', img: a.images && a.images[0] ? a.images[0].url : '', d: a.published ? dfmt.format(new Date(a.published)) : '' }; });
        })
      : getTextAny('https://feeds.bbci.co.uk/arabic/rss.xml').then(function (x) {
          if (!x) return [];
          var doc = new DOMParser().parseFromString(x, 'text/xml'), out = [];
          Array.prototype.forEach.call(doc.getElementsByTagName('item'), function (it) {
            var th = it.getElementsByTagName('media:thumbnail')[0] || it.getElementsByTagName('thumbnail')[0], d = (it.getElementsByTagName('pubDate')[0] || {}).textContent;
            out.push({ t: ((it.getElementsByTagName('title')[0] || {}).textContent || '').trim(), s: plainText((it.getElementsByTagName('description')[0] || {}).textContent), img: th ? (th.getAttribute('url') || '').replace(/\/\d+\//, '/480/') : '', d: d ? dfmt.format(new Date(d)) : '' });
          });
          return out;
        });
    job.then(function (items) { items = (items || []).filter(function (x) { return x.t; }).slice(0, 10); if (items.length) { newsItems = items; save(key, { t: Date.now(), items: items }); renderNews(); } }).catch(function () {});
  }
  var newsT = null, newsEvery = 0;
  function newsTimer() {
    var ms = Math.max(5, +(((typeof settings !== 'undefined' && settings && settings.news) || {}).every) || 12) * 1000; if (ms === newsEvery) return; newsEvery = ms;
    clearInterval(newsT); newsT = setInterval(function () { if (newsItems.length > 1) { newsIdx++; renderNews(); } }, ms);
    try { document.documentElement.style.setProperty('--nbar', (ms / 1000) + 's'); } catch (e) {}
  }

  // ---------- Tools row ----------
  function renderTools() {
    var tools = kids.on ? [{ id: 'kids', label: 'الخروج من وضع الأطفال', icon: 'child' }, { id: 'quran', label: 'القرآن الكريم', icon: 'book' }] : [
      { id: 'quran', label: 'القرآن الكريم', icon: 'book' },
      { id: 'bg', label: 'الخلفيات', icon: 'image' },
      { id: 'themes', label: 'الواجهات', icon: 'palette' },
      { id: 'bgnext', label: 'الصورة التالية', icon: 'next' },
      { id: 'move', label: 'ترتيب التطبيقات', icon: 'move', active: mode === 'move' },
      { id: 'hide', label: 'إخفاء وإظهار', icon: 'eye', active: mode === 'hide' },
      { id: 'kids', label: 'وضع الأطفال', icon: 'child' },
      { id: 'wiz', label: 'ماذا أشاهد الليلة؟', icon: 'search' },
      { id: 'recap', label: 'قصة شهري', icon: 'picture' },
      { id: 'party', label: 'مشاهدة جماعية', icon: 'channels' },
      { id: 'prefs', label: 'إعدادات الواجهة', icon: 'sliders' },
      { id: 'refresh', label: 'تحديث', icon: 'refresh' }
    ];
    tools = tools.filter(function (t) { return t.id !== 'quran' || !window.FAITH || FAITH.muslim; });
    $('tools').innerHTML = tools.map(function (t) { return '<div class="item tool' + (t.active ? ' active' : '') + '" data-kind="tool" data-id="' + t.id + '">' + ICONS[t.icon] + '<span>' + t.label + '</span></div>'; }).join('');
    nav.refresh();
  }
  function setMode(m) {
    mode = m; renderApps(); renderTools();
    if (m === 'move') { nav.goRow(nav.appsRow(), 0); toast('اختر التطبيق واضغط OK، ثم حرّكه بالأسهم'); }
    if (m === 'hide') { nav.goRow(nav.appsRow(), 0); toast('اضغط OK على أي تطبيق لإخفائه أو إظهاره'); }
    if (m === 'kidsel') { nav.goRow(nav.appsRow(), 0); toast('اضغط OK على التطبيقات المسموحة للأطفال'); }
    if (m === 'icon') { nav.goRow(nav.appsRow(), 0); toast('اختر التطبيق الذي تريد تغيير أيقونته واضغط OK'); }
  }

  // ---------- Power dialog ----------
  var power = { idx: 0 };
  var POWER_BTNS = [['off', 'إيقاف التشغيل', 'power', 'يطفي الشاشة'], ['restart', 'إعادة التشغيل', 'restart', 'تفتح قائمة الطاقة'], ['cancel', 'إلغاء', 'close', '']];
  function openPower() {
    $('powerBox').innerHTML = POWER_BTNS.map(function (b) { return '<div class="pbtn">' + ICONS[b[2]] + '<span>' + b[1] + '</span>' + (b[3] ? '<small>' + b[3] + '</small>' : '') + '</div>'; }).join('');
    power.idx = 0; layer = 'power'; $('powerModal').classList.add('on'); powerFocus();
  }
  function powerFocus() { qa('#powerBox .pbtn').forEach(function (e, i) { e.classList.toggle('focus', i === power.idx); }); }
  function powerKey(k) {
    if (k === 'ArrowRight') power.idx = Math.max(0, power.idx - 1);
    else if (k === 'ArrowLeft') power.idx = Math.min(POWER_BTNS.length - 1, power.idx + 1);
    else if (k === 'back') { closeModal(); return; }
    else if (k === 'ok') {
      var id = POWER_BTNS[power.idx][0]; closeModal();
      if (id === 'cancel' || !HAS_ANDROID) return;
      var ok = id === 'off' ? A.powerSleep() : A.powerMenu();
      if (!ok) { toast('يجب تفعيل خدمة «Clean TV Power» من إعدادات إمكانية الوصول', 5000); A.openAccessibility(); }
      return;
    }
    powerFocus();
  }
  function closeModal() { if (window.Mushaf && Mushaf.isOpen()) Mushaf.close(); qa('.modal').forEach(function (m) { if (window.moClose) moClose(m); else m.classList.remove('on'); }); layer = (window.NVS && NVS.isOpen()) ? 'nvs' : (window.NXS && NXS.isOpen && NXS.isOpen()) ? 'nxs' : 'main'; }
  function inSet() { return layer === 'nxs' || layer === 'nvs'; }   /* one of the two settings pages (nxs.js / nvs.js) is in front */

  // ---------- Layout editor ----------
  var EDITABLES = [
    ['topbar', 'أيقونات التحكم'], ['timeblock', 'الساعة والتاريخ'], ['adhanbox', 'موعد الأذان'], ['weather', 'الطقس'], ['wisdom', 'مربع الآية والحديث'], ['bigcount', 'العد التنازلي'], ['clubcard', 'لوحة النادي'], ['newscard', 'ويدجت الأخبار'],
    ['row-apps', 'صف التطبيقات'], ['row-occasions', 'صف المناسبات'], ['row-matches', 'صف المباريات'], ['row-tools', 'صف الأدوات'], ['__reset', 'إرجاع الشكل الأصلي']
  ];
  var layout = load('layout', {});
  var edit = { idx: 0, stage: 'select' };
  function editEl(id) { return document.querySelector('[data-edit="' + id + '"]'); }
  function applyLayout() {
    EDITABLES.forEach(function (e) {
      var el = editEl(e[0]); if (!el) return;
      var L = layout[e[0]] || {};
      el.style.transform = (L.x || L.y || (L.s && L.s !== 1)) ? 'translate(' + (L.x || 0) + 'px,' + (L.y || 0) + 'px) scale(' + (L.s || 1) + ')' : '';
      function attr(n, v) { if (v) el.setAttribute(n, v); else el.removeAttribute(n); }
      attr('data-font', L.font ? '1' : ''); el.style.setProperty('--ef', L.font || '');
      attr('data-color', L.color ? '1' : ''); el.style.setProperty('--ec', L.color || '');
      var bg = L.bg && L.bgMode !== 'clear' && L.bgMode !== 'img' ? 'rgba(' + L.bg + ',' + ((L.alpha == null ? 50 : L.alpha) / 100) + ')' : '';
      attr('data-clear', L.bgMode === 'clear' ? '1' : '');
      var bi = L.bgMode === 'img' && L.bgImg ? L.bgImg : '';
      attr('data-bgimg', bi ? '1' : ''); el.style.setProperty('--ebi', bi ? 'url("' + bi + '")' : ''); el.style.setProperty('--eo', String((L.alpha == null ? 35 : L.alpha) / 100));
      attr('data-bg', bg ? '1' : ''); el.style.setProperty('--eb', bg);
      attr('data-hidden', L.hidden ? '1' : '');
      attr('data-view', L.view || '');
      if (e[0] === 'row-apps') { el.setAttribute('data-shape', L.shape || 'rounded'); attr('data-shapeset', L.shape ? '1' : ''); attr('data-radius', ''); }
      else { attr('data-radius', L.shape && RADIUS[L.shape] ? '1' : ''); el.style.setProperty('--er', RADIUS[L.shape] || ''); }
    });
    clampLayout(); try { fitTopbar(); } catch (e) {}
    var wv = (layout.wisdom || {}).view === 'textonly';
    $('wKind').style.display = wv ? 'none' : ''; $('wSrc').style.display = wv ? 'none' : '';
    var av = (layout.adhanbox || {}).view === 'nextonly', all = document.querySelector('#adhanbox .a-all');
    if (all) all.style.display = av ? 'none' : '';
  }
  // a widget moved with x/y is kept inside the 1920x1080 screen, so it never vanishes off an edge
  function clampLayout() {
    var stg = $('stage'); if (!stg) return;
    var sr = stg.getBoundingClientRect(), k = sr.width / 1920 || 1;
    EDITABLES.forEach(function (e) {
      var L = layout[e[0]]; if (!L || (!L.x && !L.y)) return;
      var el = editEl(e[0]); if (!el) return;
      var r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      var l = (r.left - sr.left) / k, t = (r.top - sr.top) / k, w = r.width / k, h = r.height / k, dx = 0, dy = 0;
      if (w < 1920) { if (l < 0) dx = -l; else if (l + w > 1920) dx = 1920 - (l + w); }
      if (h < 1080) { if (t < 0) dy = -t; else if (t + h > 1080) dy = 1080 - (t + h); }
      if (dx || dy) el.style.transform = 'translate(' + Math.round((L.x || 0) + dx) + 'px,' + Math.round((L.y || 0) + dy) + 'px) scale(' + (L.s || 1) + ')';
    });
  }
  function openEdit() { document.body.classList.add('editing-mode'); layer = 'edit'; edit.idx = 0; edit.stage = 'select'; $('editHud').classList.add('on'); editRender(); }
  function closeEdit() {
    qa('.editing').forEach(function (e) { e.classList.remove('editing', 'stage-move', 'stage-size'); });
    document.body.classList.remove('editing-mode'); $('editHud').classList.remove('on'); layer = 'main'; save('layout', layout); toast('تم حفظ الشكل'); nav.refresh();
  }
  function editRender() {
    qa('.editing').forEach(function (e) { e.classList.remove('editing', 'stage-move', 'stage-size'); });
    var cur = EDITABLES[edit.idx], el = editEl(cur[0]);
    if (el) { el.classList.add('editing'); if (edit.stage !== 'select') el.classList.add('stage-' + edit.stage); }
    var isRow = cur[0].indexOf('row-') === 0 && cur[0] !== 'row-apps';
    $('content').style.transform = 'translateY(' + (isRow ? -300 : 0) + 'px)';
    $('eName').textContent = (edit.stage === 'select' ? 'اختر العنصر: ' : edit.stage === 'move' ? 'تحريك: ' : 'الحجم: ') + cur[1];
    $('eHelp').textContent = cur[0] === '__reset' ? 'OK لإعادة كل شيء إلى الأصل'
      : edit.stage === 'select' ? 'الأسهم: العنصر التالي/السابق · OK: تنسيق العنصر'
      : edit.stage === 'move' ? 'الأسهم: حرّك العنصر · OK: تم'
      : '↑ أو ←: أكبر · ↓ أو →: أصغر · OK: تم';
  }
  function editKey(k) {
    var cur = EDITABLES[edit.idx][0], L = layout[cur] || (layout[cur] = { x: 0, y: 0, s: 1 });
    if (edit.stage === 'select') {
      if (k === 'ArrowDown' || k === 'ArrowLeft') edit.idx = (edit.idx + 1) % EDITABLES.length;
      else if (k === 'ArrowUp' || k === 'ArrowRight') edit.idx = (edit.idx - 1 + EDITABLES.length) % EDITABLES.length;
      else if (k === 'ok') {
        if (cur === '__reset') { layout = {}; applyLayout(); save('layout', layout); toast('أُعيد الشكل الأصلي'); }
        else { openElementStyle(cur, EDITABLES[edit.idx][1]); return; }
      } else if (k === 'back') { if (layout.__reset) delete layout.__reset; closeEdit(); return; }
    } else if (edit.stage === 'move') {
      var st = 20;
      if (k === 'ArrowUp') L.y -= st; else if (k === 'ArrowDown') L.y += st;
      else if (k === 'ArrowRight') L.x += st; else if (k === 'ArrowLeft') L.x -= st;
      else if (k === 'ok' || k === 'back') { edit.stage = 'select'; applyLayout(); editRender(); openElementStyle(cur, EDITABLES[edit.idx][1]); return; }
      applyLayout();
    } else {
      if (k === 'ArrowUp' || k === 'ArrowLeft') L.s = Math.min(2, (L.s || 1) * 1.05);
      else if (k === 'ArrowDown' || k === 'ArrowRight') L.s = Math.max(.5, (L.s || 1) / 1.05);
      else if (k === 'ok' || k === 'back') edit.stage = 'select';
      applyLayout();
    }
    if (layout.__reset) delete layout.__reset;
    editRender();
  }

  // ---------- Screensaver ----------
  var SAVER_MS = 10 * 60000, lastInput = Date.now(), saverOn = false, saverMove = 0;
  var AYAT = (window.WISDOM || []).filter(function (w) { return w[2] === 'ayah'; });
  function renderSaver() {
    var now = new Date(), c = clockParts(now);
    $('sClock').textContent = c.hm;
    $('sDate').textContent = fmtGreg.format(now) + ' م';
    $('sHijri').textContent = hijriText(now) + ' هـ';
    if (AYAT.length) { var a = AYAT[Math.floor(Date.now() / qms()) % AYAT.length]; $('sAyah').textContent = '﴿ ' + a[0] + ' ﴾'; $('sSrc').textContent = a[1]; }
    var m = Math.floor(Date.now() / 60000);
    if (m !== saverMove) {
      saverMove = m;
      var x = -Math.round(Math.random() * 700), y = Math.round(60 + Math.random() * 430);
      $('saverBox').style.transform = 'translate(' + x + 'px,' + y + 'px)';
    }
  }
  // the screensaver is the same page the TV shows over other apps (saver.html), placed on top of the launcher
  window.__saverFetch = function (url) { return HAS_ANDROID ? bridgeAsync('fetchAsync', url).then(function (t) { return t || ''; }) : fetch(url).then(function (r) { return r.text(); }).catch(function () { return ''; }); };
  function startSaver() {
    if (saverOn) return; saverOn = true; document.body.classList.add('saving');
    try { save('teamAr', NAMES); } catch (e) {}
    var sv = $('saver'); sv.innerHTML = '<iframe src="saver.html?inline=1" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;background:#000" tabindex="-1"></iframe>';
    sv.removeAttribute('data-style'); sv.classList.add('on');
    try { if (HAS_ANDROID && A.saverDim) A.saverDim(true); } catch (e) {}
  }
  function stopSaver() {
    saverOn = false; document.body.classList.remove('saving'); var sv = $('saver'); sv.classList.remove('on'); sv.innerHTML = '';
    try { if (HAS_ANDROID && A.saverDim) A.saverDim(false); } catch (e) {}
    try { window.focus(); } catch (e) {}
  }

  // ---------- «شاشة توقف القرآن والأدعية» (qsaver.js · dsaver.js): the reciter's own screen while something plays ----------
  /* after settings.qSaverSec seconds (15 by default) with no key, on the home screen, in the Quran or in the duas, and only while
     a surah or a dua is playing. It follows what plays (and the reciter) as they change and goes away when the recitation stops
     or a key is pressed. A Quran reciter without a screen of his own (RECITERS[i][5]) gets none. */
  var qsOn = false, qsMiss = 0, qsKind = '';
  var QS_STEPS = [15, 30, 60, 120, 180, 300, 600, 900, 1800];
  function qsSec() { return settings.qSaverSec != null ? settings.qSaverSec : (settings.qSaverMin ? settings.qSaverMin * 60 : 15); }
  function qsSecText(v) { return v < 60 ? nf.format(v) + ' ثانية' : nf.format(v / 60) + ' دقيقة'; }
  /* the sound's level (0..1) from the device when it can tell it: the waveform follows the voice, otherwise it moves at random */
  function qsLevel() { try { if (HAS_ANDROID && A.quranLevel) { var v = +A.quranLevel(); return v >= 0 ? v / 100 : -1; } } catch (e) {} return -1; }
  if (window.QSaver && QSaver.setLevelFn) QSaver.setLevelFn(qsLevel);
  if (window.DSaver && DSaver.setLevelFn) DSaver.setLevelFn(qsLevel);
  function qsInfo(st) {
    var R = window.RECITERS || [], p = String(st.title || '').split(' · '), ri = -1, sn = '';
    /* a dua's title is «اسم الدعاء · القارئ» (a surah's is «سورة … · القارئ») */
    if (p.length >= 2 && p[0].indexOf('سورة ') !== 0) return { kind: 'd', name: p[0], reader: p[p.length - 1] };
    if (p.length >= 2) { for (var i = 0; i < R.length; i++) if (R[i][0] === p[p.length - 1]) ri = i; sn = p[0]; }
    if (ri < 0) { ri = qm.playRec >= 0 ? qm.playRec : qRecIdx(); if (qm.playing >= 0) sn = 'سورة ' + window.SURAHS[qm.playing]; }
    var r = R[ri]; return r ? { kind: 'q', id: r[5] || '', name: r[0], surah: sn } : null;
  }
  function stopQSaver() { qsOn = false; qsMiss = 0; qsKind = ''; if (window.QSaver) QSaver.hide(); if (window.DSaver) DSaver.hide(); }
  function qsShow(inf) {
    if (inf.kind === 'd') { if (!window.DSaver) return false; return DSaver.show(inf.reader, inf.name); }
    return !!(window.QSaver && QSaver.has(inf.id) && QSaver.show(inf.id, inf.name, inf.surah));
  }
  function qsaverTick() {
    if (!window.QSaver || PREVIEW || !HAS_ANDROID) return;
    var st = qStatus(), inf;
    if (qsOn) {
      /* between two surahs the player says «loading» or «ended» for a moment: only a real stop closes it */
      if (st.state === 'playing' || st.state === 'loading') {
        qsMiss = 0; inf = qsInfo(st);
        if (inf && inf.kind !== qsKind) { if (qsKind === 'd') DSaver.hide(); else QSaver.hide(); if (qsShow(inf)) qsKind = inf.kind; else stopQSaver(); return; }
        if (inf && inf.kind === 'd') { DSaver.update(inf.reader, inf.name); if (!DSaver.isOn()) stopQSaver(); }
        else if (inf) { QSaver.update(inf.id, inf.name, inf.surah); if (!QSaver.isOn()) stopQSaver(); }
      } else if (++qsMiss >= 3) stopQSaver();
      return;
    }
    if (settings.qSaver === false || saverOn || st.state !== 'playing') return;
    if ((layer !== 'main' && layer !== 'quran' && layer !== 'duas') || document.visibilityState === 'hidden') return;
    if (Date.now() - lastInput < qsSec() * 1000) return;
    inf = qsInfo(st); if (!inf) return;
    if (inf.kind === 'q' && window.Mushaf && Mushaf.isOpen()) return;   /* reading along in the mushaf: leave it */
    if (qsShow(inf)) { qsOn = true; qsKind = inf.kind; }
  }
  setInterval(qsaverTick, 1000);

  // ---------- «الأدعية والزيارات» (duas.js) ----------
  function openDuas() { if (window.Duas) Duas.open(); }
  if (window.Duas) Duas.setup({
    A: HAS_ANDROID ? A : null, has: HAS_ANDROID, toast: toast, save: save, load: load, close: function () { closeModal(); },
    status: qStatus, setLayer: function (l) { layer = l; },
    /* a dua is playing, not a surah: the Quran side must not step to a «next surah» when it ends */
    onPlay: function () { qm.playing = -1; qm.playRec = -1; }
  });

  // ================= v4 modules =================

  // ---------- Hijri day map (shared) ----------
  var hmapCache = { key: '', map: {} };
  function hijriMap() {
    var today = new Date(), key = dayKey(today) + '|' + hijriOffset;
    if (hmapCache.key === key) return hmapCache.map;
    var map = {};
    for (var i = 0; i < 390; i++) { var d = new Date(today.getTime() + i * DAY), h = hijriNum(d), k = h.m + '-' + h.d; if (!(k in map)) map[k] = { date: d, i: i }; }
    hmapCache = { key: key, map: map }; return map;
  }

  // ---------- Big countdown ----------
  function renderBigCount() {
    var map = hijriMap(), best = null;
    (window.BIG_EVENTS || []).forEach(function (e) {
      var hit = map[e[0] + '-' + e[1]]; if (!hit) return;
      if (!best || hit.i < best.i) best = { i: hit.i, name: e[2] };
    });
    computeOccasions().forEach(function (o) { if (o.greg && o.big && (!best || o.left < best.i)) best = { i: o.left, name: o.name }; });
    var el = $('bigcount');
    if (!best) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.innerHTML = best.i === 0 ? '🌙 اليوم <b>' + esc(best.name) + '</b>' : '🌙 باقي <b>' + nf.format(best.i) + '</b> ' + (best.i === 1 ? 'يوم' : best.i <= 10 ? 'أيام' : 'يوم') + ' على <b>' + esc(best.name) + '</b>';
  }

  // ---------- Acts reminders ----------
  function renderActs() {
    var now = new Date(), h = hijriNum(now), out = [];
    var wd = new Date(now.getTime() + 3 * 3600000).getUTCDay();
    if (window.ACTS_HIJRI && window.ACTS_HIJRI[h.m + '-' + h.d]) out.push(window.ACTS_HIJRI[h.m + '-' + h.d]);
    var wtxt = window.ACTS_WEEKDAY && window.ACTS_WEEKDAY[wd];
    if (wtxt && wtxt.indexOf('ليلة') === 0 && window.PRAY) { var pt = prayerFor(now); if (nowHoursBaghdad() < pt.maghrib) wtxt = ''; }
    if (wtxt) out.push(wtxt);
    if (!out.length && window.ACTS_MONTH && window.ACTS_MONTH[h.m]) out.push(window.ACTS_MONTH[h.m]);
    $('acts').textContent = out.slice(0, 2).join('   ·   ');
  }

  // ---------- Weather (Open-Meteo) ----------
  var WX = { 0: ['☀️', 'صافي'], 1: ['🌤', 'صافي غالباً'], 2: ['⛅', 'غائم جزئياً'], 3: ['☁️', 'غائم'], 45: ['🌫', 'ضباب'], 48: ['🌫', 'ضباب'],
    51: ['🌦', 'رذاذ'], 53: ['🌦', 'رذاذ'], 55: ['🌦', 'رذاذ'], 61: ['🌧', 'مطر خفيف'], 63: ['🌧', 'مطر'], 65: ['🌧', 'مطر غزير'], 66: ['🌧', 'مطر بارد'], 67: ['🌧', 'مطر بارد'],
    71: ['🌨', 'ثلج'], 73: ['🌨', 'ثلج'], 75: ['🌨', 'ثلج'], 80: ['🌦', 'زخات مطر'], 81: ['🌧', 'زخات مطر'], 82: ['⛈', 'زخات غزيرة'], 95: ['⛈', 'عاصفة رعدية'], 96: ['⛈', 'عاصفة رعدية'], 99: ['⛈', 'عاصفة رعدية'] };
  var fmtWd = new Intl.DateTimeFormat('ar-IQ', { weekday: 'long', timeZone: TZ });
  function wx(code) { return WX[code] || ['🌡', '']; }
  function refreshWeather(force) {
    var c = window.CITIES[cityIdx] || window.CITIES[0];
    var cache = load('wxCache', null);
    if (!force && cache && cache.city === cityIdx && Date.now() - cache.t < 30 * 60000) { renderWeather(cache.d); return; }
    getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + c[1] + '&longitude=' + c[2] + '&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Asia%2FBaghdad&forecast_days=4')
      .then(function (j) { if (j && j.current) { save('wxCache', { t: Date.now(), city: cityIdx, d: j }); renderWeather(j); } else if (cache) renderWeather(cache.d); });
  }
  var RAIN_CODES = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
  function renderWeather(j) {
    if (!j || !j.current) return;
    document.body.classList.toggle('wx-rain', settings.liveTint !== false && RAIN_CODES.indexOf(j.current.weather_code) >= 0);
    var c = window.CITIES[cityIdx] || window.CITIES[0], w = wx(j.current.weather_code), days = '';
    if (j.daily && j.daily.time) {
      for (var i = 1; i < Math.min(4, j.daily.time.length); i++) {
        var d = new Date(j.daily.time[i] + 'T12:00:00+03:00');
        days += '<div>' + fmtWd.format(d) + '<br>' + wx(j.daily.weather_code[i])[0] + ' <span dir="ltr"><b>' + nf.format(Math.round(j.daily.temperature_2m_max[i])) + '°</b> / ' + nf.format(Math.round(j.daily.temperature_2m_min[i])) + '°</span></div>';
      }
    }
    $('weather').innerHTML = '<div class="wx-now"><span class="wx-ic">' + w[0] + '</span><span class="wx-t" dir="ltr">' + nf.format(Math.round(j.current.temperature_2m)) + '°</span>' +
      '<span class="wx-d">' + esc(c[0]) + '<br>' + w[1] + '</span></div><div class="wx-days">' + days + '</div>';
  }

  // ---------- Alarms (adhan + match alerts) ----------
  var SETTINGS_DEFAULT = { adhanMode: 'sound', adhanFocus: 'pause', adhanFile: '', matchAlerts: true, reciter: 0, autoNext: true,
    theme: 'default', clickSound: false, saverApps: true, saverMin: 10, bgSources: null, bgInterval: 300,
    ownerName: '', kidsBedtime: false, liveTint: true, netLabel: true };
  var settings = load('settings', {});
  /* Maytham al-Tammar was put second in the reciters: whoever had chosen the second or later keeps the same reciter */
  if (settings.recRev !== 2) { if (settings.reciter >= 1) settings.reciter++; settings.recRev = 2; try { save('settings', settings); } catch (e) {} }
  Object.keys(SETTINGS_DEFAULT).forEach(function (k) { if (settings[k] === undefined) settings[k] = SETTINGS_DEFAULT[k]; });
  /* the ten identities were withdrawn: anyone who had picked one goes back to the original look */
  if (/^br:/.test(settings.theme) || settings.theme === 'classic') settings.theme = 'default';
  /* v26: the old colour themes and the old looks (ribbon, shelf, club, CleanYourTV) are gone; the first start on v26 opens «شاشة ٥٦» */
  settings.theme = 'default'; delete settings.greetOn; delete settings.autoOccasion; delete settings.quietOn; delete settings.nightSkin; delete settings.nightSkinOn; delete settings.quietHour; delete settings.quietEndHour;
  if (!settings.v26) { settings.v26 = 1; if (!PREVIEW) { settings.skin = 'sh56'; settings.nxBg = settings.nxBg || 'skin'; } }
  if (/^(ribbon|shelf|club|cyt)$/.test(settings.skin || '')) settings.skin = 'sh56';
  function saveSettings() {
    save('settings', settings);
    if (HAS_ANDROID) {
      A.setPref('adhanMode', settings.adhanMode); A.setPref('adhanFocus', settings.adhanFocus); A.setPref('adhanFile', settings.adhanFile || '');
      A.setPref('saverApps', settings.saverApps && settings.saverOn !== false ? '1' : '0'); A.setPref('saverMin', String(settings.saverMin || 10));
      A.setPref('quietOn', '0');
    }
    applyTheme(); publishState(); applyMotion();
  }
  /* «الحركات»: on by default; off makes every movement instant (the native player reads the same choice) */
  function applyMotion() {
    document.body.classList.toggle('nomo', settings.motion === false);
    if (HAS_ANDROID && A.setPref && applyMotion.v !== settings.motion) { applyMotion.v = settings.motion; A.setPref('motion', settings.motion === false ? '0' : '1'); }
  }

  // ---------- Themes ----------
  var THEMES = [['default', 'الافتراضي']];
  function themeName(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i][0] === id) return THEMES[i][1]; return THEMES[0][1]; }
  function occasionTheme() { return null; }
  var occShown = '';
  function applyTheme() {
    var oc = occasionTheme(), th = oc ? oc[0] : settings.theme;
    if (th && th !== 'default') document.body.setAttribute('data-theme', th); else document.body.removeAttribute('data-theme');
    if (oc && occShown !== oc[1] && !PREVIEW) { occShown = oc[1]; setTimeout(function () { toast('🌙 ' + oc[1], 5000); }, 3000); }
    applySkin();
  }
  function hexRgb(h) { var n = parseInt(String(h || '#888888').replace('#', '').slice(0, 6), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function darken(c, f) { return 'rgb(' + Math.round(c[0] * f) + ',' + Math.round(c[1] * f) + ',' + Math.round(c[2] * f) + ')'; }
  var lastTeamKey = null;
  function effSkin() {
    var sk = settings.skin || 'classic';
    return sk;
  }
  function applySkin() {
    document.body.classList.toggle('lite', liteOn());
    var b = document.body, sk = effSkin(), st = b.style; applySkin.last = sk;
    /* «الواجهات الجديدة» (nv.js) draw the whole home themselves */
    var nvId = window.NV && NV.has(sk) ? sk : null;
    if (window.NV) { if (nvId) { if (!NV.use(nvId)) NV.load(function () { applySkin(); }); } else NV.use(null); }
    if (nvId) sk = 'classic';
    var nxId = window.NX && NX.has(sk) ? sk : null;
    /* an interface of the online library that is not on this box yet: it is fetched, then drawn */
    if (!nxId && window.NX && NX.store.entry(sk) && !NX.store.busy[sk]) NX.store.get(sk, function (ok) { if (ok) applySkin(); });
    if (!nxId && !/^(classic|tizen|oneui|webos|vidaa|googletv|androidtv|firetv|roku|patchwall)$/.test(sk)) sk = 'classic';
    if (nxId) sk = 'classic';   /* a design that names a look this version no longer has opens as the classic one */
    if (sk === 'classic') b.removeAttribute('data-skin'); else b.setAttribute('data-skin', sk);
    if (typeof customIcons !== 'undefined') renderOs();
    if (nxId && typeof hw !== 'undefined' && hw) ensureHealthW(nxId);
    var moNew = applySkin.prevNx !== undefined && applySkin.prevNx !== nxId; applySkin.prevNx = nxId;
    if (window.NX && NX.init && typeof nxApi !== 'undefined') NX.use(nxId, settings.nxBg === 'photo');
    if (moNew && window.moPlay && $('nx')) moPlay($('nx'), 'mo-home', 1300);
    if (typeof hw !== 'undefined' && hw && hw.place && hw.place.skin === nxId) setTimeout(hwPlace, 120);
    /* the alerts over other apps (adhan, matches, messages) take the same colours */
    if (HAS_ANDROID && A.setPref && !PREVIEW) { try { var vv = (window.NX && nxId && NX.vars[nxId]) || { bg: '#15181B', ink: '#EFE7D4', acc: '#D9822B', acc2: '#E8A25E', dark: 1 };
      var dk = vv.dark ? (/^#/.test(vv.bg) ? vv.bg : '#14101C') : vv.ink, sig = dk + vv.acc + vv.acc2;
      if (sig !== applySkin.sig) { applySkin.sig = sig; A.setPref('nxDk', dk); A.setPref('nxAcc', vv.acc); A.setPref('nxAcc2', vv.acc2); } } catch (e) {} }
    /* a design can carry its own CSS (imported launchers, or written in the phone app) and it is applied last */
    var uc = $('userCss'), css = typeof settings.css === 'string' ? settings.css.slice(0, 60000) : '';
    if (uc && uc.textContent !== css) uc.textContent = css;
    if (settings.variant) b.setAttribute('data-variant', settings.variant); else b.removeAttribute('data-variant');
    var p = settings.palette;
    b.classList.toggle('pal', !!p);
    if (p) {
      var a = hexRgb(p.a), c2 = hexRgb(p.b || '#ffffff');
      st.setProperty('--pa', p.a); st.setProperty('--pb', p.b || '#ffffff'); st.setProperty('--pc', p.c || '#0b0d14'); st.setProperty('--pt', p.t || '#ffffff');
      st.setProperty('--pa-55', rgba(a, .55)); st.setProperty('--pa-75', rgba(a, .75)); st.setProperty('--pa-d1', darken(a, .88)); st.setProperty('--pa-d2', darken(a, .4));
      st.setProperty('--pb-45', rgba(c2, .45)); st.setProperty('--pb-60', rgba(c2, .6)); st.setProperty('--pb-14', rgba(c2, .14));
    } else ['--pa', '--pb', '--pc'].forEach(function (k) { st.removeProperty(k); });
    b.classList.toggle('bgpal', settings.bgMode === 'palette' && !!p);
    b.classList.toggle('noreli', settings.religious === false);
    var F = window.FAITH || { rel: 'muslim', sect: 'shia' };
    b.setAttribute('data-faith', F.rel + (F.rel === 'muslim' ? '-' + F.sect : ''));
    var ot = document.querySelector('#row-occasions .row-title');
    if (ot) ot.innerHTML = F.rel === 'christian' ? 'الأعياد والمناسبات المسيحية <small>حسب التقويم الميلادي</small>' : F.rel === 'muslim' && F.sect === 'sunni' ? 'المناسبات الإسلامية <small>حسب التقويم الهجري</small>' : F.rel === 'muslim' ? 'مناسبات أهل البيت (ع) <small>المواليد والوفيات والمناسبات الدينية</small>' : 'المناسبات';
    try { applyTickerBox(); } catch (e) {}
    var ow = document.querySelector('#timeblock .owner'); if (ow) ow.textContent = ownerName() || 'مدير الشاشات';
    document.body.classList.toggle('al-left', settings.appAlign === 'left'); document.body.classList.toggle('al-right', settings.appAlign === 'right');

    var mt = document.querySelector('#row-matches .row-title');
    if (mt && mt.firstChild) mt.firstChild.nodeValue = settings.team ? 'مباريات ' + (settings.team.matchLabel || settings.team.name || '') + ' ' : 'المباريات القادمة ';
    var key = settings.team && settings.team.ids ? settings.team.ids.join('_') : '';
    if (lastTeamKey != null && key !== lastTeamKey && typeof refreshMatches === 'function') { matches = []; refreshMatches(true); }
    lastTeamKey = key;
    if (typeof renderClub === 'function') renderClub();
    if (typeof renderTopbar === 'function' && document.getElementById('topbar').children.length) { renderTopbar(); if (typeof nav !== 'undefined') nav.refresh(); }
  }
  function openThemes() { if (window.NXS) NXS.open('skin'); }

  // ---------- Interaction feedback ----------
  var audioCtx = null;
  function clickSound() {
    if (!settings.clickSound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain(), t = audioCtx.currentTime;
      o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(900, t + .04);
      g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .06);
      o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + .07);
    } catch (e) {}
  }
  function pressFx() { var el = document.querySelector('.item.focus, .lrow.focus, .qitem.focus, .mitem.focus, .pbtn.focus'); if (!el) return; el.classList.add('press'); setTimeout(function () { el.classList.remove('press'); }, 130); }

  // ---------- Remote control (phone app / browser) ----------
  var lastAlerts = [];
  function publishState() {
    if (!HAS_ANDROID || !A.publishState) return;
    try {
      A.publishState(JSON.stringify({
        theme: settings.theme, themes: THEMES, skin: settings.skin || 'classic', version: appVersion(),
        skins: (window.NX ? NX.list.map(function (x) { return [x[0], x[1], x[3], NX.vars[x[0]].acc, '', NX.store.pv(x[0])]; }) : []).concat((OS_NAMES || []).map(function (x) { return [x[0], x[1], 'os', '']; })).concat((window.NX ? NX.store.remote() : []).map(function (x) { return [x[0] || x.id, x.n, x.k, x.acc, 'cloud', NX.store.pv(x.id)]; })),
        bgSources: bgSources(), sources: BG_SOURCES.map(function (x) { return [x[0], x[1]]; }),
        bgInterval: settings.bgInterval || 300, intervals: BG_INTERVALS, clickSound: !!settings.clickSound, saverApps: !!settings.saverApps,
        surahs: window.SURAHS || [], reciter: settings.reciter || 0, reciters: (window.RECITERS || []).map(function (r) { return r[0]; }),
        kids: { on: !!kids.on, limit: kids.limit || 0, remaining: kids.on && kids.limit ? kidsRemaining() : null, endAt: kids.on && kids.limit && kids.launchAt ? kids.launchAt + kidsRemaining() * 60000 : 0 },
        alerts: lastAlerts,
        adhan: $('adhanbox') ? $('adhanbox').innerText.split('\n')[0] : ''
      }));
    } catch (e) {}
  }
  window.remoteCmd = function (c) {
    lastInput = Date.now(); if (saverOn) stopSaver(); if (qsOn) stopQSaver();
    try {
      if (c.type === 'skin' && window.NX && !NX.has(c.value) && NX.store.entry(c.value)) { toast('جارٍ تنزيل الواجهة…'); NX.store.get(c.value, function (ok) { if (!ok) return toast('تعذّر تنزيل الواجهة، تأكد من الإنترنت'); if (window.NXS && NXS.isOpen()) NXS.close(); settings.skin = c.value; saveSettings(); toast('الواجهة: ' + nxApi.skinName()); publishState(); }); }
      else if (c.type === 'skin') { var okId = (window.NX && NX.has(c.value)) || OS_NAMES.some(function (x) { return x[0] === c.value; }); if (okId) { if (window.NXS && NXS.isOpen()) NXS.close(); settings.skin = c.value; saveSettings(); toast('الواجهة: ' + nxApi.skinName()); } }
      else if (c.type === 'theme') { }
      else if (c.type === 'bgSources') { if (c.value && c.value.length) { settings.bgSources = c.value; saveSettings(); bgPinned = null; save('bgPinned', null); loadMine(); buildBgList(); bgCur = ''; showBg(); refreshDaily(); } }
      else if (c.type === 'bgInterval') { settings.bgInterval = +c.value || 300; saveSettings(); }
      else if (c.type === 'bgNext') nextBg();
      else if (c.type === 'image') {
        /* photos from the phone live in the app's own folder («صوري») and join the wallpaper sources automatically */
        var srcs = bgSources().slice(); if (srcs.indexOf('mine') < 0) { srcs.push('mine'); settings.bgSources = srcs; saveSettings(); }
        loadMine(); buildBgList(); bgCur = '';
        if (c.pin) { bgPinned = c.path; save('bgPinned', c.path); setBg(c.path); } else showBg();
        if (window.NX && NX.on() && settings.nxBg !== 'photo') { settings.nxBg = 'photo'; saveSettings(); }
        toast('وصلت صورة جديدة من الهاتف وأصبحت الخلفية 📱');
      }
      else if (c.type === 'search') { if (layer === 'live' && window.Live && window.Live.search) { window.Live.search(c.value || ''); return; } openSearch(); $('searchInput').value = c.value || ''; doSearch(); }
      else if (c.type === 'surah') playSurah(+c.value || 0);
      else if (c.type === 'quran') { if (c.value === 'stop') { A.quranStop(); qm.playing = -1; } else A.quranToggle(); renderNowPlaying(); }
      else if (c.type === 'clickSound') { settings.clickSound = !!c.value; saveSettings(); }
      else if (c.type === 'saverApps') { settings.saverApps = !!c.value; saveSettings(); }
      else if (c.type === 'paired') toast('تم ربط الهاتف ✅', 4000);
      else if (c.type === 'update') openUpdate();
      else if (c.type === 'live') { if (window.Live) window.Live.open(); }
      else if (c.type === 'ticker') { settings.ticker = !!c.value; saveSettings(); refreshLive(); toast(c.value ? 'تم تشغيل شريط النتائج' : 'وقف شريط النتائج'); }
      else if (c.type === 'toast') toast(String(c.value || ''), 6000);
    } catch (e) {}
    publishState();
  };
  var pairTimer = null;
  window.showPair = function (code, url) {
    try { if (saverOn) stopSaver(); if (qsOn) stopQSaver(); } catch (e) {}
    $('pairCode').textContent = code; $('pairSub').textContent = 'صوّر الباركود بكاميرا الموبايل، أو افتح ' + (url || '') + ' واكتب الرمز · أي زر للإغلاق';
    var q = $('pairQr'); q.innerHTML = '';
    clearTimeout(pairTimer); pairTimer = setTimeout(window.hidePair, 3 * 60000);
    try { if (url && window.qrcode) { var qr = qrcode(0, 'M'); qr.addData(url + '/?code=' + code); qr.make(); q.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 1 }); q.classList.add('on'); } else q.classList.remove('on'); } catch (e) { q.classList.remove('on'); }
    $('pairBox').classList.add('on');
  };
  window.hidePair = function () { clearTimeout(pairTimer); $('pairBox').classList.remove('on'); };
  function epochFor(ymd, hours) { return Date.UTC(ymd.y, ymd.m - 1, ymd.d) + Math.round((hours - 3) * 3600000); }
  function scheduleAll() {
    if (!HAS_ANDROID) return;
    var list = [], city = (window.CITIES[cityIdx] || window.CITIES[0])[0];
    if (settings.adhanMode !== 'off' && (!window.FAITH || FAITH.muslim)) {
      for (var k = 0; k < 2; k++) {
        var d = new Date(Date.now() + k * DAY), ymd = baghdadYMD(d), t = prayerFor(d);
        [['الفجر', t.fajr], ['الظهر', t.dhuhr], ['المغرب', t.maghrib]].forEach(function (p) {
          list.push({ at: epochFor(ymd, p[1]), type: 'adhan', title: 'حان الآن موعد أذان ' + p[0], sub: city + ' · ' + hoursToText(p[1]) });
        });
      }
    }
    if (settings.matchAlerts) {
      matches.forEach(function (m) {
        var at = Date.parse(m.date); if (at - Date.now() > 3 * DAY) return;
        var title = m.home.name + ' × ' + m.away.name;
        list.push({ at: at - 15 * 60000, type: 'match_pre', title: '⚽ بعد ١٥ دقيقة: ' + title, sub: m.league + ' · ' + fmtHour.format(new Date(at)) });
        if (m.slug) list.push({ at: at + 60000, type: 'match_live', title: title, slug: m.slug, id: m.id });
      });
    }
    list.sort(function (a, b) { return a.at - b.at; });
    lastAlerts = list.filter(function (a) { return a.type !== 'match_live'; }).slice(0, 30).map(function (a) { return { at: a.at, type: a.type, title: a.title, sub: a.sub }; });
    publishState();
    try { A.scheduleAlarms(JSON.stringify(list)); } catch (e) {}
  }

  // ---------- Live scores ticker: shows only while matches are on; Arabic names; optional list of chosen teams ----------
  var LIVE_LG = [['eng.1', 'الدوري الإنجليزي'], ['esp.1', 'الدوري الإسباني'], ['ita.1', 'الدوري الإيطالي'], ['ger.1', 'الدوري الألماني'], ['fra.1', 'الدوري الفرنسي'],
    ['uefa.champions', 'دوري أبطال أوروبا'], ['uefa.europa', 'الدوري الأوروبي'], ['uefa.europa.conf', 'دوري المؤتمر'], ['ksa.1', 'الدوري السعودي'], ['qat.1', 'دوري نجوم قطر'],
    ['uae.1', 'دوري الإمارات'], ['egy.1', 'الدوري المصري'], ['irq.1', 'الدوري العراقي'], ['afc.champions', 'دوري أبطال آسيا'], ['fifa.world', 'كأس العالم'], ['fifa.worldq.afc', 'تصفيات آسيا'],
    ['fifa.friendly', 'مباراة ودية'], ['uefa.nations', 'دوري الأمم'], ['por.1', 'الدوري البرتغالي'], ['ned.1', 'الدوري الهولندي'], ['tur.1', 'الدوري التركي'], ['bra.1', 'الدوري البرازيلي'], ['arg.1', 'الدوري الأرجنتيني']];
  /* every league / cup the chooser knows (slug on the scores service, Arabic name). The first group is always watched for live matches. */
  var TKL = LIVE_LG.concat([['eng.2', 'البطولة الإنجليزية'], ['eng.fa', 'كأس الاتحاد الإنجليزي'], ['eng.league_cup', 'كأس الرابطة الإنجليزية'], ['esp.copa_del_rey', 'كأس ملك إسبانيا'], ['esp.super_cup', 'السوبر الإسباني'],
    ['ita.coppa_italia', 'كأس إيطاليا'], ['ger.dfb_pokal', 'كأس ألمانيا'], ['fra.coupe_de_france', 'كأس فرنسا'], ['sco.1', 'الدوري الاسكتلندي'], ['bel.1', 'الدوري البلجيكي'], ['uefa.super_cup', 'السوبر الأوروبي'],
    ['conmebol.libertadores', 'كوبا ليبرتادوريس'], ['caf.champions', 'دوري أبطال أفريقيا'], ['fifa.worldq.uefa', 'تصفيات أوروبا لكأس العالم'], ['fifa.worldq.caf', 'تصفيات أفريقيا لكأس العالم'],
    ['fifa.worldq.conmebol', 'تصفيات أمريكا الجنوبية'], ['afc.asian.cup', 'كأس آسيا'], ['uefa.euro', 'كأس أمم أوروبا'], ['conmebol.america', 'كوبا أمريكا'], ['caf.nations', 'كأس الأمم الأفريقية'], ['fifa.cwc', 'كأس العالم للأندية'], ['concacaf.gold', 'الكأس الذهبية']]);
  var TKL_NAME = {}; TKL.forEach(function (l) { TKL_NAME[l[0]] = l[1]; });
  /* team names are matched in a simplified form so that "Manchester United FC" and "manchester united" are the same */
  function nn(x) { return String(x || '').toLowerCase().replace(/\b(fc|cf|afc|sc|ac|club|de futbol)\b/g, '').replace(/[^a-z0-9\u0600-\u06ff]/g, ''); }
  var liveList = [], liveNews = [], liveNote = '', tkStat = 'لسه ما تحدّث';
  var favUp = { at: 0, key: '', list: [] };   /* upcoming matches of the chosen teams / leagues (looked up again every 30 minutes) */
  var sportNews = { at: 0, key: '', list: [] };
  function espnDay(ms) { var d = new Date(ms); return d.getUTCFullYear() + ('0' + (d.getUTCMonth() + 1)).slice(-2) + ('0' + d.getUTCDate()).slice(-2); }
  function teamName(x) { var t = (x && x.team) || {}; return NAMES[t.displayName] || NAMES[t.shortDisplayName] || t.shortDisplayName || t.displayName || ''; }
  function evTeams(e) {
    var c = e.competitions && e.competitions[0]; if (!c || !c.competitors) return null;
    var h = c.competitors.filter(function (x) { return x.homeAway === 'home'; })[0] || c.competitors[0], a = c.competitors.filter(function (x) { return x.homeAway === 'away'; })[0] || c.competitors[1];
    return h && a ? { h: h, a: a } : null;
  }
  function pickSel() {
    var want = {}, lg = {}, nt = 0, nl = 0;
    (settings.tickerTeams || []).forEach(function (id) { want[String(id)] = 1; nt++; });
    (settings.tickerLeagues || []).forEach(function (sl) { lg[sl] = 1; nl++; });
    var wantN = Object.keys(want).filter(function (k) { return k.indexOf('n:') === 0; }).map(function (k) { return k.slice(2); });
    function isWanted(t) {
      t = t || {}; if (want[String(t.id)]) return true;
      return [nn(t.displayName), nn(t.shortDisplayName), nn(t.name)].some(function (n) { return n && wantN.some(function (k) { return k === n || (Math.min(k.length, n.length) >= 5 && (k.indexOf(n) === 0 || n.indexOf(k) === 0)); }); });
    }
    return { teams: nt > 0, leagues: nl > 0, any: nt + nl > 0, ok: function (tm, slug) { return !!lg[slug] || isWanted(tm.h.team) || isWanted(tm.a.team); }, key: Object.keys(want).sort().join(',') + '|' + Object.keys(lg).sort().join(',') };
  }
  function loadFavUpcoming(sel) {
    if (favUp.key === sel.key && Date.now() - favUp.at < 30 * 60000) return Promise.resolve(favUp.list);
    var range = espnDay(Date.now()) + '-' + espnDay(Date.now() + 14 * 864e5);
    var slugs = sel.teams ? TKL : TKL.filter(function (l) { return (settings.tickerLeagues || []).indexOf(l[0]) >= 0; });
    return Promise.all(slugs.map(function (l) { return getJSON('https://site.api.espn.com/apis/site/v2/sports/soccer/' + l[0] + '/scoreboard?limit=300&dates=' + range).then(function (j) { return { j: j, lg: l[1], slug: l[0] }; }); })).then(function (res) {
      var seen = {}, out = [];
      res.forEach(function (r) {
        if (!r.j || !r.j.events) return;
        r.j.events.forEach(function (e) {
          var st = (e.status && e.status.type) || {}, tm = evTeams(e); if (!tm || st.state !== 'pre' || seen[e.id]) return;
          if (!sel.ok(tm, r.slug)) return;
          var dt = new Date(e.date); if (isNaN(dt)) return;
          seen[e.id] = 1; out.push({ lg: r.lg, h: teamName(tm.h), a: teamName(tm.a), at: dt.getTime(), pre: 1 });
        });
      });
      out.sort(function (x, y) { return x.at - y.at; });
      favUp = { at: Date.now(), key: sel.key, list: out.slice(0, 10) };
      return favUp.list;
    });
  }
  /* Arabic sports headlines (Google News in Arabic): about the chosen teams and leagues, else football in general */
  function loadSportNews() {
    if (settings.tickerNews === false) return Promise.resolve([]);
    var terms = (settings.tickerNames || []).slice(0, 5).concat((settings.tickerLeagues || []).slice(0, 2).map(function (s) { return TKL_NAME[s]; })).filter(Boolean);
    var q = terms.length ? terms.map(function (t) { return '"' + t + '"'; }).join(' OR ') + ' كرة القدم' : 'كرة القدم';
    if (sportNews.key === q && Date.now() - sportNews.at < 20 * 60000) return Promise.resolve(sportNews.list);
    var low = terms.map(function (t) { return String(t).toLowerCase(); });
    return feedAny(NEWS_CATS.sport[1].slice(0, 2), null).then(function (rich) {
      rich = rich.filter(function (r) { return r.s && (!low.length || low.some(function (t) { return (r.t + ' ' + r.s).toLowerCase().indexOf(t) >= 0; })); });
      if (rich.length >= 3) { sportNews = { at: Date.now(), key: q, list: rich.slice(0, 8).map(function (r) { return r.t + ' — ' + r.s.slice(0, 260); }) }; return sportNews.list; }
      return getTextAny('https://news.google.com/rss/search?q=' + encodeURIComponent(q + ' when:2d') + '&hl=ar&gl=IQ&ceid=IQ:ar').then(function (x) {
      var out = rich.map(function (r) { return r.t + ' — ' + r.s.slice(0, 260); });
      if (x) {
        var doc = new DOMParser().parseFromString(x, 'text/xml');
        Array.prototype.forEach.call(doc.getElementsByTagName('item'), function (it) {
          var t = ((it.getElementsByTagName('title')[0] || {}).textContent || '').replace(/\s+-\s+[^-]+$/, '').trim();
          if (t && /[\u0600-\u06ff]/.test(t) && out.indexOf(t) < 0) out.push(t);
        });
      }
      sportNews = { at: Date.now(), key: q, list: out.slice(0, 8) };
      return sportNews.list;
    }); }).catch(function () { return sportNews.list; });
  }
  function refreshLive() {
    if (settings.ticker === false) { liveList = []; liveNews = []; liveNote = ''; renderTicker(); return; }
    if (PREVIEW) { liveList = [{ lg: 'الدوري الإنجليزي', h: 'ليفربول', hs: '2', a: 'تشيلسي', as: '1', clk: '67' }, { lg: 'الدوري الإسباني', h: 'ريال مدريد', hs: '0', a: 'برشلونة', as: '0', clk: '12' }, { lg: 'دوري أبطال أوروبا', h: 'بايرن ميونخ', hs: '1', a: 'آرسنال', as: '1', clk: 'HT' }]; renderTicker(); return; }
    var sel = pickSel(), slugs = LIVE_LG.slice();
    (settings.tickerLeagues || []).forEach(function (sl) { if (!slugs.some(function (l) { return l[0] === sl; })) slugs.push([sl, TKL_NAME[sl] || sl]); });
    Promise.all(slugs.map(function (l) { return getJSON('https://site.api.espn.com/apis/site/v2/sports/soccer/' + l[0] + '/scoreboard').then(function (j) { return { j: j, lg: l[1], slug: l[0] }; }); })).then(function (res) {
      var seen = {}, out = [], soon = [], got = 0;
      res.forEach(function (r) {
        if (!r.j || !r.j.events) return;
        got++;
        r.j.events.forEach(function (e) {
          var st = (e.status && e.status.type) || {}, tm = evTeams(e);
          if (!tm || (st.state !== 'in' && st.state !== 'pre') || seen[e.id]) return;
          if (sel.any && !sel.ok(tm, r.slug)) return;
          seen[e.id] = 1;
          var sc = function (x) { var v = x.score && (x.score.displayValue != null ? x.score.displayValue : x.score); return v == null ? '0' : String(v); };
          var detail = (e.status && (e.status.displayClock || st.shortDetail)) || '', clk = /half/i.test(st.detail || '') || /^HT$/i.test(st.shortDetail || '') ? 'HT' : String(parseInt(detail, 10) || '');
          if (st.state === 'pre') { var dt = new Date(e.date); if (isNaN(dt) || dt - Date.now() > 36e5 * 30) return; soon.push({ lg: r.lg, h: teamName(tm.h), a: teamName(tm.a), at: dt.getTime(), pre: 1 }); return; }
          out.push({ lg: r.lg, h: teamName(tm.h), hs: sc(tm.h), a: teamName(tm.a), as: sc(tm.a), clk: clk });
        });
      });
      soon.sort(function (x, y) { return x.at - y.at; });
      var done = function (up, news) {
        tkStat = 'مباشر ' + out.length + ' · قادمة ' + up.length + ' · أخبار ' + (news || []).length + ' · مصادر النتائج ' + got + '/' + slugs.length;
        /* chosen teams / leagues: what is on now, then their next matches. nothing chosen: what is on now, else what starts soon */
        liveList = sel.any ? out.concat(up.filter(function (m) { return m.at > Date.now() - 6e4; }).slice(0, 8)) : (out.length ? out : soon.slice(0, 8));
        liveNews = news || [];
        liveNote = liveList.length || liveNews.length ? '' : !got ? 'تعذّر جلب النتائج، تأكد من الإنترنت' : sel.any ? 'لا توجد مباريات قريبة لاختيارك' : 'لا توجد مباريات مباشرة أو قريبة الآن';
        renderTicker();
      };
      Promise.all([sel.any ? loadFavUpcoming(sel).catch(function () { return []; }) : Promise.resolve([]), loadSportNews()]).then(function (r) { done(r[0], r[1]); }, function () { done([], []); });
    });
  }
  var tk = { sig: '', pages: [], i: 0, t: 0 };
  function tickPage() {
    var r = document.querySelector('#liveTicker .lt-run'), bd = document.querySelector('#liveTicker .lt-badge b'); if (!r || !tk.pages.length) return;
    var p = tk.pages[tk.i % tk.pages.length];
    r.innerHTML = p.html; r.classList.toggle('b', tk.i % 2 === 1); if (bd) bd.textContent = p.badge; tk.i++;
  }
  function dayWord(d) {
    var t = new Date(), a = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime(), b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), k = Math.round((b - a) / 864e5);
    return k <= 0 ? 'اليوم' : k === 1 ? 'باچر' : d.toLocaleDateString('ar-IQ', { weekday: 'long' });
  }
  /* the same strip, as plain text, for the copy that is drawn above other apps (chosen in the settings) */
  function plainOf(m) {
    if (m.pre) { var d = new Date(m.at); return m.lg + ': ' + m.h + ' ضد ' + m.a + ' · ' + dayWord(d) + ' ' + d.toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }); }
    return m.lg + ': ' + m.h + ' ' + nf.format(+m.hs || 0) + ' - ' + nf.format(+m.as || 0) + ' ' + m.a + ' · ' + (m.clk === 'HT' ? 'استراحة' : m.clk ? nf.format(+m.clk) + ' د' : 'مباشر');
  }
  function matchHtml(m) {
    if (m.pre) { var d = new Date(m.at), tm = d.toLocaleTimeString('ar-IQ', { hour: 'numeric', minute: '2-digit' }); return '<span class="lt-m"><b class="lt-lg">' + esc(m.lg) + '</b><span class="lt-t">' + esc(m.h) + '</span><span class="lt-s"><b>ضد</b></span><span class="lt-t">' + esc(m.a) + '</span><em>' + dayWord(d) + ' ' + tm + '</em></span>'; }
    var clk = m.clk === 'HT' ? 'استراحة' : m.clk ? nf.format(+m.clk) + ' د' : 'مباشر';
    return '<span class="lt-m"><b class="lt-lg">' + esc(m.lg) + '</b><span class="lt-t">' + esc(m.h) + '</span><span class="lt-s"><b>' + nf.format(+m.hs || 0) + '</b><u></u><b>' + nf.format(+m.as || 0) + '</b></span><span class="lt-t">' + esc(m.a) + '</span><em>' + clk + '</em></span>';
  }
  /* what the strip says, page by page: matches two at a time, then one sports headline per page. The order is the user's choice:
     news -> live matches -> nearest matches of the chosen teams (the default). */
  var TK_ORDERS = [['nlu', 'أخبار ← مباشر ← قادمة'], ['lun', 'مباشر ← قادمة ← أخبار'], ['lnu', 'مباشر ← أخبار ← قادمة'], ['lu', 'مباريات فقط'], ['n', 'أخبار فقط'], ['l', 'المباشر فقط']];
  function tickerPages() {
    var pages = [], plain = [], order = settings.tickerOrder || 'nlu';
    var liveM = liveList.filter(function (m) { return !m.pre; }), nextM = liveList.filter(function (m) { return m.pre; });
    function matchPages(list, badge) {
      for (var q = 0; q < list.length; q += 2) {
        var two = list.slice(q, q + 2);
        pages.push({ badge: badge, html: two.map(matchHtml).join('<span class="lt-sep"></span>') });
        plain.push(badge + '\t' + two.map(plainOf).join('   │   '));
      }
    }
    function newsPages() {
      liveNews.forEach(function (t) {
        pages.push({ badge: 'أخبار رياضية', html: '<span class="lt-m"><span class="lt-news">' + esc(t) + '</span></span>' });
        plain.push('أخبار رياضية\t' + t);
      });
    }
    order.split('').forEach(function (c) {
      if (c === 'n') newsPages(); else if (c === 'l') matchPages(liveM, 'مباشر'); else if (c === 'u') matchPages(nextM, 'مباريات قادمة');
    });
    if (!pages.length && liveNote) { pages.push({ badge: 'النتائج', html: '<span class="lt-m"><em>' + esc(liveNote) + '</em></span>' }); }
    return { pages: pages, plain: plain };
  }
  function pushStrip(on, plain) {
    if (!HAS_ANDROID || !A.tickerOverlay) return;
    try { A.tickerOverlay(!!(on && settings.tickerApps === true && plain.length), plain.length ? plain[0].split('\t')[0] : '', plain.join('\n')); } catch (e) {}
  }
  /* size, position and trimming of the strip (all chosen by the user): width in %, side, height, distance from the bottom, text size, corner radius */
  function applyTickerBox() {
    var t = $('liveTicker'); if (!t) return;
    var num = function (v, d, lo, hi) { v = +v; if (!isFinite(v) || v === 0 && d !== 0) v = d; return Math.max(lo, Math.min(hi, v)); };
    var w = num(settings.tickerW, 100, 30, 100), h = num(settings.tickerH, 64, 40, 140), y = settings.tickerY == null ? 0 : Math.max(0, Math.min(400, +settings.tickerY || 0)), fs = num(settings.tickerFs, 100, 60, 180), r = settings.tickerR == null ? 0 : Math.max(0, Math.min(50, +settings.tickerR || 0));
    var al = settings.tickerAlign || 'center', gap = 100 - w, left = al === 'left' ? 0 : al === 'right' ? gap : gap / 2;
    t.style.left = left + '%'; t.style.right = (gap - left) + '%'; t.style.height = h + 'px'; t.style.bottom = (22 + y) + 'px';
    t.style.borderRadius = r + 'px'; t.style.overflow = 'hidden';
    t.style.setProperty('--tkz', String(fs / 100));
  }
  function renderTicker() {
    applyTickerBox();
    var t = $('liveTicker'); if (!t) return;
    var tp = tickerPages(), on = settings.ticker !== false && tp.pages.length > 0;
    t.classList.toggle('on', on); document.body.classList.toggle('tickeron', on);
    pushStrip(on, tp.plain);
    if (!on) { clearInterval(tk.t); tk = { sig: '', pages: [], i: 0, t: 0 }; t.innerHTML = ''; return; }
    var dir = settings.tickerDir === 'ltr' ? 'ltr' : 'rtl', sig = dir + (settings.tickerMode || '') + (settings.skin || '') + (settings.tickerLook || '') + tp.pages.map(function (p) { return p.badge + p.html; }).join('');
    if (sig === tk.sig) return;   /* nothing changed: leave what is on screen alone */
    clearInterval(tk.t); tk = { sig: sig, pages: tp.pages, i: 0, t: 0 };
    t.setAttribute('data-dir', dir); tickerSkin(t);
    if (settings.tickerMode !== 'pages') {
      /* one long crawl that keeps moving, in the direction the user picked */
      var lastB = '', run = tp.pages.map(function (p) { var bb = p.badge !== lastB ? '<b class="lt-bdg">' + esc(p.badge) + '</b>' : ''; lastB = p.badge; return bb + p.html; }).join('<span class="lt-sep">◆</span>');
      t.innerHTML = '<div class="lt-badge"><i></i><b>' + esc(tp.pages[0].badge) + '</b></div><div class="lt-win mq"><div class="lt-run mq">' + run + '</div></div>';
      tk.sig = sig; startCrawl(t, dir);
      return;
    }
    t.innerHTML = '<div class="lt-badge"><i></i><b></b></div><div class="lt-win"><div class="lt-run"></div></div>';
    tickPage();
    if (tp.pages.length > 1) tk.t = setInterval(tickPage, 7000);
  }
  var crawlAnim = null;
  function startCrawl(t, dir) {
    var win = t.querySelector('.lt-win'), r = t.querySelector('.lt-run'); if (!win || !r) return;
    try { if (crawlAnim) crawlAnim.cancel(); } catch (e) {}
    setTimeout(function () {
      var V = win.clientWidth, W = r.scrollWidth, sp = Math.max(40, +(settings.tickerSpeed || 110));
      var from = dir === 'ltr' ? -W : V, to = dir === 'ltr' ? V : -W, ms = Math.round((V + W) / sp * 1000);
      if (r.animate) crawlAnim = r.animate([{ transform: 'translateX(' + from + 'px)' }, { transform: 'translateX(' + to + 'px)' }], { duration: ms, iterations: Infinity, easing: 'linear' });
      else { r.style.transition = 'none'; r.style.transform = 'translateX(' + from + 'px)'; }
    }, 60);
  }
  /* the strip borrows the colours of the skin on screen: its panels, its text, its focus colour */
  function tickerSkin(t) {
    t.style.removeProperty('--tkbg'); t.style.removeProperty('--tkfg'); t.style.removeProperty('--tkac');
    if (settings.tickerLook === 'plain') return;
    try {
      var nx = window.NX && NX.on() ? document.getElementById('nx') : null, src = nx || document.body;
      var pn = (nx && (nx.querySelector('.pn') || nx.querySelector('.card'))) || document.querySelector('.box, .card, #wisdom'), cs = window.getComputedStyle(src);
      var bg = pn ? window.getComputedStyle(pn).backgroundColor : '', fg = cs.color, f = nx && nx.querySelector('.nxi.nxf, .nxi'), ac = f ? window.getComputedStyle(f).outlineColor || window.getComputedStyle(f).borderTopColor : '';
      if (bg && !/rgba\([^)]*,\s*0\)|transparent/.test(bg)) t.style.setProperty('--tkbg', bg.replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, 'rgba($1,$2,$3,.94)'));
      if (fg) t.style.setProperty('--tkfg', fg);
      if (ac && !/rgba\([^)]*,\s*0\)|transparent/.test(ac)) t.style.setProperty('--tkac', ac);
    } catch (e) {}
  }
  setTimeout(refreshLive, 3000);
  setInterval(function () { if (!PREVIEW) refreshLive(); }, 90000);

  // ---------- Generic list modal ----------
  var lm = { rows: [], idx: 0, onBack: null };
  /* one story, whole: the headline then its text, a few lines per row so it can be read from the sofa */
  function openStory(n) {
    var back = lm.rowsFn, bt = $('lmTitle').textContent, bs = $('lmSub').textContent, bi = lm.idx;
    openList(n.t, (n.d || '') + ' · ' + (newsLabel || ''), function () {
      var txt = n.s || 'لا توجد تفاصيل إضافية لهذا الخبر', parts = [], cur = '';
      txt.replace(/([.!؟?،])\s+/g, '$1\n').split('\n').forEach(function (w) { if ((cur + ' ' + w).length > 120 && cur) { parts.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
      if (cur) parts.push(cur);
      return parts.map(function (p) { return { label: p, value: '', act: function () { return false; } }; });
    }, function () { openList(bt, bs, back); lm.idx = bi; renderList(); });
  }
  function openList(title, sub, rowsFn, onBack) {
    if (layer === 'nvs') return NVS.sub(title, sub, rowsFn, onBack);   /* a list opened from the new settings is a page of theirs */
    lm.rowsFn = rowsFn; lm.onBack = onBack || null; lm.idx = 0;
    $('lmTitle').textContent = title; $('lmSub').textContent = sub || '';
    layer = 'list'; $('listModal').classList.add('on'); renderList();
  }
  function renderList() {
    lm.rows = lm.rowsFn();
    while (lm.rows[lm.idx] && lm.rows[lm.idx].head) lm.idx++;
    if (lm.idx >= lm.rows.length) lm.idx = lm.rows.length - 1;
    $('lmInner').innerHTML = lm.rows.map(function (r, i) {
      if (r.head) return '<div class="lrow head">' + esc(r.label) + '</div>';
      return '<div class="lrow' + (i === lm.idx ? ' focus' : '') + (r.desc ? ' two' : '') + '"><span>' + esc(r.label) + (r.desc ? '<small class="ld">' + esc(r.desc) + '</small>' : '') + '</span><span class="v">' + esc(r.value == null ? '' : r.value) + '</span></div>';
    }).join('');
    var el = qa('#lmInner .lrow')[lm.idx], shift = el ? Math.max(0, el.offsetTop - 520) : 0;
    $('lmInner').style.transform = 'translateY(' + (-shift) + 'px)';
  }
  function listKey(k) {
    var n = lm.rows.length;
    function step(d) { var i = lm.idx; do { i += d; } while (i >= 0 && i < n && lm.rows[i].head); if (i >= 0 && i < n) lm.idx = i; }
    if (k === 'ArrowDown') { step(1); if (lm.rows[lm.idx] && lm.rows[lm.idx].focus) lm.rows[lm.idx].focus(); }
    else if (k === 'ArrowUp') { step(-1); if (lm.rows[lm.idx] && lm.rows[lm.idx].focus) lm.rows[lm.idx].focus(); }
    else if (k === 'ok' || k === 'ArrowLeft' || k === 'ArrowRight') {
      var r = lm.rows[lm.idx]; if (!r) return;
      if (r.act) { var keep = r.act(k); if (keep === false) return; }
      else return;
    } else if (k === 'back') { closeModal(); if (lm.onBack) lm.onBack(); return; }
    if (layer === 'list') renderList();
  }
  function cycle(arr, cur, dir) { var i = arr.indexOf(cur); i = (i + (dir || 1) + arr.length) % arr.length; return arr[i < 0 ? 0 : i]; }

  // ---------- Settings modal ----------
  var LIMITS = [30, 60, 90, 120, 180, 240, 0];
  /* v26: the old settings list became the rows of the new settings app (nxs.js); nothing was dropped */
  var audiosCache = null;
  function settingsRows() {
    var audios = audiosCache;
    if (!audios) { audios = []; if (HAS_ANDROID) { try { audios = JSON.parse(A.listAudio()) || []; } catch (e) {} } audiosCache = audios; setTimeout(function () { audiosCache = null; }, 30000); }
      var c = (window.CITIES[cityIdx] || window.CITIES[0])[0];
    var fileName = settings.adhanFile ? settings.adhanFile.split('/').pop() : 'الافتراضي';
    var bn = HAS_ANDROID ? A.buildNumber() : 0;
    return [
      { head: true, label: 'الشكل والتفاعل' },
      { label: 'الثيم', value: themeName(settings.theme), act: function (k) { if (k === 'ok') { closeModal(); openThemes(); return false; } var ids = THEMES.map(function (t) { return t[0]; }); settings.theme = cycle(ids, settings.theme, k === 'ArrowRight' ? -1 : 1); saveSettings(); } },
      { label: 'صوت النقر عند التنقل', value: settings.clickSound ? 'مفعّل' : 'متوقف', act: function () { settings.clickSound = !settings.clickSound; saveSettings(); clickSound(); } },
      { label: 'شكل أيقونات الأعلى', value: (TOP_SHAPES.filter(function (x) { return x[0] === (settings.topShape || 'circle'); })[0] || TOP_SHAPES[0])[1], act: function (k) { settings.topShape = cycle(TOP_SHAPES.map(function (x) { return x[0]; }), settings.topShape || 'circle', k === 'ArrowRight' ? -1 : 1); saveSettings(); } },
      { label: 'المسافة بين أيقونات الأعلى', value: nf.format(settings.topGap || 30), act: function (k) { settings.topGap = cycle([10, 20, 30, 40, 54, 70], settings.topGap || 30, k === 'ArrowRight' ? -1 : 1); saveSettings(); } },
      { label: 'مكان زر المداخل', value: { center: 'وسط الشريط', right: 'أعلى اليمين منفرداً', left: 'أعلى اليسار منفرداً', list: 'ضمن الأيقونات' }[settings.inputsPos || 'center'], act: function (k) { settings.inputsPos = cycle(['center', 'right', 'left', 'list'], settings.inputsPos || 'center', k === 'ArrowRight' ? -1 : 1); settings.inputsBtn = 'on'; if (settings.topTools) settings.topTools = settings.topTools.filter(function (x) { return x !== 'tvinput'; }); saveSettings(); } },
      { label: 'الوضع الخفيف (للشاشات الضعيفة)', value: { auto: 'تلقائي حسب الرام', on: 'مفعّل', off: 'متوقف' }[settings.lite || 'auto'], act: function (k) { settings.lite = cycle(['auto', 'on', 'off'], settings.lite || 'auto', k === 'ArrowRight' ? -1 : 1); saveSettings(); } },
      { label: 'شريط النتائج المباشرة', value: settings.ticker === false ? 'متوقف' : 'مفعّل', act: function () { settings.ticker = settings.ticker === false; saveSettings(); refreshLive(); } },
      { label: 'شريط النتائج فوق التطبيقات (يوتيوب وغيره)', value: settings.tickerApps === true ? 'مفعّل' : 'متوقف', act: function () {
        if (settings.tickerApps !== true && HAS_ANDROID && A.hasOverlay && !A.hasOverlay()) { toast('يجب السماح للواجهة بالظهور فوق التطبيقات، ثم تفعيل الخيار', 5000); if (A.openOverlaySettings) A.openOverlaySettings(); return; }
        settings.tickerApps = settings.tickerApps !== true; saveSettings(); renderTicker();
      } },
      { label: 'أخبار رياضية في الشريط', value: settings.tickerNews === false ? 'متوقفة' : 'مفعّلة', act: function () { settings.tickerNews = settings.tickerNews === false; saveSettings(); sportNews.at = 0; refreshLive(); } },
      { label: 'محتوى الشريط وترتيبه', value: (TK_ORDERS.filter(function (o) { return o[0] === (settings.tickerOrder || 'nlu'); })[0] || TK_ORDERS[0])[1], act: function (k) { settings.tickerOrder = cycle(TK_ORDERS.map(function (o) { return o[0]; }), settings.tickerOrder || 'nlu', k === 'ArrowRight' ? -1 : 1); saveSettings(); renderTicker(); } },
      { label: 'عرض الشريط', value: nf.format(settings.tickerW || 100) + '٪', act: function (k) { settings.tickerW = cycle([40, 50, 60, 70, 80, 90, 100], settings.tickerW || 100, k === 'ArrowRight' ? -1 : 1); saveSettings(); renderTicker(); } },
      { label: 'مكان الشريط', value: { left: 'يسار', center: 'وسط', right: 'يمين' }[settings.tickerAlign || 'center'], act: function (k) { settings.tickerAlign = cycle(['left', 'center', 'right'], settings.tickerAlign || 'center', k === 'ArrowRight' ? -1 : 1); saveSettings(); renderTicker(); } },
      { label: 'ارتفاع الشريط', value: nf.format(settings.tickerH || 64), act: function (k) { settings.tickerH = cycle([44, 52, 64, 76, 88, 100, 120], settings.tickerH || 64, k === 'ArrowRight' ? -1 : 1); saveSettings(); renderTicker(); } },
      { label: 'بعد الشريط عن الأسفل', value: nf.format(settings.tickerY || 0), act: function (k) { settings.tickerY = cycle([0, 20, 40, 80, 120, 200, 300], settings.tickerY || 0, k === 'ArrowRight' ? -1 : 1); saveSettings(); renderTicker(); } },
      { label: 'حجم خط الشريط', value: nf.format(settings.tickerFs || 100) + '٪', act: function (k) { settings.tickerFs = cycle([70, 80, 90, 100, 120, 140, 160], settings.tickerFs || 100, k === 'ArrowRight' ? -1 : 1); saveSettings(); renderTicker(); } },
      { label: 'استدارة زوايا الشريط', value: nf.format(settings.tickerR || 0), act: function (k) { settings.tickerR = cycle([0, 8, 16, 24, 32, 40], settings.tickerR || 0, k === 'ArrowRight' ? -1 : 1); saveSettings(); renderTicker(); } },
      { label: 'حالة الشريط', value: tkStat, act: function () { refreshLive(); toast('جارٍ تحديث الشريط…'); } },
      { label: 'اتجاه شريط النتائج', value: settings.tickerDir === 'ltr' ? 'من اليسار لليمين' : 'من اليمين لليسار', act: function () { settings.tickerDir = settings.tickerDir === 'ltr' ? 'rtl' : 'ltr'; saveSettings(); renderTicker(); } },
      { label: 'مصادر الخلفيات ووقت التبديل', value: intervalText(settings.bgInterval || 300), act: function () { closeModal(); openBgSources(); return false; } },
      { label: 'شاشة التوقف بعد', value: nf.format(settings.saverMin || 10) + ' دقائق', act: function (k) { settings.saverMin = cycle([5, 10, 15, 20, 30], settings.saverMin || 10, k === 'ArrowRight' ? -1 : 1); saveSettings(); } },
      { label: 'شاشة التوقف فوق التطبيقات الأخرى', value: settings.saverApps ? 'مفعّلة' : 'متوقفة', act: function () { settings.saverApps = !settings.saverApps; saveSettings(); } },
      { head: true, label: 'الأذان' },
      { label: 'تنبيه الأذان', value: { sound: 'صوت وتنبيه', banner: 'تنبيه بدون صوت', off: 'متوقف' }[settings.adhanMode], act: function (k) { settings.adhanMode = cycle(['sound', 'banner', 'off'], settings.adhanMode, k === 'ArrowRight' ? -1 : 1); saveSettings(); scheduleAll(); } },
      { label: 'عند الأذان', value: settings.adhanFocus === 'duck' ? 'يخفّض صوت الفيديو' : 'يوقف الفيديو مؤقتاً', act: function () { settings.adhanFocus = settings.adhanFocus === 'duck' ? 'pause' : 'duck'; saveSettings(); } },
      { label: 'صوت الأذان', value: fileName, act: function (k) {
          var opts = [''].concat(audios.map(function (a) { return a.path; }));
          if (opts.length === 1) toast('ضع ملف أذان (mp3) في مجلد Download عبر LocalSend، ثم اختره هنا', 5000);
          settings.adhanFile = cycle(opts, settings.adhanFile || '', k === 'ArrowRight' ? -1 : 1); saveSettings(); } },
      { label: 'تجربة صوت الأذان', value: '▶', act: function () { if (HAS_ANDROID) { if (A.adhanPlaying()) A.stopAdhan(); else A.testAdhan('تجربة الأذان'); } } },
      { label: 'مدينة الأذان والطقس', value: c, act: function (k) { cityIdx = (cityIdx + (k === 'ArrowRight' ? -1 : 1) + window.CITIES.length) % window.CITIES.length; save('cityIdx', cityIdx); renderAdhan(); refreshWeather(true); scheduleAll(); } },
      { label: 'تعديل التاريخ الهجري', value: (hijriOffset > 0 ? '+' : '') + nf.format(hijriOffset) + ' يوم', act: function (k) { hijriOffset = k === 'ArrowRight' ? Math.max(-2, hijriOffset - 1) : (hijriOffset >= 2 ? -2 : hijriOffset + 1); save('hijriOffset', hijriOffset); tick(); renderOccasions(); renderBigCount(); renderActs(); } },
      { head: true, label: 'الرياضة والقرآن' },
      { label: 'تنبيهات المباريات والنتيجة المباشرة', value: settings.matchAlerts ? 'مفعّلة' : 'متوقفة', act: function () { settings.matchAlerts = !settings.matchAlerts; saveSettings(); scheduleAll(); } },
      { label: 'قارئ القرآن', value: window.RECITERS[settings.reciter || 0][0], act: function (k) { settings.reciter = (settings.reciter + (k === 'ArrowRight' ? -1 : 1) + window.RECITERS.length) % window.RECITERS.length; saveSettings(); } },
      { label: 'تشغيل السورة التالية تلقائياً', value: settings.autoNext ? 'نعم' : 'لا', act: function () { settings.autoNext = !settings.autoNext; saveSettings(); } },
      { label: 'شاشة توقف القرآن والأدعية (صورة القارئ أثناء التلاوة)', value: settings.qSaver !== false ? 'مفعّلة' : 'متوقفة', act: function () { settings.qSaver = settings.qSaver === false; saveSettings(); if (settings.qSaver === false) stopQSaver(); } },
      { label: 'شاشة توقف القرآن والأدعية تظهر بعد', value: qsSecText(qsSec()), act: function (k) { var c = qsSec(); if (QS_STEPS.indexOf(c) < 0) c = 15; settings.qSaverSec = cycle(QS_STEPS, c, k === 'ArrowRight' ? -1 : 1); saveSettings(); } },
      { label: 'المصحف مع التلاوة (القرآن)', value: !(window.Mushaf && Mushaf.ready()) ? 'غير محمّل' : settings.mushafAuto !== false ? 'يُفتح مع السورة' : 'من زر «المصحف» فقط', act: function () { if (!(window.Mushaf && Mushaf.ready())) { closeModal(); openQuran(); Mushaf.open(); return false; } settings.mushafAuto = settings.mushafAuto === false; saveSettings(); } },
      { label: 'حذف المصحف من الجهاز (القرآن)', value: window.Mushaf && Mushaf.ready() ? '✕' : '—', act: function () { if (window.Mushaf && Mushaf.ready()) Mushaf.remove(); } },
      { head: true, label: 'وضع الأطفال' },
      { label: 'رمز القفل', value: kids.pin ? '••••' : 'غير محدد', act: function () { askPin('اكتب رمز جديد (٤ أرقام)', function (p) { if (p && p.length >= 4) { kids.pin = p; saveKids(); toast('تم حفظ الرمز'); } else toast('يجب أن يكون الرمز ٤ أرقام'); openSettings('family'); }); return false; } },
      { label: 'وقت المشاهدة اليومي', value: kids.limit ? nf.format(kids.limit) + ' دقيقة' : 'بدون حد', act: function (k) { kids.limit = cycle(LIMITS, kids.limit, k === 'ArrowRight' ? -1 : 1); saveKids(); } },
      { label: 'اختيار تطبيقات الأطفال', value: nf.format(kids.apps.length) + ' تطبيق', act: function () { closeModal(); setMode('kidsel'); return false; } },
      { head: true, label: 'الهاتف' },
      { label: 'ربط هاتف جديد', value: '📱', act: function () { closeModal(); if (HAS_ANDROID && A.remoteStartPairing) A.remoteStartPairing(); return false; } },
      { label: 'عنوان التحكم بالمتصفح', value: HAS_ANDROID && A.remoteUrl ? A.remoteUrl() : '', act: function () {} },
      { head: true, label: 'النظام' },
      { label: 'الظهور فوق التطبيقات (للأذان والتنبيهات)', value: HAS_ANDROID && A.hasOverlay() ? 'مفعّل' : 'غير مفعّل', act: function () { if (HAS_ANDROID && !A.hasOverlay()) A.openOverlaySettings(); } },
      { label: 'تحديث التطبيق', value: update.available ? 'نسخة جديدة متوفرة!' : 'النسخة ' + nf.format(bn), act: function () { openUpdate(); } }
    ];
  }

  /* ---------- «المباريات»: set only from here (الإعدادات ← المباريات); the score over the screen is drawn natively (MatchLive.java) ---------- */
  var MT_POS = { tl: 'أعلى اليسار', tr: 'أعلى اليمين', tc: 'أعلى الوسط', bl: 'أسفل اليسار', br: 'أسفل اليمين', bc: 'أسفل الوسط' };
  /* the teams to choose from, by league; the key is matched against the English names of the live-score source */
  var MT_GROUPS = [
    ['المنتخبات', [['iraq', 'العراق'], ['saudi arabia', 'السعودية'], ['egypt', 'مصر'], ['morocco', 'المغرب'], ['algeria', 'الجزائر'], ['tunisia', 'تونس'], ['jordan', 'الأردن'], ['qatar', 'قطر'], ['united arab emirates', 'الإمارات'], ['syria', 'سوريا'], ['palestine', 'فلسطين'], ['lebanon', 'لبنان'], ['kuwait', 'الكويت'], ['oman', 'عُمان'], ['bahrain', 'البحرين'], ['iran', 'إيران'], ['argentina', 'الأرجنتين'], ['brazil', 'البرازيل'], ['france', 'فرنسا'], ['spain', 'إسبانيا'], ['germany', 'ألمانيا'], ['england', 'إنجلترا'], ['portugal', 'البرتغال'], ['italy', 'إيطاليا'], ['netherlands', 'هولندا']]],
    ['الدوري العراقي', [['al shorta', 'الشرطة'], ['al zawraa', 'الزوراء'], ['al quwa al jawiya', 'القوة الجوية'], ['al talaba', 'الطلبة'], ['naft al wasat', 'نفط الوسط'], ['al karkh', 'الكرخ'], ['erbil', 'أربيل'], ['duhok', 'دهوك'], ['al najaf', 'النجف'], ['al kahrabaa', 'الكهرباء']]],
    ['الدوري السعودي', [['al hilal', 'الهلال'], ['al nassr', 'النصر'], ['al ittihad', 'الاتحاد'], ['al ahli', 'الأهلي'], ['al shabab', 'الشباب'], ['al qadsiah', 'القادسية'], ['al ettifaq', 'الاتفاق'], ['al taawoun', 'التعاون']]],
    ['الدوري المصري', [['al ahly', 'الأهلي'], ['zamalek', 'الزمالك'], ['pyramids', 'بيراميدز'], ['al masry', 'المصري']]],
    ['الدوري الإنجليزي', [['liverpool', 'ليفربول'], ['manchester city', 'مانشستر سيتي'], ['manchester united', 'مانشستر يونايتد'], ['arsenal', 'آرسنال'], ['chelsea', 'تشيلسي'], ['tottenham', 'توتنهام'], ['newcastle', 'نيوكاسل'], ['aston villa', 'أستون فيلا']]],
    ['الدوري الإسباني', [['real madrid', 'ريال مدريد'], ['barcelona', 'برشلونة'], ['atletico madrid', 'أتلتيكو مدريد'], ['sevilla', 'إشبيلية'], ['real sociedad', 'ريال سوسيداد'], ['villarreal', 'فياريال']]],
    ['الدوري الإيطالي', [['juventus', 'يوفنتوس'], ['inter', 'إنتر'], ['milan', 'ميلان'], ['napoli', 'نابولي'], ['roma', 'روما'], ['lazio', 'لاتسيو']]],
    ['الدوري الألماني والفرنسي', [['bayern', 'بايرن ميونخ'], ['dortmund', 'دورتموند'], ['leverkusen', 'ليفركوزن'], ['paris saint germain', 'باريس سان جيرمان'], ['marseille', 'مرسيليا']]]
  ];
  var MT_TEAMS = []; MT_GROUPS.forEach(function (g) { g[1].forEach(function (t) { MT_TEAMS.push(t); }); });
  function mtCfg() { return settings.mt || {}; }
  function mtPush() { if (HAS_ANDROID && A.matchCfg) try { A.matchCfg(JSON.stringify(mtCfg())); } catch (e) {} }
  /* the same choice in the new interfaces: a shortcut of theirs, or a widget on their screen */
  function mtHomeNv(v) {
    var c = Object.assign({}, settings.nv || {}), id = NV.cur(), xw = Object.assign({}, c.xw || {}), l = NV.scList(NV.cfg()).filter(function (x) { return x !== 'matches'; });
    function isM(x) { return x.t === 'match'; }
    if (v === 'icon') l.splice(1, 0, 'matches');
    if (v !== 'widget') xw[id] = (xw[id] || []).filter(function (x) { return !isM(x); });
    c.scl = l.slice(0, NV.scMax); c.xw = xw; settings.nv = c; saveSettings();
    if (v === 'widget' && !(xw[id] || []).some(isM)) { NXS.close(); NV.addX('match'); toast('حرّك ودجت المباراة لمكانه واضغط OK'); }
  }
  function mtHome(v) {
    if (window.NV && NV.on()) return mtHomeNv(v);
    var l = (settings.topTools && settings.topTools.length ? settings.topTools.slice() : topToolList().slice()).filter(function (x) { return x !== 'matches'; });
    if (v === 'icon') l.unshift('matches');
    settings.topTools = l; saveSettings(); renderTopbar(); nav.refresh();
    if (window.NX && NX.on()) {
      var has = NX.extras().filter(function (x) { return x.t === 'match'; });
      if (v === 'widget' && !has.length) { NXS.close(); NX.addX('match'); toast('حرّك ودجت المباراة لمكانه واضغط OK'); }
      if (v !== 'widget') has.forEach(function (x) { NX.delX(x.id); });
      NX.refresh(true);
    } else if (v === 'widget') toast('في هذه الواجهة تظهر المباريات في صفها');
  }
  function openSettings(cat) { if (window.NXS) NXS.open(cat); }   /* in the new interfaces it opens their own page (nvs.js) */

  // ---------- v26: the sections of «إعدادات الواجهة» (nxs.js draws them) ----------
  var V26_BASE = 134;   /* the first TV build of v26 → «26.0.0»; every build after it adds one: 26.0.1, 26.0.2… */
  function appVersion(bn) {
    if (!bn && HAS_ANDROID && A.versionName) { try { var v = A.versionName(); if (/^26\./.test(v)) return v; } catch (e) {} }
    bn = bn || (HAS_ANDROID ? A.buildNumber() : 0); return '26.0.' + Math.max(0, bn - V26_BASE);
  }
  var OS_NAMES = [['classic', 'الكلاسيكية'], ['tizen', 'سامسونج Tizen'], ['oneui', 'سامسونج One UI'], ['webos', 'إل جي webOS'], ['vidaa', 'هايسنس VIDAA'], ['googletv', 'Google TV'], ['androidtv', 'Android TV'], ['firetv', 'Fire TV'], ['roku', 'Roku'], ['patchwall', 'شاومي PatchWall']];
  var skinSaved = null;
  var skinFolder;
  function previewSkin(id) { if (skinSaved === null) skinSaved = settings.skin || 'classic'; settings.skin = id; applySkin(); }
  function restoreSkin() { if (skinSaved !== null) { settings.skin = skinSaved; skinSaved = null; applySkin(); } }
  function pickRows(test) { return settingsRows().filter(function (r) { return !r.head && test(r.label); }); }
  function onOff(v) { return v ? 'مفعّل' : 'متوقف'; }
  function nxsCats() {
    var nxOn = !!(window.NX && NX.has(settings.skin));
    function homeAll() {
    var r = [{ head: true, label: 'أزرار الاختصار' }], cur = settings.topTools && settings.topTools.length ? settings.topTools.slice() : (nxOn ? ['search', 'msgs', 'wifi', 'power'] : topToolList());
    Object.keys(TOP_TOOLS).forEach(function (id) {
      if (TOP_TOOLS[id][2] && !IS_TV && !PREVIEW) return;
      if (id === 'cast' && !castOk()) return;
      r.push({ label: TOP_TOOLS[id][0], value: cur.indexOf(id) >= 0 ? '✓ ظاهر' : 'مخفي', act: function () {
        var l = settings.topTools && settings.topTools.length ? settings.topTools.slice() : cur.slice(), k = l.indexOf(id);
        if (k >= 0) l.splice(k, 1); else l.push(id); settings.topTools = l; saveSettings(); renderTopbar(); nav.refresh(); if (window.NX) NX.refresh(true);
      } });
    });
    r.push({ head: true, label: 'اسمك وصورتك (أعلى الشاشة)' });
    r.push({ label: 'الاسم في أعلى الشاشة', desc: '', value: ownerName() || 'اسم الواجهة', act: function () { NXS.close(); askText('اكتب الاسم الذي يظهر أعلى الشاشة', ownerName(), function (v) { settings.owner = v; saveSettings(); applySkin(); if (window.NX && NX.on()) NX.refresh(true); try { renderOs(); } catch (e) {} toast(v ? 'أصبح الاسم: ' + v : 'أُعيد اسم الواجهة'); publishState(); }); return false; } });
    r.push({ label: 'صورتك (دائرية، يمين الاسم)', desc: '', value: ownerPic() ? 'صورة مختارة ›' : '›', act: function () { NXS.close(); openPicker('__me'); return false; } });
    if (customIcons.__me) r.push({ label: 'إزالة صورتك', value: '✕', act: function () { delete customIcons.__me; save('customIcons', customIcons); if (window.NX && NX.on()) NX.refresh(true); try { renderOs(); } catch (e) {} toast('أُزيلت الصورة'); } });
    r.push({ head: true, label: 'العناصر' });
    var n = settings.news || {};
    r.push({ label: 'الأخبار', value: onOff(newsOn()), act: function () { settings.news = Object.assign({}, settings.news || {}, { on: !newsOn() }); saveSettings(); refreshNews(true); } });
    r.push({ label: 'مصدر الأخبار', value: { auto: 'تلقائي', arabic: 'بي بي سي عربي', club: 'أخبار فريقك' }[n.src || 'auto'], act: function (k) { settings.news = Object.assign({}, settings.news || {}, { src: cycle(['auto', 'arabic', 'club'], n.src || 'auto', k === 'ArrowRight' ? -1 : 1) }); saveSettings(); refreshNews(true); } });
    r.push({ label: 'نوع الأخبار', desc: '', value: NEWS_CATS[n.cat || 'all'][0], act: function (k) { settings.news = Object.assign({}, settings.news || {}, { cat: cycle(['all', 'general', 'politics', 'sport', 'economy'], n.cat || 'all', k === 'ArrowRight' ? -1 : 1) }); saveSettings(); refreshNews(true); } });
    r.push({ label: 'تبديل الآية والحديث', desc: '', value: 'كل ' + intervalText(+(settings.wisdomSec || 60)), act: function (k) { settings.wisdomSec = cycle([30, 60, 120, 300, 600], +(settings.wisdomSec || 60), k === 'ArrowRight' ? -1 : 1); saveSettings(); renderWisdom(); if (window.NX && NX.on()) NX.refresh(); } });
    r.push({ label: 'إظهار حالة الإنترنت', value: onOff(settings.netLabel !== false), act: function () { settings.netLabel = settings.netLabel === false; saveSettings(); renderNetQuality(); } });
    if (window.NX && NX.on()) {
      r.push({ head: true, label: 'الودجت والتطبيقات (أماكنها)' });
      r.push({ label: 'تعديل أماكن الودجت والتطبيقات', desc: '', value: '›', act: function () { NXS.close(); NX.edit(true); return false; } });
      Object.keys(NX.types).forEach(function (t) { r.push({ label: 'إضافة ودجت: ' + NX.types[t][0], desc: '', value: '＋', act: function () { NXS.close(); NX.addX(t); return false; } }); });
      NX.extras().forEach(function (x) { r.push({ label: 'حذف الودجت المضاف: ' + NX.types[x.t][0], value: '✕', act: function () { NX.delX(x.id); toast('حُذف الودجت'); NXS.refresh && NXS.refresh(); } }); });
      r.push({ label: 'إرجاع أماكن هذه الواجهة', desc: '', value: '↺', act: function () { NX.resetPos(); toast('أُعيدت الأماكن الأصلية'); } });
    } else r.push({ label: 'تعديل أماكن العناصر وأحجامها', desc: '', value: '›', act: function () { NXS.close(); openEdit(); return false; } });
    r.push({ head: true, label: 'الشكل والتفاعل' });
    r.push({ label: 'الحركات', value: onOff(settings.motion !== false), act: function () { settings.motion = settings.motion === false; saveSettings(); } });
    return r.concat(pickRows(function (l) { return /صوت النقر|أيقونات الأعلى|زر المداخل|الوضع الخفيف/.test(l); }));
    }
    /* the rows of «الشاشة الرئيسية» under the listed headings: each part of the screen is its own folder */
    function homePart(heads) { var all = homeAll(), out = [], on = false; all.forEach(function (r) { if (r.head) on = heads.indexOf(r.label) >= 0; if (on) out.push(r); }); return out; }
    return [
      { id: 'skin', t: 'الواجهة', ic: 'tv', sub: 'اختر شكل الشاشة الرئيسية', rows: function () {
        var cur = skinSaved !== null ? skinSaved : (settings.skin || 'classic'), rows = [];
        if (window.NX && Date.now() - (nxsCats.t || 0) > 300000) { nxsCats.t = Date.now(); NX.store.sync(true, function () { setTimeout(function () { if (window.NXS) NXS.redraw(); }, 50); }); }
        /* arrows only move along the list (the screen does not change by itself); OK opens the big picture of the interface with «تطبيق» and «رجوع» */
        function use(id, name, cloud) {
          function done() { skinSaved = null; settings.skin = id; if (window.NX && NX.has(id) && !settings.nxBg) settings.nxBg = 'skin'; saveSettings(); toast('أصبحت الواجهة: ' + name); publishState(); if (window.NXS && NXS.isOpen()) NXS.redraw(); }
          if (!cloud) return done();
          toast('جارٍ تنزيل «' + name + '»…');
          NX.store.get(id, function (ok) { if (!ok) return toast('تعذّر التنزيل، تأكد من الإنترنت'); done(); });
        }
        function add(id, name, desc, cloud) {
          var pic = !!(window.NX && (cloud || NX.has(id))), nw = !!(window.NX && cloud && NX.store.fresh(id));
          rows.push({ label: name, desc: desc, value: cur === id ? '✓ المختارة' : nw ? '✦ جديد · ☁ تنزيل' : (cloud ? '☁ تنزيل' : ''), img: pic ? NX.store.pv(id) : '', focus: function () {},
            act: function (k) {
              if (k !== 'ok') return; if (!pic) return use(id, name, false);
              if (nw) NX.store.see(id);
              var en = NX.store.entry(id), v = (NX.vars && NX.vars[id]) || {}, kind = en ? en.k : ''; if (!kind) NX.list.forEach(function (x) { if (x[0] === id) kind = x[3]; });
              var fl = ''; for (var f in inF) if (inF[f].indexOf(kind) >= 0) fl = (FOLD.filter(function (z) { return z[0] === f; })[0] || [])[1] || '';
              var meta = [['القسم', fl || '—'], ['المصدر', cloud ? 'مكتبة أونلاين' : 'مدمجة بالتطبيق'], ['الحجم', en && en.sz ? Math.max(1, Math.round(en.sz / 1024)) + ' كيلوبايت' : (cloud ? '—' : 'جاهزة')], ['الخلفية', v.dark || (en && en.dark) ? 'داكنة' : 'فاتحة']];
              if (cloud && NX.store.installed().indexOf(id) >= 0) meta[1][1] = 'منزّلة · تُحدَّث تلقائياً';
              NXS.sheet({ title: name, desc: desc, imgs: NX.store.pvAll(id), meta: meta, sw: [(en && en.bg) || v.bg, (en && en.acc) || v.acc].filter(Boolean), yes: cloud ? 'تنزيل وتطبيق' : 'تطبيق', go: function () { use(id, name, cloud); } });
            } }); }
        var FOLD = [['nv', 'الواجهات الجديدة', 'زمردي، أزرق ليلي، ورقي، سينمائي، لافندر · كل وحدة بإعداداتها الخاصة'], ['pro', 'الواجهات الاحترافية', 'تصاميم جديدة بقائمة الأقسام والمتابعة والجديد'], ['f56', 'شاشة ٥٦', 'الواجهة الافتراضية وعشر واجهات معها'], ['rel', 'الواجهات الدينية', 'العتبات المقدسة والمحراب والمصحف والمسبحة وغيرها'], ['gen', 'واجهات عامة', 'خمس عشرة واجهة بأفكار مختلفة'], ['spo', 'الرياضة', 'الأندية واللاعبون بشعاراتهم وصورهم'], ['nat', 'الطبيعة', 'ألوان مريحة للعين'], ['nit', 'الليلية', 'ألوان داكنة هادئة'], ['os', 'الكلاسيكية وواجهات الشركات', 'الشكل الأصلي وشكل الشاشات المعروفة']];
        var inF = { pro: ['pro'], f56: ['new'], rel: ['faith', 'f2', 'f3'], gen: ['n2'], spo: ['c3', 'p3'], nat: ['n3'], nit: ['t3'] };
        /* folders the site declares in skins/index.json (folders:[{id,n,d,k:[kinds]}]) and a catch-all, so a new kind of interface shows up without an app update */
        (NX.store.folders || []).forEach(function (f) { if (f && f.id && !inF[f.id]) { FOLD.splice(1, 0, [f.id, f.n || f.id, f.d || '']); inF[f.id] = f.k && f.k.length ? f.k : [f.id]; } });
        var kAll = []; for (var fk in inF) kAll = kAll.concat(inF[fk]);
        var etc = []; NX.store.remote().forEach(function (x) { if (kAll.indexOf(x.k) < 0 && etc.indexOf(x.k) < 0) etc.push(x.k); });
        if (etc.length) { FOLD.splice(FOLD.length - 1, 0, ['etc', 'واجهات إضافية', 'نزلت على الموقع بعد هذا الإصدار']); inF.etc = etc; }
        var fresh = NX.store.remote().filter(function (x) { return NX.store.fresh(x.id); });
        function folderOf(id) { if (window.NV && NV.has(id)) return 'nv'; if (OS_NAMES.some(function (x) { return x[0] === id; })) return 'os'; var kk = ''; NX.list.forEach(function (x) { if (x[0] === id) kk = x[3]; }); var ce = NX.store.entry(id); if (ce) kk = ce.k; for (var f in inF) if (inF[f].indexOf(kk) >= 0) return f; return 'f56'; }
        function inFolder(f) { if (f === 'nv') return window.NV ? NV.order.map(function (id) { return [id, NV.name(id), 'الواجهات الجديدة · إعداداتها خاصة بيها', 'nv', 0]; }) : []; var l = NX.list.filter(function (x) { return inF[f] && inF[f].indexOf(x[3]) >= 0; }); NX.store.remote().forEach(function (x) { if (inF[f] && inF[f].indexOf(x.k) >= 0) l.push([x.id, x.n, x.d, x.k, 1]); }); return l; }
        if (skinFolder === undefined) skinFolder = folderOf(cur);
        if (skinFolder === 'new' && !fresh.length) skinFolder = null;
        if (!skinFolder) {
          if (fresh.length) rows.push({ label: '✦ جديد بالمتجر', desc: nf.format(fresh.length) + ' واجهة جديدة', value: '›', act: function () { skinFolder = 'new'; if (window.NXS) NXS.setRow(1); } });
          FOLD.forEach(function (f) { var n = f[0] === 'os' ? OS_NAMES.length : inFolder(f[0]).length; rows.push({ label: f[1], desc: f[2] + ' · ' + nf.format(n) + ' واجهة', value: folderOf(cur) === f[0] ? '● يضم المختارة ›' : '›', act: function () { skinFolder = f[0]; if (window.NXS) NXS.setRow(1); } }); });
        } else {
          var fm = skinFolder === 'new' ? ['new', 'جديد بالمتجر'] : FOLD.filter(function (f) { return f[0] === skinFolder; })[0] || FOLD[0];
          rows.push({ label: '‹ كل المجلدات', desc: fm[1], value: '', act: function () { skinFolder = null; if (window.NXS) NXS.setRow(0); } });
          if (skinFolder === 'os') OS_NAMES.forEach(function (x) { add(x[0], x[1], x[0] === 'classic' ? 'الشكل الأصلي لمدير الشاشات' : 'ترتيب شاشة الشركة نفسه بالعربية'); });
          else if (skinFolder === 'new') fresh.forEach(function (x) { add(x.id, x.n, x.d, 1); });
          else inFolder(skinFolder).forEach(function (x) { add(x[0], x[1], x[2], x[4]); });
        }
        return rows;
      }, leave: function () { restoreSkin(); skinFolder = undefined; } },
      { id: 'bg', t: 'الخلفية', ic: 'pic', sub: 'رسم الواجهة أو صورك', rows: function () {
        var r = [];
        if (window.NX && NX.has(settings.skin)) r.push({ label: 'نوع الخلفية', desc: '', value: settings.nxBg === 'photo' ? 'الصور' : 'رسم الواجهة',
          act: function () { settings.nxBg = settings.nxBg === 'photo' ? 'skin' : 'photo'; saveSettings(); buildBgList(); bgCur = ''; showBg(); } });
        r.push({ label: 'اختيار صورة الخلفية', desc: '', value: '›', act: function () { NXS.close(); openPicker(); return false; } });
        r.push({ label: 'الصورة التالية', value: '↻', act: function () { nextBg(); } });
        r = r.concat(pickRows(function (l) { return /مصادر الخلفيات/.test(l); }));
        r.push({ label: 'لون السماء والمطر حسب الوقت والطقس', value: onOff(settings.liveTint !== false), act: function () { settings.liveTint = settings.liveTint === false; saveSettings(); applyTimeTint(); } });
        return r;
      } },
      { id: 'apps', t: 'شريط التطبيقات', ic: 'grid', sub: 'OK للإخفاء والإظهار · ← → لتغيير المكان', rows: function () {
        var r = [];
        r.push({ label: 'شكل أيقونات التطبيقات', desc: '', value: settings.iconMode === 'app' ? 'أيقونة التطبيق نفسه' : 'رسمة الواجهة',
          act: function () { settings.iconMode = settings.iconMode === 'app' ? 'skin' : 'app'; saveSettings(); renderApps(); if (window.NX && NX.on()) NX.refresh(true); } });
        r.push({ label: 'جهة التطبيقات', desc: '', value: { '': 'تلقائي', right: 'من اليمين', left: 'من اليسار' }[settings.appAlign || ''],
          act: function (k) { settings.appAlign = cycle(['', 'right', 'left'], settings.appAlign || '', k === 'ArrowRight' ? -1 : 1); saveSettings(); applySkin(); if (window.NX && NX.on()) NX.refresh(true); } });
        if (!(window.NX && NX.on())) r.push({ label: 'تعديل أماكن العناصر وأحجامها', desc: '', value: '›', act: function () { NXS.close(); openEdit(); return false; } });
        if (window.NX && NX.on()) r.push({ label: 'تغيير أماكن التطبيقات على الشاشة نفسها', desc: '', value: '›', act: function () { NXS.close(); NX.edit(true); return false; } });
        r.push({ head: true, label: 'الترتيب والإظهار' });
        apps.forEach(function (a, i) {
          r.push({ label: appName(a), value: hidden.indexOf(a.pkg) >= 0 ? 'مخفي' : 'ظاهر', sw: hidden.indexOf(a.pkg) < 0, mv: 1, ico: customIcons[a.pkg] || a.icon, act: function (k) {
            if (k === 'ok') { var x = hidden.indexOf(a.pkg); if (x >= 0) hidden.splice(x, 1); else hidden.push(a.pkg); save('appHidden', hidden); renderApps(); return; }
            var j = apps.indexOf(a), t = j + (k === 'ArrowRight' ? -1 : 1); if (t < 0 || t >= apps.length) return;
            apps.splice(j, 1); apps.splice(t, 0, a); saveOrder(); renderApps(); NXS.moveRow(k === 'ArrowRight' ? -1 : 1);
          } });
        });
        r.push({ head: true, label: 'أدوات' });
        r.push({ label: 'إظهار كل التطبيقات', value: '', act: function () { hidden = []; save('appHidden', hidden); renderApps(); toast('أصبحت كل التطبيقات ظاهرة'); } });
        r.push({ label: 'إرجاع الترتيب الأصلي', value: '', act: function () { order = null; save('appOrder', null); apps = sortApps(apps); renderApps(); toast('أُعيد الترتيب الأصلي'); } });
        r.push({ head: true, label: 'تغيير أيقونة تطبيق (صورة خاصة)' });
        apps.forEach(function (a) { r.push({ label: appName(a), value: customIcons[a.pkg] ? 'صورة خاصة' : 'أيقونة الواجهة', ico: customIcons[a.pkg] || a.icon, act: function () { NXS.close(); openPicker(a.pkg); return false; } }); });
        return r;
      } },
      { id: 'widgets', t: 'الويدجت', ic: 'sliders', sub: 'العناصر بالشاشة الرئيسية وأماكنها وإضافتها', rows: function () { return homePart(['العناصر', 'الودجت والتطبيقات (أماكنها)']); } },
      { id: 'toolbar', t: 'شريط الأدوات', ic: 'grid', sub: 'أزرار الأعلى وشكلها واسمك وصورتك', rows: function () { return homePart(['أزرار الاختصار', 'اسمك وصورتك (أعلى الشاشة)']).concat([{ head: true, label: 'شكل الشريط' }]).concat(pickRows(function (l) { return /أيقونات الأعلى|زر المداخل/.test(l); })); } },
      { id: 'look', t: 'الشكل والحركة', ic: 'star', sub: 'الحركات وصوت النقر والوضع الخفيف', rows: function () { return [{ head: true, label: 'الشكل والتفاعل' }].concat(homePart(['الشكل والتفاعل']).filter(function (r) { return !r.head && !/أيقونات الأعلى|زر المداخل/.test(r.label); })); } },
      { id: 'matches', t: 'المباريات', ic: 'ball', sub: 'المواعيد والفرق والنتيجة', rows: function () {
        var M = mtCfg(), r = [];
        var set = function (o) { settings.mt = Object.assign({}, mtCfg(), o); saveSettings(); mtPush(); };
        r.push({ head: true, label: 'في الشاشة الرئيسية' });
        r.push({ label: 'المباريات في الشاشة الرئيسية', desc: '', value: { icon: 'أيقونة', widget: 'ودجت', off: 'مخفية' }[M.home || 'off'], act: function (k) {
          var v = cycle(['off', 'icon', 'widget'], M.home || 'off', k === 'ArrowRight' ? -1 : 1); set({ home: v }); mtHome(v);
        } });
        r.push({ label: 'فتح جدول المباريات', desc: '', value: '›', act: function () { NXS.close(); if (window.Matches) window.Matches.open(); return false; } });
        r.push({ head: true, label: 'النتيجة على الشاشة أثناء المباراة' });
        r.push({ label: 'إظهار النتيجة فوق كل شيء', desc: '', value: onOff(M.on), act: function () { set({ on: !M.on }); } });
        r.push({ label: 'شكل العرض', desc: '', value: M.mode === 'icon' ? 'أيقونة صغيرة' : 'تفاصيل', act: function () { set({ mode: M.mode === 'icon' ? 'details' : 'icon' }); } });
        r.push({ label: 'مكان الظهور', value: MT_POS[M.pos || 'tl'], act: function (k) { set({ pos: cycle(Object.keys(MT_POS), M.pos || 'tl', k === 'ArrowRight' ? -1 : 1) }); } });
        r.push({ label: 'الشكل', value: { pill: 'كبسولة', card: 'بطاقة', flat: 'شريط مسطح' }[M.shape || 'pill'], act: function (k) { set({ shape: cycle(['pill', 'card', 'flat'], M.shape || 'pill', k === 'ArrowRight' ? -1 : 1) }); } });
        r.push({ label: 'الخط', value: { bold: 'عريض', normal: 'عادي', light: 'رفيع' }[M.font || 'bold'], act: function (k) { set({ font: cycle(['bold', 'normal', 'light'], M.font || 'bold', k === 'ArrowRight' ? -1 : 1) }); } });
        r.push({ label: 'أسماء الفرق', value: M.lang === 'en' ? 'English' : 'عربي', act: function () { set({ lang: M.lang === 'en' ? 'ar' : 'en' }); } });
        r.push({ label: 'عرض التنبيهات', desc: '', value: { bar: 'شريط', ticker: 'يتحرك', icon: 'أيقونة صغيرة' }[M.alert || 'bar'], act: function (k) { set({ alert: cycle(['bar', 'ticker', 'icon'], M.alert || 'bar', k === 'ArrowRight' ? -1 : 1) }); } });
        var al = M.al || {};
        [['goal', 'الأهداف وضربات الجزاء', true], ['card', 'الإنذارات والطرد', true], ['var', 'الفار', true], ['per', 'نهاية الشوط والوقت الضائع', true], ['sub', 'التبديلات', false]].forEach(function (a) {
          var on = al[a[0]] === undefined ? a[2] : al[a[0]];
          r.push({ label: 'تنبيه: ' + a[1], value: onOff(on), act: function () { var x = Object.assign({}, mtCfg().al || {}); x[a[0]] = !on; set({ al: x }); } });
        });
        r.push({ label: 'تجربة الشكل الآن', desc: '', value: '›', act: function () { mtPush(); if (HAS_ANDROID && A.matchDemo) A.matchDemo(); else toast('تعمل التجربة على الشاشة نفسها فقط'); } });
        var chosen = M.teams || [];
        r.push({ head: true, label: 'فرقك · تظهر النتيجة لمبارياتها فقط' + (chosen.length ? ' (' + chosen.length + ')' : '') });
        MT_GROUPS.forEach(function (g) {
          r.push({ head: true, label: g[0] });
          g[1].forEach(function (t) {
            var on = (mtCfg().teams || []).indexOf(t[0]) >= 0;
            r.push({ label: t[1], value: on ? '✓ مختار' : '', sw: on, act: function () { var x = (mtCfg().teams || []).slice(), i = x.indexOf(t[0]); if (i >= 0) x.splice(i, 1); else x.push(t[0]); set({ teams: x }); } });
          });
        });
        r.push({ label: 'فريق آخر (اكتب اسمه بالإنجليزية)', value: '＋', act: function () { NXS.close(); askText('اكتب اسم الفريق بالإنجليزية مثل Al Zawraa', '', function (v) { v = String(v || '').trim().toLowerCase(); if (!v) return; var x = (mtCfg().teams || []).slice(); if (x.indexOf(v) < 0) x.push(v); set({ teams: x }); toast('أُضيف: ' + v); }); return false; } });
        (M.teams || []).filter(function (t) { return !MT_TEAMS.some(function (x) { return x[0] === t; }); }).forEach(function (t) {
          r.push({ label: t, value: '✕ إزالة', act: function () { set({ teams: (mtCfg().teams || []).filter(function (x) { return x !== t; }) }); } });
        });
        return r;
      } },
      { id: 'adhan', t: 'الأذان والصلاة', ic: 'mosque', sub: 'التنبيه والصوت والمدينة والتاريخ الهجري', rows: function () {
        return pickRows(function (l) { return /الأذان|التاريخ الهجري|مدينة/.test(l) && !/الظهور فوق/.test(l); });
      } },
      { id: 'sport', t: 'الرياضة والأخبار', ic: 'ball', sub: 'شريط النتائج والتنبيهات', rows: function () {
        var r = pickRows(function (l) { return /الشريط|شريط|أخبار رياضية|تنبيهات المباريات/.test(l); });
        r.push({ head: true, label: 'حركة الشريط وشكله' });
        r.push({ label: 'حركة الشريط', value: settings.tickerMode === 'pages' ? 'صفحات متبدّلة' : 'متحرك باستمرار', act: function () { settings.tickerMode = settings.tickerMode === 'pages' ? 'scroll' : 'pages'; saveSettings(); tk.sig = ''; renderTicker(); } });
        r.push({ label: 'سرعة الشريط', value: { 70: 'بطيء', 110: 'عادي', 160: 'سريع' }[+(settings.tickerSpeed || 110)] || 'عادي', act: function (k) { settings.tickerSpeed = cycle([70, 110, 160], +(settings.tickerSpeed || 110), k === 'ArrowRight' ? -1 : 1); saveSettings(); tk.sig = ''; renderTicker(); } });
        r.push({ label: 'شكل الشريط', value: settings.tickerLook === 'plain' ? 'الأصلي (أحمر وأسود)' : 'نفس ألوان الواجهة', act: function () { settings.tickerLook = settings.tickerLook === 'plain' ? '' : 'plain'; saveSettings(); tk.sig = ''; renderTicker(); } });
        return r;
      } },
      { id: 'quran', t: 'القرآن الكريم', ic: 'book', sub: 'القارئ والتشغيل', rows: function () {
        return [{ label: 'فتح القرآن الكريم', value: '›', act: function () { NXS.close(); openQuran(); return false; } }, { label: 'فتح الأدعية والزيارات', value: '›', act: function () { NXS.close(); openDuas(); return false; } }].concat(pickRows(function (l) { return /القرآن|السورة التالية/.test(l); }));
      } },
      { id: 'saver', t: 'شاشة التوقف', ic: 'moon', sub: 'متى تعمل', rows: function () {
        var r = [{ label: 'شاشة التوقف', value: onOff(settings.saverOn !== false), act: function () { settings.saverOn = settings.saverOn === false; saveSettings(); renderTopbar(); } }];
        r = r.concat(pickRows(function (l) { return /شاشة التوقف/.test(l); }));
        r.push({ label: 'تشغيل شاشة التوقف الآن', value: '›', act: function () { NXS.close(); startSaver(); return false; } });
        return r;
      } },
      { id: 'family', t: 'العائلة والأطفال', ic: 'kid', sub: 'وضع الأطفال والقفل ووقت المشاهدة', rows: function () {
        return [{ label: 'وضع الأطفال', value: onOff(kids.on), act: function () { NXS.close(); toggleKids(); return false; } }].concat(pickRows(function (l) { return /رمز القفل|وقت المشاهدة|تطبيقات الأطفال/.test(l); })
          .map(function (r) { if (/تطبيقات الأطفال/.test(r.label)) r.act = function () { if (window.NV && NV.on()) { openKidsApps(); return false; } NXS.close(); if (window.NX && NX.on()) { settings.skin = 'classic'; skinSaved = null; } setMode('kidsel'); return false; }; return r; }));
      } },
      { id: 'extras', t: 'المميزات', ic: 'star', sub: 'مميزات إضافية', rows: function () {
        function go(label, fn, desc) { return { label: label, desc: desc, value: '›', act: function () { NXS.close(); fn(); return false; } }; }
        return [go('البحث', openSearch, ''), go('ماذا أشاهد الليلة؟', openWiz, ''),
          go('قصة شهري', openRecap, 'ما شاهدته هذا الشهر'), go('مشاهدة جماعية', openParty, ''), go('الملفات الشخصية للعائلة', function () { openProfiles(false); }, ''),
          go('تحديث كل شيء', function () { toast('جارٍ التحديث…'); loadApps(true); refreshMatches(true); refreshWeather(true); refreshNews(true); loadMine(); buildBgList(); showBg(); refreshDaily(); }, '')];
      } },
      { id: 'mobile', t: 'الهاتف', ic: 'cast', sub: 'الربط والتحكم من الهاتف', rows: function () { return pickRows(function (l) { return /موبايل|ربط هاتف|المتصفح/.test(l); }); } },
      { id: 'health', t: 'صحة الجهاز', ic: 'pulse', sub: 'حالة الجهاز الآن', rows: function () { return hwRows(); } },
      { id: 'system', t: 'النظام وحول', ic: 'gear', sub: 'الإصدار والتحديث والأذونات', rows: function () {
        var r = [{ label: 'الإصدار', value: appVersion(), act: function () {} }];
        r = r.concat(pickRows(function (l) { return /الظهور فوق|تحديث التطبيق/.test(l); }).map(function (x) { if (/تحديث التطبيق/.test(x.label)) x.value = update.available ? 'إصدار جديد متوفر!' : appVersion(); return x; }));
        r.push({ label: 'شاشة «مدير الشاشات» عند التشغيل', desc: 'الاسم اللي يظهر ببداية التشغيل أو بعد زر الهوم', value: onOff(!settings.bootOff), act: function () { settings.bootOff = !settings.bootOff; saveSettings(); toast(settings.bootOff ? 'لن تظهر شاشة «مدير الشاشات» بعد الآن' : 'ستظهر شاشة «مدير الشاشات» عند التشغيل'); } });
        r.push({ label: 'التحديث الليلي', value: onOff(settings.nightUpd !== false), act: function () { settings.nightUpd = settings.nightUpd === false; saveSettings(); } });
        if (settings.nightUpd !== false) {
          r.push({ label: 'يبدأ الساعة', value: hourName(nuFrom()), act: function (k) { settings.nuFrom = (nuFrom() + (k === 'ArrowRight' ? -1 : 1) + 24) % 24; saveSettings(); } });
          r.push({ label: 'ينتهي الساعة', value: hourName(nuTo()), act: function (k) { settings.nuTo = (nuTo() + (k === 'ArrowRight' ? -1 : 1) + 24) % 24; saveSettings(); } });
        }
        r.push({ label: 'إعدادات الجهاز', value: '›', act: function () { if (HAS_ANDROID) A.openSettings(); } });
        var hi = {}; try { hi = HAS_ANDROID && A.homeInfo ? JSON.parse(A.homeInfo()) : {}; } catch (e) {}
        r.push({ head: true, label: 'الواجهة الرسمية (بدون تضارب مع واجهة الجهاز)' });
        r.push({ label: 'حالة الواجهة الرسمية', desc: hi.mine ? 'مدير الشاشات هي واجهة الجهاز' + (hi.others && hi.others.length ? ' · واجهة الجهاز الأصلية ما زالت موجودة' : ' · لا توجد واجهة أخرى') : 'زر الهوم يفتح واجهة أخرى · OK لاختيار مدير الشاشات',
          value: hi.mine && !(hi.others && hi.others.length) ? '✓ رسمية' : '›', act: function () { if (HAS_ANDROID && A.openHomeSettings) A.openHomeSettings(); return false; } });
        r.push({ label: 'زر الهوم يعود إلى هذه الواجهة دائماً', desc: hi.guard ? 'يعمل عبر خدمة «Clean TV Power»' : 'يتطلب تفعيل خدمة «Clean TV Power» من إمكانية الوصول', value: hi.guard && hi.guardOn !== false ? '✓ مفعّل' : 'متوقف',
          act: function () { if (!hi.guard) { if (HAS_ANDROID) A.openAccessibility(); toast('فعّل «Clean TV Power» ثم عُد', 5000); return false; } if (HAS_ANDROID && A.setPref) A.setPref('homeGuard', hi.guardOn === false ? '1' : '0'); } });
        r.push({ label: 'إلغاء واجهة الجهاز الأصلية نهائياً', desc: 'من تطبيق «مدير الشاشة» في الهاتف ← التحديثات ← «اجعلها الواجهة الرسمية»', value: 'ℹ', act: function () { toast('افتح «مدير الشاشة» في الهاتف ← التحديثات ← اجعلها الواجهة الرسمية', 7000); return false; } });
        return r;
      } }
    ];
  }


  // ---------- «صحة الجهاز»: storage, memory, Wi-Fi, uptime, the biggest apps, a speed test; a home widget and a settings section ----------
  var hw = { i: {}, apps: null, sp: load('hwSpeed', null), live: -1, t: 0 };
  function hwRead() {
    if (!HAS_ANDROID || !A.health) { hw.i = { stTotal: 64e9, stFree: 23e9, ramTotal: 4e9, ramFree: 2e9, wifi: { on: true, rssi: -58, level: 3 }, up: 273600000 }; return hw.i; }
    try { hw.i = JSON.parse(A.health()) || {}; } catch (e) { hw.i = {}; }
    hw.t = Date.now(); return hw.i;
  }
  function hwPct(free, total) { return total > 0 ? Math.max(0, Math.min(100, Math.round((1 - free / total) * 100))) : 0; }
  function hwSize(b) { if (!(b > 0)) return '—'; var g = b / 1073741824; return g >= 1 ? nf.format(g >= 10 ? Math.round(g) : Math.round(g * 10) / 10) + ' غ.ب' : nf.format(Math.max(1, Math.round(b / 1048576))) + ' م.ب'; }
  function arCount(n, one, two, few, many) { return n === 1 ? one : n === 2 ? two : nf.format(n) + ' ' + (n >= 3 && n <= 10 ? few : many); }
  function hwUp(ms) {
    var h = Math.floor((ms || 0) / 3600000), d = Math.floor(h / 24); h %= 24;
    if (!d && !h) return 'أقل من ساعة';
    return (d ? arCount(d, 'يوم واحد', 'يومان', 'أيام', 'يوماً') : '') + (d && h ? ' و' : '') + (h ? arCount(h, 'ساعة', 'ساعتان', 'ساعات', 'ساعة') : '');
  }
  function hwWifi(w) {
    w = w || {};
    if (w.eth) return ['سلكي', 4];
    if (!w.on || w.level == null) return [w.net ? 'متصل' : 'غير متصل', 0];
    return [['ضعيفة', 'ضعيفة', 'متوسطة', 'جيدة', 'ممتازة'][w.level] || 'جيدة', w.level];
  }
  function hwState() {
    var i = hw.i, st = hwPct(i.stFree, i.stTotal), ram = hwPct(i.ramFree, i.ramTotal);
    if (st >= 92 || i.ramLow) return ['تحتاج انتباهاً', 'bad'];
    if (st >= 80 || ram >= 85) return ['جيدة', 'mid'];
    return ['ممتازة', 'ok'];
  }
  function hwAgo(t) { var m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'الآن' : m < 60 ? 'قبل ' + arCount(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة') : m < 1440 ? 'قبل ' + arCount(Math.round(m / 60), 'ساعة', 'ساعتين', 'ساعات', 'ساعة') : 'قبل ' + arCount(Math.round(m / 1440), 'يوم', 'يومين', 'أيام', 'يوماً'); }
  function hwRing(p, col) { var c = 2 * Math.PI * 24; return '<svg width="58" height="58" viewBox="0 0 58 58"><circle cx="29" cy="29" r="24" stroke="rgba(127,127,127,.25)" stroke-width="6" fill="none"/><circle cx="29" cy="29" r="24" stroke="' + col + '" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - p / 100)).toFixed(1) + '" transform="rotate(-90 29 29)"/></svg><b>' + nf.format(p) + '٪</b>'; }
  /* the widget's body (drawn by the interface engine, any interface) */
  window.__hwBody = function (ic) {
    var i = hw.t ? hw.i : hwRead(), st = hwPct(i.stFree, i.stTotal), ram = hwPct(i.ramFree, i.ramTotal), w = hwWifi(i.wifi), s = hwState(), bars = '';
    for (var k = 1; k <= 4; k++) bars += '<i style="height:' + (k * 25) + '%"' + (k > w[1] ? ' class="o"' : '') + '></i>';
    var sp = hw.live >= 0 ? hw.live : hw.sp ? hw.sp.m : -1;
    return '<h5>' + ic('pulse', 22, 1.8) + ' صحة الجهاز <em class="hw-s ' + s[1] + '">' + s[0] + '</em></h5><div class="hw-g">' +
      '<div class="hw-c"><div class="hw-r">' + hwRing(st, st >= 90 ? '#ef4444' : 'var(--s-acc)') + '</div><div><small>التخزين</small><strong>' + hwSize(i.stFree) + ' متاح</strong></div></div>' +
      '<div class="hw-c"><div class="hw-r">' + hwRing(ram, ram >= 90 ? '#ef4444' : '#34d399') + '</div><div><small>الذاكرة</small><strong>' + hwSize(i.ramFree) + ' متاح</strong></div></div>' +
      '<div class="hw-c"><div class="hw-b">' + bars + '</div><div><small>الشبكة</small><strong>' + w[0] + '</strong></div></div>' +
      '<div class="hw-c"><div class="hw-sp">' + (sp >= 0 ? nf.format(Math.round(sp)) : '—') + '<em>Mbps</em></div><div><small>سرعة الإنترنت</small><strong>' + (hw.live >= 0 ? 'جارٍ الفحص' : hw.sp ? hwAgo(hw.sp.t) : 'لم يُفحص') + '</strong></div></div></div>';
  };
  function hwPaint() {
    var els = document.querySelectorAll('#nx .nx-x[data-t="health"]');
    if (!els.length) return;
    hwRead();
    for (var k = 0; k < els.length; k++) els[k].innerHTML = window.__hwBody(function (n, sz) { return '<svg class="g" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l2.5-6 4 12 2.5-6H21"/></svg>'; });
  }
  setInterval(function () { if (layer === 'main' && document.visibilityState !== 'hidden') hwPaint(); }, 30000);
  /* the widget on every interface while the option is on (default): one per interface, in the corner, movable like any widget */
  function ensureHealthW(id) {
    var X = settings.nxExtra || {}, l = (X[id] || []).slice(), has = l.some(function (x) { return x.t === 'health'; });
    /* the home widget was removed: any saved one is dropped, and none is added */
    if (has) { X[id] = l.filter(function (x) { return x.t !== 'health'; }); settings.nxExtra = X; save('settings', settings); }
  }
  /* a new health widget goes where it covers the least of the interface (each interface has its own layout) */
  function hwPlace() {
    var pl = hw.place; hw.place = null; if (!pl) return;
    var nx = $('nx'), me = nx && nx.querySelector('.nx-x[data-x="' + pl.id + '"]');
    if (!nx || !me) return;
    var R = nx.getBoundingClientRect(), k = R.width / 1920 || 1, w = me.offsetWidth || 540, hgt = me.offsetHeight || 300, best = null;
    var others = [].slice.call(nx.querySelectorAll('.nxi, .side, header, .pn')).filter(function (e) { return e !== me && !me.contains(e) && !e.contains(me); }).map(function (e) {
      var r = e.getBoundingClientRect(); return [(r.left - R.left) / k, (r.top - R.top) / k, (r.right - R.left) / k, (r.bottom - R.top) / k];
    }).filter(function (r) { return r[2] - r[0] > 4 && r[3] - r[1] > 4 && r[2] - r[0] < 1900; });
    for (var y = 40; y + hgt <= 1060; y += 30) for (var x = 40; x + w <= 1880; x += 40) {
      var o = 0; for (var i = 0; i < others.length; i++) { var r = others[i], ox = Math.min(x + w, r[2]) - Math.max(x, r[0]), oy = Math.min(y + hgt, r[3]) - Math.max(y, r[1]); if (ox > 0 && oy > 0) o += ox * oy; }
      if (!best || o < best[2] - 1) best = [x, y, o];
    }
    if (!best) return;
    var X = settings.nxExtra || {}; (X[pl.skin] || []).forEach(function (e) { if (e.id === pl.id) { e.x = best[0]; e.y = best[1]; } });
    settings.nxExtra = X; save('settings', settings); if (window.NX) NX.refresh(true);
  }
  function hwSpeed() {
    if (!HAS_ANDROID) return toast('فحص السرعة يعمل على الشاشة فقط');
    if (!A.speedTest || hw.live >= 0) return;
    hw.live = 0; hw.err = false; hw.src = 'Fast.com'; A.speedTest(); hwPaint(); if (inSet()) NXS.redraw();
  }
  window.onSpeedSrc = function (n) { hw.src = n; if (inSet()) NXS.redraw(); };
  window.onSpeed = function (m, done) {
    if (!done) { hw.live = m; hwPaint(); if (inSet()) NXS.redraw(); return; }
    hw.live = -1;
    if (m > 0) { hw.sp = { m: m, t: Date.now(), src: hw.src || 'Fast.com' }; hw.err = false; save('hwSpeed', hw.sp); }
    else hw.err = true;
    hwPaint(); if (inSet()) NXS.redraw();
  };
  function hwBoost() {
    if (!HAS_ANDROID || !A.memClean) return;
    toast('جارٍ تسريع الجهاز…');
    setTimeout(function () { var n = A.memClean(); toast(n < 0 ? 'تعذّر تسريع الجهاز' : n > 0 ? 'تم التسريع · تحرّر ' + nf.format(n) + ' م.ب من الذاكرة' : 'تم إغلاق التطبيقات العاملة في الخلفية'); hwPaint(); if (inSet()) NXS.redraw(); }, 300);
  }
  function hwApps() { if (hw.apps === null && HAS_ANDROID && A.bigApps) { try { hw.apps = JSON.parse(A.bigApps(8)) || []; } catch (e) { hw.apps = []; } } return hw.apps || []; }
  /* alerts: storage or memory almost full, at most once every twelve hours each */
  function hwAlert() {
    if (PREVIEW || !HAS_ANDROID || settings.hwAlerts === false) return;
    var i = hwRead(), st = hwPct(i.stFree, i.stTotal), seen = load('hwAlerted', {}) || {}, now = Date.now();
    if (st >= 92 && now - (seen.st || 0) > 12 * 3600000) { seen.st = now; save('hwAlerted', seen); toast('التخزين شبه ممتلئ · المتاح ' + hwSize(i.stFree) + ' · افتح «صحة الجهاز» من الإعدادات', 9000); }
    else if (i.ramLow && now - (seen.ram || 0) > 12 * 3600000) { seen.ram = now; save('hwAlerted', seen); toast('الذاكرة شبه ممتلئة · «تسريع الجهاز» من الإعدادات يحرّرها', 9000); }
  }
  setInterval(function () { if (layer === 'main') hwAlert(); }, 15 * 60000);
  setTimeout(hwAlert, 90000);
  function hwRows() {
    var i = hwRead(), st = hwPct(i.stFree, i.stTotal), ram = hwPct(i.ramFree, i.ramTotal), w = hwWifi(i.wifi), r = [];
    function k(lbl, big, small, p, col) { return '<div class="hw-k"><small>' + lbl + '</small><b>' + big + ' <em>' + small + '</em></b>' + (p != null ? '<div class="hw-pb"><i style="width:' + p + '%;background:' + col + '"></i></div>' : '') + '</div>'; }
    r.push({ head: true, label: '', card: '<div class="hw-top">' +
      k('التخزين', nf.format(st) + '٪', 'مستخدم من ' + hwSize(i.stTotal), st, st >= 90 ? '#ef4444' : 'var(--s-acc)') +
      k('الذاكرة', nf.format(ram) + '٪', 'مستخدمة من ' + hwSize(i.ramTotal), ram, ram >= 90 ? '#ef4444' : '#34d399') +
      k('الشبكة', w[0], i.wifi && i.wifi.rssi ? '<bdi dir=ltr>' + i.wifi.rssi + ' dBm</bdi>' : '', w[1] * 25, '#60a5fa') +
      k('مدة التشغيل', hwUp(i.up), '', null) + '</div>' });
    var run = hw.live >= 0, mb = run ? hw.live : hw.sp ? hw.sp.m : 0, pc = Math.min(1, Math.sqrt(mb / 500)),
        note = run ? 'جارٍ الفحص عبر ' + (hw.src || 'Fast.com') : hw.err ? 'تعذّر الوصول إلى خادم الفحص، تحقّق من الاتصال' : hw.sp ? 'آخر فحص منذ ' + hwAgo(hw.sp.t) + ' · ' + (hw.sp.src || 'Fast.com') : 'اضغط «ابدأ الفحص» لقياس سرعة التنزيل';
    r.push({ head: true, label: 'سرعة الإنترنت', card: '<div class="hw-sd' + (run ? ' run' : '') + (hw.err ? ' err' : '') + '"><div class="hw-gg"><svg viewBox="0 0 200 110"><path class="t" d="M20 100 A80 80 0 0 1 180 100" pathLength="100"/><path class="v" d="M20 100 A80 80 0 0 1 180 100" pathLength="100" style="stroke-dasharray:' + Math.round(pc * 100) + ' 100"/></svg><div class="hw-gn"><b>' + (mb > 0 ? nf.format(Math.round(mb)) : '—') + '</b><em>ميغابت/ثانية</em></div></div><div class="hw-gi"><strong>التنزيل</strong><span>' + note + '</span></div></div>' });
    r.push({ label: run ? 'جارٍ الفحص…' : 'ابدأ الفحص', value: '›', act: function () { hwSpeed(); return false; } });
    r.push({ head: true, label: 'الإجراءات' });
    r.push({ label: 'تسريع الجهاز', desc: 'إغلاق التطبيقات العاملة في الخلفية', value: '›', act: function () { hwBoost(); return false; } });
    r.push({ label: 'إعدادات التخزين', value: '›', act: function () { if (HAS_ANDROID && A.openStorage) A.openStorage(); return false; } });
    r.push({ head: true, label: 'تنظيف الذاكرة المؤقتة · التطبيقات الأكبر حجماً' });
    var big = hwApps();
    if (!big.length) r.push({ label: 'لا تتوفر القائمة', value: '', act: function () {} });
    big.forEach(function (a) { r.push({ label: a.name, value: hwSize(a.size) + ' ›', act: function () { if (HAS_ANDROID && A.appInfo) A.appInfo(a.pkg); return false; } }); });
    if (HAS_ANDROID && A.openUsageAccess) r.push({ label: 'الأحجام الدقيقة (مع البيانات)', desc: 'تتطلب إذن «الوصول إلى الاستخدام»', value: '›', act: function () { hw.apps = null; A.openUsageAccess(); return false; } });
    r.push({ head: true, label: 'الخيارات' });
    r.push({ label: 'تنبيه عند امتلاء التخزين أو الذاكرة', value: onOff(settings.hwAlerts !== false), act: function () { settings.hwAlerts = settings.hwAlerts === false; saveSettings(); } });
    return r;
  }

  // ---------- Update ----------
  /* one card for the whole journey: searching → what is new (in detail) → downloading → install. It is drawn above everything,
     the settings screen included: before, the answer opened a list behind the settings, the keys went to that hidden list and
     the screen looked frozen until HOME closed the settings and showed it. */
  var update = { available: false, n: 0, url: '', v: '', size: 0, notes: [] };
  var upd = { el: null, st: '', btn: 0, sc: 0, prev: 'main', p: 0, gen: 0, hideT: null };
  function updNotes(list, mine) {
    var seen = {}, secs = {}, order = [];
    (list || []).forEach(function (r) {
      if (!/^build-/.test(String(r.tag_name))) return;
      var n = parseInt(String(r.tag_name).replace(/\D/g, ''), 10) || 0; if (n <= mine) return;
      var body = String(r.body || '').trim(); if (!body || body === 'APK' || seen[body]) return; seen[body] = 1;
      var cur = 'تحسينات';
      body.split(/\r?\n/).forEach(function (ln) {
        ln = ln.trim(); var h = ln.match(/^#{1,4}\s*(.+)$/);
        if (h) { cur = h[1].trim(); return; }
        var it = ln.match(/^[-*•]\s*(.+)$/); if (!it) return;
        if (!secs[cur]) { secs[cur] = []; order.push(cur); }
        if (secs[cur].indexOf(it[1]) < 0) secs[cur].push(it[1]);
      });
    });
    return order.map(function (k) { return { t: k, items: secs[k] }; });
  }
  window.__updNotes = updNotes;
  function updIcon(t) { return /ميز|جديد/.test(t) ? '✦' : /ضاف|إضاف/.test(t) ? '+' : /صلاح|حل|مشاكل/.test(t) ? '✓' : '•'; }
  var UPD_IC = {
    search: '<svg viewBox="0 0 48 48"><circle cx="21" cy="21" r="11"/><path d="M29 29l9 9"/></svg>',
    down: '<svg viewBox="0 0 48 48"><path d="M24 9v24M14 24l10 10 10-10M12 40h24"/></svg>',
    ok: '<svg viewBox="0 0 48 48"><path class="ck" d="M13 25l7 7 15-16"/></svg>',
    bad: '<svg viewBox="0 0 48 48"><path d="M24 13v14M24 34v1"/></svg>'
  };
  function updEl() {
    if (upd.el) return upd.el;
    var el = document.createElement('div'); el.id = 'upd';
    el.innerHTML = '<div class="upd-fit"><div class="upd-wrap"><div class="upd-medal"><svg class="upd-ring" viewBox="0 0 120 120"><circle class="tr" cx="60" cy="60" r="54"/><circle class="pg" id="updPg" cx="60" cy="60" r="54"/></svg><div class="upd-ic" id="updIc"></div><b class="upd-pc" id="updPc"></b></div><div class="upd-card">' +
      '<div class="upd-k" id="updK"></div><div class="upd-v" id="updV"></div><div class="upd-s" id="updS"></div><div class="upd-notes" id="updN"></div><div class="upd-btns" id="updB"></div></div></div></div>';
    document.body.appendChild(el); upd.el = el; return el;
  }
  /* the card is 30% smaller than it was and stands a little higher; whatever the screen, all of it stays inside.
     (On a page as wide as 1920 it was already small, so there it keeps its size to stay readable.) */
  function updFit() {
    var w = upd.el && upd.el.querySelector('.upd-fit'); if (!w) return;   /* a box of its own: the entrance animation owns the inner one */
    w.style.transform = 'none';
    var vw = window.innerWidth || 960, vh = window.innerHeight || 540, h = w.offsetHeight + 40, s = Math.min(1, Math.max(0.7, vw / 1920), vh * 0.88 / h);
    var up = Math.min(vh * 0.05, Math.max(0, (vh - h * s) / 2 - vh * 0.03));
    w.style.transform = 'translateY(' + (-up).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
  }
  function updRing(p) { var c = 2 * Math.PI * 54, pg = $('updPg'); if (pg) { pg.style.strokeDasharray = c; pg.style.strokeDashoffset = c * (1 - Math.max(0, Math.min(1, p))); } }
  function updShow(st, o) {
    o = o || {}; var el = updEl();
    if (layer !== 'upd') { upd.prev = layer; layer = 'upd'; }
    upd.st = st; upd.btn = 0; upd.sc = 0; clearTimeout(upd.hideT); updPill(-1);
    el.className = 'on s-' + st;
    $('updIc').innerHTML = UPD_IC[o.ic || 'down'];
    $('updK').textContent = o.k || ''; $('updV').textContent = o.v || ''; $('updS').innerHTML = o.s || '';
    $('updN').innerHTML = o.notes || ''; $('updN').scrollTop = 0;
    upd.btns = o.btns || [];
    updBtns(); updFit(); updRing(st === 'dl' ? upd.p / 100 : st === 'check' ? 0.28 : 1);
    $('updPc').textContent = st === 'dl' ? fmtPct(upd.p) : '';
  }
  function fmtPct(p) { return nf.format(Math.round(p)) + '٪'; }
  function updBtns() { var b = $('updB'); if (b) b.innerHTML = (upd.btns || []).map(function (x, i) { return '<span class="b' + (i === upd.btn ? ' on' : '') + (i === 0 ? ' pri' : '') + '">' + esc(x[0]) + '</span>'; }).join(''); }
  function updClose() {
    if (!upd.el || layer !== 'upd') return;
    if (window.moClose) { moClose(upd.el); upd.el.className = upd.el.className.replace(/\bs-\w+/g, '').trim(); } else upd.el.className = ''; upd.gen++; clearTimeout(upd.hideT);
    var pv = upd.prev; layer = (pv === 'nxs' && !(window.NXS && NXS.isOpen && NXS.isOpen())) || (pv === 'nvs' && !(window.NVS && NVS.isOpen())) ? 'main' : (pv || 'main');
    okBlock = Date.now() + 900;
    if (updState() >= 0 && updState() < 100) updPill(upd.p);
  }
  function updKey(k) {
    var B = upd.btns || [];
    if (k === 'back') { if (upd.st === 'dl') return updClose(); return updClose(); }
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && B.length > 1) { upd.btn = (upd.btn + (k === 'ArrowLeft' ? 1 : -1) + B.length) % B.length; return updBtns(); }
    if (k === 'ArrowDown' || k === 'ArrowUp') { var n = $('updN'); if (n) n.scrollTop = Math.max(0, n.scrollTop + (k === 'ArrowDown' ? 90 : -90)); return; }
    if (k === 'ok') { var x = B[upd.btn]; if (x && x[1]) x[1](); else updClose(); }
  }
  function updNotesHtml(notes) {
    if (!notes.length) return '<div class="upd-sec"><h4><i>✓</i>تحسينات وإصلاحات عامة</h4><p>تحسينات بالسرعة والثبات وتصليح مشاكل صغيرة</p></div>';
    return notes.map(function (s) { return '<div class="upd-sec"><h4><i>' + updIcon(s.t) + '</i>' + esc(s.t) + '</h4>' + s.items.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>'; }).join('');
  }
  function updAvail() {
    var mb = update.size ? ' · الحجم ' + nf.format(Math.round(update.size / 1048576)) + ' م.ب' : '';
    updShow('avail', { ic: 'down', k: 'تحديث جديد متوفر', v: update.v, s: 'عندك الإصدار ' + esc(appVersion()) + mb, notes: updNotesHtml(update.notes),
      btns: [['تنزيل وتثبيت', startUpdate], ['لاحقاً', updClose]] });
  }
  function checkUpdate(manual, night) {
    if (!HAS_ANDROID) return;
    var g = ++upd.gen;
    if (manual) updShow('check', { ic: 'search', k: 'جارٍ البحث عن تحديث…', s: 'نفحص آخر إصدار على الخادم', btns: [['إلغاء', updClose]] });
    getJSON('https://api.github.com/repos/hnt45y-111/clean-tv/releases?per_page=30').then(function (list) {
      if (manual && (g !== upd.gen || upd.st !== 'check' || layer !== 'upd')) return;   /* cancelled while searching */
      /* the repo also holds the phone apps' releases (studio-, mobile-, tawasul-…): the newest one is not always the TV's, so take the newest build-* */
      var j = null; if (list && list.length) for (var q = 0; q < list.length; q++) if (/^build-/.test(String(list[q].tag_name))) { j = list[q]; break; }
      if (!j) {
        if (manual) { if (list && list.length) updUpToDate(); else updShow('err', { ic: 'bad', k: 'تعذّر البحث عن تحديث', s: 'تحقّق من الإنترنت وحاول مرة أخرى', btns: [['إعادة المحاولة', function () { checkUpdate(true); }], ['إغلاق', updClose]] }); }
        return;
      }
      var n = parseInt(String(j.tag_name).replace(/\D/g, ''), 10) || 0, mine = A.buildNumber();
      var asset = (j.assets || []).filter(function (a) { return /\.apk$/.test(a.name); })[0];
      if (n > mine && asset) {
        update = { available: true, n: n, url: asset.browser_download_url, size: asset.size || 0, v: (String(j.name || '').match(/26\.\d+\.\d+/) || [appVersion(n)])[0], notes: updNotes(list, mine) };
        if (manual) updAvail();
        else if (night) { if (nightIdle() && updState() < 0) { upd.night = true; upd.readyAt = Infinity; if (A.installUpdateQuiet) A.installUpdateQuiet(update.url); else A.installUpdate(update.url); } }
        else if (settings.nightUpd !== false && (inNightWin() || Date.now() - lastInput > 20 * 60000)) { /* the night update takes it */ }
        else if (load('updPrompted', 0) !== n && layer === 'main') { save('updPrompted', n); updAvail(); }
      } else if (manual) updUpToDate();
      if (layer === 'list') renderList();
    });
  }
  function updUpToDate() {
    updShow('none', { ic: 'ok', k: 'عندك آخر نسخة', v: appVersion(), s: 'لا يوجد تحديث جديد', btns: [['تمام', updClose]] });
    upd.hideT = setTimeout(updClose, 3500);
  }
  function updState() { try { return A.updateState ? A.updateState() : -1; } catch (e) { return -1; } }
  /* the settings row and the remote: open the card at the step the update has reached */
  function openUpdate() {
    var s = updState();
    if (s === 100) return askInstall();
    if (s >= 0) { upd.p = s; return updDl(); }
    if (update.available) return updAvail();
    checkUpdate(true);
  }
  function updDl() { updShow('dl', { ic: 'down', k: 'جارٍ تنزيل التحديث…', v: update.v, s: 'يمكنك إخفاء هذه النافذة ومتابعة استخدام الشاشة', btns: [['إخفاء', updClose]] }); }
  function startUpdate() {
    var st = updState();
    if (st === 100) return askInstall();
    upd.p = st >= 0 ? st : 0; updDl();
    if (st < 0) A.installUpdate(update.url);
  }
  /* the progress: inside the card while it is open, else a small ring in the corner (other apps get Android's own line) */
  function updPill(p) {
    var el = $('updPill');
    if (p < 0) { if (el) el.parentNode.removeChild(el); return; }
    if (!el) { el = document.createElement('div'); el.id = 'updPill'; el.innerHTML = '<svg viewBox="0 0 40 40"><circle class="tr" cx="20" cy="20" r="16"/><circle class="pg" cx="20" cy="20" r="16"/></svg><span></span>'; document.body.appendChild(el); }
    var c = 2 * Math.PI * 16, pg = el.querySelector('.pg'); pg.style.strokeDasharray = c; pg.style.strokeDashoffset = c * (1 - p / 100);
    var t = p >= 100 ? 'التحديث جاهز ✓' : 'جارٍ تنزيل التحديث · ' + fmtPct(p), sp = el.querySelector('span'); if (sp.textContent !== t) sp.textContent = t;
  }
  function updBar(p) {   /* kept for the callers that report progress */
    upd.p = p < 0 ? 0 : p;
    if (upd.night && layer !== 'upd') return;   /* the night download stays invisible */
    if (p < 0) return updPill(-1);
    if (layer === 'upd' && upd.st === 'dl') { updRing(p / 100); $('updPc').textContent = fmtPct(p); }
    else updPill(p);
  }
  /* the OK that closes the install question must not reach the tile that is focused behind it (that opened قنواتي) */
  var okBlock = 0, updPending = false;
  function askInstall() {
    updPending = false; updPill(-1);
    updShow('ready', { ic: 'ok', k: 'التحديث جاهز', v: update.v || '', s: 'اضغط «تثبيت الآن» وبعدها وافق بنافذة النظام', btns: [
      ['تثبيت الآن', function () { okBlock = Date.now() + 1500; updClose(); toast('اضغط «تثبيت» في النافذة التالية', 8000); A.installReady(); }],
      ['لاحقاً', updClose]] });
  }
  /* the download finished while the user was inside قنواتي or a menu: the install question comes as soon as the home is back and the remote is quiet */
  setInterval(function () { if (updPending && (layer === 'main' || inSet()) && Date.now() - lastInput > 2500 && (!upd.night || lastInput > upd.readyAt)) askInstall(); }, 2000);
  /* ---------- the night update: between 2 and 5 (changeable), only while nobody uses the screen, the new version downloads quietly;
     Android does not let an app install itself silently, so the morning's first key press shows «التحديث جاهز» for a one-press install ---------- */
  function nuFrom() { return settings.nuFrom != null ? settings.nuFrom : 2; }
  function nuTo() { return settings.nuTo != null ? settings.nuTo : 5; }
  function hourName(h) { return nf.format(h % 12 || 12) + ' ' + (h < 12 ? 'صباحاً' : 'مساءً'); }
  function inNightWin() { var h = new Date().getHours(), a = nuFrom(), b = nuTo(); return a === b ? false : a < b ? (h >= a && h < b) : (h >= a || h < b); }
  function nightIdle() { return Date.now() - lastInput > 20 * 60000 && (layer === 'main' || saverOn) && document.visibilityState !== 'hidden'; }
  function nightUpdate() {
    if (!HAS_ANDROID || PREVIEW || settings.nightUpd === false || !inNightWin() || !nightIdle()) return;
    if (updState() >= 0) return;   /* already downloading or ready */
    checkUpdate(false, true);
  }
  setInterval(nightUpdate, 10 * 60000);
  window.onUpdateProgress = function (p) { updBar(p); };
  window.onUpdateStatus = function (s, msg) {
    if (s === 'ready' && upd.night) { updPending = true; upd.p = 100; upd.readyAt = Date.now(); return; }
    if (s === 'fail' && upd.night) { upd.night = false; return; }
    if (s === 'ready') { updPending = true; upd.p = 100; if (layer === 'upd' && upd.st === 'dl') askInstall(); else { updPill(100); if (layer !== 'main' && !inSet()) toast('التحديث جاهز ✓ عُد إلى الرئيسية للتثبيت', 6000); } }
    else if (s === 'installing') toast('اضغط «تثبيت» في النافذة التالية', 8000);
    else if (s === 'fail') { updPill(-1); if (layer === 'upd') updShow('err', { ic: 'bad', k: 'فشل تنزيل التحديث', s: esc(msg || 'حاول مرة أخرى'), btns: [['إعادة المحاولة', startUpdate], ['إغلاق', updClose]] }); else toast('فشل التحديث' + (msg ? ': ' + msg : '، حاول مرة أخرى'), 7000); }
  };

  // ---------- Search ----------
  var srch = { results: [], idx: -1 };
  function openSearch() {
    layer = 'search'; $('searchModal').classList.add('on'); $('searchInput').value = ''; srch.results = []; srch.idx = -1; renderSearch();
    setTimeout(function () { $('searchInput').focus(); $('searchInput').classList.add('focus'); }, 50);
  }
  function doSearch() {
    var q = $('searchInput').value.trim(), out = [];
    function has(s) { return String(s || '').toLowerCase().indexOf(q.toLowerCase()) >= 0; }
    if (q) {
      apps.forEach(function (a) { if (has(a.label) || has(a.pkg)) out.push({ label: '📺 ' + a.label, value: 'فتح التطبيق', run: function () { launchApp(a.pkg); } }); });
      (window.SURAHS || []).forEach(function (s, i) { if (has(s)) out.push({ label: '📖 سورة ' + s, value: 'تشغيل', run: function () { playSurah(i); } }); });
      computeOccasions().forEach(function (o) { if (has(o.name)) out.push({ label: '🕌 ' + o.name, value: daysLeftText(o.left), run: function () { nav.goId('row-occasions'); } }); });
      matches.forEach(function (m) { if (has(m.home.name) || has(m.away.name) || has(m.league)) out.push({ label: '⚽ ' + m.home.name + ' × ' + m.away.name, value: fmtDay.format(new Date(m.date)), run: function () { nav.goId('row-matches'); } }); });
      (window.WISDOM || []).forEach(function (w) { if (has(w[0]) || has(w[1])) out.push({ label: (w[2] === 'ayah' ? '۞ ' : '« ') + w[0].slice(0, 60), value: w[1], run: function () { toast(w[0], 8000); } }); });
      [['الخلفيات', openPicker], ['الثيمات', openThemes], ['مصادر الخلفيات', openBgSources], ['إعدادات الواجهة', openSettings], ['القرآن الكريم', openQuran], ['الأدعية والزيارات', openDuas], ['تعديل الشاشة', openEdit], ['الطاقة', openPower], ['حذف الواجهة القديمة والتطبيقات', openAppClean], ['الواي فاي', function () { if (HAS_ANDROID) A.openWifi(); }], ['إعدادات الجهاز', function () { if (HAS_ANDROID) A.openSettings(); }]]
        .forEach(function (t) { if (has(t[0])) out.push({ label: '⚙ ' + t[0], value: 'فتح', run: t[1] }); });
      out.push({ label: '🛒 ابحث في متجر Google Play عن «' + q + '»', value: 'المتجر', run: function () { if (HAS_ANDROID) A.openMarketSearch(q); } });
    }
    srch.results = out.slice(0, 40); srch.idx = out.length ? 0 : -1;
    $('searchInput').blur(); $('searchInput').classList.remove('focus');
    renderSearch();
  }
  function renderSearch() {
    $('srInner').innerHTML = srch.results.map(function (r, i) { return '<div class="lrow' + (i === srch.idx ? ' focus' : '') + '"><span>' + esc(r.label) + '</span><span class="v">' + esc(r.value) + '</span></div>'; }).join('');
    var el = qa('#srInner .lrow')[srch.idx], shift = el ? Math.max(0, el.offsetTop - 420) : 0;
    $('srInner').style.transform = 'translateY(' + (-shift) + 'px)';
  }
  function searchKey(k) {
    var inInput = document.activeElement === $('searchInput');
    if (k === 'back') { $('searchInput').blur(); closeModal(); return; }
    if (inInput) { if (k === 'ok') doSearch(); else if (k === 'ArrowDown' && srch.results.length) { $('searchInput').blur(); $('searchInput').classList.remove('focus'); srch.idx = 0; renderSearch(); } return; }
    if (k === 'ArrowDown') srch.idx = Math.min(srch.results.length - 1, srch.idx + 1);
    else if (k === 'ArrowUp') { if (srch.idx <= 0) { srch.idx = -1; $('searchInput').focus(); $('searchInput').classList.add('focus'); } else srch.idx--; }
    else if (k === 'ok') { var r = srch.results[srch.idx]; if (r) { closeModal(); r.run(); } return; }
    renderSearch();
  }

  // ---------- Quran ----------
  // ثلاث مناطق: القرّاء (يمين) · شبكة السور · شريط التشغيل (جوّه)
  var qm = { z: 'grid', idx: 0, rec: 0, btn: 2, playing: -1, playRec: -1, timer: null };
  var Q_COLS = 5;
  function pad3(n) { return ('00' + n).slice(-3); }
  function qRecIdx() { var n = (window.RECITERS || []).length, r = settings.reciter || 0; return r >= 0 && r < n ? r : 0; }
  function qRec(i) { return window.RECITERS[i == null ? qRecIdx() : i]; }
  function qHas(ri, i) { return window.reciterHas ? window.reciterHas(qRec(ri), i + 1) : true; }
  function qStep(i, d, ri) { for (var j = i + d; j >= 0 && j < 114; j += d) if (qHas(ri, j)) return j; return -1; }
  function playSurah(i, ri) {
    if (ri == null) ri = qRecIdx();
    if (!qHas(ri, i)) { if (ri !== 0 && layer !== 'quran') ri = 0; else { toast('سورة ' + window.SURAHS[i] + ' غير متوفرة بصوت ' + qRec(ri)[0]); return; } }
    var r = qRec(ri);
    qm.playing = i; qm.playRec = ri; save('lastSurah', i);
    if (!HAS_ANDROID) { toast('تشغيل سورة ' + window.SURAHS[i]); quranPaint(); return; }
    A.quranPlay(r[1] + pad3(i + 1) + '.mp3', 'سورة ' + window.SURAHS[i] + ' · ' + r[0]);
    toast('جارٍ تشغيل سورة ' + window.SURAHS[i]); setTimeout(renderNowPlaying, 1500); quranPaint();
    if (layer === 'quran' && window.Mushaf && Mushaf.ready() && settings.mushafAuto !== false && !Mushaf.isOpen()) Mushaf.open(i);
  }
  window.onQuranEnded = function () {
    var nx = qm.playing >= 0 ? qStep(qm.playing, 1, qm.playRec >= 0 ? qm.playRec : qRecIdx()) : -1;
    if (settings.autoNext && nx >= 0) playSurah(nx, qm.playRec >= 0 ? qm.playRec : qRecIdx()); else { renderNowPlaying(); quranPaint(); }
  };
  function qStatus() { var st = {}; if (HAS_ANDROID) { try { st = JSON.parse(A.quranStatus()); } catch (e) {} } return st; }
  var Q_IC = {
    prev: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><path d="M6 6h12v12H6z"/></svg>',
    loop: '<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM11 17c-1.8-.8-4-1.1-6-1V7c2.2-.1 4.3.3 6 1.3z"/></svg>'
  };
  // في واجهة عربية: الزر الأول يمين. التالي/السابق حسب اتجاه القراءة
  function qBtns() {
    var st = qStatus(), on = st.state === 'playing' || st.state === 'loading';
    return [
      { c: 'prev', html: Q_IC.next, t: 'السابقة' },
      { c: 'toggle', html: on ? Q_IC.pause : Q_IC.play, big: 1 },
      { c: 'next', html: Q_IC.prev, t: 'التالية' },
      { c: 'stop', html: Q_IC.stop },
      { c: 'auto', html: Q_IC.loop + '<span>' + (settings.autoNext ? 'متتالي' : 'سورة واحدة') + '</span>', on: settings.autoNext },
      { c: 'mushaf', html: Q_IC.book + '<span>المصحف</span>', on: window.Mushaf && Mushaf.ready() }
    ];
  }
  function openQuran() {
    var R = window.RECITERS || [], ri = qRecIdx();
    $('qmRecs').innerHTML = '<div class="qx-lbl">القرّاء</div>' + R.map(function (r, i) {
      var cnt = !r[2] ? 114 : r[2].miss ? 114 - r[2].miss.length : r[2].length;
      return '<div class="qx-rec" data-z="rec" data-i="' + i + '"><img class="qx-av" src="' + esc(r[4] || 'quran/mushaf.jpg') + '" alt=""><div><div class="n">' + esc(r[0]) + '</div><div class="d">' + esc(r[3] || '') + ' · ' + nf.format(cnt) + ' سورة</div></div></div>';
    }).join('');
    /* the 114 cards are drawn once; opening again only updates what changed (much lighter on TV boxes) */
    if (!qm.built) qm.built = !!($('qmInner').innerHTML = (window.SURAHS || []).map(function (s, i) {
      var ay = window.SURAH_AYAT ? window.SURAH_AYAT[i] : 0, mk = window.SURAH_MAKKI ? (window.SURAH_MAKKI[i] ? 'مكية' : 'مدنية') : '';
      return '<div class="qx-s" data-z="grid" data-i="' + i + '"><div class="qx-no">' + nf.format(i + 1) + '</div><div><div class="n">' + esc(s) + '</div><div class="d">' + mk + (ay ? ' · ' + nf.format(ay) + ' آية' : '') + '</div></div><div class="qx-eq"><i></i><i></i><i></i></div></div>';
    }).join(''));
    qm.cards = qa('#qmInner .qx-s'); qm.lastFocus = null;
    $('qmSub').textContent = nf.format(114) + ' سورة · ' + nf.format(6236) + ' آية · ' + nf.format(R.length) + ' قرّاء';
    var start = qm.playing >= 0 ? qm.playing : load('lastSurah', 0);
    qm.z = 'grid'; qm.idx = qHas(ri, start) ? start : Math.max(0, qStep(-1, 1, ri)); qm.rec = ri;
    layer = 'quran'; $('quranModal').classList.add('on');
    qm.view = $('qmInner').parentNode.clientHeight || 698; qm.maxShift = Math.max(0, $('qmInner').scrollHeight - qm.view);
    quranPaint(); quranFocus();
    clearInterval(qm.timer); qm.timer = setInterval(function () { if (!$('quranModal').classList.contains('on')) { clearInterval(qm.timer); return; } quranProgress(); }, 1000);
  }
  function fmtT(ms) { var s = Math.floor((ms || 0) / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; s = s % 60; return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s).slice(-2); }
  function quranProgress() {
    var st = qStatus(), on = st.state === 'playing' || st.state === 'paused' || st.state === 'loading';
    var pos = st.pos || 0, dur = st.dur || 0;
    $('qmTr').style.transform = 'scaleX(' + (dur ? Math.min(1, pos / dur) : 0) + ')';
    $('qmT1').textContent = fmtT(pos); $('qmT2').textContent = fmtT(dur);
    var tg = qa('#qmBtns .qx-b')[1]; if (tg) tg.innerHTML = (st.state === 'playing' || st.state === 'loading') ? Q_IC.pause : Q_IC.play;
    var pl = qa('#qmInner .qx-s.play')[0]; if (pl) pl.classList.toggle('paused', st.state !== 'playing');
    if (!on && HAS_ANDROID && qm.playing >= 0 && (st.state === 'stopped')) { qm.playing = -1; quranPaint(); }
    if (st.state === 'error') $('qmNowR').textContent = 'لم تعمل · تحقّق من الإنترنت وحاول مرة أخرى';
  }
  function quranPaint() {
    if (!$('qmInner')) return;
    var ri = qRecIdx(), st = qStatus();
    qa('#qmRecs .qx-rec').forEach(function (e, i) { e.classList.toggle('cur', i === ri); });
    (qm.cards || []).forEach(function (e, i) { var off = !qHas(ri, i), pl = i === qm.playing; if (e.__off !== off) { e.__off = off; e.classList.toggle('off', off); } if (e.__pl !== pl) { e.__pl = pl; e.classList.toggle('play', pl); } });
    var b = qBtns();
    $('qmBtns').innerHTML = b.map(function (x, i) { return '<div class="qx-b' + (x.big ? ' big' : '') + (x.on ? ' onx' : '') + '" data-z="bar" data-i="' + i + '">' + x.html + '</div>'; }).join('');
    if (qm.playing >= 0) {
      $('qmNow').textContent = 'سورة ' + window.SURAHS[qm.playing];
      $('qmNowR').textContent = (st.state === 'loading' ? 'جارٍ التحميل… · ' : st.state === 'paused' ? 'متوقف مؤقتاً · ' : '') + qRec(qm.playRec >= 0 ? qm.playRec : ri)[0];
    } else { $('qmNow').textContent = 'اختر سورة واستمع'; $('qmNowR').textContent = 'القارئ: ' + qRec(ri)[0]; }
    quranProgress(); quranFocus();
  }
  function quranFocus() {
    var el = qm.z === 'rec' ? $('qmRecs').children[qm.rec + 1] : qm.z === 'bar' ? $('qmBtns').children[qm.btn] : (qm.cards || [])[qm.idx];
    if (qm.lastFocus && qm.lastFocus !== el) qm.lastFocus.classList.remove('focus');
    if (el) el.classList.add('focus'); qm.lastFocus = el;
    if (qm.z === 'grid' && el) {
      /* only the row changes the scroll: moving inside a row costs nothing */
      var row = Math.floor(qm.idx / Q_COLS), rowH = 118, view = qm.view || 698;
      var shift = Math.min(qm.maxShift || 0, Math.max(0, Math.round(row * rowH - (view / 2 - rowH / 2))));
      if (shift !== qm.shift) { qm.shift = shift; $('qmInner').style.transform = 'translateY(' + (-shift) + 'px)'; }
    }
  }
  function quranKey(k) {
    var nR = (window.RECITERS || []).length, nS = (window.SURAHS || []).length, nB = qBtns().length;
    if (window.Mushaf && Mushaf.isOpen()) { Mushaf.key(k); return; }
    if (k === 'back') { closeModal(); return; }
    if (qm.z === 'grid') {
      var col = qm.idx % Q_COLS;
      if (k === 'ArrowRight') { if (col === 0) { qm.z = 'rec'; qm.rec = qRecIdx(); } else qm.idx--; }
      else if (k === 'ArrowLeft') { if (col < Q_COLS - 1 && qm.idx < nS - 1) qm.idx++; }
      else if (k === 'ArrowUp') { if (qm.idx >= Q_COLS) qm.idx -= Q_COLS; }
      else if (k === 'ArrowDown') { if (qm.idx + Q_COLS < nS) qm.idx += Q_COLS; else if (Math.floor(qm.idx / Q_COLS) < Math.floor((nS - 1) / Q_COLS)) qm.idx = nS - 1; else qm.z = 'bar'; }
      else if (k === 'ok') playSurah(qm.idx);
    } else if (qm.z === 'rec') {
      if (k === 'ArrowUp') qm.rec = Math.max(0, qm.rec - 1);
      else if (k === 'ArrowDown') { if (qm.rec < nR - 1) qm.rec++; else qm.z = 'bar'; }
      else if (k === 'ArrowLeft') qm.z = 'grid';
      else if (k === 'ok') {
        settings.reciter = qm.rec; saveSettings(); publishState();
        toast('🎙 القارئ: ' + qRec(qm.rec)[0]);
        if (!qHas(qm.rec, qm.idx)) qm.idx = Math.max(0, qStep(qm.idx, 1, qm.rec) >= 0 ? qStep(qm.idx, 1, qm.rec) : qStep(qm.idx, -1, qm.rec));
        quranPaint(); return;
      }
    } else {
      if (k === 'ArrowLeft') qm.btn = Math.min(nB - 1, qm.btn + 1);
      else if (k === 'ArrowRight') { if (qm.btn > 0) qm.btn--; }
      else if (k === 'ArrowUp') qm.z = 'grid';
      else if (k === 'ok') {
        var c = qBtns()[qm.btn].c, ri = qRecIdx(), cur = qm.playing >= 0 ? qm.playing : load('lastSurah', 0);
        if (c === 'toggle') { var st = qStatus(); if (!HAS_ANDROID || st.state === 'stopped' || st.state === 'ended' || st.state === 'error' || !st.state) playSurah(cur); else A.quranToggle(); }
        else if (c === 'stop') { if (HAS_ANDROID) A.quranStop(); qm.playing = -1; }
        else if (c === 'next') { var n = qStep(qm.playing >= 0 ? qm.playing : -1, 1, ri); if (n >= 0) playSurah(n); }
        else if (c === 'prev') { var p = qStep(qm.playing >= 0 ? qm.playing : 114, -1, ri); if (p >= 0) playSurah(p); }
        else if (c === 'auto') { settings.autoNext = !settings.autoNext; saveSettings(); toast(settings.autoNext ? 'بعد انتهاء السورة تبدأ التالية' : 'تُتلى سورة واحدة ثم يتوقف'); }
        else if (c === 'mushaf') { if (window.Mushaf) Mushaf.open(qm.playing >= 0 ? qm.playing : qm.idx); return; }
        if (qm.playing >= 0 && c !== 'auto') qm.idx = qm.playing;
        setTimeout(function () { renderNowPlaying(); quranPaint(); }, 500);
        quranPaint(); return;
      }
    }
    quranFocus();
  }
  function renderNowPlaying() {
    var el = $('nowPlaying'); if (!HAS_ANDROID) return;
    var st = {}; try { st = JSON.parse(A.quranStatus()); } catch (e) {}
    var on = st.state === 'playing' || st.state === 'paused' || st.state === 'loading';
    el.classList.toggle('on', on);
    if (on) el.textContent = (st.state === 'paused' ? '⏸ ' : st.state === 'loading' ? '⏳ ' : '▶ ') + st.title;
  }

  // ---------- «شنو أشوف الليلة؟»: two quick questions, then straight to the right shelf ----------
  var WIZ = [
    { q: 'ما مزاجك الليلة؟', a: [['fun', '😄 ضحك وخفة'], ['action', '🔥 أكشن وإثارة'], ['calm', '🌿 هدوء وعائلة'], ['know', '📰 أخبار ومعرفة'], ['sport', '⚽ رياضة']] },
    { q: 'ماذا تفضّل؟', a: [['live', '📡 بث مباشر'], ['movie', '🎬 فيلم'], ['series', '📺 مسلسل']] }
  ];
  var WIZ_LIVE = { fun: 'ent', action: 'movies', calm: 'kids', know: 'news', sport: 'sport' };
  var WIZ_VOD = { fun: /كوميد|ضحك|ترفيه|كرتون|انمي|أنمي/i, action: /أكشن|اكشن|إثارة|اثارة|رعب|حرب|جريمة|action|thriller|horror/i, calm: /عائل|دراما|أطفال|اطفال|كرتون|family|drama|kids/i, know: /وثائق|طبيعة|تاريخ|document/i, sport: /رياض|sport/i };
  var wz = { step: 0, i: 0, mood: '' };
  function openWiz() { wz = { step: 0, i: 0, mood: '' }; layer = 'wiz'; $('wizModal').classList.add('on'); drawWiz(); }
  function closeWiz() { $('wizModal').classList.remove('on'); layer = 'main'; nav.refresh(); }
  function drawWiz() {
    var S = WIZ[wz.step];
    $('wizModal').innerHTML = '<div class="wz-box"><div class="wz-step">' + nf.format(wz.step + 1) + ' / ' + nf.format(WIZ.length) + '</div><div class="wz-q">' + S.q + '</div><div class="wz-a">' +
      S.a.map(function (x, i) { return '<div class="wz-c' + (i === wz.i ? ' focus' : '') + '">' + x[1] + '</div>'; }).join('') + '</div><div class="wz-h">الأسهم للاختيار · OK للتأكيد</div></div>';
  }
  function wizKey(k) {
    var n = WIZ[wz.step].a.length;
    if (k === 'back') { if (wz.step) { wz.step = 0; wz.i = 0; drawWiz(); } else closeWiz(); return; }
    if (k === 'ArrowLeft' || k === 'ArrowDown') wz.i = (wz.i + 1) % n;
    else if (k === 'ArrowRight' || k === 'ArrowUp') wz.i = (wz.i - 1 + n) % n;
    else if (k === 'ok') {
      var v = WIZ[wz.step].a[wz.i][0];
      if (wz.step === 0) { wz.mood = v; wz.step = 1; wz.i = 0; }
      else {
        var hasVod = !!(settings.xtream && settings.xtream.user && settings.xtream.vod !== false);
        $('wizModal').classList.remove('on');
        if (v === 'live' || !hasVod || !window.Vod) { if (v !== 'live') toast('الأفلام والمسلسلات تحتاج حساب IPTV · فتحتلك قنوات مناسبة'); if (window.Live) window.Live.openCategory(WIZ_LIVE[wz.mood]); }
        else window.Vod.openCategory(v === 'movie' ? 0 : 1, WIZ_VOD[wz.mood]);
        return;
      }
    }
    drawWiz();
  }

  // ---------- «قصة شهري»: what was watched this month, built from the TV's own history ----------
  function logWatch(kind, name) {
    try {
      var k = pkey('watchLog'), L = JSON.parse(localStorage.getItem(k) || '[]');
      L.push([Date.now(), kind, String(name || '').slice(0, 60)]); if (L.length > 1500) L = L.slice(-1500);
      localStorage.setItem(k, JSON.stringify(L));
    } catch (e) {}
  }
  window.__logWatch = logWatch;
  function openRecap() {
    var L = []; try { L = JSON.parse(localStorage.getItem(pkey('watchLog')) || '[]'); } catch (e) {}
    var since = Date.now() - 30 * DAY, M = L.filter(function (r) { return r[0] >= since; });
    var cnt = {}, kinds = { live: 0, vod: 0, app: 0 }, days = {}, hours = {};
    M.forEach(function (r) { cnt[r[2]] = (cnt[r[2]] || 0) + 1; kinds[r[1]] = (kinds[r[1]] || 0) + 1; days[dayKey(new Date(r[0]))] = 1; var h = new Date(r[0] + 3 * 3600000).getUTCHours(); hours[h] = (hours[h] || 0) + 1; });
    var top = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 3);
    var ph = Object.keys(hours).sort(function (a, b) { return hours[b] - hours[a]; })[0];
    var nm = String((activeProfile() || {}).n || settings.ownerName || '').trim();
    var tiles = M.length ? [
      ['🗓', nf.format(Object.keys(days).length), 'يوم شغّلت فيه الشاشة'],
      ['▶️', nf.format(M.length), 'مرة فتحت قناة أو فيلم أو تطبيق'],
      ['📡', nf.format(kinds.live || 0), 'قناة مباشرة'],
      ['🎬', nf.format(kinds.vod || 0), 'فيلم وحلقة'],
      ['⏰', ph != null ? nf.format(+ph % 12 || 12) + (+ph < 12 ? ' ص' : ' م') : '—', 'ساعتك المفضلة']
    ] : [];
    $('recapModal').innerHTML = '<div class="rc-box"><div class="rc-t">قصة شهرك' + (nm ? '، ' + esc(nm) : '') + '</div><div class="rc-s">آخر ٣٠ يوماً على هذه الشاشة</div>' +
      (M.length ? '<div class="rc-grid">' + tiles.map(function (t, i) { return '<div class="rc-tile" style="animation-delay:' + (i * 0.12) + 's"><i>' + t[0] + '</i><b>' + t[1] + '</b><span>' + t[2] + '</span></div>'; }).join('') + '</div>' +
        '<div class="rc-top"><div class="rc-tt">الأكثر عندك</div>' + top.map(function (n, i) { return '<div class="rc-row" style="animation-delay:' + (0.7 + i * 0.15) + 's"><em>' + nf.format(i + 1) + '</em>' + esc(n) + '<small>' + nf.format(cnt[n]) + ' مرة</small></div>'; }).join('') + '</div>'
        : '<div class="rc-empty">لم تشاهد شيئاً هذا الشهر بعد.</div>') +
      '<div class="rc-h">صوّر الشاشة وشاركها · أي زر للرجوع</div></div>';
    $('recapModal').classList.add('on'); layer = 'recap';
  }
  function closeRecap() { $('recapModal').classList.remove('on'); layer = 'main'; nav.refresh(); }

  // ---------- Family profiles: a face for everyone at home; each one keeps their own favourites, last watched and story ----------
  function profiles() { return (settings.profiles || []).filter(function (p) { return p && p.n; }).slice(0, 6); }
  function activeProfile() { var id = ''; try { id = localStorage.getItem('activeProfile') || ''; } catch (e) {} var l = profiles(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function pkey(k) { var p = activeProfile(); return p ? k + '@' + p.id : k; }
  window.__pk = pkey;
  var PCOL = ['#D9822B', '#3DBE6C', '#4A8FE7', '#C9508B', '#8E6BE0', '#E0B03D'];
  var pf = { i: 0, boot: false };
  function avatar(p, i) {
    var col = p.c || PCOL[i % PCOL.length], ini = String(p.n).trim().charAt(0);
    return '<div class="pf-av" style="--pc:' + col + '">' + (p.img ? '<img src="' + esc(p.img) + '" alt="">' : '<b>' + esc(ini) + '</b>') + '</div>';
  }
  function openProfiles(boot) {
    var l = profiles(); if (l.length < 2) { if (boot) bootGreet(); return; }
    var cur = activeProfile(); pf.i = 0; pf.boot = boot;
    l.forEach(function (p, i) { if (cur && p.id === cur.id) pf.i = i; });
    layer = 'prof'; $('profModal').classList.add('on'); drawProfiles();
  }
  function drawProfiles() {
    var l = profiles();
    $('profModal').innerHTML = '<div class="pf-box"><div class="pf-q">من يشاهد؟</div><div class="pf-row">' + l.map(function (p, i) {
      return '<div class="pf-it' + (i === pf.i ? ' focus' : '') + '" style="animation-delay:' + (i * 0.08) + 's">' + avatar(p, i) + '<div class="pf-n">' + esc(p.n) + '</div></div>';
    }).join('') + '</div><div class="pf-h">الأسهم للاختيار · OK للدخول</div></div>';
  }
  function profKey(k) {
    var n = profiles().length;
    if (k === 'ArrowLeft') pf.i = Math.min(n - 1, pf.i + 1);
    else if (k === 'ArrowRight') pf.i = Math.max(0, pf.i - 1);
    else if (k === 'ok') {
      var p = profiles()[pf.i]; try { localStorage.setItem('activeProfile', p.id); } catch (e) {}
      $('profModal').classList.remove('on'); layer = 'main'; applyProfile(); renderApps();
      if (pf.boot) bootGreet(); else toast('أهلاً ' + p.n); return;
    } else if (k === 'back' && !pf.boot) { $('profModal').classList.remove('on'); layer = 'main'; return; }
    drawProfiles();
  }
  function applyProfile() {
    var p = activeProfile(), i = p ? profiles().indexOf(p) : -1;
    document.documentElement.style.setProperty('--pcol', p ? (p.c || PCOL[i % PCOL.length]) : '');
    document.body.classList.toggle('has-profile', !!p);
    var tb = $('profChip'); if (tb) tb.innerHTML = p ? avatar(p, i) + '<span>' + esc(p.n) + '</span>' : '';
  }
  function bootGreet() { }
  window.__openProfiles = openProfiles;

  // ---------- «مشاهدة جماعية»: two TVs in the same home play the same thing together ----------
  var pt = { i: 0 };
  function partyInfo() { try { return JSON.parse(A.partyInfo()); } catch (e) { return { ip: '', room: '', peer: '' }; } }
  function openParty() {
    if (!HAS_ANDROID || !A.partyInfo) { toast('المشاهدة الجماعية تحتاج الشاشة نفسها'); return; }
    var I = partyInfo(); pt.i = 0; layer = 'party';
    $('partyModal').innerHTML = '<div class="pt-box"><div class="pt-t">🎉 مشاهدة جماعية</div><div class="pt-s">شاشتان على الشبكة نفسها: ما يُشغَّل على إحداهما يعمل على الأخرى</div>' +
      '<div class="pt-me"><span>رمز هذه الشاشة</span><b dir="ltr">' + esc(I.ip || '—') + '</b><b dir="ltr">' + esc(I.room) + '</b></div>' +
      (I.peer ? '<div class="pt-on">مربوطة الآن بالشاشة <b dir="ltr">' + esc(I.peer) + '</b></div>' : '') +
      '<div class="pt-f"><input id="ptIp" dir="ltr" placeholder="عنوان الشاشة الأخرى مثل 192.168.1.20"><input id="ptRoom" dir="ltr" placeholder="رمزها (٦ أرقام)" maxlength="6"></div>' +
      '<div class="pt-b"><div class="pt-btn" data-p="link">🔗 ربط</div>' + (I.peer ? '<div class="pt-btn" data-p="off">✖ إلغاء الربط</div>' : '') + '</div><div class="pt-h">اكتب رمز الشاشة الأخرى هنا، أو رمز هذه الشاشة هناك</div></div>';
    $('partyModal').classList.add('on'); drawParty();
  }
  function partyEls() { return [$('ptIp'), $('ptRoom')].concat(qa('#partyModal .pt-btn')); }
  function drawParty() { partyEls().forEach(function (e, i) { e.classList.toggle('focus', i === pt.i); }); }
  function closeParty() { var ae = document.activeElement; if (ae && ae.blur) ae.blur(); $('partyModal').classList.remove('on'); layer = 'main'; nav.refresh(); }
  function partyKey(k) {
    var els = partyEls(), el = els[pt.i];
    if (k === 'back') { if (document.activeElement === el && el.tagName === 'INPUT') { el.blur(); return; } closeParty(); return; }
    if (k === 'ArrowDown' || k === 'ArrowLeft') { if (el && el.blur) el.blur(); pt.i = Math.min(els.length - 1, pt.i + 1); }
    else if (k === 'ArrowUp' || k === 'ArrowRight') { if (el && el.blur) el.blur(); pt.i = Math.max(0, pt.i - 1); }
    else if (k === 'ok') {
      if (el.tagName === 'INPUT') { el.focus(); return; }
      if (el.dataset.p === 'off') { A.partyOff(); toast('أُلغي ربط المشاهدة الجماعية'); return openParty(); }
      var ip = $('ptIp').value.trim(), rm = $('ptRoom').value.trim();
      if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip) || !/^\d{6}$/.test(rm)) { toast('اكتب عنوان الشاشة الأخرى ورمزها (٦ أرقام)'); return; }
      A.partyLink(ip, rm, String((activeProfile() || {}).n || settings.ownerName || 'الشاشة الأخرى'));
      toast('🎉 انربطت الشاشتين · شغّل أي قناة أو فيلم'); return openParty();
    }
    drawParty();
  }

  // ---------- Kids mode ----------
  var kids = load('kids', { on: false, pin: '', apps: [], limit: 120, used: {}, launchAt: 0 });
  function saveKids() { save('kids', kids); }
  function kidsUsedToday() { return kids.used[dayKey(new Date())] || 0; }
  function kidsRemaining() { return kids.limit ? Math.max(0, kids.limit - kidsUsedToday()) : 9999; }
  function applyKids() { document.body.classList.toggle('kids', !!kids.on); renderApps(); renderTools(); if (kids.on && nav.row() === 0) nav.goRow(nav.appsRow(), 0); }
  /* the kids' apps as a list of switches (the new interfaces have no row of apps to mark them on) */
  function openKidsApps() {
    openList('تطبيقات الأطفال', 'OK للسماح أو المنع', function () {
      return apps.filter(function (a) { return a.pkg !== UI_PKG; }).map(function (a) {
        var on = kids.apps.indexOf(a.pkg) >= 0;
        return { label: appName(a), value: on ? '✓ مسموح' : 'ممنوع', sw: on, ico: customIcons[a.pkg] || a.icon, act: function () { var i = kids.apps.indexOf(a.pkg); if (i >= 0) kids.apps.splice(i, 1); else kids.apps.push(a.pkg); saveKids(); renderApps(); } };
      });
    });
  }
  function toggleKids() {
    if (!kids.on) {
      if (!kids.pin) { askPin('حدد رمز قفل لوضع الأطفال (٤ أرقام)', function (p) { if (p && p.length >= 4) { kids.pin = p; kids.on = true; saveKids(); applyKids(); toast('تم تشغيل وضع الأطفال'); } else toast('يجب أن يكون الرمز ٤ أرقام'); }); return; }
      if (!kids.apps.length) { toast('اختر تطبيقات الأطفال أولاً من الإعدادات', 4500); return; }
      kids.on = true; saveKids(); applyKids(); toast('تم تشغيل وضع الأطفال');
    } else {
      askPin('اكتب الرمز للخروج من وضع الأطفال', function (p) { if (p === kids.pin) { kids.on = false; saveKids(); applyKids(); toast('عادت الواجهة الكاملة'); } else if (p) toast('الرمز غلط'); });
    }
  }
  function kidsBeforeLaunch() {
    if (!kids.on) return true;
    var rem = kidsRemaining();
    if (rem <= 0) { toast('انتهى وقت المشاهدة اليوم 🌙', 4000); return false; }
    kids.launchAt = Date.now(); saveKids(); setTimeout(publishState, 50);
    if (HAS_ANDROID && kids.limit) A.kidsAlarm(Date.now() + rem * 60000, 'انتهى وقت المشاهدة', 'وقت الراحة يا بطل 🌙');
    return true;
  }
  function kidsOnResume() {
    if (!kids.launchAt) return;
    var mins = Math.round((Date.now() - kids.launchAt) / 60000), k = dayKey(new Date());
    kids.used[k] = (kids.used[k] || 0) + mins; kids.launchAt = 0;
    Object.keys(kids.used).forEach(function (d) { if (d !== k) delete kids.used[d]; });
    saveKids(); if (HAS_ANDROID) A.kidsCancel();
  }
  window.onKidsTimeUp = function () { kidsOnResume(); toast('انتهى وقت المشاهدة لليوم 🌙', 8000); };

  // ---------- PIN prompt ----------
  var pinCb = null;
  function askPin(title, cb) {
    qa('.modal').forEach(function (m) { m.classList.remove('on'); });
    pinCb = cb; $('pinTitle').textContent = title; $('pinInput').value = '';
    layer = 'pin'; $('pinModal').classList.add('on'); setTimeout(function () { $('pinInput').focus(); }, 50);
  }
  function pinKey(k) {
    if (k === 'ok') { var v = $('pinInput').value.trim(), cb = pinCb; $('pinInput').blur(); closeModal(); pinCb = null; if (cb) cb(v); }
    else if (k === 'back') { $('pinInput').blur(); closeModal(); pinCb = null; }
  }

  // ---------- Element style editor ----------
  var FONTS = [['الافتراضي', ''], ['تجوال', "'Tajawal'"], ['أميري', "'Amiri'"], ['كوفي', "'Kufi'"], ['نسخ', "'Noto Naskh Arabic'"]];
  var COLORS = [['الافتراضي', ''], ['أبيض', '#ffffff'], ['ذهبي', '#f6dc9b'], ['أخضر', '#5fd39a'], ['سماوي', '#7dd3fc'], ['وردي', '#f9a8d4'], ['أحمر', '#ff8b8b']];
  var BGS = [['بدون', ''], ['أسود', '0,0,0'], ['ذهبي', '160,120,30'], ['أخضر', '20,90,60'], ['أزرق', '20,50,120'], ['بنفسجي', '70,30,110'], ['أبيض', '255,255,255']];
  var SHAPES = [['الافتراضي', ''], ['مربع', 'square'], ['دائري الحواف', 'rounded'], ['دائري', 'circle'], ['مستطيل', 'rect']];
  var APP_SHAPES = [['دائري', 'circle'], ['مربع', 'square'], ['مربع ناعم (آيفون)', 'squircle'], ['سداسي', 'hexagon'], ['ورقة', 'leaf'], ['معيّن', 'diamond'], ['بيضوي', 'oval'], ['قطرة', 'drop'], ['ثماني', 'octagon'], ['بطاقة بحواف دائرية', 'rounded'], ['بطاقة مستطيلة', 'rect'], ['كبسولة', 'pill']];
  var RADIUS = { square: '6px', rounded: '30px', circle: '999px', rect: '0px' };
  function viewsFor(id) {
    if (id === 'row-apps') return [['الافتراضي', ''], ['الأسماء ظاهرة', 'names'], ['بدون عنوان', 'notitle']];
    if (id.indexOf('row-') === 0) return [['الافتراضي', ''], ['مضغوط', 'compact'], ['بدون عنوان', 'notitle']];
    if (id === 'wisdom') return [['الافتراضي', ''], ['النص فقط', 'textonly']];
    if (id === 'adhanbox') return [['الافتراضي', ''], ['الأذان الجاي فقط', 'nextonly']];
    return [['الافتراضي', '']];
  }
  function nameOf(list, v) { for (var i = 0; i < list.length; i++) if (list[i][1] === (v || '')) return list[i][0]; return list[0][0]; }
  function nextOf(list, v, dir) { var i = 0; for (var j = 0; j < list.length; j++) if (list[j][1] === (v || '')) i = j; return list[(i + (dir || 1) + list.length) % list.length][1]; }
  function openElementStyle(id, name) {
    function L() { return layout[id] || (layout[id] = { x: 0, y: 0, s: 1 }); }
    function d(k) { return k === 'ArrowRight' ? -1 : 1; }
    openList('تنسيق: ' + name, 'OK أو ← → للتغيير', function () {
      var l = L(), rows = [
        { label: 'تحريك بالأسهم', value: '✥', act: function () { closeModal(); layer = 'edit'; edit.stage = 'move'; editRender(); return false; } },
        { label: 'الحجم', value: nf.format(Math.round((l.s || 1) * 100)) + '٪', act: function (k) { l.s = Math.max(.5, Math.min(2, (l.s || 1) * (d(k) > 0 ? 1.05 : 1 / 1.05))); applyLayout(); } },
        { label: 'الخط', value: nameOf(FONTS, l.font), act: function (k) { l.font = nextOf(FONTS, l.font, d(k)); applyLayout(); } },
        { label: 'لون النص', value: nameOf(COLORS, l.color), act: function (k) { l.color = nextOf(COLORS, l.color, d(k)); applyLayout(); } },
        { label: 'لون الخلفية', value: nameOf(BGS, l.bg), act: function (k) { l.bg = nextOf(BGS, l.bg, d(k)); if (l.bg && l.alpha == null) l.alpha = 50; applyLayout(); } },
        { label: 'شفافية الخلفية', value: nf.format(l.alpha == null ? 50 : l.alpha) + '٪', act: function (k) { var a = l.alpha == null ? 50 : l.alpha; l.alpha = Math.max(0, Math.min(100, a + (d(k) > 0 ? 10 : -10))); if (!l.bg) l.bg = '0,0,0'; applyLayout(); } },
        { label: id === 'row-apps' ? 'شكل الأيقونات' : 'الشكل', value: id === 'row-apps' ? nameOf(APP_SHAPES, l.shape || 'rounded') : nameOf(SHAPES, l.shape), act: function (k) { if (id === 'row-apps') { l.shape = nextOf(APP_SHAPES, l.shape || 'circle', d(k)); applyLayout(); renderApps(); } else { l.shape = nextOf(SHAPES, l.shape, d(k)); applyLayout(); } } },
        { label: 'طريقة العرض', value: nameOf(viewsFor(id), l.view), act: function (k) { l.view = nextOf(viewsFor(id), l.view, d(k)); applyLayout(); nav.refresh(); } },
        { label: l.hidden ? 'إظهار العنصر' : 'إخفاء العنصر', value: l.hidden ? 'مخفي' : 'ظاهر', act: function () { l.hidden = !l.hidden; applyLayout(); } }
      ];
      if (id === 'row-apps') rows.push({ label: 'تغيير أيقونة تطبيق بصورة', value: '🖼', act: function () { closeModal(); closeEdit(); setMode('icon'); return false; } });
      rows.push({ label: 'إرجاع هذا العنصر للأصل', value: '↺', act: function () { delete layout[id]; applyLayout(); } });
      return rows;
    }, function () { layer = 'edit'; editRender(); });
  }

  // ---------- Main focus navigation ----------
  var layer = 'main';
  window.__setLayer = function (l) { layer = l; };
  window.__getLayer = function () { return layer; };
  window.__appsList = function (t, re) { openAppsList(t, re); };
  window.__closeFiles = function () { layer = 'main'; if (typeof nav !== 'undefined') nav.refresh(); };
  window.__getSettings = function () { return settings; };
  window.__bridgeAsync = function (m) { return HAS_ANDROID && A[m] ? bridgeAsync.apply(null, arguments) : Promise.resolve(''); };
  window.__fetchText = function (u) {
    var t0 = Date.now();
    return ((HAS_ANDROID && A.fetchList) ? bridgeAsync('fetchList', u) : getTextAny(u)).then(function (t) { noteNet(Date.now() - t0, String(t || '').indexOf('ERR:') !== 0); return t; });
  };
  window.__closeVod = function () { var m = document.getElementById('vodModal'); if (m) m.classList.remove('on'); layer = 'main'; if (typeof nav !== 'undefined') nav.refresh(); if (window.Home) window.Home.back(); };
  window.__closeChat = function () { var m = document.getElementById('chatModal'); if (m) m.classList.remove('on'); layer = 'main'; if (typeof nav !== 'undefined') nav.refresh(); };
  window.__closeHub = function () { layer = 'main'; if (typeof nav !== 'undefined') nav.refresh(); if (window.Home) window.Home.back(); };
  window.__closeLive = function () { var m = document.getElementById('liveModal'); if (m) m.classList.remove('on'); layer = 'main'; if (typeof nav !== 'undefined') nav.refresh(); if (window.Home) window.Home.back(); };
  var nav = (function () {
    var rowEls = qa('#content .row');
    var AR = rowEls.indexOf(document.getElementById('row-apps'));
    var r = AR, idx = rowEls.map(function () { return 0; }), moving = null, hfT = null;
    function homeRow() { return AR; }
    function goId(id) { var i = rowEls.indexOf(document.getElementById(id)); if (i >= 0) goRow(i); }
    function items(row) { return qa('.item', rowEls[row]); }
    function cur() { return items(r)[idx[r]]; }
    function apply() {
      qa('.item.focus').forEach(function (e) { e.classList.remove('focus'); });
      qa('.item.moving').forEach(function (e) { e.classList.remove('moving'); });
      var list = items(r); if (!list.length) return;
      if (idx[r] >= list.length) idx[r] = list.length - 1; if (idx[r] < 0) idx[r] = 0;
      var el = list[idx[r]]; el.classList.add('focus');
      rowEls.forEach(function (re, i) { re.classList.toggle('row-active', i === r); });
      if (moving && el.dataset.pkg === moving) el.classList.add('moving');
      if (r > 0) scrollTrack(r);
      osFocus(el);
      scrollPage();
      if (!PREVIEW) { clearTimeout(hfT); hfT = setTimeout(function () { try { localStorage.setItem('homeFocus', JSON.stringify({ r: r, i: idx[r] })); } catch (e) {} }, 350); }
    }
    function scrollTrack(row) {
      var track = rowEls[row].querySelector('.track'); if (!track) return;
      var list = items(row); if (!list.length) return;
      if (row === AR && osGrid()) {
        var ge = list[idx[row]], gy;
        gy = Math.max(0, ge.offsetTop - 210);
        track.style.transform = 'translateY(' + -gy + 'px)'; return;
      }
      var el = list[idx[row]];
      if (osLtr()) {
        var room = 1920 - rowEls[row].offsetLeft - 90, over = el.offsetLeft + el.offsetWidth - room;
        track.style.transform = 'translateX(' + -Math.max(0, over) + 'px)'; return;
      }
      var maxVisible = 1920 - 96 * 2 - 60, far = track.offsetWidth - el.offsetLeft;
      track.style.transform = 'translateX(' + (far > maxVisible ? far - maxVisible : 0) + 'px)';
    }
    function scrollPage() {
      if (layer === 'edit') return;
      if (osSkin()) { $('content').style.transform = ''; return; }
      var y = r <= Math.max(1, AR) ? 0 : -(rowEls[Math.min(r, rowEls.length - 2)].offsetTop - 300);
      $('content').style.transform = 'translateY(' + Math.min(0, y) + 'px)';
    }
    function centerX(el) { var b = el.getBoundingClientRect(); return b.left + b.width / 2; }
    function rowVisible(i) { var e = rowEls[i]; return e && e.offsetParent !== null && !e.hasAttribute('data-hidden'); }
    /* a maker's side rail (Samsung Tizen, Roku) is reached sideways, never by up and down */
    function isRail(i) { return !!rowEls[i] && rowEls[i].classList.contains('vrow') && rowVisible(i); }
    function railRow() { for (var i = 0; i < rowEls.length; i++) if (isRail(i)) return i; return -1; }
    var lastR = null;
    function toRail() { var R = railRow(); if (R < 0) return; lastR = r; r = R; apply(); }
    function leaveRail() {
      var t = lastR != null && rowVisible(lastR) && !isRail(lastR) ? lastR : AR;
      if (!rowVisible(t)) { for (var i = 0; i < rowEls.length; i++) if (rowVisible(i) && !isRail(i)) { t = i; break; } }
      goRow(t);
    }
    function railHome() { var R = rowEls.indexOf($('row-osbar')); if (R < 0) return; var l = items(R); for (var i = 0; i < l.length; i++) if (l[i].classList.contains('on')) idx[R] = i; }
    function arrow(k) {
      var ltr = osLtr(), fwd = ltr ? 'ArrowRight' : 'ArrowLeft';
      if (isRail(r)) {
        if (k === 'ArrowUp') moveH(-1); else if (k === 'ArrowDown') moveH(1); else if (k === fwd) leaveRail();
        return;
      }
      if (k === 'ArrowUp') { if (!moving && !gridMove(-1)) goRow(r - 1); return; }
      if (k === 'ArrowDown') { if (!moving && !gridMove(1)) goRow(r + 1); return; }
      var dir = k === fwd ? 1 : -1;
      if (dir < 0 && !moving && railRow() >= 0 && (idx[r] === 0 || (osGrid() && r === AR && idx[r] % osGrid() === 0))) { toRail(); return; }
      moveH(dir);
    }
    function goRow(newR, forceIdx) {
      var dir = newR < r ? -1 : 1;
      while (newR >= 0 && newR < rowEls.length && (!rowVisible(newR) || isRail(newR) || (osSkin() && !items(newR).length))) newR += dir;
      if (newR < 0 || newR >= rowEls.length) return;
      var from = cur(), list = items(newR); if (!list.length) return;
      if (forceIdx != null) idx[newR] = forceIdx;
      else if (from) { var x = centerX(from), best = 0, bd = 1e9; list.forEach(function (e, i) { var d = Math.abs(centerX(e) - x); if (d < bd) { bd = d; best = i; } }); idx[newR] = best; }
      r = newR; apply();
    }
    function moveH(dir) {
      var list = items(r); if (!list.length) return;
      if (moving && r === AR) {
        var vis = visibleApps(), i = idx[AR], j = i + dir; if (j < 0 || j >= vis.length) return;
        var ai = apps.indexOf(vis[i]), aj = apps.indexOf(vis[j]), tmp = apps[ai]; apps[ai] = apps[aj]; apps[aj] = tmp;
        idx[AR] = j; saveOrder(); renderApps(); return;
      }
      var n = idx[r] + dir; if (n < 0 || n >= list.length) return; idx[r] = n; apply();
    }
    function ok() {
      var el = cur(); if (!el) return;
      var kind = el.dataset.kind, id = el.dataset.id;
      if (kind === 'app') {
        var pkg = el.dataset.pkg;
        if (mode === 'move') { moving = moving ? null : pkg; if (!moving) toast('تم الحفظ'); apply(); return; }
        if (mode === 'hide') { var k = hidden.indexOf(pkg); if (k >= 0) hidden.splice(k, 1); else hidden.push(pkg); save('appHidden', hidden); renderApps(); return; }
        if (mode === 'kidsel') { var q = kids.apps.indexOf(pkg); if (q >= 0) kids.apps.splice(q, 1); else kids.apps.push(pkg); saveKids(); renderApps(); return; }
        if (mode === 'icon') { openPicker(pkg); return; }
        launchApp(pkg);
      } else if (kind === 'osb') { osAct(id);
      } else if (kind === 'top') {
        if (id === 'search') openSearch();
        else if (id === 'settings') { if (HAS_ANDROID) A.openSettings(); }
        else if (id === 'wifi') { if (HAS_ANDROID) A.openWifi(); }
        else if (id === 'edit') openEdit();
        else if (id === 'channels') { if (window.Live) window.Live.open(); }
        else if (id === 'matches') { if (window.Matches) window.Matches.open(); }
        else if (id === 'msgs') { if (window.Chat) window.Chat.open(); }
        else if (id === 'power') openPower();
        else if (id === 'saver') { if (!PREVIEW) startSaver(); }
        else if (id === 'bt') { if (HAS_ANDROID && A.openBluetooth) A.openBluetooth(); }
        else if (id === 'cast') { if (HAS_ANDROID && A.openCast && !A.openCast()) toast('لا يوجد استقبال Google Cast في هذه الشاشة'); }
        else if (id === 'net') { if (HAS_ANDROID && A.openNetwork) A.openNetwork(); }
        else if (id === 'sleep') { if (HAS_ANDROID) tvAction('tvsleep'); }
        else if (id === 'mute') { if (HAS_ANDROID) { A.volume(0); setTimeout(function () { renderTopbar(); nav.refresh(); }, 350); } }
        else if (id === 'mem') {
          if (!HAS_ANDROID || !A.memClean) return;
          toast('أنظف الذاكرة…');
          setTimeout(function () { var n = A.memClean(); toast(n < 0 ? 'تعذّر تنظيف الذاكرة' : n > 0 ? 'نُظّفت الذاكرة · تحرّر ' + nf.format(n) + ' م.ب' : 'الذاكرة نظيفة ✓'); }, 60);
        }
        else if (id.indexOf('tv') === 0 && HAS_ANDROID) tvAction(id);
      } else if (kind === 'tool') {
        if (id === 'bg') openPicker();
        else if (id === 'quran') openQuran();
        else if (id === 'themes') openThemes();
        else if (id === 'kids') toggleKids();
        else if (id === 'wiz') openWiz();
        else if (id === 'recap') openRecap();
        else if (id === 'party') openParty();
        else if (id === 'prefs') openSettings();
        else if (id === 'bgnext') nextBg();
        else if (id === 'move') { moving = null; setMode(mode === 'move' ? 'normal' : 'move'); if (mode === 'normal') goRow(rowEls.length - 1); }
        else if (id === 'hide') { setMode(mode === 'hide' ? 'normal' : 'hide'); if (mode === 'normal') goRow(rowEls.length - 1); }
        else if (id === 'city') { cityIdx = (cityIdx + 1) % window.CITIES.length; save('cityIdx', cityIdx); renderAdhan(); renderTools(); }
        else if (id === 'hijri') { hijriOffset = hijriOffset >= 1 ? -1 : hijriOffset + 1; save('hijriOffset', hijriOffset); tick(); renderOccasions(); renderTools(); toast('التاريخ الهجري: ' + $('hijri').textContent); }
        else if (id === 'refresh') { toast('جارٍ التحديث…'); loadApps(true); refreshMatches(true); refreshWeather(true); loadMine(); buildBgList(); showBg(); refreshDaily(); checkUpdate(false); }
      }
    }
    function gridMove(dir) {
      var c = osGrid(); if (!c || r !== AR || moving) return false;
      var list = items(AR), n = idx[AR] + dir * c; if (n < 0 || n >= list.length) return false;
      idx[AR] = n; apply(); return true;
    }
    function back() {
      if (moving) { moving = null; apply(); return; }
      if (mode !== 'normal') { var wasKidsel = mode === 'kidsel'; setMode('normal'); if (wasKidsel) toast('تم حفظ تطبيقات الأطفال (' + nf.format(kids.apps.length) + ')'); return; }
      r = homeRow(); idx[r] = 0; apply();
    }
    function restoreFocus() {
      try {
        var hf = JSON.parse(localStorage.getItem('homeFocus') || 'null');
        if (hf && typeof hf.r === 'number' && hf.r >= 0 && hf.r < rowEls.length && rowVisible(hf.r) && !isRail(hf.r)) goRow(hf.r, hf.i || 0);
      } catch (e) {}
    }
    return { refresh: apply, goRow: goRow, back: back, moveH: moveH, ok: ok, row: function () { return r; }, moving: function () { return moving; }, restoreFocus: restoreFocus,
      appsRow: function () { return AR; }, goId: goId, gridMove: gridMove, arrow: arrow, railHome: railHome, home: function () { moving = null; if (mode !== 'normal') setMode('normal'); r = homeRow(); idx[r] = 0; apply(); } };
  })();

  function keyName(e) {
    var k = e.key;
    if (k === 'Enter' || k === ' ' || e.keyCode === 23 || e.keyCode === 13) return 'ok';
    if (k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack') return 'back';
    if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight') return k;
    return null;
  }
  /* the number keys and the four colour keys of the remote: only the «قنواتي» screen uses them */
  function extKey(e) {
    var k = e.key, c = e.keyCode;
    if (/^[0-9]$/.test(k)) return 'd' + k;
    if (c >= 96 && c <= 105) return 'd' + (c - 96);
    if (k === 'ColorF0Red' || c === 403 || c === 183) return 'red';
    if (k === 'ColorF1Green' || c === 404 || c === 184) return 'green';
    if (k === 'ColorF2Yellow' || c === 405 || c === 185) return 'yellow';
    if (k === 'ColorF3Blue' || c === 406 || c === 186) return 'blue';
    return null;
  }
  var askCb = null;
  function askText(title, val, cb) {
    var m = $('askBox');
    if (!m) { m = document.createElement('div'); m.id = 'askBox'; m.className = 'modal'; m.innerHTML = '<div class="ask-c"><div class="ask-t"></div><input id="askIn" type="text" maxlength="30" autocomplete="off"><div class="ask-h">اكتب ثم اضغط OK للحفظ</div></div>'; document.body.appendChild(m); }
    m.querySelector('.ask-t').textContent = title; var i = $('askIn'); i.value = val || ''; askCb = cb;
    closeModal(); m.classList.add('on'); layer = 'ask'; setTimeout(function () { try { i.focus(); } catch (e) {} }, 60);
  }
  function askKey(k) {
    var i = $('askIn'); if (!i) { layer = 'main'; return; }
    if (k === 'ok') { var v = i.value.trim(), cb = askCb; i.blur(); askCb = null; closeModal(); if (cb) cb(v); }
    else if (k === 'back') { i.blur(); askCb = null; closeModal(); }
    else i.focus();
  }
  function handleKey(k) {
    lastInput = Date.now();
    if (qsOn) { stopQSaver(); return; }
    if (layer === 'ask') return askKey(k);
    if (layer === 'upd') { if (k === 'ok' && Date.now() < okBlock) return; clickSound(); return updKey(k); }
    if (layer === 'wiz') return wizKey(k);
    if (layer === 'prof') return profKey(k);
    if (layer === 'party') return partyKey(k);
    if (layer === 'recap') { closeRecap(); return; }
    if (saverOn) { stopSaver(); return; }
    if ($('pairBox').classList.contains('on')) { window.hidePair(); return; }
    if (k === 'ok' && Date.now() < okBlock) return;
    clickSound(); if (k === 'ok') pressFx();
    if (layer === 'chat') return window.Chat.key(k);
    if (layer === 'files') return window.Files.key(k);
    if (layer === 'home') return window.Home.key(k);
    if (layer === 'side' && window.Side) return window.Side.key(k);
    if (layer === 'hub') { if (window.Side && window.Side.hubKey(k)) return; return window.Hub.key(k); }
    if (layer === 'matches' && window.Matches) return window.Matches.key(k);
    if (layer === 'live') return window.Live.key(k);
    if (layer === 'vod') return window.Vod.key(k);
    if (layer === 'bg') return pickerKey(k);
    if (layer === 'power') return powerKey(k);
    if (layer === 'edit') return editKey(k);
    if (layer === 'list') return listKey(k);
    if (layer === 'search') return searchKey(k);
    if (layer === 'quran') return quranKey(k);
    if (layer === 'duas') return window.Duas.key(k);
    if (layer === 'pin') return pinKey(k);
    if (layer === 'nxs') return window.NXS.key(k);
    if (layer === 'nvs') return window.NVS.key(k);
    /* editing the screen but the keys went to a layer that is not showing (nothing open over the home): give them back to the editor */
    if (window.NX && NX.editing && NX.editing() && layer !== 'main' && !document.querySelector('.modal.on') && !(window.NXS && NXS.isOpen && NXS.isOpen()) && !document.body.classList.contains('side-open') && !document.body.classList.contains('hub-on')) { layer = 'main'; }
    if (window.NV && NV.on() && layer === 'main' && mode === 'normal') { NV.key(k); return; }
    if (window.NX && NX.on() && layer === 'main' && mode === 'normal') {
      /* Right that finds nothing further right (the edge of the screen) opens the side bar */
      var nf0 = k === 'ArrowRight' && window.Side && !NX.editing() ? document.querySelector('#nx .nxi.nxf') : null;
      NX.key(k);
      if (nf0 && document.querySelector('#nx .nxi.nxf') === nf0) window.Side.open();
      return;
    }
    if (k.indexOf('Arrow') === 0) nav.arrow(k);
    else if (k === 'ok') nav.ok();
    else if (k === 'back') nav.back();
  }
  /* hold OK on a button that has a second job (e.g. «مباشر»): a short press does the usual thing, a long press the other */
  var lpT = null, lpDone = false;
  document.addEventListener('keyup', function (e) {
    if (keyName(e) !== 'ok' || !lpT) return;
    clearTimeout(lpT); lpT = null; e.preventDefault(); handleKey('ok');
  });
  document.addEventListener('keydown', function (e) {
    if (keyName(e) === 'ok' && layer === 'files' && !saverOn && window.Files && !window.Files.typing()) {
      e.preventDefault();
      if (e.repeat || lpT) return;
      lpT = setTimeout(function () { lpT = null; lastInput = Date.now(); window.Files.key('long'); }, 650);
      return;
    }
    if (keyName(e) === 'ok' && layer === 'main' && !saverOn) {
      var lpEl = document.querySelector('.item.focus[data-lp]');
      if (lpEl) {
        e.preventDefault();
        if (e.repeat || lpT) return;
        lpT = setTimeout(function () { lpT = null; lastInput = Date.now(); osLong(lpEl); }, 650);
        return;
      }
    }
    var k = keyName(e);
    var ae = document.activeElement, typing = ae && ae.tagName === 'INPUT' && !(layer === 'hub' && ae.id === 'hbSearch' && window.Hub && window.Hub.typing && !window.Hub.typing());
    if (typing && k !== 'ok' && k !== 'back' && k !== 'ArrowDown' && k !== 'ArrowUp') { lastInput = Date.now(); return; }
    if (typing && k === 'back' && e.key === 'Backspace') { lastInput = Date.now(); return; }
    if (!k && !typing && layer === 'hub' && !saverOn) { var xk = extKey(e); if (xk) { e.preventDefault(); lastInput = Date.now(); window.Hub.key(xk); return; } }
    if (!k && !typing && layer === 'files' && !saverOn) { var fk = extKey(e); if (fk) { e.preventDefault(); lastInput = Date.now(); window.Files.key(fk); return; } }
    if (!k) { lastInput = Date.now(); if (saverOn) stopSaver(); if (qsOn) stopQSaver(); return; }
    e.preventDefault();
    /* one press = one move: a remote that sends the same arrow twice in a blink, or a held key repeating faster than the screen can draw, is not two presses */
    if (k.indexOf('Arrow') === 0) { var nt = Date.now(); if (nt - lastArrowT < (e.repeat ? 130 : 55)) return; lastArrowT = nt; }
    /* the same for OK: DPAD_CENTER and ENTER (or a remote's echo, up to a third of a second later) are one press — this made every OK in قنواتي count twice */
    if (k === 'ok') { var ot = Date.now(); if (ot - lastOkT < (e.repeat ? 300 : 360)) return; lastOkT = ot; }
    handleKey(k);
  });
  var lastArrowT = 0, lastOkT = 0;

  window.__refreshBadges = function () { renderApps(); };
  window.__appsChanged = function () { loadApps(true); };
  window.__noteNet = noteNet;
  window.__openWiz = openWiz; window.__openRecap = openRecap; window.__openParty = openParty;
  /* the remote's INPUT / SOURCE button opens the source picker from the home screen (before, it only worked once «المداخل» was opened by hand) */
  window.__tvInput = function () {
    if (!HAS_ANDROID || !IS_TV) return;
    if (layer !== 'main') { if (layer === 'live' || layer === 'vod' || layer === 'hub' || layer === 'matches' || layer === 'home' || layer === 'chat' || layer === 'files') return; closeModal(); }
    tvAction('tvinput');
  };
  window.remoteKey = function (k) { handleKey(k); };
  /* ---------- touch screens: a tap opens what is under the finger (touch.js listens, this knows the screens) ---------- */
  function tapAt(t) {
    function up(sel) { var e = t; while (e && e !== document.body && e.nodeType === 1) { if (e.matches && e.matches(sel)) return e; e = e.parentNode; } return null; }
    lastInput = Date.now();
    if (qsOn) { stopQSaver(); return true; }
    if (saverOn) { stopSaver(); return true; }
    if (layer === 'nxs') return window.NXS.tap(t);
    if (layer === 'nvs') return window.NVS.tap(t);
    var el;
    if (layer === 'main') {
      if (window.NV && NV.on() && mode === 'normal') return NV.tap(t);
      if (window.NX && NX.on() && mode === 'normal') return NX.tap(t);
      el = up('#content .item'); if (!el) return false;
      var rows = qa('#content .row');
      for (var r = 0; r < rows.length; r++) { var i = qa('.item', rows[r]).indexOf(el); if (i >= 0) { nav.goRow(r, i); nav.ok(); return true; } }
      return false;
    }
    if (layer === 'list') { el = up('#lmInner .lrow'); if (el && !el.classList.contains('head')) { lm.idx = qa('#lmInner .lrow').indexOf(el); renderList(); listKey('ok'); } return !!el; }
    if (layer === 'duas') { el = up('#duasModal [data-z]'); return el ? window.Duas.tap(el) : false; }
    if (layer === 'quran' && window.Mushaf && Mushaf.isOpen()) return Mushaf.tap(t);
    if (layer === 'quran') { el = up('#quranModal [data-z]'); if (el) { var zi = +el.getAttribute('data-i') || 0; qm.z = el.getAttribute('data-z'); if (qm.z === 'rec') qm.rec = zi; else if (qm.z === 'bar') qm.btn = zi; else qm.idx = zi; quranFocus(); quranKey('ok'); } return !!el; }
    if (layer === 'bg') { el = up('#bgGridInner .mitem'); if (el) { picker.idx = +el.getAttribute('data-i') || 0; pickerFocus(); pickerKey('ok'); } return !!el; }
    if (layer === 'power') { el = up('#powerBox .pbtn'); if (el) { power.idx = qa('#powerBox .pbtn').indexOf(el); powerFocus(); powerKey('ok'); } return !!el; }
    if (layer === 'search') { el = up('#searchInput'); if (el) { el.focus(); return true; } }
    return false;
  }
  window.openQuran = function () { openQuran(); };
  if (window.Mushaf) Mushaf.init({
    toast: function (t) { toast(t); },
    surahName: function (i) { return 'سورة ' + window.SURAHS[i]; },
    now: function () { var st = qStatus(), r = qRec(qm.playRec >= 0 ? qm.playRec : qRecIdx()) || []; return { s: (st.state === 'playing' || st.state === 'paused' || st.state === 'loading') ? qm.playing : -1, state: st.state || '', pos: st.pos || 0, dur: st.dur || 0, reciter: r[0] || '' }; },
    toggle: function () { var st = qStatus(); if (!HAS_ANDROID || !st.state || st.state === 'stopped' || st.state === 'ended' || st.state === 'error') { if (qm.playing >= 0 || qm.idx >= 0) playSurah(qm.playing >= 0 ? qm.playing : qm.idx); } else A.quranToggle(); },
    next: function () { var n = qStep(qm.playing >= 0 ? qm.playing : -1, 1, qRecIdx()); if (n >= 0) playSurah(n); },
    prev: function () { var p = qStep(qm.playing >= 0 ? qm.playing : 114, -1, qRecIdx()); if (p >= 0) playSurah(p); },
    closed: function () { quranPaint(); }
  });
  window.__touchApi = { tap: tapAt, key: function (k) { handleKey(k); }, home: function () { window.onHomePressed(); }, layer: function () { return layer; } };
  window.onBackKey = function () { handleKey('back'); };
  window.__okBlock = function (ms) { okBlock = Date.now() + ms; };
  window.onHomePressed = function () {
    lastInput = Date.now(); if (saverOn) stopSaver(); if (qsOn) stopQSaver();
    try { if (window.Hub && window.Hub.on && window.Hub.on()) window.Hub.close(); } catch (e) {}
    document.body.classList.remove('hub-on');
    /* Home: no channel keeps playing over the home screen */
    try { if (HAS_ANDROID && A.previewStop) A.previewStop(); } catch (e) {}
    if (layer === 'upd') updClose();   /* the update window first, then the settings page it may have been opened from */
    if (inSet() && window.NXS) NXS.close();
    /* Home while editing the screen = save and leave the edit mode (whatever step of the edit it was in) */
    if (window.NX && NX.editing && NX.editing()) { NX.edit(false); toast('تم حفظ التعديلات'); }
    if (layer === 'edit' || document.body.classList.contains('editing-mode')) { if (layer !== 'edit') closeModal(); closeEdit(); } else if (layer !== 'main') closeModal();
    nav.home();
    if (window.NX && NX.on()) NX.home();
    if (window.NV && NV.on()) NV.home();   /* also keeps what was being moved */
  };
  window.onAppResume = function () {
    lastInput = Date.now(); if (saverOn) stopSaver(); if (qsOn) stopQSaver();
    var us = updState(); if (us === 100 && layer === 'main') setTimeout(askInstall, 600); else if (us >= 0) updBar(us);
    kidsOnResume(); renderApps();
    tick(); renderAdhan(); renderWisdom(); loadApps(false); refreshMatches(false); refreshDaily(); refreshWeather(false); renderNowPlaying();
    try { if (window.__hubResume) window.__hubResume(); } catch (e) {}
    try { if (window.Files && window.Files.on()) window.Files.resume(); } catch (e) {}
  };

  window.__greetKey = function () { return true; };

  // ---------- v26: live data and actions for the fifteen interfaces (nx.js) and the settings app (nxs.js) ----------
  var fmtL = {
    hm: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ }),
    h24: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }),
    wd: new Intl.DateTimeFormat('ar-IQ', { weekday: 'long', timeZone: TZ }),
    greg: new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }),
    dm: new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', timeZone: TZ }),
    mon: new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { month: 'long', timeZone: TZ }),
    dom: new Intl.DateTimeFormat('en-US', { day: 'numeric', timeZone: TZ }),
    hij: new Intl.DateTimeFormat('ar-u-ca-' + HCAL + '-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }),
    hijDM: new Intl.DateTimeFormat('ar-u-ca-' + HCAL + '-nu-latn', { day: 'numeric', month: 'long', timeZone: TZ }),
    hijMY: new Intl.DateTimeFormat('ar-u-ca-' + HCAL + '-nu-latn', { month: 'long', year: 'numeric', timeZone: TZ }),
    hour: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ })
  };
  function hShift(d) { return new Date(d.getTime() + hijriOffset * DAY); }
  function h12(h) { h = ((h % 24) + 24) % 24; var H = Math.floor(h), M = Math.round((h - H) * 60); if (M === 60) { H = (H + 1) % 24; M = 0; } return (H % 12 || 12) + ':' + (M < 10 ? '0' : '') + M; }
  function hrsL(n) { return n === 1 ? 'ساعة' : n === 2 ? 'ساعتين' : n <= 10 ? n + ' ساعات' : n + ' ساعة'; }
  function minsL(n) { return n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتين' : n <= 10 ? n + ' دقائق' : n + ' دقيقة'; }
  function leftL(n) { return n === 0 ? 'اليوم' : n === 1 ? 'غداً' : n === 2 ? 'بعد يومين' : 'بعد ' + n + (n <= 10 ? ' أيام' : ' يوم'); }
  var NX_TOP_G = { matches: 'ball', search: 'search', msgs: 'chat', wifi: 'wifi', power: 'power', tvinput: 'input', sleep: 'timer', saver: 'moon', settings: 'gear', mute: 'mute', tvpic: 'pic', tvsound: 'vol', tvdim: 'dim', net: 'globe', bt: 'bt', cast: 'cast', mem: 'broom', channels: 'tv', edit: 'edit' };
  var wisdomShift = 0;
  /* a long app name would make its tile taller than the others and push its icon up: names are cut to one short line */
  function shortLabel(t) { t = String(t || '').replace('الأفلام والمسلسلات', 'أفلام ومسلسلات'); if (t.length <= 16) return t; var c = t.slice(0, 15), sp = c.lastIndexOf(' '); return (sp > 7 ? c.slice(0, sp) : c.slice(0, 14)) + '…'; }
  function ownerName() { var n = String(settings.owner || '').trim(); return n.indexOf('مؤمل') >= 0 ? '' : n; }
  function ownerPic() { return customIcons.__me || (settings.os && settings.os.avatar) || ''; }
  function nxData() {
    var now = new Date(), F = window.FAITH || { rel: 'muslim', sect: 'shia', shia: true, muslim: true };
    var hm = fmtL.hm.format(now), m12 = hm.match(/(\d+):(\d+)\s*([AP]M)?/) || [0, '12', '00', 'AM'], h24 = fmtL.h24.format(now).replace(/^24/, '00');
    var H = +h24.split(':')[0], Mi = +h24.split(':')[1], nowH = nowHoursBaghdad();
    var city = (window.CITIES[cityIdx] || window.CITIES[0])[0];
    /* prayers: all six shown; the «next» one follows the adhan times of the user's school */
    var pr = [], nextP = null, t = window.PRAY ? prayerFor(now) : null;
    if (t) {
      var all = [['الفجر', t.fajr, 1], ['الشروق', t.sunrise, 0], ['الظهر', t.dhuhr, 1], ['العصر', t.asr, F.shia ? 0 : 1], ['المغرب', t.maghrib, 1], ['العشاء', t.isha, F.shia ? 0 : 1]];
      all.forEach(function (p) { if (!nextP && p[2] && p[1] > nowH) nextP = p; });
      var left;
      if (!nextP) { var tm = prayerFor(new Date(now.getTime() + DAY)); nextP = ['الفجر', tm.fajr, 1]; left = tm.fajr + 24 - nowH; } else left = nextP[1] - nowH;
      all.forEach(function (p) { pr.push({ n: p[0], t: h12(p[1]), min: Math.round(p[1] * 60), on: p[0] === nextP[0], past: p[1] < nowH && p[0] !== nextP[0] }); });
      var mins = Math.max(0, Math.round(left * 60)), lh = Math.floor(mins / 60), lm = mins % 60;
      nextP = { n: nextP[0], t: h12(nextP[1]), min: Math.round(nextP[1] * 60) + (nextP[1] < nowH ? 1440 : 0), left: lh > 0 ? hrsL(lh) + (lm ? ' و ' + minsL(lm) : '') : minsL(lm),
        short: (lh < 10 ? '0' : '') + lh + ':' + (lm < 10 ? '0' : '') + lm, leftNum: lh > 0 ? lh : lm, leftUnit: lh > 0 ? (lh <= 10 && lh > 2 ? 'ساعات' : 'ساعة') : 'دقيقة' };
    } else nextP = { n: '', t: '', min: 0, left: '', short: '', leftNum: '', leftUnit: '' };
    /* weather */
    var wc = load('wxCache', null), wx = null;
    if (wc && wc.d && wc.d.current) {
      var code = wc.d.current.weather_code, dd = wc.d.daily || {};
      wx = { t: Math.round(wc.d.current.temperature_2m) + '°', d: wx_(code)[1], ic: RAIN_CODES.indexOf(code) >= 0 ? 'rain' : code >= 2 ? 'cloud' : 'sun',
        hi: dd.temperature_2m_max ? Math.round(dd.temperature_2m_max[0]) + '°' : '', lo: dd.temperature_2m_min ? Math.round(dd.temperature_2m_min[0]) + '°' : '' };
    }
    /* ayah / hadith of the moment */
    var wl = window.WISDOM || [], w = wl.length ? wl[(Math.floor(Date.now() / qms()) + wisdomShift) % wl.length] : null;
    var verse = w ? { text: w[0], src: w[1], kind: w[2] === 'ayah' ? 'ayah' : 'say' } : null;
    var wt = !w ? '' : w[2] === 'ayah' ? 'آية اليوم' : w[2] === 'verse' ? 'من الكتاب المقدس' : w[2] === 'saying' ? 'حكمة اليوم' : 'حديث شريف';
    /* occasions */
    var occ = computeOccasions().slice(0, 8).map(function (o) { return { name: o.name, kind: o.kind, left: leftL(o.left), date: o.greg ? fmtL.dm.format(o.date) : fmtL.hijDM.format(hShift(o.date)) }; });
    /* sport: a live match first, then the coming ones */
    var live = null, lv = liveList.filter(function (m) { return !m.pre; })[0];
    if (lv) live = { h: lv.h, a: lv.a, hs: lv.hs, as: lv.as, clk: (String(lv.clk || '').match(/^\d+$/) ? lv.clk + "'" : lv.clk || ''), lg: lv.lg || '', state: 'in' };
    var ms = matches.filter(function (m) { return Date.parse(m.date) > Date.now() - 3 * 3600000; }).slice(0, 6).map(function (m) {
      var d = new Date(m.date), rd = relDay(d);
      return { h: m.home.name, a: m.away.name, hs: m.home.score || '0', as: m.away.score || '0', state: m.state === 'in' ? 'in' : 'pre', clk: m.clock || '', lg: m.league || '', when: (rd || fmtL.wd.format(d)) + ' ' + fmtL.hour.format(d).replace(' AM', ' ص').replace(' PM', ' م') };
    });
    if (!live) live = ms.filter(function (m) { return m.state === 'in'; })[0] || null;
    var nw = (newsOn() ? newsItems : []).map(function (n) { return { t: n.t, img: n.img, d: n.d ? String(n.d).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }) : '', src: newsLabel }; });
    /* apps (with «إعدادات الواجهة») and the quick buttons */
    var vis = visibleApps().filter(function (a) { return a.pkg !== UI_PKG; });
    if (!kids.on) { var bi = -1; vis.forEach(function (a, i) { if (a.pkg === LIVE_PKG || a.pkg === VOD_PKG || a.pkg === CHAT_PKG) bi = i; }); vis.splice(bi + 1, 0, UI_APP); }   /* always there, right after قنواتي / الأفلام / تواصل */
    var appsL = vis.map(function (a) {
      var isNew = (a.pkg === LIVE_PKG && window.Live && window.Live.hasNew && window.Live.hasNew()) || (a.pkg === VOD_PKG && window.Vod && window.Vod.hasNew && window.Vod.hasNew()) || (a.pkg === CHAT_PKG && window.Chat && window.Chat.unread && window.Chat.unread() > 0);
      return { pkg: a.pkg, label: shortLabel(appName(a)), isNew: !!isNew, custom: customIcons[a.pkg] || (settings.iconMode === 'app' && a.icon ? a.icon : ''), icon: customIcons[a.pkg] || a.icon || '', banner: a.banner || '', color: a.color || '' };
    });
    var qIds = (settings.topTools && settings.topTools.length ? settings.topTools.slice() : ['search', 'msgs', 'wifi', 'power']).filter(function (id) { return TOP_TOOLS[id] && !(id === 'cast' && !castOk()) && id !== 'edit' && id !== 'channels' && !(id === 'saver' && settings.saverOn === false); });
    if (IS_TV && inputsOn() && qIds.indexOf('tvinput') < 0) qIds.unshift('tvinput');
    if (kids.on) qIds = [];
    var quick = qIds.slice(0, 5).map(function (id) { var l = TOP_TOOLS[id][0]; if (id === 'sleep') l = tvSleepLabel(); if (id === 'msgs' && window.Chat && window.Chat.unread() > 0) l += ' (' + window.Chat.unread() + ')'; return { id: id, l: l, g: NX_TOP_G[id] || 'grid' }; });
    /* the Quran player and «continue» */
    var qs = {}; try { qs = HAS_ANDROID ? JSON.parse(A.quranStatus()) : {}; } catch (e) {}
    var qOn = qs.state === 'playing' || qs.state === 'paused' || qs.state === 'loading';
    var rec = recentApps()[0], recA = rec && apps.filter(function (a) { return a.pkg === rec; })[0];
    var resume = qOn ? { t: qs.title || 'القرآن الكريم', s: qs.state === 'paused' ? 'متوقف مؤقتاً · OK للتشغيل' : 'OK للإيقاف المؤقت', p: 45 } : recA ? { t: appName(recA), s: 'آخر ما فتحته · OK للمتابعة', p: 60 } : { t: 'قنواتي', s: 'القنوات المجانية · OK للفتح', p: 20 };
    /* this Hijri month, for the calendar */
    var hn = hijriNum(now), d1 = new Date(now.getTime() - (hn.d - 1) * DAY), days = [], marks = {};
    (window.OCCASIONS || []).forEach(function (o) { if (o[0] === hn.m) marks[o[1]] = o[3]; });
    for (var i = 0; i < 30; i++) { var dd2 = new Date(d1.getTime() + i * DAY), hx = hijriNum(dd2); if (hx.m !== hn.m) break; days.push({ h: hx.d, g: +fmtL.dom.format(dd2), today: hx.d === hn.d, mark: marks[hx.d] || '' }); }
    var wd1 = new Date(d1.getTime() + 3 * 3600000).getUTCDay();
    var tb = load('nxTasbih', { n: 0, i: 0 }) || { n: 0, i: 0 };
    return {
      time: { hm: m12[1] + ':' + m12[2], ap: m12[3] === 'PM' ? 'م' : 'ص', h24: h24, hh: ('0' + m12[1]).slice(-2), mm: m12[2], h: H },
      h12: H % 12, mi: Mi, nowMin: H * 60 + Mi, day: fmtL.wd.format(now), greg: fmtL.greg.format(now), hijri: fmtL.hij.format(hShift(now)).replace(/\s*هـ\s*$/, ''),
      month: fmtL.mon.format(now), dom: fmtL.dom.format(now), city: city, net: navigator.onLine === false ? 'غير متصل' : 'متصل',
      owner: { name: ownerName(), pic: ownerPic() }, align: settings.appAlign === 'left' ? 'l' : settings.appAlign === 'right' ? 'r' : '',
      prayers: F.muslim ? pr : [], next: nextP, wx: wx, verse: verse, wisdomTitle: wt, occ: occ,
      occTitle: F.rel === 'christian' ? 'الأعياد والمناسبات' : F.shia ? 'مناسبات أهل البيت (ع)' : 'المناسبات الإسلامية',
      live: live, matches: ms.filter(function (m) { return !live || m.h !== live.h; }), news: nw, apps: appsL, quick: quick,
      quran: { on: qOn, name: qs.title || '', reciter: (window.RECITERS && window.RECITERS[settings.reciter || 0] || [''])[0] }, resume: resume,
      cal: { name: fmtL.hijMY.format(hShift(now)).replace(/\s*هـ\s*$/, '') + ' هـ', start: (wd1 + 1) % 7, days: days },
      tasbih: { n: tb.n, i: tb.i, list: [['سبحان الله', 33], ['الحمد لله', 33], ['الله أكبر', 34]] },
      dua: F.shia ? 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ' : F.muslim ? 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ' : '',
      adhanMode: { sound: 'تنبيه الأذان بالصوت', banner: 'تنبيه الأذان بدون صوت', off: 'تنبيه الأذان متوقف' }[settings.adhanMode] || '',
      bgThumb: bgCur || '', kids: !!kids.on
    };
  }
  function wx_(code) { return wx(code); }
  function topAct(id) {
    if (id === 'search') openSearch();
    else if (id === 'settings') { if (HAS_ANDROID) A.openSettings(); }
    else if (id === 'wifi') { if (HAS_ANDROID) A.openWifi(); }
    else if (id === 'edit') openEdit();
    else if (id === 'channels') { if (window.Live) window.Live.open(); }
    else if (id === 'matches') { if (window.Matches) window.Matches.open(); }
    else if (id === 'msgs') { if (window.Chat) window.Chat.open(); }
    else if (id === 'power') openPower();
    else if (id === 'saver') { if (!PREVIEW) startSaver(); }
    else if (id === 'bt') { if (HAS_ANDROID && A.openBluetooth) A.openBluetooth(); }
    else if (id === 'cast') { if (HAS_ANDROID && A.openCast && !A.openCast()) toast('لا يوجد استقبال Google Cast في هذه الشاشة'); }
    else if (id === 'net') { if (HAS_ANDROID && A.openNetwork) A.openNetwork(); }
    else if (id === 'sleep') { if (HAS_ANDROID) { tvAction('tvsleep'); setTimeout(function () { if (window.NX) NX.refresh(); }, 400); } }
    else if (id === 'mute') { if (HAS_ANDROID) A.volume(0); }
    else if (id === 'mem') { if (HAS_ANDROID && A.memClean) { toast('أنظف الذاكرة…'); setTimeout(function () { var n = A.memClean(); toast(n < 0 ? 'تعذّر تنظيف الذاكرة' : n > 0 ? 'تحرّر ' + nf.format(n) + ' م.ب' : 'الذاكرة نظيفة'); }, 60); } }
    else if (id.indexOf('tv') === 0 && HAS_ANDROID) tvAction(id);
  }
  /* a tool of the top bar as a shortcut of the new interfaces */
  function nvToolOk(id) { return id === 'cast' ? castOk() : !(TOP_TOOLS[id][2] && !IS_TV && !PREVIEW) || id === 'tvinput' || id === 'saver'; }
  function nvTool(id) {
    if (!TOP_TOOLS[id] || !nvToolOk(id)) return null;
    var n = id === 'sleep' ? tvSleepLabel() : TOP_TOOLS[id][0], u = id === 'msgs' && window.Chat ? window.Chat.unread() : 0;
    return { n: u > 0 ? n + ' (' + u + ')' : n, ic: NX_TOP_G[id] || 'grid' };
  }
  function nxWidget(id) {
    if (id.indexOf('h:') === 0) {
      var h = id.slice(2), S = window.Side, HB = window.Hub;
      if (h === 'm' && S) return S.go(1);
      if (h === 's' && S) return S.go(2);
      if (h === 'live' && S) return S.go(3);
      if (h === 'my' && S) return S.go(6);
      if (h === 'apps') return openAppsList('كل التطبيقات', null);
      if (h === 'games') return openAppsList('الألعاب', /game|xbox|geforce|boosteroid|steam|moonlight|luna|play\.games|pubg|fifa|emulat/i);
      if (h === 'set') { if (window.NXS) NXS.open(); return; }
      if (h === 'resume' && HB) return HB.resume();
      if (/^c\d+$/.test(h) && HB) return HB.playCard(+h.slice(1));
      if (h === 'search') return openSearch();
      if (h === 'home') { if (window.NX) NX.home(); return; }
      return;
    }
    if (id === 'health') { if (window.NXS) NXS.open('health'); return; }
    if (id === 'pray') { if (window.NXS) NXS.open('adhan'); }
    else if (id === 'quran') openQuran();
    else if (id === 'verse') { wisdomShift++; NX.refresh(); }
    else if (id === 'clock') { if (!PREVIEW) startSaver(); }
    else if (id === 'wx') {
      refreshWeather(true);
      var wc = load('wxCache', null), j = wc && wc.d;
      openList('الطقس · ' + (window.CITIES[cityIdx] || window.CITIES[0])[0], '', function () {
        var rows = [];
        if (j && j.daily && j.daily.time) for (var i = 0; i < j.daily.time.length; i++) { var d = new Date(j.daily.time[i] + 'T12:00:00+03:00'); rows.push({ label: (i === 0 ? 'اليوم' : fmtWd.format(d)) + ' · ' + wx(j.daily.weather_code[i])[1], value: nf.format(Math.round(j.daily.temperature_2m_max[i])) + '° / ' + nf.format(Math.round(j.daily.temperature_2m_min[i])) + '°', act: function () {} }); }
        if (!rows.length) rows.push({ label: 'يظهر الطقس عند الاتصال بالإنترنت', value: '', act: function () {} });
        rows.push({ label: 'تغيير المدينة', value: (window.CITIES[cityIdx] || window.CITIES[0])[0], act: function (k) { cityIdx = (cityIdx + (k === 'ArrowRight' ? -1 : 1) + window.CITIES.length) % window.CITIES.length; save('cityIdx', cityIdx); renderAdhan(); refreshWeather(true); scheduleAll(); } });
        return rows;
      });
    }
    else if ((id === 'match' || id === 'matches') && window.Matches) window.Matches.open();
    else if (id === 'match' || id === 'matches') {
      openList('المباريات', 'مباشر وقادمة', function () {
        var d = nxData(), rows = [];
        if (d.live) rows.push({ label: '● مباشر · ' + d.live.h + ' ' + d.live.hs + ' - ' + d.live.as + ' ' + d.live.a, value: d.live.clk, act: function () {} });
        d.matches.forEach(function (m) { rows.push({ label: m.h + ' × ' + m.a + (m.lg ? ' · ' + m.lg : ''), value: m.when, act: function () {} }); });
        if (!rows.length) rows.push({ label: 'لا توجد مباريات قريبة، أو الإنترنت غير متصل', value: '', act: function () {} });
        rows.push({ label: 'تحديث المباريات', value: '↻', act: function () { refreshMatches(true); refreshLive(); toast('جارٍ التحديث…'); } });
        return rows;
      });
    }
    else if (id === 'news') {
      openList('الأخبار', newsLabel || 'آخر الأخبار', function () {
        var rows = newsItems.map(function (n) { return { label: n.t, desc: n.s ? n.s.slice(0, 140) + (n.s.length > 140 ? '…' : '') : '', value: n.d || '', act: function () { openStory(n); return false; } }; });
        if (!rows.length) rows.push({ label: 'تظهر الأخبار هنا عند الاتصال بالإنترنت', value: '', act: function () {} });
        rows.push({ label: 'تحديث الأخبار', value: '↻', act: function () { refreshNews(true); toast('جارٍ التحديث…'); } });
        return rows;
      });
    }
    else if (id === 'occ') {
      openList(nxData().occTitle, 'المناسبات القادمة', function () {
        return computeOccasions().slice(0, 20).map(function (o) { return { label: o.name, value: daysLeftText(o.left), act: function () {} }; });
      });
    }
    else if (id === 'resume') {
      var qs = {}; try { qs = HAS_ANDROID ? JSON.parse(A.quranStatus()) : {}; } catch (e) {}
      if (qs.state === 'playing' || qs.state === 'paused') { if (HAS_ANDROID && A.quranToggle) A.quranToggle(); setTimeout(function () { NX.refresh(); }, 400); return; }
      var rec = recentApps()[0]; if (rec) launchApp(rec); else if (window.Live) window.Live.open();
    }
    else if (id === 'tasbih') {
      var tb = load('nxTasbih', { n: 0, i: 0 }) || { n: 0, i: 0 }, lim = [33, 33, 34][tb.i] || 33;
      tb.n++; if (tb.n >= lim) { tb.n = 0; tb.i = (tb.i + 1) % 3; toast(tb.i === 0 ? 'تقبّل الله ✨' : 'انتقل للذكر التالي'); }
      save('nxTasbih', tb); NX.refresh();
    }
  }
  var nxApi = {
    data: nxData, launch: function (pkg) { launchApp(pkg); }, top: topAct, widget: nxWidget,
    cats: nxsCats, setLayer: function (l) { layer = l; }, getLayer: function () { return layer; }, version: function () { return appVersion(); },
    skinName: function () { var k = settings.skin || 'classic'; if (window.NV && NV.has(k)) return NV.name(k); if (window.NX && NX.has(k)) return NX.names[k]; for (var i = 0; i < OS_NAMES.length; i++) if (OS_NAMES[i][0] === k) return OS_NAMES[i][1]; return 'الكلاسيكية'; },
    restoreSkin: restoreSkin, refreshNav: function () { nav.refresh(); },
    pos: function () { return settings.nxPos || {}; }, setPos: function (p) { settings.nxPos = p; saveSettings(); },
    extra: function () { return JSON.parse(JSON.stringify(settings.nxExtra || {})); }, setX: function (x) {
      /* a health widget deleted by hand stays deleted on that interface */
      var old = settings.nxExtra || {}; Object.keys(old).forEach(function (sk) { var had = (old[sk] || []).some(function (e) { return e.t === 'health'; }), has = (x[sk] || []).some(function (e) { return e.t === 'health'; }); if (had && !has) { settings.hwDel = settings.hwDel || {}; settings.hwDel[sk] = 1; } });
      settings.nxExtra = x; saveSettings(); },
    toast: function (t) { toast(t); },
    /* edit mode: hide / show again. Apps share the one hidden list (same as «إخفاء التطبيقات»); every other part is per interface */
    qnow: function () {
      var st = {}; try { st = HAS_ANDROID ? JSON.parse(A.quranStatus()) : {}; } catch (e) {}
      var on = st.state === 'playing' || st.state === 'paused' || st.state === 'loading', ri = qm.playRec >= 0 ? qm.playRec : qRecIdx(), r = qRec(ri) || [];
      return { on: on, state: st.state || '', pos: st.pos || 0, dur: st.dur || 0, name: on && qm.playing >= 0 ? 'سورة ' + window.SURAHS[qm.playing] : on ? (st.title || '').split(' · ')[0] : '', reciter: r[0] || '', img: r[4] || '' };
    },
    hidApps: function () { return hidden; },
    toggleApp: function (pkg) { var x = hidden.indexOf(pkg); if (x >= 0) hidden.splice(x, 1); else hidden.push(pkg); save('appHidden', hidden); renderApps(); return x < 0; },
    hid: function () { return settings.nxHid || {}; }, setHid: function (h) { settings.nxHid = h; saveSettings(); },
    /* edit mode on the home: move an app one place (dir -1 = towards the start) */
    moveApp: function (pkg, dir) {
      var shown = visibleApps().filter(function (a) { return a.pkg !== UI_PKG; }).map(function (a) { return a.pkg; }), j = shown.indexOf(pkg), t = j + dir;
      if (j < 0 || t < 0 || t >= shown.length) return;
      shown.splice(j, 1); shown.splice(t, 0, pkg);
      order = shown.concat(apps.map(function (a) { return a.pkg; }).filter(function (p) { return shown.indexOf(p) < 0; }));
      save('appOrder', order); apps = sortApps(apps); renderApps();
    }
  };
  if (window.NV) NV.init({
    data: nxData, launch: function (pkg) { launchApp(pkg); }, top: topAct,
    health: function () { return Date.now() - hw.t > 60000 ? hwRead() : hw.i; },
    photos: function () { return mine; }, wisdomSec: function () { return settings.wisdomSec; },
    cfg: function () { return settings.nv || {}; }, setCfg: function (c) { settings.nv = c; saveSettings(); },
    skin: function () { return settings.skin; }, setSkin: function (id) { skinSaved = null; settings.skin = id; saveSettings(); },
    toast: function (t) { toast(t); }, setLayer: function (l) { layer = l; }, getLayer: function () { return layer; }, refreshNav: function () { nav.refresh(); },
    /* all the sections of the full settings, the tools a shortcut can open, and the pictures */
    cats: nxsCats, widget: function (t) { nxWidget(t); }, tool: nvTool, tools: function () { return Object.keys(TOP_TOOLS).filter(nvToolOk); },
    bgPhotos: function () { return bgList; }, pickPhoto: function () { openPicker(); }, addPhoto: function () { picker.target = null; addFromDevice(); }
  });
  if (window.NXS) NXS.init(nxApi);
  if (window.NX) { NX.init(nxApi); applySkin(); }
  /* the online library: the catalogue is refreshed in the background, and what is downloaded is kept up to date */
  if (window.NX) {
    NX.store.onNew = function (l) { toast('🎨 وصلت ' + nf.format(l.length) + (l.length > 10 ? ' واجهة جديدة' : l.length > 2 ? ' واجهات جديدة' : ' واجهة جديدة') + ' لمتجر الواجهات · الإعدادات ← الواجهة ← جديد بالمتجر'); };
    setTimeout(function () { NX.store.sync(false, function () { if (!NX.has(settings.skin) && NX.store.entry(settings.skin)) applySkin(); publishState(); }); }, 4000);
    setInterval(function () { NX.store.sync(false, function () { publishState(); }); }, 3 * 3600 * 1000);   /* a box that stays on still learns about new interfaces */
  }

  // ---------- Start ----------
  try { if (!PREVIEW) save('teamAr', NAMES); } catch (e) {}
  renderTopbar(); applyLayout(); applyTheme(); saveSettings();
  tick(); renderAdhan(); renderWisdom(); renderTools(); renderApps(); renderOccasions(); renderMatches();
  renderBigCount(); renderActs(); applyKids(); refreshNews(false); applyLayout();
  loadBackgrounds(); loadApps(true); refreshMatches(false); refreshWeather(false); scheduleAll();
  nav.restoreFocus();
  if (!PREVIEW) setTimeout(function () { checkUpdate(false); }, 20000);
  if (!PREVIEW && typeof window.addEventListener === 'function') { window.addEventListener('online', renderNetQuality); window.addEventListener('offline', renderNetQuality); renderNetQuality(); }
  if (!PREVIEW) setTimeout(function () { if (window.Live && window.Live.prefetch) window.Live.prefetch(); if (window.Vod && window.Vod.prefetch) window.Vod.prefetch(); }, 6000);
  applyProfile();
  /* the boot screen («مدير الشاشات») plays its animation once (about three seconds from the page start), then leaves as soon as the home is drawn */
  function hideBoot() { var b = $('boot'); if (!b || b.classList.contains('out')) return; b.classList.add('out'); if (window.moPlay && $('nx')) moPlay($('nx'), 'mo-home', 1300); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 520); }
  window.__hideBoot = hideBoot;
  var bootAge = window.performance && performance.now ? performance.now() : 0, bootMin = document.body.classList.contains('nomo') ? 300 : 3500;
  if (PREVIEW) hideBoot(); else setTimeout(hideBoot, Math.max(apps.length > 3 ? 450 : 1500, bootMin - bootAge));
  if (!PREVIEW) setTimeout(function () { if (profiles().length > 1) openProfiles(true); }, 500);
  /* if the interface had to restart, say why (so the cause can be read off the screen) */
  if (HAS_ANDROID && A.lastCrash) setTimeout(function () { try { var c = A.lastCrash(); if (c) { var k = c.indexOf('|'); toast('الواجهة أعادت التشغيل بسبب: ' + c.slice(k + 1, k + 220), 20000); } } catch (e) {} }, 6000);
  setTimeout(pushConfig, 3000);
  setInterval(function () { checkUpdate(false); }, 6 * 3600000);
  setInterval(function () { refreshWeather(false); renderNowPlaying(); renderBigCount(); renderActs(); }, 60000);
  var lastDay = dayKey(new Date());
  setInterval(function () {
    tick(); renderAdhan(); renderWisdom(); showBg();
    if (!PREVIEW && settings.saverOn !== false && !saverOn && !qsOn && layer === 'main' && Date.now() - lastInput > (settings.saverMin || 10) * 60000 && document.visibilityState !== 'hidden') startSaver();
    var dk = dayKey(new Date());
    if (dk !== lastDay) { lastDay = dk; applyTheme(); renderOccasions(); renderBigCount(); renderActs(); buildBgList(); refreshDaily(); scheduleAll(); }
  }, 10000);
  setInterval(function () { refreshMatches(false); renderMatches(); refreshNews(false); }, 10 * 60000);


  // the frame around the part being edited in the phone's preview
  var selId = null;
  function showSel(id, list, sel) {
    if (id !== undefined) selId = id || null;
    var box = document.getElementById('pvSel');
    if (!box) { box = document.createElement('div'); box.id = 'pvSel'; box.appendChild(document.createElement('span')); document.body.appendChild(box); }
    var el = selId && document.querySelector(sel(selId));
    var r = el && el.getBoundingClientRect();
    if (!r || (!r.width && !r.height)) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    box.style.left = (r.left - 8) + 'px'; box.style.top = (r.top - 8) + 'px'; box.style.width = (r.width + 16) + 'px'; box.style.height = (r.height + 16) + 'px';
    var nm = 'هذا الجزء'; (list || []).forEach(function (e) { if (e[0] === selId) nm = e[1]; });
    box.firstChild.textContent = '✎ ' + nm;
  }
  // ---------- Live preview inside the phone app ----------
  window.__live = function (o) {
    if (o.layout) { layout = o.layout; applyLayout(); renderApps(); }
    if (o.settings) {
      if (o.full) { Object.keys(settings).forEach(function (k) { if (!(k in o.settings) && !(k in SETTINGS_DEFAULT)) delete settings[k]; }); }
      Object.keys(o.settings).forEach(function (k) { settings[k] = o.settings[k]; });
      applyTheme(); refreshNews(true); renderClub(); renderTopbar(); applyLayout(); renderApps(); refreshLive();
    }
    if (o.bg || o.settings) { buildBgList(); bgCur = ''; showBg(); }
    if (o.select !== undefined) {
      qa('.editing').forEach(function (e) { e.classList.remove('editing'); });
      var el = o.select && editEl(o.select); if (el) el.classList.add('editing');
    }
    var selFn = function (i) { return '[data-edit="' + i + '"]'; };
    showSel(o.select, EDITABLES, selFn);
    setTimeout(function () { showSel(undefined, EDITABLES, selFn); }, 380);
  };
  if (PREVIEW) window.addEventListener('resize', function () { showSel(undefined, EDITABLES, function (i) { return '[data-edit="' + i + '"]'; }); });
  window.__editables = EDITABLES;
  if (PREVIEW) window.addEventListener('message', function (e) {
    try { var d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; if (d && d.__live) window.__live(d.__live); } catch (x) {}
  });
  if (PREVIEW) {
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-edit]');
      try { if (window.parent && window.parent.__previewSelect) window.parent.__previewSelect(el ? el.getAttribute('data-edit') : null); } catch (er) { try { window.parent.postMessage({ __sel: el ? el.getAttribute('data-edit') : null }, '*'); } catch (e2) {} }
    }, true);
  }
  window.__test = { startSaver: startSaver, openPicker: openPicker, openPower: openPower, openEdit: openEdit, openSettings: openSettings, openSearch: openSearch, openQuran: openQuran, openStyle: function () { openElementStyle('row-apps', 'صف التطبيقات'); } };
})();
