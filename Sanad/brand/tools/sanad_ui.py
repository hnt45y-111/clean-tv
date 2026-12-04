# مكتبة مشتركة لملفّي «سند»: الألوان، الرموز، النقشات، الأيقونات، ومكوّنات الشاشات
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import symbols, HERE

# ---------------- الألوان ----------------
BAS, BAS2, BAS3 = '#1C1E24', '#2A2D35', '#3A3E48'
GOLD, GOLD2, GOLD3 = '#E3A92B', '#EEC870', '#F6E2B0'
CLAY, CLAY2, CLAY3, CLAYT = '#B8643A', '#D08E68', '#EBCDB9', '#9A5230'
PARCH, PARCHL, PARCHD, PARCHDD = '#F0E8DA', '#F6F0E4', '#E4D9C4', '#CFC2A8'
LAP, PALM, EMBER, GRAY = '#1A3A8F', '#2D6A4F', '#D9412A', '#5E6472'

# ---------------- الشعار: السين المسمارية (و = سمك ذيل المسمار) ----------------
def tooth(cx, end=10.5):
    return f'M{cx-1.5} 0H{cx+1.5}L{cx+.5} 2.5V{end}H{cx-.5}V2.5Z'
MARK_W, MARK_H = 17.0, 12.3
MARK_BODY = (f'<path fill="var(--m,{BAS})" d="{tooth(4)} {tooth(12)} M17 8.7V12.3L14.5 11H0V10H14.5Z"/>'
             f'<path fill="var(--a,{GOLD})" d="{tooth(8, 10)}"/>')

# رمز المسلّة الداخلي (رقم ١): يُستعمل داخل التطبيق فقط
STELE_BODY = (f'<path fill-rule="evenodd" fill="var(--m,{BAS})" d="M12 44V16A12 12 0 0 1 36 16V44Z M16 24.5h16v2.6H16Z M16 30h16v2.6H16Z M16 35.5h16v2.6H16Z M20.5 40.4h7v1.6h-7Z"/>'
              f'<circle cx="24" cy="15" r="4.2" fill="var(--a,{GOLD})"/>')

wm, _lh, _lv, *_r = symbols()
# الكلمة: جسم الحروف = ٦و، قاعدتها على أسفل المسمار الأفقي (y = 11)
WM_FU_W, WM_FU_H, WM_BODY = 2012.0, 813.0, 499.0
WM_H = WM_FU_H * 6 / WM_BODY; WM_W = WM_FU_W * 6 / WM_BODY
GAP = 2.0
LOCKH_W = WM_W + GAP + MARK_W; LOCKH_H = MARK_H
LOCKV_W = WM_W; LOCKV_H = MARK_H + GAP + WM_H

def defs_symbols():
    lockH = (f'<symbol id="lockH" viewBox="0 0 {LOCKH_W:.3f} {LOCKH_H}">'
             f'<use href="#mark" x="{WM_W+GAP:.3f}" y="0" width="{MARK_W}" height="{MARK_H}"/>'
             f'<use href="#wm" x="0" y="{11-WM_H:.3f}" width="{WM_W:.3f}" height="{WM_H:.3f}"/></symbol>')
    lockV = (f'<symbol id="lockV" viewBox="0 0 {LOCKV_W:.3f} {LOCKV_H:.3f}">'
             f'<use href="#mark" x="{(LOCKV_W-MARK_W)/2:.3f}" y="0" width="{MARK_W}" height="{MARK_H}"/>'
             f'<use href="#wm" x="0" y="{MARK_H+GAP:.3f}" width="{WM_W:.3f}" height="{WM_H:.3f}"/></symbol>')
    return (f'<symbol id="mark" viewBox="0 0 {MARK_W} {MARK_H}">{MARK_BODY}</symbol>'
            f'<symbol id="stele" viewBox="12 4 24 40">{STELE_BODY}</symbol>' + wm + lockH + lockV)

# ---------------- النقشة المسمارية ----------------
def _wedge(x, y, s, ang):
    pts = [(-s/2, 0), (s/2, 0), (s*.12, s*.8), (s*.12, s*1.9), (-s*.12, s*1.9), (-s*.12, s*.8)]
    c, sn = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    return 'M' + ' L'.join(f'{x+px*c-py*sn:.2f} {y+px*sn+py*c:.2f}' for px, py in pts) + 'Z'
random.seed(7); _c = []
for r, yy in enumerate([3, 9, 15, 21]):
    x = 2 + (r % 2) * 3
    while x < 34:
        _c.append(_wedge(x, yy - 1, random.choice([1.6, 2, 2.4]), random.choice([0, 0, 0, -90, -90, -45, 90])))
        x += random.choice([3.2, 4, 4.8, 6])
CUN = ' '.join(_c)

def defs_patterns():
    pat = lambda pid, col: (f'<pattern id="{pid}" width="36" height="24" patternUnits="userSpaceOnUse" patternTransform="scale(3.7795)">'
                            f'<path d="{CUN}" fill="{col}"/></pattern>')
    return (pat('cunParch', '#E8DECB') + pat('cunBas', '#25282F') + pat('cunClay', '#C2714A') + pat('cunGold', '#E9B649')
            + '<pattern id="lines" width="10" height="5" patternUnits="userSpaceOnUse" patternTransform="scale(3.7795)">'
              f'<path d="M0 4.9H10" stroke="{PARCHD}" stroke-width=".18"/></pattern>')

def tex(pid, op=1):
    return f'<svg class="tex" style="opacity:{op}"><rect width="100%" height="100%" fill="url(#{pid})"/></svg>'

