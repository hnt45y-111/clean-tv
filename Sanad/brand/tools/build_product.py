# يبني product.html: مميزات «سند» وشكل كل واجهة خطوة بخطوة (A4 أفقي)
# التشغيل من مجلد Sanad/brand:  python3 tools/build_product.py && node render.cjs product.html SANAD-App-Features-and-Screens.pdf 297 210
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sanad_ui import *

def an(x): return str(x).translate(str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩'))

PAGES = []
def fo():
    return f'<div class="fo"><span class="id">{mark(2.6)}سند · مميزات التطبيق وواجهاته</span><span class="pg">@@PG@@</span></div>'

PRI = {1: ('النسخة الأولى', GOLD, BAS), 2: ('المرحلة الثانية', BAS, PARCH), 3: ('المرحلة الثالثة', PARCHDD, BAS)}
def pri(n): t, bg, fg = PRI[n]; return f'<span class="pri" style="background:{bg};color:{fg}">{t}</span>'

def S(ph, title, desc):
    return (ph, title, desc)

FLOWMAP = {}
def flow(code, title, intro, feats, prio, screens, side=None, who='المواطن'):
    for n in feats: FLOWMAP.setdefault(n, []).append(code)
    fb = ''.join(f'<span class="fn">{an(n)}</span>' for n in feats)
    cols = ''
    for i, (ph, t, d) in enumerate(screens, 1):
        cols += f'<div class="col">{ph}<div class="cap2"><span class="sn">{an(i)}</span><div><b>{t}</b><p>{d}</p></div></div></div>'
    if side:
        cols += f'<div class="col side">{side}</div>'
    PAGES.append(f'''<section class="page">
  <div class="top"><div class="code">{code}</div><div style="flex:1"><div class="eyebrow"><i></i>{who}</div><h2>{title}</h2><p class="intro">{intro}</p></div>
    <div class="meta"><div class="lbl">المميزات بهذه الرحلة</div><div class="fns">{fb}</div><div style="margin-top:2mm">{pri(prio)}</div></div></div>
  <div class="scr">{cols}</div>{fo()}</section>''')

def sidebox(title, items, extra=''):
    li = ''.join(f'<li>{x}</li>' for x in items)
    return f'<div class="sbx"><div class="k" style="font-size:10pt;margin-bottom:2mm">{title}</div><ul>{li}</ul>{extra}</div>'

def center(*parts, top=24):
    return f'<div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:2mm;margin-top:{top}mm">{"".join(parts)}</div>'

def loader(label, sub=''):
    w = lambda x, c: f'<path d="M{x-1.5} 0H{x+1.5}L{x+.5} 2.5V8H{x-.5}V2.5Z" fill="{c}"/>'
    return center(stele(26, f'--m:{BAS};--a:{GOLD}'),
                  f'<svg style="width:12mm;height:6mm" viewBox="0 0 13 8">{w(2, BAS3)}{w(6.5, GOLD)}{w(11, PARCHDD)}</svg>',
                  f'<div class="k" style="font-size:7.5pt">{label}</div><div class="mut">{sub}</div>', top=18)

def sheet(*parts):
    return f'<div class="dim"></div><div class="sheet"><div class="grabber"></div>{"".join(parts)}</div>'

def notif(title, body, app='سند', t='الآن'):
    return (f'<div style="background:rgba(246,240,228,.95);border-radius:2.6mm;padding:1.8mm 2.2mm;box-shadow:0 .6mm 2mm rgba(0,0,0,.25)">'
            f'<div class="row" style="gap:1.2mm"><div style="width:4mm;height:4mm;border-radius:1mm;background:{BAS};display:flex;align-items:center;justify-content:center">{mark_w(2.8, f"--m:{PARCH}")}</div>'
            f'<span class="mut" style="flex:1">{app}</span><span class="mut">{t}</span></div><b style="display:block;margin-top:.6mm">{title}</b><div>{body}</div></div>')

def lock_bg(*parts):
    return phone(f'<div style="position:absolute;inset:0;background:linear-gradient(170deg,#3A3E48,#1C1E24)"></div>'
                 f'<div style="position:relative;text-align:center;color:{PARCH};margin-top:8mm"><div class="num" style="font-size:20pt">٩:٤١</div><div style="font-size:5pt">الخميس ٤ كانون الأول</div></div>'
                 f'<div style="position:relative;display:flex;flex-direction:column;gap:2mm;margin-top:8mm">{"".join(parts)}</div>', dark_top=True)

# ====================================================== الغلاف
PAGES.append(f'''<section class="page bas" style="padding:0">{tex("cunBas")}
  <div style="position:absolute;left:-30mm;bottom:-30mm">{stele(230, f"--m:{BAS2};--a:{BAS3}")}</div>
  <div style="position:absolute;top:22mm;right:22mm">{lockh(62, f"--m:{PARCH}")}</div>
  <div style="position:absolute;top:70mm;right:22mm;width:150mm">
    <div class="k" style="font-size:30pt;line-height:1.45;color:{PARCH}">مميزات التطبيق<br>وواجهاته خطوة بخطوة</div>
    <p style="font-size:11pt;color:#C9CCD3;margin-top:5mm;line-height:1.8">الثلاثين ميزة المعتمدة، وكل رحلة بالتطبيق من أول شاشة لآخر خطوة: شنو يشوف المستخدم، وشنو يدوس، وشنو يصير بعدها.</p>
  </div>
  <div style="position:absolute;bottom:20mm;right:22mm;display:flex;gap:10mm;color:#A9AEBA;font-size:8pt">
    <div><div class="num" style="font-size:20pt;color:{GOLD}">٣٠</div>ميزة</div><div><div class="num" style="font-size:20pt;color:{GOLD}">٢١</div>رحلة</div><div><div class="num" style="font-size:20pt;color:{GOLD}">٨٠+</div>واجهة</div>
  </div>
  <div style="position:absolute;bottom:20mm;left:22mm;color:#A9AEBA;font-size:7.5pt" class="lat">v1.0 · 2026</div>
</section>''')

# ====================================================== كيف تقرأ + مبادئ
def prin(n, t, d): return f'<div class="prn"><div class="num" style="font-size:16pt;color:{GOLD}">{n}</div><div><div class="k" style="font-size:11pt">{t}</div><p>{d}</p></div></div>'
PAGES.append(f'''<section class="page">
  <div class="eyebrow"><i></i>قبل ما تبدي</div><h2>مبادئ التطبيق وطريقة قراءة الملف</h2>
  <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:14mm;margin-top:6mm">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5mm 8mm">
      {prin("١", "السعر قبل كل شي", "المستخدم يشوف السعر الثابت قبل ما يبدي، وما توجد أي كلفة مخفية.")}
      {prin("٢", "الفلوس محجوزة", "المبلغ ما يوصل للمحامي إلا بعد ما تخلص الخدمة أو يمر وقتها بدون شكوى.")}
      {prin("٣", "توجيه، مو فتوى", "المساعد الذكي يفهم المشكلة ويوجّه للمحامي المناسب، وما يعطي رأي قانوني نهائي.")}
      {prin("٤", "خصوصية أولاً", "بصمة، وإشعارات مخفية، ومستندات مشفّرة، وسؤال بدون اسم.")}
      {prin("٥", "لهجة الناس", "كل النصوص بلهجة عراقية مفهومة، والمصطلح القانوني ينشرح جنبه.")}
      {prin("٦", "يشتغل بأي ظرف", "إنترنت ضعيف؟ رسائل خفيفة واتصال عادي. ساعة طوارئ؟ زر واحد.")}
    </div>
    <div>
      <div class="sbx"><div class="k" style="font-size:10pt;margin-bottom:3mm">شكل كل صفحة رحلة</div>
        <div class="row" style="gap:3mm;margin-bottom:2.5mm"><div class="code" style="font-size:18pt;width:14mm">١</div><p>رقم الرحلة وعنوانها ووصف قصير</p></div>
        <div class="row" style="gap:3mm;margin-bottom:2.5mm"><div style="width:14mm;display:flex;gap:1mm"><span class="fn">٤</span><span class="fn">١٤</span></div><p>أرقام المميزات (من جدول المميزات)</p></div>
        <div class="row" style="gap:3mm;margin-bottom:2.5mm"><div style="width:14mm">{pri(1)}</div><p>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;أولوية الإطلاق</p></div>
        <div class="row" style="gap:3mm"><div style="width:14mm" class="c"><span class="sn">١</span></div><p>الخطوات بالترتيب: من اليمين لليسار</p></div>
      </div>
      <div class="sbx" style="margin-top:5mm"><div class="k" style="font-size:10pt;margin-bottom:2mm">المسلّة داخل التطبيق</div>
        <div class="row" style="gap:4mm">{stele(20)}<p>أيقونة «الرئيسية»، وشاشات الانتظار، والبطاقات المهمة، وإطارات صور المحامين كلها بشكل المسلّة. الشعار (السين المسمارية) يظهر برأس الرئيسية وأيقونة التطبيق بس.</p></div></div>
      <p class="cap" style="margin-top:4mm">الشاشات نماذج توضيحية للتصميم، والأسماء والأرقام والأسعار بيها أمثلة مو حقيقية.</p>
    </div>
  </div>{fo()}</section>''')

# ====================================================== خريطة التطبيق
def node(t, sub='', dark=False, gold=False):
    bg = BAS if dark else (GOLD if gold else PARCHL)
    fg = PARCH if dark else BAS
    s = f'<div style="font-size:6.5pt;opacity:.75;font-weight:400">{sub}</div>' if sub else ''
    return f'<div class="node" style="background:{bg};color:{fg}">{t}{s}</div>'
tree = [('الرئيسية', 'home', ['المساعد الذكي (احچي مشكلتك)', 'محامي طوارئ', 'سند يشرحلك', 'بحث وفلترة المحامين', 'ملف المحامي والتقييمات', 'حجز ودفع مضمون', 'اطلب عروض أسعار', 'حاسبة الحقوق', 'تعرف حقك؟ · حقّك اليوم', 'أسئلة وأجوبة · سؤال بدون اسم']),
        ('قضاياي', 'folder', ['قائمة القضايا', 'الخط الزمني للقضية', 'السجل الموثّق', 'المُهل والعدّاد', 'تقويم الجلسات والتذكير']),
        ('المحادثات', 'chat', ['استشارة كتابية وصوتية', 'فيديو أو اتصال عادي', 'وضع الإنترنت الضعيف', 'إنهاء وتحرير المبلغ', 'التقييم المفصّل']),
        ('الخزنة', 'lock', ['قفل بالبصمة', 'مجلدات المستندات', 'مشاركة مؤقّتة مع المحامي']),
        ('حسابي', 'user', ['المدفوعات وضمان سند', 'الخصوصية والإشعارات', 'باقات الشركات', 'التحويل لحساب محامي'])]
cols_ = ''.join(f'<div><div class="node" style="background:{BAS};color:{PARCH};display:flex;align-items:center;gap:2mm;justify-content:center">{ic(i, 4.4, PARCH, True)}{t}</div><div class="kids">' + ''.join(f'<div class="node kid">{k}</div>' for k in ks) + '</div></div>' for t, i, ks in tree)
lcols = [('لوحة المكتب', ['الموكّلين', 'الفواتير والأرباح', 'الملف الاحترافي']), ('الطلبات', ['طلبات وعروض', 'طوارئ قريبة', 'ترشيح المحامين الجدد']), ('التقويم', ['جلسات المحاكم', 'تنبيه التعارض']), ('الأدوات', ['النماذج الجاهزة', 'التعاون وتقسيم الأجر'])]
lc = ''.join(f'<div><div class="node" style="background:{CLAY};color:#fff">{t}</div><div class="kids">' + ''.join(f'<div class="node kid">{k}</div>' for k in ks) + '</div></div>' for t, ks in lcols)
PAGES.append(f'''<section class="page">
  <div class="eyebrow"><i></i>الهيكل</div><h2>خريطة التطبيق</h2>
  <div class="row" style="gap:3mm;margin:3mm 0 4mm"><div class="node" style="background:{GOLD};color:{BAS};width:auto;padding:2mm 6mm">الدخول: رقم الهاتف ← رمز التحقق ← اختيار الدور</div><p>بعدها كل دور يشوف تطبيقه: <b>المواطن</b> (خمس تبويبات تحت)، و<b>المحامي</b> (لوحة المكتب)، و<b>الشركة</b> (لوحة الباقة).</p></div>
  <div class="lbl">واجهة المواطن · خمس تبويبات</div>
  <div class="tree">{cols_}</div>
  <div class="lbl" style="margin-top:6mm">واجهة المحامي · أربع تبويبات + نفس المحادثات والقضايا</div>
  <div class="tree" style="grid-template-columns:repeat(4,1fr)">{lc}</div>
{fo()}</section>''')

# ====================================================== جدول المميزات
FEATS = [
    (1, 'محامي طوارئ ٢٤ ساعة', 'زر واحد للحالات العاجلة (اعتقال، حادث). أقرب محامي متاح يقبل خلال دقائق.', 'مواطن', 1, '١٢'),
    (2, 'محامين موثّقين', 'تحقق من هوية النقابة قبل الظهور، وعلامة توثيق خضراء.', 'مواطن', 1, '٩، ٢٥'),
    (3, 'أسعار واضحة مقدّماً', 'كتابية / صوتية / فيديو بسعر ثابت يبين قبل الحجز.', 'مواطن', 1, '١٠'),
    (4, 'دفع مضمون', 'المبلغ محجوز لحد ما تخلص الخدمة. زين كاش، FIB، كي كارد.', 'مواطن', 1, '١٠، ١١'),
    (5, 'مساعد ذكي باللهجة', 'يفهم المشكلة بالعراقي ويوجّه للتخصص والمحامي. توجيه، مو استشارة.', 'مواطن', 2, '٨'),
    (6, 'متابعة القضية', 'خط زمني لكل قضية وتذكير بالجلسات.', 'مواطن', 2, '١٥'),
    (7, 'خزنة مستندات مشفّرة', 'المستندات محفوظة ومشفّرة، وتنشارك مع المحامي بوقت محدد.', 'مواطن', 2, '١٧'),
    (8, 'سؤال بدون اسم', 'اسأل بدون ما يبين اسمك أو رقمك.', 'مواطن', 2, '١٩'),
    (9, 'فلتر المحاميات', 'لقضايا الأسرة والحالات الحساسة.', 'مواطن', 1, '٩'),
    (10, 'سند يشرحلك', 'صوّر أي ورقة رسمية وتنشرحلك بلهجة بسيطة: شنو بيها وشنو المطلوب.', 'مواطن', 1, '١٣'),
    (11, 'حاسبة الحقوق', 'تقدير أولي للنفقة، ونهاية الخدمة، والتعويض، والإرث.', 'مواطن', 2, '١٨'),
    (12, 'عدّاد المُهل', 'عدّ تنازلي لمواعيد الطعن والاستئناف مع تذكير.', 'مواطن', 2, '١٦'),
    (13, 'عروض أسعار متعددة', 'انشر طلبك وتجيك عروض من أكثر من محامي، وقارن.', 'مواطن', 2, '١٤'),
    (14, 'ضمان سند', 'استرجاع المبلغ إذا المحامي ما بدى بالوقت المتفق.', 'مواطن', 1, '٢٠'),
    (15, 'تقييم مفصّل', 'سرعة الرد، الوضوح، الالتزام، النتيجة.', 'مواطن', 1, '١١'),
    (16, 'سجل موثّق', 'كل محادثة واتفاق مؤرّخ ومختوم، ويحمي الطرفين.', 'مشترك', 2, '١٥'),
    (17, 'وضع الخصوصية', 'قفل بالبصمة، وإخفاء محتوى الإشعارات.', 'مواطن', 2, '٢٠'),
    (18, 'إنترنت ضعيف / اتصال عادي', 'وضع خفيف للرسائل، وتحويل الاستشارة لمكالمة هاتف عادية.', 'مواطن', 2, '١١'),
    (19, 'رسائل صوتية', 'احچي بدل ما تكتب، بالمحادثة وبالمساعد.', 'مشترك', 1, '٨، ١١'),
    (20, 'محامي بمحافظتك', 'فلتر حسب المحافظة والمحكمة.', 'مواطن', 1, '٩'),
    (21, 'باقات الشركات', 'اشتراك شهري للشركات والمحلات: استشارات ومراجعة عقود.', 'شركة', 3, '٣٠'),
    (22, 'لوحة إدارة المكتب', 'الموكّلين، الجلسات، المواعيد، الفواتير.', 'محامي', 2, '٢٦'),
    (23, 'ملف احترافي', 'تعريف بالمحامي وتقييمات موكّلين حقيقيين فقط.', 'محامي', 1, '٢٥، ٢٦'),
    (24, 'نماذج جاهزة', 'عقود ووكالات وعرائض، تتراجع من محامين.', 'محامي', 3, '٢٨'),
    (25, 'ترشيح المحامين الجدد', 'القضايا البسيطة تروح لمحامين جدد موثّقين بإشراف.', 'محامي', 3, '٢٧'),
    (26, 'تعاون بين المحامين', 'تكليف زميل بمحافظة ثانية وتقسيم الأجر داخل التطبيق.', 'محامي', 3, '٢٩'),
    (27, 'تقويم المحاكم', 'كل الجلسات بمكان واحد، وتنبيه إذا تعارضت.', 'محامي', 2, '٢٨'),
    (28, 'تعرف حقك؟', 'محتوى توعوي قصير ومراجَع.', 'مجتمع', 2, '١٩'),
    (29, 'أسئلة وأجوبة عامة', 'يجاوب عليها محامين موثّقين.', 'مجتمع', 2, '١٩'),
    (30, 'حقّك اليوم', 'معلومة قانونية يومية تصلح للنشر.', 'مجتمع', 2, '١٩'),
]
def ftable(items):
    r = ''.join(f'<tr><td class="num" style="color:{CLAYT}">{an(n)}</td><td><b>{t}</b></td><td>{d}</td><td>{w}</td><td>{pri(pr)}</td><td class="num" style="font-size:8pt">{'، '.join(FLOWMAP.get(n, ['—']))}</td></tr>' for n, t, d, w, pr, pg in items)
    return f'<table class="ft"><tr><th>#</th><th>الميزة</th><th>شنو تسوي</th><th>لمن</th><th>الأولوية</th><th>الرحلة</th></tr>{r}</table>'
def table_pages():
  out = []
  for part, sl in (('١/٢', FEATS[:15]), ('٢/٢', FEATS[15:])):
    out.append(f'''<section class="page"><div class="eyebrow"><i></i>المميزات</div><h2>الثلاثين ميزة <span style="font-size:13pt;color:{GRAY}">({part})</span></h2>
    {ftable(sl)}{fo()}</section>''')
  return out

# ====================================================== ٠١ الترحيب والدخول
splash = phone(f'<div style="position:absolute;inset:0;background:{BAS}">{tex("cunBas")}</div>'
               f'<div style="position:absolute;top:28mm;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:5mm">{stele(26, f"--m:{BAS2};--a:{GOLD}")}{lockh(28, f"--m:{PARCH}")}'
               f'<div class="k" style="color:{PARCH};font-size:7.5pt;text-align:center;line-height:1.6">حقّك واضح،<br>ومحاميك قريب</div></div>', dark_top=True)
intro = phone(f'<div style="margin:0 -3mm;height:56mm;background:{BAS};position:relative;overflow:hidden;display:flex;align-items:flex-end;justify-content:center">{tex("cunBas")}'
              f'{stele_frame(30, 44, person(26, BAS, "position:absolute;bottom:0;left:2mm") + f"<div style=\"position:absolute;top:4mm;left:0;right:0;display:flex;justify-content:center\">{ic(chr(115)+chr(104)+chr(105)+chr(101)+chr(108)+chr(100), 6, PARCH, True, 2, PALM)}</div>", None, "position:relative")}</div>',
              f'<div class="k" style="font-size:9pt;line-height:1.45;margin-top:2mm">كل محامي بسند<br>موثّق من النقابة</div>',
              '<div class="mut">نتأكد من هوية النقابة قبل ما يظهر أي محامي، وتشوف سعره قبل ما تبدي.</div>',
              f'<div class="row" style="gap:1mm;justify-content:center;margin:1mm 0"><i style="width:4mm;height:1.2mm;border-radius:.6mm;background:{BAS};display:block"></i><i style="width:1.2mm;height:1.2mm;border-radius:50%;background:{PARCHDD};display:block"></i><i style="width:1.2mm;height:1.2mm;border-radius:50%;background:{PARCHDD};display:block"></i></div>',
              btn('التالي'), '<div class="mut" style="text-align:center">تخطّي</div>', dark_top=True)
login = phone(hdr('', back=False, dark=False), spacer(6), mark_w(14), f'<div class="k" style="font-size:9.5pt;line-height:1.4">هلا بيك بسند</div>',
              '<div class="mut">اكتب رقم موبايلك ونرسلك رمز تحقق.</div>',
              f'<div class="fld row"><span class="lat" style="font-weight:600">+964</span><div style="width:.2mm;height:4mm;background:{PARCHDD}"></div><span class="lat" style="flex:1;font-size:6.5pt">770 123 4567</span></div>',
              note('رقمك ما يبين لأي محامي إلا إذا إنت تريد.', 'lt'), spacer(18), btn('أرسل الرمز'),
              '<div class="mut" style="text-align:center;font-size:4.4pt">بالدخول توافق على الشروط وسياسة الخصوصية</div>')
otpS = phone(hdr('رمز التحقق', back=True, dark=False), spacer(4), '<div class="mut">أرسلنا رمز من ٦ أرقام للرقم <span class="lat">0770 ••• 4567</span></div>',
             otp('٤٨٢٧'), '<div class="mut" style="text-align:center">إعادة الإرسال بعد <b>٠:٤٢</b></div>',
             note('الرمز يوصل برسالة SMS، وإذا ما وصل نقدر نرسله باتصال صوتي.', 'lt'), spacer(14),
             btn('تأكيد'), btn('أرسله باتصال', 'sec', 'phone'))
flow('١', 'الترحيب والدخول', 'أول لقاء مع سند: شاشة بداية بالمسلّة، ثلاث شرائح تعريف قصيرة، ودخول برقم الموبايل بدون كلمة سر.', [2, 17], 1, [
    S(splash, 'شاشة البداية', 'المسلّة بالنص وشمسها تضوي، والشعار تحتها. تبقى ثانية ونص لحد ما يجهز التطبيق.'),
    S(intro, 'شرائح التعريف', 'ثلاث شرائح: محامين موثّقين، سعر واضح ومبلغ محجوز، سند يشرحلك. يكدر يتخطّاها.'),
    S(login, 'رقم الموبايل', 'رمز الدولة ثابت (+964)، والرقم ينكتب بالأرقام. ما نطلب إيميل أو كلمة سر.'),
    S(otpS, 'رمز التحقق', 'الرمز ينقرأ تلقائياً من الرسالة. إذا ما وصل: إعادة إرسال، أو اتصال صوتي.')])

# ====================================================== ٠٢ الدور والإعداد
role = phone(hdr('شنو تريد من سند؟', back=False, dark=False), '<div class="mut">تكدر تغيّر بعدين من «حسابي».</div>',
             options([('user', 'أحتاج محامي', 'استشارة، قضية، أو سؤال', ''), ('brief', 'آني محامي', 'أريد أستقبل موكّلين', ''), ('build', 'شركة أو محل', 'باقة استشارات شهرية', '')], 0),
             spacer(30), btn('استمرار'))
gov = phone(hdr('وين ساكن؟', back=True, dark=False), steps(1, 3), '<div class="mut">حتى نطلعلك محامين بمحافظتك ومحاكمها.</div>', search('دوّر على محافظة'),
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:1.4mm">' + ''.join(f'<span class="chip{" on" if g == "بغداد" else ""}" style="text-align:center;padding:1.4mm">{g}</span>' for g in ['بغداد', 'البصرة', 'نينوى', 'أربيل', 'النجف', 'كربلاء', 'بابل', 'ذي قار', 'الأنبار', 'ديالى', 'كركوك', 'واسط']) + '</div>',
            '<div class="mut" style="text-align:center">+ ٦ محافظات</div>', field('المنطقة (اختياري)', 'الكرّادة', 'pin'), btn('التالي'))
name = phone(hdr('شنسمّيك؟', back=True, dark=False), steps(2, 3), field('الاسم اللي يبين للمحامي', 'علي'),
             note('تكدر تكتب اسم أول بس، أو اسم مستعار. اسمك الكامل يُطلب فقط إذا احتاجته المحكمة.', 'lt'),
             h('لغة التطبيق'), seg(['عربي', 'کوردی', 'English'], 0), h('صوت المساعد'), seg(['لهجة عراقية', 'فصحى مبسّطة'], 0), spacer(14), btn('التالي'))
priv = phone(hdr('خلّي حسابك بأمان', back=True, dark=False), steps(3, 3), '<div class="mut">هاي الخيارات تكدر تغيّرها بأي وقت.</div>',
             toggle('قفل بالبصمة أو الوجه', 'كل ما تفتح التطبيق', True, 'finger'), toggle('إخفاء محتوى الإشعارات', 'يبين «عندك رسالة جديدة» بس', True, 'eyeoff'),
             toggle('تذكير الجلسات والمُهل', 'قبل ٣ أيام ويوم', True, 'bell'), spacer(10), btn('خلصنا، يلّا نبدي'))
flow('٢', 'اختيار الدور والإعداد', 'ثلاث خطوات قصيرة بعد الدخول: الدور، والمحافظة، والاسم، وإعدادات الخصوصية. كل خطوة شاشة وحدة وبيها شريط تقدّم.', [17, 20], 1, [
    S(role, 'اختيار الدور', 'مواطن، أو محامي، أو شركة. كل دور يروح لمسار مختلف (المحامي ← رحلة ١٧).'),
    S(gov, 'المحافظة', 'ثمانية عشر محافظة، والمنطقة اختيارية. تُستعمل لفلتر «محامي بمحافظتك».'),
    S(name, 'الاسم واللغة', 'اسم أول أو مستعار يكفي. اختيار اللغة وصوت المساعد.'),
    S(priv, 'الخصوصية', 'البصمة وإخفاء الإشعارات مفعّلة افتراضياً، لأن القضايا حساسة.')])

# ====================================================== ٠٣ الرئيسية
home = phone(home_hdr(), tiles(tile('alert', 'محامي طوارئ', '٢٤ ساعة · خلال دقائق', 'em', 16), tile('scan', 'سند يشرحلك', 'صوّر أي ورقة رسمية', 'dk', 16)),
             chips(['أحوال شخصية', 'جنائي', 'عقارات', 'عمل']), h('محامين قريبين منك', 'الكل'),
             '<div class="row" style="gap:2mm">' + lawyer_mini('سارة الكاظمي', '٢٥٬٠٠٠', True, 0) + lawyer_mini('حيدر العبيدي', '٣٠٬٠٠٠', False, 1) + '</div>', tabs=0)
home2 = phone(hdr('', back=False, right=ic('bell', 3.8, PARCH, True), extra=f'<div class="k" style="position:relative;font-size:7pt;margin-top:-3mm">أدوات سند</div>'),
              tiles(tile('calc', 'حاسبة الحقوق', 'نفقة، نهاية خدمة، إرث', 'lt', 15), tile('tag', 'اطلب عروض', 'قارن أسعار المحامين', 'lt', 15),
                    tile('q', 'سؤال بدون اسم', 'اسأل وإنت مخفي', 'lt', 15), tile('book', 'تعرف حقك؟', 'شرح قصير ومراجَع', 'lt', 15)),
              stele_card('حقّك اليوم', 'إذا وصلك تبليغ، تاريخ التبليغ هو اللي تبدي منه المُهل. احتفظ بنسخته.', True, None, 'شارك المعلومة'), tabs=0)
casesTab = phone(hdr('قضاياي', back=False, right=ic('plus', 3.8, PARCH, True)), seg(['الجارية', 'المنتهية'], 0),
                 f'<div class="card"><div class="row"><b style="flex:1">نفقة · الكرخ</b><span class="badge" style="background:{GOLD3};color:#5A4210">جلسة الأحد</span></div><div class="mut">المحامية: سارة الكاظمي</div><div class="bar" style="margin-top:1.2mm"><i style="width:55%"></i></div></div>',
                 f'<div class="card"><div class="row"><b style="flex:1">عقد إيجار محل</b><span class="badge" style="background:#D6E8DE;color:{PALM}">مراجعة</span></div><div class="mut">المحامي: حيدر العبيدي</div><div class="bar" style="margin-top:1.2mm"><i style="width:80%"></i></div></div>',
                 deadline('٩ أيام', 'أقرب مهلة', 'استئناف قضية النفقة', 70), tabs=1)
empty = phone(hdr('المحادثات', back=False), center(stele(28, f'--m:{PARCHDD};--a:{GOLD}'), '<div class="k" style="font-size:8pt">ما عندك محادثات بعد</div>',
              '<div class="mut">احچي مشكلتك للمساعد، أو اختار محامي وابدي استشارة.</div>', btn('احچي مشكلتك', icon='mic', style='width:40mm'), top=20), tabs=2)
flow('٣', 'الرئيسية والتبويبات', 'الرئيسية تجاوب على سؤال واحد: «شلون نسندك اليوم؟». الأشياء العاجلة فوق، والأدوات تحت، والتبويب الأول أيقونته المسلّة.', [1, 10, 20, 30], 1, [
    S(home, 'الرئيسية (فوق)', 'رأس بازلتي منقوش وبيه الشعار، وحقل «احچي مشكلتك» بالصوت أو الكتابة، وبطاقتين كبار: الطوارئ وسند يشرحلك.'),
    S(home2, 'الرئيسية (تحت)', 'أدوات سند الأربع، وبطاقة «حقّك اليوم» بإطار المسلّة وزر مشاركة.'),
    S(casesTab, 'تبويب قضاياي', 'كل قضية بطاقة بيها حالتها ونسبة تقدّمها، وأقرب مهلة دائماً ظاهرة.'),
    S(empty, 'حالة فارغة', 'لما ما يكون شي، المسلّة تبين بلون باهت وتقترح الخطوة الجاية.')])

# ====================================================== ٠٤ المساعد الذكي
asst1 = phone(hdr('المساعد', 'يفهم اللهجة · يوجّهك للمحامي المناسب', right=ic('more', 3.4, PARCH, False)),
              msg('هلا علي. احچيلي شنو صاير وياك، بالصوت أو بالكتابة.', False), voice(True, '٠:٣٨'),
              msg('«زوجي طلع من البيت من ٤ أشهر وما يصرف على الأطفال، وما أعرف شسوي»', True), typing(), inp='احچي أو اكتب…')
asst2 = phone(hdr('المساعد', 'يفهم اللهجة · يوجّهك للمحامي المناسب'),
              msg('فهمت عليك. أسألك ثلاث أسئلة حتى أوجّهك صح:', False),
              f'<div class="card"><b>١. عندكم عقد زواج مسجّل بالمحكمة؟</b><div class="row" style="gap:1.4mm;margin-top:1.2mm"><span class="chip on">إي</span><span class="chip">لا</span><span class="chip">ما أعرف</span></div></div>',
              f'<div class="card"><b>٢. شكد عمر الأطفال؟</b><div class="row" style="gap:1.4mm;margin-top:1.2mm"><span class="chip on">تحت ١٠</span><span class="chip">أكبر</span></div></div>',
              f'<div class="card" style="opacity:.55"><b>٣. وين ساكنين؟</b></div>', inp='اختار أو اكتب…')
asst3 = phone(hdr('المساعد', 'النتيجة'), msg('هاي على الأغلب قضية <b>نفقة</b>، وتتبع <b>محكمة الأحوال الشخصية</b>.', False),
              stele_card('شنو تحتاج تجهّز', 'عقد الزواج · هوية الأحوال · بيانات الأطفال', False, 'doc'),
              h('محاميات مختصّات بمحافظتك'), lawyer('سارة الكاظمي', 'أحوال شخصية', 'الكرخ', '٤٫٩', '٢٥٬٠٠٠', True, 0), lawyer('زينب الحسني', 'أحوال شخصية', 'الرصافة', '٤٫٨', '٢٠٬٠٠٠', True, 2),
              note('هذا توجيه مبدئي مو رأي قانوني. المحامي هو اللي يحدد حالتك.', 'gd'))
asst4 = phone(hdr('المساعد', 'خيارات'), msg('تريد شنو بعدها؟', False),
              options([('chat', 'استشارة كتابية', 'خلال ٢٤ ساعة', '٢٥٬٠٠٠'), ('phone', 'مكالمة', '٢٠ دقيقة', '٣٥٬٠٠٠'), ('tag', 'اطلب عروض', 'من ٣ محامين', 'مجاني'), ('calc', 'احسب النفقة تقريباً', 'حاسبة الحقوق', 'مجاني')], 0),
              note('ملخّص المشكلة ينبعث للمحامي تلقائياً حتى ما تعيد الحچي.', 'pm'), btn('كمّل'))
flow('٤', 'المساعد الذكي باللهجة', 'المستخدم يحچي مشكلته بالعراقي، والمساعد يسأل أسئلة قليلة، ويحدد نوع القضية والمحكمة، ويرشّح المحامين. ما يعطي فتوى ولا يوعد بنتيجة.', [5, 9, 19, 20], 2, [
    S(asst1, 'احچي مشكلتك', 'رسالة صوتية أو كتابة. الصوت يتحوّل لنص ويبين للمستخدم حتى يتأكد منه.'),
    S(asst2, 'أسئلة توضيح', 'أسئلة بخيارات جاهزة (إي / لا / ما أعرف)، أقل عدد ممكن.'),
    S(asst3, 'التوجيه', 'نوع القضية، والمحكمة، والأوراق المطلوبة، ومحامين مناسبين (محاميات تلقائياً بقضايا الأسرة إذا يفضّل).'),
    S(asst4, 'الخطوة الجاية', 'استشارة، أو عروض، أو حاسبة. الملخّص ينتقل للمحامي بموافقة المستخدم.')])

# ====================================================== ٠٥ البحث والملف
res = phone(hdr('محامين', 'أحوال شخصية · بغداد'), search('دوّر بالاسم أو التخصص'), chips(['الكل', 'محاميات', 'متاح الآن', 'الأقل سعراً'], 1),
            lawyer('سارة الكاظمي', 'أحوال شخصية', 'الكرخ', '٤٫٩', '٢٥٬٠٠٠', True, 0, '<div class="mut" style="margin-top:.4mm">● متاحة الآن · ترد خلال ساعة</div>'),
            lawyer('زينب الحسني', 'أحوال شخصية', 'الرصافة', '٤٫٨', '٢٠٬٠٠٠', True, 2), lawyer('نور الجبوري', 'أسرة وميراث', 'الكاظمية', '٤٫٧', '٣٠٬٠٠٠', True, 1), tabs=0)
filt = phone(hdr('محامين', 'أحوال شخصية · بغداد'), search('دوّر بالاسم أو التخصص'), lawyer('سارة الكاظمي', 'أحوال شخصية', 'الكرخ'),
             overlay=sheet('<div class="row"><span class="k" style="flex:1;font-size:7pt">الفلترة</span><span class="mut">مسح</span></div>',
                           field('المحافظة', 'بغداد', 'pin'), field('المحكمة', 'أحوال شخصية · الكرخ', 'build'),
                           '<div class="lbl">جنس المحامي</div>' + seg(['الكل', 'محامية', 'محامي'], 1),
                           '<div class="lbl">نوع الاستشارة</div>' + chips(['كتابية', 'صوتية', 'فيديو', 'حضورية'], 0),
                           '<div class="lbl">السعر لحد</div><div class="bar"><i style="width:60%"></i></div><div class="row mut"><span>١٠٬٠٠٠</span><span class="sp"></span><span>٥٠٬٠٠٠ د.ع</span></div>',
                           toggle('موثّق فقط', '', True), btn('اعرض ٢٤ محامية')))
prof = phone(f'<div style="margin:-4.6mm -3mm 0;height:44mm;background:{BAS};position:relative;overflow:hidden;display:flex;align-items:flex-end;justify-content:center">{tex("cunBas")}'
             f'<div style="position:absolute;top:5mm;right:3mm">{ic("back", 3.6, PARCH, False)}</div>{stele_frame(24, 30, person(20, BAS, "position:absolute;bottom:0;left:2mm"), None, "position:relative")}</div>',
             f'<div style="text-align:center"><div class="k" style="font-size:9pt">سارة الكاظمي</div><div class="ver">{ic("shield", 2.6, PALM, True, 2.4, PALM)} موثّقة من نقابة المحامين</div><div class="mut">أحوال شخصية · ٩ سنوات خبرة · الكرخ</div></div>',
             f'<div class="row card" style="justify-content:space-around;text-align:center">{big("٤٫٩", "التقييم")}{big("٣١٢", "استشارة")}{big("١ س", "سرعة الرد")}</div>',
             h('الأسعار الثابتة'), rows([('كتابية · خلال ٢٤ ساعة', '٢٥٬٠٠٠'), ('مكالمة · ٢٠ دقيقة', '٣٥٬٠٠٠'), ('فيديو · ٣٠ دقيقة', '٥٠٬٠٠٠')]),
             btns(btn('اطلب استشارة'), btn('', 'sec', 'chat', 'width:9mm')))
rev = phone(hdr('تقييمات سارة', '٢٨٤ تقييم من موكّلين حقيقيين'), f'<div class="row card">{big("٤٫٩", "من ٥")}<div style="flex:1">{stars_breakdown()}</div></div>',
            chips(['الكل', 'نفقة', 'طلاق', 'حضانة'], 0),
            f'<div class="card"><div class="row"><b style="flex:1">موكّلة من الكرخ</b><span style="color:{GOLD}">★★★★★</span></div><div>«شرحتلي كل شي بهدوء، وردّت بنفس اليوم.»</div><div class="mut" style="margin-top:.6mm">{ic("check", 2.4, PALM, False)} استشارة مدفوعة · تشرين الثاني</div></div>',
            f'<div class="card"><div class="row"><b style="flex:1">موكّل من المنصور</b><span style="color:{GOLD}">★★★★<span style="color:{PARCHDD}">★</span></span></div><div>«واضحة، بس الجلسة تأجّلت مرّة.»</div><div class="mut" style="margin-top:.6mm">{ic("check", 2.4, PALM, False)} قضية · أيلول</div></div>',
            note('ما يكدر يقيّم إلا اللي دفع واستلم خدمة فعلاً.', 'lt'))
flow('٥', 'البحث، الفلترة، وملف المحامي', 'قائمة محامين موثّقين حسب التخصص والمحافظة، وفلترة دقيقة (محاميات، محكمة، سعر)، وملف بإطار المسلّة يبين الأسعار قبل أي شي.', [2, 3, 9, 15, 20, 23], 1, [
    S(res, 'نتائج البحث', 'كل بطاقة: صورة بإطار المسلّة المصغّر، علامة التوثيق، التقييم، والسعر الثابت. فلاتر سريعة فوق.'),
    S(filt, 'الفلترة', 'ورقة من الأسفل: المحافظة، المحكمة، جنس المحامي، نوع الاستشارة، السعر، موثّق فقط.'),
    S(prof, 'ملف المحامي', 'الصورة بإطار المسلّة الكبير، أرقام سريعة، والأسعار الثابتة لكل نوع استشارة.'),
    S(rev, 'التقييمات المفصّلة', 'أربع معايير منفصلة، وكل تقييم مربوط بخدمة مدفوعة فعلاً.')])

# ====================================================== ٠٦ الحجز والدفع المضمون
b1 = phone(hdr('استشارة ويا سارة', 'الخطوة ١ من ٣'), steps(1, 3),
           options([('chat', 'كتابية', 'رد خلال ٢٤ ساعة', '٢٥٬٠٠٠'), ('phone', 'مكالمة', '٢٠ دقيقة', '٣٥٬٠٠٠'), ('video', 'فيديو', '٣٠ دقيقة', '٥٠٬٠٠٠')], 0),
           field('اكتب مشكلتك باختصار', 'زوجي ما يصرف على الأطفال من ٤ أشهر…'), f'<div class="card row">{ic("clip", 3.4, BAS)}<span style="flex:1">أرفق مستند من الخزنة</span><span class="mut">٢ ملف</span></div>',
           toggle('أرسل ملخّص المساعد', 'حتى ما تعيد الحچي', True), btn('التالي'))
b2 = phone(hdr('اختار الوقت', 'الخطوة ٢ من ٣'), steps(2, 3), note('الكتابية ما تحتاج موعد: تبدي هسه، والمحامية ترد خلال ٢٤ ساعة.', 'lt'),
           '<div class="lbl">للمكالمة أو الفيديو</div>', cal_strip(1, (0, 2, 3)),
           '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1.4mm">' + ''.join(f'<span class="chip{" on" if t == "٧:٠٠ م" else ""}" style="text-align:center;padding:1.2mm;{"opacity:.4;text-decoration:line-through" if t in ("١٠:٠٠ ص", "٤:٠٠ م") else ""}">{t}</span>' for t in ['١٠:٠٠ ص', '١١:٣٠ ص', '١:٠٠ م', '٤:٠٠ م', '٧:٠٠ م', '٨:٣٠ م']) + '</div>',
           spacer(16), btn('التالي'))
b3 = phone(hdr('الدفع', 'الخطوة ٣ من ٣'), steps(3, 3), rows([('استشارة كتابية', '٢٥٬٠٠٠'), ('رسوم الخدمة', '٠'), ('المجموع', '٢٥٬٠٠٠ د.ع')]),
           '<div class="lbl">طريقة الدفع</div>', options([('wallet', 'زين كاش', '', ''), ('card', 'FIB', '', ''), ('card', 'كي كارد', '', '')], 0),
           note(f'<b>دفع مضمون:</b> المبلغ ينحجز عند سند، وما يوصل للمحامية إلا بعد ما تستلم الاستشارة.', 'pm'), btn('ادفع ٢٥٬٠٠٠ د.ع', icon='lock'))
b4 = phone(center(f'<div style="width:20mm;height:20mm;border-radius:50%;background:#D6E8DE;display:flex;align-items:center;justify-content:center">{ic("check", 10, PALM, False, 2.4)}</div>',
                  '<div class="k" style="font-size:9pt">تم الحجز</div>', '<div class="mut">المبلغ محجوز بأمان لحد ما تخلص الاستشارة.</div>', top=14),
           f'<div class="card" style="background:{BAS};color:{PARCH};position:relative;overflow:hidden">{tex("cunBas")}<div style="position:relative">'
           f'<div class="row"><span style="flex:1;color:#A9AEBA">حالة المبلغ</span><span class="badge" style="background:{GOLD};color:{BAS}">محجوز</span></div>'
           f'<div class="num" style="font-size:12pt">٢٥٬٠٠٠ د.ع</div><div style="color:#A9AEBA">يتحرّر بعد ما تأكّد الاستلام، أو تلقائياً بعد ٤٨ ساعة إذا ما اعترضت.</div></div></div>',
           rows([('رقم الحجز', 'س-٢٠٢٦-٠٤٨٢'), ('المحامية', 'سارة الكاظمي'), ('الرد المتوقع', 'قبل ٩:٤١ م باچر')]), btn('افتح المحادثة', icon='chat'))
flow('٦', 'الحجز والدفع المضمون', 'ثلاث خطوات للحجز: نوع الاستشارة، والوقت، والدفع. السعر ثابت ومعروف من البداية، والمبلغ يبقى محجوز عند سند لحد ما تخلص الخدمة.', [3, 4, 14], 1, [
    S(b1, 'نوع الاستشارة', 'ثلاث خيارات بسعر ثابت، ووصف قصير للمشكلة، وإرفاق مستندات من الخزنة.'),
    S(b2, 'الموعد', 'الكتابية تبدي فوراً. المكالمة والفيديو: يوم ووقت من الأوقات المتاحة للمحامي.'),
    S(b3, 'الدفع', 'زين كاش، أو FIB، أو كي كارد. شرح «الدفع المضمون» قبل زر الدفع.'),
    S(b4, 'تأكيد الحجز', 'بطاقة حالة المبلغ (محجوز)، ورقم الحجز، ووقت الرد المتوقع.')])

# ====================================================== ٠٧ الاستشارة والتقييم
ch = phone(hdr('سارة الكاظمي', '● متصلة · استشارة كتابية', right=ic('phone', 3.6, PARCH, False) + ic('more', 3.4, PARCH, False)),
           note(f'{ic("lock", 2.4, "#5A4210", False)} المحادثة مشفّرة ومؤرّخة. السجل يحمي الطرفين.', 'gd'),
           msg('هلا علي، قريت الملخّص. عندك نسخة من عقد الزواج؟', False, '٩:١٢'), filemsg('عقد الزواج.pdf', True, 'صفحتين'),
           voice(False, '١:٠٤'), msg('تكدرين توضحيلي شكد ممكن تاخذ القضية؟', True, '٩:٢٠'), typing(), inp='اكتب رسالتك…')
low = phone(hdr('سارة الكاظمي', 'وضع الإنترنت الضعيف', right=ic('signal', 3.6, GOLD, True)),
            note(f'{ic("signal", 2.4, "#5A4210", False)} الإنترنت ضعيف. شغّلنا الوضع الخفيف: الصور تنضغط والصوت بجودة أقل.', 'gd'),
            msg('بالعادة أول جلسة تكون خلال أسبوعين لثلاث أسابيع من رفع الدعوى.', False, '٩:٢٤'), msg('✓ وصلت', True, '٩:٢٥'),
            overlay=sheet('<div class="k" style="font-size:7pt">الاتصال ضعيف؟</div>', '<div class="mut">نحوّل الاستشارة لمكالمة هاتف عادية، بدون إنترنت، وبنفس السعر.</div>',
                          f'<div class="card row">{ic("phone", 4, BAS)}<div style="flex:1"><b>اتصال عادي</b><div class="mut">سند يربطكم بدون ما يبين رقمك</div></div></div>',
                          btn('اتصل هسه', icon='phone'), btn('كمّل بالكتابة', 'sec')))
end = phone(hdr('سارة الكاظمي', 'الاستشارة خلصت'), msg('هاي الخطوات بالترتيب، وأرسلتلك قائمة الأوراق ✓', False, '٩:٤٠'),
            f'<div class="card" style="text-align:center"><div class="k" style="font-size:7.5pt">المحامية أنهت الاستشارة</div><div class="mut">استلمت اللي تحتاجه؟</div></div>',
            btn('إي، حرّر المبلغ للمحامية', icon='check'), btn('عندي مشكلة', 'sec'),
            note('إذا ما سويت شي، المبلغ يتحرّر تلقائياً بعد ٤٨ ساعة.', 'lt'),
            f'<div class="card row">{ic("doc", 3.8, BAS)}<div style="flex:1"><b>سجل الاستشارة</b><div class="mut">PDF مختوم بالتاريخ · بالخزنة</div></div></div>')
rate = phone(hdr('قيّم سارة', 'تقييمك يساعد غيرك يختار'), center(stele_frame(16, 20, person(14, BAS, "position:absolute;bottom:0;left:1mm")), '<b>سارة الكاظمي</b>', top=2),
             rate_input(), field('تعليق (اختياري)', 'شرحتلي كل شي بهدوء…'), toggle('انشر بدون اسمي', 'يبين «موكّل من الكرخ»', True), btn('أرسل التقييم'))
flow('٧', 'الاستشارة، تحرير المبلغ، والتقييم', 'محادثة مشفّرة بيها كتابة وصوت ومستندات. إذا ضعف الإنترنت يشتغل الوضع الخفيف أو اتصال عادي. بالنهاية: تحرير المبلغ، وسجل مختوم، وتقييم بأربع معايير.', [4, 15, 16, 18, 19], 1, [
    S(ch, 'المحادثة', 'رسائل، وصوت، وملفات مشفّرة. مؤشر «تكتب…» بثلاث مسامير والأوسط ذهبي.'),
    S(low, 'الإنترنت الضعيف', 'التطبيق يكشف ضعف الشبكة ويقترح: وضع خفيف، أو مكالمة هاتف عادية بنفس السعر.'),
    S(end, 'إنهاء وتحرير المبلغ', 'المستخدم يأكّد الاستلام فيتحرّر المبلغ، أو يعترض. سجل PDF مختوم ينحفظ بالخزنة.'),
    S(rate, 'التقييم', 'أربع معايير بالنجوم، وتعليق اختياري، ونشر بدون اسم.')])

# ====================================================== ٠٨ الطوارئ
e1 = phone(f'<div style="margin:-4.6mm -3mm 0;padding:7mm 3mm 4mm;background:{EMBER};color:#fff;position:relative">'
           f'<div class="row">{ic("back", 3.6, "#fff", False)}<span class="ttl">محامي طوارئ</span></div><div style="opacity:.85;margin-top:1mm">٢٤ ساعة · أقرب محامي متاح يقبل خلال دقائق</div></div>',
           '<div class="k" style="font-size:7.5pt">شنو صاير؟</div>',
           tiles(tile('lock', 'اعتقال أو توقيف', 'إلك أو لقريبك', 'lt', 15), tile('alert', 'حادث سير', 'إصابات أو أضرار', 'lt', 15), tile('shield', 'تهديد أو اعتداء', '', 'lt', 15), tile('more', 'شي ثاني', '', 'lt', 15)),
           note('إذا أكو خطر على حياة أحد، اتصل بالطوارئ أولاً.', 'em'))
e2 = phone(hdr('اعتقال أو توقيف', dark=False), mapbox(32), f'<div class="card row">{ic("pin", 3.8, EMBER)}<div style="flex:1"><b>مركز شرطة الكرّادة</b><div class="mut">تم تحديده من موقعك · غيّر</div></div></div>',
           field('شنو صار باختصار؟ (اختياري)', 'أخوي توقّف من ساعة…', 'mic'), rows([('أجور الحضور العاجل', 'تبين قبل القبول'), ('الدفع', 'محجوز لحد الوصول')]),
           btn('اطلب محامي هسه', 'em', 'alert'))
e3 = phone(f'<div style="position:absolute;inset:0;background:{BAS}">{tex("cunBas")}</div>',
           f'<div style="position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:2mm;margin-top:14mm;color:{PARCH}">'
           f'<div style="width:34mm;height:34mm;border-radius:50%;border:.4mm solid rgba(217,65,42,.35);display:flex;align-items:center;justify-content:center"><div style="width:24mm;height:24mm;border-radius:50%;border:.4mm solid rgba(217,65,42,.6);display:flex;align-items:center;justify-content:center">{stele(14, f"--m:{EMBER};--a:{GOLD}")}</div></div>'
           f'<div class="k" style="font-size:8.5pt">ندوّر على أقرب محامي…</div><div style="color:#A9AEBA">بلّغنا ٦ محامين قريبين منك</div>'
           f'<div class="num" style="font-size:16pt;color:{GOLD}">٠:٤٧</div></div>',
           f'<div style="position:absolute;bottom:6mm;left:3mm;right:3mm">{btn("إلغاء", "sec", style=f"color:{PARCH};border-color:{PARCH}")}</div>', dark_top=True)
e4 = phone(hdr('المحامي بالطريق', 'حيدر العبيدي قبل الطلب', dark=True), mapbox(36),
           f'<div class="card row" style="align-items:center">{av(9, 1)}<div style="flex:1"><b>حيدر العبيدي</b> <span class="ver">● موثّق</span><div class="mut">جنائي · ١٢ سنة خبرة</div></div><div style="text-align:center">{big("١٢", "دقيقة")}</div></div>',
           rows([('أجور الحضور', '١٠٠٬٠٠٠ د.ع'), ('حالة المبلغ', 'محجوز')]), btns(btn('اتصل', icon='phone'), btn('راسله', 'sec', 'chat')),
           note('شارك الموقع ويا أهلك؟ نرسل رابط متابعة برسالة.', 'lt'))
flow('٨', 'محامي الطوارئ', 'زر واحد بالرئيسية بلون الجمر. المستخدم يختار نوع الحالة، والموقع يتحدد تلقائياً، والطلب يروح لأقرب محامين متاحين، وأول واحد يقبل يتحرّك.', [1, 4, 2], 1, [
    S(e1, 'نوع الحالة', 'أربع حالات كبيرة وواضحة، وتنبيه للاتصال بالطوارئ إذا أكو خطر على الحياة.'),
    S(e2, 'الموقع والتأكيد', 'الموقع يتحدد تلقائياً (مركز الشرطة أو مكان الحادث)، ووصف صوتي اختياري، والأجور تبين قبل القبول.'),
    S(e3, 'البحث عن محامي', 'شاشة انتظار بالمسلّة الجمرية وحلقات تنبض. عدّاد وقت، وعدد المحامين اللي وصلهم الطلب.'),
    S(e4, 'المحامي بالطريق', 'خريطة ووقت الوصول، وبطاقة المحامي، واتصال مباشر. المبلغ يبقى محجوز لحد ما يوصل.')])

# ====================================================== ٠٩ سند يشرحلك
s1 = phone(f'<div style="margin:-4.6mm -3mm 0;padding:6.4mm 3mm 2mm;background:{BAS};color:{PARCH}"><div class="row">{ic("back", 3.6, PARCH, False)}<span class="ttl">سند يشرحلك</span>{ic("bell", 3.4, PARCH, False)}</div></div>',
           camera(), '<div class="mut" style="text-align:center">خلّي الورقة كلها داخل الإطار</div>',
           f'<div class="row" style="justify-content:space-around;align-items:center">{ic("folder", 4.4, BAS, False)}<div style="width:12mm;height:12mm;border-radius:50%;border:.8mm solid {BAS};display:flex;align-items:center;justify-content:center"><div style="width:9mm;height:9mm;border-radius:50%;background:{GOLD}"></div></div>{ic("doc", 4.4, BAS, False)}</div>')
s2 = phone(hdr('سند يشرحلك', dark=False), loader('دنقرا الورقة…', 'نحدد نوعها، والتواريخ، والمطلوب منك'), spacer(10),
           f'<div class="card">{"".join(f"<div class=row style=gap:1.4mm>{ic(chr(99)+chr(104)+chr(101)+chr(99)+chr(107), 2.8, PALM, False)}<span>{t}</span></div>" for t in ["قراءة النص", "تحديد نوع الورقة"])}<div class="row" style="gap:1.4mm;color:{GRAY}">{ic("hour", 2.8, GRAY, False)}<span>استخراج المواعيد</span></div></div>')
s3 = phone(hdr('شنو هاي الورقة؟', 'تبليغ بموعد جلسة'), stele_card('بالمختصر', 'المحكمة تبلّغك تحضر جلسة بقضية نفقة مرفوعة عليك.', True, 'doc'),
           h('شنو المطلوب منك'), f'<div class="card" style="display:flex;flex-direction:column;gap:1mm"><div>١. تحضر بنفسك أو بوكيل (محامي).</div><div>٢. تجيب هويتك وأي أوراق عندك.</div><div>٣. إذا ما حضرت، ممكن الجلسة تكمل بغيابك.</div></div>',
           deadline('١٠ أيام', 'موعد الجلسة', 'الأحد ١٤ كانون الأول · ٩:٠٠ ص', 60),
           note('هذا شرح مبسّط للتوضيح، مو رأي قانوني.', 'gd'))
s4 = phone(hdr('شنو هاي الورقة؟', 'تبليغ بموعد جلسة'), h('مصطلحات بالورقة'), rows([('«المدّعى عليه»', 'الشخص المرفوعة عليه الدعوى'), ('«تبليغ»', 'إخبار رسمي من المحكمة')]),
           h('الخطوة الجاية'), listrow('cal', 'أضف الجلسة لتقويمي', 'نذكّرك قبلها بثلاث أيام', ''), listrow('lock', 'احفظ الورقة بالخزنة', 'مشفّرة', ''), listrow('chat', 'اسأل محامي عنها', 'استشارة من ١٥٬٠٠٠ د.ع', ''),
           spacer(4), btn('اسأل محامي', icon='chat'))
flow('٩', 'سند يشرحلك', 'المستخدم يصوّر أي ورقة رسمية (تبليغ، عقد، قرار)، وسند يشرحها بلهجة بسيطة: شنو هي، وشنو المطلوب، وشوكت. وبعدها يحوّل المواعيد لتذكير بخطوة وحدة.', [10, 7, 12], 1, [
    S(s1, 'التصوير', 'إطار ذهبي يساعد على تصوير الورقة كاملة. أو اختيار من الصور أو الملفات.'),
    S(s2, 'القراءة', 'شاشة انتظار بالمسلّة ومسامير تتحرّك، وخطوات القراءة تبين وحدة وحدة.'),
    S(s3, 'الشرح', 'ملخّص بجملة، وقائمة المطلوب بالترتيب، والموعد بعدّاد واضح، وتنويه «مو رأي قانوني».'),
    S(s4, 'المصطلحات والخطوة الجاية', 'كل مصطلح صعب ينشرح. وبعدها: أضف للتقويم، احفظ بالخزنة، أو اسأل محامي.')])

# ====================================================== ١٠ عروض متعددة
o1 = phone(hdr('اطلب عروض أسعار', 'انشر طلبك وتجيك عروض'), field('نوع القضية', 'نفقة · أحوال شخصية', 'tag'), field('المحافظة', 'بغداد · الكرخ', 'pin'),
           field('وصف قصير (ما يبين اسمك)', 'أريد أرفع دعوى نفقة لطفلين…'), '<div class="lbl">شنو تحتاج؟</div>', chips(['استشارة', 'متابعة القضية كاملة', 'كتابة عريضة'], 1),
           '<div class="lbl">آخر موعد للعروض</div>', seg(['٦ ساعات', '٢٤ ساعة', '٣ أيام'], 1), btn('انشر الطلب'))
o2 = phone(hdr('العروض', '٤ عروض · يبقى ١٨ ساعة'), seg(['الأقل سعراً', 'الأعلى تقييماً', 'الأسرع'], 0),
           lawyer('زينب الحسني', 'أحوال شخصية', 'الرصافة', '٤٫٨', '٣٥٠٬٠٠٠', True, 2, '<div class="mut">القضية كاملة · ٣ دفعات</div>'),
           lawyer('سارة الكاظمي', 'أحوال شخصية', 'الكرخ', '٤٫٩', '٤٠٠٬٠٠٠', True, 0, '<div class="mut">القضية كاملة · دفعتين</div>'),
           lawyer('مصطفى الدليمي', 'أحوال شخصية', 'المنصور', '٤٫٦', '٣٠٠٬٠٠٠', False, 3, '<div class="mut">بدون الاستئناف</div>'), tabs=1)
o3 = phone(hdr('قارن', 'زينب ↔ سارة'), f'<div class="row" style="text-align:center"><div style="flex:1">{av(9, 2)}<b>زينب</b></div><div style="flex:1">{av(9, 0)}<b>سارة</b></div></div>',
           '<div class="card" style="display:flex;flex-direction:column;gap:1.2mm">' + ''.join(f'<div class="lbl" style="text-align:center">{a}</div><div class="row" style="text-align:center"><b style="flex:1">{b}</b><b style="flex:1">{c}</b></div>' for a, b, c in [('السعر الكلي', '٣٥٠٬٠٠٠', '٤٠٠٬٠٠٠'), ('الدفعات', '٣', '٢'), ('يشمل الاستئناف', '✓', '✓'), ('التقييم', '٤٫٨', '٤٫٩'), ('قضايا مشابهة', '٤٠', '٦٢'), ('المدة المتوقعة', '٣–٤ أشهر', '٣ أشهر')]) + '</div>',
           btns(btn('اختار زينب', 'sec'), btn('اختار سارة')))
o4 = phone(hdr('تأكيد الاتفاق', 'سارة الكاظمي'), stele_card('اتفاق مكتوب', 'متابعة دعوى نفقة كاملة لحد الحكم، شامل الاستئناف.', True, 'doc'),
           h('الدفعات'), timeline([('الدفعة الأولى · ٢٠٠٬٠٠٠', 'عند رفع الدعوى', 'nw'), ('الدفعة الثانية · ٢٠٠٬٠٠٠', 'عند صدور الحكم', '')]),
           note('كل دفعة تنحجز بوقتها، وتتحرّر بعد ما تتم مرحلتها.', 'pm'), btn('وافق وادفع الدفعة الأولى', icon='lock'))
flow('١٠', 'عروض الأسعار المتعددة', 'بدل ما يدوّر المستخدم بنفسه، ينشر طلبه بدون اسم، والمحامين يرسلون عروض. يقارن ويختار، والاتفاق ينكتب ويتقسّم لدفعات محجوزة.', [13, 4, 16], 2, [
    S(o1, 'نشر الطلب', 'نوع القضية، والمحافظة، ووصف بدون معلومات شخصية، ونوع الخدمة، ومدة استقبال العروض.'),
    S(o2, 'العروض', 'كل عرض: المحامي، والسعر الكلي، وشنو يشمل. ترتيب حسب السعر أو التقييم أو السرعة.'),
    S(o3, 'المقارنة', 'عرضين جنب بعض، بنفس البنود، حتى يكون الاختيار واضح.'),
    S(o4, 'الاتفاق', 'اتفاق مكتوب ومؤرّخ، والدفعات مربوطة بمراحل القضية.')])

# ====================================================== ١١ قضاياي والسجل
c1 = phone(hdr('قضيتي · نفقة', 'محكمة الأحوال الشخصية · الكرخ', right=ic('more', 3.4, PARCH, False)), deadline('٩ أيام', 'آخر موعد للاستئناف', 'نذكّرك قبلها بثلاث أيام', 70),
           h('مسار القضية'), timeline([('رفع الدعوى', '١٢ تشرين الثاني', 'dn'), ('الجلسة الأولى', '٢٦ تشرين الثاني · تأجيل', 'dn'), ('الجلسة الثانية', 'الأحد ١٤ كانون الأول · ٩:٠٠ ص', 'nw'), ('الحكم', '—', '')]),
           btn('راسل محاميتك', icon='chat'), tabs=1)
c2 = phone(hdr('الجلسة الثانية', 'الأحد ١٤ كانون الأول'), rows([('الوقت', '٩:٠٠ ص'), ('المكان', 'الكرخ · قاعة ٣'), ('حضورك', 'مطلوب')]),
           h('ملاحظة المحامية'), f'<div class="card">«جيب عقد الزواج الأصلي وهوية الأطفال. نلتقي جوّا البناية ٨:٤٥.»<div class="mut" style="margin-top:.6mm">سارة · قبل ساعتين</div></div>',
           h('بعد الجلسة'), note('المحامية تكتب شنو صار بالجلسة، ويوصلك إشعار.', 'lt'), btns(btn('أضف للتقويم', 'sec', 'cal'), btn('ذكّرني', icon='bell')))
c3 = phone(hdr('السجل الموثّق', 'كل شي مؤرّخ ومختوم'), f'<div class="card row">{ic("shield", 4, PALM, True, 2, PALM)}<div style="flex:1"><b>السجل محمي</b><div class="mut">ما ينحذف ولا ينعدّل من أي طرف</div></div></div>',
           '<div style="display:flex;flex-direction:column">' + ''.join(listrow(i, t, s, r) for i, t, s, r in [('tag', 'الاتفاق على الأتعاب', '٤٠٠٬٠٠٠ · دفعتين', '١٢/١١'), ('card', 'دفعة أولى محجوزة', '٢٠٠٬٠٠٠', '١٢/١١'), ('doc', 'عريضة الدعوى', 'رفعتها المحامية', '١٢/١١'), ('cal', 'نتيجة جلسة', 'تأجيل', '٢٦/١١'), ('chat', 'المحادثات', '٤٨ رسالة', '—')]) + '</div>',
           btn('صدّر السجل PDF', 'sec', 'doc'))
c4 = phone(hdr('مستندات القضية', '٧ ملفات'), seg(['الكل', 'مني', 'من المحامية'], 0),
           '<div style="display:grid;grid-template-columns:1fr 1fr;gap:2mm">' + ''.join(f'<div class="card" style="text-align:center">{ic("doc", 7, BAS)}<b style="display:block;margin-top:1mm">{t}</b><div class="mut">{s}</div></div>' for t, s in [('عقد الزواج', 'مني'), ('عريضة الدعوى', 'المحامية'), ('محضر جلسة', 'المحامية'), ('هويات الأطفال', 'مني')]) + '</div>',
           note('ملفات القضية تنحفظ بالخزنة المشفّرة تلقائياً.', 'lt'), btn('أضف مستند', icon='plus'))
flow('١١', 'متابعة القضية والسجل الموثّق', 'كل قضية إلها صفحة: خط زمني من رفع الدعوى للحكم، وتفاصيل كل جلسة، وسجل مختوم ما ينعدّل، ومستندات مرتّبة.', [6, 16, 7], 2, [
    S(c1, 'صفحة القضية', 'أقرب مهلة فوق بعدّاد، وبعدها الخط الزمني: المراحل المنتهية بازلتية، والجاية ذهبية.'),
    S(c2, 'تفاصيل الجلسة', 'الوقت، والقاعة، وهل الحضور مطلوب، وملاحظة المحامية، وتذكير.'),
    S(c3, 'السجل الموثّق', 'كل اتفاق ودفعة ومستند ونتيجة جلسة، بتاريخ ووقت، ويتصدّر PDF.'),
    S(c4, 'مستندات القضية', 'ملفات المستخدم وملفات المحامي بمكان واحد، ومحفوظة بالخزنة.')])

# ====================================================== ١٢ المهل والتقويم
d1 = phone(hdr('المُهل', 'عدّ تنازلي لكل موعد قانوني'), deadline('٢ يوم', 'تقديم المستندات', 'قضية الإيجار · قبل الخميس', 90, True),
           deadline('٩ أيام', 'آخر موعد للاستئناف', 'قضية النفقة', 70),
           f'<div class="card row">{ic("hour", 4, BAS)}<div style="flex:1"><b>تجديد الوكالة</b><div class="mut">بعد ٤٥ يوم</div></div></div>', btn('أضف مهلة', 'sec', 'plus'), tabs=1)
d2 = phone(hdr('التقويم', 'كانون الأول ٢٠٢٦'), cal_strip(1, (1, 3, 5)), h('الأحد ١٤'),
           f'<div class="card row" style="border-right:1mm solid {GOLD}"><div style="flex:1"><b>جلسة نفقة</b><div class="mut">٩:٠٠ ص · الكرخ · قاعة ٣</div></div>{ic("cal", 3.6, BAS)}</div>',
           f'<div class="card row" style="border-right:1mm solid {LAP}"><div style="flex:1"><b>مكالمة ويا المحامية</b><div class="mut">٧:٠٠ م · ٢٠ دقيقة</div></div>{ic("phone", 3.6, BAS)}</div>',
           h('الثلاثاء ١٦'), f'<div class="card row" style="border-right:1mm solid {EMBER}"><div style="flex:1"><b>آخر يوم تقديم مستندات</b><div class="mut">قضية الإيجار</div></div>{ic("hour", 3.6, EMBER, True, 2, EMBER)}</div>', tabs=1)
d3 = phone(hdr('أضف مهلة', dark=False), field('شنو المهلة؟', 'استئناف حكم النفقة', 'hour'), field('تاريخ التبليغ بالحكم', '٢٠ تشرين الثاني ٢٠٢٦', 'cal'),
           field('مدة المهلة (من محاميك أو من الورقة)', 'مثال: ٣٠ يوم'), '<div class="lbl">ذكّرني قبل</div>', chips(['٧ أيام', '٣ أيام', 'يوم', 'نفس اليوم'], 1),
           note('سند ما يحسب المدة القانونية بنفسه. المدة يحددها المحامي أو تنقرأ من الورقة عبر «سند يشرحلك».', 'gd'), btn('احفظ'))
d4 = lock_bg(notif('باقي ٣ أيام', 'على آخر موعد للاستئناف. افتح سند حتى تشوف التفاصيل.'), notif('جلسة باچر ٩:٠٠ ص', 'الكرخ · قاعة ٣. المحامية تنتظرك ٨:٤٥.', 'سند', 'قبل ساعة'))
flow('١٢', 'المُهل، التقويم، والتذكير', 'المُهل القانونية تضيع حقوق ناس كثير. سند يعرض كل مهلة بعدّاد واضح، ويجمع الجلسات بتقويم، ويذكّر بوقت مناسب.', [12, 6], 2, [
    S(d1, 'قائمة المُهل', 'مرتّبة حسب الأقرب. أقل من ٣ أيام تصير بلون الجمر.'),
    S(d2, 'التقويم', 'شريط أيام، وكل موعد بلون حسب نوعه: جلسة ذهبي، مكالمة لازوردي، مهلة جمري.'),
    S(d3, 'إضافة مهلة', 'التاريخ ومدة المهلة من المحامي أو من الورقة. سند ما يخمّن المدة القانونية.'),
    S(d4, 'التذكير', 'إشعار واضح بدون تفاصيل حساسة إذا وضع الخصوصية مفعّل.')])

# ====================================================== ١٣ الخزنة
v1 = phone(f'<div style="position:absolute;inset:0;background:{BAS}">{tex("cunBas")}</div>',
           f'<div style="position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:3mm;margin-top:20mm;color:{PARCH}">{ic("lock", 12, PARCH, True)}'
           f'<div class="k" style="font-size:9pt">الخزنة مقفولة</div><div style="color:#A9AEBA">مستنداتك مشفّرة، وما يشوفها أحد غيرك.</div>'
           f'<div style="width:16mm;height:16mm;border-radius:50%;border:.5mm solid {GOLD};display:flex;align-items:center;justify-content:center;margin-top:8mm">{ic("finger", 9, GOLD, False)}</div><div style="color:#A9AEBA">المس للفتح</div></div>', dark_top=True)
v2 = phone(hdr('الخزنة', '٢٣ مستند · مشفّرة', back=False, right=ic('plus', 3.8, PARCH, True)), search('دوّر بالمستندات'),
           '<div style="display:grid;grid-template-columns:1fr 1fr;gap:2mm">' + ''.join(f'<div class="card">{ic("folder", 6, BAS, i == 0)}<b style="display:block;margin-top:1mm">{t}</b><div class="mut">{n}</div></div>' for i, (t, n) in enumerate([('الهويات', '٤ ملفات'), ('قضية النفقة', '٧ ملفات'), ('عقود', '٥ ملفات'), ('سجلات الاستشارات', '٧ ملفات')])) + '</div>',
           h('آخر الملفات'), listrow('doc', 'عقد الزواج.pdf', 'قضية النفقة · أمس'), listrow('doc', 'سجل استشارة سارة.pdf', 'مختوم · ٤ كانون الأول'), tabs=3)
v3 = phone(hdr('عقد الزواج.pdf', 'صفحتين · مشفّر', right=ic('more', 3.4, PARCH, False)),
           f'<div style="height:58mm;background:#fff;border-radius:1.6mm;padding:4mm;position:relative;overflow:hidden">{"".join(f"<div style=height:.8mm;background:{PARCHD};margin-bottom:2mm;width:{w}%></div>" for w in [50, 100, 90, 100, 70, 100, 95, 60, 100, 80])}'
           f'<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transform:rotate(-24deg);font-weight:600;color:rgba(184,100,58,.22);font-size:9pt">نسخة سند · علي</div></div>',
           btns(btn('شارك', icon='send'), btn('', 'sec', 'doc', 'width:9mm')), note('كل نسخة تنعرض بعلامة مائية باسمك حتى ما تنتشر.', 'lt'))
v4 = phone(hdr('شارك ويا المحامية', dark=False), f'<div class="card row">{av(8, 0)}<div style="flex:1"><b>سارة الكاظمي</b><div class="ver">● موثّقة</div></div></div>',
           '<div class="lbl">مدة الوصول</div>', seg(['٢٤ ساعة', '٧ أيام', 'لحد ما تخلص القضية'], 1), '<div class="lbl">الصلاحية</div>', options([('eyeoff', 'عرض فقط', 'ما تكدر تنزّله', ''), ('doc', 'عرض وتنزيل', '', '')], 0),
           note('تكدر توقف المشاركة بأي وقت، ويوصلك إشعار كل ما فتحت الملف.', 'pm'), btn('شارك', icon='lock'))
flow('١٣', 'خزنة المستندات المشفّرة', 'مكان آمن لكل الأوراق: هويات، عقود، أحكام، وسجلات الاستشارات. تنفتح بالبصمة، والمشاركة ويا المحامي لمدة محددة وتنلغي بأي وقت.', [7, 17], 2, [
    S(v1, 'قفل البصمة', 'شاشة بازلتية منقوشة، والقفل بالبصمة أو الوجه. بعد دقيقتين بدون استعمال تتقفل.'),
    S(v2, 'المجلدات', 'مجلدات تلقائية لكل قضية، وبحث، وآخر الملفات.'),
    S(v3, 'عرض المستند', 'عرض داخل التطبيق بعلامة مائية باسم المستخدم.'),
    S(v4, 'المشاركة المؤقتة', 'مع محامي موثّق بس، لمدة محددة، وصلاحية عرض أو تنزيل، وإشعار عند الفتح.')])

# ====================================================== ١٤ حاسبة الحقوق
k1 = phone(hdr('حاسبة الحقوق', 'تقدير أولي، مو حكم'), stele_card('شنو تريد تحسب؟', 'اختار نوع الحق وجاوب على أسئلة بسيطة.', True),
           options([('users', 'نفقة', 'للزوجة أو الأطفال', ''), ('brief', 'نهاية الخدمة', 'لعمّال القطاع الخاص', ''), ('alert', 'تعويض', 'حادث أو ضرر', ''), ('book', 'الإرث', 'توزيع الحصص الشرعية', '')], 0))
k2 = phone(hdr('نفقة', 'السؤال ٢ من ٤'), steps(2, 4), field('عدد الأطفال', '٢', 'users'), field('دخل الأب الشهري التقريبي', '٩٠٠٬٠٠٠ د.ع', 'wallet'),
           '<div class="lbl">مصدر الدخل</div>', chips(['موظف', 'كاسب', 'متقاعد', 'ما أعرف'], 0), note('إذا ما تعرف الرقم بالضبط، اكتب تقدير. المحكمة تتأكد منه بعدين.', 'lt'), spacer(8), btn('التالي'))
k3 = phone(hdr('النتيجة التقريبية', 'نفقة طفلين'), f'<div class="card" style="background:{BAS};color:{PARCH};text-align:center;position:relative;overflow:hidden">{tex("cunBas")}<div style="position:relative"><div style="color:#A9AEBA">المدى المتوقع شهرياً</div>'
           f'<div class="num" style="font-size:14pt;color:{GOLD}">٢٠٠ – ٣٠٠ ألف</div><div style="color:#A9AEBA">دينار عراقي</div></div></div>',
           h('شلون حسبناها'), '<div class="card">على أساس عدد الأطفال والدخل التقريبي، ومقارنة بأمثلة سابقة يراجعها محامين.</div>',
           note('<b>تنبيه:</b> هذا تقدير للتوعية بس. المحكمة تقرّر المبلغ حسب الظروف والأدلة.', 'gd'))
k4 = phone(hdr('النتيجة التقريبية', 'نفقة طفلين'), h('الخطوة الجاية'), listrow('chat', 'اسأل محامي يراجع الحساب', 'استشارة كتابية · ١٥٬٠٠٠', ''), listrow('tag', 'اطلب عروض لرفع الدعوى', 'مجاناً', ''),
           listrow('lock', 'احفظ النتيجة بالخزنة', '', ''), listrow('send', 'شارك النتيجة', 'بدون اسمك', ''), spacer(6), btn('اسأل محامي', icon='chat'))
flow('١٤', 'حاسبة الحقوق', 'أسئلة بسيطة تعطي المستخدم فكرة أولية عن حقّه، بمدى تقريبي مو رقم نهائي، وبعدها توجيه لمحامي يراجع.', [11], 2, [
    S(k1, 'نوع الحق', 'نفقة، نهاية خدمة، تعويض، إرث.'),
    S(k2, 'الأسئلة', 'سؤال واحد بالشاشة، وخيار «ما أعرف» دائماً موجود.'),
    S(k3, 'النتيجة', 'مدى تقريبي (من – إلى)، وشرح الحساب، وتنبيه واضح إنه مو حكم.'),
    S(k4, 'بعد النتيجة', 'مراجعة من محامي، أو عروض، أو حفظ، أو مشاركة.')],
    side=None)

# ====================================================== ١٥ سؤال بدون اسم + أسئلة عامة + توعية
q1 = phone(hdr('اسأل بدون اسم', dark=False), f'<div class="card row" style="background:{BAS};color:{PARCH}">{ic("eyeoff", 5, PARCH, True)}<div style="flex:1"><b>إنت مخفي</b><div style="color:#A9AEBA">ما يبين اسمك ولا رقمك ولا صورتك.</div></div></div>',
           field('التصنيف', 'عمل وعمّال', 'tag'), field('سؤالك', 'صاحب الشغل طردني بدون إنذار بعد ٥ سنين. إلي حق؟'),
           seg(['سؤال عام (مجاني)', 'جواب خاص (١٠٬٠٠٠)'], 0), note('الأسئلة العامة تنشر بالمجتمع حتى يستفاد منها غيرك. نشيل أي معلومة شخصية قبل النشر.', 'lt'), btn('أرسل'))
q2 = phone(hdr('أسئلة وأجوبة', 'يجاوب عليها محامين موثّقين'), search('دوّر بسؤال'), chips(['الكل', 'أسرة', 'عمل', 'عقارات', 'مرور'], 0),
           f'<div class="card"><b>إذا انطردت بدون إنذار، إلي تعويض؟</b><div class="mut">عمل · ٣ أجوبة · ١٢٠ استفاد</div><div class="row" style="margin-top:1mm;gap:1mm">{av(4, 1)}<span class="ver">جاوب محامي موثّق</span></div></div>',
           f'<div class="card"><b>شلون أسجّل عقد إيجار؟</b><div class="mut">عقارات · جوابين · ٨٤ استفاد</div></div>',
           f'<div class="card"><b>نفقة الأطفال تشمل الدراسة؟</b><div class="mut">أسرة · ٤ أجوبة · ٢١٠ استفاد</div></div>', tabs=0)
q3 = phone(hdr('السؤال', 'عمل وعمّال'), '<div class="k" style="font-size:7.5pt;line-height:1.5">إذا انطردت بدون إنذار، إلي تعويض؟</div><div class="mut">سائل مخفي · قبل يومين</div>',
           f'<div class="card" style="border-right:1mm solid {PALM}"><div class="row">{av(6, 1)}<div style="flex:1"><b>حيدر العبيدي</b><div class="ver">● محامي موثّق · قانون العمل</div></div></div>'
           f'<div style="margin-top:1.2mm">بالعموم يعتمد على عقدك ومدة خدمتك وسبب الإنهاء. اجمع العقد وكشوف الراتب، وراجع محامي لحالتك.</div><div class="row mut" style="margin-top:1mm"><span>👍 ٤٢ مفيد</span><span class="sp"></span><span>استشره ←</span></div></div>',
           note('الأجوبة العامة للتوعية، ومو بديل عن استشارة لحالتك.', 'lt'), btn('اسأل حيدر مباشرة', icon='chat'))
q4 = phone(hdr('تعرف حقك؟', 'شرح قصير ومراجَع'), stele_card('حقّك اليوم', 'إذا وصلك تبليغ، احتفظ بنسخة وتاريخ استلامه. منه تبدي المُهل.', True, None, 'شارك'),
           h('مواضيع'), '<div style="display:grid;grid-template-columns:1fr 1fr;gap:2mm">' + ''.join(f'<div class="card" style="height:16mm;display:flex;flex-direction:column;justify-content:space-between">{ic(i, 4.4, BAS)}<b>{t}</b></div>' for i, t in [('users', 'الأسرة'), ('brief', 'العمل'), ('build', 'السكن والإيجار'), ('alert', 'المرور والحوادث')]) + '</div>',
           f'<div class="card row">{ic("check", 3.4, PALM, False)}<span class="mut" style="flex:1">كل موضوع يراجعه محامي موثّق قبل النشر</span></div>', tabs=0)
flow('١٥', 'سؤال بدون اسم، أسئلة عامة، وتوعية', 'باب مجاني للمعرفة: المستخدم يسأل وهو مخفي، والمحامين الموثّقين يجاوبون علناً، ومحتوى توعوي قصير يتراجع قبل النشر.', [8, 28, 29, 30], 2, [
    S(q1, 'سؤال بدون اسم', 'بطاقة «إنت مخفي» واضحة. سؤال عام مجاني، أو جواب خاص بسعر صغير.'),
    S(q2, 'الأسئلة العامة', 'بحث وتصنيفات، وكل سؤال يبين عدد الأجوبة وكم واحد استفاد.'),
    S(q3, 'الجواب', 'جواب محامي موثّق بإطار أخضر، وتنبيه إنه توعية، وزر لاستشارة مباشرة.'),
    S(q4, 'تعرف حقك؟', 'بطاقة «حقّك اليوم» بإطار المسلّة وزر مشاركة، ومواضيع مرتّبة.')])

# ====================================================== ١٦ الخصوصية والضمان
p1 = phone(hdr('الخصوصية والأمان', back=True), toggle('قفل بالبصمة أو الوجه', 'كل ما تفتح التطبيق', True, 'finger'), toggle('إخفاء محتوى الإشعارات', '', True, 'eyeoff'),
           toggle('أيقونة مموّهة', 'تبين باسم «ملاحظات» على الشاشة', False, 'gear'), toggle('مسح المحادثات بعد ٣٠ يوم', 'السجل الموثّق يبقى بالخزنة', False, 'chat'),
           f'<div class="card row">{ic("alert", 3.8, EMBER, True, 2, EMBER)}<div style="flex:1"><b style="color:{EMBER}">خروج سريع</b><div class="mut">هزّ الموبايل يسد التطبيق فوراً</div></div><span class="tog on"></span></div>')
p2 = lock_bg(notif('عندك رسالة جديدة', 'افتح سند حتى تشوفها.'), notif('عندك تذكير', 'افتح سند حتى تشوفه.', 'سند', 'قبل ٥ د'))
g1 = phone(hdr('ضمان سند', 'الحجز س-٢٠٢٦-٠٤٨٢'), f'<div class="card" style="text-align:center;border:.3mm solid {EMBER}"><div class="k" style="font-size:7.5pt;color:{EMBER}">المحامي ما بدى بالوقت</div><div class="mut">كان لازم يرد قبل ٩:٤١ م أمس</div></div>',
           '<div class="lbl">شنو تريد؟</div>', options([('card', 'استرجع المبلغ كامل', 'يرجع لنفس طريقة الدفع', ''), ('users', 'حوّلني لمحامي ثاني', 'بنفس السعر وبأولوية', '')], 0),
           note('ضمان سند: إذا المحامي ما بدى بالوقت المتفق، فلوسك ترجع كاملة.', 'pm'), btn('أكّد'))
g2 = phone(center(f'<div style="width:20mm;height:20mm;border-radius:50%;background:#D6E8DE;display:flex;align-items:center;justify-content:center">{ic("check", 10, PALM, False, 2.4)}</div>',
                  '<div class="k" style="font-size:9pt">رجعنالك فلوسك</div>', '<div class="num" style="font-size:13pt">٢٥٬٠٠٠ د.ع</div>', '<div class="mut">على زين كاش · خلال ساعة كحد أقصى</div>', top=16),
           rows([('السبب', 'تأخّر بدء الخدمة'), ('رقم الاسترجاع', 'ر-٠٠٩١')]), note('تأخّر المحامي ينحسب بتقييمه، والتكرار يوقف حسابه.', 'lt'), btn('دوّر على محامي ثاني', 'sec'))
flow('١٦', 'الخصوصية وضمان سند', 'القضايا القانونية حساسة: قفل بالبصمة، وإشعارات ما تكشف شي، وخروج سريع. وإذا المحامي ما التزم، ضمان سند يرجّع الفلوس.', [17, 14, 4], 1, [
    S(p1, 'إعدادات الخصوصية', 'بصمة، وإخفاء الإشعارات، وأيقونة مموّهة، ومسح تلقائي، وخروج سريع بهزّة.'),
    S(p2, 'إشعار مخفي', 'نص عام بدون اسم المحامي أو نوع القضية.'),
    S(g1, 'طلب الضمان', 'يظهر تلقائياً إذا فات وقت البدء. استرجاع كامل أو تحويل لمحامي ثاني.'),
    S(g2, 'تم الاسترجاع', 'المبلغ، والطريقة، والوقت المتوقع، ورقم مرجعي.')])

# ====================================================== المحامي ٢١ التسجيل والتوثيق
r1 = phone(hdr('تسجيل محامي', 'الخطوة ١ من ٤'), steps(1, 4), field('الاسم الكامل (مثل الهوية)', 'سارة عبد الله الكاظمي'), field('رقم هوية النقابة', '٠٠٠٠٠', 'shield'),
           field('غرفة المحامين', 'بغداد'), field('سنة الانتماء', '٢٠١٧'), '<div class="lbl">التخصصات (لحد ٣)</div>', chips(['أحوال شخصية', 'عمل', 'عقارات', 'جنائي'], 0), btn('التالي'))
r2 = phone(hdr('صوّر هوية النقابة', 'الخطوة ٢ من ٤'), steps(2, 4), camera(), '<div class="mut" style="text-align:center">الوجه الأمامي · خلّي كل الحواف داخل الإطار</div>', btn('التقط'))
r3 = phone(hdr('تأكيد إنك إنت', 'الخطوة ٣ من ٤'), steps(3, 4),
           f'<div style="height:52mm;margin:0 -3mm;background:linear-gradient(170deg,#5B5446,#2A2D35);display:flex;align-items:center;justify-content:center">{stele_frame(30, 40, person(26, BAS2, "position:absolute;bottom:0;left:2mm"), "linear-gradient(170deg,#C9B79A,#8D7A5D)", f"outline:.6mm solid {GOLD};outline-offset:1.4mm")}</div>',
           '<div class="mut" style="text-align:center">لف راسك شوية لليمين</div>', note('نطابق الصورة ويا هوية النقابة. الصورة ما تنشر.', 'lt'))
r4 = phone(center(loader('طلبك قيد التحقق', 'نتأكد من بياناتك ويا نقابة المحامين. بالعادة خلال يوم عمل.'), top=0),
           timeline([('البيانات', 'تمت', 'dn'), ('هوية النقابة', 'تمت', 'dn'), ('التحقق من النقابة', 'جاري', 'nw'), ('تفعيل الحساب', '', '')]),
           btn('جهّز ملفك بالانتظار', 'sec'))
flow('١٧', 'تسجيل المحامي وتوثيقه', 'ما يظهر أي محامي بسند قبل التحقق: بيانات النقابة، وصورة الهوية، وتطابق الوجه، ومراجعة من فريق سند. بعدها تطلع علامة التوثيق الخضراء.', [2, 23], 1, [
    S(r1, 'بيانات النقابة', 'الاسم، ورقم الهوية، والغرفة، والسنة، والتخصصات.'),
    S(r2, 'صورة الهوية', 'تصوير بإطار ذهبي، وقراءة البيانات تلقائياً للمقارنة.'),
    S(r3, 'تطابق الوجه', 'صورة حيّة بإطار المسلّة، تتطابق ويا صورة الهوية.'),
    S(r4, 'قيد التحقق', 'خط زمني للحالة. بالانتظار يكدر يجهّز ملفه وأسعاره.')], who='المحامي')

# ====================================================== ٢٢ لوحة المكتب
l1 = phone(f'<div class="hd" style="margin:-4.6mm -3mm 0">{tex("cunBas")}<div class="hrow">{lockh(15.5, f"--m:{PARCH}")}<div class="sp"></div><span class="badge" style="background:{PALM};color:#fff">● متاحة</span></div>'
           f'<div class="k" style="position:relative;font-size:8.5pt;margin-top:2mm">صباح الخير أستاذة سارة</div></div>',
           f'<div class="row card" style="justify-content:space-around;text-align:center">{big("٣", "طلبات جديدة", CLAYT)}{big("٢", "جلسات اليوم")}{big("١٨", "موكّل")}</div>',
           h('اليوم'), f'<div class="card row" style="border-right:1mm solid {GOLD}"><div style="flex:1"><b>جلسة نفقة · علي</b><div class="mut">٩:٠٠ ص · الكرخ</div></div></div>',
           f'<div class="card row" style="border-right:1mm solid {LAP}"><div style="flex:1"><b>مكالمة · موكّل جديد</b><div class="mut">٧:٠٠ م</div></div></div>',
           h('الأرباح هذا الشهر'), f'<div class="card row"><div class="num" style="font-size:11pt;flex:1">١٬٨٤٠٬٠٠٠ د.ع</div><span class="mut">٣٢٠ ألف محجوز</span></div>')
l2 = phone(hdr('الموكّلين', '١٨ موكّل', back=False, right=ic('plus', 3.8, PARCH, True)), search('دوّر بموكّل أو قضية'), chips(['الكل', 'قضايا جارية', 'استشارات'], 1),
           *[f'<div class="card row">{av(7, i)}<div style="flex:1"><b>{n}</b><div class="mut">{c}</div></div><span class="mut">{d}</span></div>' for i, (n, c, d) in enumerate([('علي', 'نفقة · الجلسة الثانية', 'الأحد'), ('م. ح', 'عقد إيجار · مراجعة', 'اليوم'), ('شركة النخيل', 'باقة شهرية', '—'), ('ز. ع', 'حضانة · جديدة', '—')])])
l3 = phone(hdr('الأرباح والفواتير', 'كانون الأول'), bars_chart([9, 12, 10, 14, 13, 18], ['تموز', 'آب', 'أيلول', 'ت١', 'ت٢', 'ك١']),
           rows([('محرّر', '١٬٥٢٠٬٠٠٠'), ('محجوز', '٣٢٠٬٠٠٠'), ('عمولة سند', '١٥٢٬٠٠٠')]), btn('سحب إلى FIB', icon='wallet'),
           h('آخر الفواتير'), listrow('doc', 'فاتورة #٠٤٨٢', 'علي · استشارة', '٢٥٬٠٠٠'))
l4 = phone(hdr('ملفي الاحترافي', 'هكذا يشوفك الموكّل'), center(stele_frame(22, 28, person(18, BAS, "position:absolute;bottom:0;left:2mm")), '<b>سارة الكاظمي</b>', '<div class="ver">● موثّقة</div>', top=1),
           field('نبذة', '٩ سنوات بقضايا الأسرة. أشرح بهدوء وبدون مصطلحات.'), h('أسعاري الثابتة'), rows([('كتابية', '٢٥٬٠٠٠'), ('مكالمة', '٣٥٬٠٠٠'), ('فيديو', '٥٠٬٠٠٠')]),
           note('التقييمات تجي من موكّلين دفعوا فعلاً، وما تنحذف.', 'lt'))
flow('١٨', 'لوحة المكتب', 'مكتب المحامي بجيبه: طلبات اليوم وجلساته، والموكّلين، والأرباح والفواتير، والملف الاحترافي اللي يشوفه الناس.', [22, 23], 2, [
    S(l1, 'لوحة اليوم', 'زر التوفّر (متاحة / مشغولة)، وأرقام اليوم، والمواعيد، وملخّص الأرباح.'),
    S(l2, 'الموكّلين', 'كل موكّل بقضيته ومرحلتها، والأسماء مختصرة إذا الموكّل طلب خصوصية.'),
    S(l3, 'الأرباح والفواتير', 'رسم شهري، والمحرّر والمحجوز والعمولة، وسحب للمحفظة.'),
    S(l4, 'الملف الاحترافي', 'الصورة بإطار المسلّة، والنبذة، والأسعار الثابتة.')], who='المحامي')

# ====================================================== ٢٣ الطلبات والعروض والطوارئ
t1 = phone(hdr('الطلبات', '٣ جديدة', back=False), seg(['مباشرة', 'طلبات عروض', 'طوارئ'], 0),
           f'<div class="card"><div class="row"><b style="flex:1">استشارة كتابية · نفقة</b><span class="num">٢٥٬٠٠٠</span></div><div class="mut">موكّل من الكرخ · ملخّص المساعد مرفق</div><div class="row" style="gap:1.6mm;margin-top:1.4mm"><div style="flex:1">{btn("اقبل", style="padding:1.2mm")}</div><div style="flex:1">{btn("اعتذر", "sec", style="padding:1.2mm")}</div></div></div>',
           f'<div class="card"><div class="row"><b style="flex:1">مكالمة · حضانة</b><span class="num">٣٥٬٠٠٠</span></div><div class="mut">الأحد ٧:٠٠ م</div></div>',
           note('لازم ترد خلال ساعتين، وإلا الطلب يروح لغيرك وينحسب على سرعة ردك.', 'gd'))
t2 = phone(hdr('أرسل عرض', 'طلب نفقة · الكرخ'), f'<div class="card">«أريد أرفع دعوى نفقة لطفلين، والأب موظف…»<div class="mut" style="margin-top:.6mm">نُشر قبل ٣ ساعات · ٤ عروض لحد الآن</div></div>',
           field('السعر الكلي', '٤٠٠٬٠٠٠ د.ع', 'tag'), field('يشمل', 'رفع الدعوى، الجلسات، الاستئناف'), '<div class="lbl">الدفعات</div>', seg(['دفعة', 'دفعتين', '٣ دفعات'], 1),
           field('رسالة قصيرة', 'عندي ٦٢ قضية مشابهة بالكرخ…'), btn('أرسل العرض'))
t3 = phone(f'<div style="margin:-4.6mm -3mm 0;padding:7mm 3mm 4mm;background:{EMBER};color:#fff"><div class="ttl">طلب طوارئ قريب</div><div style="opacity:.85">اعتقال · على بُعد ٣٫٢ كم</div></div>',
           mapbox(34), rows([('المكان', 'مركز شرطة الكرّادة'), ('أجور الحضور', '١٠٠٬٠٠٠'), ('وقت الوصول', '~١٢ دقيقة')]),
           f'<div class="num" style="text-align:center;font-size:12pt;color:{EMBER}">٠:٢٤</div><div class="mut" style="text-align:center">باقي للرد · وصل لـ٦ محامين</div>',
           btns(btn('اقبل وتحرّك', 'em'), btn('اعتذر', 'sec')), dark_top=True)
t4 = phone(hdr('برنامج المحامين الجدد', ''), stele_card('ابدي بقضايا بسيطة', 'إذا عندك أقل من ٣ سنين، نرشّحلك استشارات بسيطة بإشراف محامي أقدم.', True),
           h('تقدّمك'), f'<div class="card"><div class="row"><span style="flex:1">استشارات مكتملة</span><b>٧ / ١٥</b></div><div class="bar" style="margin-top:1mm"><i style="width:46%;background:{GOLD}"></i></div></div>',
           rows([('المشرف', 'أ. حيدر العبيدي'), ('تقييمك', '٤٫٧'), ('بعد ١٥ استشارة', 'تظهر بالبحث العام')]), btn('شوف الاستشارات المتاحة'))
flow('١٩', 'الطلبات، العروض، والطوارئ', 'كل شي يوصل للمحامي بمكان واحد: طلبات مباشرة، وطلبات عروض يقدّم عليها، وطوارئ قريبة بعدّاد. والمحامين الجدد إلهم مسار خاص.', [1, 13, 25], 2, [
    S(t1, 'الطلبات المباشرة', 'قبول أو اعتذار، وملخّص المساعد مرفق، ومهلة ساعتين للرد.'),
    S(t2, 'إرسال عرض', 'سعر كلي، وشنو يشمل، ودفعات، ورسالة قصيرة.'),
    S(t3, 'طوارئ قريبة', 'تنبيه بلون الجمر، والمسافة، والأجور، وعدّاد للرد. أول واحد يقبل ياخذها.'),
    S(t4, 'المحامين الجدد', 'استشارات بسيطة بإشراف، وتقدّم واضح لحد الظهور بالبحث العام.')], who='المحامي')

# ====================================================== ٢٤ التقويم والنماذج
a1 = phone(hdr('تقويم المحاكم', 'كانون الأول'), cal_strip(1, (0, 3), conflict=1), h('الأحد ١٤'),
           f'<div class="card row" style="border-right:1mm solid {GOLD}"><div style="flex:1"><b>نفقة · علي</b><div class="mut">٩:٠٠ ص · أحوال الكرخ</div></div></div>',
           f'<div class="card row" style="border-right:1mm solid {EMBER};background:#FBE9E5"><div style="flex:1"><b>حضانة · ز. ع</b><div class="mut">٩:٣٠ ص · أحوال الرصافة</div></div>{ic("alert", 3.6, EMBER, True, 2, EMBER)}</div>',
           note(f'<b>تعارض:</b> جلستين بفرق نص ساعة بمحكمتين بعيدات.', 'em'))
a2 = phone(hdr('حل التعارض', 'الأحد ١٤ · ٩:٣٠ ص'), options([('hand', 'كلّف زميل', 'محامي موثّق قريب من الرصافة', ''), ('cal', 'اطلب تأجيل', 'نجهّزلك طلب تأجيل', ''), ('chat', 'بلّغ الموكّل', 'رسالة جاهزة', '')], 0),
           h('زملاء متاحين'), lawyer('مصطفى الدليمي', 'أحوال شخصية', 'الرصافة', '٤٫٦', '٥٠٬٠٠٠', False, 3, '<div class="mut">متاح الأحد الصبح</div>'), btn('اطلب من مصطفى'))
a3 = phone(hdr('النماذج', 'حسب القانون العراقي', back=False), search('دوّر بنموذج'), chips(['عقود', 'وكالات', 'عرائض', 'إنذارات'], 2),
           *[listrow('tmpl', t, s, '') for t, s in [('عريضة دعوى نفقة', 'أحوال شخصية · راجعها محامي'), ('عريضة حضانة', 'أحوال شخصية'), ('طلب تأجيل جلسة', 'عام'), ('عريضة استئناف', 'عام')]],
           note('النماذج نقطة بداية. المحامي مسؤول عن مراجعتها لكل قضية.', 'lt'))
a4 = phone(hdr('عريضة دعوى نفقة', 'مسودة'), f'<div class="card" style="background:#fff;display:flex;flex-direction:column;gap:1mm"><b style="text-align:center">إلى محكمة الأحوال الشخصية في <span style="background:{GOLD3}">الكرخ</span></b>'
           f'<div>المدّعية: <span style="background:{GOLD3}">[اسم الموكّلة]</span></div><div>المدّعى عليه: <span style="background:{GOLD3}">[الاسم]</span></div>'
           + ''.join(f'<div style="height:.8mm;background:{PARCHD};width:{w}%;margin-top:.8mm"></div>' for w in [100, 90, 100, 70, 100, 60]) + '</div>',
           note('الحقول الذهبية تنملي تلقائياً من بيانات القضية.', 'gd'), btns(btn('صدّر Word', 'sec'), btn('أرسل للموكّل')))
flow('٢٠', 'تقويم المحاكم والنماذج الجاهزة', 'تقويم يجمع جلسات كل الموكّلين وينبّه إذا تعارضت، مع حلول جاهزة. ومكتبة نماذج تنملي تلقائياً من بيانات القضية.', [27, 24, 26], 3, [
    S(a1, 'التقويم والتعارض', 'اليوم اللي بيه تعارض يعلَّم بنقطة جمرية، والجلستين المتعارضات واضحات.'),
    S(a2, 'حل التعارض', 'تكليف زميل قريب، أو طلب تأجيل، أو تبليغ الموكّل.'),
    S(a3, 'مكتبة النماذج', 'عقود ووكالات وعرائض وإنذارات، وكل نموذج مراجَع.'),
    S(a4, 'تعبئة النموذج', 'الحقول تنملي من القضية، وتصدير أو إرسال للموكّل.')], who='المحامي')

# ====================================================== ٢٥ التعاون + الشركات
x1 = phone(hdr('تكليف زميل', 'جلسة بمحكمة البصرة'), field('المهمة', 'حضور جلسة وتقديم مذكرة', 'brief'), field('المحافظة والمحكمة', 'البصرة · بداءة البصرة', 'pin'),
           h('زملاء موثّقين بالبصرة'), lawyer('أحمد التميمي', 'مدني', 'البصرة', '٤٫٨', '٧٥٬٠٠٠', False, 1), lawyer('هدى المالكي', 'مدني', 'البصرة', '٤٫٧', '٦٥٬٠٠٠', True, 2), btn('اطلب من أحمد'))
x2 = phone(hdr('تقسيم الأجر', 'قضية التعويض'), rows([('أتعاب القضية', '٦٠٠٬٠٠٠'), ('حصة أحمد (حضور جلسة)', '٧٥٬٠٠٠'), ('حصتك', '٥٢٥٬٠٠٠')]),
           note('الحصص تتحرّر تلقائياً لكل محامي بعد ما تكمل مهمته.', 'pm'), h('ملاحظات مشتركة'),
           msg('حضرت الجلسة، وتأجّلت للـ٢٨. رفعت المذكرة للملف ✓', False, 'أحمد · ١١:٢٠'), btn('أكّد إكمال المهمة', icon='check'))
z1 = phone(hdr('باقات الشركات', 'للشركات والمحلات'), *[f'<div class="card" style="{"border:.4mm solid "+GOLD if i == 1 else ""}"><div class="row"><b style="flex:1">{t}</b><span class="num">{p_}</span></div><div class="mut">{d}</div></div>' for i, (t, p_, d) in enumerate([('محل', '٧٥ ألف/شهر', '٣ استشارات · مراجعة عقد واحد'), ('شركة صغيرة', '٢٥٠ ألف/شهر', '١٠ استشارات · ٤ عقود · محامي ثابت'), ('شركة', 'حسب الطلب', 'فريق محامين · تقارير شهرية')])],
           note('أسعار الباقات هنا أمثلة.', 'lt'), btn('اشترك'))
z2 = phone(hdr('شركة النخيل', 'باقة شركة صغيرة', back=False), f'<div class="row card" style="justify-content:space-around;text-align:center">{big("٦/١٠", "استشارات")}{big("٢/٤", "عقود")}{big("٣", "موظفين")}</div>',
           h('المحامي الثابت'), lawyer('حيدر العبيدي', 'تجاري وعمل', 'بغداد', '٤٫٩', '—', False, 1), h('آخر الطلبات'), listrow('doc', 'مراجعة عقد توريد', 'جاري · يرد خلال يومين'), btn('طلب جديد', icon='plus'))
flow('٢١', 'التعاون بين المحامين وباقات الشركات', 'المحامي يكلّف زميل بمحافظة ثانية ويتقسّم الأجر داخل التطبيق. والشركات تشترك بباقة شهرية بيها محامي ثابت.', [26, 21], 3, [
    S(x1, 'تكليف زميل', 'المهمة والمحكمة، وزملاء موثّقين بنفس المحافظة بأسعارهم.'),
    S(x2, 'تقسيم الأجر', 'كل حصة واضحة وتتحرّر تلقائياً، وملاحظات مشتركة على القضية.'),
    S(z1, 'الباقات', 'ثلاث باقات حسب حجم الشغل، وباقة مميّزة بإطار ذهبي.'),
    S(z2, 'لوحة الشركة', 'الاستهلاك من الباقة، والمحامي الثابت، والطلبات.')], who='المحامي والشركات')

# ====================================================== خارطة الإطلاق
def phase(n, t, items, col, fg):
    return f'<div style="flex:1"><div style="background:{col};color:{fg};padding:4mm 5mm"><div class="num" style="font-size:9pt;opacity:.8">{n}</div><div class="k" style="font-size:14pt">{t}</div></div><ul class="ph-l">{"".join(f"<li>{x}</li>" for x in items)}</ul></div>'
PAGES.append(f'''<section class="page"><div class="eyebrow"><i></i>الإطلاق</div><h2>ترتيب البناء والإطلاق</h2>
  <p class="intro">الترتيب حسب الأولوية المعتمدة: نبدي باللي يبني الثقة ويحل مشكلة عاجلة، وبعدها الأدوات، وبعدها الشبكة الأوسع.</p>
  <div style="display:flex;gap:6mm;margin-top:7mm">
    {phase("المرحلة ١", "النسخة الأولى", ["الدخول برقم الموبايل والأدوار", "محامين موثّقين وعلامة التوثيق", "البحث والفلترة: المحافظة والمحاميات", "استشارة بسعر ثابت ودفع مضمون", "المحادثة والرسائل الصوتية", "التقييم المفصّل", "محامي الطوارئ", "سند يشرحلك", "ضمان سند"], GOLD, BAS)}
    {phase("المرحلة ٢", "الأدوات", ["المساعد الذكي باللهجة", "متابعة القضية والسجل الموثّق", "المُهل والتقويم والتذكير", "الخزنة المشفّرة", "عروض الأسعار المتعددة", "حاسبة الحقوق", "سؤال بدون اسم، وأسئلة عامة، وتوعية", "وضع الخصوصية والإنترنت الضعيف", "لوحة المكتب وتقويم المحاكم"], BAS, PARCH)}
    {phase("المرحلة ٣", "الشبكة", ["النماذج الجاهزة", "برنامج المحامين الجدد", "التعاون وتقسيم الأجر", "باقات الشركات"], CLAY, "#fff")}
  </div>
  <div class="note" style="margin-top:8mm"><p><b>نقاط لازم تتأكد قانونياً قبل الإطلاق:</b> آلية التحقق ويا نقابة المحامين العراقيين، وشروط حجز المبالغ ويا مزوّدي الدفع، وصياغة التنويهات القانونية (المساعد والحاسبة والشرح)، وسياسة حفظ البيانات.</p></div>
{fo()}</section>''')

PAGES[3:3] = table_pages()
PAGES = [pg.replace('@@PG@@', an(i + 1)) for i, pg in enumerate(PAGES)]

CSS = f'''{FONTS}
@page {{ size: 297mm 210mm; margin: 0; }}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; font-family: Plex, sans-serif; color: {BAS}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
p {{ margin: 0; font-size: 8.5pt; line-height: 1.75; color: #44474F; }}
svg {{ overflow: visible; display: block; }}
.k {{ font-family: Kufi, sans-serif; font-weight: 800; }}
.num {{ font-family: Kufi; font-weight: 800; }}
.lat {{ font-family: Lat, sans-serif; direction: ltr; unicode-bidi: isolate; }}
.c {{ display: flex; align-items: center; justify-content: center; }}
.row {{ display: flex; align-items: center; gap: 3mm; }}
.page {{ width: 297mm; height: 210mm; position: relative; overflow: hidden; break-after: page; background: {PARCH}; padding: 12mm 16mm 16mm; }}
.page.bas {{ background: {BAS}; }}
.tex {{ position: absolute; inset: 0; width: 100%; height: 100%; }}
.eyebrow {{ font-size: 7.5pt; font-weight: 600; color: {CLAYT}; display: flex; align-items: center; gap: 2.5mm; margin-bottom: 1.5mm; }}
.eyebrow i {{ display: block; width: 2.4mm; height: 2.4mm; border-radius: 50%; background: {GOLD}; }}
h2 {{ font-family: Kufi; font-weight: 800; font-size: 19pt; line-height: 1.35; margin: 0 0 1.5mm; }}
.intro {{ font-size: 8.5pt; max-width: 165mm; }}
.lbl {{ font-size: 7pt; font-weight: 600; color: {CLAYT}; margin-bottom: 1.5mm; }}
.cap {{ font-size: 7pt; color: {GRAY}; }}
.top {{ display: flex; gap: 6mm; align-items: flex-start; height: 30mm; }}
.code {{ font-family: Kufi; font-weight: 800; font-size: 34pt; line-height: 1; color: {GOLD}; width: 26mm; flex: none; }}
.meta {{ width: 52mm; flex: none; }}
.fns {{ display: flex; flex-wrap: wrap; gap: 1.2mm; }}
.fn {{ font-family: Kufi; font-weight: 800; font-size: 7.5pt; min-width: 6.4mm; height: 6.4mm; border-radius: 50%; border: .3mm solid {BAS}; display: inline-flex; align-items: center; justify-content: center; }}
.pri {{ display: inline-block; font-size: 6.8pt; font-weight: 600; padding: .6mm 2.6mm; border-radius: 3mm; white-space: nowrap; }}
.scr {{ display: flex; justify-content: space-between; margin-top: 3mm; }}
.col {{ width: 60mm; display: flex; flex-direction: column; align-items: center; }}
.col.side {{ justify-content: flex-start; }}
.cap2 {{ display: flex; gap: 2mm; margin-top: 3mm; width: 60mm; align-items: flex-start; }}
.cap2 b {{ font-family: Kufi; font-weight: 800; font-size: 8pt; display: block; line-height: 1.45; }}
.cap2 p {{ font-size: 6.6pt; line-height: 1.6; }}
.sn {{ flex: none; width: 5.4mm; height: 5.4mm; border-radius: 50%; background: {BAS}; color: {PARCH}; font-family: Kufi; font-weight: 800; font-size: 7pt; display: inline-flex; align-items: center; justify-content: center; }}
.sbx {{ background: {PARCHL}; padding: 5mm; }}
.sbx ul, .ph-l {{ margin: 0; padding: 0 4mm 0 0; font-size: 8pt; line-height: 1.9; color: #44474F; }}
.ph-l {{ background: {PARCHL}; padding: 4mm 9mm 4mm 4mm; margin: 0; min-height: 80mm; }}
.prn {{ display: flex; gap: 4mm; border-top: .25mm solid {PARCHDD}; padding-top: 3mm; }}
.note {{ background: {PARCHL}; padding: 4mm 5mm; border-right: 1mm solid {GOLD}; }}
.node {{ background: {PARCHL}; border-radius: 2mm; padding: 2mm 3mm; font-size: 7.5pt; font-weight: 600; text-align: center; }}
.node.kid {{ font-weight: 400; font-size: 7pt; text-align: right; padding: 1.4mm 2.5mm; }}
.tree {{ display: grid; grid-template-columns: repeat(5, 1fr); gap: 4mm; }}
.kids {{ display: flex; flex-direction: column; gap: 1.2mm; margin-top: 1.5mm; border-right: .5mm solid {PARCHDD}; padding-right: 2mm; }}
table.ft {{ width: 100%; border-collapse: collapse; margin-top: 4mm; font-size: 7.6pt; }}
.ft th {{ text-align: right; font-size: 7pt; color: {CLAYT}; font-weight: 600; padding: 1.5mm 2mm; border-bottom: .5mm solid {BAS}; }}
.ft td {{ padding: 1.85mm 2mm; border-bottom: .25mm solid {PARCHDD}; color: #44474F; vertical-align: middle; }}
.ft td b {{ color: {BAS}; font-weight: 600; }}
.fo {{ position: absolute; left: 16mm; right: 16mm; bottom: 7mm; display: flex; justify-content: space-between; align-items: center; font-size: 6.5pt; color: {GRAY}; }}
.fo .pg {{ font-family: Kufi; font-weight: 800; font-size: 8.5pt; color: {CLAYT}; }}
.fo .id {{ display: flex; align-items: center; gap: 2mm; }}
{PHONE_CSS}
'''

HTML = (f'<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>سَنَد — مميزات التطبيق وواجهاته</title><style>{CSS}</style></head><body>'
        f'<svg width="0" height="0" style="position:absolute"><defs>{defs_symbols()}{defs_patterns()}</defs></svg>' + ''.join(PAGES) + '</body></html>')
open(os.path.join(HERE, 'product.html'), 'w', encoding='utf-8').write(HTML)
print('product.html', len(PAGES), 'pages')
