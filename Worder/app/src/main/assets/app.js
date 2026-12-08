(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); };
var A = window.Android || {};          // native bridge (absent only when testing in a desktop browser)
function nat(fn) { try { return A[fn] ? A[fn].apply(A, [].slice.call(arguments, 1)) : undefined; } catch (e) {} }

/* ---------------- i18n ---------------- */
var TXT = {
  ar: { home:'الرئيسية', favorites:'المفضلة', settings:'الإعدادات', openFile:'فتح ملف', search:'ابحث عن ملف...', all:'الكل',
    recent:'آخر الملفات', noRecent:'ما اكو ملفات بعد', emptyHint:'اضغط «فتح ملف»، أو افتح أي ملف PDF / Word / Excel / PowerPoint من مدير الملفات واختر Worder.',
    noFav:'ما اكو ملفات مفضلة', noMatch:'ما اكو نتائج', theme:'المظهر', language:'اللغة', auto:'تلقائي', light:'فاتح', dark:'داكن',
    setDefault:'تعيين Worder كتطبيق افتراضي', setDefaultHint:'يفتح إعدادات النظام لاختيار التطبيق الافتراضي لكل نوع ملف.',
    clearHistory:'مسح سجل الملفات', cleared:'تم مسح السجل', about:'مشغّل ملفات Word و Excel و PowerPoint و PDF — يعمل بدون إنترنت، وملفاتك ما تطلع من جهازك.',
    loading:'جارِ التحميل...', page:'صفحة', slide:'شريحة', sheet:'ورقة', today:'اليوم', yesterday:'أمس',
    landscape:'أفقي', portrait:'عمودي', fullscreen:'ملء الشاشة', exitFull:'إنهاء ملء الشاشة', fit:'ملاءمة العرض', share:'مشاركة', external:'فتح بتطبيق آخر',
    goTo:'الانتقال إلى', ok:'موافق', cancel:'إلغاء', password:'الملف محمي بكلمة مرور', enterPass:'أدخل كلمة المرور', wrongPass:'كلمة المرور غير صحيحة',
    unavailable:'الملف غير متاح. افتحه من جديد باستخدام «فتح ملف».', remove:'إزالة', fav:'مفضلة',
    errRead:'تعذّرت قراءة الملف', errParse:'تعذّر عرض هذا الملف. ممكن يكون تالفاً أو بصيغة غير مدعومة.',
    errOld:'صيغة Word / PowerPoint القديمة (.doc / .ppt) غير مدعومة داخل التطبيق. حوّل الملف إلى .docx / .pptx أو افتحه بتطبيق آخر.',
    simplePptx:'عرض مبسّط لهذا الملف (قد تختلف التنسيقات عن الأصل)', truncated:'عُرضت أول {n} صف فقط من هذه الورقة.', empty:'الورقة فاضية', rows:'صف' },
  en: { home:'Home', favorites:'Favorites', settings:'Settings', openFile:'Open file', search:'Search files...', all:'All',
    recent:'Recent files', noRecent:'No files yet', emptyHint:'Tap “Open file”, or open any PDF / Word / Excel / PowerPoint file from your file manager and choose Worder.',
    noFav:'No favorite files', noMatch:'No results', theme:'Appearance', language:'Language', auto:'Auto', light:'Light', dark:'Dark',
    setDefault:'Set Worder as default app', setDefaultHint:'Opens system settings to choose the default app for each file type.',
    clearHistory:'Clear file history', cleared:'History cleared', about:'A viewer for Word, Excel, PowerPoint and PDF files. Works offline; your files never leave your device.',
    loading:'Loading...', page:'Page', slide:'Slide', sheet:'Sheet', today:'Today', yesterday:'Yesterday',
    landscape:'Landscape', portrait:'Portrait', fullscreen:'Fullscreen', exitFull:'Exit fullscreen', fit:'Fit width', share:'Share', external:'Open with another app',
    goTo:'Go to', ok:'OK', cancel:'Cancel', password:'This file is password protected', enterPass:'Enter the password', wrongPass:'Wrong password',
    unavailable:'File is not available. Open it again with “Open file”.', remove:'Remove', fav:'Favorite',
    errRead:'Could not read the file', errParse:'This file could not be displayed. It may be damaged or unsupported.',
    errOld:'Legacy Word / PowerPoint files (.doc / .ppt) are not supported in the app. Convert to .docx / .pptx or open with another app.',
    simplePptx:'Simplified view for this file (layout may differ from the original)', truncated:'Only the first {n} rows of this sheet are shown.', empty:'Empty sheet', rows:'rows' }
};
var S = { theme: ls('w.theme', 'auto'), lang: ls('w.lang', 'auto') };
function ls(k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }
function lset(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function lang() { if (S.lang !== 'auto') return S.lang; return /^ar/i.test(navigator.language || '') ? 'ar' : 'en'; }
function t(k) { return (TXT[lang()] || TXT.ar)[k] || k; }
function isDark() { return S.theme === 'dark' || (S.theme === 'auto' && !!nat('isNight')); }
function applyChrome() {
  var l = lang(); document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
  nat('setBars', isDark() ? '#0F1020' : '#F5F6FB', !isDark());
  document.querySelectorAll('[data-i18n]').forEach(function (e) { e.textContent = t(e.dataset.i18n); });
  document.querySelectorAll('[data-ph]').forEach(function (e) { e.placeholder = t(e.dataset.ph); });
  $('#ver').textContent = nat('version') || '';
}
window.WorderTheme = function () { if (S.theme === 'auto') renderAll(); };

/* ---------------- file kinds ---------------- */
var KINDS = { pdf:{c:'pdf',l:'PDF'}, docx:{c:'word',l:'DOC'}, doc:{c:'word',l:'DOC'}, xlsx:{c:'xl',l:'XLS'}, xls:{c:'xl',l:'XLS'}, csv:{c:'xl',l:'CSV'},
  pptx:{c:'pp',l:'PPT'}, ppt:{c:'pp',l:'PPT'}, ods:{c:'xl',l:'ODS'} };
var COLORS = { pdf:'#E5383B', word:'#2F6FEB', xl:'#1FA463', pp:'#F2711C' };
function extOf(name, mime) {
  var m = /\.([A-Za-z0-9]+)$/.exec(name || ''); var e = m ? m[1].toLowerCase() : '';
  if (KINDS[e]) return e;
  mime = mime || '';
  if (/pdf/.test(mime)) return 'pdf'; if (/wordprocessingml/.test(mime)) return 'docx'; if (/msword/.test(mime)) return 'doc';
  if (/spreadsheetml/.test(mime)) return 'xlsx'; if (/ms-excel/.test(mime)) return 'xls'; if (/presentationml/.test(mime)) return 'pptx';
  if (/ms-powerpoint/.test(mime)) return 'ppt'; if (/csv/.test(mime)) return 'csv';
  return e;
}
function kindOf(e) { return (KINDS[e] || {c:'pdf',l:(e || '?').toUpperCase().slice(0,3)}); }

/* ---------------- recents ---------------- */
var recents = [];
try { recents = JSON.parse(ls('w.recents', '[]')); } catch (e) { recents = []; }
function saveRecents() { lset('w.recents', JSON.stringify(recents.slice(0, 60))); }
function addRecent(info) {
  var i = recents.findIndex(function (r) { return r.uri === info.uri || (r.name === info.name && r.size === info.size); });
  var fav = false; if (i >= 0) { fav = recents[i].fav; recents.splice(i, 1); }
  recents.unshift({ uri: info.uri, name: info.name, size: info.size, mime: info.mime, ext: extOf(info.name, info.mime), time: Date.now(), fav: fav });
  saveRecents();
}
function fmtSize(n) { if (!(n >= 0)) return ''; if (n < 1024) return n + ' B'; if (n < 1048576) return (n / 1024).toFixed(0) + ' KB'; return (n / 1048576).toFixed(1) + ' MB'; }
function fmtDate(ts) {
  var d = new Date(ts), n = new Date(), day = 864e5, a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), b = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  if (a === b) return t('today'); if (b - a === day) return t('yesterday');
  try { return d.toLocaleDateString(lang() === 'ar' ? 'ar-IQ-u-nu-latn' : 'en', { day: 'numeric', month: 'short' }); } catch (e) { return d.toDateString(); }
}