# ---------------- أحجام ----------------
def mark(h_mm, style=''):
    return f'<svg style="width:{h_mm*MARK_W/MARK_H:.2f}mm;height:{h_mm}mm;{style}"><use href="#mark"/></svg>'
def mark_w(w_mm, style=''):
    return f'<svg style="width:{w_mm}mm;height:{w_mm*MARK_H/MARK_W:.2f}mm;{style}"><use href="#mark"/></svg>'
def lockh(w_mm, style=''):
    return f'<svg style="width:{w_mm}mm;height:{w_mm*LOCKH_H/LOCKH_W:.2f}mm;{style}"><use href="#lockH" width="100%" height="100%"/></svg>'
def lockv(w_mm, style=''):
    return f'<svg style="width:{w_mm}mm;height:{w_mm*LOCKV_H/LOCKV_W:.2f}mm;{style}"><use href="#lockV" width="100%" height="100%"/></svg>'
def stele(h_mm, style=''):
    return f'<svg style="width:{h_mm*.6:.2f}mm;height:{h_mm}mm;{style}"><use href="#stele"/></svg>'
def wordmark(h_mm, style=''):
    return f'<svg style="width:{h_mm*WM_FU_W/WM_FU_H:.2f}mm;height:{h_mm}mm;{style}"><use href="#wm" width="100%" height="100%"/></svg>'

# ---------------- الأيقونات (شبكة ٢٤، سمك ٢، وشمس ذهبية وحدة) ----------------
ICONS = {
 'chat': '<path d="M3 4h18v12H9l-6 5z"/>', 'chatdot': (16, 10),
 'mic': '<rect x="8" y="2" width="8" height="12" rx="4"/><path d="M4 11a8 8 0 0 0 16 0M12 19v3"/>', 'micdot': (12, 8),
 'video': '<rect x="2" y="6" width="14" height="12" rx="1"/><path d="M16 10l6-3v10l-6-3"/>', 'videodot': (6, 10),
 'phone': '<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z"/>', 'phonedot': (18, 6),
 'doc': '<path d="M5 2h10l4 4v16H5z"/><path d="M9 11h6M9 15h6"/>', 'docdot': (9, 7),
 'shield': '<path d="M12 2l8 3v6c0 5.5-3.5 9.5-8 11-4.5-1.5-8-5.5-8-11V5z"/>', 'shielddot': (12, 11),
 'alert': '<circle cx="12" cy="12" r="9"/><path d="M12 6v8"/>', 'alertdot': (12, 17.5),
 'cal': '<rect x="3" y="5" width="18" height="16" rx="1"/><path d="M3 10h18M8 2v5M16 2v5"/>', 'caldot': (12, 15.5),
 'hour': '<path d="M6 2h12M6 22h12M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10"/>', 'hourdot': (12, 19),
 'lock': '<rect x="4" y="10" width="16" height="12" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', 'lockdot': (12, 16),
 'scan': '<path d="M2 8V3h5M17 3h5v5M22 16v5h-5M7 21H2v-5"/><path d="M7 10h10M7 14h6"/>', 'scandot': (17, 14),
 'calc': '<rect x="4" y="2" width="16" height="20" rx="1"/><path d="M8 6h8M8 11h2M14 11h2M8 15h2M14 15h2M8 19h2"/>', 'calcdot': (15, 19),
 'card': '<rect x="2" y="5" width="20" height="14" rx="1"/><path d="M2 10h20"/>', 'carddot': (17, 15),
 'search': '<circle cx="10.5" cy="10.5" r="7"/><path d="M15.5 15.5L22 22"/>', 'searchdot': (10.5, 10.5),
 'bell': '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>', 'belldot': (18, 5),
 'user': '<circle cx="12" cy="8" r="4.5"/><path d="M3 22c0-5 4-8 9-8s9 3 9 8"/>', 'userdot': None,
 'folder': '<path d="M2 5h7l2 3h11v13H2z"/>', 'folderdot': (17, 14),
 'pin': '<path d="M12 22s-7-7.5-7-13a7 7 0 0 1 14 0c0 5.5-7 13-7 13z"/>', 'pindot': (12, 9),
 'star': '<path d="M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5-6.5 4.5 2-7.5L2 9h7z"/>', 'stardot': None,
 'send': '<path d="M22 2L2 10l8 4 4 8z"/>', 'senddot': None,
 'clip': '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/>', 'clipdot': None,
 'check': '<path d="M4 12l5 5L20 6"/>', 'checkdot': None,
 'plus': '<path d="M12 4v16M4 12h16"/>', 'plusdot': None,
 'back': '<path d="M9 5l7 7-7 7"/>', 'backdot': None,
 'more': '<path d="M15 5l-7 7 7 7"/>', 'moredot': None,
 'filter': '<path d="M3 5h18M6 12h12M10 19h4"/>', 'filterdot': None,
 'tag': '<path d="M2 12V3h9l11 11-9 9z"/>', 'tagdot': (7, 8),
 'users': '<circle cx="8" cy="8" r="4"/><path d="M1 21c0-4 3-7 7-7s7 3 7 7"/><path d="M16 4a4 4 0 0 1 0 8M18 14c3 1 5 3.5 5 7"/>', 'usersdot': None,
 'brief': '<rect x="2" y="7" width="20" height="14" rx="1"/><path d="M8 7V3h8v4M2 13h20"/>', 'briefdot': (12, 13),
 'chart': '<path d="M3 21h18M6 17v-5M11 17V7M16 17v-8"/>', 'chartdot': (20, 5),
 'gear': '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>', 'geardot': None,
 'eyeoff': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M3 3l18 18"/>', 'eyeoffdot': None,
 'finger': '<path d="M6 10a6 6 0 0 1 12 0v3M9 21c1-2 1.5-5 1.5-9a1.5 1.5 0 0 1 3 0c0 4-.5 7-1.5 10M5 15c.5 2 .5 4 0 6M18 16c0 2-.5 4-1 5"/>', 'fingerdot': None,
 'q': '<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2.5-3 5"/>', 'qdot': (12, 17.5),
 'book': '<path d="M2 4h7a3 3 0 0 1 3 3v15a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v15a2 2 0 0 1 2-2h8z"/>', 'bookdot': None,
 'build': '<path d="M3 22V6l9-4 9 4v16M3 22h18M8 10h2M14 10h2M8 14h2M14 14h2M10 22v-4h4v4"/>', 'builddot': None,
 'hand': '<path d="M2 12l5-5 4 2 4-2 5 5-7 7-2-2-2 2z"/><path d="M11 9l-3 3 2 2 3-3"/>', 'handdot': None,
 'tmpl': '<rect x="4" y="2" width="16" height="20" rx="1"/><path d="M8 7h8M8 11h8M8 15h4"/>', 'tmpldot': (16, 17),
 'wallet': '<path d="M3 6h16v14H3zM3 6l13-4v4"/><path d="M15 13h4"/>', 'walletdot': (16, 13),
 'signal': '<path d="M4 20v-3M9 20v-7M14 20V9M19 20V5"/>', 'signaldot': None,
 'home': None,
 'cam': '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>', 'camdot': (12, 13),
 'refund': '<path d="M4 12a8 8 0 1 0 3-6.2M4 3v5h5"/>', 'refunddot': (12, 12),
 'gift': '<rect x="3" y="8" width="18" height="13"/><path d="M3 12h18M12 8v13M12 8c-2-5-7-4-5 0M12 8c2-5 7-4 5 0"/>', 'giftdot': None,
}
def ic(name, size_mm=3.6, color=BAS, dot=True, sw=2, dotcol=GOLD):
    if name == 'home':  # أيقونة الرئيسية = المسلّة
        return f'<svg style="width:{size_mm*.6:.2f}mm;height:{size_mm}mm;--m:{color};--a:{dotcol if dot else color};flex:none"><use href="#stele"/></svg>'
    body = ICONS[name]; d = ICONS.get(name + 'dot') if dot else None
    dd = f'<circle cx="{d[0]}" cy="{d[1]}" r="1.6" fill="{dotcol}" stroke="none"/>' if d else ''
    return (f'<svg style="width:{size_mm}mm;height:{size_mm}mm;flex:none" viewBox="0 0 24 24" fill="none" stroke="{color}" '
            f'stroke-width="{sw}" stroke-linejoin="round">{body}{dd}</svg>')

