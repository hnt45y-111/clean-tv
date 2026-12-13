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

V4.add("v4_13", "غرفة القيادة", "شاشة تحكم مستقبلية بإطارات وأرقام حية والتطبيقات سداسيات", {"bg":"#02080c","ink":"#e8fdff","acc":"#4ef0ff","dark":1,"font":"'PlexArabic',sans-serif"},
"[data-s=v4_13] .v4w{background:#020a10;font-family:PlexArabic;color:#bdf6ff}\n[data-s=v4_13] .v4w .bg{position:absolute;inset:0;background:url(IMG/b13.jpg) center/cover;filter:brightness(.5) hue-rotate(-10deg)}\n[data-s=v4_13] .v4w .sc{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 2px,transparent 2px 4px),radial-gradient(ellipse at center,transparent 40%,rgba(0,0,0,.7))}\n[data-s=v4_13] .v4w .cr{position:absolute;width:60px;height:60px;border:2px solid #4ef0ff}\n[data-s=v4_13] .v4w .k{font:500 13px PlexMono;letter-spacing:3px;color:#4ef0ff}\n[data-s=v4_13] .v4w .tl{position:absolute;top:50px;right:60px}\n[data-s=v4_13] .v4w .tl .v{font:500 70px/1 Changa;color:#e8fdff;text-shadow:0 0 14px rgba(78,240,255,.7)}\n[data-s=v4_13] .v4w .tr{position:absolute;top:50px;left:60px;text-align:left}\n[data-s=v4_13] .v4w .tr .v{font:500 30px PlexArabic;color:#e8fdff}\n[data-s=v4_13] .v4w .mid{position:absolute;top:190px;left:50%;transform:translateX(-50%);width:440px;height:440px;border-radius:50%;border:1px solid rgba(78,240,255,.4);display:flex;align-items:center;justify-content:center}\n[data-s=v4_13] .v4w .mid:before{content:\"\";position:absolute;inset:30px;border-radius:50%;border:2px dashed rgba(78,240,255,.35)}\n[data-s=v4_13] .v4w .mid:after{content:\"\";position:absolute;inset:-14px;border-radius:50%;border:3px solid transparent;border-top-color:#4ef0ff;border-right-color:#4ef0ff;transform:rotate(-20deg)}\n[data-s=v4_13] .v4w .mid .c{text-align:center}\n[data-s=v4_13] .v4w .mid .c b{display:block;font:600 52px PlexArabic;color:#fff;text-shadow:0 0 18px #4ef0ff}\n[data-s=v4_13] .v4w .mid .c span{font:500 14px PlexMono;letter-spacing:4px;color:#4ef0ff}\n[data-s=v4_13] .v4w .rw{position:absolute;bottom:50px;left:70px;right:70px;display:flex;justify-content:space-between}\n[data-s=v4_13] .v4w .hx{width:150px;text-align:center}\n[data-s=v4_13] .v4w .hx i{display:flex;width:130px;height:150px;margin:0 auto;align-items:center;justify-content:center;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);background:rgba(78,240,255,.55)}\n[data-s=v4_13] .v4w .hx i u{display:flex;width:124px;height:144px;align-items:center;justify-content:center;clip-path:inherit;background:rgba(2,20,30,.88)}\n[data-s=v4_13] .v4w .hx b{display:block;font:600 19px PlexArabic;margin-top:10px}\n[data-s=v4_13] .v4w .hx.nxf i{background:#4ef0ff;filter:drop-shadow(0 0 16px #4ef0ff)}\n[data-s=v4_13] .v4w .hx.nxf i u{background:rgba(20,90,110,.85)}\n[data-s=v4_13] .v4w .hx.nxf b{color:#fff}\n[data-s=v4_13] .v4w .side{position:absolute;top:240px;width:250px}\n[data-s=v4_13] .v4w .side .r{display:flex;justify-content:space-between;font:500 15px PlexMono;border-bottom:1px solid rgba(78,240,255,.2);padding:9px 0}\n[data-s=v4_13] .v4w .side .r span{color:#4ef0ff}",
function (d, K) {
var T = K.T, DAY = K.DAY, HIJ = K.HIJ, GRE = K.GRE, PRAY = K.PRAY, PRAYIN = K.PRAYIN, CITY = K.CITY, DEG = K.DEG, APPS = K.APPS, AR = K.AR, ic = K.ic, ic2 = K.ic2, grain = K.grain, A = K.A, IMG = K.IMG, OUT = '';
function $(x) { OUT = x; }
var h='<div class="bg"></div><div class="sc"></div>';
[[30,30,'border-width:2px 0 0 2px;right:30px;left:auto'],[30,30,'border-width:2px 2px 0 0;left:30px'],[0,0,'border-width:0 0 2px 2px;bottom:30px;right:30px'],[0,0,'border-width:0 2px 2px 0;bottom:30px;left:30px']].forEach(function(c,i){h+='<div class="cr" style="'+(i<2?'top:30px;':'')+c[2]+'"></div>';});
h+='<div class="tl"><div class="k">SYS.TIME // الوقت</div><div class="v">'+T+'</div></div><div class="tr"><div class="k">LOC // '+CITY+'</div><div class="v">'+DEG+' · '+DAY+'</div></div>';

h+='<div class="side" style="right:80px"><div class="k">STATUS</div><div class="r">اليوم<span>'+DAY+'</span></div><div class="r">المدينة<span>'+CITY+'</span></div><div class="r">الجو<span>'+DEG+'</span></div></div>';
h+='<div class="side" style="left:80px"><div class="k">NEXT EVENT</div><div class="r">'+PRAY+'<span>'+PRAYIN+'</span></div><div class="r">'+HIJ+'<span>هجري</span></div><div class="r">'+GRE+'<span>ميلادي</span></div></div><div class="rw">';
APPS.forEach(function(a,i){var on=i==0;h+='<div class="nxi hx" data-a="'+A(i)+'"><i><u>'+ic2(a[0],50,'#fff','#4ef0ff',1.6)+'</u></i><b>'+a[1]+'</b><div class="mid v4c"><div class="c"><span>FOCUS · '+AR[i]+'/٧</span><b>'+a[1]+'</b><span>'+a[2]+'</span></div></div></div>';});
$(h+'</div>');
return OUT;
});
})();
