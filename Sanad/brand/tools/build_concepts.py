# يبني concepts.html: خمس مقترحات شعار مرتبطة بمسلّة حمورابي (A4 أفقي 297×210 مم)
# التشغيل من مجلد Sanad/brand:  python3 tools/build_concepts.py && node render.cjs concepts.html SANAD-Logo-Concepts-Hammurabi.pdf 297 210
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import symbols, HERE

wm, lockH, lockV, *_ = symbols()

# ---------- الألوان ----------
BAS, BAS2, CLAY, GOLD, PARCH, PARCH2, LAP, INK = '#1C1E24', '#2A2D35', '#B8643A', '#E3A92B', '#F0E8DA', '#E4D9C4', '#1A3A8F', '#5E6472'

# ---------- نقشة مسمارية ----------
def wedge(x, y, s, ang):
    pts = [(-s/2, 0), (s/2, 0), (s*.12, s*.8), (s*.12, s*1.9), (-s*.12, s*1.9), (-s*.12, s*.8)]
    c, sn = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    return 'M' + ' L'.join(f'{x+px*c-py*sn:.2f} {y+px*sn+py*c:.2f}' for px, py in pts) + 'Z'
random.seed(7); cun = []
for r, yy in enumerate([3, 9, 15, 21]):
    x = 2 + (r % 2) * 3
    while x < 34:
        cun.append(wedge(x, yy - 1, random.choice([1.6, 2, 2.4]), random.choice([0, 0, 0, -90, -90, -45, 90])))
        x += random.choice([3.2, 4, 4.8, 6])
CUN = ' '.join(cun)

def tooth(x, top, base, hw=4, hh=7, tw=1.3):
    return f'M{x-hw} {top}H{x+hw}L{x+tw} {top+hh}V{base}H{x-tw}V{top+hh}Z'

# ---------- الشعارات الخمسة (شبكة 48 وحدة) ----------
MARKS = {
 # ١ المسلّة في جيبك: صورة المسلّة = شاشة الموبايل. سطور القانون فراغات، والسطر الأخير «زر الشاشة»
 'c1': ('12 4 24 40',
   f'<path fill-rule="evenodd" fill="var(--m,{BAS})" d="M12 44V16A12 12 0 0 1 36 16V44Z M16 24.5h16v2.6H16Z M16 30h16v2.6H16Z M16 35.5h16v2.6H16Z M20.5 40.4h7v1.6h-7Z"/>'
   f'<circle cx="24" cy="15" r="4.2" fill="var(--a,{GOLD})"/>'),
 # ٢ الحلقة والعصا: الحلقة ذهبية والعصا بازلتية، متشابكات
 'c2': ('10.5 3 27 41.5',
   f'<ellipse cx="24" cy="15" rx="11.2" ry="4.6" fill="none" stroke="var(--a,{GOLD})" stroke-width="3.2"/>'
   f'<rect x="21" y="4" width="6" height="40" fill="var(--m,{BAS})" stroke="var(--bg,{PARCH})" stroke-width="2" paint-order="stroke"/>'
   f'<path d="M12.8 15A11.2 4.6 0 0 0 35.2 15" fill="none" stroke="var(--bg,{PARCH})" stroke-width="5.2"/>'
   f'<path d="M12.8 15A11.2 4.6 0 0 0 35.2 15" fill="none" stroke="var(--a,{GOLD})" stroke-width="3.2"/>'
   f'<rect x="21" y="4" width="6" height="40" fill="none" stroke="none"/>'),
 # ٣ السين المسمارية: ثلاث مسامير واقفة على مسمار أفقي رأسه لليمين (اتجاه الكتابة العربية)
 'c3': ('3 9 42 32',
   f'<path fill="var(--m,{BAS})" d="{tooth(14,10,35.6)} {tooth(34,10,35.6)} M44 31V40.6L37 36.9H4V34.3H37Z"/>'
   f'<path fill="var(--a,{GOLD})" d="{tooth(24,10,35.6)}"/>'),
 # ٤ المشهد: نقش أعلى المسلّة. اثنين متقابلين (واقف وجالس) وبيناتهم الحلقة: أول استشارة بالتاريخ
 'c4': ('8 4 32 40',
   f'<path fill-rule="evenodd" fill="var(--m,{BAS})" d="M8 44V20A16 16 0 0 1 40 20V44Z '
   f'M18.8 20.5a2.8 2.8 0 1 0-5.6 0a2.8 2.8 0 1 0 5.6 0Z M13.5 24.6h5v15.4h-5Z '
   f'M33.8 22.2a2.8 2.8 0 1 0-5.6 0a2.8 2.8 0 1 0 5.6 0Z M28.5 26.2h5v9.8h-6V40h-3.5v-7.8h4.5Z"/>'
   f'<circle cx="22" cy="28.4" r="1.9" fill="var(--a,{GOLD})"/>'),
 # ٥ المسلّة تحچي: فقاعة محادثة بشكل المسلّة، ومؤشر «يكتب…» من ثلاث مسامير
 'c5': ('7 4 38 41',
   f'<path fill="var(--m,{BAS})" d="M8 38V20A16 16 0 0 1 40 20V38L44 44.5L31 38Z"/>'
   f'<path fill="var(--n,{PARCH})" d="{tooth(15.5,22,31.5,3,4.6,1)} {tooth(32.5,22,31.5,3,4.6,1)}"/>'
   f'<path fill="var(--a,{GOLD})" d="{tooth(24,22,31.5,3,4.6,1)}"/>'),
}
# نسبة العرض:الارتفاع لكل رمز
def ratio(k):
    vb = [float(v) for v in MARKS[k][0].split()]
    return vb[2] / vb[3]

