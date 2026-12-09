# Builds the dudu brand identity book (A4 landscape, measured in mm) as HTML, rendered to PDF.
import math, os

HERE = os.path.dirname(os.path.abspath(__file__))

# ------------------------------------------------------------------ palette
VIOLET, BLUE, MINT, INK, CLOUD, WHITE = "#6C5CFF", "#3D7BFF", "#2DE3B3", "#0E1020", "#F4F5FA", "#FFFFFF"
CORAL, SUN, SLATE = "#FF6B87", "#FFC145", "#697088"


def cmyk(h):
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
    k = 1 - max(r, g, b)
    if k >= 1: return (0, 0, 0, 100)
    c, m, y = ((1 - x - k) / (1 - k) for x in (r, g, b))
    return tuple(round(v * 100) for v in (c, m, y, k))


def rgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


# ------------------------------------------------------------------ logo (200-unit grid)
def squircle(n=5, cx=100, cy=100, r=100):
    pts = []
    for i in range(0, 360, 3):
        t = math.radians(i); c, s = math.cos(t), math.sin(t)
        pts.append(f"{cx + r * math.copysign(abs(c) ** (2 / n), c):.2f},{cy + r * math.copysign(abs(s) ** (2 / n), s):.2f}")
    return "M" + " L".join(pts) + "Z"


SQ = squircle()
_gid = [0]


def face(fg=WHITE, smile=MINT, expr="smile"):
    """The dudu face: two d's are the eyes, the u is the smile."""
    eyes = {
        "smile": [(74, 92), (120, 92)], "down": [(74, 98), (120, 98)],
    }.get(expr, [(74, 92), (120, 92)])
    out = []
    for i, (x, y) in enumerate(eyes):
        if expr == "wink" and i == 0:
            out.append(f'<path d="M62 {y + 2} Q74 {y - 8} 86 {y + 2}" fill="none" stroke="{fg}" stroke-width="10" stroke-linecap="round"/>'
                       f'<rect x="{x + 9}" y="{y - 36}" width="11" height="49" rx="5.5" fill="{fg}"/>')
            continue
        out.append(f'<circle cx="{x}" cy="{y}" r="13" fill="{fg}"/><rect x="{x + 9}" y="{y - 36}" width="11" height="49" rx="5.5" fill="{fg}"/>')
    mouth = {
        "smile": f'<path d="M66 124 Q100 156 134 124" fill="none" stroke="{smile}" stroke-width="13" stroke-linecap="round"/>',
        "wink": f'<path d="M66 124 Q100 156 134 124" fill="none" stroke="{smile}" stroke-width="13" stroke-linecap="round"/>',
        "down": f'<path d="M80 136 H120" stroke="{smile}" stroke-width="13" stroke-linecap="round"/><path d="M100 150 V176 M90 167 L100 177 L110 167" stroke="{smile}" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
        "wow": f'<ellipse cx="100" cy="138" rx="13" ry="15" fill="none" stroke="{smile}" stroke-width="11"/>',
        "sad": f'<path d="M72 146 Q100 120 128 146" fill="none" stroke="{smile}" stroke-width="13" stroke-linecap="round"/>',
    }[expr]
    return "".join(out) + mouth


def icon(w="40mm", bg="grad", fg=WHITE, smile=MINT, expr="smile", extra=""):
    _gid[0] += 1
    g = f"g{_gid[0]}"
    defs = f'<defs><linearGradient id="{g}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="200"><stop offset="0" stop-color="{VIOLET}"/><stop offset="1" stop-color="{BLUE}"/></linearGradient></defs>'
    fill = f"url(#{g})" if bg == "grad" else bg
    shape = "" if bg == "none" else f'<path d="{SQ}" fill="{fill}"/>'
    return f'<svg direction="ltr" viewBox="0 0 200 200" style="width:{w};height:{w};display:block{extra}">{defs}{shape}{face(fg, smile, expr)}</svg>'


def word(size="14mm", color=INK, weight=700):
    return f'<span class="wm" style="font-size:{size};color:{color};font-weight:{weight}">dudu</span>'


def lockup(h="14mm", color=INK, bg="grad", fg=WHITE, smile=MINT):
    return f'<div class="lock" style="gap:calc({h} * .32)">{icon(h, bg, fg, smile)}{word(f"calc({h} * .78)", color)}</div>'


