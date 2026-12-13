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

V4.add("v4_05", "النور المعشّق", "نوافذ زجاج معشّق ملوّن بجدار جامع، والمختارة تضوي", {"bg":"#120d08","ink":"#fff","acc":"#e9c97a","dark":1,"font":"'ReemKufi',sans-serif"},
"[data-s=v4_05] .v4w{background:#0c0907;font-family:ReemKufi;color:#efe2c8}\n[data-s=v4_05] .v4w .bg{position:absolute;inset:0;background:url(IMG/b05w.jpg) center/cover;filter:brightness(.45)}\n[data-s=v4_05] .v4w .hd{position:absolute;top:46px;left:0;right:0;text-align:center}\n[data-s=v4_05] .v4w .hd .a{font:400 30px ReemKufi;color:#d9b97a;letter-spacing:2px}\n[data-s=v4_05] .v4w .hd .c{font:300 74px/1 Alexandria;color:#fff;margin-top:6px}\n[data-s=v4_05] .v4w .hd .d{font:400 17px Tajawal;color:#b8a685;margin-top:8px}\n[data-s=v4_05] .v4w .row{position:absolute;left:80px;right:80px;top:250px;display:flex;justify-content:space-between}\n[data-s=v4_05] .v4w .it{display:flex;flex-direction:column;align-items:center}\n[data-s=v4_05] .v4w .wn{width:168px;height:400px;border-radius:84px 84px 4px 4px;background-image:url(IMG/b05.jpg);background-size:340px 400px;box-shadow:inset 0 0 0 7px #1a140e,inset 0 0 0 9px #6b5638,0 0 0 4px #1a140e;position:relative;filter:brightness(.62) saturate(.9)}\n[data-s=v4_05] .v4w .wn:after{content:\"\";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(90deg,transparent 48%,#1a140e 48% 52%,transparent 52%),linear-gradient(0deg,transparent 64%,#1a140e 64% 66%,transparent 66%)}\n[data-s=v4_05] .v4w .it.nxf .wn{filter:brightness(1.15) saturate(1.2);box-shadow:inset 0 0 0 7px #1a140e,inset 0 0 0 9px #e9c97a,0 0 0 4px #1a140e,0 0 80px rgba(120,160,255,.45)}\n[data-s=v4_05] .v4w .gl{width:168px;height:90px;margin-top:-10px;background:radial-gradient(ellipse at 50% 0,rgba(130,170,255,.0),transparent 70%)}\n[data-s=v4_05] .v4w .it.nxf .gl{background:radial-gradient(ellipse at 50% 0,rgba(150,180,255,.45),transparent 70%)}\n[data-s=v4_05] .v4w .st{margin-top:-60px;width:180px;padding:12px 0;text-align:center;background:linear-gradient(#3a3026,#241c14);box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 6px 14px rgba(0,0,0,.6);font:400 22px ReemKufi;color:#d8c8a8;display:flex;flex-direction:column;align-items:center;gap:6px}\n[data-s=v4_05] .v4w .it.nxf .st{color:#fff;background:linear-gradient(#6b5638,#3a2c1a)}\n[data-s=v4_05] .v4w .st i{font-style:normal;font:400 13px Tajawal;color:#9a8a6a}\n[data-s=v4_05] .v4w .ft{position:absolute;bottom:40px;left:80px;right:80px;display:flex;justify-content:space-between;font:400 16px Tajawal;color:#9a8a6a}\n[data-s=v4_05] .v4w .it:not(.nxf) .wn{filter:brightness(.6) hue-rotate(var(--h))}",
function (d, K) {
var T = K.T, DAY = K.DAY, HIJ = K.HIJ, GRE = K.GRE, PRAY = K.PRAY, PRAYIN = K.PRAYIN, CITY = K.CITY, DEG = K.DEG, APPS = K.APPS, AR = K.AR, ic = K.ic, ic2 = K.ic2, grain = K.grain, A = K.A, IMG = K.IMG, OUT = '';
function $(x) { OUT = x; }
var hue=[0,140,40,200,280,90,320];
var h='<div class="bg"></div><div class="hd"><div class="a">النور المعشّق</div><div class="c">'+T+'</div><div class="d">'+DAY+' · '+HIJ+'</div></div><div class="row">';
APPS.forEach(function(a,i){h+='<div class="nxi it" data-a="'+A(i)+'"><div class="wn" style="background-position:'+(-i*24)+'px 0;--h:'+hue[i]+'deg"></div><div class="gl"></div><div class="st">'+ic(a[0],26,null,1.5)+a[1]+'<i>'+a[2]+'</i></div></div>';});
h+='</div><div class="ft"><span>'+CITY+' '+DEG+'</span><span>'+PRAY+' '+PRAYIN+'</span></div>';$(h+grain(.2));
return OUT;
});
})();
