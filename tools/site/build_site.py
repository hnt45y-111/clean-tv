#!/usr/bin/env python3
"""Writes index.html (the download site). Release tags come from the command line:  build_site.py build-N studio-N auto-N remote-N mobile-N tawasul-N"""
import sys
b, s, a, r, mo, tw = (sys.argv[1:7] + ['build-0', 'studio-0', 'auto-0', 'remote-0', 'mobile-0', 'tawasul-0'])[:6]
BASE = 'https://github.com/hnt45y-111/clean-tv/releases/download/'
L = dict(tv=BASE + b + '/app-debug.apk', studio=BASE + s + '/moamal-studio.apk', auto=BASE + a + '/msm-auto.apk', remote=BASE + r + '/hawai-remote.apk', mobile=BASE + mo + '/qanawati-mobile.apk', tawasul=BASE + tw + '/tawasul.apk')
MK = open('tools/brand/mark_cls.txt').read()
def mark(cls='mk', extra=''): return '<svg class="%s" viewBox="0 0 100 100" aria-hidden="true"%s>%s</svg>' % (cls, extra, MK)
DL = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>'
CK = '<svg class="ic" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
def li(items): return '<ul>' + ''.join('<li>%s%s</li>' % (CK, t) for t in items) + '</ul>'
VER = 'v17.0'
APPS = [
 dict(id='tv', tag='للتلفزيون والبوكس والسيارة', name='واجهة مدير الشاشات', img='tv-home.jpg', alt='الواجهة على التلفزيون', link=L['tv'], tagv=b, btn='تحميل الواجهة',
      text='واجهة كاملة بهوية واحدة: ساعة وتاريخ هجري وميلادي، تطبيقاتك ببلاطات واضحة، وكل شي يتحرك بالريموت.',
      feats=['واجهات على طراز الشركات: سامسونگ، إل جي، هايسنس، گوگل TV، فاير TV، روكو، شاومي', 'شريط المباريات المباشرة بالعربي، وتختار الفرق اللي تظهر', 'مواقيت الأذان والمناسبات ومربع آية وحديث', 'خلفيات يومية وشاشة توقف وأخبار', 'وضع الأطفال وقفل التطبيقات', 'واجهة سيارة بـ 14 تصميم وشاشة توقف قابلة للتعديل']),
 dict(id='live', tag='جزء من الواجهة', name='قنواتي', img='tv-channels.jpg', alt='قنواتي: القنوات المجانية', link=L['tv'], tagv=b, btn='تحميل الواجهة (فيها قنواتي)',
      text='بث مباشر مجاني بدون اشتراك: أكثر من 190 قناة من بثها الرسمي، بشعارات وأقسام، وتضيف قنواتك أنت.',
      feats=['أخبار: الجزيرة، العربية، الحدث، سكاي نيوز عربية، الشرق، فرانس 24، DW', 'باقة MBC المجانية، وأفلام ومسلسلات، ووثائقية، و12 قناة أطفال', 'باقة قنوات كربلاء: الإمام الحسين (ع)، العباسية، بيت العباس، كربلاء الوثائقية', 'رياضة: العراقية الرياضية، الكويت، عُمان، البحرين، وقنوات كل بلد', 'قنواتي الخاصة: ضيف قنواتك المرخّصة (قائمة M3U أو رابط يوتيوب) وتصير باقة', 'لوحة معلومات بشعار القناة ودقتها، وتبديل القناة بأسهم الريموت']),
 dict(id='studio', tag='للموبايل', name='مدير الشاشة', img='studio-design.jpg', alt='تطبيق مدير الشاشة', phone=True, link=L['studio'], tagv=s, btn='تحميل التطبيق',
      text='التطبيق الرئيسي: تنظّف الشاشة، وتصمم واجهتها وتشوف التعديل قدامك، وتصدّره بضغطة.',
      feats=['معاينة حية لكل تعديل قبل التصدير', 'واجهات حسب الشركة: شريط سامسونگ، إل جي وغيرها يتغيّر معها بالكامل', 'عرض شاشة الموبايل على التلفزيون بسرعة عالية', 'تنظيف وتسريع الشاشة، والربط بالواي فاي أو الكيبل', 'تصاميم سيارة جاهزة تعدّل بيها كل شي', 'تعديل شاشة التوقف، والساعة، والمناسبات، والمباريات']),
 dict(id='auto', tag='لأندرويد أوتو', name='مدير الشاشات أوتو', img='auto-phone.jpg', alt='مدير الشاشات أوتو', phone=True, link=L['auto'], tagv=a, btn='تحميل أوتو',
      text='لسيارتك إذا شاشتها تدعم أندرويد أوتو: واجهة خاصة بيك تطلع على الشاشة وتصممها من موبايلك.',
      feats=['قوالب جاهزة بالهوية الجديدة وغيرها', 'تترتب حسب شكل شاشة السيارة: عريضة أو عادية أو طولية', 'موسيقى وسرعة وطقس واختصارات للتطبيقات', 'اشتراك مرة وحدة مدى الحياة']),
 dict(id='mobile', tag='للموبايل · جديد', name='قنواتي موبايل', img='mobile-main.jpg', more=['mobile-vod.jpg', 'mobile-lock.jpg'], alt='قنواتي موبايل', phone=True, link=L['mobile'], tagv=mo, btn='تحميل قنواتي موبايل',
      text='قنواتي والأفلام والمسلسلات بموبايلك، بنفس هوية قنواتي على التلفزيون: أسود وأحمر وكبسولات. تفعّله مرة وحدة بكود من مدير الشاشة.',
      feats=['يفتح بكود تفعيل مرة وحدة (مدى الحياة ومربوط بموبايلك): تدز رمز جهازك لمدير الشاشة ويرجّعلك الكود', 'قنوات مجانية رسمية بأقسامها وشعاراتها، وتضيف قنواتك من حساب IPTV أو قائمة M3U', 'أفلام ومسلسلات من حسابك أو قائمتك بغلافات وتصنيفات وبحث', 'الربط الذكي: تلصق رابط المزوّد والتطبيق يتعرف على نوعه ويضيفه', 'مفضلة وآخر مشاهدة، وإكمال الفيلم من حيث وقفت', 'وضع الهدوء الليلي: الصوت ينزل والترجمة تكبر بعد ساعتك', 'ترحيب باسمك بحركة عند كل فتح']),
 dict(id='tawasul', tag='للموبايل والشاشة · جديد', name='تواصل', img='tawasul-main.jpg', more=['tawasul-home.jpg'], alt='تطبيق تواصل', phone=True, link=L['tawasul'], tagv=tw, btn='تحميل تواصل',
      text='رسائل وصور وملفات ورسائل صوتية بين موبايلك وشاشتك وأهلك. ملف شخصي بصورتك، ردود، علامات قراءة، وتثبيت ملاحظة على الشاشة. وتختار مدة الحذف لكل محادثة.',
      feats=['تضيف أي شخص أو شاشة برمزه، وتراسله من أي شبكة', 'على الشاشة: الرسالة تنفتح مباشرة، وتردّ بالكيبورد أو بالكلام أو برسالة صوتية', 'صور وملفات يفتحها اللي يستلمها بضغطة', 'تثبّت ملاحظة على شاشة أهلك وتلغيها من موبايلك متى تريد', 'تختار لكل محادثة: الحذف بعد ٢٤ ساعة أو أسبوع أو شهر أو بدون حذف', 'ملفك الشخصي: صورة واسم وحالة، وتتحكم بمن يشوف آخر ظهور وعلامة القراءة', 'إضافة الأشخاص بـQR، ونسخة احتياطية لحسابك لتنقله لموبايل جديد']),
 dict(id='remote', tag='ريموت التحكم · جديد', name='هوائي', img='remote-main.jpg', alt='تطبيق هوائي', phone=True, link=L['remote'], tagv=r, btn='تحميل هوائي',
      text='ريموت كامل بموبايلك: يلگى التلفزيون وحده، ويتحكم بكل شي بدون ما تدور الريموت.',
      feats=['لوحة لمس وأسهم وOK ورجوع والرئيسية', 'الصوت والكتم والتشغيل والإعدادات والتالي والسابق', 'فتح أي تطبيق وكتابة النص والبحث', 'تشغيل قنواتي وشريط النتائج من الموبايل', 'تغيير الثيم والخلفيات وإرسال صورك', 'القرآن والأذان والتنبيهات ووضع الأطفال']),
]
HIGH = [('شاشة واحدة، هوية واحدة', 'التلفزيون والموبايل والسيارة بنفس الألوان والخطوط والزوايا.'), ('قنوات مجانية بالعربي', 'قنواتي: أخبار ورياضة وقنوات كل بلد، بدون اشتراك.'), ('مباريات مباشرة', 'شريط عربي يمر بنتائج المباريات، وتختار الفرق اللي تتابعها.'),
        ('معاينة فورية', 'كل تعديل تسويه يبين قدامك قبل ما تصدّره.'), ('ريموت بموبايلك', 'هوائي يتحكم بكل شي، حتى الصوت وفتح القنوات.'), ('عرض الشاشة بسرعة', 'ابعث شاشة موبايلك للتلفزيون بصورة سلسة بدون تأخير.')]