# ------------------------------------------------------------------ UI pieces (phone mockups)
LUCIDE = {
    "search": '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    "download": '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    "home": '<path d="M4 11l8-7 8 7v9H4z"/>',
    "tabs": '<rect x="4" y="4" width="16" height="16" rx="4"/>',
    "menu": '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    "back": '<path d="M9 6l6 6-6 6"/>',
    "fwd": '<path d="M15 6l-6 6 6 6"/>',
    "shield": '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
    "lock": '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    "play": '<path d="M7 5l12 7-12 7z" fill="currentColor"/>',
    "pause": '<path d="M8 5v14M16 5v14"/>',
    "max": '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    "x": '<path d="M6 6l12 12M18 6L6 18"/>',
    "film": '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 4v16M17 4v16M3 12h18"/>',
    "music": '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    "zap": '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    "check": '<path d="M5 12l5 5 9-10"/>',
    "folder": '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    "clip": '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/>',
    "bell": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/>',
}


def ico(n, size="3.6mm", color="currentColor", sw=1.9):
    return f'<svg direction="ltr" viewBox="0 0 24 24" style="width:{size};height:{size};flex:none;color:{color}" fill="none" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{LUCIDE[n]}</svg>'


def phone(inner, dark=False, label=""):
    cls = "phone dark" if dark else "phone"
    return f'''<div class="pwrap"><div class="{cls}"><div class="notch"></div><div class="status"><span>9:41</span><span class="sicons">▮▮▮ ◔</span></div>{inner}</div>{f'<div class="plabel">{label}</div>' if label else ''}</div>'''


def screen_home(dark=False):
    tiles = "".join(f'<div class="tile"><div class="tico" style="background:{c}">{t}</div><span>{n}</span></div>' for n, t, c in [
        ("يوتيوب", "▶", "#FF4E45"), ("X", "𝕏", "#14171A"), ("ويكيبيديا", "W", "#6B7280"), ("الأخبار", "N", "#3D7BFF"),
        ("انستغرام", "◎", "#E1306C"), ("تيك توك", "♪", "#111"), ("ريديت", "r", "#FF5700"), ("المزيد", "+", "#9AA0B8")])
    return f'''<div class="scr">
<div class="hero-logo">{icon("15mm")}<div class="hl-name">dudu</div></div>
<div class="search">{ico("search")}<span>ابحث أو اكتب رابطًا</span></div>
<div class="tiles">{tiles}</div>
<div class="stat"><div><b>1,284</b><span>إعلان محجوب</span></div><div><b>3.2 GB</b><span>تم تحميله</span></div></div>
<div class="toolbar">{ico("fwd")}{ico("back")}{ico("home")}<div class="tabn">3</div>{ico("menu")}</div></div>'''


def screen_browser():
    return f'''<div class="scr">
<div class="abar"><div class="shieldchip">{ico("shield", "3.2mm", MINT)}<b>12</b></div><div class="url">{ico("lock", "2.8mm", MINT)}<span>video-site.com/watch</span></div>
<div class="dlbtn">{ico("download", "3.4mm", "#04281F", 2.3)}</div><div class="tabn">3</div></div>
<div class="page"><div class="ptitle"></div><div class="ptitle s"></div>
<div class="inline">{icon("9mm", "none", "rgba(255,255,255,.16)", "rgba(255,255,255,.16)", extra=";position:absolute;left:50%;top:44%;transform:translate(-50%,-50%) scale(2.2)")}
<div class="ictl"><div class="ib">{ico("download", "2.8mm", WHITE)}</div><div class="ib">{ico("x", "2.8mm", WHITE)}</div></div>
<div class="iplay">{ico("pause", "4.4mm", WHITE, 2.6)}</div>
<div class="iseek"><span>1:24</span><div class="bar"><i style="width:38%"></i></div><span>3:40</span>{ico("max", "2.8mm", WHITE)}</div></div>
<div class="pline"></div><div class="pline"></div><div class="pline s"></div>
<div class="cards"><div class="pc"></div><div class="pc"></div></div></div>
<div class="toolbar">{ico("fwd")}{ico("back")}{ico("home")}<div class="tabn">3</div>{ico("menu")}</div></div>'''


