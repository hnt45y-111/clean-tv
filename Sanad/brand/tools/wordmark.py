# يحوّل كلمة «سند» إلى مسارات SVG من خط Noto Kufi Arabic، ويفصل نقطة النون حتى تتلوّن بالذهبي
import sys, json, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

path, text = sys.argv[1], sys.argv[2]
font = TTFont(path); gs = font.getGlyphSet()
blob = hb.Blob.from_file_path(path); face = hb.Face(blob); hf = hb.Font(face)
buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
hb.shape(hf, buf, {})
order = font.getGlyphOrder()
x = 0; parts = []
for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
    name = order[info.codepoint]
    rec = RecordingPen(); gs[name].draw(rec)
    # تقسيم إلى contours
    contours, cur = [], []
    for op, args in rec.value:
        cur.append((op, args))
        if op in ('closePath', 'endPath'): contours.append(cur); cur = []
    for c in contours:
        sp = SVGPathPen(gs); bp = BoundsPen(gs)
        tp = TransformPen(sp, (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset))
        tb = TransformPen(bp, (1, 0, 0, -1, x + pos.x_offset, -pos.y_offset))
        for op, args in c: getattr(tp, op)(*args); getattr(tb, op)(*args)
        parts.append({'glyph': name, 'd': sp.getCommands(), 'b': bp.bounds})
    x += pos.x_advance
print(json.dumps({'advance': x, 'upm': font['head'].unitsPerEm, 'parts': parts}))
