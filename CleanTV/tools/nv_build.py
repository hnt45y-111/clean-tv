# Builds assets/nv/ from the designer's layer file (TV-Studio html): the five home screens as SVG templates
# (apps row taken out and drawn live, reference-only captions removed, live parts tagged with data-k), photos and fonts.
import re, json, base64, os, sys
from xml.etree import ElementTree as ET
# usage: python3 CleanTV/tools/nv_build.py <TV-Studio.html>
SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'src', 'main', 'assets', 'nv') + '/'
os.makedirs(OUT + 'img', exist_ok=True); os.makedirs(OUT + 'f', exist_ok=True)
s = open(SRC, encoding='utf-8').read()
kit = json.loads(re.search(r'<script type="application/json" id="kit">(.*?)</script>', s, re.S).group(1))
faces = re.search(r'<style id="faces">(.*?)</style>', s, re.S).group(1)
# fonts
fnames = []
for i, m in enumerate(re.finditer(r"@font-face\{font-family:'([^']+)';font-weight:(\d+);src:url\('data:font/ttf;base64,([A-Za-z0-9+/=]+)'\)", faces)):
    fam, w, b = m.group(1), m.group(2), m.group(3)
    fn = '%s-%s.ttf' % (fam.replace(' ', ''), w)
    open(OUT + 'f/' + fn, 'wb').write(base64.b64decode(b)); fnames.append((fam, w, fn))
print('fonts', fnames)
NS = {'svg': 'http://www.w3.org/2000/svg', 'inkscape': 'http://www.inkscape.org/namespaces/inkscape', 'xlink': 'http://www.w3.org/1999/xlink'}
for k, v in NS.items(): ET.register_namespace('' if k == 'svg' else k, v)
IL = '{http://www.inkscape.org/namespaces/inkscape}label'
THEMES = [('blue', 0), ('paper', 1), ('emerald', 2), ('cine', 3), ('lav', 4)]
DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
used_photos = set()
out = {}; meta = {}
def txt(e): return ''.join(e.itertext()).strip()
for tid, di in THEMES:
    root = ET.fromstring(kit['docs'][di])
    par = {c: p for p in root.iter() for c in p}
    def anc(e):
        l = []
        while e in par:
            e = par[e]; lb = e.get(IL)
            if lb: l.append(lb)
        return l
    m = {'apps': None}
    # 1. remove apps row (record geometry) and reference-only captions
    for e in list(root.iter()):
        lb = e.get(IL) or ''
        if lb == 'صف التطبيقات' and e in par:
            xs = []; y = None
            for c in e:
                cl = c.get(IL) or ''
                if cl == 'الفاصل بين التطبيقات': m['div'] = {'x': float(c.get('x1')), 'y1': float(c.get('y1')), 'y2': float(c.get('y2')), 'stroke': c.get('stroke'), 'w': float(c.get('stroke-width'))}
                elif cl == 'التطبيقات الإضافية':
                    m['exOp'] = float(c.get('opacity')); m['ex'] = [float(re.search(r'translate\(([\d.]+)', g.get('transform')).group(1)) for g in c]
                elif cl.startswith('تطبيق'):
                    tr = re.search(r'translate\(([\d.]+) ([\d.]+)', c.get('transform')); xs.append(float(tr.group(1))); y = float(tr.group(2))
                    for t in c.iter():
                        if t.tag.endswith('text') and t.get('y') and float(t.get('y')) > 60: m['lbl'] = {'fill': t.get('fill'), 'fs': float(t.get('font-size'))}
                        if t.tag.endswith('rect') and t.get(IL) == 'حد التركيز': m['focus'] = t.get('stroke')
            m['apps'] = {'x': sorted(xs, reverse=True), 'y': y}
            par[e].remove(e)
        elif ('المرجع' in lb or 'عبارات الألبوم' in lb) and e in par:
            par[e].remove(e)
    par = {c: p for p in root.iter() for c in p}
    # 2. tag live parts
    occ_i = 0
    for e in root.iter():
        tag = e.tag.split('}')[1]; lb = e.get(IL) or ''; A = anc(e)
        if tag == 'text':
            t = txt(e); k = None
            inOcc = any('مناسب' in a or 'التقويم الهجري' in a for a in A)
            if t == '10:08': k = 'time'
            elif t in DAYS: k = 'day'
            elif t in ('22°C', '22°'): k = 'temp'
            elif t == 'بغداد': k = 'city'
            elif t == '64%': k = 'stor'
            elif t == 'متصل': k = 'net'
            elif t == 'Wi-Fi': k = 'netname'
            elif t == 'صوري': k = 'ptitle'
            elif inOcc:
                if t in ('المناسبة القادمة',): k = 'olabel'
                elif t == 'تحديث تلقائي': k = None
                elif t.startswith('مناسبات '): k = 'otitle'
                elif tid == 'cine' and re.match(r'^[٠-٩]+ ', t): k = 'od%d' % (len([x for x in root.iter() if x.get('data-k', '').startswith('od')]))
                elif tid == 'cine' and t.startswith('ولادة'): k = 'on%d' % (len([x for x in root.iter() if x.get('data-k', '').startswith('on')]))
                elif tid == 'paper' and re.match(r'^[٠-٩]+$', t): k = 'oday'
                elif tid == 'paper' and t == 'شعبان': k = 'omon'
                elif re.match(r'^[٠-٩]+ ', t): k = 'odate'
                elif t == 'عليه السلام': k = 'osub'
                else: k = 'oname'
            elif any(a in ('ويدجت المعلومات الموحّد', 'ويدجت المعلومات', 'الساعة والمعلومات', 'الوقت والحكمة', 'الوقت والآية', 'الآية ومصدرها') for a in A):
                if t == '“': k = None
                elif 'سورة' in t or 'عليه السلام' in t: k = 'wsrc'
                elif len(t) > 6 and t not in ('التخزين',): k = 'wtext'
            if k: e.set('data-k', k)
        if tag == 'image' and e.get('data-photo'):
            ph = e.get('data-photo'); used_photos.add(ph)
            if 'المناسبة' in ' '.join(A) or 'مناسبة' in ' '.join(A) or lb == 'صورة المرقد': e.set('data-k', 'oimg')
            elif A and A[-1].startswith('خلفية'): e.set('data-k', 'bgimg')
            else: e.set('data-k', 'photo')
            e.set('href', 'nv/img/%s.jpg' % ph)
        if lb == 'نسبة الاستخدام': e.set('data-k', 'ring')
        if lb == 'عقرب الساعة': e.set('data-k', 'hh')
        if lb == 'عقرب الدقائق': e.set('data-k', 'mh')
        if lb == 'مؤشر الصور': e.set('data-k', 'dots')
        if tag == 'g' and par.get(e) is not None and (par[e].get(IL) == 'الاختصارات السريعة'):
            sc = {'إيقاف التشغيل': 'power', 'إعدادات الجهاز': 'devset', 'المداخل': 'inputs', 'بحث': 'search', 'تعديل الواجهة': 'edit'}.get(lb)
            if sc:
                e.set('data-sc', sc)
                inner = ET.Element('{http://www.w3.org/2000/svg}g', {'data-in': '1'})
                for c in list(e): e.remove(c); inner.append(c)
                e.append(inner)
        if tag == 'g' and lb.startswith('ويدجت') or lb in ('الساعة والمعلومات', 'المناسبة القادمة', 'الصور الشخصية', 'مناسبات شعبان', 'التقويم الهجري الورقي', 'الوقت والحكمة', 'الوقت والآية', 'الاختصارات السريعة') or lb.startswith('مناسبة '):
            if par.get(e) is root: e.set('data-w', lb)
    # strip inkscape labels / data-n to save bytes, keep ids
    for e in root.iter():
        for a in (IL, 'data-n'):
            if a in e.attrib: del e.attrib[a]
    svg = ET.tostring(root, encoding='unicode')
    out[tid] = svg; meta[tid] = m
    tags = sorted(set(re.findall(r'data-k="([a-z0-9]+)"', svg))); sc = re.findall(r'data-sc="([a-z]+)"', svg); ws = re.findall(r'data-w="([^"]+)"', svg)
    print(tid, len(svg), tags, sc, ws, m.get('lbl'), m['apps']['y'] if m['apps'] else None)