def screen_sheet():
    rows = "".join(f'''<div class="q{' on' if i == 0 else ''}"><div class="radio"></div><div class="qt"><b>{q}</b>{f'<em>{t}</em>' if t else ''}<span>{d}</span></div><div class="qs"><b>{s}</b><span>MP4</span></div></div>'''
                   for i, (q, t, d, s) in enumerate([("1080p", "FHD", "1920×1080 · 60fps · H.264 + AAC", "182 MB"),
                                                      ("720p", "HD", "1280×720 · 30fps · H.264 + AAC", "96 MB"),
                                                      ("480p", "", "854×480 · H.264 + AAC", "51 MB")]))
    return f'''<div class="scr dim"><div class="page ghost"></div>
<div class="sheet"><div class="grab"></div>
<div class="sh-head"><div class="thumb">{ico("film", "4mm", WHITE)}</div><div><b>رحلة إلى الجبال · فيلم وثائقي</b><span>12:48 · video-site.com</span></div></div>
<div class="seg"><div class="on">{ico("film", "3mm", WHITE)}فيديو</div><div>{ico("music", "3mm")}صوت فقط</div></div>
{rows}
<div class="cta">{ico("download", "3.4mm", "#04281F", 2.3)}تحميل 1080p · 182 MB</div></div></div>'''


def screen_downloads(dark=True):
    items = "".join(f'''<div class="di"><div class="dth" style="background:{c}">{ico(i, "3.6mm", WHITE)}</div><div class="dtx"><b>{n}</b><span>{s}</span>{f'<div class="bar"><i style="width:{p}%"></i></div>' if p < 100 else ''}</div>
<div class="dst">{ico("check", "3.4mm", MINT, 2.4) if p >= 100 else f'<b>{p}%</b>'}</div></div>''' for n, s, p, c, i in [
        ("رحلة إلى الجبال 1080p", "84 MB من 182 MB · 6.4 MB/ث", 46, "linear-gradient(135deg,#6C5CFF,#3D7BFF)", "film"),
        ("أغنية الصباح · MP3 320", "9.6 MB من 12 MB · 2.1 MB/ث", 80, "linear-gradient(135deg,#2DE3B3,#18A9B9)", "music"),
        ("درس البرمجة 720p", "96 MB · مكتمل", 100, "linear-gradient(135deg,#FF6B87,#FF9F5A)", "film"),
        ("كتاب.pdf", "4.2 MB · مكتمل", 100, "linear-gradient(135deg,#697088,#9AA0B8)", "folder")])
    return f'''<div class="scr">
<div class="dhead"><b>التحميلات</b></div>
<div class="paste"><div class="pin">{ico("clip", "3.2mm", VIOLET)}<span>الصق رابط فيديو من يوتيوب، X أو أي موقع</span></div></div>
<div class="speed">{ico("zap", "5mm", WHITE)}<div><b>8.5 MB/ث</b><span>2 قيد التحميل · المسرّع يعمل</span></div></div>
<div class="chips"><span class="on">الكل</span><span>جارية</span><span>فيديو</span><span>ملفات</span></div>
{items}</div>'''


def screen_player():
    return f'''<div class="scr player">{icon("30mm", "none", "rgba(255,255,255,.07)", "rgba(255,255,255,.07)", extra=";position:absolute;left:50%;top:46%;transform:translate(-50%,-50%)")}
<div class="ptop"><div class="pb">{ico("x", "3mm", WHITE)}</div><span>رحلة إلى الجبال</span><div class="pdl">{ico("download", "3mm", "#04281F", 2.3)}تحميل</div></div>
<div class="pmid"><div class="pb">{ico("fwd", "3.4mm", WHITE)}</div><div class="pbig">{ico("pause", "6mm", WHITE, 2.6)}</div><div class="pb">{ico("back", "3.4mm", WHITE)}</div></div>
<div class="pbot"><div class="bar"><i style="width:62%"></i></div><div class="ptime"><span>8:02</span><span>12:48</span></div></div></div>'''


