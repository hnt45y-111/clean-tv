/* The settings of the new interfaces (nv.js): everything the app can set, drawn in the way the designer gave each interface:
   • tabs    (زمردي، ورقي، لافندر): a strip of sections on top, the options under it in columns
   • preview (أزرق ليلي): the sections on the right, a live picture of the home and the five looks on the left
   • panel   (سينمائي): a side panel over the home, with a tile for every section
   The interface's own options are written here; all the others are the sections of app.js (nxsCats), the same ones the full settings page (nxs.js) shows,
   so an option added there shows up here by itself. Every change is kept at once; «حفظ التغييرات» keeps it and closes the page. ES5. */
(function () {
  'use strict';
  var el = null, open = false, st = null, W = null, dirty = false, saveT = null, layout = 'tabs', thId = '', defT = 0, tbT = null, shT = null, picT = null, dr = null;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function api() { return NV.api(); }
  function ar(n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function sheet() { return !!(window.NXS && NXS.sheetOn && NXS.sheetOn()); }
  var IC = {
    back: '<path d="M5 12h14M13 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12l4 4 10-10"/>', undo: '<path d="M4 9h11a5 5 0 010 10H9"/><path d="M8 5L4 9l4 4"/>',
    palette: '<path d="M12 3a9 9 0 100 18c1.2 0 2-.8 2-2 0-.6-.3-1-.6-1.4-.3-.4-.6-.8-.6-1.4 0-1.1.9-2 2-2H17a4 4 0 004-4c0-4-4-7.2-9-7.2z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/>',
    widgets: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/>',
    photo: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>', apps: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', faith: '<path d="M3 5c3-1.5 6-1.5 9 0v14c-3-1.5-6-1.5-9 0zM21 5c-3-1.5-6-1.5-9 0v14c3-1.5 6-1.5 9 0z"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    wifi: '<path d="M2 9a15 15 0 0120 0M5 13a10 10 0 0114 0M8.5 16.5a5 5 0 017 0"/><circle cx="12" cy="20" r="1"/>', sort: '<path d="M7 4v16M3 16l4 4 4-4M14 6h7M14 12h5M14 18h3"/>', more: '<path d="M9 6l6 6-6 6"/>'
  };
  function ic(n, s) { return '<svg class="vi" width="' + (s || 28) + '" height="' + (s || 28) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (IC[n] || (window.NX && NX.P[n]) || '') + '</svg>'; }
  /* palette of each theme's settings (taken from the reference pictures) */
  var PAL = {
    emerald: { bg: '#f7f2e8', ink: '#16201b', ink2: '#5f6a63', card: '#ffffff', line: 'rgba(0,0,0,.09)', acc: '#0d5c3a', on: '#ffffff', sel: '#0d5c3a', selInk: '#ffffff', sheet: '#ffffff', sw: ['#0d5c3a', '#5b9ee6', '#c08a64', '#b79be6'] },
    paper: { bg: '#f7ecd9', ink: '#3b1f0e', ink2: '#7a5a42', card: '#fffaf1', line: 'rgba(66,33,13,.12)', acc: '#a23411', on: '#ffffff', sel: '#a23411', selInk: '#ffffff', sheet: '#fffaf1', sw: ['#a23411', '#2f6e5e', '#5b9ee6', '#b79be6'] },
    lav: { bg: '#0c0a1f', ink: '#f2eeff', ink2: '#a7a1c9', card: 'rgba(255,255,255,.05)', line: 'rgba(255,255,255,.1)', acc: '#b7a4ff', on: '#1b1538', sel: '#cfc3ff', selInk: '#1b1538', sheet: '#1d1740', sw: ['#8b5cf6', '#22d3ee', '#f59e0b', '#ec4899'] },
    blue: { bg: '#021634', ink: '#ffffff', ink2: '#9fb4d3', card: 'rgba(255,255,255,.04)', line: 'rgba(255,255,255,.12)', acc: '#22e1ff', on: '#001a2b', sel: '#062a44', selInk: '#ffffff', sheet: '#0a2247', sw: ['#20daff', '#22c55e', '#f5b041', '#a78bfa'] },
    cine: { bg: 'rgba(22,19,17,.975)', ink: '#ffffff', ink2: '#b9b0a6', card: 'rgba(255,255,255,.05)', line: 'rgba(255,255,255,.1)', acc: '#f6c66b', on: '#2a1d05', sel: '#fbe8c0', selInk: '#2a1d05', sheet: '#1b1815', sw: ['#ffc344', '#20daff', '#22c55e', '#f472b6'] }
  };
  function pal() { return PAL[NV.theme(thId).t]; }
  var LOOK = { nv_emerald: ['زمردي', 'nv/img/emerald.jpg'], nv_blue: ['أزرق ليلي', ''], nv_paper: ['ورقي', 'nv/img/ivory.jpg'], nv_cine: ['سينمائي', 'nv/img/balloon.jpg'], nv_lav: ['لافندر', 'nv/img/flower.jpg'] };
  var LOOKS = ['nv_emerald', 'nv_blue', 'nv_paper', 'nv_cine', 'nv_lav'];
  function lookIx() { return Math.max(0, LOOKS.indexOf(NV.cur())); }
  var SIZES = [['s', 'صغير'], ['m', 'متوسط'], ['l', 'كبير']];
  /* the sections, in the same order in the three layouts: id, short name, full name, drawing */
  var META = [
    ['look', 'المظهر', 'المظهر والألوان', 'palette'], ['widgets', 'الويدجتات', 'الويدجتات وأماكنها', 'widgets'], ['photos', 'الصور', 'الصور والخلفيات', 'photo'],
    ['apps', 'التطبيقات', 'التطبيقات', 'apps'], ['sc', 'الاختصارات', 'الاختصارات', 'bolt'], ['faith', 'المحتوى الديني', 'الآيات والمناسبات', 'faith'],
    ['skin', 'كل الواجهات', 'كل الواجهات', 'tv'], ['adhan', 'الأذان والصلاة', 'الأذان والصلاة', 'mosque'], ['quran', 'القرآن الكريم', 'القرآن والأدعية', 'book'],
    ['matches', 'المباريات', 'المباريات', 'ball'], ['sport', 'الرياضة والأخبار', 'الرياضة والأخبار', 'news'], ['saver', 'شاشة التوقف', 'شاشة التوقف', 'moon'],
    ['family', 'العائلة والأطفال', 'العائلة والأطفال', 'kid'], ['extras', 'المميزات', 'المميزات', 'star'], ['mobile', 'الهاتف', 'الهاتف', 'cast'],
    ['health', 'صحة الجهاز', 'صحة الجهاز', 'pulse'], ['system', 'النظام', 'النظام وحول', 'gear']
  ];
  var ALIAS = { bg: 'photos', toolbar: 'sc' };
  /* the sections whose options change what the home looks like: the small picture is taken again after them */
  var SHOT = { look: 1, widgets: 1, photos: 1, apps: 1, sc: 1, faith: 1, skin: 1 };
  function loadCats() {
    st.cats = {}; st.secs = META.slice();
    var known = {}; META.forEach(function (m) { known[m[0]] = 1; });
    api().cats().forEach(function (c) { st.cats[c.id] = c; if (!known[c.id] && !ALIAS[c.id]) st.secs.push([c.id, c.t, c.t, c.ic]); });   /* a section added to the app later */
  }
  function cur() { return layout === 'tabs' ? st.tab : st.sec; }
  function root() { return layout !== 'tabs' && st.sec < 0; }
  function sub() { return st.subs[st.subs.length - 1]; }
  function secId() { return root() || sub() ? '' : st.secs[cur()][0]; }
  /* ---------- changing and keeping ---------- */
  function commit() { clearTimeout(saveT); if (!dirty) return; dirty = false; api().setCfg(copy(W)); }
  /* the change shows at once (when this page hides the home, the home waits for the page to close) and is kept a moment later */
  function live() { dirty = true; NV.setTemp(W, layout === 'tabs'); clearTimeout(saveT); saveT = setTimeout(commit, 1200); }
  function set(k, v) { W[k] = v; live(); }
  function setW(k, v) { W.w[k] = v; live(); }
  function next(list, v, d) { var i = 0; for (var j = 0; j < list.length; j++) if (list[j][0] === v) i = j; return list[(i + d + list.length) % list.length][0]; }
  function nameOf(list, v) { for (var j = 0; j < list.length; j++) if (list[j][0] === v) return list[j][1]; return list[0][1]; }
  function stepN(l, v, d) { var i = l.indexOf(v); if (i < 0) i = 1; return l[Math.max(0, Math.min(l.length - 1, i + d))]; }
  function secTxt(s) { var m = Math.round(s / 60); return m <= 1 ? 'دقيقة' : ar(m) + (m <= 10 ? ' دقائق' : ' دقيقة'); }
  /* ---------- the rows ---------- */
  function H(t) { return { head: 1, t: t }; }
  var ELSE = 'خيارات تخص باقي الواجهات';   /* these five have no place for them, but all the settings are here */
  function tog(t, v, go) { return { t: t, type: 'toggle', v: !!v, go: go }; }
  function pickOf(t, list, k) { return { t: t, type: 'cycle', v: nameOf(list, W[k]), go: function (d) { set(k, next(list, W[k], d)); } }; }
  function link(t, v, go, d) { return { t: t, type: 'link', v: v, go: go, d: d }; }
  var ON = /^(✓ ?)?(مفعّل|مفعّلة|شغّال|شغّالة|نعم|ظاهر|مختار)$/, OFF = /^(متوقف|متوقفة|مخفي|لا|غير مفعّل)$/;
  /* two values that take turns without saying so in their function */
  var TURN = /^(اتجاه شريط النتائج|عند الأذان|شكل العرض|أسماء الفرق|حركة الشريط|شكل الشريط)$/;
  /* a row of app.js as a row of this page: a switch, a value between two arrows, or a plain line that opens something */
  function wrap(r, plain) {
    if (r.card) return { head: 1, card: r.card };
    if (r.head) return { head: 1, t: r.label };
    var v = r.value == null ? '' : String(r.value), o = { t: r.label, d: r.desc, v: v, r: r, img: r.img, ico: r.ico, mv: r.mv, type: 'link' };
    if (r.sw !== undefined) { o.type = 'toggle'; o.v = !!r.sw; }
    else if (!plain && r.act) {
      if (r.act.length || TURN.test(r.label)) o.type = 'cycle';
      else if (ON.test(v)) { o.type = 'toggle'; o.v = true; } else if (OFF.test(v)) { o.type = 'toggle'; o.v = false; }
    }
    return o;
  }
  function G(id, test) {
    var c = st.cats[id], o = [];
    ((c && c.rows()) || []).forEach(function (r) { if (!test || (!r.head && test.test(r.label))) o.push(wrap(r, id === 'skin')); });
    return o;
  }
  function rowsOf(id) {
    var A = api(), r = [];
    if (id === 'look') {
      if (layout !== 'preview') r.push({ k: 'gallery' });   /* there the five looks are always on the left */
      r.push({ t: 'لون التمييز', type: 'swatch' }, pickOf('حجم الخط', SIZES, 'font'),
        { t: 'شفافية البطاقات', type: 'slider', v: 100 - W.cardOp, go: function (d) { set('cardOp', Math.max(30, Math.min(100, W.cardOp - d * 10))); } });
      return r.concat(G('look', /الحركات|صوت النقر|الوضع الخفيف/).map(function (o) { o.t = o.t.replace(/ عند التنقل| \(.*\)$/, ''); return o; }));
    }
    if (id === 'widgets') {
      var X = (W.xw || {})[thId] || [], T = (window.NX && NX.types) || {};
      r = [tog('الوقت والطقس والآية', W.w.info !== false, function () { setW('info', W.w.info === false); }), tog('صوري', W.w.photo !== false, function () { setW('photo', W.w.photo === false); }),
        tog('المناسبات الدينية', W.w.occ !== false, function () { setW('occ', W.w.occ === false); }), tog('الاختصارات', W.w.sc !== false, function () { setW('sc', W.w.sc === false); }),
        H('الأماكن والأحجام'), link('تعديل الأماكن والأحجام', '›', function () { close(); NV.edit(true); }, 'تحريك أي جزء وتكبيره وتصغيره من الشاشة نفسها')];
      if (W.pos && W.pos[thId]) r.push(link('إرجاع الأماكن الأصلية', '↺', function () { delete W.pos[thId]; live(); A.toast('أُعيدت الأماكن الأصلية'); }));
      if (X.length) r.push(H('الويدجتات المضافة'));
      X.forEach(function (x) { r.push(link('حذف: ' + (T[x.t] || [''])[0], '✕', function () { W.xw[thId] = X.filter(function (o) { return o !== x; }); live(); A.toast('حُذف الويدجت'); })); });
      r.push(H('إضافة ويدجت'));
      Object.keys(T).forEach(function (t) { r.push(link(T[t][0], '＋', function () { close(); NV.addX(t); })); });
      return r.concat([H(ELSE)], G('widgets', /حالة الإنترنت/));
    }
    if (id === 'photos') {
      r = [link('اختيار صورة', '›', function () { close(); A.pickPhoto(); }, 'تبقى ثابتة في مكان «صوري»')];
      if (W.pin) r.push(link('إلغاء تثبيت الصورة', '✕', function () { set('pin', ''); }));
      return r.concat([link('إضافة صورة من الجهاز', '＋', function () { close(); A.addPhoto(); }),
        pickOf('مصدر الصور', [['auto', 'صوري'], ['theme', 'صور الواجهة'], ['bg', 'خلفيات التطبيق']], 'src'),
        tog('تبديل الصور تلقائياً', W.photoAuto !== false, function () { set('photoAuto', W.photoAuto === false); }),
        { t: 'مدة عرض الصورة', type: 'cycle', v: secTxt(W.photoSec), go: function (d) { set('photoSec', stepN([60, 300, 600, 900, 1800], W.photoSec, d)); } },
        link('الصورة التالية', '↻', function () { if (W.pin) set('pin', ''); NV.photoNext(); A.toast('تبدّلت الصورة'); })], G('bg', /مصادر الخلفيات/), [H(ELSE)], G('bg', /لون السماء/));
    }
    if (id === 'apps') {
      var own = [pickOf('حجم الأيقونات', SIZES, 'icon'), { t: 'ترتيب التطبيقات', type: 'link', icon: 'sort', go: function () { for (var i = 0; i < st.items.length; i++) if (st.items[i].mv) { st.ri = i; return; } } },
        tog('إظهار الأسماء', W.names !== false, function () { set('names', W.names === false); }), tog('إظهار الفاصل', W.divider !== false, function () { set('divider', W.divider === false); }),
        { t: 'التطبيقات الإضافية', type: 'cycle', v: ar(W.extraN), go: function (d) { set('extraN', Math.max(0, Math.min(6, W.extraN + d))); } },
        { t: 'وضوح الأيقونات الإضافية', type: 'slider', v: W.extraOp, go: function (d) { set('extraOp', Math.max(10, Math.min(60, W.extraOp + d * 5))); } },
        pickOf('جهة التطبيقات', [['right', 'من اليمين'], ['left', 'من اليسار']], 'side'),
        { t: 'شكل الأيقونات', type: 'cycle', v: W.glyph ? 'رسمة الواجهة' : 'أيقونة التطبيق', go: function () { set('glyph', !W.glyph); } }];
      var all = G('apps'), k = 0; while (all[k] && !all[k].head) k++;   /* the first rows there are the same options, for the other interfaces */
      if (all[k]) all[k].t += ' · OK للإخفاء، ‹ › للترتيب';
      return own.concat(all.slice(k));
    }
    if (id === 'sc') {
      /* the ones shown come first; the list keeps its order while the page is open, so the highlight does not jump */
      var have = NV.scList(W);
      if (!st.so) st.so = have.concat(A.tools().filter(function (x) { return have.indexOf(x) < 0; })).filter(function (x) { return NV.scName(x); });
      r = [H('OK للإظهار والإخفاء · ‹ › لتغيير المكان · لحد ' + ar(NV.scMax) + ' اختصارات')];
      st.so.forEach(function (x, i) {
        var on = have.indexOf(x) >= 0;
        r.push({ t: NV.scName(x), type: 'toggle', v: on, mv: 1, go: function (d, k) {
          if (k === 'ok') {
            if (!on && have.length >= NV.scMax) return A.toast('أقصى عدد للاختصارات ' + ar(NV.scMax));
            have = on ? have.filter(function (y) { return y !== x; }) : have.concat(x);
          } else {
            var j = i + d; if (j < 0 || j >= st.so.length) return;
            st.so.splice(i, 1); st.so.splice(j, 0, x); st.ri += d;
          }
          set('scl', st.so.filter(function (y) { return have.indexOf(y) >= 0; }));
        } });
      });
      return r.concat([H(ELSE)], G('toolbar', /^(الاسم في أعلى|صورتك|شكل أيقونات الأعلى|المسافة بين|مكان زر)/));
    }
    if (id === 'faith') {
      return [pickOf('الآيات والأحاديث', [['mix', 'الآيات والأحاديث'], ['ayah', 'آيات فقط'], ['hadith', 'أحاديث فقط']], 'wisdom'),
        tog('المناسبات الدينية', W.occ !== false && W.w.occ !== false, function () { var on = W.occ !== false && W.w.occ !== false; W.w.occ = !on; set('occ', !on); })]
        .concat(G('widgets', /تبديل الآية/), G('adhan', /التاريخ الهجري/));
    }
    if (id === 'sport') return G('sport').concat([H('الأخبار (تظهر بويدجت «آخر الأخبار»)')], G('widgets', /^(الأخبار|مصدر الأخبار|نوع الأخبار)$/));
    return G(id);
  }
  /* ---------- drawing ---------- */
  function rowIn(r) {
    var v = '', p = Math.max(0, Math.min(100, r.v));
    if (r.type === 'toggle') v = (r.mv ? '<span class="vmv">‹ ›</span>' : '') + '<i class="vsw' + (r.v ? ' on' : '') + '"><b></b></i>';
    else if (r.type === 'cycle') v = '<span class="vcy"><em data-d="-1">‹</em><b>' + esc(r.v) + '</b><em data-d="1">›</em></span>';
    else if (r.type === 'slider') v = '<span class="vsl"><u>' + ar(r.v) + '٪</u><s><i style="width:' + p + '%"></i><b style="right:' + p + '%"></b></s></span>';
    else if (r.type === 'swatch') v = '<span class="vsws">' + pal().sw.map(function (c, j) { return '<i class="' + ((W.acc || pal().sw[0]) === c ? 'on' : '') + '" data-sw="' + j + '" style="background:' + c + '"></i>'; }).join('') + '</span>';
    else v = r.icon ? ic(r.icon, 30) : '<span class="vlk' + (String(r.v || '›').length > 2 ? ' w' : '') + '"><bdi>' + esc(r.v || '›') + '</bdi></span>';
    return (r.ico ? '<img class="vic" alt="">' : '') + '<span class="vt' + (r.t.length > 23 || r.d ? ' s' : '') + '">' + esc(r.t) + (r.d ? '<small>' + esc(r.d) + '</small>' : '') + '</span>' + v;
  }
  function gallery() {
    var now = NV.cur();
    return '<div class="vgal">' + LOOKS.map(function (id, j) {
      var L = LOOK[id];
      return '<div class="vg' + (id === now ? ' on' : '') + '" data-g="' + j + '">' + (L[1] ? '<img src="' + L[1] + '" alt="">' : '<i class="vg-blue"></i>') + (id === now ? '<em>' + ic('check', 30) + '</em>' : '') + '<b>' + esc(L[0]) + '</b></div>';
    }).join('') + '</div>';
  }
  function strip() {
    var l = (NV.data().apps || []).slice(0, 7 + Math.max(0, W.extraN)), z = { s: 108, m: 124, l: 138 }[W.icon] || 124;
    return '<div class="vprev"><div class="vpl">' + ic('eye', 26) + ' معاينة</div><div class="vstrip' + (W.side === 'left' ? ' lft' : '') + '">' + l.map(function (a, i) {
      var ex = i >= 7, gl = W.glyph && !a.custom && window.NX, img = a.custom || (gl ? '' : a.icon);
      return (i === 7 && W.divider !== false ? '<i class="vdv"></i>' : '') + '<div class="vsa" style="width:' + z + 'px' + (ex ? ';opacity:' + W.extraOp / 100 : '') + '">' +
        (img ? '<img src="' + esc(img) + '" alt="" style="height:' + z + 'px">' : '<b class="' + (gl ? 'gl' : '') + '" style="height:' + z + 'px">' + (gl ? NX.icon(NX.glyph(a), 62, 1.7) : esc((a.label || '?').charAt(0))) + '</b>') + (W.names !== false ? '<span>' + esc(a.label) + '</span>' : '') + '</div>';
    }).join('') + '</div></div>';
  }
  /* the rows of the section (or of the list opened from it), each with its html, so that only the ones that changed are written again */
  function prep() {
    var s = sub(), R = s ? (s.rows() || []).map(function (r) { return wrap(r); }) : rowsOf(st.secs[cur()][0]), n = 0;
    st.items = [];
    R.forEach(function (r, j) {
      r.j = j; if (!r.head) { r.i = n++; st.items.push(r); }
      r.c = r.card ? 'vcard' : r.head ? 'vhd' : r.k ? 'vgr' : 'vr t-' + r.type; r.h = r.card || (r.head ? esc(r.t) : r.k ? gallery() : rowIn(r));
    });
    st.R = R; st.ks = R.map(function (r) { return r.card ? 'c' : r.head ? 'h' : r.k ? 'g' : 'r'; }).join('');
    if (st.ri >= n) st.ri = Math.max(0, n - 1);
  }
  function tag(r) { return '<div class="' + r.c + '" data-r="' + r.j + '"' + (r.head ? '' : ' data-i="' + r.i + '"') + '>' + r.h + '</div>'; }
  function tags(l) { return l.map(tag).join(''); }
  /* rows poured into columns of the given height; a heading never stays alone at the foot of a column */
  function pour(R, px) {
    var c = [[]], u = 0;
    R.forEach(function (r, j) {
      var h = r.head ? 64 : 96, need = h, k = j;
      while (R[k] && R[k].head && R[k + 1]) { k++; need += R[k].head ? 64 : 96; }
      if (u + need > px && c[c.length - 1].length) { c.push([]); u = 0; }
      c[c.length - 1].push(r); u += h;
    });
    return c;
  }
  function columns(R, max) {
    var t = [288, 384, 480, 576].filter(function (x) { return x < max; }).concat(max), c, i;
    for (i = 0; i < t.length; i++) { c = pour(R, t[i]); if (c.length <= 2) break; }
    st.cols = c.length;
    return '<div class="vscr" style="height:' + t[Math.min(i, t.length - 1)] + 'px"><div class="vcols">' + c.map(function (l, n) { return '<div class="vcol" data-c="' + n + '">' + tags(l) + '</div>'; }).join('') + '</div></div>' + (c.length > 2 ? '<div class="vbar"><i></i></div>' : '');
  }
  function list(inner) { return '<div class="vls"><div class="vlt">' + inner + '</div></div>'; }
  function key0() { return layout + '|' + cur() + '|' + st.subs.length + '|' + (sub() ? sub().t : ''); }
  /* the section under the tabs (or beside the picture, or in the panel) */
  function body(keep) {
    var b = el.querySelector('.vsb'); if (!b) return;
    st.sh = key0(); st.mode = 'list';
    if (!keep) st.co = 0;
    if (root()) b.innerHTML = rootBody();
    else {
      prep();
      var s = sub(), S = st.secs[cur()], id = s ? '' : S[0], R = st.R, hd = s ? '<b>' + esc(s.t) + '</b>' + (s.d ? '<small>' + esc(s.d) + '</small>' : '') : '';
      if (layout === 'preview') b.innerHTML = '<div class="vsub" data-bk="1">' + ic('back', 30) + (hd || '<b>' + esc(S[2]) + '</b>') + '</div>' + list(tags(R));
      else if (layout === 'panel') b.innerHTML = '<div class="vpn-h" data-bk="1">' + ic(s ? 'more' : S[3], 34) + '<h1>' + esc(s ? s.t : S[2]) + '</h1><i class="vx">' + ic('back', 26) + '</i></div>' + list(tags(R));
      else if (id === 'look') { st.mode = 'line'; b.innerHTML = tag(R[0]) + '<div class="vrows inline">' + tags(R.slice(1, 4)) + '</div><div class="vrows inline">' + tags(R.slice(4)) + '</div>'; }
      else if (id === 'skin') b.innerHTML = list(tags(R)) + '<div class="vpic"></div>';
      else {
        st.mode = 'cols';
        var cards = R.filter(function (r) { return r.card; }), rest = R.filter(function (r) { return !r.card; });
        b.innerHTML = s ? '<div class="vsubh" data-bk="1">' + ic('back', 30) + hd + '</div>' + columns(rest, 560) :
          id === 'apps' ? strip() + columns(rest, 400) : cards.length ? '<div class="vband">' + tags(cards) + '</div>' + columns(rest, 400) : columns(rest, 640);
      }
    }
    if (layout === 'preview' && SHOT[secId() || 'x']) shotSoon();
  }
  function rootBody() {
    st.items = st.secs.map(function (x, i) { return { sec: i }; });
    if (layout === 'preview') return list(st.secs.map(function (x, i) { return '<div class="vsec" data-i="' + i + '" data-sec="' + i + '">' + ic(x[3], 40) + '<span>' + esc(x[2]) + '</span>' + ic('more', 30) + '</div>'; }).join(''));
    return '<div class="vpn-h">' + ic('gear', 34) + '<h1>تخصيص الواجهة</h1><i class="vx">' + ic('x', 26) + '</i></div>' + list(
      '<div class="vpn-big" data-i="0" data-sec="0"><div><b>المظهر</b><small>' + esc((LOOK[NV.cur()] || [''])[0]) + '</small></div><span class="vpn-th">' + LOOKS.filter(function (x) { return LOOK[x][1]; }).slice(0, 3).map(function (x) { return '<img src="' + LOOK[x][1] + '" alt="">'; }).join('') + '</span></div>' +
      '<div class="vpn-grid">' + st.secs.slice(1).map(function (x, j) { return '<div class="vpn-tile" data-i="' + (j + 1) + '" data-tile="' + j + '">' + ic(x[3], 40) + '<span>' + esc(x[j === 1 ? 2 : 1]) + '</span></div>'; }).join('') + '</div>');
  }
  /* something changed: only the rows that read differently are written */
  function patch() {
    if (root()) return;
    var old = st.R, ks = st.ks, b = el.querySelector('.vsb'); prep();
    if (st.ks !== ks) { body(1); return 1; }
    st.R.forEach(function (r, j) { if (r.c === old[j].c && r.h === old[j].h && r.ico === old[j].ico) return; var e = b.querySelector('[data-r="' + j + '"]'); if (e) { e.className = r.c; e.innerHTML = r.h; } });
    var pv = b.querySelector('.vprev'); if (pv) pv.outerHTML = strip();
    if (layout === 'preview' && SHOT[secId() || 'x']) shotSoon();
  }
  /* ch: a value may have changed (a plain move only carries the highlight) */
  function update(ch) {
    if (!open || sheet()) return;
    clearTimeout(tbT);
    if (key0() !== st.sh) {
      /* running along the tabs: the tab lights up at once, its page is drawn when the remote rests on it */
      if (layout === 'tabs' && st.z === 'tab') { mark(); tbT = setTimeout(function () { if (open) { body(); mark(1); } }, 130); return; }
      body(); mark(1); return;
    }
    mark(ch ? patch() : 0);
  }
  function mark(still) {
    var l = el.querySelectorAll('.f'), i, it = st.items[st.ri], f;
    for (i = l.length - 1; i >= 0; i--) l[i].classList.remove('f');
    l = el.querySelectorAll('[data-tab]'); for (i = 0; i < l.length; i++) l[i].classList.toggle('on', i === st.tab);
    var g = st.z === 'gal' || (st.z === 'row' && it && it.k);
    f = el.querySelector(st.z === 'tab' ? '[data-tab="' + st.tab + '"]' : st.z === 'ft' ? '[data-ft="' + st.fz + '"]' : g ? '[data-g="' + st.gi + '"]' : '.vsb [data-i="' + st.ri + '"]');
    if (f) f.classList.add('f');
    if (layout === 'tabs') slideTabs(still);
    if (st.z === 'row') { reveal(it && it.k ? el.querySelector('.vsb [data-i="' + st.ri + '"]') : f, still); if (it && it.r && it.r.focus) it.r.focus(); }
    icons(); pic();
  }
  function move(e, t, still) { if (!e || e.style.transform === t) return; if (still) e.style.transition = 'none'; e.style.transform = t; if (still) { e.offsetWidth; e.style.transition = ''; } }
  /* the strip of tabs follows the chosen one; small arrows say there are more */
  function slideTabs(still) {
    var v = el.querySelector('.vtabs'), t = v && v.firstChild, c = t && t.children[st.tab]; if (!c) return;
    var T = t.offsetWidth, V = v.clientWidth, x = Math.max(0, Math.min(T - V, T - c.offsetLeft - c.offsetWidth / 2 - V / 2));
    move(t, 'translateX(' + Math.round(x) + 'px)', still);
    var m = el.querySelectorAll('.vmk'); if (m[1]) { m[0].style.opacity = x > 4 ? 1 : 0; m[1].style.opacity = x < T - V - 4 ? 1 : 0; }
  }
  function reveal(f, still) {
    var b = el.querySelector('.vsb'), v, t; if (!f) return;
    if (st.mode === 'cols') {
      t = b.querySelector('.vcols'); if (!t) return;
      var c = +f.parentNode.getAttribute('data-c') || 0; if (c < st.co) st.co = c; else if (c > st.co + 1) st.co = c - 1;
      st.co = Math.max(0, Math.min(st.co, st.cols - 2)); move(t, 'translateX(' + st.co * 941 + 'px)', still); bar();
    } else if ((v = b.querySelector('.vls'))) {
      t = v.firstChild; var y = st.ri === 0 ? 0 : Math.max(0, Math.min(t.offsetHeight - v.clientHeight, top(f, t) + f.offsetHeight / 2 - v.clientHeight / 2));
      move(t, 'translateY(' + -Math.round(y) + 'px)', still);
    }
  }
  function top(e, t) { var y = 0; while (e && e !== t) { y += e.offsetTop; e = e.offsetParent; } return y; }
  function bar() { var i = el.querySelector('.vbar i'); if (i) { i.style.width = (200 / st.cols) + '%'; i.style.right = (100 * st.co / st.cols) + '%'; } }
  /* the apps' pictures are big strings: only the rows near the highlight carry them */
  function icons() {
    var l = el.querySelectorAll('.vic'), i;
    for (i = 0; i < l.length; i++) { var r = st.R[+l[i].parentNode.getAttribute('data-r')]; if (r && !l[i].getAttribute('src') && Math.abs(r.i - st.ri) < 17) l[i].src = r.ico; }
  }
  /* «كل الواجهات»: the picture of the interface the highlight is on */
  function pic() {
    clearTimeout(picT); picT = setTimeout(function () {
      var b = open && el.querySelector('.vpic'), it = st.items[st.ri], u = '', id; if (!b) return;
      if (secId() === 'skin' && it && st.z === 'row') { u = it.img || ''; for (id in LOOK) if (!u && LOOK[id][0] === it.t) u = LOOK[id][1] || 'blue'; }
      if (b.__u === u) return; b.__u = u; b.className = 'vpic' + (u ? ' on' : '');
      b.innerHTML = !u ? '' : (u === 'blue' ? '<i class="vg-blue"></i>' : '<img src="' + esc(u) + '" alt="">') + '<b>' + esc(it.t) + '</b>';
      var im = b.querySelector('img'); if (im) im.onerror = function () { b.className = 'vpic on bad'; };
    }, 110);
  }
  function shotSoon() { clearTimeout(shT); shT = setTimeout(function () { var b = open && $('vpvShot'); if (b) { b.className = 'nvh nv-' + NV.theme().t; b.style.setProperty('--nv-acc', W.acc || NV.theme().acc); b.innerHTML = NV.snapshot(); } }, 160); }
  /* ---------- the page ---------- */
  function head(t) {
    var d = NV.data().time || {}, h = +String(d.hm || '').split(':')[0] || 12;
    return '<div class="vh"><div class="vh-r" data-bk="1">' + ic('back', 34) + '<h1>' + esc(t) + '</h1></div><div class="vh-l"><b>' + (h < 10 ? '0' + h : h) + ':' + (d.mm || '00') + '</b>' + ic('wifi', 30) + '</div></div>';
  }
  function foot() {
    return '<div class="vft"><div class="vbtn pri" data-ft="0">' + ic('check', 28) + ' حفظ التغييرات</div><div class="vbtn" data-ft="1">' + ic('undo', 26) + ' استعادة الافتراضي</div>' +
      '<div class="vkeys"><span><i>OK</i> اختيار</span><span>' + ic('undo', 22) + ' رجوع</span></div></div>';
  }
  function draw() {
    var P = pal(), k, V = { bg: P.sheet, panel: P.card, ink: P.ink, ink2: P.ink2, acc: P.acc, acc2: P.acc, line: P.line, 'on-acc': P.on, r: '22px', font: "'Noto Sans Arabic','Plex',sans-serif", head: "'Noto Sans Arabic','Plex',sans-serif" };
    el.className = 'on v-' + layout + ' vp-' + NV.theme(thId).t;
    for (k in P) if (k !== 'sw') el.style.setProperty('--v-' + k, P[k]);
    for (k in V) el.style.setProperty('--s-' + k, V[k]);   /* the shared pieces (health cards, the big picture) take the same colours */
    document.body.classList.toggle('nvs-full', layout !== 'panel');
    if (layout === 'tabs') el.innerHTML = head('إعدادات الواجهة') + '<i class="vmk r">' + ic('more', 30) + '</i><div class="vtabs"><div class="vtk">' + st.secs.map(function (x, i) { return '<div class="vtab" data-tab="' + i + '">' + ic(x[3], 30) + '<span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div></div><i class="vmk l">' + ic('more', 30) + '</i><div class="vbody vsb"></div>' + foot();
    else if (layout === 'preview') {
      el.innerHTML = head('إعدادات الواجهة') + '<div class="vpv-body"><div class="vpv-r vsb"></div><div class="vpv-l"><div class="vpv-t">' + ic('eye', 40) + ' معاينة الواجهة</div><div class="vpv-f"><div id="vpvShot"></div><div class="vpic"></div></div><div class="vpv-t2">اختر المظهر</div>' + gallery() + '</div></div>' + foot();
      shotSoon();
    } else el.innerHTML = '<div class="vpic"></div><div class="vpn"><div class="vsb"></div>' + foot() + '</div><div class="vpn-keys"><span><i>OK</i> اختيار</span><span>' + ic('undo', 22) + ' رجوع</span></div>';
    body(); mark(1);
  }
  /* ---------- doing ---------- */
  function run(it, k) {
    if (!it) return;
    if (it.k) { if (k === 'ok') pickLook(LOOKS[st.gi]); return; }
    if (it.type === 'swatch') {
      var sw = pal().sw, i = Math.max(0, sw.indexOf(W.acc || sw[0]));
      i = k === 'ArrowLeft' ? Math.min(sw.length - 1, i + 1) : k === 'ArrowRight' ? Math.max(0, i - 1) : (i + 1) % sw.length;
      set('acc', i === 0 ? '' : sw[i]);
    } else if (it.go) it.go(k === 'ArrowRight' ? -1 : 1, k);
    else if (it.r && it.r.act) { commit(); it.r.act(k); sync(); if (open && secId() === 'apps') NV.data(true); }
    if (open) update(1);
  }
  /* an option of the app may have opened another screen, changed the interface, or written to this interface's own options */
  function sync() {
    if (!open) return;
    var l = api().getLayer();
    if (l !== 'nvs' && l !== 'upd') return hide();
    if (!NV.on()) return close();
    NV.setTemp(null, true); W = copy(NV.cfg()); NV.setTemp(W, layout === 'tabs');
    if (NV.cur() !== thId) restyle();
  }
  function start(i, z) {
    thId = NV.cur(); layout = NV.theme(thId).set;
    st = { z: z, tab: Math.max(0, i), sec: i, ri: 0, gi: lookIx(), fz: 0, co: 0, cols: 1, items: [], R: [], ks: '', subs: [], cats: {}, secs: META };
    if (layout !== 'tabs') st.tab = -1;
    loadCats();
  }
  /* another of the five was chosen: the page takes that one's own design, at the same place */
  function restyle() {
    var i = st.z === 'gal' ? 0 : Math.max(0, cur()), ri = st.ri, skin = secId() === 'skin'; start(i, 'row');
    if (skin) st.ri = ri; else if (layout === 'preview') { st.sec = -1; st.z = 'gal'; }
    draw();
  }
  function pickLook(id) {
    if (!id || id === NV.cur()) return;
    commit(); api().setSkin(id); api().toast('أصبحت الواجهة: ' + NV.name(id)); sync();
  }
  function defaults() {
    var n = Date.now(), p, x; if (n - defT > 4000) { defT = n; return api().toast('اضغط مرة ثانية لإرجاع خيارات الواجهة إلى الافتراضي'); }
    defT = 0; p = W.pos || {}; x = W.xw || {}; delete p[thId]; delete x[thId];
    W = copy(NV.def); W.pos = p; W.xw = x; st.so = null; live(); commit(); api().toast('رجعت خيارات الواجهة إلى الافتراضي');
  }
  function leave() { var c = !root() && st.secs[cur()] && st.cats[st.secs[cur()][0]]; if (c && c.leave) c.leave(); st.subs = []; st.so = null; }
  function enter(i) { st.sec = i; st.ri = 0; st.gi = lookIx(); st.z = 'row'; }
  function back() {
    if (st.z === 'ft') st.z = 'row';
    else if (st.z === 'gal') st.z = 'row';
    else if (sub()) { var s = st.subs.pop(); st.ri = s.ri; if (s.back) s.back(); if (!open) return; }
    else if (layout === 'tabs' && st.z === 'row') st.z = 'tab';
    else if (layout !== 'tabs' && st.sec >= 0) { var i = st.sec; leave(); st.ri = i; st.sec = -1; }
    else return close();
    update();
  }
  /* to the row beside this one in the next column */
  function across(d) {
    if (st.mode === 'line') { var j = st.ri + d; if (Math.floor((j - 1) / 3) === Math.floor((st.ri - 1) / 3) && st.items[j] && j > 0) st.ri = j; return; }
    if (st.mode !== 'cols') return;
    var b = el.querySelector('.vsb'), f = b.querySelector('[data-i="' + st.ri + '"]'), c = f && b.querySelector('.vcol[data-c="' + (+f.parentNode.getAttribute('data-c') + d) + '"]'), l = c ? c.querySelectorAll('[data-i]') : [], bd = 1e9, y = f ? f.offsetTop : 0;
    for (var i = 0; i < l.length; i++) { var dd = Math.abs(l[i].offsetTop - y); if (dd < bd) { bd = dd; st.ri = +l[i].getAttribute('data-i'); } }
  }
  function key(k) {
    if (sheet()) { NXS.sheetKey(k); if (!sheet()) { sync(); if (open) update(1); } return; }
    if (k === 'back') return back();
    if (k !== 'ok' && !/^Arrow/.test(k)) return;
    var n = st.items.length, it = st.items[st.ri], L = k === 'ArrowLeft', Rt = k === 'ArrowRight', U = k === 'ArrowUp', D = k === 'ArrowDown';
    if (st.z === 'tab') {
      if (L || Rt) { var t = Math.max(0, Math.min(st.secs.length - 1, st.tab + (L ? 1 : -1))); if (t !== st.tab) { leave(); st.tab = t; st.ri = 0; } }
      else if (!U) { st.z = 'row'; if (st.sh !== key0()) { clearTimeout(tbT); st.ri = 0; } st.gi = lookIx(); }
      return update();
    }
    if (st.z === 'ft') {
      if (L) st.fz = 1; else if (Rt) st.fz = 0; else if (U) st.z = 'row';
      else if (k === 'ok') { if (st.fz === 0) { commit(); api().toast('تم حفظ التغييرات'); return close(); } defaults(); return update(1); }
      return update();
    }
    if (st.z === 'gal') {
      if (L) st.gi = Math.min(LOOKS.length - 1, st.gi + 1); else if (U || (Rt && !st.gi)) st.z = 'row'; else if (Rt) st.gi--; else if (D) st.z = 'ft';
      else { pickLook(LOOKS[st.gi]); if (!open) return; }
      return update();
    }
    if (root()) {
      if (k === 'ok') { enter(st.ri); return update(); }
      if (layout === 'preview') { if (D) { if (st.ri < n - 1) st.ri++; else st.z = 'ft'; } else if (U) st.ri = Math.max(0, st.ri - 1); else if (L) { st.z = 'gal'; st.gi = lookIx(); } }
      else if (D) { var j = st.ri === 0 ? 1 : st.ri + 2; if (j < n) st.ri = j; else if (st.ri && st.ri % 2 === 0 && st.ri + 1 < n) st.ri++; else st.z = 'ft'; }
      else if (U) st.ri = st.ri <= 2 ? 0 : st.ri - 2;
      else if (st.ri > 0) { if (L && st.ri % 2 === 1 && st.ri + 1 < n) st.ri++; else if (Rt && st.ri % 2 === 0) st.ri--; }
      return update();
    }
    if (it && it.k && (L || Rt)) { st.gi = Math.max(0, Math.min(LOOKS.length - 1, st.gi + (L ? 1 : -1))); return update(); }
    if (D) {
      if (it && it.k && layout === 'panel' && st.gi + 3 < LOOKS.length) st.gi += 3;
      else if (st.ri < n - 1) st.ri++; else st.z = 'ft';
    } else if (U) {
      if (it && it.k && layout === 'panel' && st.gi > 2) st.gi -= 3;
      else if (st.ri > 0) st.ri--; else if (layout === 'tabs' && !sub()) st.z = 'tab';
    } else if (k === 'ok' || (it && (it.type === 'cycle' || it.type === 'slider' || it.type === 'swatch' || it.mv))) return run(it, k);
    else if (layout === 'preview') { if (L) { st.z = 'gal'; st.gi = lookIx(); } }
    else across(L ? 1 : -1);
    update();
  }
  function tap(t) {
    if (sheet()) { NXS.sheetTap(t); if (!sheet()) { sync(); if (open) update(1); } return true; }
    var d = 0, sw = null;
    for (; t && t !== el && t.nodeType === 1; t = t.parentNode) {
      var a = function (n) { return t.getAttribute(n); };
      if (a('data-d')) d = +a('data-d');
      if (a('data-sw')) sw = +a('data-sw');
      if (a('data-ft') !== null) { st.z = 'ft'; st.fz = +a('data-ft'); key('ok'); return true; }
      if (a('data-tab') !== null) { if (+a('data-tab') !== st.tab || sub()) leave(); st.tab = +a('data-tab'); st.z = 'row'; st.ri = 0; st.gi = lookIx(); update(); return true; }
      if (a('data-g') !== null) { st.gi = +a('data-g'); pickLook(LOOKS[st.gi]); update(); return true; }
      if (a('data-bk') || t.classList.contains('vx')) { st.z = layout === 'tabs' && !sub() ? 'tab' : 'row'; back(); return true; }
      if (a('data-i') !== null) {
        st.z = 'row'; st.ri = +a('data-i'); if (root()) { enter(st.ri); update(); return true; }
        var it = st.items[st.ri]; mark();
        if (it && it.type === 'swatch' && sw !== null) { set('acc', sw ? pal().sw[sw] : ''); update(1); } else run(it, d < 0 ? 'ArrowRight' : 'ok');
        return true;
      }
    }
    return true;
  }
  /* a finger drags the tabs, the columns and the lists */
  function wire() {
    el.addEventListener('touchstart', function (e) {
      dr = null; if (!open || !e.touches || e.touches.length !== 1 || !e.target.closest) return;
      var v = e.target.closest('.vtabs,.vscr,.vls'); if (!v) return;
      var t = v.firstChild, m = /(-?[\d.]+)px/.exec(t.style.transform || ''), y = v.classList.contains('vls');
      dr = { t: t, y: y, a: y ? e.touches[0].clientY : e.touches[0].clientX, s: m ? +m[1] : 0, k: el.getBoundingClientRect().width / 1920 || 1, max: Math.max(0, y ? t.offsetHeight - v.clientHeight : t.offsetWidth - v.clientWidth + (v.classList.contains('vscr') ? 40 : 0)), on: false };
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (!dr || !e.touches) return; var d = ((dr.y ? e.touches[0].clientY : e.touches[0].clientX) - dr.a) / dr.k;
      if (!dr.on && Math.abs(d) > 12) { dr.on = true; dr.t.style.transition = 'none'; }
      if (!dr.on) return; e.preventDefault();
      dr.s2 = dr.y ? Math.max(-dr.max, Math.min(0, dr.s + d)) : Math.max(0, Math.min(dr.max, dr.s + d));
      dr.t.style.transform = (dr.y ? 'translateY(' : 'translateX(') + dr.s2 + 'px)'; icons();
    }, { passive: false });
    var end = function () {
      if (dr && dr.on) {
        dr.t.style.transition = ''; window.__tSwiped = Date.now();
        if (dr.t.classList.contains('vcols')) { st.co = Math.max(0, Math.min(st.cols - 2, Math.round(dr.s2 / 941))); dr.t.style.transform = 'translateX(' + st.co * 941 + 'px)'; bar(); }
      }
      dr = null;
    };
    el.addEventListener('touchend', end, { passive: true }); el.addEventListener('touchcancel', end, { passive: true });
  }
  /* ---------- open / close ---------- */
  function hide() {
    if (!open) return; commit(); open = false;
    clearTimeout(shT); clearTimeout(tbT); clearTimeout(picT); dr = null;
    if (window.NXS && NXS.sheetOff) NXS.sheetOff();
    document.body.classList.remove('nvs-full'); el.className = ''; el.innerHTML = '';
    NV.setTemp(null);
  }
  function close() {
    if (!open) return; leave(); hide();
    var A = api(); if (A.getLayer() === 'nvs') A.setLayer('main'); A.refreshNav();
  }
  window.NVS = {
    open: function (cat) {
      if (!window.NV || !NV.on()) return;
      if (NV.editing()) NV.edit(false);
      if (open) hide();
      if (!el) { el = document.createElement('div'); el.id = 'nvs'; ($('stage') || document.body).appendChild(el); wire(); }
      layout = NV.theme().set; W = copy(NV.cfg()); dirty = false; defT = 0;
      start(layout === 'tabs' ? 0 : -1, layout === 'tabs' ? 'tab' : 'row');
      cat = ALIAS[cat] || cat;
      if (cat) st.secs.forEach(function (x, i) { if (x[0] === cat) { st.z = 'row'; if (layout === 'tabs') st.tab = i; else st.sec = i; } });
      open = true; api().setLayer('nvs'); NV.setTemp(W, layout === 'tabs'); draw();
    },
    isOpen: function () { return open; },
    /* a list opened from an option («مصادر الخلفيات»، «تطبيقات الأطفال») is a page of its own inside this one */
    sub: function (t, d, rows, backFn) { if (!open) return; st.subs.push({ t: t, d: d || '', rows: rows, back: backFn, ri: st.ri }); st.ri = 0; st.z = 'row'; update(); },
    redraw: function () { if (open && st.sh) update(1); },
    moveRow: function (d) { if (open) st.ri = Math.max(0, st.ri + d); },
    setRow: function (i) { if (open) st.ri = i; },
    key: function (k) { if (open) key(k); },
    tap: function (t) { return open ? tap(t) : false; },
    close: close
  };
})();
