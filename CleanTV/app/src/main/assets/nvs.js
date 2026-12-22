/* «إعدادات الواجهة» of the new interfaces (nv.js). One list of options, shown three ways, as in the designer's file:
   • tabs    (زمردي فاتح، ورقي، لافندر داكن): tabs on top — المظهر، الويدجتات، الصور، التطبيقات، الاختصارات، المحتوى الديني
   • preview (أزرق ليلي): the sections on the right, a live picture of the home and the five looks on the left
   • panel   (سينمائي): a side panel over the home — «تخصيص الواجهة» with tiles, each opening its own panel
   Changes show on the home at once; «حفظ التغييرات» keeps them, «رجوع» without saving puts everything back. ES5. */
(function () {
  'use strict';
  var el = null, open = false, st = null, W = null, orig = null, origSkin = '', layout = 'tabs', thId = '';
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function api() { return NV.api(); }
  function ar(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }); }
  var IC = {
    back: '<path d="M5 12h14M13 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12l4 4 10-10"/>', undo: '<path d="M4 9h11a5 5 0 010 10H9"/><path d="M8 5L4 9l4 4"/>',
    palette: '<path d="M12 3a9 9 0 100 18c1.2 0 2-.8 2-2 0-.6-.3-1-.6-1.4-.3-.4-.6-.8-.6-1.4 0-1.1.9-2 2-2H17a4 4 0 004-4c0-4-4-7.2-9-7.2z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/>',
    widgets: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
    photo: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>', apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', book: '<path d="M3 5c3-1.5 6-1.5 9 0v14c-3-1.5-6-1.5-9 0zM21 5c-3-1.5-6-1.5-9 0v14c3-1.5 6-1.5 9 0z"/>', font: '<path d="M4 19L9 5l5 14M6 14h6M16 19l3-8 3 8M17 16h4"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    wifi: '<path d="M2 9a15 15 0 0120 0M5 13a10 10 0 0114 0M8.5 16.5a5 5 0 017 0"/><circle cx="12" cy="20" r="1"/>', sort: '<path d="M7 4v16M3 16l4 4 4-4M14 6h7M14 12h5M14 18h3"/>', more: '<path d="M9 6l6 6-6 6"/>'
  };
  function ic(n, s) { return '<svg class="vi" width="' + (s || 28) + '" height="' + (s || 28) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (IC[n] || '') + '</svg>'; }
  /* palette of each theme's settings (taken from the reference pictures) */
  var PAL = {
    emerald: { bg: '#f7f2e8', ink: '#16201b', ink2: '#5f6a63', card: '#ffffff', line: 'rgba(0,0,0,.09)', acc: '#0d5c3a', on: '#ffffff', sel: '#0d5c3a', selInk: '#ffffff', sw: ['#0d5c3a', '#5b9ee6', '#c08a64', '#b79be6'] },
    paper: { bg: '#f7ecd9', ink: '#3b1f0e', ink2: '#7a5a42', card: '#fffaf1', line: 'rgba(66,33,13,.12)', acc: '#a23411', on: '#ffffff', sel: '#a23411', selInk: '#ffffff', sw: ['#a23411', '#2f6e5e', '#5b9ee6', '#b79be6'] },
    lav: { bg: '#0c0a1f', ink: '#f2eeff', ink2: '#a7a1c9', card: 'rgba(255,255,255,.05)', line: 'rgba(255,255,255,.1)', acc: '#b7a4ff', on: '#1b1538', sel: '#cfc3ff', selInk: '#1b1538', sw: ['#8b5cf6', '#22d3ee', '#f59e0b', '#ec4899'] },
    blue: { bg: '#021634', ink: '#ffffff', ink2: '#9fb4d3', card: 'rgba(255,255,255,.04)', line: 'rgba(255,255,255,.12)', acc: '#22e1ff', on: '#001a2b', sel: '#062a44', selInk: '#ffffff', sw: ['#20daff', '#22c55e', '#f5b041', '#a78bfa'] },
    cine: { bg: 'rgba(22,19,17,.94)', ink: '#ffffff', ink2: '#b9b0a6', card: 'rgba(255,255,255,.05)', line: 'rgba(255,255,255,.1)', acc: '#f6c66b', on: '#2a1d05', sel: '#fbe8c0', selInk: '#2a1d05', sw: ['#ffc344', '#20daff', '#22c55e', '#f472b6'] }
  };
  var LOOK = { nv_emerald: ['زمردي', 'nv/img/emerald.jpg'], nv_blue: ['أزرق ليلي', ''], nv_paper: ['ورقي', 'nv/img/ivory.jpg'], nv_cine: ['سينمائي', 'nv/img/balloon.jpg'], nv_lav: ['لافندر', 'nv/img/flower.jpg'] };
  var LOOK_ORDER = ['nv_emerald', 'nv_blue', 'nv_paper', 'nv_cine', 'nv_lav'];
  var SIZES = [['s', 'صغير'], ['m', 'متوسط'], ['l', 'كبير']];
  function cyc(list, v, dir) { var i = 0; for (var j = 0; j < list.length; j++) if (list[j][0] === v) i = j; i = (i + dir + list.length) % list.length; return list[i][0]; }
  function nameOf(list, v) { for (var j = 0; j < list.length; j++) if (list[j][0] === v) return list[j][1]; return list[0][1]; }
  function onOff(v) { return v ? 'مفعّل' : 'متوقف'; }
  /* the change shows on the home at once; when this page hides the home it waits for the page to close */
  function live() { NV.setTemp(W, layout === 'tabs'); }
  function set(k, v) { W[k] = v; live(); }
  function setIn(o, k, v) { var x = {}; for (var a in W[o]) x[a] = W[o][a]; x[k] = v; W[o] = x; live(); }
  /* ---------- the options (one place for every setting; all three layouts read these) ---------- */
  function sections() {
    var A = api();
    return [
      { id: 'look', t: 'المظهر', t2: 'المظهر والألوان', ic: 'palette', rows: [
        { k: 'gallery' },
        { t: 'لون التمييز', type: 'swatch' },
        { t: 'حجم الخط', type: 'cycle', v: nameOf(SIZES, W.font), go: function (d) { set('font', cyc(SIZES, W.font, d)); } },
        { t: 'شفافية البطاقات', type: 'slider', v: 100 - W.cardOp, go: function (d) { set('cardOp', Math.max(30, Math.min(100, W.cardOp - d * 10))); } }
      ] },
      { id: 'widgets', t: 'الويدجتات', t2: 'ترتيب الويدجتات', ic: 'widgets', rows: [
        { t: 'الوقت والطقس والآية', type: 'toggle', v: W.w.info !== false, go: function () { setIn('w', 'info', W.w.info === false); } },
        { t: 'صوري', type: 'toggle', v: W.w.photo !== false, go: function () { setIn('w', 'photo', W.w.photo === false); } },
        { t: 'المناسبات الدينية', type: 'toggle', v: W.w.occ !== false, go: function () { setIn('w', 'occ', W.w.occ === false); } },
        { t: 'الاختصارات', type: 'toggle', v: W.w.sc !== false, go: function () { setIn('w', 'sc', W.w.sc === false); } }
      ] },
      { id: 'photos', t: 'الصور', t2: 'الصور والخلفيات', ic: 'photo', rows: [
        { t: 'إضافة من الهاتف', type: 'link', v: '›', go: function () { close(true); A.openPhotos(); } },
        { t: 'تبديل الصور تلقائياً', type: 'toggle', v: W.photoAuto !== false, go: function () { set('photoAuto', W.photoAuto === false); } },
        { t: 'مدة عرض الصورة', type: 'cycle', v: photoTxt(W.photoSec), go: function (d) { set('photoSec', cycN([60, 300, 600, 900, 1800], W.photoSec, d)); } },
        { t: 'الصورة التالية', type: 'link', v: '↻', go: function () { NV.photoNext(); } }
      ] },
      { id: 'apps', t: 'التطبيقات', t2: 'التطبيقات والاختصارات', ic: 'apps', rows: [
        { k: 'strip' },
        { t: 'حجم الأيقونات', type: 'cycle', v: nameOf(SIZES, W.icon), go: function (d) { set('icon', cyc(SIZES, W.icon, d)); } },
        { t: 'ترتيب التطبيقات', type: 'link', icon: 'sort', go: function () { close(true); A.appsOrder(); } },
        { t: 'إظهار الأسماء', type: 'toggle', v: W.names !== false, go: function () { set('names', W.names === false); } },
        { t: 'إظهار الفاصل', type: 'toggle', v: W.divider !== false, go: function () { set('divider', W.divider === false); } },
        { t: 'التطبيقات الإضافية', type: 'cycle', v: ar(W.extraN), go: function (d) { set('extraN', Math.max(0, Math.min(6, W.extraN + d))); } },
        { t: 'وضوح الأيقونات الإضافية', type: 'slider', v: W.extraOp, go: function (d) { set('extraOp', Math.max(10, Math.min(60, W.extraOp + d * 5))); } }
      ] },
      { id: 'sc', t: 'الاختصارات', t2: 'الاختصارات', ic: 'bolt', rows: [['edit', 'تعديل الواجهة'], ['search', 'بحث'], ['inputs', 'المداخل'], ['devset', 'إعدادات الجهاز'], ['power', 'إيقاف التشغيل']].map(function (x) {
        return { t: x[1], type: 'toggle', v: W.sc[x[0]] !== false, go: function () { setIn('sc', x[0], W.sc[x[0]] === false); } }; }) },
      { id: 'faith', t: 'المحتوى الديني', t2: 'الآيات والأحاديث', ic: 'book', rows: [
        { t: 'الآيات والأحاديث', type: 'cycle', v: nameOf([['mix', 'الآيات والأحاديث'], ['ayah', 'آيات فقط'], ['hadith', 'أحاديث فقط']], W.wisdom), go: function (d) { set('wisdom', cyc([['mix'], ['ayah'], ['hadith']], W.wisdom, d)); } },
        { t: 'المناسبات الدينية', type: 'toggle', v: W.occ !== false, go: function () { set('occ', W.occ === false); } },
        { t: 'تعديل التاريخ الهجري', type: 'cycle', v: A.hijri(), go: function (d) { A.hijri(d > 0 ? 'ArrowLeft' : 'ArrowRight'); NV.refresh(); } },
        { t: 'كل الإعدادات (الأذان، القرآن، المباريات…)', type: 'link', icon: 'gear', go: function () { close(false); A.all(); } }
      ] }
    ];
  }
  function cycN(l, v, d) { var i = l.indexOf(v); if (i < 0) i = 1; i = Math.max(0, Math.min(l.length - 1, i + d)); return l[i]; }
  function photoTxt(s) { var m = Math.round(s / 60); return m <= 1 ? 'دقيقة' : ar(m) + (m <= 10 ? ' دقائق' : ' دقيقة'); }
  /* ---------- drawing ---------- */
  function rowHtml(r, i, f) {
    var cls = 'vr' + (f ? ' f' : '') + ' t-' + (r.type || 'x'), v = '';
    if (r.type === 'toggle') v = '<i class="vsw' + (r.v ? ' on' : '') + '"><b></b></i>';
    else if (r.type === 'cycle') v = '<span class="vcy"><em>‹</em><b>' + esc(r.v) + '</b><em>›</em></span>';
    else if (r.type === 'slider') v = '<span class="vsl"><u>' + ar(r.v) + '٪</u><s><i style="width:' + Math.max(0, Math.min(100, r.v)) + '%"></i><b style="right:' + Math.max(0, Math.min(100, r.v)) + '%"></b></s></span>';
    else if (r.type === 'swatch') v = '<span class="vsws">' + PAL[NV.theme(thId).t].sw.map(function (c, j) { return '<i class="' + ((W.acc || PAL[NV.theme(thId).t].sw[0]) === c ? 'on' : '') + '" style="background:' + c + '"></i>'; }).join('') + '</span>';
    else if (r.type === 'link') v = r.icon ? ic(r.icon, 30) : '<span class="vlk">' + esc(r.v || '›') + '</span>';
    return '<div class="' + cls + '" data-i="' + i + '"><span class="vt">' + esc(r.t) + '</span>' + v + '</div>';
  }
  function gallery(fi) {
    var cur = NV.cur();
    return '<div class="vgal">' + LOOK_ORDER.map(function (id, j) {
      var L = LOOK[id];
      return '<div class="vg' + (id === cur ? ' on' : '') + (fi === j ? ' f' : '') + '" data-g="' + j + '">' + (L[1] ? '<img src="' + L[1] + '" alt="">' : '<i class="vg-blue"></i>') + (id === cur ? '<em>' + ic('check', 30) + '</em>' : '') + '<b>' + esc(L[0]) + '</b></div>';
    }).join('') + '</div>';
  }
  function strip() {
    var d = NV.data(), l = (d.apps || []).slice(0, 7 + Math.max(0, W.extraN));
    return '<div class="vprev"><div class="vpl">' + ic('eye', 26) + ' معاينة</div><div class="vstrip">' + l.map(function (a, i) {
      var ex = i >= 7, img = a.custom || a.icon;
      return (i === 7 && W.divider !== false ? '<i class="vdv"></i>' : '') + '<div class="vsa' + (ex ? ' ex' : '') + '" style="' + (ex ? 'opacity:' + W.extraOp / 100 : '') + '">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<b>' + esc((a.label || '?').charAt(0)) + '</b>') + (W.names !== false ? '<span>' + esc(a.label) + '</span>' : '') + '</div>';
    }).join('') + '</div></div>';
  }
  /* what the page is made of: while it stays the same, a key only moves the highlight or rewrites the rows that changed */
  function shape() { return [layout, st.tab, st.sec, !!st.fontOnly, NV.cur()].join('|'); }
  function vals() { return JSON.stringify(W) + '|' + api().hijri(); }
  function mark() {
    var it = (st.items || [])[st.ri], R = st.z === 'row', on = {
      'data-i': R ? st.ri : -1, 'data-tab': st.z === 'tab' ? st.tab : -1, 'data-ft': st.z === 'ft' ? st.fz : -1,
      'data-g': st.z === 'gal' || (R && it && it.gallery) ? st.gi : -1, 'data-sec': R ? st.ri : -1, 'data-tile': R ? st.ri - 1 : -1 };
    for (var a in on) { var l = el.querySelectorAll('[' + a + ']'); for (var i = 0; i < l.length; i++) l[i].classList.toggle('f', +l[i].getAttribute(a) === on[a]); }
  }
  function patch() {
    var s = sections()[layout === 'tabs' ? st.tab : st.sec]; if (!s) return;
    var rows = s.rows.filter(function (r) { return r.k !== 'strip' && !(r.k && layout === 'preview') && !(st.fontOnly && r.t !== 'حجم الخط'); });
    st.items = rows.map(function (r) { return r.k === 'gallery' ? { gallery: 1 } : r; });
    rows.forEach(function (r, i) { var e = el.querySelector('[data-i="' + i + '"]'); if (!e || r.k) return; var t = document.createElement('div'); t.innerHTML = rowHtml(r, i, false); e.innerHTML = t.firstChild.innerHTML; });
    var pv = el.querySelector('.vprev'); if (pv) pv.outerHTML = strip();
    if (layout === 'preview') shotSoon();
  }
  var tbT = null;
  function update() {
    var sh = shape(), v = vals();
    clearTimeout(tbT);
    if (sh !== st.sh) {
      /* running along the tabs: the tab lights up at once, its page is drawn when the remote rests on it */
      if (layout === 'tabs' && st.z === 'tab') {
        var l = el.querySelectorAll('[data-tab]'); for (var i = 0; i < l.length; i++) l[i].classList.toggle('on', i === st.tab);
        mark(); tbT = setTimeout(function () { if (open) draw(); }, 130); return;
      }
      return draw();
    }
    if (v !== st.v) { st.v = v; patch(); }
    mark();
  }
  function draw() {
    st.sh = shape(); st.v = vals();
    var secs = sections(), P = PAL[NV.theme(thId).t];
    el.className = 'on v-' + layout + ' vp-' + NV.theme(thId).t;
    ['bg', 'ink', 'ink2', 'card', 'line', 'acc', 'on', 'sel', 'selInk'].forEach(function (k) { el.style.setProperty('--v-' + k, P[k]); });
    if (layout === 'tabs') drawTabs(secs); else if (layout === 'preview') drawPreview(secs); else drawPanel(secs);
  }
  function head(title, backIc) {
    var d = NV.data(), t = d.time || {}, h = +String(t.hm || '').split(':')[0] || 12;
    return '<div class="vh"><div class="vh-r">' + ic(backIc || 'back', 34) + '<h1>' + esc(title) + '</h1></div><div class="vh-l"><b>' + (h < 10 ? '0' + h : h) + ':' + (t.mm || '00') + '</b>' + ic('wifi', 30) + '</div></div>';
  }
  function foot(fz) {
    return '<div class="vft"><div class="vbtn pri' + (st.z === 'ft' && fz === 0 ? ' f' : '') + '" data-ft="0">' + ic('check', 28) + ' حفظ التغييرات</div><div class="vbtn' + (st.z === 'ft' && fz === 1 ? ' f' : '') + '" data-ft="1">' + ic('undo', 26) + ' استعادة الافتراضي</div>' +
      '<div class="vkeys"><span><i>OK</i> اختيار</span><span>' + ic('undo', 22) + ' رجوع</span></div></div>';
  }
  /* «tabs»: المظهر، الويدجتات… along the top */
  function drawTabs(secs) {
    var s = secs[st.tab], h = head('إعدادات الواجهة') + '<div class="vtabs">' + secs.map(function (x, i) {
      return '<div class="vtab' + (i === st.tab ? ' on' : '') + (st.z === 'tab' && i === st.tab ? ' f' : '') + '" data-tab="' + i + '">' + ic(x.ic, 30) + '<span>' + esc(x.t) + '</span></div>'; }).join('') + '</div><div class="vbody">';
    var rows = s.rows, items = [], body = '', cols = [];
    rows.forEach(function (r) {
      if (r.k === 'gallery') { body += gallery(st.z === 'row' && st.ri === items.length ? st.gi : -1); items.push({ gallery: 1 }); }
      else if (r.k === 'strip') body += strip();
      else { items.push(r); cols.push(r); }
    });
    var start = items.length - cols.length;
    var half = s.id === 'look' ? cols.length : Math.ceil(cols.length / 2);
    body += '<div class="vrows' + (s.id === 'look' ? ' inline' : ' two') + '">';
    cols.forEach(function (r, j) { body += rowHtml(r, start + j, st.z === 'row' && st.ri === start + j); });
    body += '</div>';
    st.items = items;
    el.innerHTML = '<div class="vwrap">' + h + body + '</div>' + foot(st.fz) + '</div>';
  }
  /* «preview»: sections on the right, the live home and the five looks on the left */
  function drawPreview(secs) {
    var h = head('إعدادات الواجهة'), right = '';
    if (st.sec < 0) {
      right = secs.map(function (x, i) { return '<div class="vsec' + (st.z === 'row' && st.ri === i ? ' f' : '') + '" data-sec="' + i + '">' + ic(x.ic, 40) + '<span>' + esc(x.t2) + '</span>' + ic('more', 30) + '</div>'; }).join('');
      st.items = secs.map(function (x) { return { sec: 1 }; });
    } else {
      var s = secs[st.sec], items = [];
      right = '<div class="vsub">' + ic('back', 30) + '<b>' + esc(s.t2) + '</b></div>';
      s.rows.forEach(function (r) { if (r.k) return; right += rowHtml(r, items.length, st.z === 'row' && st.ri === items.length); items.push(r); });
      st.items = items;
    }
    var gi = st.z === 'gal' ? st.gi : -1;
    el.innerHTML = '<div class="vwrap">' + h + '<div class="vpv-body"><div class="vpv-r">' + right + '</div><div class="vpv-l"><div class="vpv-t">' + ic('eye', 40) + ' معاينة الواجهة</div><div class="vpv-f"><div id="vpvShot"></div></div>' +
      '<div class="vpv-t2">اختر المظهر</div>' + gallery(gi) + '</div></div></div>' + foot(st.fz);
    shotSoon();
  }
  var shT = null;
  function shotSoon() { clearTimeout(shT); shT = setTimeout(function () { if (open) shot(); }, 160); }
  function shot() { var b = $('vpvShot'); if (b) { b.className = 'nvh'; b.style.setProperty('--nv-acc', W.acc || NV.theme().acc); b.innerHTML = NV.snapshot().replace(/ id="nvApps"/, ''); } }
  /* «panel»: «تخصيص الواجهة» over the home, a tile opens its own panel */
  function drawPanel(secs) {
    var body = '';
    if (st.sec < 0) {
      var cur = NV.cur(), L = LOOK[cur] || ['', ''];
      body = '<div class="vpn-h">' + ic('gear', 34) + '<h1>تخصيص الواجهة</h1><i class="vx">' + ic('x', 26) + '</i></div>' +
        '<div class="vpn-big' + (st.z === 'row' && st.ri === 0 ? ' f' : '') + '" data-sec="0"><div><b>المظهر</b><small>' + esc(L[0]) + '</small></div><span class="vpn-th">' + LOOK_ORDER.filter(function (x) { return LOOK[x][1]; }).slice(0, 3).map(function (x) { return '<img src="' + LOOK[x][1] + '" alt="">'; }).join('') + '</span></div><div class="vpn-grid">';
      var tiles = [[1, 'الويدجتات', 'widgets'], [2, 'الصور والخلفيات', 'photo'], [3, 'التطبيقات', 'apps'], [4, 'الاختصارات', 'bolt'], [5, 'المحتوى الديني', 'book'], [0, 'الخطوط', 'font']];
      tiles.forEach(function (x, j) { body += '<div class="vpn-tile' + (st.z === 'row' && st.ri === j + 1 ? ' f' : '') + '" data-tile="' + j + '">' + ic(x[2], 40) + '<span>' + esc(x[1]) + '</span></div>'; });
      body += '</div>';
      st.items = [{ sec: 0 }].concat(tiles.map(function (x) { return { sec: x[0], font: x[1] === 'الخطوط' }; }));
    } else {
      var s = secs[st.sec], items = [];
      body = '<div class="vpn-h">' + ic(s.ic, 34) + '<h1>' + esc(s.id === 'apps' ? 'شريط التطبيقات' : s.t2) + '</h1><i class="vx">' + ic('back', 26) + '</i></div><div class="vpn-rows">';
      s.rows.forEach(function (r) {
        if (r.k === 'gallery') { body += gallery(st.z === 'row' && st.ri === items.length ? st.gi : -1); items.push({ gallery: 1 }); return; }
        if (r.k || (st.fontOnly && r.t !== 'حجم الخط')) return;
        body += rowHtml(r, items.length, st.z === 'row' && st.ri === items.length); items.push(r);
      });
      body += '</div>';
      st.items = items;
    }
    el.innerHTML = '<div class="vpn">' + body + foot(st.fz) + '</div><div class="vpn-keys"><span><i>OK</i> اختيار</span><span>' + ic('undo', 22) + ' رجوع</span></div>';
  }
  /* ---------- keys ---------- */
  function rowAct(k) {
    var it = st.items[st.ri]; if (!it) return;
    if (it.gallery) {
      if (k === 'ArrowLeft') st.gi = Math.min(LOOK_ORDER.length - 1, st.gi + 1);
      else if (k === 'ArrowRight') st.gi = Math.max(0, st.gi - 1);
      else if (k === 'ok') pickLook(LOOK_ORDER[st.gi]);
      return;
    }
    if (it.sec !== undefined) { if (k === 'ok') { st.sec = it.sec; st.fontOnly = !!it.font; st.ri = 0; st.gi = Math.max(0, LOOK_ORDER.indexOf(NV.cur())); } return; }
    if (it.type === 'swatch') {
      var sw = PAL[NV.theme(thId).t].sw, i = Math.max(0, sw.indexOf(W.acc || sw[0]));
      if (k === 'ArrowLeft') i = Math.min(sw.length - 1, i + 1); else if (k === 'ArrowRight') i = Math.max(0, i - 1); else if (k === 'ok') i = (i + 1) % sw.length;
      set('acc', i === 0 ? '' : sw[i]); return;
    }
    if (!it.go) return;
    if (it.type === 'toggle' || it.type === 'link') { if (k === 'ok' || it.type === 'toggle') it.go(); return; }
    if (k === 'ArrowLeft') it.go(1); else if (k === 'ArrowRight') it.go(-1); else if (k === 'ok') it.go(1);
  }
  function pickLook(id) {
    if (!id || id === NV.cur()) return;
    NV.use(id); live();
    st.gi = LOOK_ORDER.indexOf(id);
  }
  function key(k) {
    if (k === 'back') {
      if (st.z === 'ft') { st.z = 'row'; { if (open) update(); return; } }
      if (layout !== 'tabs' && st.sec >= 0) { st.sec = -1; st.ri = 0; st.fontOnly = false; { if (open) update(); return; } }
      if (layout === 'tabs' && st.z === 'row') { st.z = 'tab'; { if (open) update(); return; } }
      return close(false);
    }
    var n = (st.items || []).length;
    if (st.z === 'tab') {
      if (k === 'ArrowLeft') st.tab = Math.min(sections().length - 1, st.tab + 1);
      else if (k === 'ArrowRight') st.tab = Math.max(0, st.tab - 1);
      else if (k === 'ArrowDown' || k === 'ok') { st.z = 'row'; st.ri = 0; st.gi = Math.max(0, LOOK_ORDER.indexOf(NV.cur())); }
      { if (open) update(); return; }
    }
    if (st.z === 'ft') {
      if (k === 'ArrowLeft') st.fz = 1; else if (k === 'ArrowRight') st.fz = 0;
      else if (k === 'ArrowUp') st.z = layout === 'preview' && st.sec < 0 ? 'gal' : 'row';
      else if (k === 'ok') { if (st.fz === 0) return save(); defaults(); }
      { if (open) update(); return; }
    }
    if (st.z === 'gal') {
      if (k === 'ArrowLeft') st.gi = Math.min(LOOK_ORDER.length - 1, st.gi + 1);
      else if (k === 'ArrowRight') st.gi = Math.max(0, st.gi - 1);
      else if (k === 'ok') pickLook(LOOK_ORDER[st.gi]);
      else if (k === 'ArrowUp') { st.z = 'row'; st.ri = Math.max(0, n - 1); }
      else if (k === 'ArrowDown') st.z = 'ft';
      { if (open) update(); return; }
    }
    /* rows */
    var grid = layout === 'panel' && st.sec < 0, two = layout === 'tabs' && sections()[st.tab].id !== 'look';
    if (k === 'ArrowDown') {
      if (grid) { var j = st.ri === 0 ? 1 : st.ri + 2; if (j < n) st.ri = j; else st.z = 'ft'; }
      else if (st.ri < n - 1) st.ri++;
      else st.z = layout === 'preview' ? 'gal' : 'ft';
    } else if (k === 'ArrowUp') {
      if (grid) { if (st.ri <= 2) st.ri = 0; else st.ri -= 2; }
      else if (st.ri > 0) st.ri--;
      else if (layout === 'tabs') st.z = 'tab';
    } else if (grid && (k === 'ArrowLeft' || k === 'ArrowRight') && st.ri > 0) {
      if (k === 'ArrowLeft' && st.ri % 2 === 1 && st.ri + 1 < n) st.ri++; else if (k === 'ArrowRight' && st.ri % 2 === 0) st.ri--;
    } else rowAct(k);
    if (open) update();
  }
  function tap(t) {
    while (t && t !== el && t.nodeType === 1) {
      var a = t.getAttribute;
      if (a.call(t, 'data-ft') !== null) { st.z = 'ft'; st.fz = +a.call(t, 'data-ft'); key('ok'); return true; }
      if (a.call(t, 'data-tab') !== null) { st.tab = +a.call(t, 'data-tab'); st.z = 'row'; st.ri = 0; if (open) update(); return true; }
      if (a.call(t, 'data-g') !== null) { pickLook(LOOK_ORDER[+a.call(t, 'data-g')]); if (open) update(); return true; }
      if (a.call(t, 'data-sec') !== null) { st.sec = +a.call(t, 'data-sec'); st.ri = 0; st.fontOnly = false; if (open) update(); return true; }
      if (a.call(t, 'data-tile') !== null) { st.z = 'row'; st.ri = +a.call(t, 'data-tile') + 1; rowAct('ok'); if (open) update(); return true; }
      if (a.call(t, 'data-i') !== null) { st.z = 'row'; st.ri = +a.call(t, 'data-i'); rowAct('ok'); if (open) update(); return true; }
      if (t.classList && t.classList.contains('vx')) { key('back'); return true; }
      t = t.parentNode;
    }
    return true;
  }
  /* ---------- open / save / cancel ---------- */
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function save() {
    var A = api(), c = copy(W); NV.setTemp(null); A.setCfg(c);
    if (NV.cur() !== origSkin) A.setSkin(NV.cur());
    origSkin = NV.cur(); orig = copy(c);
    A.toast('تم حفظ التغييرات'); close(true);
  }
  function defaults() { W = copy(NV.def); W.w = copy(NV.def.w); W.sc = copy(NV.def.sc); live(); api().toast('رجعت القيم الافتراضية · اضغط «حفظ التغييرات» لتثبيتها'); }
  function close(keep) {
    if (!open) return; open = false;
    if (!keep) { NV.setTemp(null); if (NV.cur() !== origSkin) NV.use(origSkin); }
    else NV.setTemp(null);
    clearTimeout(shT); clearTimeout(tbT); document.body.classList.remove('nvs-full');
    if (el) { el.className = ''; el.innerHTML = ''; }
    var A = api(); if (A.getLayer() === 'nvs') A.setLayer('main'); A.refreshNav();
  }
  var NVS = {
    open: function () {
      if (!window.NV || !NV.on()) return;
      if (!el) { el = document.createElement('div'); el.id = 'nvs'; ($('stage') || document.body).appendChild(el); }
      thId = NV.cur(); origSkin = thId; layout = NV.theme(thId).set;
      orig = NV.cfg(); W = copy(orig);
      st = { z: layout === 'tabs' ? 'tab' : 'row', tab: 0, ri: 0, gi: Math.max(0, LOOK_ORDER.indexOf(thId)), fz: 0, sec: -1, items: [] };
      open = true; api().setLayer('nvs'); document.body.classList.toggle('nvs-full', layout !== 'panel'); live(); draw();
    },
    isOpen: function () { return open; },
    redraw: function () { if (open) draw(); },
    key: function (k) { if (open) key(k); },
    tap: function (t) { return open ? tap(t) : false; },
    close: function () { close(false); }
  };
  window.NVS = NVS;
})();
