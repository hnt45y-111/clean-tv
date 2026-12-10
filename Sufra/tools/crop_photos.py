# cuts the real dish photos out of the restaurant's own printed menu (src-menu/) -> web/img/
from PIL import Image, ImageFilter, ImageDraw
import os
R = os.path.dirname(os.path.abspath(__file__)) + '/..'
m1 = Image.open(R + '/src-menu/menu-1.jpg').convert('RGB')
m2 = Image.open(R + '/src-menu/menu-2.jpg').convert('RGB')
crops = {
  'pizza':     (m1, (828, 190, 962, 250)),
  'kentucky':  (m1, (818, 302, 922, 380)),
  'crispy':    (m1, (818, 458, 932, 522)),
  'cola':      (m1, (856, 612, 932, 696)),
  'rizo':      (m1, (476, 142, 568, 222)),
  'fish':      (m1, (388, 618, 548, 698)),
  'kabsa':     (m1, (562, 616, 718, 700)),
  'mandi_chk': (m2, (710, 258, 812, 352)),
  'mandi_lamb':(m2, (912, 220, 1052, 332)),
  'kebab':     (m2, (86, 614, 204, 672)),
  'skewers':   (m2, (240, 600, 332, 668)),
  'platter':   (m2, (800, 556, 960, 672)),
  'logo':      (m2, (440, 52, 628, 262)),
}
os.makedirs(R + '/web/img', exist_ok=True)
for k, (im, box) in crops.items():
    c = im.crop(box)
    w, h = c.size
    # the menu is low-res: upscale smoothly and sharpen a little so thumbnails look clean
    c = c.resize((w * 4, h * 4), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
    c.save(R + '/web/img/%s.jpg' % k, quality=88)
# contact sheet for checking the cuts
names = list(crops)
sheet = Image.new('RGB', (1500, 700), 'white')
x = y = 0
for n in names:
    t = Image.open(R + '/web/img/%s.jpg' % n); t.thumbnail((340, 220))
    if x + t.width > 1500: x = 0; y += 230
    sheet.paste(t, (x, y)); ImageDraw.Draw(sheet).text((x + 4, y + 4), n, fill='red'); x += t.width + 10
sheet.save('/tmp/claude-0/s/549379851740/scratchpad/crops.png')
