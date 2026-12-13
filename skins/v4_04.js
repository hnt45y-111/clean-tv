(function () {
/* The 25 v4 designs (ES5, shipped inside every v4_*.js of the online library).
   Each design was drawn on a 1600x900 board; it sits in .v4w scaled to the 1920x1080 screen.
   The seven tiles open real things, the clock, date, prayer, city and weather are live. */
var V4 = (function () {
  var esc = NX.h.esc;
  /* live values (NX fills every [data-b]); a tag of their own so the designs' span rules leave them alone */
  function B(k) { return '<bdi data-b="' + k + '"></bdi>'; }
  var IC = {
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    quran: '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13"/>',
    yt: '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="M10 9l5 3-5 3z" fill="currentColor"/>',
    film: '<rect x="3" y="7" width="18" height="13" rx="1.5"/><path d="M3 7l3-4h4l-3 4M10 7l3-4h4l-3 4"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/>',
    folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    mosque: '<path d="M5 20v-7a7 7 0 0114 0v7M3 20h18M12 3v3M9 20v-4a3 3 0 016 0v4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'
  };
  var APPS = [['tv', 'قنواتي', 'البث المباشر'], ['quran', 'القرآن', '١١٤ سورة'], ['yt', 'يوتيوب', 'فيديوهات'], ['film', 'أفلام', 'أفلام ومسلسلات'], ['ball', 'مباريات', 'نتائج ومواعيد'], ['folder', 'الملفات', 'صور وفيديو'], ['gear', 'الإعدادات', 'الشاشة والصوت']];
  var AR = ['١', '٢', '٣', '٤', '٥', '٦', '٧'];
  var FONTS = [['Alexandria', 'Alexandria', '100 900'], ['ArefRuqaa', 'ArefRuqaa-Regular', '400'], ['ArefRuqaa', 'ArefRuqaa-Bold', '700'], ['BalooBhaijaan2', 'BalooBhaijaan2', '100 900'], ['PlexMono', 'PlexMono-Medium', '100 900'], ['ReemKufi', 'ReemKufi', '100 900'],
    ['PlexArabic', 'PlexArabic-Regular', '400'], ['PlexArabic', 'PlexArabic-Medium', '500'], ['PlexArabic', 'PlexArabic-SemiBold', '600'], ['PlexArabic', 'PlexArabic-Bold', '700']].map(function (f) { return "@font-face{font-family:'" + f[0] + "';font-weight:" + f[2] + ";src:url('fonts/" + f[1] + ".ttf')}"; }).join('');
  function ic(k, sz, col, sw) { return '<svg width="' + (sz || 40) + '" height="' + (sz || 40) + '" viewBox="0 0 24 24" fill="none" stroke="' + (col || 'currentColor') + '" stroke-width="' + (sw || 1.6) + '" stroke-linecap="round" stroke-linejoin="round" style="display:block">' + IC[k] + '</svg>'; }
  /* an icon whose colour follows the focus: both are drawn, the style shows one */
  function ic2(k, sz, on, off, sw) { return '<x-i class="v4on">' + ic(k, sz, on, sw) + '</x-i><x-i class="v4off">' + ic(k, sz, off, sw) + '</x-i>'; }
  function grain(op, id) { id = id || 'v4gr'; return '<svg class="abs" style="position:absolute;inset:0;pointer-events:none;mix-blend-mode:overlay;opacity:' + (op || .35) + ';z-index:999" width="1600" height="900"><filter id="' + id + '"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 1.4 -.2"/></filter><rect width="1600" height="900" filter="url(#' + id + ')"/></svg>'; }
  function yt(d) { var a = d.apps || []; for (var i = 0; i < a.length; i++) if (/youtube/i.test(a[i].pkg || '')) return 'app:' + a[i].pkg; return 'h:apps'; }
  /* the installed apps come after the seven main tiles, seven at a time, in the design's own tiles: one page on the screen,
     Left after the last tile turns to the next page and Right before the first one turns back (nx.js does the turning) */
  var W = typeof window !== 'undefined' ? window : {};
  function ard(n) { return String(n).replace(/\d/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+c); }); }
  function kit(d) {
    var acts = ['h:live', 'w:quran', yt(d), 'h:m', 'w:match', 'app:__files', 'h:set'], left = 'بعد ' + B('left');
    var L = APPS.map(function (a, i) { return [a, acts[i]]; });
    (d.apps || []).forEach(function (x) {
      var act = 'app:' + x.pkg; if (x.pkg === '__live' || acts.indexOf(act) >= 0) return;
      var g = NX.glyph ? NX.glyph(x) : 'grid', k = 'g_' + g; if (!IC[k]) IC[k] = (NX.P && NX.P[g]) || IC.star;
      L.push([[k, esc(x.label || ''), 'تطبيق'], act]);
    });
    var n = Math.max(1, Math.ceil(L.length / 7)), p = Math.max(0, Math.min(n - 1, +(W.__v4p || 0)));
    var page = L.slice(p * 7, p * 7 + 7);
    W.__v4p = p; W.__v4n = n; W.__v4acts = page.map(function (x) { return x[1]; });
    return { T: '<bdi dir="ltr">' + B('hh') + ':' + B('mm') + '</bdi>', DAY: B('day'), HIJ: B('hijri'), GRE: B('greg'), PRAY: esc((d.next && d.next.n) || 'الصلاة'), PRAYIN: left, CITY: esc(d.city || ''), DEG: B('temp'),
      APPS: page.map(function (x) { return x[0]; }), AR: AR, ic: ic, ic2: ic2, grain: grain, A: function (i) { return page[i] ? page[i][1] : 'h:apps'; }, IMG: NX.store.base + 'img/v4/',
      pg: n > 1 ? '<div class="v4pg">' + (p > 0 ? '◂ ' : '') + 'التطبيقات ' + ard(p + 1) + ' / ' + ard(n) + (p < n - 1 ? ' ▸' : '') + '</div>' : '' };
  }
  var PG = '.v4pg{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:60;padding:5px 18px;border-radius:16px;background:rgba(0,0,0,.45);color:#fff;font:600 16px var(--s-font),sans-serif;direction:rtl;white-space:nowrap;pointer-events:none}';
  return {
    add: function (id, name, desc, c, css, body) {
      var S = '[data-s=' + id + '] .v4w';
      NX.css(id, FONTS + S + '{position:absolute;left:0;top:0;width:1600px;height:900px;overflow:hidden;transform:scale(1.2);transform-origin:0 0;-webkit-font-smoothing:antialiased;text-align:right}' +
        S + ' *{box-sizing:border-box;margin:0;padding:0}' + S + ' .nxi{cursor:pointer}' + S + ' .nxi:focus{outline:none}' +
        S + ' .v4on{display:none!important}' + S + ' .v4off{display:inline-block!important}' + S + ' .nxf .v4on{display:inline-block!important}' + S + ' .nxf .v4off{display:none!important}' +
        S + ' .v4c{display:none!important;position:fixed!important}' + S + ' .nxf .v4c{display:block!important}' + S + ' .nxf .v4c.fx{display:flex!important}' +
        css.split('IMG/').join(NX.store.base + 'img/v4/') + PG.split('.v4pg').join('[data-s=' + id + '] .v4pg'));
      var t = {}; t[id] = function (d) { var K = kit(d); return '<div class="v4w">' + body(d, K) + '</div>' + K.pg; };
      var v = {}; v[id] = { bg: c.bg, panel: c.panel || c.bg, ink: c.ink, ink2: c.ink2 || c.ink, acc: c.acc, acc2: c.acc2 || c.acc, line: c.line || 'rgba(127,127,127,.3)', font: c.font, head: c.font, r: c.r || '18px', dark: c.dark, photo: '', sf: '' };
      NX.reg({ list: [[id, name, desc, 'v4']], vars: v, T: t });
    }
  };
})();