# ---------------- الخطوط والـ CSS المشترك ----------------
FONTS = '''
@font-face { font-family: Kufi; font-weight: 700; src: url(fonts/noto-kufi-arabic-arabic-700-normal.woff2); }
@font-face { font-family: Kufi; font-weight: 800; src: url(fonts/noto-kufi-arabic-arabic-800-normal.woff2); }
@font-face { font-family: Kufi; font-weight: 700 800; src: url(fonts/ibm-plex-sans-latin-700-normal.woff2); unicode-range: U+0000-00FF; }
@font-face { font-family: Naskh; font-weight: 400; src: url(fonts/amiri-arabic-400-normal.woff2); }
@font-face { font-family: Naskh; font-weight: 700; src: url(fonts/amiri-arabic-700-normal.woff2); }
@font-face { font-family: Plex; font-weight: 400; src: url(fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2); unicode-range: U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F; }
@font-face { font-family: Plex; font-weight: 500; src: url(fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2); unicode-range: U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F; }
@font-face { font-family: Plex; font-weight: 600; src: url(fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2); unicode-range: U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F; }
@font-face { font-family: Plex; font-weight: 700; src: url(fonts/ibm-plex-sans-arabic-arabic-700-normal.woff2); unicode-range: U+0600-06FF, U+0750-077F, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F; }
@font-face { font-family: Plex; font-weight: 400; src: url(fonts/ibm-plex-sans-latin-400-normal.woff2); unicode-range: U+0000-00FF, U+2010-2027; }
@font-face { font-family: Plex; font-weight: 500; src: url(fonts/ibm-plex-sans-latin-500-normal.woff2); unicode-range: U+0000-00FF, U+2010-2027; }
@font-face { font-family: Plex; font-weight: 600; src: url(fonts/ibm-plex-sans-latin-600-normal.woff2); unicode-range: U+0000-00FF, U+2010-2027; }
@font-face { font-family: Plex; font-weight: 700; src: url(fonts/ibm-plex-sans-latin-700-normal.woff2); unicode-range: U+0000-00FF, U+2010-2027; }
@font-face { font-family: Lat; font-weight: 400; src: url(fonts/ibm-plex-sans-latin-400-normal.woff2); }
@font-face { font-family: Lat; font-weight: 600; src: url(fonts/ibm-plex-sans-latin-600-normal.woff2); }
@font-face { font-family: Lat; font-weight: 700; src: url(fonts/ibm-plex-sans-latin-700-normal.woff2); }
'''

