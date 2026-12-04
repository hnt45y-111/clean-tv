# يبني identity.html: دليل الهوية البصرية لـ«سند» (الشعار: السين المسمارية · داخل التطبيق: المسلّة)
# التشغيل من مجلد Sanad/brand:  python3 tools/build_identity.py && node render.cjs identity.html SANAD-Visual-Identity-Guidelines.pdf 210 297
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sanad_ui import *

def fo(n, dark=False):
    m = f'--m:{PARCH}' if dark else ''
    return f'<div class="fo"><span class="id">{mark(2.6, m)}سند · الهوية البصرية</span><span class="pg">{n}</span></div>'

def head(eyebrow, title, lead=''):
    l = f'<p class="lead">{lead}</p>' if lead else ''
    return f'<div class="eyebrow"><i></i>{eyebrow}</div><h2 class="t">{title}</h2>{l}'

def sw(name, hexv, rgb, cmyk, story, fg, bg, flex=1, extra=''):
    return (f'<div style="flex:{flex};background:{bg};color:{fg};padding:7mm 5mm;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden">{extra}'
            f'<div style="position:relative"><div class="k" style="font-size:14pt;line-height:1.4">{name}</div><p style="color:inherit;opacity:.85;font-size:7.5pt;margin-top:2mm">{story}</p></div>'
            f'<div class="lat" style="position:relative;font-size:7pt;line-height:1.8;text-align:right;opacity:.9">{hexv}<br>RGB {rgb}<br>CMYK {cmyk}</div></div>')

U = 7  # مم لكل و بصفحة البناء
def an(x): return str(x).translate(str.maketrans('0123456789.', '٠١٢٣٤٥٦٧٨٩٫'))
P = []

# ١ الغلاف
P.append(f'''<section class="page bas" style="padding:0">{tex("cunBas")}
  <div style="position:absolute;left:-20mm;bottom:-8mm;opacity:1">{mark_w(250, f"--m:{BAS2};--a:{GOLD}")}</div>
  <div style="position:absolute;top:24mm;right:18mm;left:18mm;display:flex;justify-content:space-between;align-items:flex-start">
    {lockh(70, f"--m:{PARCH}")}
    <div style="text-align:left;font-size:7.5pt;color:#A9AEBA;line-height:1.7">الهوية البصرية<br><span class="lat">v2.0 · 2026</span></div>
  </div>
  <div style="position:absolute;top:66mm;right:18mm;width:130mm">
    <div class="k" style="font-size:30pt;line-height:1.5;color:{PARCH}">من أرض أوّل قانون مكتوب،<br>يرجع القانون للناس.</div>
    <div class="q" style="font-size:14pt;color:{GOLD};margin-top:5mm">مستوحاة من مسلّة حمورابي · بابل</div>
  </div>
</section>''')

# ٢ المحتويات
toc = [('أ', 'الجوهر', 'البيان · من المسلّة إلى الحرف · الشخصية ونبرة الكلام', '٣–٥'),
       ('ب', 'الشعار', 'بناء الرمز · الكلمة والتركيب · أشكال الشعار · المساحة الآمنة', '٦–٩'),
       ('ج', 'الألوان', 'ألوان المسلّة · الدرجات والنسب · الشعار على الألوان · ممنوعات', '١٠–١٣'),
       ('د', 'الخطوط', 'ثلاث أصوات · التسلسل الطباعي', '١٤–١٥'),
       ('هـ', 'النظام البصري', 'المسلّة داخل التطبيق · النقش المسماري والسطور · الأيقونات · الصور', '١٦–١٩'),
       ('و', 'التطبيقات', 'أيقونة التطبيق والشاشات · المطبوعات · السوشال واللافتات', '٢٠–٢٢')]
rows_ = ''.join(f'<div style="display:grid;grid-template-columns:20mm 1fr;gap:4mm;border-top:.25mm solid {PARCHDD};padding-top:4mm"><div class="k" style="font-size:22pt;color:{GOLD};line-height:1">{a}</div><div><div class="k" style="font-size:14pt">{b}</div><p>{c} <span class="muted">— ص {d}</span></p></div></div>' for a, b, c, d in toc)
P.append(f'''<section class="page">{tex("lines")}<div style="position:relative">{head("دليل الهوية", "المحتويات")}
  <div style="margin-top:10mm;display:flex;flex-direction:column;gap:6mm">{rows_}</div>
  <div class="note" style="margin-top:14mm"><p style="font-size:8.5pt"><b>عن القياسات:</b> كل قياس مكتوب بالمليمتر بهذا الدليل مرسوم بحجمه الحقيقي إذا انطبع الملف على ورق A4 بنسبة ١٠٠٪ (بدون «ملاءمة للصفحة»). النماذج المصغّرة مكتوب جنبها مقياس الرسم.</p></div>
</div>{fo("٢")}</section>''')

# ٣ البيان
P.append(f'''<section class="page">{tex("lines")}<div style="position:relative">
  <div class="eyebrow"><i></i>أ · الجوهر</div>
  <div class="q" style="font-size:25pt;line-height:1.75;margin-top:6mm">«ليأتِ المظلومُ الذي له قضيّة، ولْيُقرأ عليه ما كُتب على مسلّتي، فيتبيّن له حقُّه.»</div>
  <p style="margin-top:3mm">من خاتمة شريعة حمورابي (بتصرّف) · بابل</p>
  <div style="width:24mm;height:.6mm;background:{GOLD};margin:12mm 0"></div>
  <div class="k" style="font-size:20pt;line-height:1.6">بأرض العراق انكتب القانون على حجر، ونُصب بمكان يشوفه الكل، حتى أي إنسان يعرف حقّه.</div>
  <div class="g2" style="margin-top:12mm;gap:10mm">
    <p style="font-size:10pt">اليوم صار القانون بعيد عن الناس: كتب ثقيلة، ومصطلحات تخوّف، ومكاتب ما تعرف وين تبديها، وأسعار ما تعرفها إلا بعد ما تتورّط.</p>
    <p style="font-size:10pt"><b>سَنَد</b> يرجّع فكرة المسلّة: القانون واضح وقريب ومكتوب بلغة الناس، ووراه محامي موثّق تعرف سعره من البداية، ويوقف وياك لحد ما يوصل حقّك.</p>
  </div>
</div>{fo("٣")}</section>''')

# ٤ من المسلّة إلى الحرف
ar = f'<div class="k" style="font-size:16pt;color:{PARCHDD}">←</div>'
P.append(f'''<section class="page">{head("أ · الجوهر", "من المسلّة إلى الحرف", "الشعار قصة بأربع خطوات: من الحجر اللي انكتب عليه أول قانون، إلى أول حرف من اسم «سند».")}
  <div style="display:grid;grid-template-columns:1fr 8mm 1fr 8mm 1fr 8mm 1fr;align-items:center;text-align:center;margin-top:10mm">
    <div class="c" style="height:46mm">{stele(42)}</div>{ar}
    <div class="c" style="height:46mm"><svg style="width:14mm;height:28mm" viewBox="0 0 3 6"><path d="M0 0H3L2 2.5V6H1V2.5Z" fill="{BAS}"/></svg></div>{ar}
    <div class="c" style="height:46mm">{mark_w(34)}</div>{ar}
    <div class="c" style="height:46mm">{lockv(30)}</div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 8mm 1fr 8mm 1fr 8mm 1fr;text-align:center;margin-top:4mm">
    <div><div class="k" style="font-size:11pt">المسلّة</div><p class="cap">حجر القانون الأول.<br>تصير رمز التطبيق من الداخل</p></div><div></div>
    <div><div class="k" style="font-size:11pt">المسمار</div><p class="cap">وحدة الكتابة المسمارية<br>اللي انكتبت بيها المسلّة</p></div><div></div>
    <div><div class="k" style="font-size:11pt">السين</div><p class="cap">ثلاث مسامير على مسمار:<br>حرف عربي بروح بابلية</p></div><div></div>
    <div><div class="k" style="font-size:11pt">سَنَد</div><p class="cap">السين تبدي الاسم،<br>والشمس تختمه</p></div>
  </div>
  <div class="rule" style="margin:12mm 0 7mm"></div>
  <div class="g2" style="gap:10mm">
    <div><div class="lbl">الشعار (من برّا)</div><p><b>السين المسمارية</b> هي توقيع العلامة: على أيقونة التطبيق، والمطبوعات، والإعلانات، واللافتات. المسمار الأوسط ذهبي: الحق بنص الكلام.</p></div>
    <div><div class="lbl">المسلّة (من جوّا)</div><p><b>شكل المسلّة</b> هو لغة التطبيق من الداخل: أيقونة «الرئيسية»، وإطارات الصور، والبطاقات المهمّة، وشاشات الانتظار. يعني كل ما تفتح التطبيق، إنت واقف قدّام المسلّة.</p></div>
  </div>
  <div class="lbl" style="margin-top:10mm">القيم الأربع</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 10mm">
    <div class="val"><div class="k">ثقة</div><p>كل محامي موثّق، وكل سعر معروف قبل البدء، وكل اتفاق محفوظ.</p></div>
    <div class="val"><div class="k">وضوح</div><p>القانون بكلام بسيط وبلهجة الناس، بدون مصطلحات تخوّف.</p></div>
    <div class="val" style="border:0"><div class="k">قُرب</div><p>المحامي بمحافظتك وبجيبك، حتى بساعة الطوارئ.</p></div>
    <div class="val" style="border:0"><div class="k">أمان</div><p>خصوصية القضية مقدّسة، والمستندات مشفّرة.</p></div>
  </div>
{fo("٤")}</section>''')