defs = ''.join(f'<symbol id="{k}" viewBox="{vb}">{body}</symbol>' for k, (vb, body) in MARKS.items())

def mk(k, h_mm, style=''):
    w = h_mm * ratio(k)
    return f'<svg style="width:{w:.2f}mm;height:{h_mm}mm;{style}"><use href="#{k}"/></svg>'

def lock(k, h_mm, m=BAS, dot=GOLD, bg='#F6F0E4'):
    # الرمز + الكلمة: ارتفاع جسم الحروف = ٠٫٥٥ من ارتفاع الرمز
    wm_h = h_mm * .72; wm_w = wm_h * 2.4748
    return (f'<div style="display:flex;align-items:flex-end;gap:{h_mm*.22:.2f}mm;direction:rtl">'
            f'{mk(k, h_mm, f"--m:{m};--bg:{bg};--n:{PARCH}")}'
            f'<svg style="width:{wm_w:.2f}mm;height:{wm_h:.2f}mm;--m:{m};--a:{dot}"><use href="#wm" width="100%" height="100%"/></svg></div>')

CONCEPTS = [
 ('c1', 'المسلّة في جيبك', 'قبل ٣٧٠٠ سنة كانت المسلّة بالساحة، اليوم صارت بجيبك.',
  'المسلّة كانت «شاشة» بابل: حجرة طويلة رأسها مدوّر، ينقرا عليها القانون كل من يمر. وشكلها نفسه هو شكل شاشة الموبايل. الرمز يجمع الاثنين: صورة المسلّة، والشمس بأعلاها، وتحتها سطور القانون، والسطر الأخير القصير هو زر الشاشة.',
  ['رأس المسلّة المدوّر = إطار الشاشة', 'الشمس = شمش، رمز العدل بأعلى المسلّة', 'السطور = مواد القانون المكتوبة', 'السطر القصير = زر الشاشة، يعني «القانون بإيدك»'],
  'كل تطبيقات المحاماة تستعمل الميزان والمطرقة. هنا الرمز هو المسلّة نفسها وهي حاملة التطبيق، والفكرة تنفهم من أول نظرة.',
  'أقوى خيار كأيقونة تطبيق، وواضح حتى بحجم ٦ مم.'),
 ('c2', 'الحلقة والعصا', 'رمز العدل قبل الميزان بألف سنة.',
  'بأعلى المسلّة، شمش يسلّم حمورابي <b>حلقة وعصا</b>، وهي رموز الحكم والعدل بحضارة الرافدين. أغلب الناس يعرفون الميزان، بس رمز العدل العراقي الأصلي هو هذا. الرمز يلفّ الحلقة حول العصا بمنظور ثلاثي الأبعاد: نصها ورا العصا ونصها قدّامها، مثل الرابط بين المحامي والموكّل.',
  ['العصا = الحق المستقيم والقانون', 'الحلقة = الإحاطة والحماية والعهد', 'الحلقة الملفوفة على العصا = الرابطة بين الطرفين', 'الكل يشبه صولجان، رمز السلطة اللي صارت بإيد الناس'],
  'رمز عدالة عراقي أصيل، وما مستعمل بأي علامة تجارية قانونية معروفة. يعرّف الناس على تاريخهم.',
  'يحتاج سطر يشرح القصة بالحملات الأولى، حتى يتعرّف الناس على الرمز.'),
 ('c3', 'السين المسمارية', 'أول حرف من «سند»، مكتوب بأول كتابة بالتاريخ.',
  'المسلّة منقوشة بالخط المسماري، وكل علامة بيه مسامير ينطبع رأسها المثلث بالطين. الرمز يكتب حرف <b>السين</b> العربي بمسامير مسمارية: ثلاث أسنان واقفة على خط أفقي. ورأس المسمار الأفقي متّجه لليمين، يعني باتجاه الكتابة العربية، فهو جسر بين الكتابتين.',
  ['ثلاث مسامير = أسنان حرف السين', 'المسمار الأوسط ذهبي = الحق بالنص', 'المسمار الأفقي = خط القاعدة، رأسه باتجاه العربي', 'الكل حرف عربي بروح سومرية-بابلية'],
  'مزيج حرف عربي بالكتابة المسمارية ما شايفه بعلامة تجارية. حرف واحد يحمل الاسم والتاريخ.',
  'يحتاج دقّة بالحجم الصغير. تحت ٨ مم، المسامير تتبسّط.'),
 ('c4', 'المشهد', 'أول جلسة استشارة بالتاريخ، منقوشة على حجر.',
  'نقش أعلى المسلّة يبيّن اثنين متقابلين: حمورابي واقف، وشمش جالس يسلّمه رمز العدل. الرمز ياخذ صورة المسلّة، ويحفر بداخلها هذا المشهد بأبسط شكل: واقف وجالس، وبيناتهم الحلقة الذهبية. اليوم صار هذا هو المشهد اللي يصير بسند كل يوم: إنسان يسأل، ومختص يجاوب، وبيناتهم الحق.',
  ['صورة المسلّة = الإطار والأرضية', 'الواقف = الإنسان اللي جاي بقضيته', 'الجالس = المحامي اللي يسمع ويشرح', 'الحلقة الذهبية = الحق اللي ينتقل بيناتهم'],
  'الرمز يحكي قصة إنسانية مو أداة أو شكل هندسي، ويرتبط بالمسلّة مباشرة لكل من يعرف نقشها.',
  'غني بالتفاصيل، فأحلى بالأحجام الكبيرة. وبالأيقونة الصغيرة يحتاج نسخة مبسّطة.'),
 ('c5', 'المسلّة تحچي', 'القانون ما بقى حجر صامت، صار يحچي وياك.',
  'المسلّة صارت <b>فقاعة محادثة</b>: نفس الرأس المدوّر، وذيل صغير بالزاوية. وبداخلها مؤشر «يكتب…» المعروف بكل تطبيقات المحادثة، بس النقاط الثلاث صارت ثلاث مسامير مسمارية. يعني محاميك ديكتبلك بنفس الحروف اللي انكتب بيها أول قانون.',
  ['الفقاعة = الاستشارة والمحادثة', 'شكلها = المسلّة', 'المسامير الثلاثة = «يكتب…»', 'المسمار الذهبي = الكلمة اللي تنفعك'],
  'يجمع وظيفة التطبيق (المحادثة ويه محامي) والتاريخ بشكل واحد، وفيه لمسة ذكية تنحفظ.',
  'شكل الفقاعة مألوف بالتطبيقات، والتمييز كله بالمسامير، فلازم تبقى واضحة.'),
]