# ------------------------------------------------------------------ pages
def page(body, n, title="", dark=False, cls=""):
    head = f'<div class="ph"><span class="sec">{title}</span><span class="pn">{n:02d}</span></div>' if title else ""
    foot = f'<div class="pf">{lockup("4.2mm", WHITE if dark else INK)}<span>دليل الهوية البصرية · 2026</span></div>' if title else ""
    return f'<section class="pg {"dk" if dark else ""} {cls}">{head}{body}{foot}</section>'


P = []

# 1 cover
P.append(f'''<section class="pg cover">
<div class="cv-glow"></div>
<div class="cv-in">{icon("62mm", extra=";filter:drop-shadow(0 6mm 10mm rgba(20,10,80,.45))")}
<div class="cv-t"><div class="cv-name">dudu</div><div class="cv-ar">دودو</div>
<div class="cv-sub">دليل الهوية البصرية</div><div class="cv-tag">تصفّح. شغّل. حمّل. ببسمة.</div></div></div>
<div class="cv-foot"><span>الإصدار 1.0</span><span>ديسمبر 2026</span></div></section>''')

# 2 the brand
P.append(page(f'''<div class="two">
<div class="col">
<h1>من هو dudu؟</h1>
<p class="lead">dudu متصفح ومشغّل فيديو ومدير تحميل في تطبيق واحد. تتصفح، يشتغل الفيديو فورًا بمكانه، وتحمّله بالجودة اللي تريدها، بلا إعلانات مزعجة.</p>
<h3>الاسم</h3>
<p>«دو·دو» مقطعان متكرران؛ اسم قصير، سهل النطق بكل اللغات، ونغمته مرحة. التكرار هو روح العلامة: نقرة.. ونقرة، تصفّح.. وتحميل.</p>
<h3>الفكرة الأساسية</h3>
<p>الشعار وجه مبتسم مرسوم من حروف الاسم نفسه: حرفا <b>d</b> هما العينان، وحرف <b>u</b> هو الابتسامة. العلامة ليست رمزًا تقنيًا باردًا، بل صديق يبتسم لك كلما فتحت التطبيق.</p>
</div>
<div class="col">
<div class="spell">{icon("38mm")}<div class="eq"><span class="l">d</span><span class="l">d</span><span class="l mint">u</span></div>
<div class="eqc">عينان + ابتسامة = <b>dudu</b></div></div>
<h3>شخصية العلامة</h3>
<div class="traits">
<div><b>سريع</b><span>كل شيء بنقرة، بلا انتظار.</span></div>
<div><b>ودود</b><span>لغة بسيطة ووجه مبتسم.</span></div>
<div><b>خفيف</b><span>واجهة نظيفة بلا ازدحام.</span></div>
<div><b>شامل</b><span>تصفّح + تشغيل + تحميل.</span></div>
</div></div></div>''', 2, "العلامة"))

# 3 the logo
P.append(page(f'''<div class="logo-hero">{icon("92mm", extra=";filter:drop-shadow(0 5mm 9mm rgba(61,75,255,.30))")}
<div class="lh-txt"><h1>الشعار</h1>
<p class="lead">رمز واحد بثلاثة أجزاء، كلها مأخوذة من الاسم.</p>
<div class="parts">
<div><i class="dot" style="background:radial-gradient(circle,{WHITE} 0 1.3mm,{VIOLET} 1.4mm)"></i><b>العين اليسرى</b><span>الحرف d الأول</span></div>
<div><i class="dot" style="background:radial-gradient(circle,{WHITE} 0 1.3mm,{VIOLET} 1.4mm)"></i><b>العين اليمنى</b><span>الحرف d الثاني</span></div>
<div><i class="dot" style="background:{MINT}"></i><b>الابتسامة</b><span>الحرف u بلون النعناع</span></div>
<div><i class="dot" style="background:linear-gradient(135deg,{VIOLET},{BLUE})"></i><b>الإطار</b><span>مربع ناعم الزوايا بتدرّج البنفسجي إلى الأزرق</span></div>
</div>
<p class="note">يُستخدم الشعار دائمًا كما هو: لا تُعاد رسمته، ولا تُغيّر نسبه أو ألوانه.</p></div></div>''', 3, "الشعار"))

