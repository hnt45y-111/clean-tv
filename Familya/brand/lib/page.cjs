// Page helpers. Every coordinate is a real millimetre on A4 (210 × 297).
const {C}=require('./color.cjs');const {n}=require('./geo.cjs');
const css=(font)=>`
@page{size:216mm 303mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#fff}
body{font-family:Fam;color:${C.ink};font-weight:400;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-kerning:normal;text-rendering:geometricPrecision}
.page{position:relative;width:216mm;height:303mm;overflow:hidden;break-after:page;break-inside:avoid;background:#fff}
.in{position:absolute;left:3mm;top:3mm;width:210mm;height:297mm;direction:rtl}
.page:last-child{break-after:auto}
svg.art{position:absolute;left:0;top:0;width:210mm;height:297mm;display:block;overflow:visible}
svg text{font-family:Fam;text-rendering:geometricPrecision}
.t{position:absolute;text-wrap:pretty}
.t[style*="text-align:center"]{text-wrap:balance}
.ltr,bdi{direction:ltr;unicode-bidi:isolate}
.h1{font-size:10.5mm;line-height:1.25;font-weight:800;white-space:nowrap}
.h2{font-size:5.6mm;line-height:1.35;font-weight:700}
.h3{font-size:4.6mm;line-height:1.4;font-weight:700}
.b{font-size:4.6mm;line-height:1.6;font-weight:400}
.lead{font-size:5.6mm;line-height:1.55;font-weight:500}
.c{font-size:3.7mm;line-height:1.5;font-weight:500;color:${C.ink2}}
.s{font-size:3.2mm;line-height:1.45;font-weight:500}
.num{font-variant-numeric:tabular-nums}
.f{position:absolute;top:283mm;font-size:3.4mm;line-height:1.4;font-weight:500;color:${C.ink2};white-space:nowrap}
b{font-weight:700}
`;
// text block; x = left edge, w = width, in mm
const tx=(x,y,w,html,cls='b',style='')=>`<div class="t ${cls}" style="left:${n(x)}mm;top:${n(y)}mm;width:${n(w)}mm;${style}">${html}</div>`;
const art=(inner)=>`<svg class="art" viewBox="0 0 210 297" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
// a square-cornered block that reaches the page edge runs 3 mm past it (bleed)
const rect=(x,y,w,h,r,fill,extra='')=>{if(!r){if(x<=0){w+=x+3;x=-3;}if(x+w>=210)w=213-x;if(y<=0){h+=y+3;y=-3;}if(y+h>=297)h=300-y;}return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="${fill}" ${extra}/>`;};
const line=(x1,y1,x2,y2,c=C.line,w=.2,extra='')=>`<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${c}" stroke-width="${w}" ${extra}/>`;
const st=(x,y,s,o={})=>`<text x="${n(x)}" y="${n(y)}" font-size="${o.fs||3.1}" font-weight="${o.fw||600}" fill="${o.c||C.ink}" text-anchor="${o.a||'middle'}" direction="${o.dir||'rtl'}" ${o.x||''}>${s}</text>`;
const mm=v=>`${n(Math.round(v*100)/100)} مم`;
// dimension lines
const DC='#22203A';
function dimH(x1,x2,y,o={}){const c=o.c||DC,k=1.3,mid=(x1+x2)/2,lab=o.label??mm(x2-x1);const tight=x2-x1<11;const ly=o.below?y+(tight?4.7:4):y-(tight?2.9:1.6);return line(x1,y,x2,y,c,.18)+line(x1,y-k,x1,y+k,c,.18)+line(x2,y-k,x2,y+k,c,.18)+st(o.lx??mid,ly,lab,{c,fs:o.fs});}
function dimV(x,y1,y2,o={}){const c=o.c||DC,k=1.3,mid=(y1+y2)/2,lab=o.label??mm(y2-y1);const left=o.side==='l';return line(x,y1,x,y2,c,.18)+line(x-k,y1,x+k,y1,c,.18)+line(x-k,y2,x+k,y2,c,.18)+st(left?x-2:x+2,(o.ly??mid)+1.05,lab,{c,fs:o.fs,a:left?'start':'end'});}
// guide line (thin, dashed)
const guide=(x1,y1,x2,y2,c=C.ink2)=>line(x1,y1,x2,y2,c,.12,'stroke-dasharray="1 .8"');
const title=(ar,en,c=C.ink)=>`<div class="t h1" style="right:15mm;top:14mm;color:${c}">${ar}</div><div class="t h1 ltr" style="left:15mm;top:14mm;color:${c}">${en}</div>`;
const SEC={1:['الفكرة','The idea'],2:['الشعار','The logo'],3:['الألوان','Colour'],4:['الخطوط','Type'],5:['الأشكال والزوايا','Shapes and corners'],6:['المقاسات','Sizes'],7:['أمثلة الاستعمال','In use']};
const page=(o)=>{const c=o.fc||C.ink2;return {...o,html:(no,ctx)=>`<section class="page" id="p${no}" style="${o.bg?`background:${o.bg}`:''}"><div class="in">${typeof o.body==='function'?o.body(ctx):o.body}${o.title?title(o.title[0],o.title[1],o.tc):''}${o.sec&&!o.nofoot?`<div class="f" style="right:15mm;color:${c}"><b>${o.sec}</b>&ensp;${SEC[o.sec][0]}</div>`:''}${o.nofoot?'':`<div class="f ltr" style="left:15mm;font-weight:700;color:${c}">${no}</div>`}</div></section>`};};
module.exports={css,tx,art,rect,line,st,mm,dimH,dimV,guide,title,page,SEC};