PHONE_CSS = f'''
.ph {{ width: 58mm; height: 120mm; border-radius: 7.5mm; border: 1.2mm solid {BAS}; background: {PARCH}; position: relative; overflow: hidden; font-size: 5.3pt; line-height: 1.5; color: {BAS}; flex: none; box-shadow: 0 1mm 3mm rgba(28,30,36,.18); }}
.ph .sb {{ height: 4.6mm; display: flex; justify-content: space-between; align-items: center; padding: 0 4mm; font-size: 4.6pt; font-weight: 600; position: relative; z-index: 2; }}
.ph .sb.dk {{ color: {PARCH}; }}
.ph .bd {{ padding: 0 3mm; display: flex; flex-direction: column; gap: 2mm; }}
.ph .k {{ font-family: Kufi; font-weight: 800; }}
.ph .mut {{ color: {GRAY}; }}
.ph b {{ font-weight: 600; }}
.ph .hd {{ position: relative; margin: -4.6mm -0mm 0; padding: 6.4mm 3mm 3mm; background: {BAS}; color: {PARCH}; overflow: hidden; }}
.ph .hd.lt {{ background: transparent; color: {BAS}; padding-bottom: 1mm; }}
.ph .hrow {{ display: flex; align-items: center; gap: 2mm; position: relative; }}
.ph .ttl {{ font-family: Kufi; font-weight: 800; font-size: 8pt; line-height: 1.35; flex: 1; }}
.ph .sub {{ font-size: 4.8pt; opacity: .75; }}
.ph .srch {{ background: {PARCHL}; color: {GRAY}; border-radius: 4mm; padding: 1.6mm 2.6mm; display: flex; align-items: center; gap: 1.6mm; }}
.ph .card {{ background: {PARCHL}; border-radius: 2.4mm; padding: 2.2mm; }}
.ph .row {{ display: flex; align-items: center; gap: 2mm; }}
.ph .sp {{ flex: 1; }}
.ph .chip {{ border: .2mm solid {PARCHDD}; border-radius: 3mm; padding: .6mm 2mm; white-space: nowrap; }}
.ph .chip.on {{ background: {BAS}; color: {PARCH}; border-color: {BAS}; }}
.ph .btn {{ background: {BAS}; color: {PARCH}; border-radius: 4mm; padding: 2mm; text-align: center; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 1.5mm; }}
.ph .btn.sec {{ background: transparent; color: {BAS}; border: .25mm solid {BAS}; }}
.ph .btn.em {{ background: {EMBER}; }}
.ph .btn.gd {{ background: {GOLD}; color: {BAS}; }}
.ph .lbl {{ font-size: 4.6pt; font-weight: 600; color: {CLAYT}; }}
.ph .sec-h {{ display: flex; justify-content: space-between; align-items: baseline; }}
.ph .sec-h .k {{ font-size: 6.5pt; }}
.ph .tabs {{ position: absolute; bottom: 0; left: 0; right: 0; height: 10mm; background: {PARCHL}; border-top: .2mm solid {PARCHD}; display: flex; justify-content: space-around; align-items: center; padding-bottom: 1.2mm; }}
.ph .tab {{ display: flex; flex-direction: column; align-items: center; gap: .4mm; font-size: 4.2pt; color: {GRAY}; }}
.ph .tab.on {{ color: {BAS}; font-weight: 600; }}
.ph .stl {{ border-radius: 50% 50% 1.2mm 1.2mm / 30% 30% 1.2mm 1.2mm; overflow: hidden; position: relative; }}
.ph .av {{ border-radius: 50% 50% .8mm .8mm / 42% 42% .8mm .8mm; flex: none; }}
.ph .ver {{ color: {PALM}; font-weight: 600; }}
.ph .msg {{ max-width: 78%; padding: 1.6mm 2.2mm; border-radius: 2.6mm; }}
.ph .msg.me {{ background: {BAS}; color: {PARCH}; align-self: flex-start; border-bottom-left-radius: .6mm; }}
.ph .msg.ot {{ background: {PARCHL}; align-self: flex-end; border-bottom-right-radius: .6mm; }}
.ph .inp {{ position: absolute; bottom: 0; left: 0; right: 0; padding: 2mm 3mm 3mm; background: {PARCHL}; display: flex; gap: 1.6mm; align-items: center; border-top: .2mm solid {PARCHD}; }}
.ph .inp .f {{ flex: 1; background: {PARCH}; border-radius: 3mm; padding: 1.4mm 2mm; color: {GRAY}; }}
.ph .fld {{ background: {PARCHL}; border-radius: 2mm; padding: 1.4mm 2.2mm; border: .2mm solid {PARCHD}; }}
.ph .fld .l {{ font-size: 4.4pt; color: {GRAY}; }}
.ph .tl {{ position: relative; padding-right: 5mm; }}
.ph .tl:before {{ content: ''; position: absolute; right: 1.5mm; top: 1mm; bottom: 1mm; width: .8mm; background: {PARCHD}; }}
.ph .tli {{ position: relative; margin-bottom: 2mm; }}
.ph .tli i {{ position: absolute; right: -4.7mm; top: .3mm; width: 2.6mm; height: 2.6mm; border-radius: 50%; background: {PARCHL}; border: .4mm solid {PARCHDD}; box-sizing: border-box; display: block; }}
.ph .tli.dn i {{ background: {BAS}; border-color: {BAS}; }}
.ph .tli.nw i {{ background: {GOLD}; border-color: {GOLD}; box-shadow: 0 0 0 .7mm {GOLD3}; }}
.ph .sheet {{ position: absolute; left: 0; right: 0; bottom: 0; background: {PARCHL}; border-radius: 4mm 4mm 0 0; padding: 3mm 3mm 5mm; box-shadow: 0 -1mm 3mm rgba(0,0,0,.18); display: flex; flex-direction: column; gap: 2mm; z-index: 3; }}
.ph .dim {{ position: absolute; inset: 0; background: rgba(28,30,36,.45); z-index: 2; }}
.ph .grabber {{ width: 8mm; height: .8mm; border-radius: .4mm; background: {PARCHDD}; margin: -1mm auto 1mm; }}
.ph .tog {{ width: 6mm; height: 3.4mm; border-radius: 1.7mm; background: {PARCHDD}; position: relative; flex: none; }}
.ph .tog:after {{ content: ''; position: absolute; top: .4mm; right: .4mm; width: 2.6mm; height: 2.6mm; border-radius: 50%; background: #fff; }}
.ph .tog.on {{ background: {PALM}; }} .ph .tog.on:after {{ right: auto; left: .4mm; }}
.ph .otp {{ display: flex; gap: 1.6mm; justify-content: center; direction: ltr; }}
.ph .otp span {{ width: 6.4mm; height: 8mm; border-radius: 1.6mm; background: {PARCHL}; border: .25mm solid {PARCHDD}; display: flex; align-items: center; justify-content: center; font-family: Kufi; font-weight: 800; font-size: 9pt; }}
.ph .otp span.on {{ border-color: {BAS}; }}
.ph .bar {{ height: 1.2mm; border-radius: .6mm; background: {PARCHD}; overflow: hidden; }}
.ph .bar i {{ display: block; height: 100%; background: {BAS}; }}
.ph .div {{ height: .2mm; background: {PARCHD}; }}
.ph .num {{ font-family: Kufi; font-weight: 800; }}
.ph .tex, .tex {{ position: absolute; inset: 0; width: 100%; height: 100%; }}
.ph .badge {{ display: inline-flex; align-items: center; gap: .6mm; border-radius: 2mm; padding: .3mm 1.4mm; font-size: 4.4pt; font-weight: 600; }}
'''