# ٥ الشخصية
slider = lambda a, b, pos: f'<span>{a}</span><div style="height:.4mm;background:{BAS3};position:relative"><i style="position:absolute;right:{pos}%;top:-1.8mm;width:4mm;height:4mm;border-radius:50%;background:{GOLD}"></i></div><span style="text-align:left">{b}</span>'
P.append(f'''<section class="page bas">{tex("cunBas")}<div style="position:relative">
  {head("أ · الجوهر", "الشخصية ونبرة الكلام", "لو كان «سند» إنسان، فهو محامي ابن بلد: متمرّس وهادئ، يسمعك للآخر، ويشرحلك بكلام تفتهمه، وما يوعدك بشي ما يكدر عليه.")}
  <div style="margin-top:10mm;display:grid;grid-template-columns:24mm 1fr 24mm;gap:5mm;align-items:center;font-size:9pt;color:#C9CCD3">
    {slider("رسمي", "ودود", 58)}{slider("تراثي", "عصري", 45)}{slider("هادئ", "حماسي", 22)}{slider("معقّد", "بسيط", 88)}
  </div>
  <div class="g2" style="margin-top:12mm;gap:6mm">
    <div style="background:{PARCH};padding:6mm"><div class="k" style="font-size:12pt;color:{PALM};margin-bottom:3mm">نحچي هيچ</div>
      <p style="color:{BAS}">«وصلك تبليغ؟ صوّره، وإحنا نشرحلك شنو المطلوب منك.»</p><div class="rule" style="margin:3mm 0"></div>
      <p style="color:{BAS}">«باقي ٩ أيام على الاستئناف. نذكّرك قبلها.»</p><div class="rule" style="margin:3mm 0"></div>
      <p style="color:{BAS}">«السعر ٢٥٬٠٠٠ دينار، ومحجوز لحد ما تخلص الاستشارة.»</p></div>
    <div style="background:{BAS2};padding:6mm"><div class="k" style="font-size:12pt;color:#F08A73;margin-bottom:3mm">ما نحچي هيچ</div>
      <p>«يرجى إرفاق المستند المبلَّغ به وفقاً للأصول المرعية.»</p><div style="height:.25mm;background:{BAS3};margin:3mm 0"></div>
      <p>«أفضل محامي بالعراق، الفوز مضمون ١٠٠٪!»</p><div style="height:.25mm;background:{BAS3};margin:3mm 0"></div>
      <p>«قضيتك خسرانة إذا ما تتصل هسه!»</p></div>
  </div>
  <div style="margin-top:8mm;display:grid;grid-template-columns:1fr 1fr;gap:3mm 8mm">
    <p>① لهجة عراقية مفهومة بالتطبيق، وفصحى مبسّطة بالمراسلات الرسمية.</p><p>② ما نخوّف الناس، ولا نوعد بنتيجة قضية.</p>
    <p>③ الأرقام والمواعيد والأسعار تنكتب صريحة دائماً.</p><p>④ نخاطب المستخدم باحترام، وبصيغة محايدة إذا ما نعرف جنسه.</p>
  </div>
</div>{fo("٥", True)}</section>''')

# ٦ بناء الرمز (و = ٧ مم)
W, H = MARK_W * U, MARK_H * U
grid = ''.join(f'<path d="M{x} -0.5V12.8" />' for x in range(0, 18)) + ''.join(f'<path d="M-0.5 {y}H17.5" />' for y in range(0, 13))
P.append(f'''<section class="page">{head("ب · الشعار", "بناء الرمز", f"الرمز مبني على وحدة وحدة اسمها <b>(و)</b>، وهي سمك ذيل المسمار. كل الأبعاد مضاعفات بسيطة منها. بالرسم تحت: <b>و = {an(U)} مم</b>.")}
  <div class="panel c" style="margin-top:6mm;height:128mm">
    <svg style="width:{W}mm;height:{H}mm" viewBox="0 0 17 12.3">
      <g stroke="{PARCHD}" stroke-width=".03">{grid}</g>
      <use href="#mark" width="17" height="12.3" style="--a:{GOLD}"/>
      <g fill="none" stroke="{CLAY}" stroke-width=".035" stroke-dasharray=".15 .1"><path d="M0 2.5H17M0 10H17M0 11H17M14.5 7V13"/></g>
      <g font-family="Plex" font-size=".42" fill="{CLAY}" text-anchor="middle" direction="rtl">
        <path d="M6.5 -.6H9.5M6.5 -.85V-.35M9.5 -.85V-.35" stroke="{CLAY}" stroke-width=".03"/><text x="8" y="-.9">٣و</text>
        <path d="M17.6 0V2.5M17.45 0H17.75M17.45 2.5H17.75" stroke="{CLAY}" stroke-width=".03"/><text x="18.3" y="1.4">٢٫٥و</text>
        <path d="M17.6 2.5V10M17.45 10H17.75" stroke="{CLAY}" stroke-width=".03"/><text x="18.2" y="6.4">٧٫٥و</text>
        <path d="M17.6 10V11M17.45 11H17.75" stroke="{CLAY}" stroke-width=".03"/><text x="18.1" y="10.7">١و</text>
        <path d="M4 13H8M4 12.85V13.15M8 12.85V13.15" stroke="{CLAY}" stroke-width=".03"/><text x="6" y="13.6">٤و</text>
        <path d="M14.5 13.6H17M14.5 13.45V13.75M17 13.45V13.75" stroke="{CLAY}" stroke-width=".03"/><text x="15.75" y="14.2">٢٫٥و</text>
        <path d="M-.6 8.7V12.3M-.75 8.7H-.45M-.75 12.3H-.45" stroke="{CLAY}" stroke-width=".03"/><text x="-1.3" y="10.7">٣٫٦و</text>
      </g>
    </svg>
  </div>
  <div class="g3" style="margin-top:6mm;gap:0 8mm">
    <div class="dim"><div class="lbl">رأس المسمار</div><div class="k">٣و × ٢٫٥و</div></div>
    <div class="dim"><div class="lbl">ذيل المسمار</div><div class="k">١و × ٧٫٥و</div></div>
    <div class="dim"><div class="lbl">بين المسامير (مركز لمركز)</div><div class="k">٤و</div></div>
    <div class="dim"><div class="lbl">رأس المسمار الأفقي</div><div class="k">٢٫٥و × ٣٫٦و</div></div>
    <div class="dim"><div class="lbl">العرض الكلي</div><div class="k">١٧و · {an(17*U)} مم</div></div>
    <div class="dim"><div class="lbl">الارتفاع الكلي</div><div class="k">١٢٫٣و · {an(f'{12.3*U:.1f}')} مم</div></div>
  </div>
  <div class="note" style="margin-top:6mm"><p style="font-size:8.5pt">المسمار الأوسط ذهبي دائماً بالنسخ الملوّنة. والمسمار الأفقي رأسه لليمين، يعني باتجاه الكتابة العربية، وهو اللي يربط الأسنان الثلاث ويخلّيها «سين».</p></div>
{fo("٦")}</section>''')