# ---------------------------------------------------------------- page pieces
ARR = '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'
ARR_R = '<svg class="ic" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>'
def feats(items): return '<ul class="feat">' + ''.join('<li>%s<span>%s</span></li>' % (CK, t) for t in items) + '</ul>'
def phone(img, alt, big=False): return '<figure class="ph%s"><img src="img/%s" alt="%s" loading="lazy"></figure>' % (' big zoom' if big else '', img, alt)
def carousel(slides, cls=''):
    return ('<div class="cw %s"><div class="car" tabindex="0">%s</div><div class="cc"><div class="dots"></div><div class="arr"><button class="pv" aria-label="السابق">%s</button><button class="nx" aria-label="التالي">%s</button></div></div></div>') % (cls, ''.join(slides), ARR_R, ARR)
def tile(x, i):
    theme = 's1' if i % 2 == 0 else 's2'
    imgs = [x['img']] + x.get('more', [])
    if x.get('phone'):
        media = carousel([phone(m, x['alt']) for m in imgs], 'phones') if len(imgs) > 1 else '<div class="one">%s</div>' % phone(x['img'], x['alt'], True)
    else:
        media = '<div class="frame zoom"><img src="img/%s" alt="%s" loading="lazy"></div>' % (x['img'], x['alt'])
    return ('<section class="tile %s" id="%s"><div class="wrap"><div class="rv"><span class="eb">%s</span><h2>%s</h2><p class="lead">%s</p>'
            '<div class="cta"><a class="btn" href="%s" target="_blank" rel="noopener">%s %s</a><button class="lnk tg" aria-expanded="false">الميزات <b>+</b></button></div>'
            '<div class="ver" dir="ltr">%s · %s</div><div class="fw"><div class="fi">%s</div></div></div></div>%s</section>') % (
        theme, x['id'], x['tag'], x['name'], x['text'], x['link'], DL, x['btn'], VER, x['tagv'], feats(x['feats']), '<div class="rv wrap mw">%s</div>' % media)