V4.add("v4_04", "الفهرس", "ورقة مخطوطة قديمة: فهرس التطبيقات بالأرقام العربية وآية الضحى", {"bg":"#efe2c4","ink":"#3a2a18","acc":"#8a2a1a","dark":0,"font":"'Amiri',sans-serif"},
"[data-s=v4_04] .v4w{background:#e8dcc0;font-family:Amiri;color:#2e1f10}\n[data-s=v4_04] .v4w .bg{position:absolute;inset:0;background:linear-gradient(rgba(240,228,200,.82),rgba(232,216,180,.86)),url(IMG/b04.jpg) center/cover}\n[data-s=v4_04] .v4w .fr{position:absolute;inset:40px;border:2px solid #a8822e;outline:1px solid #a8822e;outline-offset:6px}\n[data-s=v4_04] .v4w .ls{position:absolute;right:120px;top:110px;width:640px}\n[data-s=v4_04] .v4w .ls .h{font:700 40px Amiri;color:#7a1414;border-bottom:2px solid #a8822e;padding-bottom:10px;margin-bottom:8px}\n[data-s=v4_04] .v4w .ls .h small{font:400 20px Amiri;color:#8a6a3a;margin-right:14px}\n[data-s=v4_04] .v4w .it{display:flex;align-items:center;gap:22px;height:80px;border-bottom:1px solid rgba(168,130,46,.4)}\n[data-s=v4_04] .v4w .rd{width:46px;height:46px;border-radius:50%;background:radial-gradient(circle,#1d3d6c 55%,#c9a24a 57% 66%,#1d3d6c 68%);color:#f3d98a;display:flex;align-items:center;justify-content:center;font:700 22px Amiri;flex:none}\n[data-s=v4_04] .v4w .it .n{font:700 34px Amiri;flex:1}\n[data-s=v4_04] .v4w .it .s{font:400 20px Amiri;color:#8a6a3a}\n[data-s=v4_04] .v4w .it.nxf .n{color:#a01a1a}\n[data-s=v4_04] .v4w .it.nxf .rd{background:radial-gradient(circle,#a01a1a 55%,#c9a24a 57% 66%,#a01a1a 68%)}\n[data-s=v4_04] .v4w .sh{position:absolute;left:150px;top:150px;width:440px;height:440px;border-radius:50%;background:conic-gradient(from 0deg,#c9a24a 0 6deg,transparent 6deg 15deg);-webkit-mask:radial-gradient(circle,transparent 196px,#000 197px 220px,transparent 221px)}\n[data-s=v4_04] .v4w .sc{position:absolute;left:190px;top:190px;width:360px;height:360px;border-radius:50%;background:radial-gradient(circle,#f6ecd2 60%,#e8d6a8);box-shadow:0 0 0 3px #a8822e,0 0 0 10px #1d3d6c,0 0 0 13px #a8822e;display:flex;flex-direction:column;align-items:center;justify-content:center}\n[data-s=v4_04] .v4w .sc .a{font:700 96px/1 ElMessiri;color:#2e1f10}\n[data-s=v4_04] .v4w .sc .b{font:400 22px Amiri;color:#7a5a30;margin-top:10px}\n[data-s=v4_04] .v4w .ay{position:absolute;left:120px;width:500px;top:640px;text-align:center;font:400 30px/1.8 Amiri;color:#1d3d6c}\n[data-s=v4_04] .v4w .mg{position:absolute;left:120px;width:500px;bottom:80px;text-align:center;font:400 19px Amiri;color:#8a6a3a}",
function (d, K) {
var T = K.T, DAY = K.DAY, HIJ = K.HIJ, GRE = K.GRE, PRAY = K.PRAY, PRAYIN = K.PRAYIN, CITY = K.CITY, DEG = K.DEG, APPS = K.APPS, AR = K.AR, ic = K.ic, ic2 = K.ic2, grain = K.grain, A = K.A, IMG = K.IMG, OUT = '';
function $(x) { OUT = x; }
var h='<div class="bg"></div><div class="fr"></div><div class="ls"><div class="h">فهرس الشاشة<small>باب التطبيقات</small></div>';
APPS.forEach(function(a,i){h+='<div class="nxi it" data-a="'+A(i)+'"><div class="rd">'+AR[i]+'</div><div class="n">'+a[1]+'</div><div class="s">'+a[2]+'</div></div>';});
h+='</div><div class="sh"></div><div class="sc"><div class="a">'+T+'</div><div class="b">'+DAY+' · '+HIJ+'</div></div><div class="ay">﴿ وَالضُّحَىٰ ۝ وَاللَّيْلِ إِذَا سَجَىٰ ﴾</div><div class="mg">'+CITY+' '+DEG+' · '+PRAY+' '+PRAYIN+'</div>';$(h+grain(.3));
return OUT;
});
})();