NUM = ['٠١', '٠٢', '٠٣', '٠٤', '٠٥']

def concept_page(i, c):
    k, name, tag, story, means, why, note = c
    li = ''.join(f'<li><i></i>{m}</li>' for m in means)
    return f'''
<section class="page">
  <div class="cpg">
    <div class="txt">
      <div class="num">{NUM[i]}</div>
      <h2>{name}</h2>
      <div class="tag">{tag}</div>
      <p class="story">{story}</p>
      <div class="lbl">يرمز إلى</div>
      <ul class="means">{li}</ul>
      <div class="lbl">ليش غير مطروق</div>
      <p>{why}</p>
      <div class="lbl">ملاحظة التصميم</div>
      <p>{note}</p>
    </div>
    <div class="vis">
      <div class="hero">
        <svg class="tex"><rect width="100%" height="100%" fill="url(#cunParch)"/></svg>
        {mk(k, 78, f"position:relative;--bg:#F6F0E4;--n:{PARCH}")}
        <span class="sz">الرمز بارتفاع ٧٨ مم</span>
      </div>
      <div class="row">
        <div class="tile bas"><svg class="tex"><rect width="100%" height="100%" fill="url(#cunBas)"/></svg>{mk(k, 30, f"position:relative;--m:{PARCH};--bg:{BAS};--n:{BAS}")}</div>
        <div class="tile clay c">
          <div class="appic">{mk(k, 13, f"--m:{PARCH};--bg:{BAS};--n:{BAS}")}</div>
          <div class="appic s">{mk(k, 4.6, f"--m:{PARCH};--bg:{BAS};--n:{BAS}")}</div>
        </div>
        <div class="tile wide">{lock(k, 15)}</div>
      </div>
      <div class="small">
        <span>أحجام صغيرة:</span>{mk(k, 12, f"--bg:{PARCH2};--n:{PARCH}")}{mk(k, 8, f"--bg:{PARCH2};--n:{PARCH}")}{mk(k, 6, f"--bg:{PARCH2};--n:{PARCH}")}<span class="cap">١٢ · ٨ · ٦ مم</span>
      </div>
    </div>
  </div>
  <div class="fo"><span>سند · مقترحات الشعار · مسلّة حمورابي</span><span class="pg">{NUM[i]} / ٠٥</span></div>
</section>'''