/* ---------------- home ---------------- */
var filter = 'all', query = '', tab = 'recent';
function icoStar() { return '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>'; }
function icoX() { return '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'; }
function rowHtml(r, idx) {
  var k = kindOf(r.ext);
  return '<div class="file" data-i="' + idx + '"><div class="ft" style="background:' + COLORS[k.c] + '">' + k.l + '</div>' +
    '<div class="fi"><b>' + esc(r.name) + '</b><small>' + [fmtSize(r.size), fmtDate(r.time)].filter(Boolean).join(' · ') + '</small></div>' +
    '<div class="fa"><button data-a="fav" class="' + (r.fav ? 'starred' : '') + '" aria-label="' + t('fav') + '">' + icoStar() + '</button><button data-a="rm" aria-label="' + t('remove') + '">' + icoX() + '</button></div></div>';
}
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function emptyHtml(msg, hint) { return '<div class="empty"><svg viewBox="0 0 512 512"><use href="#logo"/></svg><div><b>' + msg + '</b></div>' + (hint ? '<div>' + hint + '</div>' : '') + '</div>'; }
function renderHome() {
  var chips = [['all', t('all')], ['word', 'Word'], ['xl', 'Excel'], ['pp', 'PowerPoint'], ['pdf', 'PDF']];
  $('#chips').innerHTML = chips.map(function (c) { return '<button class="chip' + (filter === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + '</button>'; }).join('');
  var q = query.trim().toLowerCase();
  var items = recents.map(function (r, i) { return { r: r, i: i }; }).filter(function (o) {
    return (filter === 'all' || kindOf(o.r.ext).c === filter) && (!q || o.r.name.toLowerCase().indexOf(q) >= 0);
  });
  $('#listTitle').textContent = t('recent');
  $('#list').innerHTML = items.length ? items.map(function (o) { return rowHtml(o.r, o.i); }).join('')
    : (recents.length ? emptyHtml(t('noMatch')) : emptyHtml(t('noRecent'), t('emptyHint')));
  var fav = recents.map(function (r, i) { return { r: r, i: i }; }).filter(function (o) { return o.r.fav; });
  $('#favList').innerHTML = fav.length ? fav.map(function (o) { return rowHtml(o.r, o.i); }).join('') : emptyHtml(t('noFav'));
}
function seg(id, opts, cur, cb) {
  var el = $(id); el.innerHTML = opts.map(function (o) { return '<button data-v="' + o[0] + '" class="' + (cur === o[0] ? 'on' : '') + '">' + o[1] + '</button>'; }).join('');
  el.onclick = function (e) { var b = e.target.closest('button'); if (b) cb(b.dataset.v); };
}
function renderSettings() {
  seg('#segTheme', [['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]], S.theme, function (v) { S.theme = v; lset('w.theme', v); renderAll(); });
  seg('#segLang', [['auto', t('auto')], ['ar', 'العربية'], ['en', 'English']], S.lang, function (v) { S.lang = v; lset('w.lang', v); renderAll(); });
}
function showTab(n) {
  tab = n;
  ['recent', 'fav', 'settings'].forEach(function (x) { $('#tab-' + x).classList.toggle('hidden', x !== n); });
  document.querySelectorAll('#nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === n); });
  $('#fab').classList.toggle('hidden', n === 'settings');
}
function renderAll() { applyChrome(); renderHome(); renderSettings(); if (!$('#viewer').classList.contains('hidden')) viewerChrome(); }

$('#nav').onclick = function (e) { var b = e.target.closest('button'); if (b) { showTab(b.dataset.tab); $('#home').scrollTop = 0; } };
$('#chips').onclick = function (e) { var b = e.target.closest('.chip'); if (b) { filter = b.dataset.f; renderHome(); } };
$('#q').oninput = function () { query = this.value; renderHome(); };
$('#fab').onclick = function () { nat('pickFile'); };
$('#btnDefaults').onclick = function () { nat('openDefaultsSettings'); };
$('#btnClear').onclick = function () { recents = []; saveRecents(); renderHome(); toast(t('cleared')); };
function listClick(e) {
  var row = e.target.closest('.file'); if (!row) return;
  var i = +row.dataset.i, r = recents[i], a = e.target.closest('button');
  if (a && a.dataset.a === 'fav') { r.fav = !r.fav; saveRecents(); renderHome(); return; }
  if (a && a.dataset.a === 'rm') { recents.splice(i, 1); saveRecents(); renderHome(); return; }
  var json = nat('reopen', r.uri);
  if (!json) { toast(t('unavailable')); return; }
  window.WorderOpen(JSON.parse(json));
}
$('#list').onclick = $('#favList').onclick = listClick;

/* ---------------- viewer core ---------------- */
var cur = null;           // {info, ext, kind, destroy(), relayout(), pages(), goto(i)}
var zoom = 1, fit = 1, userZoomed = false, MINZ = .25, MAXZ = 6;
var stage = $('#stage'), content = $('#content');
var loadedScripts = {};
function loadScript(src) {
  if (loadedScripts[src]) return loadedScripts[src];
  return loadedScripts[src] = new Promise(function (ok, bad) {
    var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { bad(new Error('load ' + src)); }; document.head.appendChild(s);
  });
}
function toast(m) { var e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 2600); }
function setLoading(on) { $('#loading').classList.toggle('hidden', !on); }
function showError(msg, canExternal) {
  setLoading(false); var e = $('#err');
  e.innerHTML = '<div style="white-space:pre-line">' + esc(msg) + '</div>' + (canExternal ? '<button id="errExt">' + t('external') + '</button>' : '');
  e.classList.remove('hidden');
  if (canExternal) $('#errExt').onclick = function () { nat('openExternal', cur.info.uri, cur.info.mime); };
}
function viewerChrome() {
  var land = !!nat('isLandscape');
  $('#vRotTxt').textContent = land ? t('portrait') : t('landscape');
  $('#vFull').classList.toggle('hidden', !(cur && cur.kind === 'pp'));
}
function fetchDoc(info) {
  return fetch('/_file?u=' + encodeURIComponent(info.uri)).then(function (r) {
    if (!r.ok) throw new Error('read'); return r.arrayBuffer();
  });
}
window.WorderOpen = function (info) {
  closeViewer(true);
  var ext = extOf(info.name, info.mime), k = kindOf(ext);
  cur = { info: info, ext: ext, kind: k.c };
  addRecent(info); renderHome();
  $('#home').classList.add('hidden'); $('#viewer').classList.remove('hidden');
  $('#vTitle').textContent = info.name; $('#vSub').textContent = [k.l, fmtSize(info.size)].filter(Boolean).join(' · ');
  $('#err').classList.add('hidden'); $('#pager').classList.add('hidden'); $('#tabs').classList.add('hidden');
  content.innerHTML = ''; content.style.zoom = 1; stage.scrollTo(0, 0);
  zoom = fit = 1; userZoomed = false;
  $('#viewer').classList.toggle('k-pp', k.c === 'pp');
  if (k.c === 'pp' && !nat('isLandscape')) nat('setOrientation', 'landscape');   // slides are made for landscape
  viewerChrome(); setLoading(true);
  document.body.classList.remove('imm'); clearTimeout(hideT); hideT = setTimeout(function () { if (cur) setImm(true); }, 3500);
  nat('setBars', isDark() ? '#1A1B35' : '#FFFFFF', !isDark());
  var tok = cur;
  if (ext === 'doc' || ext === 'ppt') { showError(t('errOld'), true); return; }
  fetchDoc(info).then(function (buf) {
    if (cur !== tok) return;
    var fn = { pdf: openPdf, docx: openDocx, xlsx: openSheet, xls: openSheet, csv: openSheet, ods: openSheet, pptx: openPptx }[ext];
    if (!fn) throw new Error('type');
    return fn(buf, tok);
  }).then(function () { if (cur === tok) { setLoading(false); relayout(); } })
    .catch(function (e) { if (cur !== tok) return; console.error(e); showError((e && e.message === 'read' ? t('errRead') : t('errParse')) + '\n[' + String(e && e.message || e).slice(0, 120) + ']', true); });
};
window.WorderError = function () { toast(t('errRead')); };
function closeViewer(silent) {
  if (cur && cur.destroy) { try { cur.destroy(); } catch (e) {} }
  cur = null; content.innerHTML = ''; setImm(false); closeMenu();
  if (!silent) {
    $('#viewer').classList.add('hidden'); $('#home').classList.remove('hidden');
    nat('setOrientation', 'auto'); applyChrome();
  }
}
window.WorderBack = function () {
  if (!$('#modal').classList.contains('hidden')) { $('#modal').classList.add('hidden'); return true; }
  if (!$('#menu').classList.contains('hidden')) { closeMenu(); return true; }
  if (!$('#viewer').classList.contains('hidden')) { closeViewer(); return true; }
  if (tab !== 'recent') { showTab('recent'); return true; }
  return false;
};
$('#vBack').onclick = function () { closeViewer(); };
$('#vRot').onclick = function () { nat('setOrientation', nat('isLandscape') ? 'portrait' : 'landscape'); };
// Immersive reading: the bars float over the document and hide themselves; tap the page to bring them back.
var hideT = 0, tapT = 0, lastPinch = 0;
function setImm(on) {
  clearTimeout(hideT); document.body.classList.toggle('imm', on); nat('setFullscreen', on);
  if (!on) nat('setBars', isDark() ? '#1A1B35' : '#FFFFFF', !isDark());
  setTimeout(relayout, 160);
}
function toggleBars() { setImm(!document.body.classList.contains('imm')); }
$('#vFull').onclick = toggleBars;
stage.addEventListener('click', function (e) {
  if (Date.now() - lastPinch < 450 || !cur) return;
  if (!$('#menu').classList.contains('hidden')) return;
  clearTimeout(tapT); tapT = setTimeout(toggleBars, 270);
});

/* menu */
function closeMenu() { $('#menu').classList.add('hidden'); }
$('#vMore').onclick = function () {
  var m = $('#menu');
  if (!m.classList.contains('hidden')) { closeMenu(); return; }
  m.innerHTML = '<button data-m="fit">' + t('fit') + '</button><button data-m="share">' + t('share') + '</button><button data-m="ext">' + t('external') + '</button>';
  m.classList.remove('hidden');
};
$('#menu').onclick = function (e) {
  var b = e.target.closest('button'); if (!b || !cur) return; closeMenu();
  if (b.dataset.m === 'fit') { userZoomed = false; relayout(); }
  if (b.dataset.m === 'share') nat('shareFile', cur.info.uri, cur.info.mime);
  if (b.dataset.m === 'ext') nat('openExternal', cur.info.uri, cur.info.mime);
};
stage.addEventListener('touchstart', function () { if (!$('#menu').classList.contains('hidden')) closeMenu(); }, { passive: true });

/* modal */
function ask(title, val, okCb, type) {
  $('#mTitle').textContent = title; var i = $('#mInput'); i.value = val || ''; i.type = type || 'text';
  $('#mCancel').textContent = t('cancel'); $('#mOk').textContent = t('ok');
  $('#modal').classList.remove('hidden'); setTimeout(function () { i.focus(); i.select(); }, 50);
  function done(ok) { $('#modal').classList.add('hidden'); if (ok) okCb(i.value); else if (ask.cancel) ask.cancel(); }
  $('#mOk').onclick = function () { done(true); }; $('#mCancel').onclick = function () { done(false); };
  i.onkeydown = function (e) { if (e.key === 'Enter') done(true); };
}

/* zoom / layout */
function setZoom(z, fx, fy) {
  z = Math.max(MINZ, Math.min(MAXZ, z));
  if (cur && cur.setZoom) { cur.setZoom(z, fx, fy); zoom = z; return; }
  var r = stage.getBoundingClientRect(); fx = fx == null ? r.width / 2 : fx; fy = fy == null ? r.height / 2 : fy;
  var px = (stage.scrollLeft + fx) / zoom, py = (stage.scrollTop + fy) / zoom;
  zoom = z; content.style.zoom = z;
  if (cur && cur.kind === 'pp') { content.style.minHeight = (stage.clientHeight / z) + 'px'; content.style.minWidth = (stage.clientWidth / z) + 'px'; }
  stage.scrollLeft = px * z - fx; stage.scrollTop = py * z - fy;
}
function relayout() {
  if (!cur || !cur.fitZoom) return;
  fit = cur.fitZoom(); MINZ = Math.min(.25, fit * .6);
  if (!userZoomed) setZoom(fit); else setZoom(zoom);
  updatePager();
}
window.addEventListener('resize', function () { clearTimeout(relayout.t); relayout.t = setTimeout(function () { viewerChrome(); relayout(); }, 90); });
// pinch + double-tap
(function () {
  var p = null, lastTap = 0;
  function dist(a, b) { return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
  stage.addEventListener('touchstart', function (e) {
    if (e.touches.length === 2) {
      lastPinch = Date.now(); clearTimeout(tapT);
      var r = stage.getBoundingClientRect();
      p = { d: dist(e.touches[0], e.touches[1]), z: zoom, fx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, fy: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top };
    } else if (e.touches.length === 1) {
      var now = Date.now(), tp = e.touches[0];
      if (now - lastTap < 280 && cur) { clearTimeout(tapT); lastPinch = now; var r2 = stage.getBoundingClientRect(); userZoomed = true; setZoom(zoom > fit * 1.3 ? fit : Math.min(fit * 2.5, MAXZ), tp.clientX - r2.left, tp.clientY - r2.top); if (!(zoom > fit * 1.3)) userZoomed = false; }
      lastTap = now; swipeStart(tp);
    }
  }, { passive: true });
  stage.addEventListener('touchmove', function (e) {
    if (p && e.touches.length === 2) { e.preventDefault(); userZoomed = true; setZoom(p.z * dist(e.touches[0], e.touches[1]) / p.d, p.fx, p.fy); lastPinch = Date.now(); }
  }, { passive: false });
  stage.addEventListener('touchend', function (e) { if (e.touches.length < 2) p = null; swipeEnd(e); }, { passive: true });
  // horizontal swipe changes slide when a presentation is not zoomed in
  var sw = null;
  function swipeStart(t) { sw = { x: t.clientX, y: t.clientY, t: Date.now() }; }
  function swipeEnd(e) {
    if (!sw || !cur || cur.kind !== 'pp' || !cur.step || zoom > fit * 1.08 || e.changedTouches.length !== 1) { sw = null; return; }
    var t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y; sw = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) cur.step(dx < 0 ? 1 : -1);
  }
})();

/* pager */
function pagesEl() { return cur && cur.pages ? cur.pages() : []; }
function currentIndex() {
  var ps = pagesEl(), r = stage.getBoundingClientRect(), mid = r.top + r.height * .35, best = 0;
  for (var i = 0; i < ps.length; i++) { var b = ps[i].getBoundingClientRect(); if (b.top <= mid) best = i; else break; }
  return best;
}
function updatePager() {
  if (!cur || !cur.total) return;
  var n = cur.total(), i = cur.index ? cur.index() : currentIndex();
  $('#pNum').textContent = (i + 1) + ' / ' + n;
}
function gotoPage(i) {
  var n = cur.total(); i = Math.max(0, Math.min(n - 1, i));
  if (cur.step) { cur.goto(i); updatePager(); return; }
  var el = pagesEl()[i]; if (!el) return;
  var r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); stage.scrollTop += r.top - s.top - 8; updatePager();
}
var scrollRaf = 0;
stage.addEventListener('scroll', function () { if (scrollRaf) return; scrollRaf = requestAnimationFrame(function () { scrollRaf = 0; updatePager(); if (cur && cur.onScroll) cur.onScroll(); }); }, { passive: true });
$('#pPrev').onclick = function () { if (!cur) return; cur.step ? cur.step(-1) : gotoPage(currentIndex() - 1); };
$('#pNext').onclick = function () { if (!cur) return; cur.step ? cur.step(1) : gotoPage(currentIndex() + 1); };
$('#pFit').onclick = function () { userZoomed = false; relayout(); };
$('#pNum').onclick = function () {
  if (!cur || !cur.total) return;
  ask(t('goTo') + ' (1-' + cur.total() + ')', '', function (v) { var n = parseInt(v, 10); if (n >= 1) gotoPage(n - 1); }, 'number');
};
function showPager(on) { $('#pager').classList.toggle('hidden', !on); }

/* ---------------- PDF ---------------- */
function openPdf(buf, tok) {
  return loadScript('libs/pdf.min.js').then(function () {
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'libs/pdf.worker.min.js';
    var task = pdfjsLib.getDocument({ data: buf, useSystemFonts: true });
    task.onPassword = function (update, reason) {
      setLoading(false);
      ask(reason === 2 ? t('wrongPass') : t('password') + '\n' + t('enterPass'), '', function (v) { setLoading(true); update(v); }, 'password');
      ask.cancel = function () { closeViewer(); };
    };
    return task.promise;
  }).then(function (pdf) {
    if (cur !== tok) { pdf.destroy(); return; }
    return pdf.getPage(1).then(function (p1) {
      var vp = p1.getViewport({ scale: 1 }), ratio = vp.height / vp.width, n = pdf.numPages;
      var wrap = document.createElement('div'); wrap.className = 'pdfwrap'; content.appendChild(wrap);
      var divs = [], baseW = 0, rendered = new Map(), visible = new Set(), busy = new Set();
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { var i = +e.target.dataset.i; if (e.isIntersecting) { visible.add(i); draw(i); } else { visible.delete(i); free(i); } });
      }, { root: stage, rootMargin: '120% 0px 120% 0px' });
      for (var i = 0; i < n; i++) { var d = document.createElement('div'); d.className = 'pg'; d.dataset.i = i; wrap.appendChild(d); divs.push(d); io.observe(d); }
      function size() { divs.forEach(function (d) { if (!d._ratio) d._ratio = ratio; d.style.width = baseW * zoom + 'px'; d.style.height = baseW * zoom * d._ratio + 'px'; }); }
      function draw(i) {
        var d = divs[i], cssW = Math.round(baseW * zoom);
        if (rendered.get(i) === cssW || busy.has(i)) return; busy.add(i);
        pdf.getPage(i + 1).then(function (page) {
          var v1 = page.getViewport({ scale: 1 }); d._ratio = v1.height / v1.width; d.style.height = cssW * d._ratio + 'px';
          var dpr = Math.min(window.devicePixelRatio || 1, 2.5), px = Math.min(cssW * dpr, 3600), sc = px / v1.width, vp2 = page.getViewport({ scale: sc });
          var c = document.createElement('canvas'); c.width = Math.floor(vp2.width); c.height = Math.floor(vp2.height);
          return page.render({ canvasContext: c.getContext('2d'), viewport: vp2 }).promise.then(function () {
            if (cur !== tok) return; d.innerHTML = ''; d.appendChild(c); rendered.set(i, cssW);
          });
        }).catch(function () {}).then(function () { busy.delete(i); if (cur === tok && visible.has(i) && rendered.get(i) !== Math.round(baseW * zoom)) { clearTimeout(draw.t); draw.t = setTimeout(function () { draw(i); }, 200); } });
      }
      function free(i) { var d = divs[i]; if (d.firstChild && !busy.has(i)) { d.innerHTML = ''; rendered.delete(i); } }
      var redraw = null;
      cur.fitZoom = function () { baseW = Math.min(stage.clientWidth - 16, 900 * 1.2); size(); return 1; };
      cur.setZoom = function (z, fx, fy) {
        var r = stage.getBoundingClientRect(); fx = fx == null ? r.width / 2 : fx; fy = fy == null ? r.height / 2 : fy;
        var px = (stage.scrollLeft + fx) / zoom, py = (stage.scrollTop + fy) / zoom; zoom = z; size();
        stage.scrollLeft = px * z - fx; stage.scrollTop = py * z - fy;
        clearTimeout(redraw); redraw = setTimeout(function () { visible.forEach(draw); }, 220);
      };
      cur.pages = function () { return divs; }; cur.total = function () { return n; };
      cur.destroy = function () { io.disconnect(); pdf.destroy(); };
      showPager(true); baseW = Math.min(stage.clientWidth - 16, 1080); size();
    });
  });
}