# ---------------- مكوّنات الشاشة ----------------
def sb(dark=False):
    return f'<div class="sb{" dk" if dark else ""}"><span>٩:٤١</span><span>●●● ▮</span></div>'

def phone(*parts, dark_top=False, bg=None, tabs=None, inp=None, overlay=None):
    style = f' style="background:{bg}"' if bg else ''
    t = tabbar(tabs) if tabs is not None else ''
    i = inputbar(inp) if inp is not None else ''
    o = overlay or ''
    return f'<div class="ph"{style}>{sb(dark_top)}<div class="bd">{"".join(parts)}</div>{t}{i}{o}</div>'

def tabbar(active=0):
    items = [('home', 'الرئيسية'), ('folder', 'قضاياي'), ('chat', 'المحادثات'), ('lock', 'الخزنة'), ('user', 'حسابي')]
    out = ''
    for n, (icn, lb) in enumerate(items):
        on = n == active
        out += f'<div class="tab{" on" if on else ""}">{ic(icn, 3.4, BAS if on else GRAY, dot=on)}<span>{lb}</span></div>'
    return f'<div class="tabs">{out}</div>'

def inputbar(ph='اكتب رسالتك…'):
    return (f'<div class="inp">{ic("clip", 3.4, GRAY, False)}<div class="f">{ph}</div>{ic("mic", 3.4, BAS)}'
            f'<div style="width:6mm;height:6mm;border-radius:50%;background:{BAS};display:flex;align-items:center;justify-content:center">{ic("send", 3, PARCH, False)}</div></div>')

def hdr(title, sub='', back=True, dark=True, right='', tex_on=True, extra=''):
    b = ic('back', 3.6, PARCH if dark else BAS, False) if back else ''
    t = tex('cunBas') if (dark and tex_on) else ''
    s = f'<div class="sub">{sub}</div>' if sub else ''
    return (f'<div class="hd{"" if dark else " lt"}" style="margin:-4.6mm -3mm 0">{t}<div class="hrow">{b}<div class="ttl">{title}{s}</div>{right}</div>{extra}</div>')

def home_hdr(name='علي'):
    return (f'<div class="hd" style="margin:-4.6mm -3mm 0;padding-bottom:4mm">{tex("cunBas")}'
            f'<div class="hrow">{lockh(15.5, f"--m:{PARCH}")}<div class="sp"></div>{ic("bell", 3.8, PARCH, True)}</div>'
            f'<div class="k" style="position:relative;font-size:9.5pt;line-height:1.4;margin-top:2.6mm">هلا {name}،<br>شلون نسندك اليوم؟</div>'
            f'<div class="srch" style="position:relative;margin-top:2.2mm">{ic("search", 3.2, GRAY, False)}<span style="flex:1">احچي مشكلتك أو دوّر على محامي</span>{ic("mic", 3.2, BAS)}</div></div>')

def h(text, link=''):
    l = f'<span class="mut">{link}</span>' if link else ''
    return f'<div class="sec-h"><span class="k">{text}</span>{l}</div>'

def p(text, cls='', style=''):
    return f'<div class="{cls}" style="{style}">{text}</div>'

def search(ph, icon='search'):
    return f'<div class="srch" style="border:.2mm solid {PARCHD}">{ic(icon, 3.2, GRAY, False)}<span style="flex:1">{ph}</span>{ic("filter", 3.2, BAS, False)}</div>'