# ٧ الكلمة والتركيب (و = ٣ مم)
u = 3.0
P.append(f'''<section class="page">{head("ب · الشعار", "الكلمة والتركيب", "«سند» بالكوفي الهندسي (Noto Kufi Arabic) بعد تعديله: نقطة النون صارت دائرة كاملة بلون الشمس، شمس شمش اللي بأعلى المسلّة.")}
  <div class="panel" style="margin-top:6mm;padding:14mm 0 12mm">
    <div style="position:relative;width:{LOCKH_W*u:.2f}mm;height:{LOCKH_H*u:.2f}mm;margin:0 auto">
      {lockh(round(LOCKH_W*u, 2), "position:absolute;inset:0")}
      <div style="position:absolute;left:-6mm;right:-6mm;top:{11*u}mm;border-top:.2mm dashed {CLAY}"></div>
      <div style="position:absolute;left:-6mm;right:-6mm;top:{(11-6)*u}mm;border-top:.2mm dashed {CLAY}"></div>
      <div style="position:absolute;top:-6mm;bottom:-6mm;left:{WM_W*u:.2f}mm;width:{GAP*u}mm;background:rgba(184,100,58,.14)"></div>
      <div style="position:absolute;left:-15mm;top:{11*u-1.6}mm;font-size:6.5pt;color:{CLAY}">القاعدة</div>
      <div style="position:absolute;left:-15mm;top:{5*u-1.6}mm;font-size:6.5pt;color:{CLAY}">٦و</div>
    </div>
  </div>
  <p class="cap" style="margin-top:2mm">بهذا الرسم و = ٣ مم: الشعار الأفقي {an(f'{LOCKH_W*u:.1f}')} × {an(f'{LOCKH_H*u:.1f}')} مم.</p>
  <div class="g3" style="margin-top:8mm;gap:6mm">
    <div style="border-top:.6mm solid {BAS};padding-top:3mm"><div class="k" style="font-size:11pt">جسم الحروف = ٦و</div><p>والكلمة تقعد على نفس قاعدة المسمار الأفقي.</p></div>
    <div style="border-top:.6mm solid {GOLD};padding-top:3mm"><div class="k" style="font-size:11pt">النقطة = شمس</div><p>دائرة هندسية كاملة بالذهبي، والمسمار الأوسط بنفس اللون.</p></div>
    <div style="border-top:.6mm solid {CLAY};padding-top:3mm"><div class="k" style="font-size:11pt">المسافة = ٢و</div><p>بين الرمز والكلمة، يعني نفس ارتفاع رأس المسمار تقريباً.</p></div>
  </div>
  <div class="g2" style="margin-top:9mm;gap:6mm">
    <div class="panel c" style="height:40mm">{wordmark(24)}</div>
    <div class="c" style="height:40mm;background:{BAS};position:relative;overflow:hidden">{tex("cunBas")}{wordmark(24, f"--m:{PARCH};position:relative")}</div>
  </div>
  <p class="cap" style="margin-top:2mm">الكلمة وحدها تُستعمل فقط إذا الرمز موجود بمكان ثاني بنفس المساحة.</p>
{fo("٧")}</section>''')

# ٨ أشكال الشعار
appicon = lambda s, bg=BAS, m=PARCH: f'<div class="c" style="width:{s}mm;height:{s}mm;border-radius:{s*.22:.1f}mm;background:{bg};position:relative;overflow:hidden">{tex("cunBas") if bg == BAS else ""}{mark_w(round(s*.6, 2), f"--m:{m};position:relative;margin-top:{s*.04:.1f}mm")}</div>'
P.append(f'''<section class="page">{head("ب · الشعار", "أشكال الشعار", "الأفقي هو الأساسي. والباقي حسب شكل المساحة.")}
  <div class="lbl" style="margin-top:6mm">١ · الأفقي (الأساسي)</div>
  <div class="panel c" style="height:58mm">{lockh(120)}</div>
  <div class="g3" style="gap:5mm;margin-top:5mm">
    <div><div class="lbl">٢ · العمودي</div><div class="panel c" style="height:62mm">{lockv(46)}</div></div>
    <div><div class="lbl">٣ · الرمز وحده</div><div class="panel c" style="height:62mm">{mark_w(44)}</div></div>
    <div><div class="lbl">٤ · أيقونة التطبيق</div><div class="panel c" style="height:62mm">{appicon(36)}</div></div>
  </div>
  <div class="g2" style="gap:5mm;margin-top:5mm">
    <div><div class="lbl">٥ · الإنكليزي</div><div class="panel c" style="height:30mm"><div style="display:flex;align-items:flex-end;gap:3mm;direction:ltr">{mark_w(17)}<span class="lat" style="font-weight:700;font-size:24pt;line-height:.72;letter-spacing:.8mm">SANAD</span></div></div></div>
    <div><div class="lbl">٦ · على البازلت</div><div class="c" style="height:30mm;background:{BAS};position:relative;overflow:hidden">{tex("cunBas")}{lockh(62, f"--m:{PARCH};position:relative")}</div></div>
  </div>
  <p class="cap" style="margin-top:3mm">الرمز يسبق الكلمة باتجاه القراءة: يمين بالعربي، ويسار بالإنكليزي.</p>
{fo("٨")}</section>''')

# ٩ المساحة الآمنة (و = ٣ مم)
P.append(f'''<section class="page">{head("ب · الشعار", "المساحة الآمنة والحد الأدنى", "حول الشعار مساحة فارغة تساوي <b>٢و</b> من كل الجهات، وما يدخلها نص أو صورة أو حافة.")}
  <div class="panel c" style="margin-top:6mm;height:72mm">
    <div style="position:relative;padding:6mm;background:repeating-linear-gradient(45deg, rgba(184,100,58,.13) 0 .8mm, transparent .8mm 2mm);outline:.2mm dashed {CLAY}">
      <div style="background:{PARCHL}">{lockh(round(LOCKH_W*3, 2))}</div>
      <div class="c" style="position:absolute;top:0;right:0;width:6mm;height:6mm;background:{CLAY};color:#fff;font-size:6.5pt">٢و</div>
      <div class="c" style="position:absolute;bottom:0;left:0;width:6mm;height:6mm;background:{CLAY};color:#fff;font-size:6.5pt">٢و</div>
    </div>
  </div>
  <p class="cap" style="margin-top:2mm">بهذا الرسم و = ٣ مم، والمربعات الطينية ٦ × ٦ مم.</p>
  <div class="lbl" style="margin-top:9mm">الحد الأدنى بالطباعة (مرسوم بحجمه الحقيقي)</div>
  <div class="g3" style="gap:5mm">
    <div class="panel" style="height:42mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5mm">{lockh(30)}<p class="cap" style="text-align:center">الأفقي: عرض <b>٣٠ مم</b></p></div>
    <div class="panel" style="height:42mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5mm">{lockv(18)}<p class="cap" style="text-align:center">العمودي: عرض <b>١٨ مم</b></p></div>
    <div class="panel" style="height:42mm;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5mm">{mark_w(8)}<p class="cap" style="text-align:center">الرمز وحده: عرض <b>٨ مم</b></p></div>
  </div>
  <p style="margin-top:6mm;font-size:8.5pt">على الشاشات: أصغر عرض للرمز ٢٤ بكسل، وللشعار الأفقي ١٠٠ بكسل. تحت هالأحجام نستعمل الرمز وحده.</p>
{fo("٩")}</section>''')

# ١٠ الألوان
P.append(f'''<section class="page" style="padding:0">
  <div style="padding:22mm 18mm 0">{head("ج · الألوان", "ألوان المسلّة", "كل لون مأخوذ من مادة حقيقية: حجر المسلّة، وشمس نقشها، وطين الألواح، والرَّق.")}</div>
  <div style="position:absolute;top:66mm;bottom:0;left:0;right:0;display:flex">
    {sw("بازلت المسلّة", "#1C1E24", "28 30 36", "22 17 0 86", "حجر المسلّة الأسود. اللون الأساسي: الثقة والرسوخ.", PARCH, BAS, 2.2, tex("cunBas"))}
    {sw("شمس شمش", "#E3A92B", "227 169 43", "0 26 81 11", "شمس العدل بأعلى المسلّة. لون الحق، ويُستعمل بقلّة.", BAS, GOLD, 1.1)}
    {sw("طين الألواح", "#B8643A", "184 100 58", "0 46 68 28", "الطين اللي انكتبت عليه الألواح.", '#fff', CLAY)}
    {sw("رَقّ", "#F0E8DA", "240 232 218", "0 3 9 6", "لون الورق القديم. الأرضية.", BAS, PARCH, 1, f'<div style="position:absolute;inset:0;border-right:.25mm solid {PARCHD}"></div>')}
    {sw("لازورد", "#1A3A8F", "26 58 143", "82 59 0 44", "ثانوي: الروابط والمعلومات.", '#fff', LAP, .9)}
  </div>
</section>''')

