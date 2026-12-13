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
  function kit(d) {
    var acts = ['h:live', 'w:quran', yt(d), 'h:m', 'w:match', 'app:__files', 'h:set'], left = 'بعد ' + B('left');
    return { T: '<bdi dir="ltr">' + B('hh') + ':' + B('mm') + '</bdi>', DAY: B('day'), HIJ: B('hijri'), GRE: B('greg'), PRAY: esc((d.next && d.next.n) || 'الصلاة'), PRAYIN: left, CITY: esc(d.city || ''), DEG: B('temp'),
      APPS: APPS, AR: AR, ic: ic, ic2: ic2, grain: grain, A: function (i) { return acts[i] || 'h:apps'; }, IMG: NX.store.base + 'img/v4/' };
  }
  /* every installed app, one row under the design: the remote's Down key slides it up, Left / Right flip through it, OK opens */
  function strip(d) {
    var a = d.apps || []; if (!a.length) return '';
    return '<div class="v4s"><div class="hd">التطبيقات</div><div class="nx-track"><div class="nx-rail">' + a.map(function (x) {
      return NX.h.F('app:' + x.pkg, 'vap' + (x.isNew ? ' new' : ''), '<div class="ci">' + NX.h.appIcon(x, 38, 1.6) + '</div><span>' + esc(x.label) + '</span>');
    }).join('') + '</div></div></div>';
  }
  var STRIP = '.v4s{position:absolute;left:0;right:0;bottom:0;height:178px;z-index:60;transform:translateY(150px);transition:transform .32s cubic-bezier(.2,.8,.2,1);direction:rtl}' +
    '.v4s.open{transform:none}.v4s::before{content:"";position:absolute;left:0;right:0;bottom:0;top:28px;background:var(--s-bg);border-top:2px solid var(--s-acc);box-shadow:0 -12px 34px rgba(0,0,0,.28);pointer-events:none}' +
    '.v4s .hd{position:absolute;top:0;left:50%;transform:translateX(-50%);height:28px;line-height:28px;padding:0 20px;border-radius:14px 14px 0 0;background:var(--s-acc);color:var(--s-on-acc);font:700 16px var(--s-font),sans-serif;white-space:nowrap}' +
    '.v4s .hd::after{content:" ▲"}.v4s.open .hd::after{content:" ▼"}' +
    '.v4s .nx-track{position:absolute;left:0;right:0;top:36px;height:138px}.v4s .nx-rail{gap:14px;padding:0 70px}' +
    '.v4s .vap{flex:none;position:relative;width:122px;display:flex;flex-direction:column;align-items:center;gap:8px;padding:10px 6px 8px;border-radius:18px;color:var(--s-ink);font:600 17px var(--s-font),sans-serif}' +
    '.v4s .vap .ci{width:70px;height:70px;border-radius:18px;display:flex;align-items:center;justify-content:center;background:rgba(127,127,127,.22);border:1.5px solid var(--s-line)}' +
    '.v4s .vap span{max-width:116px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.v4s .vap.nxf{transform:translateY(-6px) scale(1.07)}.v4s .vap.nxf .ci{background:var(--s-acc);color:var(--s-on-acc);border-color:transparent;box-shadow:0 8px 22px rgba(0,0,0,.35)}' +
    '.v4s .vap img.cust{width:100%;height:100%;object-fit:cover;border-radius:inherit}';
  /* the row opens while one of its apps holds the focus (a watcher on the class, so old TV browsers without :has() work too) */
  function watch() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    var r = document.getElementById('nx'); if (!r || window.__v4w || !window.MutationObserver) return; window.__v4w = 1;
    new MutationObserver(function () { var s = r.querySelector('.v4s'); if (s) s.classList.toggle('open', !!s.querySelector('.nxf')); }).observe(r, { attributes: true, attributeFilter: ['class'], subtree: true });
  }
  return {
    add: function (id, name, desc, c, css, body) {
      watch();
      var S = '[data-s=' + id + '] .v4w';
      NX.css(id, FONTS + S + '{position:absolute;left:0;top:0;width:1600px;height:900px;overflow:hidden;transform:scale(1.2);transform-origin:0 0;-webkit-font-smoothing:antialiased;text-align:right}' +
        S + ' *{box-sizing:border-box;margin:0;padding:0}' + S + ' .nxi{cursor:pointer}' + S + ' .nxi:focus{outline:none}' +
        S + ' .v4on{display:none!important}' + S + ' .v4off{display:inline-block!important}' + S + ' .nxf .v4on{display:inline-block!important}' + S + ' .nxf .v4off{display:none!important}' +
        S + ' .v4c{display:none!important;position:fixed!important}' + S + ' .nxf .v4c{display:block!important}' + S + ' .nxf .v4c.fx{display:flex!important}' +
        css.split('IMG/').join(NX.store.base + 'img/v4/') + STRIP.split('.v4s').join('[data-s=' + id + '] .v4s'));
      var t = {}; t[id] = function (d) { return '<div class="v4w">' + body(d, kit(d)) + '</div>' + strip(d); };
      var v = {}; v[id] = { bg: c.bg, panel: c.panel || c.bg, ink: c.ink, ink2: c.ink2 || c.ink, acc: c.acc, acc2: c.acc2 || c.acc, line: c.line || 'rgba(127,127,127,.3)', font: c.font, head: c.font, r: c.r || '18px', dark: c.dark, photo: '', sf: '' };
      NX.reg({ list: [[id, name, desc, 'v4']], vars: v, T: t });
    }
  };
})();

