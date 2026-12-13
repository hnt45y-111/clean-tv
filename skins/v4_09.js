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

V4.add("v4_09", "الزجاج الهادئ", "بطاقات زجاج فاتحة: الوقت والطقس والصلاة والتطبيقات بألوانها", {"bg":"#e9e6f5","ink":"#1c2333","acc":"#6b5cff","dark":0,"font":"'Almarai',sans-serif"},
"[data-s=v4_09] .v4w{background:#eef0f7;font-family:Almarai;color:#1c2333}\n[data-s=v4_09] .v4w .bg{position:absolute;inset:0;background:url(IMG/b09.jpg) center/cover}\n[data-s=v4_09] .v4w .g{position:absolute;inset:56px 64px;display:grid;grid-template-columns:1.25fr 1fr 1fr 1fr;grid-template-rows:1fr 1fr 210px;gap:20px}\n[data-s=v4_09] .v4w .c{background:rgba(255,255,255,.6);backdrop-filter:blur(24px);border-radius:30px;border:1px solid rgba(255,255,255,.7);box-shadow:0 10px 30px rgba(40,50,90,.08);padding:26px;position:relative;overflow:hidden}\n[data-s=v4_09] .v4w .k{font:700 14px Almarai;color:#6a7390;letter-spacing:1px}\n[data-s=v4_09] .v4w .clk{grid-row:1/3}\n[data-s=v4_09] .v4w .clk .t{font:300 150px/1 Almarai;margin-top:30px;letter-spacing:-4px}\n[data-s=v4_09] .v4w .clk .d{font:400 22px Almarai;color:#4a5370;margin-top:14px}\n[data-s=v4_09] .v4w .clk .p{position:absolute;bottom:26px;right:26px;left:26px;display:flex;justify-content:space-between;padding-top:18px;border-top:1px solid rgba(28,35,51,.1);font:700 18px Almarai}\n[data-s=v4_09] .v4w .clk .p span{font-weight:400;color:#6a7390}\n[data-s=v4_09] .v4w .wx{grid-column:2/4;padding:0;background:url(IMG/w09.jpg) center/cover;color:#fff}\n[data-s=v4_09] .v4w .wx:after{content:\"\";position:absolute;inset:0;background:linear-gradient(0deg,rgba(0,0,0,.55),transparent 60%)}\n[data-s=v4_09] .v4w .wx div{position:absolute;bottom:22px;right:26px;z-index:2}\n[data-s=v4_09] .v4w .wx b{font:300 72px/1 Almarai;display:block}\n[data-s=v4_09] .v4w .pr .n{font:800 34px Almarai;margin-top:16px}\n[data-s=v4_09] .v4w .pr .s{font:400 17px Almarai;color:#6a7390;margin-top:6px}\n[data-s=v4_09] .v4w .pr .bar{height:8px;border-radius:4px;background:rgba(28,35,51,.08);margin-top:22px}\n[data-s=v4_09] .v4w .pr .bar i{display:block;height:100%;width:72%;border-radius:4px;background:#6b5cff}\n[data-s=v4_09] .v4w .np{grid-column:2/5;display:flex;align-items:center;gap:22px}\n[data-s=v4_09] .v4w .np .art{width:120px;height:120px;border-radius:20px;background:url(IMG/t2.jpg) center/cover;flex:none}\n[data-s=v4_09] .v4w .np .n{font:800 28px Almarai}\n[data-s=v4_09] .v4w .np .s{font:400 17px Almarai;color:#6a7390;margin-top:6px}\n[data-s=v4_09] .v4w .ap{grid-column:1/5;display:flex;justify-content:space-between;align-items:center;padding:0 40px}\n[data-s=v4_09] .v4w .a{display:flex;flex-direction:column;align-items:center;gap:12px;font:700 17px Almarai}\n[data-s=v4_09] .v4w .a i{width:100px;height:100px;border-radius:28px;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 10px 20px rgba(40,50,90,.18)}\n[data-s=v4_09] .v4w .a.nxf i{transform:scale(1.15);box-shadow:0 0 0 4px #fff,0 0 0 7px #6b5cff,0 16px 30px rgba(40,50,90,.3)}\n[data-s=v4_09] .v4w .c.nxi.nxf{box-shadow:0 0 0 4px #6b5cff,0 10px 30px rgba(40,50,90,.2)}",
function (d, K) {
var T = K.T, DAY = K.DAY, HIJ = K.HIJ, GRE = K.GRE, PRAY = K.PRAY, PRAYIN = K.PRAYIN, CITY = K.CITY, DEG = K.DEG, APPS = K.APPS, AR = K.AR, ic = K.ic, ic2 = K.ic2, grain = K.grain, A = K.A, IMG = K.IMG, OUT = '';
function $(x) { OUT = x; }
var col=['linear-gradient(135deg,#ff6a6a,#e0336b)','linear-gradient(135deg,#2fd08a,#0f9a6a)','linear-gradient(135deg,#ff5a5a,#c4161c)','linear-gradient(135deg,#ffb04a,#ff7a1a)','linear-gradient(135deg,#59d36a,#1f8f3a)','linear-gradient(135deg,#4ab0ff,#2a6aff)','linear-gradient(135deg,#a0a8b8,#5a6478)'];
var h='<div class="bg"></div><div class="g"><div class="nxi c clk" data-a="w:pray"><div class="k">الآن</div><div class="t">'+T+'</div><div class="d">'+DAY+'<br>'+HIJ+'<br>'+GRE+'</div><div class="p"><span>'+PRAY+'</span>'+PRAYIN+'</div></div>';
h+='<div class="nxi c wx" data-a="w:wx"><div><b>'+DEG+'</b>'+CITY+' · الطقس الآن</div></div><div class="nxi c pr" data-a="h:resume"><div class="k">تكمل المشاهدة</div><div class="n">آخر ما شاهدته</div><div class="s">ارجع من نفس المكان</div><div class="bar"><i></i></div></div>';
h+='<div class="nxi c np" data-a="w:quran"><div class="art"></div><div><div class="k">القرآن الكريم</div><div class="n">استمع لتلاوة</div><div class="s">١١٤ سورة بأصوات القرّاء</div></div></div>';
h+='<div class="c ap">';APPS.forEach(function(a,i){h+='<div class="nxi a" data-a="'+A(i)+'"><i style="background:'+col[i]+'">'+ic(a[0],46,'#fff',1.7)+'</i>'+a[1]+'</div>';});h+='</div></div>';$(h);
return OUT;
});
})();