def chips(items, active=0):
    return '<div class="row" style="gap:1.2mm;flex-wrap:wrap">' + ''.join(f'<span class="chip{" on" if i == active else ""}">{t}</span>' for i, t in enumerate(items)) + '</div>'

def tile(icon, title, sub, tone='lt', h_mm=17):
    bg, fg, sc = {'lt': (PARCHL, BAS, GRAY), 'dk': (BAS, PARCH, '#A9AEBA'), 'em': (EMBER, '#fff', '#FBD5CD'),
                  'gd': (GOLD, BAS, '#5A4210'), 'cl': (CLAY, '#fff', '#F6DED2')}[tone]
    dc = '#fff' if tone in ('em', 'cl') else (BAS if tone == 'gd' else GOLD)
    t = tex('cunBas') if tone == 'dk' else ''
    return (f'<div class="card" style="background:{bg};color:{fg};height:{h_mm}mm;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden">{t}'
            f'<div style="position:relative">{ic(icon, 4.4, fg, True, 2, dc)}</div><div style="position:relative"><div class="k" style="font-size:6.3pt">{title}</div><div style="color:{sc}">{sub}</div></div></div>')

def tiles(*ts, cols=2):
    return f'<div style="display:grid;grid-template-columns:repeat({cols},1fr);gap:2mm">' + ''.join(ts) + '</div>'

def av(w=8, tone=0):
    g = [f'linear-gradient(170deg,{GOLD2},{CLAY})', f'linear-gradient(170deg,#9AA6C8,{LAP})', f'linear-gradient(170deg,{CLAY3},{CLAY})', f'linear-gradient(170deg,{PARCHDD},{BAS3})'][tone % 4]
    return f'<div class="av" style="width:{w}mm;height:{w*1.2:.1f}mm;background:{g}"></div>'

def lawyer(name, spec, city, rating='٤٫٩', price='٢٥٬٠٠٠', fem=False, tone=0, extra=''):
    v = 'موثّقة' if fem else 'موثّق'
    return (f'<div class="card row" style="align-items:flex-start">{av(8, tone)}<div style="flex:1"><div class="row" style="gap:1mm"><b>{name}</b>'
            f'<span class="ver">{ic("shield", 2.4, PALM, True, 2.4, PALM)}</span></div><div class="mut">{spec} · {city}</div>'
            f'<div class="row" style="gap:1.4mm;margin-top:.4mm"><span>★ {rating}</span><span class="sp"></span><span class="num" style="font-size:6pt">{price} <span style="font-family:Plex;font-weight:400;font-size:4.6pt">د.ع</span></span></div>{extra}</div></div>')

def lawyer_mini(name, price, fem=False, tone=0):
    g = [f'linear-gradient(170deg,{GOLD2},{CLAY})', f'linear-gradient(170deg,#9AA6C8,{LAP})', f'linear-gradient(170deg,{CLAY3},{CLAY})'][tone % 3]
    return (f'<div class="card" style="flex:1;text-align:center;padding:2mm 1.4mm">'
            f'<div class="av" style="width:11mm;height:13mm;margin:0 auto;background:{g}"></div>'
            f'<b style="display:block;margin-top:1mm">{name}</b><div class="ver">● {"موثّقة" if fem else "موثّق"}</div><div class="num" style="font-size:5.8pt">{price} د.ع</div></div>')

def btn(label, kind='', icon=None, style=''):
    i = ic(icon, 3.2, PARCH if kind in ('', 'em') else BAS, False) if icon else ''
    return f'<div class="btn {kind}" style="{style}">{i}{label}</div>'

def btns(*bs):
    return '<div class="row" style="gap:2mm">' + ''.join(f'<div style="flex:1">{b}</div>' for b in bs) + '</div>'

def field(label, value, icon=None, ph=False):
    i = ic(icon, 3.2, GRAY, False) if icon else ''
    return f'<div class="fld row">{i}<div style="flex:1"><div class="l">{label}</div><div style="{"color:"+GRAY if ph else ""}">{value}</div></div></div>'

def seg(opts, active=0):
    return (f'<div class="row" style="background:{PARCHD};border-radius:3mm;padding:.6mm;gap:.6mm">' +
            ''.join(f'<div style="flex:1;text-align:center;padding:1mm;border-radius:2.6mm;{"background:"+BAS+";color:"+PARCH+";font-weight:600" if i == active else ""}">{o}</div>' for i, o in enumerate(opts)) + '</div>')

def options(items, active=0):
    # خيارات كبيرة بإيقونة: (icon, title, sub, price)
    out = ''
    for i, (icn, t, s, pr) in enumerate(items):
        on = i == active
        out += (f'<div class="card row" style="border:.3mm solid {BAS if on else "transparent"}">{ic(icn, 4.2, BAS, on)}'
                f'<div style="flex:1"><b>{t}</b><div class="mut">{s}</div></div><span class="num" style="font-size:6pt">{pr}</span>'
                f'<span style="width:3mm;height:3mm;border-radius:50%;border:.4mm solid {BAS};{"background:"+BAS+";box-shadow:inset 0 0 0 .5mm "+PARCHL if on else ""}"></span></div>')
    return f'<div style="display:flex;flex-direction:column;gap:1.6mm">{out}</div>'

def rows(items, card=True):
    r = ''.join(f'<div class="row"><span class="mut" style="flex:1">{a}</span><b>{b}</b></div>' for a, b in items)
    return f'<div class="{"card" if card else ""}" style="display:flex;flex-direction:column;gap:1mm">{r}</div>'

