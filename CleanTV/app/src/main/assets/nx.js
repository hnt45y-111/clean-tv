/* v26 «الواجهات الجديدة»: fifteen complete home screens drawn from live data (clock, prayer, weather, sport, news, occasions, apps).
   Every visible part can be reached with the remote (spatial navigation, no rows), every app tile uses the interface's own icon,
   and every interface follows the background the user picks (its own art, or the photos with a veil in its colours).
   ES5 on purpose: old TV WebViews. app.js calls NX.init(api) once and NX.refresh() on every tick / data change. */
(function () {
  'use strict';
  var C = null, root = null, art = null, veil = null, html = '', fk = '', on = false, skinId = '', lastSig = '';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var AR = function (s) { return String(s == null ? '' : s).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); };

  /* ---------------------------------------------------------------- icons (one line family for every interface) */
  var P = {
    pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    play: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
    film: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M3 12h18"/>',
    clap: '<path d="M4 10h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 10l1.5-5 14 0L18 10M9.5 5L8 10M14.5 5L13 10"/>',
    book: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    input: '<path d="M10 17l5-5-5-5M15 12H3M21 3v18"/>',
    kid: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    cast: '<path d="M2 16a5 5 0 0 1 5 5M2 12a9 9 0 0 1 9 9M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>',
    rain: '<path d="M7 15a5 5 0 1 1 1-9.9A6 6 0 0 1 19 7a4 4 0 0 1-1 8z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.6h-5L8 10.4z"/><path d="M12 3v4.5M16 10.4l4.3-1.4M14.5 15l2.7 3.8M9.5 15l-2.7 3.8M8 10.4L3.7 9"/>',
    news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    mosque: '<path d="M12 3c-1 2-4 3-4 7h8c0-4-3-5-4-7zM4 21V11M20 21V11M3 21h18M7 21v-8h10v8M10 21v-3a2 2 0 0 1 4 0v3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0"/>',
    chat: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/>',
    power: '<path d="M12 3v9M6.3 6.3a8 8 0 1 0 11.4 0"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/>',
    bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    folder: '<path d="M3 6.5h6l2 2h10V19H3z"/>',
    game: '<path d="M6.5 8h11A4.5 4.5 0 0 1 22 12.5v1a3 3 0 0 1-5.4 1.8L15 13.5H9l-1.6 1.8A3 3 0 0 1 2 13.5v-1A4.5 4.5 0 0 1 6.5 8z"/><path d="M7 10.5v3M5.5 12h3"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    bead: '<circle cx="12" cy="5" r="2"/><circle cx="17" cy="8" r="2"/><circle cx="18" cy="14" r="2"/><circle cx="14" cy="19" r="2"/><circle cx="8" cy="19" r="2"/><circle cx="6" cy="13" r="2"/><circle cx="7" cy="7.5" r="2"/>',
    pic: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 15l5-4 4 3 3-2 6 5"/>',
    mute: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6"/>',
    vol: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    dim: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    bt: '<path d="M7 7l10 10-5 4V3l5 4L7 17"/>',
    broom: '<path d="M14 3l-4 9M6 13h8l2 8H4z"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'
  };
  function ic(n, s, w) { return '<svg class="g" width="' + (s || 32) + '" height="' + (s || 32) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' + (P[n] || P.grid) + '</svg>'; }
  function glyph(a) {
    var p = a.pkg || '', s = (p + ' ' + (a.label || '')).toLowerCase();
    if (p === '__live') return 'tv'; if (p === '__vod') return 'film'; if (p === '__chat') return 'chat'; if (p === '__ui') return 'sliders';
    if (/youtube|يوتيوب|smarttube|سمارت تيوب|twitch/.test(s)) return 'play';
    if (/quran|قرآن|قران/.test(s)) return 'book';
    if (/kids|أطفال|spacetoon|سبيستون/.test(s)) return 'kid';
    if (/netflix|نتفل|shahid|شاهد|osn|disney|ديزني|prime|برايم|vodu|فودو|starz|ستارز|watchit|واتش|weyyak|وياك|hbo|\.max|ماكس|pluto|بلوتو|tod|تود|cinema|movie|film|أفلام|فيلم|apple/.test(s)) return 'film';
    if (/spotify|سبوتيفاي|anghami|أنغامي|music|موسيقى|ميوزك|radio|راديو|audio|sound/.test(s)) return 'music';
    if (/photo|gallery|الصور|image/.test(s)) return 'image';
    if (/chrome|كروم|browser|متصفح|web|firefox/.test(s)) return 'globe';
    if (/vending|store|المتجر|market|play\.store/.test(s)) return 'bag';
    if (/settings|الإعدادات|إعدادات/.test(s)) return 'gear';
    if (/file|ملفات|explorer|documents|xplore/.test(s)) return 'folder';
    if (/game|ألعاب|العاب/.test(s)) return 'game';
    if (/whatsapp|واتساب|telegram|تيليگرام|messenger|facebook|فيسبوك|instagram|إنستغرام|tiktok|تيك|twitter|إكس|chat|snap/.test(s)) return 'chat';
    if (/cast|mediashell|البث/.test(s)) return 'cast';
    if (/iptv|livetv|live\.tv|tvcenter|channel|قنوات|تلفزيون|tuner|\.tv$/.test(s)) return 'tv';
    if (/vlc|kodi|player|video|فيديو|مشغل/.test(s)) return 'clap';
    return 'grid';
  }

  /* ---------------------------------------------------------------- the fifteen interfaces */
  var LIST = [
    ['sh56', 'شاشة ٥٦', 'رجعة لأول بث تلفزيوني ببغداد: ألوان السبعينات وتلفزيونات صغيرة', 'new'],
    ['jareeda', 'الجريدة', 'ورق كريمي وخط نسخ وأعمدة مثل الصفحة الأولى', 'new'],
    ['mihrab', 'المحراب', 'كحلي وذهبي مع نقشة إسلامية وأقواس', 'new'],
    ['blocks', 'بلوكات', 'ألوان قوية وحواف سودة عريضة وأرقام ضخمة', 'new'],
    ['waha', 'واحة', 'أخضر هادئ وأشكال ناعمة ومسار الشمس', 'new'],
    ['malab', 'الملعب', 'أرضية ملعب ولوحة نتيجة وشريط عاجل', 'new'],
    ['neon', 'نيون', 'أسود مع سماوي ووردي وخلايا سداسية', 'new'],
    ['raml', 'رمل', 'لون الصحراء والطين وساعة عملاقة', 'new'],
    ['madar', 'مدار', 'ساعة دائرية فيها مواقيت اليوم', 'new'],
    ['felin', 'لوحة الفلين', 'ملاحظات ملزوكة بدبابيس ومغناطيسات', 'new'],
    ['ataba', 'العتبة', 'أقواس الصلاة الست وظل القبة', 'faith'],
    ['hijri', 'التقويم الهجري', 'تقويم الشهر الهجري كامل بالمناسبات', 'faith'],
    ['salat', 'مدار الصلاة', 'حلقة اليوم والقرآن والتسبيح', 'faith'],
    ['ghuroob', 'الغروب', 'سماء الغروب والآية بالنص', 'faith'],
    ['mushaf', 'المصحف', 'صفحة مصحف بإطار ذهبي', 'faith']
  ];
  var NAMES = {}; LIST.forEach(function (s) { NAMES[s[0]] = s[1]; });
  /* colours of each interface, used by the settings app, the alerts, قنواتي and the films app */
  var VARS = {
    sh56: { bg: '#F1E2C2', panel: '#F6EAD0', ink: '#5A3420', ink2: '#8A6A50', acc: '#E07A2E', acc2: '#2E7D74', line: '#5A3420', font: "'Lemonada','Plex',sans-serif", head: "'Rakkas','Kufi',serif", r: '26px', dark: 0 },
    jareeda: { bg: '#F2ECDF', panel: '#F7F2E7', ink: '#1A1714', ink2: '#6B6358', acc: '#B3261E', acc2: '#1A1714', line: '#1A1714', font: "'Plex',sans-serif", head: "'Amiri',serif", r: '0px', dark: 0 },
    mihrab: { bg: '#0A1326', panel: '#111D38', ink: '#EDE6D3', ink2: '#A9A28F', acc: '#D8B66A', acc2: '#F1DCA3', line: 'rgba(216,182,106,.45)', font: "'Tajawal',sans-serif", head: "'Kufi',sans-serif", r: '22px', dark: 1 },
    blocks: { bg: '#EFEBE1', panel: '#FFFFFF', ink: '#111111', ink2: '#333333', acc: '#FF5A1F', acc2: '#C6F432', line: '#111111', font: "'Cairo',sans-serif", head: "'Cairo',sans-serif", r: '18px', dark: 0 },
    waha: { bg: '#E4ECDF', panel: '#F6F7F2', ink: '#24382C', ink2: '#5D7064', acc: '#2F4A3A', acc2: '#D9A066', line: 'rgba(36,56,44,.15)', font: "'Almarai',sans-serif", head: "'Almarai',sans-serif", r: '40px', dark: 0 },
    malab: { bg: '#0F3D26', panel: '#0B0B0B', ink: '#FFFFFF', ink2: '#BBBBBB', acc: '#F5E400', acc2: '#E5322D', line: 'rgba(255,255,255,.15)', font: "'Changa',sans-serif", head: "'Changa',sans-serif", r: '0px', dark: 1 },
    neon: { bg: '#06050C', panel: '#0A0E1E', ink: '#D8F7FF', ink2: 'rgba(216,247,255,.6)', acc: '#22E4FF', acc2: '#FF2BD6', line: 'rgba(34,228,255,.35)', font: "'Kufam',sans-serif", head: "'Kufam',sans-serif", r: '0px', dark: 1 },
    raml: { bg: '#EADBC4', panel: '#F3E8D6', ink: '#3A2216', ink2: '#7A5A46', acc: '#B4532A', acc2: '#3A2216', line: 'rgba(58,34,22,.3)', font: "'ElMessiri',serif", head: "'ElMessiri',serif", r: '999px', dark: 0 },
    madar: { bg: '#0B0F14', panel: '#151B22', ink: '#E6EEF0', ink2: '#93A3AA', acc: '#3FE0C5', acc2: '#FFB547', line: 'rgba(255,255,255,.1)', font: "'ReadexPro',sans-serif", head: "'ReadexPro',sans-serif", r: '30px', dark: 1 },
    felin: { bg: '#C79A68', panel: '#FFFDF6', ink: '#2B2118', ink2: '#6B5B4B', acc: '#C62828', acc2: '#1E4E8C', line: 'rgba(43,33,24,.25)', font: "'Marhey',sans-serif", head: "'Marhey',sans-serif", r: '6px', dark: 0 },
    ataba: { bg: '#0A1326', panel: '#111D38', ink: '#EDE6D3', ink2: '#A9A28F', acc: '#D8B66A', acc2: '#F1DCA3', line: 'rgba(216,182,106,.4)', font: "'Tajawal',sans-serif", head: "'Kufi',sans-serif", r: '18px', dark: 1 },
    hijri: { bg: '#F2ECDF', panel: '#F7F2E7', ink: '#1A1714', ink2: '#6B6358', acc: '#1F6F4A', acc2: '#B3261E', line: '#1A1714', font: "'Plex',sans-serif", head: "'Amiri',serif", r: '0px', dark: 0 },
    salat: { bg: '#0B0F14', panel: '#151B22', ink: '#E6EEF0', ink2: '#93A3AA', acc: '#3FE0C5', acc2: '#FFB547', line: 'rgba(255,255,255,.1)', font: "'ReadexPro',sans-serif", head: "'Amiri',serif", r: '30px', dark: 1 },
    ghuroob: { bg: '#5A4A6E', panel: 'rgba(20,16,30,.35)', ink: '#FFFFFF', ink2: 'rgba(255,255,255,.75)', acc: '#FFFFFF', acc2: '#F2B46B', line: 'rgba(255,255,255,.35)', font: "'ElMessiri',serif", head: "'Amiri',serif", r: '28px', dark: 1 },
    mushaf: { bg: '#F6EEDB', panel: '#FBF5E6', ink: '#2A2118', ink2: '#6B5B4B', acc: '#1F5E4B', acc2: '#B8893B', line: '#B8893B', font: "'Tajawal',sans-serif", head: "'Amiri',serif", r: '14px', dark: 0 }
  };
  var DIG = { jareeda: 'ar', mihrab: 'ar', raml: 'ar', ataba: 'ar', hijri: 'ar', mushaf: 'ar' };
  var N = function (s) { return DIG[skinId] === 'ar' ? AR(s) : String(s == null ? '' : s); };

  /* ---------------------------------------------------------------- building blocks */
  function B(k) { return '<span data-b="' + k + '"></span>'; }
  function F(a, cls, inner, extra) { return '<div class="nxi ' + (cls || '') + '" data-a="' + esc(a) + '"' + (extra || '') + '>' + inner + '</div>'; }
  function apps(d, tile, cls) {
    return '<div class="nx-track ' + (cls || '') + '"><div class="nx-rail">' + d.apps.map(function (a, i) {
      return F('app:' + a.pkg, 'app' + (a.isNew ? ' new' : ''), tile(a, i));
    }).join('') + '</div></div>';
  }
  function appIcon(a, s, w) { return a.custom ? '<img class="cust" src="' + esc(a.custom) + '" alt="">' : ic(glyph(a), s, w); }
  function meAv(d, cls) { var o = d.owner || {}; return '<span class="nx-av ' + (cls || '') + '">' + (o.pic ? '<img src="' + esc(o.pic) + '" alt="">' : '<b>' + esc((o.name || 'م').trim().charAt(0)) + '</b>') + '</span>'; }
  function meName(d, dflt) { return esc((d.owner && d.owner.name) || dflt); }
  function quick(d, tile) { return d.quick.map(function (q) { return F('q:' + q.id, 'qk', tile(q)); }).join(''); }
  function match(d) {
    var m = d.live || (d.matches && d.matches[0]) || null;
    if (!m) return { none: 1, lg: 'الرياضة', h: '', a: '', hs: '', as: '', when: 'لا توجد مباريات قريبة' };
    return m;
  }
  function wxIc(d) { return d.wx ? d.wx.ic : 'sun'; }
  function verse(d) { return d.verse || { text: '', src: '', kind: 'ayah' }; }
  function vq(v) { return v.kind === 'ayah' ? '﴿' + esc(v.text) + '﴾' : '«' + esc(v.text) + '»'; }
  function occ(d, n) { return (d.occ || []).slice(0, n); }
  function news(d, n) { return (d.news || []).slice(0, n); }
  function prs(d) { return d.prayers || []; }
  function score(m, sep) {   /* home on the right (RTL), each number in its own box so the order never flips */
    if (m.none) return '<span class="sc-n">–</span>';
    if (m.state !== 'in') return '<span class="sc-vs">' + esc(N(m.when || '')) + '</span>';
    return '<span class="sc-n">' + N(m.hs) + '</span><span class="sc-sep">' + (sep || '-') + '</span><span class="sc-n">' + N(m.as) + '</span>';
  }

  /* ---------------------------------------------------------------- templates */
  var T = {};
  T.sh56 = function (d) {
    var m = match(d), v = verse(d);
    return '<div class="s56-top">' +
      '<div class="s56-logo">' + meAv(d, 's56-av') + '<div><b>' + meName(d, 'شاشة ٥٦') + '</b><small>' + B('day') + ' · ' + B('greg') + ' · ' + B('hijri') + '</small></div></div>' +
      '<div class="s56-q">' + quick(d, function (q) { return ic(q.g, 26, 2) + '<span>' + esc(q.l) + '</span>'; }) + '</div>' +
      F('w:wx', 's56-wx', ic(wxIc(d), 40, 2) + '<b>' + B('temp') + '</b><span>' + esc(d.city) + '</span>') +
      '<div class="s56-flip" dir="ltr"><div class="fl">' + B('hh') + '</div><i>:</i><div class="fl">' + B('mm') + '</div></div></div>' +
      '<div class="s56-g">' +
      F('w:pray', 's56-tv pn s56-pr', '<div class="knobs"><i></i><i></i></div><h4>مواقيت الصلاة <small>' + esc(d.next.n) + ' بعد ' + B('left') + '</small></h4>' +
        prs(d).map(function (p) { return '<div class="pr' + (p.on ? ' on' : '') + '">' + esc(p.n) + '<span>' + N(p.t) + '</span></div>'; }).join('')) +
      '<div class="s56-mid">' +
      F('w:match', 's56-tv pn s56-sc', '<h4>' + esc(m.lg) + (m.state === 'in' ? ' <em>● مباشر ' + esc(N(m.clk)) + '</em>' : '') + '</h4><div class="sc"><div><b>' + (m.state === 'in' ? N(m.hs) : '') + '</b>' + esc(m.h) + '</div><div class="vs">' + (m.state === 'in' ? '–' : esc(N(m.when))) + '</div><div><b>' + (m.state === 'in' ? N(m.as) : '') + '</b>' + esc(m.a) + '</div></div>') +
      F('w:verse', 's56-tv s56-v', '<div class="vt">' + vq(v) + '</div><small>' + esc(v.src) + '</small>') + '</div>' +
      F('w:news', 's56-tv pn s56-nw', '<h4>' + ic('news', 30, 2) + ' نشرة الأخبار</h4>' + (news(d, 3).map(function (n) { return '<div class="ni">' + esc(n.t) + '<small>' + esc(n.src) + (n.d ? ' · ' + esc(n.d) : '') + '</small></div>'; }).join('') || '<div class="ni">تظهر الأخبار هنا عند الاتصال بالإنترنت</div>')) +
      '</div>' + apps(d, function (a) { return '<div class="scr">' + appIcon(a, 44, 2) + '</div><span>' + esc(a.label) + '</span>'; }, 's56-apps');
  };
  T.jareeda = function (d) {
    var m = match(d), v = verse(d), n0 = (d.news || [])[0];
    return '<div class="jr-mast"><div class="r">' + B('day') + ' ' + B('greg') + '<br><span class="red">' + B('hijri') + ' هـ</span></div><div class="t">الشاشة</div>' +
      F('w:wx', 'l', B('time') + ' <span class="ap">' + B('ampm') + '</span><small>' + esc(d.city) + ' · ' + B('temp') + ' ' + esc(d.wx ? d.wx.d : '') + '</small>') + '</div><div class="jr-rule"></div>' +
      '<div class="jr-grid"><div class="col">' +
      F('w:pray', 'jr-pr pn', '<div class="kick"><span>مواقيت الصلاة</span><span class="k2">' + esc(d.city) + '</span></div>' + prs(d).map(function (p) { return '<div class="pr' + (p.on ? ' on' : '') + '">' + esc(p.n) + (p.on ? '<b>بعد ' + B('left') + '</b>' : '') + '<i></i>' + N(p.t) + '</div>'; }).join('')) +
      F('w:verse', 'jr-v', vq(v) + '<small>' + esc(v.src) + '</small>') + '</div>' +
      '<div class="col lead pn">' + F('w:news', 'jr-lead', '<div class="kick"><span>الخبر الأول</span><span class="k2">' + esc(n0 ? n0.d : '') + '</span></div><h1>' + esc(n0 ? n0.t : 'تظهر الأخبار هنا عند الاتصال بالإنترنت') + '</h1>' +
        (n0 && n0.img ? '<div class="img" style="background-image:url(&quot;' + esc(n0.img) + '&quot;)"></div>' : '<div class="img"><span>' + esc(d.wisdomTitle || '') + '</span></div>')) +
      '<div class="subs">' + news(d, 3).slice(1).map(function (n, i) { return F('w:news' + (i + 1), 'sub', '<small>' + esc(n.src) + ' · ' + esc(n.d || '') + '</small>' + esc(n.t)); }).join('') + '</div></div>' +
      '<div class="col pn">' + F('w:match', 'jr-sc', '<div class="kick"><span>الرياضة</span><span class="k2">' + esc(m.lg) + '</span></div><div class="score"><div><div class="n">' + (m.state === 'in' ? N(m.hs) : '') + '</div><div class="tm">' + esc(m.h) + '</div></div><div class="dash">' + (m.state === 'in' ? '—' : 'ضد') + '</div><div><div class="n">' + (m.state === 'in' ? N(m.as) : '') + '</div><div class="tm">' + esc(m.a) + '</div></div></div><div class="live">' + (m.state === 'in' ? '● مباشر · ' + esc(N(m.clk)) : esc(N(m.when))) + '</div>') +
      (d.matches || []).slice(m.state === 'in' ? 0 : 1, 3).map(function (x) { return '<div class="m">' + esc(x.h) + ' × ' + esc(x.a) + '<span>' + esc(N(x.when)) + '</span></div>'; }).join('') +
      F('w:occ', 'jr-oc', '<div class="kick"><span>المناسبات</span></div>' + occ(d, 2).map(function (o) { return '<div class="m">' + esc(o.name) + '<span>' + esc(N(o.left)) + '</span></div>'; }).join('')) + '</div></div>' +
      apps(d, function (a, i) { return '<small>' + N(('0' + (i + 1)).slice(-2)) + '</small>' + appIcon(a, 34, 1.5) + '<span>' + esc(a.label) + '</span>'; }, 'jr-apps') +
      '<div class="jr-q">' + quick(d, function (q) { return ic(q.g, 22, 1.6) + '<span>' + esc(q.l) + '</span>'; }) + '</div>';
  };
  T.mihrab = function (d) {
    var m = match(d), v = verse(d);
    return '<div class="mh-top"><div class="r"><div class="seal"><div>' + ic('mosque', 34, 1.5) + '</div></div><div><h2>' + esc(d.greet) + '</h2><p>' + B('hijri') + ' هـ · ' + B('day') + ' ' + B('greg') + '</p></div></div>' +
      '<div class="l"><div class="mh-q">' + quick(d, function (q) { return ic(q.g, 26, 1.6) + '<span>' + esc(q.l) + '</span>'; }) + '</div>' + F('w:wx', 'mh-wx', ic(wxIc(d), 30, 1.6) + ' ' + esc(d.city) + ' ' + B('temp')) + '<b>' + B('time') + '</b></div></div>' +
      '<div class="mh-main">' +
      F('w:pray', 'arch pn mh-pr', '<div class="lbl">مواقيت الصلاة</div>' + prs(d).map(function (p) { return '<div class="pr' + (p.on ? ' on' : '') + '">' + esc(p.n) + '<span>' + N(p.t) + '</span></div>'; }).join('') + '<div class="sub">' + ic('bell', 18) + ' ' + esc(d.adhanMode) + '</div>') +
      F('w:verse', 'arch pn mh-hero', '<div class="lbl">الصلاة القادمة</div><div class="big">' + esc(d.next.n) + '</div><div class="cd">بعد <b>' + B('short') + '</b> · الساعة ' + N(d.next.t) + '</div><div class="orn">✦</div><div class="v">' + vq(v) + '</div><div class="ref">' + esc(v.src) + '</div>') +
      '<div class="side">' + F('w:match', 'card pn', '<div class="lbl">' + esc(m.lg) + '</div><div class="sc"><div><b>' + (m.state === 'in' ? N(m.hs) : '') + '</b><span>' + esc(m.h) + '</span></div><i>' + (m.state === 'in' ? 'مباشر ' + esc(N(m.clk)) : esc(N(m.when))) + '</i><div><b>' + (m.state === 'in' ? N(m.as) : '') + '</b><span>' + esc(m.a) + '</span></div></div>') +
      F('w:news', 'card pn nwc', '<div class="lbl">الأخبار</div>' + (news(d, 3).map(function (n) { return '<div class="nw"><small>' + esc(n.src) + ' · ' + esc(n.d || '') + '</small>' + esc(n.t) + '</div>'; }).join('') || '<div class="nw">تظهر الأخبار هنا عند الاتصال بالإنترنت</div>')) + '</div></div>' +
      apps(d, function (a) { return appIcon(a, 40, 1.5) + '<span>' + esc(a.label) + '</span>'; }, 'mh-apps');
  };
  T.blocks = function (d) {
    var m = match(d);
    return '<div class="bk-g">' +
      F('w:clock', 'b bk-clock', '<div class="t">' + B('time') + '</div><div class="d">' + B('day') + '<span>' + B('greg') + '</span><span>' + B('hijri') + '</span><span class="bk-tag">' + ic('wifi', 18, 2.5) + ' ' + esc(d.net) + '</span></div>') +
      F('w:match', 'b bk-score', '<span class="bk-tag lv">' + (m.state === 'in' ? '● مباشر ' + esc(m.clk) : 'المباراة الجاية') + '</span> <span class="bk-tag">' + esc(m.lg) + '</span><div class="bk-row"><div class="tm"><div class="n">' + (m.state === 'in' ? esc(m.hs) : '') + '</div>' + esc(m.h) + '</div><div class="n sep">' + (m.state === 'in' ? ':' : '') + '</div><div class="tm"><div class="n">' + (m.state === 'in' ? esc(m.as) : '') + '</div>' + esc(m.a) + '</div></div>' + (m.state === 'in' ? '' : '<div class="when">' + esc(m.when) + '</div>')) +
      F('w:news', 'b bk-news', '<h3>أخبار اليوم</h3>' + (news(d, 3).map(function (n, i) { return '<div class="ni"><b>' + (i + 1) + '</b><div>' + esc(n.t) + '<small>' + esc(n.src) + ' · ' + esc(n.d || '') + '</small></div></div>'; }).join('') || '<div class="ni">تظهر الأخبار هنا عند الاتصال بالإنترنت</div>')) +
      F('w:pray', 'b bk-pray', '<h3>الصلاة · ' + esc(d.next.n) + ' بعد ' + B('left') + '</h3><div class="ps">' + prs(d).map(function (p) { return '<div class="p' + (p.on ? ' on' : '') + '">' + esc(p.n) + '<b>' + esc(p.t) + '</b></div>'; }).join('') + '</div><div class="vv">«' + esc(verse(d).text) + '»</div>') +
      F('w:wx', 'b bk-wx', ic(wxIc(d), 64, 2.4) + '<div class="n">' + B('temp') + '</div><div class="c">' + esc(d.city) + ' · ' + esc(d.wx ? d.wx.d : '') + '</div>') +
      '<div class="b bk-quick"><h3>اختصارات</h3><div class="qs">' + quick(d, function (q) { return ic(q.g, 26, 2.4) + esc(q.l); }) + '</div></div>' +
      '</div>' + apps(d, function (a, i) { return '<div class="sq c' + (i % 6) + '">' + appIcon(a, 50, 2.4) + '<span>' + esc(a.label) + '</span></div>'; }, 'bk-apps');
  };
  T.waha = function (d) {
    var W = 1180, H = 150, mn = 270, mx = 1170, X = function (m) { return W - ((m - mn) / (mx - mn)) * W; }, Y = function (m) { return H - Math.sin(Math.PI * Math.max(0, Math.min(1, (m - mn) / (mx - mn)))) * 120 - 14; };
    var path = '', past = '', now = Math.max(mn, Math.min(mx, d.nowMin));
    for (var t = mn; t <= mx; t += 15) path += (t === mn ? 'M' : 'L') + X(t).toFixed(1) + ' ' + Y(t).toFixed(1);
    for (var u = mn; u <= now; u += 15) past += (u === mn ? 'M' : 'L') + X(u).toFixed(1) + ' ' + Y(u).toFixed(1);
    var svg = '<svg width="' + W + '" height="' + (H + 60) + '" viewBox="0 -10 ' + W + ' ' + (H + 70) + '" style="overflow:visible"><path d="' + path + '" fill="none" stroke="#B9C9B9" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>' +
      (past ? '<path d="' + past + '" fill="none" stroke="#D9A066" stroke-width="5" stroke-linecap="round"/>' : '') +
      prs(d).map(function (p) { var m = Math.max(mn, Math.min(mx, p.min)); return '<circle cx="' + X(m) + '" cy="' + Y(m) + '" r="' + (p.on ? 13 : 8) + '" fill="' + (p.on ? '#2F4A3A' : '#fff') + '" stroke="#2F4A3A" stroke-width="3"/><text x="' + X(m) + '" y="' + (H + 30) + '" text-anchor="middle" font-size="22" font-weight="' + (p.on ? 800 : 400) + '" fill="#24382C">' + esc(p.n) + '</text><text x="' + X(m) + '" y="' + (H + 56) + '" text-anchor="middle" font-size="20" fill="#5d7064">' + esc(p.t) + '</text>'; }).join('') +
      '<circle cx="' + X(now) + '" cy="' + Y(now) + '" r="34" fill="#F2B661" opacity=".25"/><circle cx="' + X(now) + '" cy="' + Y(now) + '" r="20" fill="#F2B661"/></svg>';
    var m = match(d), v = verse(d);
    return '<div class="wh-top"><div><div class="t">' + B('time') + '</div><div class="hi">' + esc(d.greet) + '</div><div class="sub">' + B('day') + '، ' + B('greg') + ' · ' + B('hijri') + '</div></div>' +
      '<div class="pills">' + quick(d, function (q) { return ic(q.g, 26, 2) + ' ' + esc(q.l); }) + F('w:wx', 'pill', ic(wxIc(d), 30, 2) + ' ' + B('temp') + ' ' + esc(d.city)) + '</div></div>' +
      F('w:pray', 'wh-sun pn', '<div class="nx"><h4>الصلاة القادمة</h4><h3>' + esc(d.next.n) + '</h3><div>بعد <b>' + B('left') + '</b></div></div>' + svg) +
      '<div class="wh-row">' + F('w:match', 'card pn', '<h4>' + ic('ball', 22, 2) + ' ' + esc(m.lg) + (m.state === 'in' ? ' · مباشر ' + esc(m.clk) : '') + '</h4><div class="sc"><div class="team"><div class="dot">' + esc((m.h || '').charAt(0)) + '</div>' + esc(m.h) + '</div><div class="n">' + score(m) + '</div><div class="team"><div class="dot b">' + esc((m.a || '').charAt(0)) + '</div>' + esc(m.a) + '</div></div>') +
      F('w:news', 'card pn', '<h4>' + ic('news', 22, 2) + ' الأخبار</h4>' + (news(d, 2).map(function (n, i) { return '<div class="nw"><div class="th' + (n.img ? '" style="background-image:url(&quot;' + esc(n.img) + '&quot;)' : ' c' + i) + '"></div><p>' + esc(n.t) + '<small>' + esc(n.src) + ' · ' + esc(n.d || '') + '</small></p></div>'; }).join('') || '<p>تظهر الأخبار هنا عند الاتصال بالإنترنت</p>')) +
      F('w:verse', 'card pn verse', '<h4>' + ic('book', 22, 2) + ' ' + esc(d.wisdomTitle) + '</h4><p>' + esc(v.text) + '</p><small>' + esc(v.src) + '</small>') + '</div>' +
      apps(d, function (a, i) { return '<div class="ci c' + (i % 9) + '">' + appIcon(a, 46, 1.7) + '</div><span>' + esc(a.label) + '</span>'; }, 'wh-apps');
  };
  T.malab = function (d) {
    var m = match(d);
    return '<div class="ml-top"><div class="chip sk"><div>' + meAv(d, 'sm') + ' <span>' + meName(d, 'الملعب') + '</span></div></div><div class="ml-q">' + quick(d, function (q) { return '<div class="sk2">' + ic(q.g, 24, 2) + ' ' + esc(q.l) + '</div>'; }) + '</div>' +
      '<div class="ml-r">' + F('w:wx', 'chip sk', '<div>' + ic(wxIc(d), 26, 2) + ' ' + B('temp') + '</div>') + '<div class="chip sk"><div><b>' + B('time') + '</b> ' + B('day') + ' · ' + B('hijri') + '</div></div></div></div>' +
      F('w:match', 'ml-board sk pn', '<div><div class="in"><div class="tm"><div class="badge h">' + esc((m.h || '?').charAt(0)) + '</div>' + esc(m.h || 'لا توجد مباراة') + '</div><div class="sc">' + score(m) + '</div><div class="tm a">' + esc(m.a) + '<div class="badge a">' + esc((m.a || '?').charAt(0)) + '</div></div></div>' +
        '<div class="meta">' + (m.state === 'in' ? '<span class="m">● ' + esc(m.clk) + '</span>' : '') + '<span>' + esc(m.lg) + '</span></div></div>') +
      '<div class="ml-cols">' + F('w:matches', 'panel sk pn', '<div><h3>مباريات قادمة</h3>' + ((d.matches || []).slice(0, 4).map(function (x) { return '<div class="mt">' + esc(x.h) + ' × ' + esc(x.a) + '<span>' + esc(x.when) + '</span></div>'; }).join('') || '<div class="mt">لا توجد مباريات قريبة</div>') + '</div>') +
      '<div class="mid">' + F('w:pray', 'pray sk', '<div>' + ic('mosque', 26, 2) + ' الصلاة القادمة <b>' + esc(d.next.n) + ' ' + esc(d.next.t) + '</b>بعد ' + B('left') + '</div>') + F('w:verse', 'dk', esc(verse(d).text)) + '</div>' +
      F('w:occ', 'panel sk pn', '<div><h3>المناسبات</h3>' + occ(d, 4).map(function (o, i) { return '<div class="tb"><b>' + (i + 1) + '</b>' + esc(o.name) + '<span>' + esc(o.left) + '</span></div>'; }).join('') + '</div>') + '</div>' +
      apps(d, function (a, i) { return '<div class="sq sk"><div><span class="num">' + (i + 1) + '</span>' + appIcon(a, 38, 1.8) + '<span>' + esc(a.label) + '</span></div></div>'; }, 'ml-apps') +
      '<div class="ml-tick"><b>عاجل</b><div class="tr">' + (news(d, 5).map(function (n) { return '<span>' + esc(n.t) + '</span>'; }).join('') || '<span>' + esc(verse(d).text) + '</span>') + '</div></div>';
  };
  T.neon = function (d) {
    var m = match(d), v = verse(d), pcts = prs(d).map(function (p) { return p.past ? 100 : p.on ? Math.max(4, Math.min(96, 100 - Math.round((p.min - d.nowMin) / 3))) : 0; });
    return '<div class="nn-floor"></div><div class="nn-bar"><div><span>' + ic('wifi', 20) + ' <b>' + esc(d.net) + '</b></span><span>' + ic(wxIc(d), 20) + ' ' + esc(d.city) + ' <b>' + B('temp') + '</b></span></div><div class="nn-q">' + quick(d, function (q) { return ic(q.g, 20) + ' ' + esc(q.l); }) + '</div></div>' +
      '<div class="nn-g">' + F('w:pray', 'hud pn', '<h4>مواقيت الصلاة <i>SYS/PRAYER</i></h4>' + prs(d).map(function (p, i) { return '<div class="pb' + (p.on ? ' on' : '') + '">' + esc(p.n) + '<div class="tr"><i style="width:' + pcts[i] + '%"></i></div><span>' + esc(p.t) + '</span></div>'; }).join('') + '<div class="vv">« ' + esc(v.text) + ' »</div>') +
      '<div class="nn-clock">' + F('w:clock', 'ck', '<div class="t">' + B('h24') + '</div><div class="d">' + B('day') + ' // ' + B('greg') + ' // <em>' + B('hijri') + '</em></div>') + F('w:quran', 'next', ic('mosque', 28, 1.6) + ' ' + esc(d.next.n) + ' بعد <b>' + B('short') + '</b>') +
      F('w:resume', 'hud res pn', '<h4>' + (d.quran.on ? 'يُتلى الآن' : 'متابعة') + ' <i>RESUME</i></h4><div class="rr"><div class="th">' + ic(d.quran.on ? 'book' : 'play', 36, 1.6) + '</div><div><div class="rt">' + esc(d.resume.t) + '</div><div class="rs">' + esc(d.resume.s) + '</div></div></div>') + '</div>' +
      '<div class="side">' + F('w:match', 'hud pn', '<h4>' + esc(m.lg) + ' <i>' + (m.state === 'in' ? 'LIVE ' + esc(m.clk) : 'NEXT') + '</i></h4><div class="sc"><div><b>' + (m.state === 'in' ? esc(m.hs) : '') + '</b>' + esc(m.h) + '</div><em>' + (m.state === 'in' ? esc(m.clk) : esc(m.when)) + '</em><div><b>' + (m.state === 'in' ? esc(m.as) : '') + '</b>' + esc(m.a) + '</div></div>') +
      F('w:news', 'hud term pn', '<h4>آخر الأخبار <i>FEED</i></h4>' + (news(d, 3).map(function (n) { return '<p>' + esc(n.t) + '<small>' + esc(n.d || '') + '</small></p>'; }).join('') || '<p>تظهر الأخبار هنا عند الاتصال بالإنترنت</p>')) + '</div></div>' +
      apps(d, function (a) { return '<div class="hex"><div>' + appIcon(a, 40, 1.6) + '<span>' + esc(a.label) + '</span></div></div>'; }, 'nn-apps');
  };
  T.raml = function (d) {
    var m = match(d), v = verse(d);
    return '<div class="rm-sun"></div><svg class="rm-dunes" width="1920" height="360" viewBox="0 0 1920 360" preserveAspectRatio="none"><path d="M0 140 C 300 60 520 160 820 110 S 1400 40 1920 120 V360 H0Z" fill="#D7B98F"/><path d="M0 210 C 380 140 700 250 1060 190 S 1600 150 1920 210 V360 H0Z" fill="#C59466"/><path d="M0 270 C 420 230 900 310 1300 260 S 1750 250 1920 280 V360 H0Z" fill="#A8693F"/></svg>' +
      '<div class="rm-w"><div class="rm-hero">' + F('w:clock', 'ck', '<div class="lbl">' + esc(d.city) + ' · ' + B('day') + '</div><div class="t">' + B('time') + '<small> ' + B('ampm') + '</small></div><div class="d">' + B('greg') + ' · <span>' + B('hijri') + ' هـ</span></div>') +
      F('w:pray', 'prs pn', prs(d).map(function (p) { return '<div class="' + (p.on ? 'on' : '') + '">' + esc(p.n) + '<b>' + N(p.t) + '</b></div>'; }).join('')) + F('w:verse', 'v', vq(v) + '<small>' + esc(v.src) + '</small>') + '</div><div class="sep"></div><div class="secs">' +
      F('w:quran', 'sec', '<h5>' + ic('mosque', 22, 1.6) + ' الصلاة القادمة</h5><div class="nx">' + esc(d.next.n) + ' <span>بعد ' + B('left') + '</span></div>') +
      F('w:wx', 'sec', '<h5>' + ic(wxIc(d), 22, 1.6) + ' الطقس</h5><div class="wx"><b>' + B('temp') + '</b><div>' + esc(d.wx ? d.wx.d : '') + '<br><span>' + (d.wx ? 'العظمى ' + N(d.wx.hi) + ' · الصغرى ' + N(d.wx.lo) : '') + '</span></div></div>') +
      F('w:match', 'sec', '<h5>' + ic('ball', 22, 1.6) + ' ' + esc(m.lg) + '</h5><div class="sc">' + esc(m.h) + ' ' + score(m, '—') + ' ' + esc(m.a) + (m.state === 'in' ? '<em>مباشر ' + N(esc(m.clk)) + '</em>' : '') + '</div>') +
      F('w:news', 'sec last', '<h5>' + ic('news', 22, 1.6) + ' الأخبار</h5>' + (news(d, 2).map(function (n) { return '<div class="nw">' + esc(n.t) + '<small>' + esc(N(n.d || '')) + '</small></div>'; }).join('') || '<div class="nw">تظهر الأخبار هنا عند الاتصال بالإنترنت</div>')) +
      '<div class="rm-q">' + quick(d, function (q) { return ic(q.g, 22, 1.6) + ' ' + esc(q.l); }) + '</div></div></div>' +
      apps(d, function (a) { return '<div class="c">' + appIcon(a, 42, 1.5) + '</div><span>' + esc(a.label) + '</span>'; }, 'rm-apps');
  };
  function ring(d, R, C0, faith) {
    var ang = function (m) { return (m / 1440) * 360 + 90; }, pt = function (m, r) { var a = ang(m) * Math.PI / 180; return [C0 + Math.cos(a) * r, C0 + Math.sin(a) * r]; };
    var arc = function (m1, m2, r) { var p1 = pt(m1, r), p2 = pt(m2, r); return 'M' + p1[0] + ' ' + p1[1] + ' A' + r + ' ' + r + ' 0 ' + (((m2 - m1) / 1440 * 360) > 180 ? 1 : 0) + ' 1 ' + p2[0] + ' ' + p2[1]; };
    var ticks = ''; for (var h = 0; h < 24; h++) { var a1 = pt(h * 60, R - 8), a2 = pt(h * 60, R + (h % 6 ? 8 : 16)); ticks += '<line x1="' + a1[0] + '" y1="' + a1[1] + '" x2="' + a2[0] + '" y2="' + a2[1] + '" stroke="rgba(255,255,255,' + (h % 6 ? '.25' : '.6') + ')" stroke-width="2"/>'; }
    var nx = pt(d.nowMin, R), nm = d.next.min > d.nowMin ? d.next.min : d.nowMin + 1;
    return '<svg class="ring" width="' + (C0 * 2) + '" height="' + (C0 * 2) + '" style="overflow:visible"><circle cx="' + C0 + '" cy="' + C0 + '" r="' + R + '" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="14"/>' +
      (faith ? '<path d="' + arc(d.nowMin, Math.min(1439, nm), R) + '" fill="none" stroke="#FFB547" stroke-width="14" stroke-linecap="round"/>' : '<path d="' + arc(0, Math.max(1, d.nowMin), R) + '" fill="none" stroke="#3FE0C5" stroke-width="4" stroke-linecap="round"/>' + ticks) +
      prs(d).map(function (p) { var q = pt(p.min, R), l = pt(p.min, R + 56); return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + (p.on ? 14 : 9) + '" fill="' + (p.on ? '#FFB547' : '#0B0F14') + '" stroke="' + (p.on ? '#FFB547' : '#E6EEF0') + '" stroke-width="3"/><text x="' + l[0] + '" y="' + (l[1] - 4) + '" text-anchor="middle" font-size="21" fill="' + (p.on ? '#FFB547' : '#C3D0D4') + '">' + esc(p.n) + '</text><text x="' + l[0] + '" y="' + (l[1] + 20) + '" text-anchor="middle" font-size="17" fill="#93A3AA">' + esc(p.t) + '</text>'; }).join('') +
      '<circle cx="' + nx[0] + '" cy="' + nx[1] + '" r="18" fill="#3FE0C5" opacity=".25"/><circle cx="' + nx[0] + '" cy="' + nx[1] + '" r="9" fill="#3FE0C5"/></svg>';
  }
  T.madar = function (d) {
    var m = match(d), v = verse(d);
    return ring(d, 300, 400) + F('w:pray', 'md-center', '<div class="d">' + B('day') + ' · ' + esc(d.city) + ' ' + B('temp') + '</div><div class="t">' + B('time') + '</div><div class="d">' + B('greg') + '<br>' + B('hijri') + '</div><div class="n">' + ic('mosque', 22, 1.6) + ' ' + esc(d.next.n) + ' بعد <b>' + B('left') + '</b></div>') +
      F('w:match', 'card pn c1', '<h5>' + ic('ball', 22) + ' ' + esc(m.lg) + '</h5><div class="sc"><div><b>' + (m.state === 'in' ? esc(m.hs) : '') + '</b>' + esc(m.h) + '</div><em>' + (m.state === 'in' ? esc(m.clk) : esc(m.when)) + '</em><div><b>' + (m.state === 'in' ? esc(m.as) : '') + '</b>' + esc(m.a) + '</div></div>') +
      F('w:verse', 'card pn c2', '<h5>' + ic('book', 22) + ' ' + esc(d.wisdomTitle) + '</h5><div class="vt">' + esc(v.text) + '</div><small>' + esc(v.src) + '</small>') +
      F('w:news', 'card pn c3', '<h5>' + ic('news', 22) + ' الأخبار</h5>' + (news(d, 3).map(function (n) { return '<div class="nw"><small>' + esc(n.src) + ' · ' + esc(n.d || '') + '</small>' + esc(n.t) + '</div>'; }).join('') || '<div class="nw">تظهر الأخبار هنا عند الاتصال بالإنترنت</div>')) +
      F('w:wx', 'card pn c4', '<span class="wi">' + ic(wxIc(d), 58, 1.5) + '</span><div><div class="tt">' + B('temp') + '</div><div class="ws">' + esc(d.wx ? d.wx.d + ' · ' + d.wx.hi + ' / ' + d.wx.lo : esc(d.city)) + '</div></div>') +
      '<div class="md-q">' + quick(d, function (q) { return ic(q.g, 22, 1.6) + '<span>' + esc(q.l) + '</span>'; }) + '</div>' +
      apps(d, function (a) { return '<div class="c">' + appIcon(a, 40, 1.6) + '</div><span>' + esc(a.label) + '</span>'; }, 'md-apps');
  };
  T.felin = function (d) {
    var m = match(d), v = verse(d), hA = d.h12 * 30 + d.mi / 2, mA = d.mi * 6, r = function (a, l) { return [125 + Math.sin(a * Math.PI / 180) * l, 125 - Math.cos(a * Math.PI / 180) * l]; };
    var ticks = ''; for (var i = 0; i < 12; i++) { var a1 = r(i * 30, 96), a2 = r(i * 30, 108); ticks += '<line x1="' + a1[0] + '" y1="' + a1[1] + '" x2="' + a2[0] + '" y2="' + a2[1] + '" stroke="#2B2118" stroke-width="' + (i % 3 ? 3 : 6) + '"/>'; }
    var hp = r(hA, 58), mp = r(mA, 88);
    var clock = '<svg width="250" height="250" viewBox="0 0 250 250"><circle cx="125" cy="125" r="118" fill="#fff" stroke="#2B2118" stroke-width="8"/>' + ticks + '<line class="hh" x1="125" y1="125" x2="' + hp[0] + '" y2="' + hp[1] + '" stroke="#2B2118" stroke-width="9" stroke-linecap="round"/><line x1="125" y1="125" x2="' + mp[0] + '" y2="' + mp[1] + '" stroke="#2B2118" stroke-width="5" stroke-linecap="round"/><circle cx="125" cy="125" r="9" fill="#C62828"/></svg>';
    var n0 = (d.news || [])[0];
    return F('w:clock', 'it fl-clock', '<div class="pin"></div>' + clock) +
      F('w:occ', 'it fl-cal', '<div class="pin"></div><div class="h">' + esc(d.month) + '</div><div class="n">' + esc(d.dom) + '</div><div class="s">' + B('day') + '<br>' + B('hijri') + '</div>') +
      F('w:pray', 'it note fl-pr', '<div class="pin"></div><h3>مواقيت الصلاة</h3>' + prs(d).map(function (p) { return '<div class="pr' + (p.on ? ' on' : '') + '"><span>' + esc(p.n) + '</span>' + esc(p.t) + '</div>'; }).join('') + '<div class="nt">' + esc(d.next.n) + ' بعد ' + B('left') + '!</div>') +
      F('w:news', 'it clip fl-nw', '<div class="tape"></div><div class="k">' + esc(n0 ? n0.src + ' · ' + (n0.d || '') : 'الأخبار') + '</div><h2>' + esc(n0 ? n0.t : 'تظهر الأخبار هنا عند الاتصال بالإنترنت') + '</h2>' + news(d, 3).slice(1).map(function (n) { return '<p>' + esc(n.t) + '</p>'; }).join('')) +
      F('w:match', 'it card fl-sc', '<div class="pin"></div><h3>' + esc(m.lg) + (m.state === 'in' ? ' · مباشر ' + esc(m.clk) : '') + '</h3><div class="sc"><div><b>' + (m.state === 'in' ? esc(m.hs) : '') + '</b>' + esc(m.h) + '</div><div class="vs">' + (m.state === 'in' ? ':' : esc(m.when)) + '</div><div><b>' + (m.state === 'in' ? esc(m.as) : '') + '</b>' + esc(m.a) + '</div></div>') +
      F('w:resume', 'it pol fl-pol', '<div class="tape"></div><div class="img"' + (d.bgThumb ? ' style="background-image:url(&quot;' + esc(d.bgThumb) + '&quot;)"' : '') + '></div><p>' + esc(d.resume.t) + '</p><div class="bar"><i style="width:' + (d.resume.p || 40) + '%"></i></div>') +
      F('w:verse', 'it verse fl-v', '<div class="pin"></div><div class="vt">' + vq(v) + '</div><small>' + esc(v.src) + '</small>') +
      F('w:wx', 'it note fl-wx', '<div class="pin"></div><h3>الطقس</h3><div class="n">' + B('temp') + '</div><div class="c">' + esc(d.city) + ' · ' + esc(d.wx ? d.wx.d : '') + '</div>') +
      '<div class="fl-q">' + quick(d, function (q) { return ic(q.g, 22, 1.8) + ' ' + esc(q.l); }) + '</div>' +
      apps(d, function (a, i) { return '<div class="c m' + (i % 9) + '">' + appIcon(a, 46, 1.8) + '</div><span>' + esc(a.label) + '</span>'; }, 'fl-apps');
  };
  T.ataba = function (d) {
    var v = verse(d);
    return '<svg class="at-dome" width="1120" height="520" viewBox="0 0 1120 520" fill="#D8B66A"><rect x="80" y="120" width="40" height="400"/><path d="M100 40l14 80h-28z"/><rect x="1000" y="120" width="40" height="400"/><path d="M1020 40l14 80h-28z"/><path d="M300 520V300c0-150 120-230 260-250 140 20 260 100 260 250v220z"/><rect x="545" y="0" width="30" height="60"/><rect x="200" y="380" width="720" height="140"/></svg>' +
      '<div class="at-top"><div><h1>' + meAv(d, 'sm') + ' ' + meName(d, 'العتبة') + '</h1><p>' + B('hijri') + ' هـ · ' + B('day') + ' ' + B('greg') + '</p></div><div class="at-q">' + quick(d, function (q) { return ic(q.g, 24, 1.6) + ' ' + esc(q.l); }) + '</div>' + F('w:wx', 'at-wx', ic(wxIc(d), 30, 1.6) + ' ' + B('temp')) + '<div class="t">' + B('time') + ' <span>' + B('ampm') + '</span></div></div>' +
      '<div class="at-arches">' + prs(d).map(function (p, i) { return F('w:pray', 'ar' + (p.on ? ' on' : ''), '<span>' + esc(p.n) + '</span><b>' + N(p.t) + '</b>' + (p.on ? '<i>بعد ' + B('left') + '</i>' : '')); }).join('') + '</div>' +
      '<div class="at-mid">' + F('w:verse', 'card pn vc', '<div class="lbl">' + esc(d.wisdomTitle) + '</div><div class="v">' + vq(v) + '</div><div class="ref">' + esc(v.src) + '</div><div class="dua">' + esc(d.dua) + '</div>') +
      F('w:occ', 'card pn', '<div class="lbl">' + esc(d.occTitle) + '</div>' + occ(d, 4).map(function (o) { return '<div class="oc"><span><i class="dot ' + o.kind + '"></i>' + esc(o.name) + '</span><small>' + esc(N(o.left)) + '</small></div>'; }).join('')) + '</div>' +
      apps(d, function (a) { return appIcon(a, 34, 1.6) + '<span>' + esc(a.label) + '</span>'; }, 'at-apps');
  };
  T.hijri = function (d) {
    var cal = d.cal || { name: '', start: 0, days: [] }, cells = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map(function (x) { return '<div class="h">' + x + '</div>'; }).join('');
    for (var i = 0; i < cal.start; i++) cells += '<div class="d x"></div>';
    cal.days.forEach(function (x) { cells += '<div class="d' + (x.today ? ' today' : '') + (x.mark ? ' ' + x.mark : '') + '">' + AR(x.h) + '<small>' + AR(x.g) + '</small></div>'; });
    var v = verse(d);
    return '<div class="hj-mast"><div class="r">' + B('day') + ' ' + B('greg') + '<br><b class="gr">' + B('hijri') + ' هـ</b></div><h1>' + meName(d, 'التقويم الهجري') + '</h1><div class="t">' + B('time') + ' ' + B('ampm') + '</div></div>' +
      '<div class="hj-g"><div class="col pn">' + F('w:pray', 'hj-pr', '<div class="k">مواقيت الصلاة · ' + esc(d.city) + '</div>' + prs(d).map(function (p) { return '<div class="pr' + (p.on ? ' on' : '') + '">' + esc(p.n) + '<i></i>' + N(p.t) + '</div>'; }).join('') + '<div class="nx">● ' + esc(d.next.n) + ' بعد ' + B('left') + '</div>') +
      F('w:verse', 'dua', esc(d.dua)) + '</div>' +
      '<div class="col pn">' + F('w:occ', 'hj-cal', '<div class="k">' + esc(cal.name) + ' <span class="lg">● مولد <i>●</i> استشهاد</span></div><div class="cal">' + cells + '</div>') + '</div>' +
      '<div class="col pn"><div class="k">المناسبات القادمة</div>' + occ(d, 4).map(function (o) { return F('w:occ', 'oc', esc(o.name.replace(' (ع)', '')) + '<span>' + esc(N(o.left)) + '</span>'); }).join('') +
      F('w:verse', 'dua sm', vq(v) + '<small>' + esc(v.src) + '</small>') + '<div class="hj-q">' + quick(d, function (q) { return ic(q.g, 20, 1.6) + ' ' + esc(q.l); }) + '</div></div></div>' +
      apps(d, function (a) { return appIcon(a, 28, 1.5) + '<span>' + esc(a.label) + '</span>'; }, 'hj-apps');
  };
  T.salat = function (d) {
    var v = verse(d);
    return ring(d, 300, 400, 1) + F('w:pray', 'sl-center', '<div class="l">الصلاة القادمة</div><div class="big">' + esc(d.next.n) + '</div><div class="cd">' + B('short') + '</div><div class="l">' + B('time') + ' ' + B('ampm') + ' · ' + B('hijri') + '</div>') +
      F('w:quran', 'card pn c1', '<h5>' + ic('book', 22) + ' ' + (d.quran.on ? 'يُتلى الآن' : 'القرآن الكريم') + '</h5><div class="qt">' + esc(d.quran.name || 'اختر سورة واستمع') + '</div><div class="qs">' + esc(d.quran.reciter || '') + '</div><div class="bar"><i style="width:' + (d.quran.on ? 45 : 0) + '%"></i></div><div class="btns"><div>' + ic('moon', 24) + '</div><div class="p">' + ic('play', 26) + '</div><div>' + ic('music', 24) + '</div></div>') +
      F('w:tasbih', 'card pn c2', '<h5>' + ic('bead', 22) + ' التسبيح · اضغط OK للعدّ</h5><div class="tb"><div class="cnt">' + d.tasbih.n + '</div><div class="dl">' + d.tasbih.list.map(function (x, i) { return '<div' + (i === d.tasbih.i ? ' class="on"' : '') + '>' + esc(x[0]) + ' · ' + x[1] + '</div>'; }).join('') + '</div></div>') +
      F('w:occ', 'card pn c3', '<h5>' + ic('mosque', 22) + ' المناسبات</h5>' + occ(d, 3).map(function (o) { return '<div class="oc">' + esc(o.name) + '<small class="' + o.kind + '">' + esc(o.date) + ' · ' + esc(o.left) + '</small></div>'; }).join('')) +
      F('w:verse', 'card pn c4', '<h5>' + ic('book', 22) + ' ' + esc(d.wisdomTitle) + '</h5><div class="vt">' + esc(v.text) + '</div>') +
      '<div class="md-q">' + quick(d, function (q) { return ic(q.g, 22, 1.6) + '<span>' + esc(q.l) + '</span>'; }) + '</div>' +
      apps(d, function (a) { return '<div class="c">' + appIcon(a, 38, 1.6) + '</div><span>' + esc(a.label) + '</span>'; }, 'md-apps');
  };
  T.ghuroob = function (d) {
    var v = verse(d), o = occ(d, 1)[0];
    return '<div class="gh-sun"></div><svg class="gh-hills" width="1920" height="300" viewBox="0 0 1920 300" preserveAspectRatio="none"><path d="M0 120 C 400 40 700 150 1000 90 S 1600 30 1920 110 V300H0Z" fill="#7A3E22" opacity=".55"/><path d="M0 190 C 500 130 900 230 1300 170 S 1750 150 1920 180 V300H0Z" fill="#4A2416"/></svg>' +
      '<div class="gh-w"><div class="top"><div>' + B('day') + ' · ' + B('hijri') + ' هـ</div><div class="gh-q">' + quick(d, function (q) { return ic(q.g, 22, 1.6) + ' ' + esc(q.l); }) + '</div>' + F('w:wx', 'gwx', ic(wxIc(d), 30, 1.6) + ' ' + B('temp')) + '<div class="ck">' + B('time') + ' ' + B('ampm') + '</div></div>' +
      (o ? F('w:occ', 'oc', '✦ ' + esc(o.left) + ' ' + esc(o.name) + ' ✦') : '') +
      F('w:verse', 'v', vq(v) + '<div class="ref">' + esc(v.src) + '</div>') +
      F('w:quran', 'next', ic('mosque', 34, 1.6) + ' أذان ' + esc(d.next.n) + ' بعد <b>' + B('left') + '</b>') +
      F('w:pray', 'prs', prs(d).map(function (p) { return '<div class="pr' + (p.on ? ' on' : '') + '">' + esc(p.n) + '<b>' + esc(p.t) + '</b></div>'; }).join('')) + '</div>' +
      apps(d, function (a) { return appIcon(a, 36, 1.6) + '<span>' + esc(a.label) + '</span>'; }, 'gh-apps');
  };
  T.mushaf = function (d) {
    var v = verse(d), src = v.kind === 'ayah' ? String(v.src || '').split(/[·\-–]/)[0].trim() : d.wisdomTitle;
    return '<div class="ms-page"><div class="side pn">' + F('w:pray', 'ms-pr', '<h4>مواقيت الصلاة</h4>' + prs(d).map(function (p) { return '<div class="pr' + (p.on ? ' on' : '') + '">' + esc(p.n) + '<span>' + N(p.t) + '</span></div>'; }).join('')) +
      F('w:quran', 'medal', '<span>' + esc(d.next.n) + ' بعد</span><b>' + B('leftNum') + '</b><span>' + B('leftUnit') + '</span>') + '</div>' +
      '<div class="mid">' + F('w:quran', 'sh', esc(src || 'القرآن الكريم')) + F('w:verse', 'vv', '<div class="orn">۞ ۞ ۞</div><div class="v">' + vq(v) + '</div><div class="ref">' + esc(v.src) + '</div>') +
      '<div class="dua">' + esc(d.dua) + '</div>' + apps(d, function (a) { return appIcon(a, 30, 1.6) + '<span>' + esc(a.label) + '</span>'; }, 'ms-apps') + '</div>' +
      '<div class="side pn"><h4>' + B('day') + ' · <span class="nw">' + B('time') + ' ' + B('ampm') + '</span></h4><div class="hj">' + B('hijri') + ' هـ</div><div class="gg">' + B('greg') + '</div>' +
      '<h4>' + esc(d.occTitle) + '</h4>' + occ(d, 4).map(function (o) { return F('w:occ', 'oc', esc(o.name) + '<small>' + esc(N(o.date)) + ' · ' + esc(N(o.left)) + '</small>'); }).join('') +
      '<div class="ms-q">' + quick(d, function (q) { return ic(q.g, 20, 1.6) + ' ' + esc(q.l); }) + '</div></div></div>';
  };

  /* ---------------------------------------------------------------- drawing */
  function bindings(d) {
    var t = d.time, map = { time: N(t.hm), ampm: t.ap, h24: N(t.h24), hh: N(t.hh), mm: N(t.mm), day: d.day, greg: N(d.greg), hijri: N(d.hijri), left: N(d.next.left), short: N(d.next.short),
      leftNum: N(d.next.leftNum), leftUnit: d.next.leftUnit, temp: d.wx ? N(d.wx.t) : '—' };
    var els = root.querySelectorAll('[data-b]');
    for (var i = 0; i < els.length; i++) { var v = map[els[i].getAttribute('data-b')]; if (v != null && els[i].textContent !== v) els[i].textContent = v; }
    /* the hands of the cork-board clock move with the time */
    if (skinId === 'felin') {
      var hh = root.querySelector('.fl-clock line.hh');
      if (hh) { var a = (d.h12 * 30 + d.mi / 2) * Math.PI / 180; hh.setAttribute('x2', 125 + Math.sin(a) * 58); hh.setAttribute('y2', 125 - Math.cos(a) * 58); }
    }
  }
  function render(force) {
    if (!on || !C) return;
    var d = C.data(); d.greet = greet(d);
    if (root.getAttribute('data-al') !== (d.align || '')) root.setAttribute('data-al', d.align || '');
    var h = (T[skinId] || T.sh56)(d) + xHtml(d);
    if (force || h !== html) {
      var rs = []; Array.prototype.forEach.call(root.querySelectorAll('.nx-rail'), function (r) { rs.push(r.getAttribute('data-s')); });
      html = h; root.innerHTML = h;
      Array.prototype.forEach.call(root.querySelectorAll('.nx-rail'), function (r, i) { var v = rs[i]; if (v != null && !force) { r.setAttribute('data-s', v); r.style.transition = 'none'; r.style.transform = (r.getAttribute('data-v') ? 'translateY(' : 'translateX(') + v + 'px)'; setTimeout(function () { r.style.transition = ''; }, 30); } });
      focusEl(moved && fk && root.querySelector('[data-a="' + cssq(fk) + '"]') || firstApp(), true);
      applyPos(); fitVerse(d);
      if (grab) { var g = root.querySelector('[data-a="' + cssq(grab) + '"]'); if (g) { focusEl(g, true); g.classList.add('nxg'); } }
    }
    bindings(d);
  }
  /* the longer verses and hadiths: the text gets smaller until it fits its box, whatever the skin */
  function fitVerse(d) {
    var v = d.verse; if (!v || !v.text || v.text.length < 60) return;
    var box = root.querySelector('[data-a="w:verse"]'); if (!box) return;
    var key = v.text.slice(0, 12), best = null, all = box.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) if (all[i].textContent.indexOf(key) >= 0 && (!best || best.contains(all[i]))) best = all[i];
    if (!best) return;
    var fs = parseFloat(window.getComputedStyle(best).fontSize) || 30, n = 0;
    while (n++ < 12 && (box.scrollHeight > box.clientHeight + 2 || best.scrollHeight > best.clientHeight + 2 && best.clientHeight > 0) && fs > 14) { fs = fs * 0.9; best.style.fontSize = fs + 'px'; best.style.lineHeight = '1.45'; }
  }
  function cssq(s) { return String(s).replace(/["\\]/g, '\\$&'); }
  function greet(d) { var h = d.time.h; return h < 5 ? 'ليلة طيبة' : h < 12 ? 'صباح الخير' : h < 17 ? 'طاب يومك' : 'مساء الخير'; }
  function firstApp() { return root.querySelector('.nxi.app:not(.nx-hid)') || root.querySelector('.nxi:not(.nx-hid)') || root.querySelector('.nxi'); }

  /* ---------------------------------------------------------------- focus and the remote */
  function rect(el) { return el.getBoundingClientRect(); }
  var moved = false, fkT = 0;   /* until the remote is used, the focus rests on the first app (the list may still be arriving) */
  function focusEl(el, quiet) {
    if (!el) return;
    if (!quiet) moved = true;
    var old = root.querySelector('.nxi.nxf'); if (old && old !== el) old.classList.remove('nxf');
    el.classList.add('nxf'); fk = el.getAttribute('data-a');
    scrollInto(el); flow(el);
    clearTimeout(fkT); fkT = setTimeout(function () { try { localStorage.setItem('nxFocus', fk); } catch (e) {} }, 600);   /* writing storage on every move stalls weak screens */
  }
  /* cover-flow rows: every card learns how far it is from the focused one (data-o), the style does the rest */
  function flow(el) {
    var rail = el.parentNode; if (!rail || !rail.getAttribute || !rail.getAttribute('data-flow')) return;
    var k = Array.prototype.indexOf.call(rail.children, el);
    Array.prototype.forEach.call(rail.children, function (c, i) { var o = i - k; c.setAttribute('data-o', o < -4 ? -4 : o > 4 ? 4 : o); });
  }
  function scrollInto(el) {
    var rail = el.parentNode; if (!rail || !rail.classList || !rail.classList.contains('nx-rail')) return;
    if (rail.getAttribute('data-v')) {   /* a column / grid that scrolls up and down */
      var vt = rail.parentNode, vH = vt.clientHeight, vT = el.offsetTop, vh = el.offsetHeight, vs = +(rail.getAttribute('data-s') || 0), vm = 20;
      if (vT + vs < vm) vs = vm - vT; else if (vT + vh + vs > vH - vm) vs = vH - vm - vT - vh;
      if (vs > 0) vs = 0;
      rail.setAttribute('data-s', vs); rail.style.transform = 'translateY(' + vs + 'px)'; return;
    }
    var tr = rail.parentNode, W = tr.clientWidth, L = el.offsetLeft, w = el.offsetWidth, s = +(rail.getAttribute('data-s') || 0), m = 70;
    if (L + s < m) s = m - L;
    else if (L + w + s > W - m) s = W - m - L - w;
    /* RTL: the row starts at the right edge and runs off to the left, so it only ever slides right (never leaves a gap at the start) */
    if (window.getComputedStyle(rail).direction === 'ltr') { if (s > 0) s = 0; } else if (s < 0) s = 0;
    rail.setAttribute('data-s', s); rail.style.transform = 'translateX(' + s + 'px)';
  }
  function move(k) {
    var cur = root.querySelector('.nxi.nxf'); if (!cur) { focusEl(firstApp()); return; }
    /* along a row or a column of apps the next one is simply the next one: no guessing from positions that are still sliding */
    var par = cur.parentNode;
    if (par && par.classList && par.classList.contains('nx-rail')) {
      var pcs = window.getComputedStyle(par), vert = !!par.getAttribute('data-v'), step = 0;
      if (!vert && pcs.display === 'flex' && (k === 'ArrowLeft' || k === 'ArrowRight')) step = ((k === 'ArrowRight') === (pcs.direction === 'rtl')) ? -1 : 1;
      else if (vert && pcs.display !== 'grid' && (k === 'ArrowUp' || k === 'ArrowDown')) step = k === 'ArrowDown' ? 1 : -1;
      if (step) { var sj = Array.prototype.indexOf.call(par.children, cur) + step, sib = par.children[sj]; while (sib && !editing && sib.classList.contains('nx-hid')) { sj += step; sib = par.children[sj]; } if (sib && sib.classList.contains('nxi')) { focusEl(sib); return; } }
    }
    /* the new interfaces (v4): the apps come in pages of seven in the design's own tiles; Left after the last tile turns to the
       next page, Right before the first turns back (Down / Up too, when there is nothing else that way) */
    var va = window.__v4acts, vix = va && root.querySelector('.v4w') ? va.indexOf(cur.getAttribute('data-a')) : -1;
    var vrtl = window.getComputedStyle(root).direction === 'rtl', vf = k === (vrtl ? 'ArrowLeft' : 'ArrowRight'), vb = k === (vrtl ? 'ArrowRight' : 'ArrowLeft');
    function v4turn(d) {
      window.__v4p = (window.__v4p || 0) + d; render(true);
      var na = window.__v4acts || [], el = root.querySelector('[data-a="' + cssq(na[d > 0 ? 0 : na.length - 1] || '') + '"]');
      if (el) focusEl(el);
    }
    if (vix >= 0 && vf && vix === va.length - 1 && (window.__v4p || 0) < (window.__v4n || 1) - 1) { v4turn(1); return; }
    if (vix >= 0 && vb && vix === 0 && (window.__v4p || 0) > 0) { v4turn(-1); return; }
    var c = rect(cur), cx = c.left + c.width / 2, cy = c.top + c.height / 2, best = null, bs = 1e9;
    var all = root.querySelectorAll('.nxi');
    for (var i = 0; i < all.length; i++) {
      var e = all[i]; if (e === cur || e.offsetParent === null || (!editing && e.classList.contains('nx-hid'))) continue;
      var r = rect(e), ex = r.left + r.width / 2, ey = r.top + r.height / 2, d1, d2;
      if (k === 'ArrowRight') { if (r.left < c.right - 4 && ex <= cx + 4) continue; d1 = Math.max(0, r.left - c.right); d2 = overlap(c.top, c.bottom, r.top, r.bottom) ? 0 : Math.abs(ey - cy); if (ex <= cx) continue; }
      else if (k === 'ArrowLeft') { if (r.right > c.left + 4 && ex >= cx - 4) continue; d1 = Math.max(0, c.left - r.right); d2 = overlap(c.top, c.bottom, r.top, r.bottom) ? 0 : Math.abs(ey - cy); if (ex >= cx) continue; }
      else if (k === 'ArrowDown') { if (ey <= cy + 4 || r.top < c.top + 4) continue; d1 = Math.max(0, r.top - c.bottom); d2 = overlap(c.left, c.right, r.left, r.right) ? 0 : Math.abs(ex - cx); }
      else { if (ey >= cy - 4 || r.bottom > c.bottom - 4) continue; d1 = Math.max(0, c.top - r.bottom); d2 = overlap(c.left, c.right, r.left, r.right) ? 0 : Math.abs(ex - cx); }
      var sc = d1 + d2 * 2.2 + (k === 'ArrowUp' || k === 'ArrowDown' ? Math.abs(ex - cx) * 0.15 : 0);
      if (sc < bs) { bs = sc; best = e; }
    }
    if (!best && vix >= 0 && vf && (window.__v4p || 0) < (window.__v4n || 1) - 1) { v4turn(1); return; }   /* a list that runs down: Left / Right turn the page from any row */
    if (!best && vix >= 0 && vb && (window.__v4p || 0) > 0) { v4turn(-1); return; }
    if (!best && vix >= 0 && k === 'ArrowDown' && vix === va.length - 1 && (window.__v4p || 0) < (window.__v4n || 1) - 1) { v4turn(1); return; }
    if (!best && vix >= 0 && k === 'ArrowUp' && vix === 0 && (window.__v4p || 0) > 0) { v4turn(-1); return; }
    if (best) focusEl(best);
  }
  function overlap(a1, a2, b1, b2) { return Math.min(a2, b2) - Math.max(a1, b1) > 6; }
  function ok() {
    var cur = root.querySelector('.nxi.nxf'); if (!cur || !C) return;
    var a = cur.getAttribute('data-a'), k = a.indexOf(':'), kind = a.slice(0, k), id = a.slice(k + 1);
    cur.classList.remove('nxp'); void cur.offsetWidth; cur.classList.add('nxp');
    if (kind === 'app') C.launch(id);
    else if (kind === 'q') C.top(id);
    else if (kind === 'w') C.widget(id.replace(/\d+$/, ''), skinId);
    else if (kind === 'x') C.widget(cur.getAttribute('data-t'), skinId);
    else if (kind === 'h') C.widget('h:' + id, skinId);   /* the professional interfaces: قنواتي sections and their real cards */
  }

  /* ---------------------------------------------------------------- touch: tap a part to open it, drag the apps row to scroll it */
  function upTo(t, cls) { while (t && t !== root && t.nodeType === 1) { if (t.classList.contains(cls)) return t; t = t.parentNode; } return null; }
  var drag = null;
  function railLimit(rail) {
    if (rail.getAttribute('data-v')) return Math.min(0, rail.parentNode.clientHeight - rail.scrollHeight - 20);   /* how far the row can slide right before its last tile leaves the end */
    var last = rail.lastChild, W = rail.parentNode.clientWidth; if (!last) return 0;
    return Math.max(0, 40 - last.offsetLeft);
  }
  var wdrag = null;
  function touchStart(e) {
    if (editing && e.touches && e.touches.length === 1) {
      var w = upTo(e.target, 'nxi');
      if (w && !/^app:/.test(w.getAttribute('data-a'))) { var P = posAll(); wdrag = { el: w, x: e.touches[0].clientX, y: e.touches[0].clientY, o: w.__o || (w.getAttribute('data-x') ? [0, 0] : P[posKey(w)]) || [0, 0], on: false, k: (rect(w).width / (w.offsetWidth || 1)) || 1 }; }
      else wdrag = null; drag = null; return;
    }
    var tr = upTo(e.target, 'nx-track'); if (!tr || !e.touches || e.touches.length !== 1) { drag = null; return; }
    var rail = tr.firstChild;
    drag = { rail: rail, x: e.touches[0].clientX, y: e.touches[0].clientY, s: +(rail.getAttribute('data-s') || 0), on: false, k: tr.getBoundingClientRect().width / (tr.offsetWidth || 1) };
  }
  function touchMove(e) {
    if (wdrag && e.touches) {
      var ddx = (e.touches[0].clientX - wdrag.x) / wdrag.k, ddy = (e.touches[0].clientY - wdrag.y) / wdrag.k;
      if (!wdrag.on && Math.abs(ddx) + Math.abs(ddy) > 14) { wdrag.on = true; focusEl(wdrag.el); wdrag.el.classList.add('nxg'); wdrag.el.style.transition = 'none'; }
      if (wdrag.on) { e.preventDefault(); wdrag.el.__o = [wdrag.o[0] + ddx, wdrag.o[1] + ddy]; setOff(wdrag.el, wdrag.el.__o[0], wdrag.el.__o[1]); }
      return;
    }
    if (!drag || !e.touches) return;
    var dx = (e.touches[0].clientX - drag.x) / drag.k, dy = (e.touches[0].clientY - drag.y) / drag.k;
    var vert = !!drag.rail.getAttribute('data-v');
    if (!drag.on && (vert ? Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy))) { drag.on = true; drag.rail.style.transition = 'none'; }
    if (!drag.on) return;
    e.preventDefault();
    var s = vert ? Math.min(0, Math.max(railLimit(drag.rail), drag.s + dy)) : Math.max(0, Math.min(railLimit(drag.rail), drag.s + dx));
    drag.rail.setAttribute('data-s', s); drag.rail.style.transform = vert ? 'translateY(' + s + 'px)' : 'translateX(' + s + 'px)';
  }
  function touchEnd() {
    if (wdrag) { if (wdrag.on) { wdrag.el.style.transition = ''; wdrag.el.classList.remove('nxg'); savePos(wdrag.el); window.__tSwiped = Date.now(); } wdrag = null; return; }
    if (drag && drag.on) { drag.rail.style.transition = ''; window.__tSwiped = Date.now(); } drag = null; }


  /* ---------------------------------------------------------------- edit mode: move any widget, add new ones, re-order the apps */
  var editing = false, grab = '', ed = null, XT = {
    clock: ['الساعة والتاريخ', 'clock'], pray: ['الصلاة القادمة', 'mosque'], wx: ['الطقس', 'sun'], match: ['المباراة', 'ball'],
    news: ['آخر الأخبار', 'news'], verse: ['آية أو حكمة', 'book'], occ: ['المناسبات', 'star'], tasbih: ['المسبحة', 'bead'],
    quran: ['القرآن الكريم (يُتلى الآن)', 'book']
  };
  XT.clock[1] = 'timer';
  function posAll() { try { return C.pos() || {}; } catch (e) { return {}; } }
  function posKey(el) { return skinId + '|' + (el.getAttribute('data-x') ? 'x' + el.getAttribute('data-x') : el.getAttribute('data-a')); }
  function setOff(el, dx, dy) {
    var b = el.__b; if (!b) { var cs = getComputedStyle(el); b = el.__b = { p: cs.position, l: cs.left, t: cs.top, r: cs.right }; }
    if (b.p === 'absolute' || b.p === 'fixed') {
      if (b.l !== 'auto') el.style.left = (parseFloat(b.l) + dx) + 'px'; else if (b.r !== 'auto') el.style.right = (parseFloat(b.r) - dx) + 'px';
      el.style.top = (parseFloat(b.t) + dy) + 'px';
    } else { if (b.p === 'static') el.style.position = 'relative'; el.style.left = dx + 'px'; el.style.top = dy + 'px'; }
  }
  function applyPos() {
    var P = posAll(), els = root.querySelectorAll('.nxi:not(.app):not([data-x])');
    for (var i = 0; i < els.length; i++) { var o = P[posKey(els[i])]; if (o) setOff(els[i], o[0], o[1]); }
    applyHid();
  }
  /* hide / show: anything on the screen. A hidden part keeps its space (the skin's layout stays as designed) and the remote skips it;
     in edit mode it is drawn faded with a «مخفي» mark so it can be picked and shown again */
  function hidList() { try { return (C.hid() || {})[skinId] || []; } catch (e) { return []; } }
  function hidApps() { try { return C.hidApps() || []; } catch (e) { return []; } }
  function isHid(el) {
    var a = el.getAttribute('data-a') || '';
    if (a.indexOf('app:') === 0) return hidApps().indexOf(a.slice(4)) >= 0;
    return hidList().indexOf(a) >= 0;
  }
  function applyHid() {
    var els = root.querySelectorAll('.nxi');
    for (var i = 0; i < els.length; i++) els[i].classList.toggle('nx-hid', isHid(els[i]));
  }
  function toggleHid(el) {
    var a = el.getAttribute('data-a') || '', now;
    if (a.indexOf('app:') === 0) { now = C.toggleApp(a.slice(4)); render(true); }
    else {
      var H = C.hid() || {}, l = (H[skinId] || []).slice(), j = l.indexOf(a);
      if (j >= 0) l.splice(j, 1); else l.push(a); now = j < 0; H[skinId] = l; C.setHid(H); applyHid();
    }
    C.toast(now ? 'أُخفي · يمكن إظهاره من الوضع نفسه' : 'أصبح ظاهراً');
  }
  function extras() { try { return (C.extra() || {})[skinId] || []; } catch (e) { return []; } }
  function xBody(x, d) {
    var m = match(d), v = verse(d), t = x.t;
    if (t === 'clock') return '<div class="xt">' + B('time') + '</div><div class="xs">' + B('day') + ' · ' + B('greg') + '<br>' + B('hijri') + ' هـ</div>';
    if (t === 'pray') return '<h5>' + ic('mosque', 22, 1.8) + ' الصلاة القادمة</h5><div class="xt">' + esc(d.next.n) + '</div><div class="xs">بعد ' + B('left') + ' · ' + N(d.next.t) + '</div>';
    if (t === 'wx') return '<h5>' + ic(wxIc(d), 22, 1.8) + ' ' + esc(d.city) + '</h5><div class="xt">' + B('temp') + '</div><div class="xs">' + esc(d.wx ? d.wx.d : '') + '</div>';
    if (t === 'match') return '<h5>' + ic('ball', 22, 1.8) + ' ' + esc(m.lg) + '</h5><div class="xs">' + esc(m.h) + ' ' + (m.state === 'in' ? N(m.hs) + ' – ' + N(m.as) : '×') + ' ' + esc(m.a) + '</div><div class="xs">' + (m.state === 'in' ? '● مباشر ' + esc(N(m.clk)) : esc(N(m.when))) + '</div>';
    if (t === 'news') return '<h5>' + ic('news', 22, 1.8) + ' الأخبار</h5>' + (news(d, 2).map(function (n) { return '<div class="xs">' + esc(n.t) + '</div>'; }).join('') || '<div class="xs">تظهر الأخبار هنا عند الاتصال بالإنترنت</div>');
    if (t === 'verse') return '<h5>' + ic('book', 22, 1.8) + ' ' + esc(d.wisdomTitle) + '</h5><div class="xs">' + vq(v) + '</div>';
    if (t === 'occ') return '<h5>' + ic('star', 22, 1.8) + ' المناسبات</h5>' + occ(d, 2).map(function (o) { return '<div class="xs">' + esc(o.name) + ' · ' + esc(o.left) + '</div>'; }).join('');
    if (t === 'health') return window.__hwBody ? window.__hwBody(ic) : '';
    if (t === 'quran') {
      var q = qNow();
      return '<h5>' + ic('book', 22, 1.8) + ' القرآن الكريم</h5><div class="xq"><img src="' + esc(q.img || 'quran/mushaf.jpg') + '" alt="" data-qi><div><div class="xqn" data-qn>' + esc(q.name || 'اختر سورة واستمع') + '</div><div class="xs" data-qr>' + esc(q.reciter || '') + '</div></div></div>' +
        '<div class="xqb"><i data-qp style="transform:scaleX(' + (q.dur ? Math.min(1, q.pos / q.dur) : 0) + ')"></i></div><div class="xqt"><span data-q1>' + fmtT(q.pos) + '</span><span data-q2>' + fmtT(q.dur) + '</span></div>';
    }
    return '<h5>' + ic('bead', 22, 1.8) + ' المسبحة</h5><div class="xt">' + N(d.tasbih.n) + '</div><div class="xs">' + esc(d.tasbih.list[d.tasbih.i][0]) + '</div>';
  }
  /* the Quran widget: what is playing now, by whom, and how far it got (moves every second without redrawing the screen) */
  function qNow() { try { return (C.qnow && C.qnow()) || {}; } catch (e) { return {}; } }
  function fmtT(ms) { var t = Math.floor((ms || 0) / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = t % 60; return N((h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + x).slice(-2)); }
  setInterval(function () {
    if (!on || !root) return;
    var bars = root.querySelectorAll('[data-qp]'); if (!bars.length) return;
    var q = qNow(), i, set = function (sel, v) { var e = root.querySelectorAll(sel); for (var j = 0; j < e.length; j++) if (e[j].textContent !== v) e[j].textContent = v; };
    for (i = 0; i < bars.length; i++) bars[i].style.transform = 'scaleX(' + (q.dur ? Math.min(1, q.pos / q.dur) : 0) + ')';
    set('[data-q1]', fmtT(q.pos)); set('[data-q2]', fmtT(q.dur)); set('[data-qn]', q.name || 'اختر سورة واستمع'); set('[data-qr]', q.reciter || '');
    var im = root.querySelectorAll('[data-qi]'); for (i = 0; i < im.length; i++) if (q.img && im[i].getAttribute('src') !== q.img) im[i].setAttribute('src', q.img);
  }, 1000);
  function xHtml(d) {
    return extras().map(function (x) {
      return '<div class="nxi nx-x pn" data-a="x:' + x.id + '" data-x="' + x.id + '" data-t="' + x.t + '" style="left:' + x.x + 'px;top:' + x.y + 'px">' + xBody(x, d) + '</div>';
    }).join('');
  }
  function edBar() {
    if (ed) return ed;
    ed = document.createElement('div'); ed.id = 'nxEd';
    ed.innerHTML = '<div class="et"><b>وضع تعديل الشاشة</b><span id="nxEdH"></span></div><div class="eb">' +
      '<button data-k="ArrowRight">▶</button><button data-k="ArrowUp">▲</button><button data-k="ArrowDown">▼</button><button data-k="ArrowLeft">◀</button>' +
      '<button data-k="ok" class="pri">التقاط / تثبيت</button><button data-k="hide">إخفاء / إظهار</button><button data-k="del">حذف الودجت</button><button data-k="reset">إرجاع الأماكن</button><button data-k="back" class="pri">تم</button></div>';
    (root.parentNode || document.body).appendChild(ed);
    ed.addEventListener('click', function (e) { var k = e.target && e.target.getAttribute && e.target.getAttribute('data-k'); if (k) { e.stopPropagation(); NX.key(k); } });
    return ed;
  }
  function edHint() {
    var h = document.getElementById('nxEdH'); if (!h) return;
    h.textContent = menu ? 'اختر: تحريك أو إخفاء/إظهار' : grab ? (/^app:/.test(grab) ? 'حرّك التطبيق بالأسهم ◀ ▶ ثم OK للتثبيت' : 'حرّك العنصر بالأسهم ثم OK للتثبيت') : 'OK على أي عنصر: تحريك أو إخفاء/إظهار';
  }
  function curEl() { return root.querySelector('.nxi.nxf'); }
  function savePos(el) {
    var o = el.__o || [0, 0];
    if (el.getAttribute('data-x')) {
      var X = C.extra() || {}, l = X[skinId] || [], id = el.getAttribute('data-x');
      l.forEach(function (x) { if ('' + x.id === id) { x.x = Math.max(0, Math.round(x.x + o[0])); x.y = Math.max(0, Math.round(x.y + o[1])); } });
      C.setX(X); el.__o = null; render(true); return;
    }
    var P = posAll(); P[posKey(el)] = o; C.setPos(P);
  }
  function nudge(el, dx, dy) {
    var P = posAll(), o = el.__o || (el.getAttribute('data-x') ? 0 : P[posKey(el)]) || [0, 0], r = rect(el), k = (r.width / (el.offsetWidth || 1)) || 1;
    var nx = o[0] + dx, ny = o[1] + dy;
    if (r.left + dx * k < -r.width * .7 || r.right + dx * k > 1920 * k + r.width * .7) nx = o[0];
    if (r.top + dy * k < -20 || r.bottom + dy * k > 1100 * k) ny = o[1];
    el.__o = [nx, ny]; setOff(el, nx, ny);
  }
  /* OK on a part opens a small choice next to it: move it, or hide / show it */
  var menu = null;
  function menuShow(el) {
    menuHide();
    var hid = el.classList.contains('nx-hid'), opts = [['move', /^app:/.test(el.getAttribute('data-a')) ? 'تحريك (تغيير المكان)' : 'تحريك'], ['hide', hid ? 'إظهار' : 'إخفاء'], ['cancel', 'إلغاء']];
    if (el.getAttribute('data-x')) opts.splice(2, 0, ['del', 'حذف الودجت']);
    var m = document.createElement('div'); m.id = 'nxEm';
    m.innerHTML = opts.map(function (o, i) { return '<div class="o' + (i === 0 ? ' on' : '') + '" data-o="' + o[0] + '">' + o[1] + '</div>'; }).join('');
    (root.parentNode || document.body).appendChild(m);
    var r = rect(el), pr = rect(root.parentNode || document.body), k = (pr.width / 1920) || 1;
    var x = (r.left - pr.left) / k + (r.width / k) / 2, y = (r.bottom - pr.top) / k + 12;
    if (y > 1080 - 260) y = Math.max(20, (r.top - pr.top) / k - 12 - 70 * opts.length);
    m.style.left = Math.max(20, Math.min(1920 - 340, x - 160)) + 'px'; m.style.top = y + 'px';
    m.addEventListener('click', function (e) { var t = e.target; while (t && t !== m && !t.getAttribute('data-o')) t = t.parentNode; if (t && t !== m) { e.stopPropagation(); menu.i = Array.prototype.indexOf.call(m.children, t); menuKey('ok'); } });
    menu = { el: el, m: m, i: 0, o: opts }; edHint();
  }
  function menuHide() { if (menu && menu.m.parentNode) menu.m.parentNode.removeChild(menu.m); menu = null; }
  function menuKey(k) {
    var n = menu.o.length;
    if (k === 'ArrowDown' || k === 'ArrowLeft') menu.i = (menu.i + 1) % n;
    else if (k === 'ArrowUp' || k === 'ArrowRight') menu.i = (menu.i - 1 + n) % n;
    else if (k === 'back') { menuHide(); edHint(); return; }
    else if (k === 'ok') {
      var c = menu.o[menu.i][0], el = menu.el; menuHide();
      if (c === 'move') { grab = el.getAttribute('data-a'); el.classList.add('nxg'); }
      else if (c === 'hide') toggleHid(el);
      else if (c === 'del') { focusEl(el, true); editKey('del'); }
      edHint(); return;
    }
    for (var i = 0; i < n; i++) menu.m.children[i].classList.toggle('on', i === menu.i);
  }
  function editKey(k) {
    var cur = curEl();
    if (menu) { menuKey(k); return; }
    if (k === 'hide') { if (grab) drop(); if (cur) toggleHid(cur); return; }
    if (k === 'back') { if (grab) { drop(); return; } NX.edit(false); return; }
    if (k === 'reset') { var P = posAll(), x; for (x in P) if (x.indexOf(skinId + '|') === 0) delete P[x]; C.setPos(P); var X = C.extra() || {}; X[skinId] = []; C.setX(X); var H = C.hid() || {}; H[skinId] = []; C.setHid(H); grab = ''; render(true); edHint(); C.toast('أُعيدت أماكن هذه الواجهة وأُظهرت كل عناصرها'); return; }
    if (k === 'del') { if (cur && cur.getAttribute('data-x')) { var X2 = C.extra() || {}, id = cur.getAttribute('data-x'); X2[skinId] = (X2[skinId] || []).filter(function (x) { return '' + x.id !== id; }); C.setX(X2); grab = ''; render(true); focusEl(firstApp(), true); } else C.toast('الحذف للودجتات المضافة فقط'); return; }
    if (k === 'ok') {
      if (grab) { drop(); return; }
      if (!cur) return;
      menuShow(cur);
      return;
    }
    if (!grab) { move(k); return; }
    if (!cur) return;
    if (/^app:/.test(grab)) { if (k === 'ArrowRight' || k === 'ArrowLeft') { C.moveApp(grab.slice(4), k === 'ArrowRight' ? -1 : 1); } return; }
    var st = 30; nudge(cur, k === 'ArrowRight' ? st : k === 'ArrowLeft' ? -st : 0, k === 'ArrowDown' ? st : k === 'ArrowUp' ? -st : 0);
  }
  function drop() {
    var cur = curEl(); if (cur && cur.__o) savePos(cur);
    if (cur) cur.classList.remove('nxg'); grab = ''; edHint();
  }


  /* ---------------------------------------------------------------- the online library
     Only a few interfaces ship inside the app; the rest live in skins/ on the project page. A skin is one small file (its code and its own sheet).
     The catalogue (skins/index.json) says what exists; a skin the user picks is downloaded once, kept on the box and refreshed when its hash changes. */
  var STORE_BASE = 'https://raw.githubusercontent.com/hnt45y-111/clean-tv/main/skins/';
  var store = {
    base: STORE_BASE, cat: [], folders: [], busy: {}, onNew: null,
    /* «جديد»: a catalogue row carries t (the day it went up, days since 1970); it stays new for 30 days until the user opens it */
    seen: function () { try { return JSON.parse(store.ls('nxSeen') || '[]'); } catch (e) { return []; } },
    see: function (id) { var l = store.seen(); if (l.indexOf(id) < 0) { l.push(id); store.ls('nxSeen', JSON.stringify(l.slice(-300))); } },
    recent: function (e) { return !!(e && e.t && Date.now() / 864e5 - e.t < 30); },
    fresh: function (id) { var e = store.entry(id); return store.recent(e) && !NAMES[id] && store.seen().indexOf(id) < 0; },
    ls: function (k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; },
    /* the interface sheet: every rule in it names its own [data-s=id], so it can sit in the page for good */
    css: function (id, text) { var st = document.getElementById('nxk-' + id); if (!st) { st = document.createElement('style'); st.id = 'nxk-' + id; document.head.appendChild(st); } st.textContent = text; },
    run: function (js) { try { (0, eval)(js); return true; } catch (e) { return false; } },
    /* at start: the interfaces already downloaded are put back, before the chosen one is drawn */
    boot: function () {
      var c = store.ls('nxCat'); try { var cj = c ? JSON.parse(c) : {}; store.cat = cj.list || []; store.folders = cj.folders || []; } catch (e) { store.cat = []; }
      store.installed().forEach(function (id) { if (NAMES[id]) return; var js = store.ls('nxPk:' + id); if (!js || !store.run(js)) store.forget(id); });
    },
    installed: function () { try { return JSON.parse(store.ls('nxInst') || '[]'); } catch (e) { return []; } },
    forget: function (id) { store.ls('nxPk:' + id, null); store.ls('nxHash:' + id, null); store.ls('nxInst', JSON.stringify(store.installed().filter(function (x) { return x !== id; }))); },
    /* what the catalogue offers and the app does not carry yet */
    remote: function () { return store.cat.filter(function (x) { return !NAMES[x.id]; }); },
    entry: function (id) { for (var i = 0; i < store.cat.length; i++) if (store.cat[i].id === id) return store.cat[i]; return null; },
    /* the pictures of every interface (home screen, settings): online only, so the app stays light */
    pv: function (id) { return store.base + 'pv/' + id + '.jpg'; },
    pvs: function (id) { return store.base + 'pv/' + id + '-s.jpg'; },
    pvAll: function (id) { return [store.base + 'pv/' + id + '.jpg', store.base + 'pv/' + id + '-2.jpg', store.base + 'pv/' + id + '-3.jpg', store.base + 'pv/' + id + '-s.jpg']; },
    fetch: function (u) { return window.__fetchText ? window.__fetchText(u) : Promise.reject(); },
    /* refresh the catalogue (at most every 6 hours unless forced) and bring the downloaded interfaces up to date */
    sync: function (force, done) {
      var t = +store.ls('nxCatT') || 0; if (!force && Date.now() - t < 6 * 3600 * 1000 && store.cat.length) { if (done) done(); return; }
      store.fetch(store.base + 'index.json?t=' + Math.floor(Date.now() / 600000)).then(function (txt) {
        var j; try { j = JSON.parse(txt); } catch (e) { return; }
        if (!j || !j.list || !j.list.length) return;
        store.cat = j.list; store.folders = j.folders || []; store.ls('nxCat', txt); store.ls('nxCatT', String(Date.now()));
        /* interfaces that went up on the site since the last look: the app tells the user, no update needed */
        var ids = j.list.map(function (x) { return x.id; }), known = null; try { known = JSON.parse(store.ls('nxKnown') || 'null'); } catch (e) {}
        if (!known) known = j.list.filter(function (x) { return !store.recent(x); }).map(function (x) { return x.id; });
        var nw = j.list.filter(function (x) { return known.indexOf(x.id) < 0 && !NAMES[x.id]; });
        store.ls('nxKnown', JSON.stringify(ids));
        if (nw.length && store.onNew) try { store.onNew(nw); } catch (e) {}
        store.installed().forEach(function (id) { var e = store.entry(id); if (e && e.h && e.h !== store.ls('nxHash:' + id)) store.get(id, function () { if (on && skinId === id) render(true); }, true); });
        if (done) done();
      }, function () { if (done) done(); });
    },
    /* download one interface and start using it; cb(true|false) */
    get: function (id, cb, quiet) {
      if (NAMES[id] && !quiet) { if (cb) cb(true); return; }
      var e = store.entry(id); if (!e) { if (cb) cb(false); return; }
      if (store.busy[id]) { store.busy[id].push(cb); return; } store.busy[id] = [cb];
      var fin = function (ok) { var q = store.busy[id]; delete store.busy[id]; (q || []).forEach(function (f) { if (f) f(ok); }); };
      store.fetch(store.base + id + '.js?h=' + (e.h || '')).then(function (js) {
        js = String(js || '');
        if (js.indexOf('NX.reg') < 0 || !store.run(js)) return fin(false);
        store.ls('nxPk:' + id, js); store.ls('nxHash:' + id, e.h || '');
        var l = store.installed(); if (l.indexOf(id) < 0) { l.push(id); store.ls('nxInst', JSON.stringify(l)); }
        fin(true);
      }, function () { fin(false); });
    }
  };

  /* ---------------------------------------------------------------- public */
  var ARTS = {};
  var NX = {
    store: store, css: store.css,
    list: LIST, names: NAMES, vars: VARS, icon: ic, glyph: glyph, P: P,
    /* nx2.js adds its interfaces here: {list:[[id,name,desc,kind]], vars:{}, T:{}, dig:{}, art:{id:html}} */
    reg: function (def) {
      (def.list || []).forEach(function (x) { LIST.push(x); NAMES[x[0]] = x[1]; });
      var k; for (k in (def.vars || {})) VARS[k] = def.vars[k];
      for (k in (def.T || {})) T[k] = def.T[k];
      for (k in (def.dig || {})) DIG[k] = def.dig[k];
      for (k in (def.art || {})) ARTS[k] = def.art[k];
    },
    h: { B: B, F: F, apps: apps, appIcon: appIcon, quick: quick, match: match, wxIc: wxIc, verse: verse, vq: vq, occ: occ, news: news, prs: prs, score: score, esc: esc, AR: AR, N: function (s) { return N(s); }, ic: ic },
    has: function (id) { return !!NAMES[id]; },
    init: function (api) {
      C = api;
      root = $('nx'); art = $('nxArt'); veil = $('nxVeil');
      root.addEventListener('touchstart', touchStart, { passive: true });
      root.addEventListener('touchmove', touchMove, { passive: false });
      root.addEventListener('touchend', touchEnd, { passive: true }); root.addEventListener('touchcancel', touchEnd, { passive: true });
    },
    /* id = one of the fifteen, or null for the classic / makers' looks */
    use: function (id, photo) {
      var was = on && skinId;
      on = !!(id && NAMES[id]); skinId = on ? id : '';
      document.body.classList.toggle('nx-on', on);
      document.body.classList.toggle('nx-photo', on && !!photo);
      if (on) { root.setAttribute('data-s', id); art.setAttribute('data-s', id); veil.setAttribute('data-s', id); document.body.setAttribute('data-nx', id); art.innerHTML = ARTS[id] || ''; }
      else { root.innerHTML = ''; html = ''; art.innerHTML = ''; document.body.removeAttribute('data-nx'); if (editing) NX.edit(false); }
      NX.paintVars(id);
      if (on && was !== id) { try { fk = localStorage.getItem('nxFocus') || ''; } catch (e) {} if (!/^app:/.test(fk)) fk = ''; }
      if (on) render(true);
    },
    paintVars: function (id) {
      var v = VARS[id] || { bg: '#15181B', panel: '#23282D', ink: '#EFE7D4', ink2: 'rgba(239,231,212,.7)', acc: '#D9822B', acc2: '#E8A25E', line: 'rgba(184,189,194,.26)', font: "'Plex','Tajawal',sans-serif", head: "'Kufi','Tajawal',sans-serif", r: '18px', dark: 1 };
      var st = document.documentElement.style;
      st.setProperty('--s-bg', v.bg); st.setProperty('--s-panel', v.panel); st.setProperty('--s-ink', v.ink); st.setProperty('--s-ink2', v.ink2);
      st.setProperty('--s-acc', v.acc); st.setProperty('--s-acc2', v.acc2); st.setProperty('--s-line', v.line); st.setProperty('--s-font', v.font); st.setProperty('--s-head', v.head); st.setProperty('--s-r', v.r);
      st.setProperty('--s-on-acc', v.dark ? v.bg : '#ffffff');
      /* قنواتي and the films app keep white text, so a light interface lends them its ink as their dark surface */
      var hx = function (c) { var m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return '217,130,43'; var n = parseInt(m[1], 16); return (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255); };
      st.setProperty('--s-dk', v.dark ? (/^#/.test(v.bg) ? v.bg : '#14101C') : v.ink); st.setProperty('--s-acc-rgb', hx(v.acc));
      document.body.classList.toggle('s-light', !v.dark);
    },
    on: function () { return on; },
    id: function () { return skinId; },
    refresh: function (force) { render(force); },
    key: function (k) {
      if (editing) return editKey(k);
      if (k === 'ok') ok();
      else if (k === 'back') { if (window.__v4p) { window.__v4p = 0; render(true); } focusEl(firstApp(), true); moved = false; var r = root.querySelector('.nx-rail'); if (r) { r.setAttribute('data-s', 0); r.style.transform = ''; } }
      else move(k);
    },
    /* the Home button: back to the first app, without drawing the whole interface again (that froze weak boxes such as Google TV ones) */
    home: function () { fk = ''; if (!root.querySelector('.nxi')) { moved = false; render(true); return; } var r = root.querySelector('.nx-rail'); if (r) { r.setAttribute('data-s', 0); r.style.transform = ''; } focusEl(firstApp(), true); moved = false; },
    /* a tap: focus the part under the finger and open it (true when the tap landed on a part) */
    tap: function (t) {
      if (!on) return false;
      var el = upTo(t, 'nxi'); if (!el) return false;
      if (editing) { menuHide(); if (grab && el.getAttribute('data-a') !== grab) drop(); focusEl(el); editKey('ok'); return true; }
      var keepScroll = el.parentNode && el.parentNode.classList && el.parentNode.classList.contains('nx-rail');
      if (keepScroll) { var old = root.querySelector('.nxi.nxf'); if (old) old.classList.remove('nxf'); el.classList.add('nxf'); fk = el.getAttribute('data-a'); moved = true; }
      else focusEl(el);
      ok(); return true;
    },
    focusKey: function () { return fk; },
    edit: function (v) {
      if (!v && editing) { menuHide(); if (grab) drop(); }   /* leaving keeps what was being moved where it is now */
      editing = !!v && on; grab = '';
      document.body.classList.toggle('nx-edit', editing);
      if (editing) { edBar(); edHint(); focusEl(firstApp(), true); render(true); }
      else { menuHide(); if (ed) { var cur = curEl(); if (cur) cur.classList.remove('nxg'); } render(true); }
    },
    editing: function () { return editing; },
    types: XT,
    addX: function (t) {
      var X = C.extra() || {}, l = X[skinId] || [], id = Date.now() % 1e7;
      l.push({ id: id, t: t, x: 760, y: 360 }); X[skinId] = l; C.setX(X);
      NX.edit(true); render(true);
      var el = root.querySelector('[data-x="' + id + '"]'); if (el) { focusEl(el, true); grab = 'x:' + id; el.classList.add('nxg'); edHint(); }
    },
    extras: extras,
    delX: function (id) { var X = C.extra() || {}; X[skinId] = (X[skinId] || []).filter(function (x) { return '' + x.id !== '' + id; }); C.setX(X); render(true); },
    resetPos: function () { editKey('reset'); }
  };
  window.NX = NX;
  store.boot();
})();