# ١١ الدرجات والنسب
strip = lambda cols: f'<div style="display:grid;grid-template-columns:repeat({len(cols)},1fr);height:14mm">' + ''.join(f'<div style="background:{c};{"outline:.2mm solid "+PARCHD if c in (PARCH, PARCHL) else ""}"></div>' for c in cols) + '</div>' + f'<div style="display:grid;grid-template-columns:repeat({len(cols)},1fr);margin-bottom:2mm">' + ''.join(f'<span class="cap lat" style="text-align:right">{c}</span>' for c in cols) + '</div>'
P.append(f'''<section class="page">{head("ج · الألوان", "الدرجات والنِّسب")}
  <div class="lbl" style="margin-top:4mm">الدرجات</div>
  {strip([BAS, BAS2, BAS3, GRAY, '#A9AEBA'])}{strip(['#B5821A', GOLD, GOLD2, GOLD3, '#FBF2DC'])}{strip([CLAYT, CLAY, CLAY2, CLAY3, '#F6E7DC'])}{strip([PARCHDD, PARCHD, PARCH, PARCHL, '#FFFFFF'])}
  <div class="lbl" style="margin-top:6mm">ألوان وظيفية (للحالات فقط)</div>
  <div class="g2" style="gap:5mm">
    <div class="row"><div style="width:18mm;height:18mm;border-radius:50%;background:{PALM};flex:none"></div><div><div class="k" style="font-size:11pt">نخيل · التوثيق</div><p class="cap">محامي موثّق، دفعة تمّت، خطوة اكتملت</p><p class="cap lat" style="text-align:right">#2D6A4F · RGB 45 106 79 · CMYK 58 0 25 58</p></div></div>
    <div class="row"><div style="width:18mm;height:18mm;border-radius:50%;background:{EMBER};flex:none"></div><div><div class="k" style="font-size:11pt">جمر · الطوارئ</div><p class="cap">زر محامي الطوارئ، والمُهل الأقل من ٣ أيام</p><p class="cap lat" style="text-align:right">#D9412A · RGB 217 65 42 · CMYK 0 70 81 15</p></div></div>
  </div>
  <div class="lbl" style="margin-top:9mm">نسب الاستعمال</div>
  <div style="display:flex;height:18mm">
    <div class="c" style="width:50%;background:{PARCH};outline:.2mm solid {PARCHD};font-size:8.5pt;font-weight:600">رَقّ ٥٠٪</div>
    <div class="c" style="width:32%;background:{BAS};color:{PARCH};font-size:8.5pt;font-weight:600">بازلت ٣٢٪</div>
    <div class="c" style="width:8%;background:{CLAY};color:#fff;font-size:7pt">٨٪</div>
    <div class="c" style="width:6%;background:{GOLD};font-size:7pt">٦٪</div>
    <div class="c" style="width:4%;background:{LAP}"></div>
  </div>
  <p class="cap" style="margin-top:2mm">الشمس قليلة عن قصد. قاعدة ذهبية: <b>عنصر ذهبي واحد بكل نظرة</b>.</p>
  <div class="lbl" style="margin-top:8mm">تراكيب النص والأرضية</div>
  <div class="g3" style="gap:3mm">
    <div style="background:{PARCH};outline:.2mm solid {PARCHD};padding:3.5mm 4mm"><span class="k" style="font-size:10pt">بازلت على رَقّ</span><div class="cap">✓ ممتاز · ١٣٫٧ : ١</div></div>
    <div style="background:{BAS};padding:3.5mm 4mm"><span class="k" style="color:{PARCH};font-size:10pt">رَقّ على بازلت</span><div class="cap" style="color:#A9AEBA">✓ ممتاز</div></div>
    <div style="background:{BAS};padding:3.5mm 4mm"><span class="k" style="color:{GOLD};font-size:10pt">شمس على بازلت</span><div class="cap" style="color:#A9AEBA">✓ للعناوين</div></div>
    <div style="background:{GOLD};padding:3.5mm 4mm"><span class="k" style="font-size:10pt">بازلت على شمس</span><div class="cap" style="color:#5A4210">✓ للأزرار المميّزة</div></div>
    <div style="background:{EMBER};padding:3.5mm 4mm"><span class="k" style="color:#fff;font-size:10pt">أبيض على جمر</span><div class="cap" style="color:#FBD5CD">✓ للطوارئ</div></div>
    <div style="background:{PARCH};outline:.2mm solid {PARCHD};padding:3.5mm 4mm"><span class="k" style="color:{GOLD};font-size:10pt">شمس على رَقّ</span><div class="cap">✕ ممنوع · ضعيف</div></div>
  </div>
  <p class="cap" style="margin-top:4mm">قيم CMYK تقريبية. قبل أي طباعة كبيرة تُطابَق الألوان على بروفة مطبوعة من المطبعة.</p>
{fo("١١")}</section>''')

# ١٢ الشعار على الألوان
def onbg(bg, label, m=BAS, a=GOLD, texid=None, lc=GRAY, outline=False):
    t = tex(texid) if texid else ''
    o = f'outline:.2mm solid {PARCHD};' if outline else ''
    return f'<div class="c" style="height:44mm;background:{bg};{o}position:relative;overflow:hidden">{t}{lockh(62, f"--m:{m};--a:{a};position:relative")}<span class="cap" style="position:absolute;bottom:3mm;right:4mm;color:{lc}">{label}</span></div>'
P.append(f'''<section class="page">{head("ج · الألوان", "الشعار على الألوان")}
  <div class="g2" style="gap:4mm;margin-top:6mm">
    {onbg(PARCH, "الأساسي · بازلت على رَقّ", outline=True)}
    {onbg(BAS, "المعكوس · رَقّ على بازلت", PARCH, GOLD, "cunBas", "#A9AEBA")}
    {onbg(CLAY, "على الطين", PARCH, GOLD, "cunClay", "#F6DED2")}
    {onbg(GOLD, "على الشمس · المسمار الأوسط يصير رَقّاً", BAS, PARCH, None, "#5A4210")}
    {onbg("#FFFFFF", "أحادي · للختم والفاكس والحفر", BAS, BAS, None, GRAY, True)}
    {onbg(BAS, "أحادي معكوس", "#FFFFFF", "#FFFFFF", None, "#A9AEBA")}
  </div>
  <div class="lbl" style="margin-top:7mm">على الصور</div>
  <div class="g2" style="gap:4mm">
    <div class="c" style="height:44mm;position:relative;overflow:hidden;background:linear-gradient(165deg,#5A4A3A,#1C1E24 75%)"><div style="position:absolute;inset:0;background:radial-gradient(circle at 75% 20%, rgba(227,169,43,.4), transparent 45%)"></div>{lockh(62, f"--m:{PARCH};position:relative")}<span class="cap" style="position:absolute;bottom:3mm;right:4mm;color:#D0D3DA">✓ صورة غامقة وهادئة</span></div>
    <div class="c" style="height:44mm;position:relative;overflow:hidden;background:repeating-linear-gradient(115deg,#C9B79A 0 7mm,#8D7A5D 7mm 11mm,#E3D7C2 11mm 17mm)">{lockh(62, "position:relative")}<span class="cap" style="position:absolute;bottom:3mm;right:4mm;color:{BAS};background:{PARCH};padding:0 1.5mm">✕ صورة مزدحمة: استعمل أرضية سادة</span></div>
  </div>
{fo("١٢")}</section>''')

# ١٣ الممنوعات
def bad(content, label, bg=PARCHL):
    return f'<div><div class="c" style="height:38mm;background:{bg};overflow:hidden">{content}</div><p class="cap" style="margin-top:2mm">✕ {label}</p></div>'
P.append(f'''<section class="page">{head("ج · الألوان", "استعمالات ممنوعة", "الشعار يُستعمل من الملفات المعتمدة فقط، وما ينرسم أو ينكتب من جديد.")}
  <div class="g3" style="gap:5mm;margin-top:7mm">
    {bad(lockh(46, "transform:scaleX(1.4)"), "مطّ أو ضغط")}
    {bad(lockh(46, "--m:#6B2C91;--a:#22B5A3"), "ألوان غير معتمدة")}
    {bad(lockh(46, "transform:rotate(-12deg)"), "تدوير")}
    {bad(lockh(46, "filter:drop-shadow(1mm 1mm .8mm rgba(0,0,0,.45))"), "ظل أو توهّج أو تدرّج")}
    {bad(f'<div style="display:flex;align-items:flex-end;gap:3mm">{"<span style=\"font-family:serif;font-size:26pt;line-height:.8\">سند</span>"}{mark_w(16)}</div>', "كتابة الاسم بخط ثاني")}
    {bad(lockh(46, f"--a:{BAS}"), "إطفاء المسمار الذهبي")}
    {bad(lockh(46), "تباين ضعيف", BAS3)}
    {bad(f'<svg style="width:16mm;height:11.6mm" viewBox="0 0 17 12.3"><path fill="{BAS}" d="M2.5 0H5.5L4.5 2.5V10.5H3.5V2.5Z M10.5 0H13.5L12.5 2.5V10.5H11.5V2.5Z M17 8.7V12.3L14.5 11H0V10H14.5Z"/><path fill="{GOLD}" d="M6.5 0H9.5L8.5 2.5V10.5H7.5V2.5Z M8 -4l3 3h-6z"/></svg>', "إضافة عناصر (ميزان، تاج، نجمة…)")}
    {bad(f'<div style="display:flex;align-items:flex-end;gap:3mm">{wordmark(9)}{stele(14)}</div>', "تركيب الكلمة ويه المسلّة كشعار")}
  </div>
  <div class="note" style="margin-top:8mm"><p style="font-size:8.5pt">المسلّة رمز داخلي للتطبيق، ومو بديل للشعار. ما تنحط جنب كلمة «سند» كشعار، ولا تُستعمل على المطبوعات الرسمية بدل السين المسمارية.</p></div>
{fo("١٣")}</section>''')