# 4 construction (60 mm icon -> 1 unit = 0.3 mm)
grid = "".join(f'<line x1="{i}" y1="0" x2="{i}" y2="200"/><line x1="0" y1="{i}" x2="200" y2="{i}"/>' for i in range(0, 201, 10))
P.append(page(f'''<div class="two">
<div class="col cons">
<svg direction="ltr" viewBox="-30 -20 260 250" style="width:118mm;height:113mm">
<defs><linearGradient id="cg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="200" y2="200"><stop offset="0" stop-color="{VIOLET}"/><stop offset="1" stop-color="{BLUE}"/></linearGradient></defs>
<path d="{SQ}" fill="url(#cg)"/>{face()}
<g stroke="rgba(255,255,255,.22)" stroke-width=".4">{grid}</g>
<g fill="none" stroke="{CORAL}" stroke-width=".9" stroke-dasharray="3 2">
<circle cx="74" cy="92" r="13"/><circle cx="120" cy="92" r="13"/><rect x="83" y="56" width="11" height="49"/><rect x="129" y="56" width="11" height="49"/>
<path d="M66 124 Q100 156 134 124"/><line x1="100" y1="0" x2="100" y2="200"/></g>
<g font-family="Plex" font-size="7.5" fill="{INK}">
<line x1="0" y1="-8" x2="200" y2="-8" stroke="{INK}" stroke-width=".6"/><text x="100" y="-11" text-anchor="middle">60 mm</text>
<line x1="-10" y1="56" x2="-10" y2="105" stroke="{INK}" stroke-width=".6"/><text x="-13" y="83" text-anchor="end">14.7</text>
<line x1="61" y1="214" x2="87" y2="214" stroke="{INK}" stroke-width=".6"/><text x="74" y="224" text-anchor="middle">7.8</text>
<line x1="129" y1="214" x2="140" y2="214" stroke="{INK}" stroke-width=".6"/><text x="134.5" y="224" text-anchor="middle">3.3</text>
<line x1="66" y1="236" x2="134" y2="236" stroke="{INK}" stroke-width=".6"/><text x="100" y="246" text-anchor="middle">20.4</text>
</g></svg>
<div class="cap">الشعار مرسوم بالحجم 60 مم. كل مربع في الشبكة = 3 مم.</div></div>
<div class="col">
<h1>البناء والمقاسات</h1>
<p class="lead">الشعار مبني على شبكة من 20 × 20 وحدة، ومتناظر حول المحور العمودي.</p>
<table class="spec">
<tr><th>العنصر</th><th>عند 60 مم</th><th>النسبة من العرض</th></tr>
<tr><td>عرض الشعار وارتفاعه</td><td>60.0 مم</td><td>100%</td></tr>
<tr><td>قطر دائرة العين</td><td>7.8 مم</td><td>13%</td></tr>
<tr><td>عرض ساق الحرف d</td><td>3.3 مم</td><td>5.5%</td></tr>
<tr><td>ارتفاع ساق الحرف d</td><td>14.7 مم</td><td>24.5%</td></tr>
<tr><td>المسافة بين مركزي العينين</td><td>13.8 مم</td><td>23%</td></tr>
<tr><td>عرض الابتسامة</td><td>20.4 مم</td><td>34%</td></tr>
<tr><td>سُمك خط الابتسامة</td><td>3.9 مم</td><td>6.5%</td></tr>
<tr><td>شكل الإطار</td><td colspan="2">مربع ناعم (Squircle)، انحناء متصل بلا زوايا حادة</td></tr>
</table>
<p class="note">عند أي حجم آخر تُحسب المقاسات بنفس النسب.</p></div></div>''', 4, "الشعار"))

