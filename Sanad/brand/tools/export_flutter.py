# يصدّر رموز الهوية (الشعار، المسلّة، الكلمة) إلى ملف Dart للتطبيق: Sanad/app/lib/brand/brand_svg.dart
# التشغيل: python3 Sanad/brand/tools/export_flutter.py
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sanad_ui as u
sym = {m.group(1): (m.group(2), m.group(3)) for m in re.finditer(r'<symbol id="(\w+)" viewBox="([^"]+)">(.*?)</symbol>', u.defs_symbols(), re.S)}
def body(name):
    b = sym[name][1]
    b = re.sub(r'var\(--m,#[0-9A-Fa-f]+\)', '$m', b)
    b = re.sub(r'var\(--a,#[0-9A-Fa-f]+\)', '$a', b)
    return b
def use_expand(b):
    # flutter_svg ما يدعم <svg> متداخلة، فنحوّل كل <use> إلى <g transform>.
    def rep(m):
        n, x, y, w, h = m.group(1), *map(float, m.groups()[1:])
        vx, vy, vw, vh = map(float, sym[n][0].split())
        sx, sy = w / vw, h / vh
        return f'<g transform="translate({x - vx * sx:.4f} {y - vy * sy:.4f}) scale({sx:.6f} {sy:.6f})">{body(n)}</g>'
    return re.sub(r'<use href="#(\w+)" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/>', rep, b)
out = ['// مولّد تلقائياً من Sanad/brand/tools/export_flutter.py — لا تعدّله يدوياً.', '// ignore_for_file: lines_longer_than_80_chars', '']
for name, fn in [('mark', 'markSvg'), ('stele', 'steleSvg'), ('wm', 'wordmarkSvg'), ('lockH', 'lockupHSvg'), ('lockV', 'lockupVSvg')]:
    vb, _ = sym[name]
    b = use_expand(sym[name][1]) if name.startswith('lock') else body(name)
    w, h = vb.split()[2:]
    out.append(f"const double {fn}Ratio = {float(w)} / {float(h)};")
    out.append(f"String {fn}(String m, String a) => '<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"{vb}\">{b}</svg>';\n")
open(os.path.join(os.path.dirname(__file__), '../../app/lib/brand/brand_svg.dart'), 'w').write('\n'.join(out))
print('ok')