# ١٤ الخطوط
P.append(f'''<section class="page">{head("د · الخطوط", "ثلاث أصوات", "كل خط إله دور واضح، وما يتبادلون الأدوار. الخطوط الثلاثة مجانية ومرخّصة للاستعمال التجاري (رخصة SIL المفتوحة).")}
  <div class="trow" style="border-color:{BAS}"><div><div class="lbl">صوت العلامة · العناوين</div><div class="k" style="font-size:12pt">Noto Kufi Arabic</div><p class="cap">عريض ٧٠٠ و٨٠٠. هندسي ومقصوص الأطراف، مثل المسامير.</p></div><div class="k" style="font-size:44pt;line-height:1.3">حقّك واضح</div></div>
  <div class="trow" style="border-color:{CLAY}"><div><div class="lbl">صوت الإنسان · النصوص والواجهات</div><div style="font-size:12pt;font-weight:600">IBM Plex Sans Arabic</div><p class="cap">عادي ٤٠٠، متوسط ٥٠٠، شبه عريض ٦٠٠. وللإنكليزي IBM Plex Sans.</p></div><div><div style="font-size:15pt;line-height:1.7">صوّر التبليغ أو العقد، وإحنا نشرحلك شنو مكتوب بيه وشنو المطلوب منك.</div><div class="lat" style="font-size:11pt;color:{GRAY};margin-top:2mm;text-align:right">Your lawyer, verified. Your price, upfront.</div></div></div>
  <div class="trow" style="border-color:{GOLD}"><div><div class="lbl">صوت المسلّة · الاقتباسات</div><div class="q" style="font-size:14pt">Amiri · أميري</div><p class="cap">نسخ كلاسيكي، فقط للاقتباسات والنصوص القانونية والتراثية.</p></div><div class="q" style="font-size:20pt;line-height:1.7">«ليأتِ المظلومُ الذي له قضيّة…»<div style="font-family:Plex;font-size:8pt;color:{GRAY};margin-top:1mm">من خاتمة شريعة حمورابي (بتصرّف)</div></div></div>
  <div class="rule" style="margin:9mm 0 6mm"></div>
  <div class="g2" style="gap:8mm"><div><div class="lbl">الأرقام</div><p>بالعربي الأرقام المشرقية (١٢٣)، وبالإنكليزي اللاتينية (123). الأرقام الكبيرة والأسعار تنكتب بالكوفي.</p></div>
  <div style="display:flex;align-items:baseline;gap:3mm;justify-content:flex-end"><span class="k" style="font-size:32pt">٢٥٬٠٠٠</span><span style="font-size:10pt;font-weight:600">دينار</span></div></div>
{fo("١٤")}</section>''')

# ١٥ التسلسل
lv = [('عرض كبير', 'كوفي ٨٠٠ · ٤٠pt', '<div class="k" style="font-size:40pt;line-height:1.3">سندك وقت الشدّة</div>'),
      ('عنوان', 'كوفي ٨٠٠ · ٢٢pt', '<div class="k" style="font-size:22pt;line-height:1.4">محامي موثّق بسعر معروف</div>'),
      ('عنوان فرعي', 'كوفي ٧٠٠ · ١٣pt', '<div class="k" style="font-size:13pt;font-weight:700;line-height:1.5">سند يشرحلك أي ورقة رسمية</div>'),
      ('مقدّمة', 'بلكس ٤٠٠ · ١٢pt', '<div style="font-size:12pt;line-height:1.7">احچي مشكلتك بصوتك أو اكتبها، ونوصلك بالمحامي المختص بمحافظتك.</div>'),
      ('نص', 'بلكس ٤٠٠ · ٩٫٥pt', '<div style="font-size:9.5pt;line-height:1.8;color:#44474F">كل محامي بسند يمرّ بتحقق من هوية النقابة قبل ما يظهر، والسعر يبين قبل ما تبدي، والمبلغ يبقى محجوز لحد ما تخلص الخدمة.</div>'),
      ('تسمية', 'بلكس ٦٠٠ · ٧٫٥pt', f'<div style="font-size:7.5pt;font-weight:600;color:{CLAYT}">محكمة الأحوال الشخصية · الكرخ</div>'),
      ('تنويه قانوني', 'بلكس ٤٠٠ · ٦٫٥pt', f'<div style="font-size:6.5pt;line-height:1.6;color:{GRAY}">المعلومات للتوعية العامة ولا تُعد استشارة قانونية. للحصول على رأي قانوني لحالتك تواصل مع محامٍ موثّق.</div>')]
P.append(f'''<section class="page">{head("د · الخطوط", "التسلسل الطباعي", "الأحجام للمطبوعات بالنقطة الطباعية (pt)، وكل سطر مطبوع بحجمه الحقيقي.")}
  <div style="margin-top:5mm">{''.join(f'<div style="display:grid;grid-template-columns:34mm 1fr;gap:5mm;padding:3.6mm 0;border-bottom:.25mm solid {PARCHDD};align-items:center"><div><div class="lbl" style="margin:0">{a}</div><span class="cap">{b}</span></div>{c}</div>' for a, b, c in lv)}</div>
  <div class="g2" style="gap:8mm;margin-top:7mm">
    <p>• محاذاة لليمين دائماً، بدون ضبط كامل (justify).<br>• التشكيل فقط إذا يمنع اللبس: «سَنَد».<br>• طول السطر بين ٥٥ و٨٠ حرف.</p>
    <p>• الكوفي ما ينزل تحت ١١pt بالطباعة.<br>• نقطة ذهبية صغيرة تسبق العناوين الصغيرة.<br>• ما نستعمل مائل أو تحته خط للتأكيد.</p>
  </div>
{fo("١٥")}</section>''')

# ١٦ المسلّة داخل التطبيق
P.append(f'''<section class="page">{head("هـ · النظام البصري", "المسلّة داخل التطبيق", "من برّا التطبيق «سند» تتوقّع بالسين المسمارية، ومن جوّا تتشكّل بالمسلّة. المسلّة هي اللغة الشكلية لكل الواجهات.")}
  <div style="display:grid;grid-template-columns:62mm 1fr;gap:10mm;margin-top:7mm;align-items:center">
    <div class="panel c" style="height:76mm;position:relative">
      <svg style="width:36mm;height:60mm" viewBox="12 4 24 40">
        <use href="#stele" x="12" y="4" width="24" height="40"/>
        <g fill="none" stroke="{CLAY}" stroke-width=".16" stroke-dasharray=".5 .4"><circle cx="24" cy="16" r="12"/><path d="M10 16H38M24 2V46"/></g>
      </svg>
    </div>
    <div>
      <div class="k" style="font-size:13pt">رمز المسلّة</div>
      <p>صورة مبسّطة للمسلّة: رأس نصف دائري، وشمس بأعلاها، وثلاث سطور قانون، وسطر قصير بالأسفل. نسبة العرض إلى الارتفاع <b>٣ : ٥</b>، ونصف قطر الرأس = نصف العرض.</p>
      <div class="lbl" style="margin-top:5mm">وين يُستعمل</div>
      <p>• أيقونة «الرئيسية» بشريط التنقّل<br>• شاشة البداية وشاشات الانتظار والتحميل<br>• الحالات الفارغة («ما عندك قضايا بعد»)<br>• بطاقة «سند يشرحلك» والبطاقات المميّزة</p>
      <div class="lbl" style="margin-top:5mm">وين ما يُستعمل</div>
      <p>• بدل الشعار على أي مطبوع أو إعلان أو أيقونة تطبيق</p>
    </div>
  </div>
  <div class="lbl" style="margin-top:9mm">إطار المسلّة: الشكل الأساسي للواجهات</div>
  <div style="display:flex;gap:6mm;align-items:flex-end">
    <div style="text-align:center">{stele_frame(24, 30, person(18, BAS, "position:absolute;bottom:0;left:3mm"))}<p class="cap" style="margin-top:2mm">صور المحامين</p></div>
    <div style="text-align:center">{stele_frame(36, 30, f'<div style="position:absolute;inset:0;padding:12mm 4mm 0;color:{PARCH}"><div class="k" style="font-size:8pt;color:{GOLD}">سند يشرحلك</div><div style="font-size:6pt">صوّر أي ورقة رسمية</div></div>', BAS)}<p class="cap" style="margin-top:2mm">البطاقات المميّزة</p></div>
    <div style="text-align:center">{stele_frame(16, 20, '', f'linear-gradient(170deg,#9AA6C8,{LAP})')}<p class="cap" style="margin-top:2mm">الصور المصغّرة</p></div>
    <div style="flex:1"><p><b>القاعدة:</b> نصف قطر الرأس = نصف عرض الإطار، والزوايا السفلية ١ مم بس. يعني الإطار دائماً «مسلّة» مهما تغيّر حجمه.</p>
    <p style="margin-top:2mm">الأزرار مدوّرة بالكامل، والبطاقات العادية زواياها ٢٫٥ مم. الإطار المسلّي مخصّص للأشياء المهمّة حتى تبقى مميّزة.</p></div>
  </div>
{fo("١٦")}</section>''')