/* ---------------- DOCX ---------------- */
function openDocx(buf, tok) {
  return loadScript('libs/jszip.min.js').then(function () { return loadScript('libs/docx-preview.min.js'); }).then(function () {
    var host = document.createElement('div'); content.appendChild(host);
    return docx.renderAsync(buf, host, null, { className: 'docx', inWrapper: true, ignoreWidth: false, ignoreHeight: false, breakPages: true, useBase64URL: true, experimental: true });
  }).then(function () {
    if (cur !== tok) return;
    cur.pages = function () { return content.querySelectorAll('section.docx'); };
    cur.total = function () { return Math.max(1, cur.pages().length); };
    cur.fitZoom = function () {
      content.style.zoom = 1; var w = 0; cur.pages().forEach(function (p) { w = Math.max(w, p.offsetWidth); });
      return Math.max(.2, Math.min(2.2, (stage.clientWidth - 12) / (w || 794)));
    };
    showPager(true);
  });
}

/* ---------------- XLSX / XLS / CSV ---------------- */
function openSheet(buf, tok) {
  return loadScript('libs/xlsx.full.min.js').then(function () {
    var wb = XLSX.read(buf, { type: 'array', cellDates: true, dense: false });
    var names = wb.SheetNames, active = 0, MAXROWS = 4000, MAXCOLS = 150;
    var host = document.createElement('div'); host.className = 'xl'; content.appendChild(host);
    function show(i) {
      active = i; var ws = wb.Sheets[names[i]], html = '', note = '';
      if (!ws || !ws['!ref']) html = '<div class="note">' + t('empty') + '</div>';
      else {
        var rg = XLSX.utils.decode_range(ws['!ref']), cut = false;
        if (rg.e.r - rg.s.r + 1 > MAXROWS) { rg.e.r = rg.s.r + MAXROWS - 1; cut = true; }
        if (rg.e.c - rg.s.c + 1 > MAXCOLS) { rg.e.c = rg.s.c + MAXCOLS - 1; }
        var w = Object.assign({}, ws); w['!ref'] = XLSX.utils.encode_range(rg);
        html = XLSX.utils.sheet_to_html(w, { header: '', footer: '' }).replace(/<table/, '<table dir="ltr"');
        if (cut) note = '<div class="note">' + t('truncated').replace('{n}', MAXROWS) + '</div>';
      }
      host.innerHTML = html + note;
      host.querySelectorAll('td').forEach(function (td) { td.setAttribute('dir', 'auto'); });
      $('#tabs').querySelectorAll('button').forEach(function (b, j) { b.classList.toggle('on', j === i); });
      stage.scrollTo(0, 0); stage.scrollLeft = 0; if (!userZoomed) relayout();
    }
    var tb = $('#tabs'); tb.innerHTML = names.map(function (n, i) { return '<button>' + esc(n) + '</button>'; }).join('');
    tb.onclick = function (e) { var b = e.target.closest('button'); if (b) show([].indexOf.call(tb.children, b)); };
    tb.classList.toggle('hidden', names.length < 2);
    cur.fitZoom = function () { content.style.zoom = 1; var w = host.firstChild ? host.scrollWidth : 0; return Math.max(.35, Math.min(1.2, (stage.clientWidth - 8) / (w || 400))); };
    show(0);
  });
}

