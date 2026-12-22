// يبني ملف هوية Familya: node build.cjs   (PDF بمقاس A4 حقيقي 210 × 297 مم)
const fs=require('fs'),os=require('os'),path=require('path');const {execFileSync}=require('child_process');const {chromium}=require('playwright');
const {css}=require('./lib/page.cjs');
const dir=__dirname,out=process.env.OUT||path.join(dir,'Familya-Visual-Identity.pdf'),TITLE='Familya | دليل الهوية البصرية';
const only=process.env.ONLY;const files=fs.readdirSync(path.join(dir,'pages')).filter(f=>f.endsWith('.cjs')&&(!only||new RegExp(only).test(f))).sort();
const pages=files.flatMap(f=>require('./pages/'+f));
const face=fs.readdirSync(path.join(dir,'fonts')).filter(f=>f.endsWith('.ttf')).map(f=>`@font-face{font-family:Fam;src:url("file://${path.join(dir,'fonts',f)}");font-weight:${f.match(/-(\d+)\.ttf/)[1]}}`).join('');
const ctx={start:{}};pages.forEach((p,i)=>{if(p.sec&&!(p.sec in ctx.start))ctx.start[p.sec]=i+1});
const html=`<!doctype html><html lang="ar"><head><meta charset="utf-8"><title>${TITLE}</title><style>${face}${css()}</style></head><body>${pages.map((p,i)=>p.html(i+1,ctx)).join('\n')}</body></html>`;
// centre icon + label together inside each button (needs the real width of the label)
const centre=()=>{for(const g of document.querySelectorAll('g.bt')){const i=g.querySelector('g'),t=g.querySelector('text'),is=+g.dataset.is,gap=+g.dataset.gap,w=t.getComputedTextLength(),r=+g.dataset.cx+(is+gap+w)/2;i.setAttribute('transform',i.getAttribute('transform').replace(/translate\([^ ]+/,`translate(${(r-is).toFixed(3)}`));t.setAttribute('x',(r-is-gap).toFixed(3));}};
(async()=>{const tmp=process.env.HTML||path.join(os.tmpdir(),'familya.html'),raw=path.join(os.tmpdir(),`familya-${process.pid}.pdf`);fs.writeFileSync(tmp,html);
 const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+tmp);await p.evaluate(()=>document.fonts.ready);await p.evaluate(centre);
 await p.pdf({path:raw,width:'216mm',height:'303mm',printBackground:true,preferCSSPageSize:true});await b.close();
 execFileSync('python3',[path.join(dir,'lib','crop.py'),raw,out,TITLE],{stdio:'inherit'});fs.unlinkSync(raw);
 console.log(pages.length,'pages →',out,(fs.statSync(out).size/1024).toFixed(0)+' KB');})();