# 5 versions
P.append(page(f'''<h1>نسخ الشعار</h1>
<div class="vers">
<div class="v"><div class="vb" style="background:{CLOUD}">{icon("30mm")}</div><b>الأساسي</b><span>الاستخدام الأول في كل مكان</span></div>
<div class="v"><div class="vb" style="background:{INK}">{icon("30mm")}</div><b>على خلفية داكنة</b><span>بدون أي تعديل</span></div>
<div class="v"><div class="vb" style="background:{WHITE};border:.3mm solid #E3E6EF">{icon("30mm", INK, WHITE, WHITE)}</div><b>لون واحد داكن</b><span>للطباعة بلون واحد والختم</span></div>
<div class="v"><div class="vb" style="background:linear-gradient(135deg,{VIOLET},{BLUE})">{icon("30mm", WHITE, VIOLET, VIOLET)}</div><b>معكوس</b><span>فوق خلفيات العلامة الملونة</span></div>
<div class="v"><div class="vb" style="background:{CLOUD}">{icon("30mm", "none", INK, INK)}</div><b>الرمز بلا إطار</b><span>للإشعارات وأيقونة شريط الحالة</span></div>
</div>
<div class="locks">
<div class="lk" style="background:{WHITE};border:.3mm solid #E3E6EF">{lockup("17mm", INK)}<span class="lkc">الشعار مع الاسم (أفقي)</span></div>
<div class="lk" style="background:{INK}">{lockup("17mm", WHITE)}<span class="lkc" style="color:#9AA0B8">الشعار مع الاسم على الداكن</span></div>
<div class="lk vert" style="background:{CLOUD}"><div class="vlock">{icon("20mm")}{word("10mm")}<div class="ar">دودو</div></div><span class="lkc">عمودي مع الاسم العربي</span></div>
</div>''', 5, "الشعار"))

# 6 clear space, min size, misuse
mis = [("لا تمطّ الشعار", "transform:scaleX(1.35)"), ("لا تُدِر الشعار", "transform:rotate(-18deg)"),
       ("لا تغيّر الألوان", "filter:hue-rotate(150deg)"), ("لا تُضف ظلًّا ثقيلًا", "filter:drop-shadow(2mm 2mm 0 #000)"),
       ("لا تضعه على خلفية مزدحمة", "BUSY"), ("لا تُضِف حدودًا", "outline:1.2mm solid #FF6B87;outline-offset:1mm;border-radius:6mm")]
mh = ""
for t, st in mis:
    if st == "BUSY":
        box = f'<div class="mb" style="background:repeating-linear-gradient(45deg,{CORAL} 0 3mm,{SUN} 3mm 6mm,{BLUE} 6mm 9mm)">{icon("18mm")}</div>'
    else:
        box = f'<div class="mb"><div style="{st}">{icon("18mm")}</div></div>'
    mh += f'<div class="mi">{box}<div class="mx">✕</div><span>{t}</span></div>'
P.append(page(f'''<div class="two">
<div class="col"><h1>المساحة والحجم</h1>
<p>تُترك حول الشعار مساحة فارغة لا يدخلها أي عنصر، تساوي <b>ربع عرض الشعار</b> من كل جهة (المسافة x).</p>
<div class="clear"><div class="cz">{icon("40mm")}<i class="m t">x</i><i class="m b">x</i><i class="m l">x</i><i class="m r">x</i></div></div>
<div class="cap">x = ربع عرض الشعار. عند 40 مم: x = 10 مم.</div>
<h3>أصغر حجم</h3>
<div class="mins"><div>{icon("10mm")}<b>10 مم</b><span>الرمز مطبوعًا</span></div><div>{lockup("8mm")}<b>32 مم</b><span>الرمز مع الاسم</span></div><div>{icon("6.35mm")}<b>24 px</b><span>على الشاشة</span></div></div></div>
<div class="col"><h1>الاستخدام الخاطئ</h1><div class="mis">{mh}</div></div></div>''', 6, "الشعار"))