def compare_page():
    cols = ''
    for i, c in enumerate(CONCEPTS):
        k = c[0]
        cols += f'''<div class="cmp">
          <div class="n">{NUM[i]}</div><div class="nm">{c[1]}</div>
          <div class="cbox">{mk(k, 30, f"--bg:#F6F0E4;--n:{PARCH}")}</div>
          <div class="cbox dark">{mk(k, 16, f"--m:{PARCH};--bg:{BAS};--n:{BAS}")}</div>
          <div class="appic mid">{mk(k, 9, f"--m:{PARCH};--bg:{BAS};--n:{BAS}")}</div>
        </div>'''
    return f'''
<section class="page">
  <div class="eyebrow"><i></i>المقارنة</div>
  <h2 class="t">الخمسة جنب بعض</h2>
  <div class="cmpwrap">{cols}</div>
  <div class="rec">
    <div class="lbl" style="color:{GOLD}">ترشيحي</div>
    <p style="color:{PARCH};font-size:10.5pt;line-height:1.9"><b style="color:{GOLD}">٠١ «المسلّة في جيبك»</b> كشعار وأيقونة للتطبيق: أوضح فكرة، وأقوى بالحجم الصغير، ويكمّل القوس اللي عجبك بالنسخة السابقة. ويصير <b style="color:{GOLD}">٠٤ «المشهد»</b> رسمة سردية للحملات وشاشة البداية، و<b style="color:{GOLD}">٠٥</b> مؤشر «يكتب…» داخل المحادثات. هيچ تنبني عائلة كاملة من المسلّة.</p>
  </div>
  <div class="fo"><span>سند · مقترحات الشعار · مسلّة حمورابي</span><span class="pg">مقارنة</span></div>
</section>'''

