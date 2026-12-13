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

V4.add("v4_01", "المتحف", "قاعة متحف: كل تطبيق لوحة بإطار ذهبي تحت ضوء السقف", {"bg":"#d9cdb8","ink":"#2b2218","acc":"#a8782c","dark":0,"font":"'ElMessiri',sans-serif"},
"[data-s=v4_01] .v4w{background:#d9cdb8;font-family:ElMessiri;color:#2b2218}\n[data-s=v4_01] .v4w .bg{position:absolute;inset:0;background:url(IMG/b01.jpg) center/cover}\n[data-s=v4_01] .v4w .hd{position:absolute;top:50px;right:80px;left:80px;display:flex;justify-content:space-between;align-items:flex-start;z-index:5}\n[data-s=v4_01] .v4w .hd .a{font:600 15px Tajawal;letter-spacing:4px;color:#4a3c2a}\n[data-s=v4_01] .v4w .hd .b{font:700 50px ElMessiri;color:#1e1810;margin-top:4px}\n[data-s=v4_01] .v4w .hd .c{text-align:left;font:400 66px/1 Alexandria;color:#1e1810}\n[data-s=v4_01] .v4w .hd .c small{display:block;font:400 16px Tajawal;color:#6b5a44;margin-top:8px}\n[data-s=v4_01] .v4w .row{position:absolute;top:300px;left:90px;right:90px;display:flex;justify-content:space-between;align-items:flex-start}\n[data-s=v4_01] .v4w .it{display:flex;flex-direction:column;align-items:center;position:relative}\n[data-s=v4_01] .v4w .sp{position:absolute;top:-300px;width:260px;height:560px;background:radial-gradient(ellipse at 50% 0%,rgba(255,236,200,.55),rgba(255,236,200,0) 65%);pointer-events:none}\n[data-s=v4_01] .v4w .fr{width:164px;height:210px;padding:13px;background:linear-gradient(135deg,#f3d58a,#a8782c 30%,#f7e2a6 50%,#8a5d1c 75%,#d9b062);box-shadow:0 22px 30px rgba(40,25,10,.38),inset 0 0 0 2px rgba(80,50,10,.5)}\n[data-s=v4_01] .v4w .mt{width:100%;height:100%;background:#f4efe4;padding:16px;box-shadow:inset 0 2px 6px rgba(0,0,0,.25)}\n[data-s=v4_01] .v4w .pt{width:100%;height:100%;background:radial-gradient(circle at 50% 40%,#2f3d52,#141c28);display:flex;align-items:center;justify-content:center;color:#e9c977}\n[data-s=v4_01] .v4w .pl{margin-top:26px;background:linear-gradient(#d9b062,#a8782c);padding:6px 16px;border-radius:2px;font:600 16px Tajawal;color:#2b1d0a;box-shadow:0 2px 4px rgba(0,0,0,.25)}\n[data-s=v4_01] .v4w .it.nxf .fr{transform:scale(1.14);box-shadow:0 30px 40px rgba(40,25,10,.45),0 0 0 3px #fff7e0}\n[data-s=v4_01] .v4w .it.nxf .pl{background:#2b2218;color:#f3d58a;transform:translateY(12px)}\n[data-s=v4_01] .v4w .it.nxf .sp{background:radial-gradient(ellipse at 50% 0%,rgba(255,240,210,.85),rgba(255,236,200,0) 68%)}\n[data-s=v4_01] .v4w .cap{position:absolute;bottom:60px;left:0;right:0;text-align:center}\n[data-s=v4_01] .v4w .cap .n{font:600 40px ElMessiri}\n[data-s=v4_01] .v4w .cap .s{font:400 18px Tajawal;color:#6b5a44;margin-top:2px}",
function (d, K) {
var T = K.T, DAY = K.DAY, HIJ = K.HIJ, GRE = K.GRE, PRAY = K.PRAY, PRAYIN = K.PRAYIN, CITY = K.CITY, DEG = K.DEG, APPS = K.APPS, AR = K.AR, ic = K.ic, ic2 = K.ic2, grain = K.grain, A = K.A, IMG = K.IMG, OUT = '';
function $(x) { OUT = x; }
var h='<div class="bg"></div><div class="hd"><div><div class="a">متحف الشاشة · القاعة الأولى</div><div class="b">مقتنيات اليوم</div></div><div class="c">'+T+'<small>'+DAY+' · '+HIJ+' · '+CITY+' '+DEG+'</small></div></div><div class="row">';
APPS.forEach(function(a,i){h+='<div class="nxi it" data-a="'+A(i)+'"><div class="sp"></div><div class="fr"><div class="mt"><div class="pt">'+ic(a[0],54,null,1.3)+'</div></div></div><div class="pl">'+a[1]+'</div><div class="cap v4c"><div class="n">'+a[1]+' · '+a[2]+'</div><div class="s">'+PRAY+' '+PRAYIN+' · اضغط موافق للدخول</div></div></div>';});
h+='</div>';$(h+grain(.15));
return OUT;
});
})();