def toggle(label, sub='', on=True, icon=None):
    i = ic(icon, 3.6, BAS, on) if icon else ''
    s = f'<div class="mut">{sub}</div>' if sub else ''
    return f'<div class="card row">{i}<div style="flex:1"><b>{label}</b>{s}</div><span class="tog{" on" if on else ""}"></span></div>'

def timeline(items):
    out = ''
    for t, s, st in items:
        out += f'<div class="tli {st}"><i></i><b style="{"color:"+GRAY if st == "" else ""}">{t}</b><div class="mut">{s}</div></div>'
    return f'<div class="tl">{out}</div>'

def deadline(days, label, sub='', pct=70, urgent=False):
    col = EMBER if urgent else GOLD
    return (f'<div class="card row" style="background:{BAS};color:{PARCH};position:relative;overflow:hidden">{tex("cunBas")}'
            f'<div style="flex:1;position:relative"><div style="color:#A9AEBA">{label}</div><div class="num" style="font-size:13pt;line-height:1.3;color:{col}">{days}</div><div style="color:#A9AEBA">{sub}</div></div>'
            f'<svg style="width:12mm;height:12mm;position:relative" viewBox="0 0 36 36"><circle cx="18" cy="18" r="14" fill="none" stroke="{BAS3}" stroke-width="4"/>'
            f'<circle cx="18" cy="18" r="14" fill="none" stroke="{col}" stroke-width="4" stroke-dasharray="{pct*.88:.0f} 88" transform="rotate(-90 18 18)"/></svg></div>')

def msg(text, me=True, time=''):
    t = f'<div style="font-size:4.2pt;opacity:.6;margin-top:.4mm">{time}</div>' if time else ''
    return f'<div class="msg {"me" if me else "ot"}">{text}{t}</div>'

def voice(me=True, dur='٠:٤٢'):
    bars = ''.join(f'<i style="display:block;width:.5mm;height:{h}mm;background:currentColor;border-radius:.3mm"></i>' for h in [1, 2, 3, 1.5, 2.5, 3, 1, 2, 3, 2, 1, 2.5, 1.5, 2, 1])
    return f'<div class="msg {"me" if me else "ot"} row" style="gap:1.2mm">{ic("mic", 3, PARCH if me else BAS, False)}<div class="row" style="gap:.5mm">{bars}</div><span>{dur}</span></div>'

def filemsg(name, me=False, size='٢ صفحات'):
    return f'<div class="msg {"me" if me else "ot"} row" style="gap:1.4mm">{ic("doc", 3.6, PARCH if me else BAS)}<div><b>{name}</b><div style="opacity:.7">{size} · مشفّر</div></div></div>'

def typing():
    # مؤشر «يكتب…» من ثلاث مسامير
    w = lambda x, c: f'<path d="M{x-1.5} 0H{x+1.5}L{x+.5} 2.5V6H{x-.5}V2.5Z" fill="{c}"/>'
    return (f'<div class="msg ot row" style="gap:1.4mm;padding:1.6mm 2.4mm"><svg style="width:7mm;height:3.6mm" viewBox="0 0 13 6">{w(2,BAS3)}{w(6.5,GOLD)}{w(11,BAS3)}</svg>'
            f'<span class="mut">المحامية تكتب…</span></div>')

def note(text, tone='gd'):
    c = {'gd': (GOLD3, '#5A4210'), 'em': ('#F9D6CF', '#7A1E10'), 'pm': ('#D6E8DE', '#173D2B'), 'lt': (PARCHD, BAS)}[tone]
    return f'<div style="background:{c[0]};color:{c[1]};border-radius:2mm;padding:1.6mm 2.2mm;font-size:4.8pt;line-height:1.5">{text}</div>'

def otp(d='٤٨٢٧'):
    return '<div class="otp">' + ''.join(f'<span class="{"on" if i == len(d) - 1 else ""}">{c}</span>' for i, c in enumerate(d)) + '<span></span><span></span></div>'

def stars_breakdown():
    rows_ = [('سرعة الرد', 96), ('الوضوح', 92), ('الالتزام بالمواعيد', 88), ('النتيجة', 84)]
    return '<div class="card" style="display:flex;flex-direction:column;gap:1.2mm">' + ''.join(
        f'<div class="row"><span style="width:17mm">{a}</span><div class="bar" style="flex:1"><i style="width:{b}%"></i></div></div>' for a, b in rows_) + '</div>'

def rate_input():
    rows_ = ['سرعة الرد', 'الوضوح', 'الالتزام بالمواعيد', 'النتيجة']
    st = lambda n: ''.join(f'<span style="color:{GOLD if i < n else PARCHDD};font-size:7pt">★</span>' for i in range(5))
    return '<div class="card" style="display:flex;flex-direction:column;gap:1mm">' + ''.join(f'<div class="row"><span style="flex:1">{r}</span>{st(5 - (i == 2))}</div>' for i, r in enumerate(rows_)) + '</div>'

def camera():
    return (f'<div style="height:62mm;margin:0 -3mm;background:linear-gradient(160deg,#5B5446,#2A2D35);position:relative;overflow:hidden">'
            f'<div style="position:absolute;left:9mm;right:9mm;top:7mm;bottom:9mm;background:#EFE9DC;transform:rotate(-3deg);padding:4mm 3mm">'
            + ''.join(f'<div style="height:.8mm;background:#C9BFAE;margin-bottom:1.8mm;width:{w}%"></div>' for w in [60, 100, 92, 100, 75, 100, 88, 40]) +
            f'<div style="position:absolute;bottom:4mm;left:4mm;width:9mm;height:9mm;border-radius:50%;border:.5mm solid #6B7FB8;opacity:.7"></div></div>'
            f'<div style="position:absolute;inset:5mm 6mm 7mm;border:.6mm solid {GOLD};border-radius:2mm;clip-path:polygon(0 0,18% 0,18% .8mm,82% .8mm,82% 0,100% 0,100% 18%,99% 18%,99% 82%,100% 82%,100% 100%,82% 100%,82% 99%,18% 99%,18% 100%,0 100%,0 82%,.8mm 82%,.8mm 18%,0 18%)"></div></div>')