# ١٧ النقش والسطور
P.append(f'''<section class="page bas" style="padding:0">{tex("cunBas")}
  <div class="lz" style="position:absolute;top:0;right:0;left:0;height:132mm;background:{PARCH};padding:22mm 18mm 0">
    {head("هـ · النظام البصري", "النقش المسماري وسطور المسلّة")}
    <div class="g2" style="gap:8mm;margin-top:4mm">
      <div><div class="k" style="font-size:12pt">النقش المسماري</div><p>مسامير صغيرة متناثرة بصفوف، مثل وجه المسلّة. يُستعمل كأرضية هادئة بلون قريب جداً من الخلفية، وما يكون أبداً بلون قوي.</p><p class="cap" style="margin-top:2mm">وحدة التكرار ٣٦ × ٢٤ مم، والمسمار بين ١٫٦ و٢٫٤ مم (بالحجم الحقيقي).</p></div>
      <div><div class="k" style="font-size:12pt">سطور المسلّة</div><p>خطوط أفقية رفيعة كل ٥ مم، مثل سطور النص المنقوش. أرضية لكل شي «مكتوب ورسمي»: العقود، والنماذج، والشهادات.</p><p class="cap" style="margin-top:2mm">سمك الخط ٠٫١٨ مم بلون #E4D9C4.</p></div>
    </div>
    <div class="g2" style="gap:8mm;margin-top:6mm">
      <div style="height:44mm;position:relative;overflow:hidden;background:{PARCHL};outline:.2mm solid {PARCHD}">{tex("cunParch")}</div>
      <div style="height:44mm;position:relative;overflow:hidden;background:{PARCHL};outline:.2mm solid {PARCHD};padding:5mm">{tex("lines")}<div class="q" style="position:relative;font-size:13pt;line-height:1.88">القانون مكتوب، وواضح، وقدّام الناس.</div></div>
    </div>
  </div>
  <div style="position:absolute;bottom:22mm;right:18mm;left:18mm;display:grid;grid-template-columns:1fr 1fr 1fr;gap:5mm">
    <div style="height:42mm;position:relative;overflow:hidden;background:{CLAY}">{tex("cunClay")}<span class="cap" style="position:absolute;bottom:2.5mm;right:3mm;color:#F6DED2">طين · الحملات والمناسبات</span></div>
    <div style="height:42mm;position:relative;overflow:hidden;background:{GOLD}">{tex("cunGold")}<span class="cap" style="position:absolute;bottom:2.5mm;right:3mm;color:#5A4210">شمس · العروض الخاصة فقط</span></div>
    <div style="height:42mm;position:relative;overflow:hidden;background:{BAS2};outline:.2mm solid {BAS3}">{tex("cunBas")}<span class="cap" style="position:absolute;bottom:2.5mm;right:3mm;color:#A9AEBA">بازلت · الأغلفة ورؤوس الشاشات</span></div>
  </div>
  <div style="position:absolute;top:142mm;right:18mm;left:18mm"><div class="k" style="font-size:15pt;color:{PARCH}">النقش على البازلت</div><p>النسخة الأساسية: لرأس الشاشات بالتطبيق، وشاشة البداية، وبطاقة العمل، والأغلفة.</p></div>
{fo("١٧", True)}</section>''')

# ١٨ الأيقونات
names = [('chat', 'استشارة كتابية'), ('mic', 'رسالة صوتية'), ('video', 'استشارة فيديو'), ('doc', 'مستند'), ('shield', 'محامي موثّق'), ('alert', 'طوارئ'),
         ('cal', 'موعد جلسة'), ('hour', 'مهلة قانونية'), ('lock', 'خزنة المستندات'), ('scan', 'سند يشرحلك'), ('calc', 'حاسبة الحقوق'), ('card', 'دفع مضمون'),
         ('home', 'الرئيسية (المسلّة)'), ('tag', 'عروض الأسعار'), ('q', 'سؤال بدون اسم'), ('hand', 'تعاون المحامين')]
cells = ''.join(f'<div style="text-align:center"><div class="c" style="height:15mm">{ic(n, 13 if n != "home" else 14, EMBER if n == "alert" else BAS, True, 2, EMBER if n == "alert" else (PALM if n == "shield" else GOLD))}</div><p class="cap" style="margin-top:1.5mm">{t}</p></div>' for n, t in names)
P.append(f'''<section class="page">{head("هـ · النظام البصري", "الأيقونات", "أيقونات خطّية على شبكة ٢٤ × ٢٤ وحدة وسمك ٢ وحدة، وأطراف مقصوصة مثل المسامير. وبكل أيقونة شمس صغيرة وحدة بس.")}
  <p class="cap">بالرسم: كل أيقونة ١٣ مم، يعني سمك الخط ١٫٠٨ مم.</p>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8mm 4mm;margin-top:8mm">{cells}</div>
  <div class="g2" style="gap:6mm;margin-top:10mm">
    <div style="border-top:.6mm solid {PALM};padding-top:3mm"><div class="k" style="font-size:11pt;color:{PALM}">نعم</div><p>خط واحد ثابت · شمس وحدة · أيقونة الرئيسية دائماً المسلّة · الأخضر للتوثيق والأحمر للطوارئ بس.</p></div>
    <div style="border-top:.6mm solid {EMBER};padding-top:3mm"><div class="k" style="font-size:11pt;color:{EMBER}">لا</div><p>أيقونات معبّأة أو ثلاثية الأبعاد · المطرقة والميزان والقيود · أكثر من لونين بالأيقونة.</p></div>
  </div>
{fo("١٨")}</section>''')

# ١٩ الصور
P.append(f'''<section class="page">{head("هـ · النظام البصري", "اتجاه الصور", "ناس حقيقيين من العراق، بلحظات حقيقية: إصغاء، وشرح، وارتياح بعد ما ينحل الهم. الضوء دافئ مثل شمس العصر، والظلال بلون البازلت.")}
  <div style="display:grid;grid-template-columns:1.3fr 1fr;grid-template-rows:60mm 60mm;gap:4mm;margin-top:7mm">
    <div style="grid-row:span 2;position:relative;overflow:hidden;background:linear-gradient(170deg,{GOLD3} 0%,{CLAY2} 48%,{BAS} 100%)">
      {person(44, BAS2, "position:absolute;bottom:0;right:8mm;opacity:.9")}{person(40, BAS, "position:absolute;bottom:0;left:8mm")}
      <span class="cap" style="position:absolute;top:4mm;right:4mm;color:{BAS};background:{PARCH};padding:.5mm 2mm">محامي وموكّل · لحظة إصغاء</span></div>
    <div style="position:relative;overflow:hidden;background:linear-gradient(150deg,{PARCHD},#C9B79A)">
      <div style="position:absolute;left:10mm;top:10mm;width:32mm;height:42mm;background:{PARCHL};transform:rotate(-7deg);box-shadow:0 1mm 3mm rgba(0,0,0,.15);padding:5mm">{tex("lines")}<div style="position:absolute;bottom:5mm;left:5mm;width:5mm;height:5mm;border-radius:50%;background:{GOLD}"></div></div>
      <span class="cap" style="position:absolute;top:4mm;right:4mm;color:{BAS};background:{PARCH};padding:.5mm 2mm">تفاصيل قريبة · ورقة وتوقيع</span></div>
    <div class="c" style="position:relative;overflow:hidden;background:{BAS}">{tex("cunBas")}
      {stele_frame(30, 44, person(26, BAS, "position:absolute;bottom:0;left:2mm"), f"linear-gradient(170deg,{GOLD2},{CLAY})", "position:relative;margin-top:10mm")}
      <span class="cap" style="position:absolute;top:4mm;right:4mm;color:{BAS};background:{PARCH};padding:.5mm 2mm">صورة شخصية بإطار المسلّة</span></div>
  </div>
  <p class="cap" style="margin-top:2mm">رسومات توضيحية للتكوين والإضاءة فقط، وتنبدل بتصوير حقيقي.</p>
  <div class="g2" style="gap:6mm;margin-top:7mm">
    <div style="border-top:.6mm solid {PALM};padding-top:3mm"><div class="k" style="font-size:11pt;color:{PALM}">نصوّر</div><p>ضوء طبيعي دافئ · وجوه مرتاحة وواثقة · أماكن عراقية حقيقية · ألوان تميل للرَّق والبازلت.</p></div>
    <div style="border-top:.6mm solid {EMBER};padding-top:3mm"><div class="k" style="font-size:11pt;color:{EMBER}">ما نصوّر</div><p>المطرقة والميزان · قيود وسجون · بكاء وخوف · صور جاهزة لناس مو من بيئتنا.</p></div>
  </div>
{fo("١٩")}</section>''')