# 7 colors
def sw(name, h, role, big=False, dark_text=False):
    c, m, y, k = cmyk(h); r, g, b = rgb(h)
    tc = INK if dark_text else WHITE
    return f'''<div class="sw{' big' if big else ''}"><div class="chip" style="background:{h};color:{tc}"><b>{name}</b><span>{role}</span></div>
<div class="codes"><div><em>HEX</em>{h.upper()}</div><div><em>RGB</em>{r} {g} {b}</div><div><em>CMYK</em>{c} {m} {y} {k}</div></div></div>'''
P.append(page(f'''<h1>الألوان</h1>
<p class="lead">لون العلامة تدرّج من البنفسجي إلى الأزرق، والنعناعي لون الابتسامة: يظهر فقط حيث يوجد شيء إيجابي (تحميل، نجاح، تشغيل).</p>
<div class="grad"><div class="gbar"></div><div class="gtx"><b>تدرّج dudu</b><span>من {VIOLET} إلى {BLUE} بزاوية 135°</span></div></div>
<div class="sws">{sw("بنفسجي dudu", VIOLET, "الأساسي")}{sw("أزرق dudu", BLUE, "الأساسي")}{sw("نعناع الابتسامة", MINT, "اللمسة", dark_text=True)}{sw("حبر", INK, "النصوص والداكن")}{sw("غيمة", CLOUD, "الخلفيات الفاتحة", dark_text=True)}</div>
<div class="sws small">{sw("مرجاني", CORAL, "تنبيه وخطأ")}{sw("شمسي", SUN, "تحذير", dark_text=True)}{sw("رمادي", SLATE, "نص ثانوي")}</div>
<div class="ratio"><span style="flex:60;background:{CLOUD};color:{INK}">60% خلفيات</span><span style="flex:25;background:{INK}">25% نصوص</span><span style="flex:10;background:linear-gradient(135deg,{VIOLET},{BLUE})">10%</span><span style="flex:5;background:{MINT};color:{INK}">5%</span></div>''', 7, "الألوان"))

# 8 typography
P.append(page(f'''<div class="two">
<div class="col"><h1>الخط</h1>
<p class="lead">IBM Plex Sans Arabic: الخط الحالي للتطبيق. حديث، واضح على الشاشات الصغيرة، ويجمع العربية واللاتينية بنفس الروح.</p>
<div class="specimen">أ ب ت ث ج ح خ<br>Aa Bb Cc 0123</div>
<div class="weights"><span style="font-weight:400">عادي Regular</span><span style="font-weight:500">متوسط Medium</span><span style="font-weight:600">شبه عريض SemiBold</span><span style="font-weight:700">عريض Bold</span></div></div>
<div class="col"><h3>تسلسل النصوص (للطباعة)</h3>
<div class="scale">
<div><em>عنوان رئيسي · Bold · 28 pt</em><span style="font-size:28pt;font-weight:700">حمّل أي فيديو</span></div>
<div><em>عنوان فرعي · SemiBold · 18 pt</em><span style="font-size:18pt;font-weight:600">بالجودة اللي تريدها</span></div>
<div><em>نص أساسي · Regular · 11 pt</em><span style="font-size:11pt">تصفّح، وشغّل الفيديو فورًا بمكانه، وحمّله بنقرة واحدة.</span></div>
<div><em>تسمية · Medium · 8 pt</em><span style="font-size:8pt;font-weight:500;color:{SLATE}">1080p · 182 MB · MP4</span></div>
</div>
<h3>اسم العلامة</h3>
<p>يُكتب الاسم دائمًا بأحرف صغيرة <b class="wmi">dudu</b>، وبالعربية «دودو». لا يُكتب DUDU أو Dudu.</p></div></div>''', 8, "الخط"))

# 9 shapes, icons, expressions
exprs = [("smile", "الوضع الطبيعي", "الشعار والشاشة الرئيسية"), ("wink", "تمّ!", "اكتمال التحميل"), ("down", "يحمّل", "أثناء التحميل"),
         ("wow", "واو", "اكتشاف فيديو جديد"), ("sad", "عذرًا", "خطأ أو لا يوجد إنترنت")]
ex = "".join(f'<div class="ex">{icon("24mm", expr=e)}<b>{t}</b><span>{d}</span></div>' for e, t, d in exprs)
ics = "".join(f'<div class="ic">{ico(n, "7mm", INK, 1.8)}</div>' for n in ["search", "download", "play", "shield", "zap", "film", "music", "folder", "bell", "tabs"])
P.append(page(f'''<div class="two w">
<div class="col"><h1>الأشكال والزوايا</h1>
<p>كل الأشكال ناعمة بلا زوايا حادة، مثل الشعار. الزاوية تكبر مع حجم العنصر.</p>
<div class="radii">
<div><i style="border-radius:2mm"></i><b>2 مم</b><span>الأزرار الصغيرة والوسوم</span></div>
<div><i style="border-radius:4mm"></i><b>4 مم</b><span>الأزرار وحقول الإدخال</span></div>
<div><i style="border-radius:6mm"></i><b>6 مم</b><span>البطاقات</span></div>
<div><i style="border-radius:50%"></i><b>دائري</b><span>الأيقونات المفردة</span></div></div>
<h3>الأيقونات</h3>
<p>خطية، بسُمك موحّد (عُشر حجم الأيقونة تقريبًا)، وأطراف دائرية.</p>
<div class="icons">{ics}</div></div>
<div class="col"><h1>تعابير دودو</h1>
<p>الوجه يتفاعل مع ما يحدث في التطبيق. العينان (dd) ثابتتان دائمًا، وتتغير الابتسامة فقط.</p>
<div class="exs">{ex}</div></div></div>''', 9, "العناصر"))