def mapbox(h_mm=34, pin=True):
    p_ = (f'<div style="position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);width:14mm;height:14mm;border-radius:50%;background:rgba(217,65,42,.18);display:flex;align-items:center;justify-content:center">'
          f'<div style="width:4mm;height:4mm;border-radius:50%;background:{EMBER};border:.6mm solid #fff"></div></div>') if pin else ''
    return (f'<div style="height:{h_mm}mm;margin:0 -3mm;background:#E6DECF;position:relative;overflow:hidden">'
            f'<svg class="tex" viewBox="0 0 58 40" preserveAspectRatio="none"><path d="M-2 30C10 26 18 34 30 28S50 14 62 18" stroke="#B9C7D9" stroke-width="3" fill="none"/>'
            f'<path d="M0 10H58M0 22H58M12 0V40M30 0V40M46 0V40" stroke="#F4EFE6" stroke-width="1.6"/></svg>{p_}</div>')

def bars_chart(vals, labels):
    m = max(vals)
    return ('<div class="card"><div class="row" style="align-items:flex-end;gap:1.6mm;height:16mm">' +
            ''.join(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:.5mm"><div style="width:100%;height:{v/m*13:.1f}mm;background:{GOLD if i == len(vals)-1 else BAS};border-radius:.6mm .6mm 0 0"></div><span style="font-size:4pt" class="mut">{l}</span></div>' for i, (v, l) in enumerate(zip(vals, labels))) + '</div></div>')

def cal_strip(active=2, marks=(1, 3), conflict=None):
    days = [('سبت', '١٣'), ('أحد', '١٤'), ('اثنين', '١٥'), ('ثلاثاء', '١٦'), ('أربعاء', '١٧'), ('خميس', '١٨')]
    out = ''
    for i, (d, n) in enumerate(days):
        on = i == active
        dot = f'<i style="display:block;width:1.2mm;height:1.2mm;border-radius:50%;background:{EMBER if conflict == i else (GOLD if i in marks else "transparent")};margin:.4mm auto 0"></i>'
        out += f'<div style="flex:1;text-align:center;padding:1.2mm 0;border-radius:2mm;{"background:"+BAS+";color:"+PARCH if on else ""}"><div style="font-size:4.2pt;opacity:.7">{d}</div><div class="num" style="font-size:7pt">{n}</div>{dot}</div>'
    return f'<div class="row" style="gap:.8mm">{out}</div>'

def stele_card(title, sub, dark=True, icon=None, cta=''):
    bg, fg = (BAS, PARCH) if dark else (PARCHL, BAS)
    t = tex('cunBas') if dark else ''
    i = stele(12, f"--m:{GOLD if dark else BAS};--a:{PARCH if dark else GOLD};position:relative") if not icon else ic(icon, 7, fg)
    c = f'<div class="btn gd" style="margin-top:1.6mm;padding:1.2mm">{cta}</div>' if cta else ''
    return (f'<div class="card row" style="background:{bg};color:{fg};position:relative;overflow:hidden;align-items:center">{t}{i}'
            f'<div style="flex:1;position:relative"><div class="k" style="font-size:6.6pt;color:{GOLD if dark else BAS}">{title}</div><div style="opacity:.85">{sub}</div>{c}</div></div>')

def listrow(icon, title, sub='', right='', icol=BAS):
    s = f'<div class="mut">{sub}</div>' if sub else ''
    return f'<div class="row" style="padding:1.4mm 0;border-bottom:.2mm solid {PARCHD}">{ic(icon, 3.8, icol)}<div style="flex:1"><b>{title}</b>{s}</div><span class="mut">{right}</span>{ic("more", 2.6, GRAY, False)}</div>'

def steps(n, total, labels=None):
    return ('<div class="row" style="gap:1mm">' + ''.join(f'<div style="flex:1;height:.9mm;border-radius:.5mm;background:{BAS if i < n else PARCHD}"></div>' for i in range(total)) + '</div>')

def big(num, label, col=BAS):
    return f'<div><div class="num" style="font-size:12pt;line-height:1.2;color:{col}">{num}</div><div class="mut">{label}</div></div>'

def stele_frame(w_mm, h_mm, content='', bg=None, style=''):
    b = bg or f'linear-gradient(170deg,{GOLD2},{CLAY})'
    return f'<div style="width:{w_mm}mm;height:{h_mm}mm;border-radius:{w_mm/2}mm {w_mm/2}mm 1mm 1mm;background:{b};position:relative;overflow:hidden;{style}">{content}</div>'

def person(w_mm, col=BAS, style=''):
    return f'<svg style="width:{w_mm}mm;height:{w_mm*1.2:.1f}mm;{style}" viewBox="0 0 40 48"><circle cx="20" cy="14" r="9" fill="{col}"/><path d="M1 48c0-13 8.5-20 19-20s19 7 19 20z" fill="{col}"/></svg>'

def spacer(mm):
    return f'<div style="height:{mm}mm"></div>'