HTML = f'''<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>سند — مقترحات الشعار: مسلّة حمورابي</title>
<style>
@font-face {{ font-family: Kufi; font-weight: 800; src: url(fonts/noto-kufi-arabic-arabic-800-normal.woff2); }}
@font-face {{ font-family: Kufi; font-weight: 700; src: url(fonts/noto-kufi-arabic-arabic-700-normal.woff2); }}
@font-face {{ font-family: Naskh; src: url(fonts/amiri-arabic-400-normal.woff2); }}
@font-face {{ font-family: Plex; font-weight: 400; src: url(fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2); unicode-range: U+0600-06FF, U+FB50-FDFF, U+FE70-FEFF; }}
@font-face {{ font-family: Plex; font-weight: 600; src: url(fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2); unicode-range: U+0600-06FF, U+FB50-FDFF, U+FE70-FEFF; }}
@font-face {{ font-family: Plex; font-weight: 400; src: url(fonts/ibm-plex-sans-latin-400-normal.woff2); unicode-range: U+0000-00FF; }}
@font-face {{ font-family: Plex; font-weight: 600; src: url(fonts/ibm-plex-sans-latin-600-normal.woff2); unicode-range: U+0000-00FF; }}
@page {{ size: 297mm 210mm; margin: 0; }}
* {{ box-sizing: border-box; }}
html, body {{ margin: 0; font-family: Plex, sans-serif; color: {BAS}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
p {{ margin: 0; font-size: 9pt; line-height: 1.8; color: #44474F; }}
b {{ font-weight: 600; color: {BAS}; }}
svg {{ display: block; overflow: visible; }}
.k {{ font-family: Kufi; font-weight: 800; }}
.page {{ width: 297mm; height: 210mm; position: relative; overflow: hidden; break-after: page; background: {PARCH}; padding: 16mm 16mm 20mm; }}
.dark {{ background: {BAS}; color: {PARCH}; }}
.tex {{ position: absolute; inset: 0; width: 100%; height: 100%; }}
.c {{ display: flex; align-items: center; justify-content: center; }}
.eyebrow {{ font-size: 7.5pt; font-weight: 600; color: {CLAY}; display: flex; align-items: center; gap: 2.5mm; margin-bottom: 2mm; }}
.eyebrow i {{ width: 2.2mm; height: 2.2mm; border-radius: 50%; background: {GOLD}; display: block; }}
h2.t {{ font-family: Kufi; font-weight: 800; font-size: 24pt; line-height: 1.35; margin: 0 0 4mm; }}
.lbl {{ font-size: 7.5pt; font-weight: 600; color: {CLAY}; margin: 4mm 0 1mm; }}
.cap {{ font-size: 7pt; color: {INK}; }}
.fo {{ position: absolute; left: 16mm; right: 16mm; bottom: 8mm; display: flex; justify-content: space-between; font-size: 6.5pt; color: {INK}; }}
.fo .pg {{ font-family: Kufi; font-weight: 800; color: {CLAY}; font-size: 8pt; }}
.dark .fo {{ color: #8C8F98; }}

.cpg {{ display: grid; grid-template-columns: 92mm 1fr; gap: 12mm; height: 100%; }}
.txt .num {{ font-family: Kufi; font-weight: 800; font-size: 40pt; line-height: 1; color: {GOLD}; }}
.txt h2 {{ font-family: Kufi; font-weight: 800; font-size: 24pt; line-height: 1.4; margin: 3mm 0 0; }}
.txt .tag {{ font-family: Naskh; font-size: 14pt; line-height: 1.6; color: {CLAY}; margin-bottom: 3mm; }}
.txt .story {{ font-size: 9.5pt; color: {BAS}; }}
.means {{ list-style: none; margin: 0; padding: 0; }}
.means li {{ font-size: 8.5pt; line-height: 1.75; color: #44474F; display: flex; gap: 2mm; align-items: baseline; }}
.means li i {{ width: 1.6mm; height: 1.6mm; border-radius: 50%; background: {GOLD}; display: block; flex: none; transform: translateY(-.4mm); }}
.vis {{ display: flex; flex-direction: column; gap: 4mm; }}
.hero {{ height: 112mm; background: #F6F0E4; position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; }}
.hero .sz {{ position: absolute; bottom: 3mm; left: 4mm; font-size: 6.5pt; color: {INK}; }}
.row {{ display: grid; grid-template-columns: 40mm 40mm 1fr; gap: 4mm; height: 40mm; }}
.tile {{ position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #F6F0E4; }}
.tile.bas {{ background: {BAS}; }}
.tile.clay {{ background: {CLAY}; gap: 4mm; }}
.appic {{ width: 22mm; height: 22mm; border-radius: 5mm; background: {BAS}; display: flex; align-items: center; justify-content: center; }}
.appic.s {{ width: 8mm; height: 8mm; border-radius: 1.8mm; }}
.appic.mid {{ width: 16mm; height: 16mm; border-radius: 3.6mm; margin: 0 auto; }}
.small {{ display: flex; align-items: flex-end; gap: 6mm; font-size: 7pt; color: {INK}; padding: 2mm 4mm; background: {PARCH2}; }}

.cmpwrap {{ display: grid; grid-template-columns: repeat(5, 1fr); gap: 5mm; margin-top: 4mm; }}
.cmp {{ display: flex; flex-direction: column; gap: 3mm; }}
.cmp .n {{ font-family: Kufi; font-weight: 800; font-size: 14pt; color: {GOLD}; line-height: 1; }}
.cmp .nm {{ font-family: Kufi; font-weight: 800; font-size: 11pt; }}
.cbox {{ height: 40mm; background: #F6F0E4; display: flex; align-items: center; justify-content: center; }}
.cbox.dark {{ height: 26mm; background: {BAS}; }}
.rec {{ position: absolute; left: 16mm; right: 16mm; bottom: 18mm; background: {BAS}; padding: 6mm 8mm; }}
</style></head><body>
<svg width="0" height="0" style="position:absolute"><defs>
  <symbol id="mark" viewBox="8 4 32 36"><path fill="var(--m,#1A3A8F)" d="M8 40V20A16 16 0 0 1 40 20V40H32V20A8 8 0 0 0 16 20V40Z"/><circle cx="24" cy="20" r="4" fill="var(--a,#E9A21A)"/></symbol>
  {wm}
  {defs}
  <pattern id="cunParch" width="36" height="24" patternUnits="userSpaceOnUse" patternTransform="scale(3.7795)"><path d="{CUN}" fill="#EBE2D0"/></pattern>
  <pattern id="cunBas" width="36" height="24" patternUnits="userSpaceOnUse" patternTransform="scale(3.7795)"><path d="{CUN}" fill="#25282F"/></pattern>
  <pattern id="cunClay" width="36" height="24" patternUnits="userSpaceOnUse" patternTransform="scale(3.7795)"><path d="{CUN}" fill="#C06E44"/></pattern>
</defs></svg>

<!-- الغلاف -->
<section class="page dark" style="padding:0">
  <svg class="tex"><rect width="100%" height="100%" fill="url(#cunBas)"/></svg>
  <!-- صورة المسلّة الكبيرة -->
  <svg style="position:absolute;left:30mm;top:22mm;width:72mm;height:190mm" viewBox="0 0 72 190">
    <path d="M0 190V36A36 36 0 0 1 72 36V190Z" fill="#23262D"/>
    <path d="M6 190V38A30 30 0 0 1 66 38V190" fill="none" stroke="#30343C" stroke-width=".4"/>
    <circle cx="36" cy="30" r="8" fill="{GOLD}"/>
    <g fill="#30343C">{''.join(f'<rect x="10" y="{y}" width="52" height="1.4"/>' for y in range(70, 190, 7))}</g>
  </svg>
  <div style="position:absolute;right:18mm;top:28mm;width:140mm">
    <svg style="width:37.1mm;height:15mm;--m:{PARCH};--a:{GOLD}"><use href="#wm" width="100%" height="100%"/></svg>
    <div class="k" style="font-size:34pt;line-height:1.45;margin-top:16mm;color:{PARCH}">خمس مداخل<br>إلى المسلّة</div>
    <div style="font-family:Naskh;font-size:15pt;color:{GOLD};margin-top:4mm">مقترحات شعار «سند» من أوّل قانون مكتوب بالتاريخ</div>
    <p style="color:#9FA3AD;margin-top:10mm;max-width:120mm">كل مقترح ياخذ جزء حقيقي من مسلّة حمورابي (شكلها، رمزها، كتابتها، نقشها، وفكرتها) ويحوّله لشعار تطبيق معاصر.</p>
  </div>
  <div style="position:absolute;right:18mm;bottom:12mm;font-size:7pt;color:#8C8F98">سند · مقترحات الشعار · كانون الأول ٢٠٢٦</div>
</section>

<!-- المصدر: المسلّة -->
<section class="page">
  <div style="display:grid;grid-template-columns:1fr 92mm;gap:14mm;height:100%">
    <div>
      <div class="eyebrow"><i></i>المصدر</div>
      <h2 class="t">مسلّة حمورابي</h2>
      <p style="font-size:10pt;color:{BAS};max-width:140mm">من أقدم وأشهر القوانين المكتوبة بالعالم، انكتبت بأرض العراق. حجرة بازلت سودة نُصبت بمكان عام، حتى أي إنسان مظلوم يجي ويُقرأ عليه القانون ويعرف حقّه.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:3mm 10mm;margin-top:8mm">
        <div><div class="lbl">متى</div><p>حوالي ١٧٥٤ قبل الميلاد، بعهد الملك حمورابي، سادس ملوك سلالة بابل الأولى.</p></div>
        <div><div class="lbl">المادة والحجم</div><p>بازلت أسود، ارتفاعها حوالي ٢٫٢٥ متر، ورأسها مدوّر.</p></div>
        <div><div class="lbl">النقش بالأعلى</div><p>حمورابي واقف قدّام شمش، إله الشمس والعدل، وشمش يمدّله الحلقة والعصا، رموز الحكم والعدل.</p></div>
        <div><div class="lbl">النص</div><p>كتابة مسمارية باللغة الأكدية، بيها حوالي ٢٨٢ مادة قانونية، بين مقدّمة وخاتمة.</p></div>
        <div><div class="lbl">وين هي اليوم</div><p>اكتُشفت سنة ١٩٠١ بمدينة سوسة (شوش)، ومحفوظة اليوم بمتحف اللوفر بباريس.</p></div>
        <div><div class="lbl">ليش تهم «سند»</div><p>فكرتها نفس فكرة سند: القانون مكتوب، وواضح، وقدّام الناس.</p></div>
      </div>
      <div class="lbl" style="margin-top:9mm">ألوان هذا الاتجاه</div>
      <div style="display:flex;gap:0;height:22mm">
        <div style="flex:2.2;background:{BAS};color:{PARCH};padding:3mm 4mm;font-size:7.5pt;display:flex;flex-direction:column;justify-content:space-between"><b style="color:{PARCH}" class="k">بازلت المسلّة</b><span style="direction:ltr;text-align:right">#1C1E24</span></div>
        <div style="flex:1;background:{GOLD};padding:3mm 4mm;font-size:7.5pt;display:flex;flex-direction:column;justify-content:space-between"><b class="k">شمس شمش</b><span style="direction:ltr;text-align:right">#E3A92B</span></div>
        <div style="flex:1;background:{CLAY};color:#fff;padding:3mm 4mm;font-size:7.5pt;display:flex;flex-direction:column;justify-content:space-between"><b class="k" style="color:#fff">طين اللوح</b><span style="direction:ltr;text-align:right">#B8643A</span></div>
        <div style="flex:1.4;background:#F6F0E4;outline:.2mm solid {PARCH2};padding:3mm 4mm;font-size:7.5pt;display:flex;flex-direction:column;justify-content:space-between"><b class="k">رَقّ</b><span style="direction:ltr;text-align:right">#F0E8DA</span></div>
        <div style="flex:.8;background:{LAP};color:#fff;padding:3mm 4mm;font-size:7.5pt;display:flex;flex-direction:column;justify-content:space-between"><b class="k" style="color:#fff">لازورد</b><span style="direction:ltr;text-align:right">ثانوي</span></div>
      </div>
    </div>
    <!-- رسم مبسّط للمسلّة مع تسميات -->
    <div style="position:relative">
      <svg style="position:absolute;left:14mm;top:6mm;width:60mm;height:172mm" viewBox="0 0 60 172">
        <path d="M0 172V30A30 30 0 0 1 60 30V172Z" fill="{BAS}"/>
        <path d="M5 62V30A25 25 0 0 1 55 30V62Z" fill="#2A2D35"/>
        <circle cx="30" cy="16" r="4" fill="{GOLD}"/>
        <!-- حمورابي واقف -->
        <circle cx="17" cy="33" r="3" fill="#3B3F48"/><rect x="14" y="37" width="6" height="22" fill="#3B3F48"/>
        <!-- شمش جالس -->
        <circle cx="43" cy="35" r="3" fill="#3B3F48"/><path d="M40 39h6v14h-8v6h-4V49h6Z" fill="#3B3F48"/>
        <path d="M2 61L58 61" stroke="#3B3F48" stroke-width=".5"/>
        <circle cx="29" cy="45" r="2.2" fill="none" stroke="{GOLD}" stroke-width="1"/><rect x="28.4" y="47" width="1.2" height="8" fill="{GOLD}"/>
        <g fill="#30343C">{''.join(f'<rect x="6" y="{y}" width="48" height="1" />' for y in range(68, 170, 4))}</g>
      </svg>
      <div style="position:absolute;right:0;top:10mm;width:20mm;font-size:7pt;line-height:1.5;color:{INK}"><b>الشمس</b><br>شمش، إله العدل</div>
      <div style="position:absolute;right:0;top:40mm;width:20mm;font-size:7pt;line-height:1.5;color:{INK}"><b>المشهد</b><br>واقف وجالس، والحلقة والعصا</div>
      <div style="position:absolute;right:0;top:100mm;width:20mm;font-size:7pt;line-height:1.5;color:{INK}"><b>النص</b><br>سطور مسمارية، ٢٨٢ مادة</div>
      <div style="position:absolute;left:0;top:2mm;width:14mm;font-size:7pt;line-height:1.5;color:{INK}"><b>الرأس</b><br>مدوّر</div>
      <div style="position:absolute;left:0;bottom:24mm;width:14mm;font-size:7pt;line-height:1.5;color:{INK}"><b>البازلت</b><br>أسود</div>
      <div class="cap" style="position:absolute;bottom:14mm;left:14mm;width:60mm;text-align:center">رسم مبسّط للتوضيح، مو بالمقياس</div>
    </div>
  </div>
  <div class="fo"><span>سند · مقترحات الشعار · مسلّة حمورابي</span><span class="pg">المصدر</span></div>
</section>

{''.join(concept_page(i, c) for i, c in enumerate(CONCEPTS))}
{compare_page()}
</body></html>'''

open(os.path.join(HERE, 'concepts.html'), 'w', encoding='utf-8').write(HTML)
print('concepts.html ok')