V4.add("v4_14", "الذكريات", "صور فورية معلّقة بملاقط على حبل، كل صورة تطبيق", {"bg":"#e8dccb","ink":"#2a2420","acc":"#e0533a","dark":0,"font":"'Marhey',sans-serif"},
"[data-s=v4_14] .v4w{background:#e9e1d3;font-family:Marhey;color:#2a2420}\n[data-s=v4_14] .v4w .bg{position:absolute;inset:0;background:url(IMG/b14.jpg) center/cover}\n[data-s=v4_14] .v4w .hd{position:absolute;top:50px;right:80px;font:400 58px Katibeh;color:#3a2e26}\n[data-s=v4_14] .v4w .hd small{display:block;font:400 22px Marhey;color:#7a6a58;margin-top:2px}\n[data-s=v4_14] .v4w .ck{position:absolute;top:44px;left:80px;background:#fffdf6;padding:14px 26px 18px;box-shadow:0 6px 14px rgba(0,0,0,.18);transform:rotate(-3deg);text-align:center}\n[data-s=v4_14] .v4w .ck b{display:block;font:500 64px/1 ElMessiri}\n[data-s=v4_14] .v4w .ck span{font:400 18px Marhey;color:#7a6a58}\n[data-s=v4_14] .v4w .tape{position:absolute;top:-12px;left:50%;width:90px;height:26px;margin-left:-45px;background:rgba(240,220,170,.75);transform:rotate(4deg)}\n[data-s=v4_14] .v4w svg.ln{position:absolute;left:0;top:0}\n[data-s=v4_14] .v4w .p{position:absolute;width:190px;background:#fffdf8;padding:12px 12px 48px;box-shadow:0 10px 20px rgba(0,0,0,.25);transform-origin:50% 0}\n[data-s=v4_14] .v4w .p .im{height:166px;background-size:cover;background-position:center}\n[data-s=v4_14] .v4w .p b{position:absolute;bottom:10px;left:0;right:0;text-align:center;font:400 24px Marhey;color:#2a2420}\n[data-s=v4_14] .v4w .p .cl{position:absolute;top:-22px;left:50%;margin-left:-9px;width:18px;height:46px;border-radius:3px;background:linear-gradient(90deg,#c9a06a,#e2bf8a,#b88a52);box-shadow:0 2px 3px rgba(0,0,0,.3)}\n[data-s=v4_14] .v4w .p .cl:after{content:\"\";position:absolute;left:7px;top:20px;width:4px;height:8px;background:#7a5a30;border-radius:2px}\n[data-s=v4_14] .v4w .p .ic{position:absolute;top:22px;right:22px;width:46px;height:46px;border-radius:50%;background:rgba(255,253,248,.92);display:flex;align-items:center;justify-content:center}\n[data-s=v4_14] .v4w .p.nxf{box-shadow:0 22px 40px rgba(0,0,0,.35),0 0 0 4px #e0533a}\n[data-s=v4_14] .v4w .p{transform:rotate(var(--r))}\n[data-s=v4_14] .v4w .p.nxf{transform:rotate(var(--r)) scale(1.08);z-index:3}",
function (d, K) {
var T = K.T, DAY = K.DAY, HIJ = K.HIJ, GRE = K.GRE, PRAY = K.PRAY, PRAYIN = K.PRAYIN, CITY = K.CITY, DEG = K.DEG, APPS = K.APPS, AR = K.AR, ic = K.ic, ic2 = K.ic2, grain = K.grain, A = K.A, IMG = K.IMG, OUT = '';
function $(x) { OUT = x; }
var X=[1350,1160,970,780,590,400,210],Y=[352,372,384,388,384,372,352],R=[3,-2,2,-1,3,-3,2];
var h='<div class="bg"></div><div class="hd">ذكريات الأسبوع<small>اختر صورة للدخول</small></div><div class="ck"><div class="tape"></div><b>'+T+'</b><span>'+DAY+' · '+PRAY+' '+PRAYIN+'</span></div>';
h+='<svg class="ln" width="1600" height="900"><path d="M60 300 Q800 420 1540 300" stroke="#6b5442" stroke-width="3" fill="none"/></svg>';
APPS.forEach(function(a,i){h+='<div class="nxi p" data-a="'+A(i)+'" style="left:'+(X[i]-95)+'px;top:'+Y[i]+'px;--r:'+R[i]+'deg"><div class="cl"></div><div class="im" style="background-image:url('+IMG+'p'+(i+1)+'.jpg)"></div><div class="ic">'+ic(a[0],26,'#2a2420',2)+'</div><b>'+a[1]+'</b></div>';});
$(h+grain(.15));
return OUT;
});
})();
