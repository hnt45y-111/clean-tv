# يحسب قيم الطباعة CMYK من ملف FOGRA39 القياسي ويحفظها في cmyk.json
import json,subprocess,sys,os
from PIL import Image,ImageCms
here=os.path.dirname(os.path.abspath(__file__))
cols=json.loads(subprocess.check_output(['node','-e',"const {C}=require('./color.cjs');const o=[];for(const v of Object.values(C))typeof v==='string'?o.push(v):o.push(...Object.values(v));console.log(JSON.stringify([...new Set(o)]))"],cwd=here))
t=ImageCms.buildTransform(ImageCms.createProfile('sRGB'),ImageCms.getOpenProfile(sys.argv[1]),'RGB','CMYK',renderingIntent=1,flags=0x2000)
out={c:[round(v/255*100) for v in ImageCms.applyTransform(Image.new('RGB',(1,1),c),t).getpixel((0,0))] for c in cols}
json.dump(out,open(os.path.join(here,'cmyk.json'),'w'),indent=0);print(out)
