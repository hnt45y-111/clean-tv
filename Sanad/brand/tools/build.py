# يبني guidelines.html من guidelines.src.html:
# يحوّل «سند» من خط Noto Kufi Arabic (800) إلى مسارات، ويبدّل نقطة النون بدائرة هندسية (شمس العدل)،
# ويركّب الشعار الأفقي والعمودي على وحدة القياس (و).
# التشغيل من مجلد Sanad/brand:  python3 tools/build.py && node render_pdf.cjs
import io, os, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.transformPen import TransformPen

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def symbols():
    f = TTFont(os.path.join(HERE, 'fonts/noto-kufi-arabic-arabic-800-normal.woff2')); f.flavor = None
    bio = io.BytesIO(); f.save(bio); data = bio.getvalue()
    font = TTFont(io.BytesIO(data)); gs = font.getGlyphSet(); order = font.getGlyphOrder()
    hf = hb.Font(hb.Face(hb.Blob(data))); buf = hb.Buffer(); buf.add_str('سند'); buf.guess_segment_properties(); hb.shape(hf, buf, {})

    x = 0; letters = []; dot = None
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        rec = RecordingPen(); gs[name].draw(rec)
        sp = SVGPathPen(gs); bp = BoundsPen(gs)
        m = (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset)
        rec.replay(TransformPen(sp, m)); rec.replay(TransformPen(bp, m))
        if name.startswith('dot'): dot = bp.bounds
        else: letters.append(sp.getCommands())
        x += pos.x_advance

    # الأبعاد: ارتفاع جسم الحروف (السين) = ٢٫٥و، يعني الحروف توقف لحد خط انطلاق القوس بالرمز
    BODY = 499.0
    U = BODY / 2.5                     # و بوحدات الخط
    X0, X1, YTOP = 45.0, 2057.0, -813.0
    cx, cy = (dot[0] + dot[2]) / 2, (dot[1] + dot[3]) / 2
    r = 0.375 * U                      # قطر نقطة النون = ٠٫٧٥و = ٣/٤ قطر الشمس
    W, H = X1 - X0, -YTOP
    letters_d = ' '.join(letters)
    wm = (f'<symbol id="wm" viewBox="{X0} {YTOP} {W:.1f} {H:.1f}">'
          f'<path fill="var(--m,#1A3A8F)" d="{letters_d}"/>'
          f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.2f}" fill="var(--a,#E9A21A)"/></symbol>')
    # وحدات التركيب: و = ٨ (نفس شبكة الرمز)
    s = 8 / U; ww, wh = W * s, H * s
    lockH_w = 32 + 8 + ww
    lockH = (f'<symbol id="lockH" viewBox="0 0 {lockH_w:.2f} 36">'
             f'<use href="#mark" x="{ww+8:.2f}" y="0" width="32" height="36"/>'
             f'<use href="#wm" x="0" y="{36-wh:.2f}" width="{ww:.2f}" height="{wh:.2f}"/></symbol>')
    lockV_h = 36 + 8 + wh
    lockV = (f'<symbol id="lockV" viewBox="0 0 {ww:.2f} {lockV_h:.2f}">'
             f'<use href="#mark" x="{(ww-32)/2:.2f}" y="0" width="32" height="36"/>'
             f'<use href="#wm" x="0" y="44" width="{ww:.2f}" height="{wh:.2f}"/></symbol>')
    print(f'wordmark {ww/8:.3f}و × {wh/8:.3f}و · lockH {lockH_w/8:.3f}و × 4.5و · lockV {ww/8:.3f}و × {lockV_h/8:.3f}و')
    return wm, lockH, lockV, lockH_w, lockV_h, ww, W, H

if __name__ == '__main__':
    wm, lockH, lockV, lockH_w, lockV_h, ww, W, H = symbols()
    src = open(os.path.join(HERE, 'guidelines.src.html'), encoding='utf-8').read()
    out = src.replace('<!--SYMBOLS-->', wm + lockH + lockV)
    for k, v in {'LOCKH_RATIO': f'{lockH_w/36:.4f}', 'LOCKV_RATIO': f'{ww/lockV_h:.4f}', 'WM_RATIO': f'{W/H:.4f}'}.items():
        out = out.replace('{{' + k + '}}', v)
    open(os.path.join(HERE, 'guidelines.html'), 'w', encoding='utf-8').write(out)