/* ---------------- PPTX ---------------- */
// Fallback renderer: reads the slides straight from the file (text boxes, pictures, tables, at their real positions).
// Used when the main previewer cannot handle a particular file.
function simplePptx(zip, host, W, H) {
  var dp = new DOMParser(), cache = {}, blobs = [], EMUW = 12700 * 960, scale = 1, list = [], themes = {};
  function xml(path) { if (!path) return Promise.resolve(null); if (cache[path]) return cache[path]; var f = zip.file(path); return cache[path] = f ? f.async('string').then(function (x) { return dp.parseFromString(x, 'application/xml'); }) : Promise.resolve(null); }
  function rels(path) {
    if (!path) return Promise.resolve({});
    var dir = path.replace(/[^\/]*$/, ''), name = path.replace(/^.*\//, '');
    return xml(dir + '_rels/' + name + '.rels').then(function (d) {
      var m = {}; if (d) [].forEach.call(d.getElementsByTagName('Relationship'), function (r) {
        var tg = r.getAttribute('Target'), full = /^\//.test(tg) ? tg.slice(1) : (dir + tg), parts = [];
        full.split('/').forEach(function (p) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); });
        m[r.getAttribute('Id')] = { path: parts.join('/'), type: r.getAttribute('Type') };
      }); return m;
    });
  }
  function byType(rl, re) { var p = null; Object.keys(rl || {}).forEach(function (k) { if (re.test(rl[k].type)) p = rl[k].path; }); return p; }
  var ready = xml('ppt/presentation.xml').then(function (d) {
    var sz = d.getElementsByTagName('p:sldSz')[0]; EMUW = +sz.getAttribute('cx'); scale = W / (EMUW / 12700);
    var ids = [].map.call(d.getElementsByTagName('p:sldId'), function (e) { return e.getAttribute('r:id'); });
    return rels('ppt/presentation.xml').then(function (m) { list = ids.map(function (i) { return m[i] && m[i].path; }).filter(Boolean); });
  });
  // ----- colours -----
  function hsl(hex) { var r = parseInt(hex.substr(0, 2), 16) / 255, g = parseInt(hex.substr(2, 2), 16) / 255, b = parseInt(hex.substr(4, 2), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  function rgb(h, s, l) { function f(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    var q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, o = s ? [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)] : [l, l, l];
    return o.map(function (v) { var x = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16); return x.length < 2 ? '0' + x : x; }).join(''); }
  function clr(parent, th) {
    if (!parent) return null; var node = parent.getElementsByTagName('a:srgbClr')[0], base = node && node.getAttribute('val');
    if (!node) { node = parent.getElementsByTagName('a:schemeClr')[0]; if (node) { var n = node.getAttribute('val'); n = (th && th.map[n]) || n; base = th && th.cols[n]; } }
    if (!node) { node = parent.getElementsByTagName('a:sysClr')[0]; if (node) base = node.getAttribute('lastClr') || '000000'; }
    if (!base) return null;
    var mod = node.getElementsByTagName('a:lumMod')[0], off = node.getElementsByTagName('a:lumOff')[0];
    if (mod || off) { var c = hsl(base); base = rgb(c[0], c[1], Math.max(0, Math.min(1, c[2] * (mod ? +mod.getAttribute('val') / 1e5 : 1) + (off ? +off.getAttribute('val') / 1e5 : 0)))); }
    return '#' + base;
  }
  function isDark(css) { if (!css || css[0] !== '#') return null; var c = hsl(css.slice(1)); return c[2] < .5; }
  function loadTheme(masterPath, mdoc) {
    if (themes[masterPath]) return themes[masterPath];
    return themes[masterPath] = rels(masterPath).then(function (rl) { return xml(byType(rl, /theme$/)); }).then(function (td) {
      var cols = {}, map = {}; if (td) { var cs = td.getElementsByTagName('a:clrScheme')[0]; if (cs) [].forEach.call(cs.children, function (e) { var c = e.getElementsByTagName('a:srgbClr')[0] || e.getElementsByTagName('a:sysClr')[0]; if (c) cols[e.localName || e.nodeName.replace('a:', '')] = c.getAttribute('lastClr') || c.getAttribute('val'); }); }
      var cm = mdoc && mdoc.getElementsByTagName('p:clrMap')[0]; if (cm) [].forEach.call(cm.attributes, function (a) { map[a.name] = a.value; });
      return { cols: cols, map: map };
    });
  }
  // ----- shape lookup in layout / master -----
  function find(doc, ph, needXfrm) {
    if (!doc || !ph) return null; var idx = ph.getAttribute('idx'), ty = ph.getAttribute('type') || 'body', best = null;
    [].forEach.call(doc.getElementsByTagName('p:sp'), function (sp) {
      var p2 = sp.getElementsByTagName('p:ph')[0]; if (!p2 || best) return;
      var t2 = p2.getAttribute('type') || 'body', same = (idx && p2.getAttribute('idx') === idx) || (!idx && t2 === ty) || (ty === 'ctrTitle' && t2 === 'title');
      if (same && (!needXfrm || sp.getElementsByTagName('a:off')[0])) best = sp;
    }); return best;
  }
  function xf(el) { var o = el.getElementsByTagName('a:off')[0], e = el.getElementsByTagName('a:ext')[0]; return o && e ? { x: +o.getAttribute('x'), y: +o.getAttribute('y'), w: +e.getAttribute('cx'), h: +e.getAttribute('cy') } : null; }
  function defRPr(layout, master, ph) {
    var d = null, ls = find(layout, ph, false), ms = find(master, ph, false);
    [ls, ms].forEach(function (sp) { if (!d && sp) { var l = sp.getElementsByTagName('a:lstStyle')[0], r = l && l.getElementsByTagName('a:defRPr')[0]; if (r && (r.getAttribute('sz') || r.getElementsByTagName('a:solidFill')[0])) d = r; } });
    if (!d && master) { var ty = ph ? (ph.getAttribute('type') || 'body') : 'other', st = master.getElementsByTagName(/title/i.test(ty) ? 'p:titleStyle' : ph ? 'p:bodyStyle' : 'p:otherStyle')[0]; var l1 = st && st.getElementsByTagName('a:lvl1pPr')[0]; d = l1 && l1.getElementsByTagName('a:defRPr')[0]; }
    return d;
  }
  function bgCss(doc, rl, th, jobs, setImg) {
    var bg = doc && doc.getElementsByTagName('p:bg')[0]; if (!bg) return null;
    var pr = bg.getElementsByTagName('p:bgPr')[0], ref = bg.getElementsByTagName('p:bgRef')[0];
    if (pr) {
      var sf = pr.getElementsByTagName('a:solidFill')[0]; if (sf) return clr(sf, th);
      var gf = pr.getElementsByTagName('a:gradFill')[0]; if (gf) return clr(gf.getElementsByTagName('a:gs')[0], th);
      var bf = pr.getElementsByTagName('a:blipFill')[0], bl = bf && bf.getElementsByTagName('a:blip')[0], id = bl && bl.getAttribute('r:embed'), r = id && rl[id];
      if (r && zip.file(r.path)) { jobs.push(zip.file(r.path).async('blob').then(function (bb) { var u = URL.createObjectURL(bb); blobs.push(u); setImg(u); }).catch(function () {})); return '#888'; }
    }
    if (ref) return clr(ref, th);
    return null;
  }
  var pv = { currentIndex: 0, slideCount: 0 };
  function drawSlide(path) {
    return Promise.all([xml(path), rels(path)]).then(function (r) {
      var doc = r[0], rl = r[1], lp = byType(rl, /slideLayout$/);
      return Promise.all([xml(lp), rels(lp)]).then(function (l) {
        var layout = l[0], lrl = l[1], mp = byType(lrl, /slideMaster$/);
        return Promise.all([xml(mp), rels(mp)]).then(function (m) {
          var master = m[0], mrl = m[1];
          return loadTheme(mp, master).then(function (th) { return build(doc, rl, layout, lrl, master, mrl, th); });
        });
      });
    });
  }
  function build(doc, rl, layout, lrl, master, mrl, th) {
    var root = document.createElement('div'), jobs = [], bg = null;
    root.style.cssText = 'position:relative;width:' + W + 'px;height:' + H + 'px;overflow:hidden;background:#fff';
    function setImg(u) { root.style.background = 'url(' + u + ') center/cover no-repeat'; }
    [[doc, rl], [layout, lrl], [master, mrl]].forEach(function (p) { if (!bg) bg = bgCss(p[0], p[1], th, jobs, setImg); });
    if (bg) root.style.background = bg;
    var autoCol = isDark(bg) === true ? '#ffffff' : '#000000';
    var k = W / EMUW;
    function box(f, tf) {
      var d = document.createElement('div'); d.style.cssText = 'position:absolute;box-sizing:border-box;overflow:hidden';
      d.style.left = ((tf.ox + (f.x - tf.cx) * tf.sx) * k) + 'px'; d.style.top = ((tf.oy + (f.y - tf.cy) * tf.sy) * k) + 'px';
      d.style.width = (f.w * tf.sx * k) + 'px'; d.style.height = (f.h * tf.sy * k) + 'px'; root.appendChild(d); return d;
    }
    function text(d, sp, ph) {
      var body = sp.getElementsByTagName('p:txBody')[0]; if (!body) return; var def = defRPr(layout, master, ph);
      var anchor = (body.getElementsByTagName('a:bodyPr')[0] || { getAttribute: function () { return null; } }).getAttribute('anchor');
      if (anchor === 'ctr' || anchor === 'b') { d.style.display = 'flex'; d.style.flexDirection = 'column'; d.style.justifyContent = anchor === 'ctr' ? 'center' : 'flex-end'; }
      [].forEach.call(body.getElementsByTagName('a:p'), function (p) {
        var pr = p.getElementsByTagName('a:pPr')[0], rp = p.getElementsByTagName('a:rPr')[0] || p.getElementsByTagName('a:endParaRPr')[0];
        var txt = [].map.call(p.getElementsByTagName('a:t'), function (t) { return t.textContent; }).join('');
        var el = document.createElement('div'); el.textContent = txt || ' ';
        var sz = (rp && rp.getAttribute('sz')) || (def && def.getAttribute('sz')) || (ph && /title/i.test(ph.getAttribute('type') || '') ? '4000' : '1800');
        el.style.fontSize = (+sz / 100 * scale) + 'px'; el.style.lineHeight = '1.25';
        if ((rp && rp.getAttribute('b') === '1') || (!rp && def && def.getAttribute('b') === '1')) el.style.fontWeight = '700';
        var fill = rp && rp.getElementsByTagName('a:solidFill')[0], dfill = def && def.getElementsByTagName('a:solidFill')[0];
        el.style.color = clr(fill, th) || clr(dfill, th) || autoCol;
        var rtl = pr && pr.getAttribute('rtl') === '1'; el.dir = rtl ? 'rtl' : 'auto';
        var al = pr && pr.getAttribute('algn'); el.style.textAlign = al === 'ctr' ? 'center' : al === 'r' ? (rtl ? 'start' : 'right') : al === 'l' ? (rtl ? 'right' : 'left') : 'start';
        d.appendChild(el);
      });
    }
    var ID = { ox: 0, oy: 0, cx: 0, cy: 0, sx: 1, sy: 1 };
    function walk(node, tf) {
      [].forEach.call(node.children, function (el) {
        var n = el.nodeName;
        if (n === 'p:grpSp') {
          var gp = el.getElementsByTagName('p:grpSpPr')[0], o = gp && gp.getElementsByTagName('a:off')[0], e = gp && gp.getElementsByTagName('a:ext')[0], co = gp && gp.getElementsByTagName('a:chOff')[0], ce = gp && gp.getElementsByTagName('a:chExt')[0];
          if (o && e && co && ce && +ce.getAttribute('cx') && +ce.getAttribute('cy')) walk(el, { ox: tf.ox + (+o.getAttribute('x') - tf.cx) * tf.sx, oy: tf.oy + (+o.getAttribute('y') - tf.cy) * tf.sy, cx: +co.getAttribute('x'), cy: +co.getAttribute('y'), sx: tf.sx * (+e.getAttribute('cx')) / (+ce.getAttribute('cx')), sy: tf.sy * (+e.getAttribute('cy')) / (+ce.getAttribute('cy')) });
          else walk(el, tf);
        } else if (n === 'p:sp' || n === 'p:pic' || n === 'p:graphicFrame') {
          var sppr = el.getElementsByTagName('p:spPr')[0], f = null, ph = el.getElementsByTagName('p:ph')[0], t2 = tf;
          if (n === 'p:graphicFrame') { var x0 = el.getElementsByTagName('p:xfrm')[0]; f = x0 && xf(x0); } else if (sppr) f = xf(sppr);
          if (!f) { var src = find(layout, ph, true) || find(master, ph, true); if (src) f = xf(src.getElementsByTagName('p:spPr')[0] || src); t2 = ID; }
          if (!f) return;
          var d = box(f, t2);
          if (n === 'p:sp') {
            var fill = sppr && [].filter.call(sppr.children, function (c) { return c.nodeName === 'a:solidFill'; })[0], fc = fill && clr(fill, th);
            if (fc) d.style.background = fc; text(d, el, ph);
          } else if (n === 'p:pic') {
            var bl = el.getElementsByTagName('a:blip')[0], id = bl && bl.getAttribute('r:embed'), rr = id && rl[id];
            if (rr && zip.file(rr.path)) jobs.push(zip.file(rr.path).async('blob').then(function (bb) {
              var u = URL.createObjectURL(bb); blobs.push(u); var im = document.createElement('img'); im.src = u; im.style.cssText = 'width:100%;height:100%;object-fit:fill'; d.appendChild(im);
            }).catch(function () {}));
          } else {
            var tbl = el.getElementsByTagName('a:tbl')[0];
            if (tbl) { var tb = document.createElement('table'); tb.style.cssText = 'border-collapse:collapse;width:100%;color:' + autoCol + ';font-size:' + (14 * scale) + 'px';
              [].forEach.call(tbl.getElementsByTagName('a:tr'), function (tr) { var r2 = tb.insertRow(); [].forEach.call(tr.getElementsByTagName('a:tc'), function (tc) { var c2 = r2.insertCell(); c2.style.cssText = 'border:1px solid #8888;padding:3px 6px'; c2.dir = 'auto'; c2.textContent = [].map.call(tc.getElementsByTagName('a:t'), function (t) { return t.textContent; }).join(' '); }); });
              d.style.overflow = 'visible'; d.appendChild(tb); }
          }
        }
      });
    }
    walk(doc.getElementsByTagName('p:spTree')[0], ID);
    return Promise.all(jobs).then(function () { return root; });
  }
  var token = 0;
  function show(i) {
    pv.currentIndex = i; var my = ++token;
    drawSlide(list[i]).then(function (el) { if (my !== token) return; host.innerHTML = ''; var w = document.createElement('div'); w.className = 'pptx-preview-wrapper'; w.style.cssText = 'width:' + W + 'px;height:' + H + 'px;position:relative'; w.appendChild(el); host.appendChild(w); if (pv.onShow) pv.onShow(); })
      .catch(function (e) { console.error(e); });
  }
  pv.preview = function () { return ready.then(function () { pv.slideCount = list.length; if (!list.length) throw new Error('no slides'); show(0); }); };
  pv.renderNextSlide = function () { if (pv.currentIndex < pv.slideCount - 1) show(pv.currentIndex + 1); };
  pv.renderPreSlide = function () { if (pv.currentIndex > 0) show(pv.currentIndex - 1); };
  pv.renderSingleSlide = function (i) { show(i); };
  pv.destroy = function () { blobs.forEach(function (u) { URL.revokeObjectURL(u); }); };
  return pv;
}
function openPptx(buf, tok) {
  var zip, host, W = 960, H = 540, fell = false;
  return Promise.all([loadScript('libs/jszip.min.js'), loadScript('libs/pptx-preview.umd.js')]).then(function () {
    return JSZip.loadAsync(buf);
  }).then(function (z) {
    zip = z; var f = z.file('ppt/presentation.xml'); if (!f) throw new Error('not a pptx');
    return f.async('string');
  }).then(function (xml) {
    host = document.createElement('div'); host.className = 'slidehost'; content.appendChild(host);
    var m = /<p:sldSz[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/.exec(xml || '');
    if (m && +m[1] > 0) H = Math.round(960 * (+m[2]) / (+m[1]));
    var pv;
    function useFallback(err) { console.error('pptx-preview failed, using simple renderer', err); fell = true; host.innerHTML = ''; pv = simplePptx(zip, host, W, H); return pv.preview(); }
    var lib = new Promise(function (ok, bad) {
      try { pv = pptxPreview.init(host, { width: W, height: H, mode: 'slide' }); pv.preview(buf).then(function () {
        if (!host.querySelector('.pptx-preview-slide-wrapper')) throw new Error('empty render'); ok(); }).catch(bad); } catch (e) { bad(e); }
    });
    return lib.catch(useFallback).then(function () { return pv; });
  }).then(function (pv) {
    if (cur !== tok) return;
    if (fell) toast(t('simplePptx'));
    function after() { updatePager(); relayout(); }
    pv.onShow = after;
    cur.step = function (d) { var i = (pv.currentIndex || 0) + d; if (i < 0 || i >= pv.slideCount) return; if (d > 0) pv.renderNextSlide(); else pv.renderPreSlide(); stage.scrollTo(0, 0); updatePager(); };
    cur.goto = function (i) { pv.renderSingleSlide(i); pv.currentIndex = i; stage.scrollTo(0, 0); };
    cur.index = function () { return pv.currentIndex || 0; };
    cur.total = function () { return Math.max(1, pv.slideCount); };
    cur.fitZoom = function () {
      content.style.zoom = 1; var w = host.firstElementChild ? host.firstElementChild.scrollWidth : W, h = host.firstElementChild ? host.firstElementChild.scrollHeight : H;
      var aw = stage.clientWidth, ah = stage.clientHeight;
      return Math.max(.2, Math.min(aw / (w || W), ah / (h || H), 3));
    };
    cur.destroy = function () { try { pv.destroy(); } catch (e) {} };
    showPager(true);
  });
}

/* ---------------- boot ---------------- */
renderAll(); showTab('recent');
})();
