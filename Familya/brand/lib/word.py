# يستخرج رسم كلمة من الخط (مع فصل النقاط الدائرية) ويحفظها في words.json
import json,os,uharfbuzz as hb
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.ttLib import TTFont
here=os.path.dirname(os.path.abspath(__file__))
def word(text,wght,rtl=True):
    p=os.path.join(here,'..','fonts',f'BalooBhaijaan2-{wght}.ttf');f=TTFont(p);gs=f.getGlyphSet();names=f.getGlyphOrder()
    face=hb.Face(open(p,'rb').read());font=hb.Font(face);buf=hb.Buffer();buf.add_str(text);buf.guess_segment_properties();hb.shape(font,buf,{'kern':True,'liga':True})
    x=0;body=[];dots=[];X0=Y0=1e9;X1=Y1=-1e9
    for i,pos in zip(buf.glyph_infos,buf.glyph_positions):
        rec=DecomposingRecordingPen(gs);gs[names[i.codepoint]].draw(rec)
        t=(1,0,0,-1,x+pos.x_offset,-pos.y_offset);cont=[];cur=[]
        for op,a in rec.value:
            cur.append((op,a))
            if op in('closePath','endPath'):cont.append(cur);cur=[]
        for c in cont:
            r=RecordingPen();r.value=c;b=BoundsPen(None);tp=TransformPen(b,t);r.replay(tp);x0,y0,x1,y1=b.bounds
            X0=min(X0,x0);Y0=min(Y0,y0);X1=max(X1,x1);Y1=max(Y1,y1);w,h=x1-x0,y1-y0
            s=SVGPathPen(None,ntos=lambda v:('%.1f'%v).rstrip('0').rstrip('.'));r.replay(TransformPen(s,t))
            isdot=.8<w/h<1.25 and w<260 and (y0>30 or y1<-330)
            (dots if isdot else body).append(dict(d=s.getCommands(),cx=(x0+x1)/2,cy=(y0+y1)/2,r=(w+h)/4) if isdot else s.getCommands())
        x+=pos.x_advance
    return dict(text=text,body=' '.join(body),dots=dots,x0=X0,y0=Y0,x1=X1,y1=Y1,upem=f['head'].unitsPerEm)
out={'baytuna':word('بيتنا',800),'home':word('home',800)}
json.dump(out,open(os.path.join(here,'words.json'),'w'),ensure_ascii=False)
for k,v in out.items():print(k,len(v['dots']),[ (round(d['cx']),round(d['cy']),round(d['r'])) for d in v['dots']],round(v['x0']),round(v['y0']),round(v['x1']),round(v['y1']),v['upem'])