# ٢٠ أيقونة التطبيق والشاشات
splash = phone(f'<div style="position:absolute;inset:0;background:{BAS}">{tex("cunBas")}</div>'
               f'<div style="position:absolute;top:30mm;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:5mm">{stele(26, f"--m:{BAS2};--a:{GOLD}")}{lockh(28, f"--m:{PARCH}")}'
               f'<div class="k" style="color:{PARCH};font-size:7.5pt;text-align:center;line-height:1.6">حقّك واضح،<br>ومحاميك قريب</div></div>', dark_top=True)
home = phone(home_hdr(), tiles(tile('alert', 'محامي طوارئ', '٢٤ ساعة · خلال دقائق', 'em', 16), tile('scan', 'سند يشرحلك', 'صوّر أي ورقة رسمية', 'dk', 16)),
             chips(['أحوال شخصية', 'جنائي', 'عقارات', 'عمل']), h('محامين قريبين منك', 'الكل'),
             '<div class="row" style="gap:2mm">' + lawyer_mini('سارة الكاظمي', '٢٥٬٠٠٠', True, 0) + lawyer_mini('حيدر العبيدي', '٣٠٬٠٠٠', False, 1) + '</div>', tabs=0)
case = phone(hdr('قضيتي · نفقة', 'محكمة الأحوال الشخصية · الكرخ'), deadline('٩ أيام', 'آخر موعد للاستئناف', 'نذكّرك قبلها بثلاث أيام', 70), h('مسار القضية'),
             timeline([('رفع الدعوى', '١٢ تشرين الثاني', 'dn'), ('الجلسة الأولى', '٢٦ تشرين الثاني · تأجيل', 'dn'), ('الجلسة الثانية', 'الأحد ١٤ كانون الأول · ٩:٠٠ ص', 'nw'), ('الحكم', '—', '')]),
             btn('راسل محاميك', icon='chat'), tabs=1)
P.append(f'''<section class="page">{head("و · التطبيقات", "أيقونة التطبيق والشاشات")}
  <div style="display:flex;gap:6mm;align-items:flex-end;margin-top:2mm">
    {appicon(32)}{appicon(32, PARCH, BAS).replace(f"background:{PARCH}", f"background:{PARCH};outline:.2mm solid {PARCHDD}")}{appicon(12)}
    <p class="cap" style="flex:1">الأيقونة: السين المسمارية بالرَّق على بازلت منقوش. الرمز = ٦٠٪ من عرض الأيقونة، ومنزّل قليلاً تحت المركز حتى يتوازن بصرياً. بالأحجام الصغيرة يختفي النقش. المربعات بحجمها الحقيقي: ٣٢ مم و١٢ مم.</p>
  </div>
  <div style="display:flex;justify-content:space-between;margin-top:8mm">{splash}{home}{case}</div>
  <p class="cap" style="margin-top:3mm">نماذج توضيحية (مو بالحجم الحقيقي): شاشة البداية، والرئيسية، ومتابعة القضية. لاحظ أيقونة «الرئيسية» = المسلّة. التفاصيل الكاملة لكل شاشة بملف «مميزات التطبيق وواجهاته».</p>
{fo("٢٠")}</section>''')

# ٢١ المطبوعات
P.append(f'''<section class="page">{head("و · التطبيقات", "المطبوعات الرسمية")}
  <div class="lbl" style="margin-top:2mm">بطاقة العمل · ٩٠ × ٥٠ مم · بالحجم الحقيقي</div>
  <div style="display:flex;gap:6mm">
    <div style="width:90mm;height:50mm;position:relative;overflow:hidden;flex:none;background:{BAS};box-shadow:0 .8mm 2.5mm rgba(28,30,36,.25)" class="c">{tex("cunBas")}{mark_w(34, f"--m:{PARCH};position:relative")}</div>
    <div style="width:90mm;height:50mm;background:{PARCHL};position:relative;flex:none;padding:6mm;box-shadow:0 .8mm 2.5mm rgba(28,30,36,.2)">
      <div style="position:absolute;top:6mm;left:6mm">{lockh(22)}</div>
      <div class="k" style="font-size:12pt;line-height:1.4">علي الربيعي</div>
      <div style="font-size:6.5pt;font-weight:600;color:{CLAYT}">محامٍ موثّق · الأحوال الشخصية</div>
      <div style="position:absolute;bottom:6mm;right:6mm;left:6mm;font-size:6.3pt;line-height:1.75;color:#44474F;display:flex;justify-content:space-between;align-items:flex-end"><div>بغداد · الكرّادة<br><span class="lat">0770 000 0000</span></div><div class="lat">sanad.app/ali</div></div>
      <div style="position:absolute;bottom:0;right:0;width:22mm;height:1.5mm;background:{GOLD}"></div>
    </div>
  </div>
  <p class="cap" style="margin-top:2mm">أمامي: بازلت منقوش والسين المسمارية بعرض ٣٤ مم. خلفي: رَقّ، هامش ٦ مم، وشريط شمسي ٢٢ × ١٫٥ مم. ورق مطفي ٣٥٠ غرام.</p>
  <div style="display:flex;gap:8mm;margin-top:7mm;align-items:flex-start">
    <div><div class="lbl">الورق الرسمي A4 · مقياس ١:٢</div>
      <div style="width:105mm;height:148.5mm;background:#FBF8F2;position:relative;box-shadow:0 .8mm 3mm rgba(28,30,36,.15);overflow:hidden">
        <div style="position:absolute;top:0;bottom:0;right:0;width:5mm;background:{BAS};overflow:hidden"></div>
        <div style="position:absolute;top:12mm;right:13mm">{lockh(round(54/2, 2))}</div>
        <div style="position:absolute;top:13mm;left:10mm;font-size:4.2pt;color:{GRAY};line-height:1.7;text-align:left">التاريخ ٤ / ١٢ / ٢٠٢٦<br>العدد س / ٢٠٢٦ / ١٤٨</div>
        <div style="position:absolute;top:32mm;right:13mm;left:10mm"><div style="font-size:5pt;font-weight:700;margin-bottom:2.5mm">إلى / السيد المحترم</div>
          <div style="display:flex;flex-direction:column;gap:1.6mm">{''.join(f'<div style="height:.8mm;background:{PARCHD};width:{w}%"></div>' for w in [100, 100, 82, 100, 64, 0, 100, 90, 55])}</div></div>
        <div style="position:absolute;bottom:8mm;right:13mm;left:10mm;border-top:.15mm solid {PARCHD};padding-top:2mm;display:flex;justify-content:space-between;font-size:3.8pt;color:{GRAY}"><span>بغداد · العراق</span><span class="lat">sanad.app · info@sanad.app</span></div>
      </div><p class="cap" style="margin-top:2mm">بالحقيقة: شريط بازلتي جانبي ١٠ مم، الشعار بعرض ٥٤ مم، والهوامش ٢٠ مم.</p></div>
    <div style="flex:1"><div class="lbl">الختم · بالحجم الحقيقي</div>
      <svg style="width:38mm;height:38mm" viewBox="0 0 38 38"><circle cx="19" cy="19" r="18.4" fill="none" stroke="{BAS}" stroke-width=".6"/><circle cx="19" cy="19" r="15.6" fill="none" stroke="{BAS}" stroke-width=".25"/>
        <use href="#mark" x="11" y="8.6" width="16" height="11.58" style="--m:{BAS};--a:{BAS}"/>
        <text x="19" y="26.4" text-anchor="middle" font-family="Kufi" font-weight="800" font-size="4" fill="{BAS}">سند</text>
        <text x="19" y="30.4" text-anchor="middle" font-family="Plex" font-weight="600" font-size="1.9" fill="{BAS}">بغداد · ٢٠٢٦</text></svg>
      <p class="cap" style="margin-top:2mm">قطر ٣٨ مم، لون واحد بازلتي.</p>
      <div class="lbl" style="margin-top:8mm">الظرف DL · مقياس ١:٤</div>
      <div style="width:55mm;height:27.5mm;background:#FBF8F2;position:relative;box-shadow:0 .8mm 3mm rgba(28,30,36,.15);overflow:hidden"><div style="position:absolute;top:3mm;right:3mm">{lockh(13.5)}</div><div style="position:absolute;bottom:0;left:0;right:0;height:2.5mm;background:{BAS}"></div></div>
      <p class="cap" style="margin-top:2mm">بالحقيقة ٢٢٠ × ١١٠ مم.</p></div>
  </div>
{fo("٢١")}</section>''')