# 10 app UI (light)
P.append(page(f'''<div class="appg"><div class="apt"><h1>التطبيق</h1><p>الهوية داخل التطبيق: خلفيات فاتحة هادئة، تدرّج العلامة للعناصر الأساسية، والنعناعي لكل ما هو تحميل وتشغيل.</p></div>
<div class="phones">{phone(screen_home(), label="الشاشة الرئيسية")}{phone(screen_browser(), label="الفيديو بمكانه في الصفحة")}{phone(screen_sheet(), label="اختيار الجودة")}</div></div>''', 10, "التطبيق"))

# 11 app UI (dark)
P.append(page(f'''<div class="appg"><div class="apt"><h1>الوضع الداكن</h1><p>نفس العلامة على خلفية الحبر. التدرّج والنعناعي يحافظان على وضوحهما بدون أي تعديل.</p></div>
<div class="phones">{phone(screen_downloads(), dark=True, label="التحميلات")}{phone(screen_player(), dark=True, label="المشغّل")}{phone(screen_home(True), dark=True, label="الرئيسية داكن")}</div></div>''', 11, "التطبيق", dark=True))

# 12 applications
apps = "".join(f'<div class="hi"><div class="hic" style="background:{c}"></div><span>{n}</span></div>' for n, c in [
    ("الكاميرا", "#3A3F55"), ("الصور", "linear-gradient(135deg,#FFC145,#FF6B87)"), ("الرسائل", "#2DBA6E"), ("الخرائط", "linear-gradient(135deg,#7BD3FF,#2E9BFF)"),
    ("الموسيقى", "#FF4E6B"), ("الإعدادات", "#8A8FA3"), ("الساعة", "#14171F")])
P.append(page(f'''<h1>الاستخدامات</h1>
<div class="useg">
<div class="u1"><div class="homescr"><div class="hgrid">{apps}<div class="hi"><div class="hic">{icon("100%")}</div><span>dudu</span></div></div></div><b>أيقونة التطبيق على الهاتف</b></div>
<div class="u2"><div class="banner"><div class="bn-t"><div class="bn-n">dudu</div><div class="bn-s">تصفّح. شغّل. حمّل.<br>ببسمة.</div><div class="bn-b">حمّله الآن</div></div><div class="bn-i">{icon("44mm", extra=";filter:drop-shadow(0 4mm 8mm rgba(10,0,60,.4))")}</div></div><b>صورة المتجر (Feature graphic) · بنسبة 1024 × 500</b>
<div class="u2b"><div class="splash">{icon("16mm")}<span>dudu</span></div><div class="notif"><div class="nt">{icon("5mm", "none", INK, INK)}<span>dudu · الآن</span></div><b>اكتمل التحميل</b><span>رحلة إلى الجبال 1080p · 182 MB</span></div>
<div class="sticker">{icon("26mm", expr="wink")}</div></div>
<div class="u2c"><b>شاشة البداية</b><b>الإشعار (الرمز بلون واحد)</b><b>ملصق وتعبير</b></div></div></div>''', 12, "الاستخدامات"))

# 13 closing
P.append(f'''<section class="pg cover end"><div class="cv-glow"></div><div class="end-in">{icon("40mm", expr="wink", extra=";filter:drop-shadow(0 4mm 8mm rgba(20,10,80,.45))")}<div class="cv-name s">dudu</div><div class="cv-tag">شكرًا · ابتسم، وحمّل.</div></div></section>''')

css = open(os.path.join(HERE, "brand.css")).read()
html = f'''<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>{css}</style></head><body>{''.join(P)}</body></html>'''
open(os.path.join(HERE, "dudu-brand.html"), "w").write(html)
print("pages", len(P))
