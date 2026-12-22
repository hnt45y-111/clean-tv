# Cut the 3 mm bleed so that every page is exactly A4 (210 × 297 mm): python3 crop.py in.pdf out.pdf "title"
import sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject, NameObject, TextStringObject, DictionaryObject, BooleanObject
MM = 72 / 25.4
src, out, title = sys.argv[1:4]
r = PdfReader(src); w = PdfWriter(clone_from=r)
for p in w.pages:
    top = float(p.mediabox.top) - 3 * MM; left = float(p.mediabox.left) + 3 * MM
    box = RectangleObject([round(v, 3) for v in (left, top - 297 * MM, left + 210 * MM, top)])
    for k in ('/MediaBox', '/CropBox', '/TrimBox', '/BleedBox', '/ArtBox'):
        p[NameObject(k)] = box
root = w._root_object
root[NameObject('/Lang')] = TextStringObject('ar')
root[NameObject('/ViewerPreferences')] = DictionaryObject({NameObject('/Direction'): NameObject('/R2L'), NameObject('/DisplayDocTitle'): BooleanObject(True), NameObject('/PrintScaling'): NameObject('/None')})
w.metadata = {'/Title': title}
w.write(out)