# ٢٢ سوشال ولافتات
post = lambda bg, texid, eyebrow, ec, body, m, a: (f'<div style="aspect-ratio:1;position:relative;overflow:hidden;padding:5mm;background:{bg}">{tex(texid) if texid else ""}'
                                                   f'<div style="position:relative;font-size:6.5pt;font-weight:600;color:{ec}">{eyebrow}</div>{body}<div style="position:absolute;bottom:4mm;left:4mm">{lockh(14, f"--m:{m};--a:{a}")}</div></div>')
P.append(f'''<section class="page">{head("و · التطبيقات", "السوشال ميديا واللافتات")}
  <div class="lbl" style="margin-top:2mm">منشورات · مربّع ١:١</div>
  <div class="g3" style="gap:4mm">
    {post(BAS, "cunBas", "● حقّك اليوم", GOLD, f'<div class="k" style="position:relative;font-size:12pt;line-height:1.55;margin-top:3mm;color:{PARCH}">نفقة أطفالك حقّ إلهم، مو منّة من أحد.</div>', PARCH, GOLD)}
    {post(PARCHL, "lines", "تعرف حقّك؟", CLAYT, f'<div class="q" style="position:relative;font-size:12.5pt;line-height:1.8;margin-top:2mm">«ليأتِ المظلومُ الذي له قضيّة…»</div><div style="position:relative;font-size:6pt;color:{GRAY}">حمورابي · قبل ٣٧٠٠ سنة. واليوم: سند.</div>', BAS, GOLD)}
    {post(EMBER, None, "محامي طوارئ · ٢٤ ساعة", "#FBD5CD", f'<div class="k" style="position:relative;font-size:12pt;line-height:1.55;margin-top:3mm;color:#fff">بأي ساعة، محامي يوصلك خلال دقائق.</div>', "#fff", "#fff")}
  </div>
  <p class="cap" style="margin-top:2mm">الشعار بالزاوية السفلية اليسرى دائماً. الجمر لمحتوى الطوارئ فقط. أي معلومة قانونية تتراجع من محامي قبل النشر.</p>
  <div style="display:flex;gap:8mm;margin-top:8mm;align-items:flex-start">
    <div style="flex:1"><div class="lbl">لافتة المكتب الشريك · مقياس ١:١٠</div>
      <div style="width:120mm;height:40mm;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;padding:0 8mm;background:{BAS}">{tex("cunBas")}
        {lockh(62, f"--m:{PARCH};position:relative")}<div style="position:relative;text-align:left;color:{PARCH}"><div class="k" style="font-size:8pt;color:{GOLD}">مكتب شريك</div><div style="font-size:6pt;color:#A9AEBA">محامين موثّقين</div></div></div>
      <p class="cap" style="margin-top:2mm">بالحقيقة ١٢٠٠ × ٤٠٠ مم، والنقش المسماري يتكبّر بنفس النسبة.</p></div>
    <div style="width:44mm;flex:none"><div class="lbl">ملصق «محامٍ موثّق» · بالحجم الحقيقي</div>
      <svg style="width:44mm;height:44mm" viewBox="0 0 44 44"><circle cx="22" cy="22" r="22" fill="{BAS}"/><circle cx="22" cy="22" r="20.2" fill="none" stroke="{GOLD}" stroke-width=".35"/>
        <use href="#stele" x="17.2" y="6.5" width="9.6" height="16" style="--m:{PARCH};--a:#3FA572"/>
        <text x="22" y="29.5" text-anchor="middle" font-family="Kufi" font-weight="800" font-size="3.6" fill="{PARCH}">محامٍ موثّق</text>
        <text x="22" y="34" text-anchor="middle" font-family="Plex" font-weight="600" font-size="2.2" fill="{GOLD}">في سَنَد</text></svg>
      <p class="cap" style="margin-top:2mm">قطر ٤٤ مم. المسلّة بشمس خضراء = موثّق داخل سند.</p></div>
  </div>
  <div class="lbl" style="margin-top:7mm">الصورة الشخصية للحسابات</div>
  <div style="display:flex;gap:6mm;align-items:center">
    <div class="c" style="width:24mm;height:24mm;border-radius:50%;overflow:hidden;position:relative;background:{BAS}">{tex("cunBas")}{mark_w(13, f"--m:{PARCH};position:relative;margin-top:1mm")}</div>
    <div class="c" style="width:12mm;height:12mm;border-radius:50%;background:{BAS}">{mark_w(6.5, f"--m:{PARCH};margin-top:.5mm")}</div>
    <p class="cap" style="flex:1">الرمز = ٥٤٪ من القطر حتى ما ينقص منه شي بالقصّ الدائري.</p>
  </div>
{fo("٢٢")}</section>''')

# ٢٣ الغلاف الخلفي
P.append(f'''<section class="page bas" style="padding:0">{tex("cunBas")}
  <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center">
    {lockv(60, f"--m:{PARCH}")}<div class="k" style="font-size:13pt;color:{PARCH};margin-top:12mm">حقّك واضح، ومحاميك قريب</div>
  </div></section>''')

CSS = f'''{FONTS}
@page {{ size: 210mm 297mm; margin: 0; }}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; font-family: Plex, sans-serif; color: {BAS}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
p {{ margin: 0; font-size: 9.5pt; line-height: 1.8; color: #44474F; }}
b {{ font-weight: 600; color: inherit; }}
svg {{ overflow: visible; display: block; }}
.k {{ font-family: Kufi, sans-serif; font-weight: 800; }}
.q {{ font-family: Naskh, serif; }}
.lat {{ font-family: Lat, sans-serif; direction: ltr; unicode-bidi: isolate; }}
.muted {{ color: {GRAY}; }}
.page {{ width: 210mm; height: 297mm; position: relative; overflow: hidden; break-after: page; background: {PARCH}; padding: 22mm 18mm 26mm; }}
.page.bas {{ background: {BAS}; color: {PARCH}; }}
.page.bas p {{ color: #C9CCD3; }}
.tex {{ position: absolute; inset: 0; width: 100%; height: 100%; }}
.eyebrow {{ font-size: 7.5pt; font-weight: 600; color: {CLAYT}; display: flex; align-items: center; gap: 2.5mm; margin-bottom: 3mm; position: relative; }}
.bas .eyebrow {{ color: {GOLD2}; }}
.eyebrow i {{ display: block; width: 2.4mm; height: 2.4mm; border-radius: 50%; background: {GOLD}; }}
h2.t {{ font-family: Kufi; font-weight: 800; font-size: 26pt; line-height: 1.35; margin: 0 0 4mm; position: relative; }}
.lead {{ font-size: 11pt; line-height: 1.85; max-width: 160mm; position: relative; }}
.bas .lead {{ color: #D0D3DA; }}
.lbl {{ font-size: 7.5pt; font-weight: 600; color: {CLAYT}; margin-bottom: 2mm; }}
.cap {{ font-size: 7pt; line-height: 1.6; color: {GRAY}; }}
.rule {{ height: .25mm; background: {PARCHDD}; }}
.panel {{ background: {PARCHL}; }}
.note {{ background: {PARCHL}; padding: 4.5mm 6mm; border-right: 1mm solid {GOLD}; }}
.g2 {{ display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }}
.g3 {{ display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 5mm; }}
.c {{ display: flex; align-items: center; justify-content: center; }}
.row {{ display: flex; align-items: center; gap: 4mm; }}
.val {{ display: flex; gap: 5mm; padding: 4mm 0; border-bottom: .25mm solid {PARCHDD}; }}
.val .k {{ font-size: 18pt; width: 24mm; flex: none; }}
.dim {{ padding: 3mm 0; border-bottom: .25mm solid {PARCHDD}; }}
.dim .k {{ font-size: 12pt; }}
.trow {{ display: grid; grid-template-columns: 62mm 1fr; gap: 6mm; border-top: .6mm solid; padding-top: 5mm; margin-top: 7mm; }}
.fo {{ position: absolute; left: 18mm; right: 18mm; bottom: 10mm; display: flex; justify-content: space-between; align-items: center; font-size: 6.5pt; color: {GRAY}; }}
.fo .pg {{ font-family: Kufi; font-weight: 800; font-size: 9pt; color: {CLAYT}; }}
.fo .id {{ display: flex; align-items: center; gap: 2mm; }}
.bas .lz {{ color: {BAS}; }} .bas .lz p {{ color: #44474F; }} .bas .lz .eyebrow {{ color: {CLAYT}; }} .bas .lz .cap {{ color: {GRAY}; }}
.bas .fo {{ color: #8C8F98; }} .bas .fo .pg {{ color: {GOLD}; }}
{PHONE_CSS}
'''

HTML = (f'<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>سَنَد — الهوية البصرية</title><style>{CSS}</style></head><body>'
        f'<svg width="0" height="0" style="position:absolute"><defs>{defs_symbols()}{defs_patterns()}</defs></svg>' + ''.join(P) + '</body></html>')
open(os.path.join(HERE, 'identity.html'), 'w', encoding='utf-8').write(HTML)
print('identity.html', len(P), 'pages')