def hl_cards(): return [('<article class="card"><i>%02d</i><h3>%s</h3><p>%s</p></article>' % (n + 1, a, b)) for n, (a, b) in enumerate(HIGH)]
def dl_rows():
    out = ''
    for x in APPS:
        if x['id'] == 'live': continue
        out += ('<a class="dr" href="%s" target="_blank" rel="noopener"><span class="dn"><b>%s</b><small>%s</small></span><span class="dv" dir="ltr">%s · %s</span><span class="btn sm">%s تحميل</span></a>') % (x['link'], x['name'], x['tag'], VER, x['tagv'], DL)
    return out

CSS = r'''
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
/* two looks only: white (like Apple) and black */
:root{--bg:#fff;--bg2:#f5f5f7;--tx:#1d1d1f;--mu:#6e6e73;--ac:#0071e3;--onac:#fff;--lk:#0066cc;--ln:rgba(0,0,0,.14);--sf:#fff;--nav:rgba(255,255,255,.74);--sh:rgba(0,0,0,.18);--g:rgba(0,113,227,.12);--r1:28px;--r2:18px;--r3:12px}
:root[data-theme=dark]{--bg:#000;--bg2:#1d1d1f;--tx:#f5f5f7;--mu:#a1a1a6;--ac:#0a84ff;--onac:#fff;--lk:#2997ff;--ln:rgba(255,255,255,.18);--sf:#2a2a2d;--nav:rgba(0,0,0,.72);--sh:rgba(0,0,0,.55);--g:rgba(41,151,255,.2)}
body{background:var(--bg);color:var(--tx);font:400 19px/1.65 'IBM Plex Sans Arabic','Tajawal',-apple-system,system-ui,sans-serif;direction:rtl;overflow-x:hidden;transition:background-color .45s,color .45s}
h1,h2,h3,b{font-family:'IBM Plex Sans Arabic','Tajawal',-apple-system,sans-serif}
h1,h2,h3{font-weight:700;line-height:1.15}
a{color:inherit;text-decoration:none}button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
.wrap{max-width:1080px;margin:0 auto;padding:0 22px}.mw{max-width:1180px;padding:0}
.ic{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.s1{background:var(--bg)}.s2{background:var(--bg2)}
.s1,.s2{color:var(--tx);--m:var(--mu);--bd:var(--ln)}
.s1{--sf:var(--bg2)}.s2{--sf:var(--bg)}
:root[data-theme=dark] .s1{--sf:#1d1d1f}:root[data-theme=dark] .s2{--sf:#2a2a2d}
/* nav */
.nav{position:sticky;top:0;z-index:60;height:52px;background:var(--nav);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid var(--ln);color:var(--tx);transition:background-color .45s}
.nav .wrap{height:100%;display:flex;align-items:center;gap:6px;max-width:1180px}
.brand{display:flex;align-items:center;gap:10px;margin-inline-end:auto}.brand .mk{width:30px;height:30px}.brand b{font-size:17px}
.mk .mf{fill:var(--tx)}.mk .ms{stroke:var(--tx)}.mk .mscr{fill:var(--bg)}.mk .mdot{fill:var(--ac)}
.nav a.l{font-size:14px;padding:0 12px;opacity:.72;transition:opacity .2s}.nav a.l:hover,.nav a.l.on{opacity:1}
.tm{display:flex;padding:3px;border-radius:99px;background:rgba(128,128,128,.2);margin-inline-start:8px}
.tm button{height:28px;padding:0 14px;border-radius:99px;font-size:13.5px;font-weight:600;opacity:.7;transition:background .25s,opacity .25s,color .25s}
.tm button.on{background:var(--tx);color:var(--bg);opacity:1}
@media(max-width:760px){.nav a.l{display:none}}
/* buttons and links */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 26px;border-radius:99px;font-weight:600;font-size:17px;background:var(--ac);color:var(--onac);transition:transform .2s,filter .2s}
.btn:hover{filter:brightness(1.12)}.btn:active{transform:scale(.95)}.btn.sm{min-height:36px;padding:0 18px;font-size:15px}
.lnk{color:var(--lk);font-weight:600;font-size:18px;display:inline-flex;align-items:center;gap:6px}.lnk:hover{text-decoration:underline}
.lnk b{display:inline-block;transition:transform .3s;font-size:22px;line-height:1}.lnk.open b{transform:rotate(45deg)}
.cta{display:flex;flex-wrap:wrap;gap:12px 26px;align-items:center;justify-content:center;margin-top:26px}
/* hero */
.hero{padding:76px 0 0;text-align:center;overflow:hidden;background:radial-gradient(60% 40% at 50% 0%,var(--g),transparent 70%),var(--bg)}
.eb{display:block;font-size:16px;font-weight:600;color:var(--m,var(--mu));margin-bottom:10px}
h1{font-size:clamp(46px,9vw,92px);letter-spacing:-.01em}
h1 em{font-style:normal;background:linear-gradient(90deg,#0071e3,#8e5cf7);-webkit-background-clip:text;background-clip:text;color:transparent}
:root[data-theme=dark] h1 em{background-image:linear-gradient(90deg,#2997ff,#bf5af2)}
h2{font-size:clamp(36px,6vw,64px)}
.lead{font-size:clamp(19px,2.4vw,25px);color:var(--m,var(--mu));max-width:700px;margin:16px auto 0;line-height:1.6}
.hero .frame{margin-top:54px}
.frame{max-width:1000px;margin:44px auto 0;border-radius:var(--r1);overflow:hidden;box-shadow:0 40px 100px var(--sh);background:#000}.frame img{display:block;width:100%;height:auto}
.zoom{transform:scale(var(--s,1));transform-origin:50% 100%;will-change:transform}
/* sections */
.tile{padding:96px 0 0;text-align:center;overflow:hidden}.tile .mw{padding-bottom:0}
.tile .ver{font:500 14px 'IBM Plex Mono',ui-monospace,monospace;color:var(--m);margin-top:14px}
.fw{display:grid;grid-template-rows:0fr;transition:grid-template-rows .5s cubic-bezier(.2,.8,.2,1)}.fw.open{grid-template-rows:1fr}.fi{overflow:hidden;min-height:0}
.feat{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin:26px auto 4px;max-width:960px;text-align:start}
.feat li{display:flex;gap:12px;align-items:flex-start;padding:16px 18px;background:var(--sf);border:1px solid var(--bd);border-radius:var(--r2);font-size:16.5px;line-height:1.6;opacity:0;transform:translateY(14px);transition:opacity .45s,transform .45s}
.fw.open .feat li{opacity:1;transform:none}.fw.open .feat li:nth-child(2){transition-delay:.05s}.fw.open .feat li:nth-child(3){transition-delay:.1s}.fw.open .feat li:nth-child(4){transition-delay:.15s}.fw.open .feat li:nth-child(5){transition-delay:.2s}.fw.open .feat li:nth-child(n+6){transition-delay:.25s}
.feat .ic{color:var(--lk);margin-top:4px}
.tile>.mw{margin-top:40px}.tile .one{display:flex;justify-content:center}
.ph{width:min(64vw,262px);border-radius:38px;border:9px solid #19191b;overflow:hidden;background:#000;box-shadow:0 30px 70px var(--sh);margin:0}.ph img{display:block;width:100%;height:auto}.ph.big{width:min(72vw,310px)}
/* carousels */
.cw{position:relative}.car{display:flex;gap:18px;overflow-x:auto;scroll-snap-type:x mandatory;padding:8px 22px 26px;scrollbar-width:none;-webkit-overflow-scrolling:touch;outline:none;overscroll-behavior-x:contain}.car::-webkit-scrollbar{display:none}.car>*{flex:0 0 auto;scroll-snap-align:center}
.cw.phones .car{justify-content:safe center}
.cc{display:flex;align-items:center;justify-content:center;gap:22px;margin-top:6px}
.dots{display:flex;gap:9px}.dots i{width:9px;height:9px;border-radius:50%;background:currentColor;opacity:.28;transition:opacity .25s,transform .25s,width .25s;cursor:pointer;display:block}.dots i.on{opacity:.9;width:26px;border-radius:9px}
.arr{display:flex;gap:10px}.arr button{width:40px;height:40px;border-radius:50%;background:rgba(128,128,128,.24);display:grid;place-items:center;transition:background .2s,transform .2s}.arr button:hover{background:rgba(128,128,128,.4)}.arr button:active{transform:scale(.9)}
/* highlights */
.hls{padding:90px 0 80px}
.hls .sh{text-align:start;max-width:1180px;margin:0 auto 28px;padding:0 22px}.hls .sh h2{font-size:clamp(32px,5vw,52px)}
.card{width:min(78vw,380px);height:420px;padding:34px 30px;border-radius:var(--r1);background:var(--sf);display:flex;flex-direction:column;justify-content:flex-end;text-align:start;border:1px solid var(--bd);transition:transform .35s cubic-bezier(.2,.8,.2,1),box-shadow .35s;position:relative;overflow:hidden}
.card::before{content:"";position:absolute;top:0;right:0;left:0;height:60%;background:radial-gradient(90% 90% at 80% 0%,var(--ac),transparent 70%);opacity:.14;pointer-events:none}
.card:hover{transform:translateY(-8px) scale(1.015);box-shadow:0 26px 60px var(--sh)}
.card i{position:absolute;top:26px;inset-inline-start:30px;font:700 15px 'IBM Plex Mono',monospace;font-style:normal;color:var(--lk);opacity:.9}
.card h3{font-size:30px;margin-bottom:10px}.card p{font-size:18px;color:var(--m)}
/* steps */
.steps{padding:96px 0;text-align:center}.st{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:44px;text-align:start}
.st>div{padding:30px 26px;border-radius:var(--r1);background:var(--sf);border:1px solid var(--bd)}
.st .n{font:700 64px/1 'IBM Plex Sans Arabic',sans-serif;color:var(--lk);margin-bottom:10px}.st h3{font-size:24px;margin-bottom:6px}.st p{font-size:17px;color:var(--m)}
@media(max-width:820px){.st{grid-template-columns:1fr}}
/* downloads */
.dls{padding:96px 0 90px;text-align:center}.dlist{max-width:820px;margin:40px auto 0;display:grid;gap:10px;text-align:start}
.dr{display:flex;align-items:center;gap:16px;padding:14px 20px;border-radius:var(--r2);background:var(--sf);border:1px solid var(--bd);transition:transform .2s,border-color .2s}.dr:hover{transform:translateY(-3px);border-color:var(--lk)}
.dn{flex:1;min-width:0}.dn b{display:block;font-size:19px}.dn small{color:var(--m);font-size:14px}.dv{font:500 13px 'IBM Plex Mono',monospace;color:var(--m)}
@media(max-width:560px){.dv{display:none}}
.note{max-width:760px;margin:26px auto 0;font-size:15px;color:var(--m)}.note a{color:var(--lk);text-decoration:underline}
/* footer */
.ft{padding:56px 0 40px;text-align:center}.socs{display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin:22px 0}.soc{display:flex;flex-direction:column;padding:12px 26px;border-radius:var(--r2);border:1px solid var(--bd);min-width:190px;background:var(--sf);transition:transform .2s,border-color .2s}.soc:hover{transform:translateY(-3px);border-color:var(--lk)}.soc small{color:var(--lk);font-family:'IBM Plex Mono',monospace}
.copy{font-size:14px;color:var(--m)}
/* motion */
.rv{opacity:0;transform:translateY(34px);transition:opacity .8s cubic-bezier(.2,.8,.2,1),transform .8s cubic-bezier(.2,.8,.2,1)}.rv.in{opacity:1;transform:none}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important;scroll-behavior:auto!important}.rv{opacity:1;transform:none}.zoom{transform:none}}
'''
JS = r'''
(function () {
  var d = document, $ = function (s, e) { return (e || d).querySelector(s); }, $$ = function (s, e) { return [].slice.call((e || d).querySelectorAll(s)); };
  /* the two looks: white or black (remembered) */
  var root = d.documentElement, meta = $('meta[name=theme-color]');
  function setTheme(t, save) {
    if (t === 'dark') root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    $$('.tm button').forEach(function (b) { var on = b.getAttribute('data-t') === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    if (meta) meta.setAttribute('content', t === 'dark' ? '#000000' : '#ffffff');
    if (save) { try { localStorage.setItem('theme', t); } catch (e) {} }
  }
  $$('.tm button').forEach(function (b) { b.onclick = function () { setTheme(b.getAttribute('data-t'), true); }; });
  var saved = null; try { saved = localStorage.getItem('theme'); } catch (e) {}
  setTheme(saved === 'dark' ? 'dark' : 'light', false);
  /* reveal on scroll */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .12, rootMargin: '0px 0px -6% 0px' }) : null;
  $$('.rv').forEach(function (e) { if (io) io.observe(e); else e.classList.add('in'); });
  /* big pictures grow while they come into view */
  var zs = $$('.zoom'), raf = 0;
  function tick() { raf = 0; var h = innerHeight; zs.forEach(function (e) { var r = e.getBoundingClientRect(), p = Math.min(1, Math.max(0, (h - r.top) / (h * .8))); e.style.setProperty('--s', (.86 + .14 * p).toFixed(3)); }); }
  addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true }); addEventListener('resize', tick); tick();
  /* feature panels */
  $$('.tg').forEach(function (b) { b.onclick = function () { var w = $('.fw', b.closest('.tile')), o = !w.classList.contains('open'); w.classList.toggle('open', o); b.classList.toggle('open', o); b.setAttribute('aria-expanded', o); }; });
  /* carousels: arrows, dots, keyboard */
  $$('.cw').forEach(function (cw) {
    var car = $('.car', cw), kids = $$('.car > *', cw), dots = $('.dots', cw), rtl = getComputedStyle(car).direction === 'rtl';
    kids.forEach(function (k, i) { var x = d.createElement('i'); x.onclick = function () { go(i); }; dots.appendChild(x); });
    function step() { return kids.length > 1 ? Math.abs(kids[1].offsetLeft - kids[0].offsetLeft) || kids[0].offsetWidth + 18 : kids[0].offsetWidth; }
    function idx() { return Math.max(0, Math.min(kids.length - 1, Math.round(Math.abs(car.scrollLeft) / step()))); }
    function mark() { var n = idx(); $$('i', dots).forEach(function (x, i) { x.classList.toggle('on', i === n); }); }
    function go(i) { i = Math.max(0, Math.min(kids.length - 1, i)); car.scrollTo({ left: (rtl ? -1 : 1) * i * step(), behavior: 'smooth' }); }
    $('.nx', cw).onclick = function () { go(idx() + 1); }; $('.pv', cw).onclick = function () { go(idx() - 1); };
    car.addEventListener('scroll', function () { clearTimeout(car._t); car._t = setTimeout(mark, 40); }, { passive: true });
    car.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') go(idx() + (rtl ? 1 : -1)); else if (e.key === 'ArrowRight') go(idx() + (rtl ? -1 : 1)); });
    mark();
  });
  /* the link of the section you are in */
  var links = $$('.nav a.l'), secs = links.map(function (a) { return $(a.getAttribute('href')); });
  addEventListener('scroll', function () { var y = scrollY + 140, cur = -1; secs.forEach(function (s, i) { if (s && s.offsetTop <= y) cur = i; }); links.forEach(function (a, i) { a.classList.toggle('on', i === cur); }); }, { passive: true });
})();
'''
HTML = r'''<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>مدير الشاشات</title>
<meta name="description" content="مدير الشاشات: واجهة التلفزيون والسيارة، قنواتي للبث المجاني، شريط المباريات، تطبيق الموبايل، أوتو، هوائي الريموت، وتواصل.">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="img/mark.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>@@CSS@@</style>
</head>
<body>
<header class="nav"><div class="wrap">
  <a class="brand" href="#top" aria-label="مدير الشاشات">@@MK@@<b>مدير الشاشات</b></a>
  <a class="l" href="#highlights">الميزات</a><a class="l" href="#apps">التطبيقات</a><a class="l" href="#start">البداية</a><a class="l" href="#dl">التحميل</a>
  <div class="tm" role="group" aria-label="لون الموقع"><button data-t="light" aria-pressed="true">أبيض</button><button data-t="dark" aria-pressed="false">أسود</button></div>
</div></header>
<main id="top">
<section class="hero s1"><div class="wrap rv">
  <span class="eb">الإصدار @@VER@@</span>
  <h1>شاشاتك كلها<br><em>بيد وحدة</em></h1>
  <p class="lead">واجهة للتلفزيون والسيارة، وبث مجاني بالعربي، وشريط مباريات مباشرة، وتطبيق للموبايل يصمّم ويتحكم، وريموت بجيبك، ورسائل بين موبايلك وشاشتك.</p>
  <div class="cta"><a class="btn" href="#dl">@@DL@@ حمّل التطبيقات</a><a class="lnk" href="#highlights">اعرف أكثر @@ARR@@</a></div>
</div><div class="wrap"><div class="frame zoom"><img src="img/tv-home.jpg" alt="واجهة مدير الشاشات على التلفزيون"></div></div></section>

<section class="hls s2" id="highlights">
  <div class="sh rv"><h2>أبرز ما فيها</h2></div>
  <div class="rv">@@HL@@</div>
</section>

<div id="apps">@@TILES@@</div>

<section class="steps s2" id="start"><div class="wrap rv"><span class="eb">شلون تبدي</span><h2>ثلاث خطوات وتخلص</h2>
  <div class="st">
    <div><div class="n">١</div><h3>نزّل التطبيقات</h3><p>الواجهة للتلفزيون، ومدير الشاشة وهوائي وتواصل للموبايل. إذا طلب «السماح من هذا المصدر» اسمحله.</p></div>
    <div><div class="n">٢</div><h3>اربط شاشتك</h3><p>شغّل «تصحيح الأخطاء» بالشاشة، والتطبيق يلگاها على الواي فاي، أو اربطها بالكيبل.</p></div>
    <div><div class="n">٣</div><h3>صمّم وتحكّم</h3><p>صمّم الواجهة وشوف التعديل قدامك، وتحكّم بالشاشة من هوائي، وشغّل قنواتي، وراسل أهلك من تواصل.</p></div>
  </div></div></section>

<section class="dls s1" id="dl"><div class="wrap rv"><span class="eb">الإصدار @@VER@@</span><h2>حمّل اللي تحتاجه</h2>
  <div class="dlist">@@DL_ROWS@@</div>
  <p class="note">إذا الموبايل كال «التطبيق من مصدر غير معروف»، اسمح بالتثبيت من المتصفح بس لهذي المرة. كل النسخ السابقة موجودة <a href="https://github.com/hnt45y-111/clean-tv/releases" target="_blank" rel="noopener">بصفحة الإصدارات</a>.</p>
</div></section>
</main>
<footer class="ft s2" id="contact"><div class="wrap">
  <h3 style="font-size:28px">عندك سؤال أو تريد اشتراك؟</h3><p class="copy" style="margin-top:6px">راسلنا على التيليگرام أو الإنستغرام، ونرد عليك بأسرع وقت.</p>
  <div class="socs"><a class="soc" href="https://t.me/KMK3993" target="_blank" rel="noopener"><b>تيليگرام</b><small>@KMK3993</small></a><a class="soc" href="https://instagram.com/HN_45Y" target="_blank" rel="noopener"><b>إنستغرام</b><small>@HN_45Y</small></a></div>
  <p class="copy">مدير الشاشات · الإصدار @@VER@@ · © ٢٠٢٦</p>
</div></footer>
<script>@@JS@@</script>
</body>
</html>
'''
tiles = ''.join(tile(x, i) for i, x in enumerate(APPS))
out = (HTML.replace('@@CSS@@', CSS).replace('@@JS@@', JS).replace('@@MK@@', mark('mk')).replace('@@VER@@', VER).replace('@@DL@@', DL).replace('@@ARR@@', ARR)
       .replace('@@HL@@', carousel(hl_cards(), 'hlc')).replace('@@TILES@@', tiles).replace('@@DL_ROWS@@', dl_rows()))
open('index.html', 'w', encoding='utf-8').write(out)
print('site written', len(out) // 1024, 'KB', L)