for ph in sorted(used_photos | {'emerald', 'ivory', 'flower', 'balloon'}):
    b = kit['images'][ph]; fn = OUT + 'img/%s.jpg' % ph; open(fn, 'wb').write(base64.b64decode(b.split(',', 1)[1]))
    try:
        from PIL import Image
        im = Image.open(fn).convert('RGB')
        if ph not in used_photos: im.thumbnail((900, 500), Image.LANCZOS)   # only a card of the gallery: no bigger than it is shown
        im.save(fn, quality=84, optimize=True)   # baseline: quicker to open on a TV than progressive
    except Exception as e: print('kept original', ph, e)
js = '/* الواجهات الجديدة: قوالب الشاشات الخمس من ملف الطبقات (TV-Studio). يبنيها tools/nv_build.py ولا تُعدَّل يدوياً. */\n'
js += 'window.NV_SVG = ' + json.dumps(out, ensure_ascii=False) + ';\nwindow.NV_META = ' + json.dumps(meta, ensure_ascii=False) + ';\n'
open(OUT + 'themes.js', 'w', encoding='utf-8').write(js)
css = ''.join("@font-face{font-family:'%s';font-weight:%s;src:url('f/%s') format('truetype')}\n" % (fam, w, fn) for fam, w, fn in fnames)
open(OUT + 'fonts.css', 'w').write(css)
print('photos', sorted(used_photos), os.path.getsize(OUT + 'themes.js'))
