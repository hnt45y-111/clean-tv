const {C}=require('../lib/color.cjs');const G=require('../lib/geo.cjs');const P=require('../lib/page.cjs');
const {tx,art,page,rect,line,st,SEC}=P;
// 1 cover -------------------------------------------------------------
const k=.98,base=300,wa=G.ARABIC.w*.262,wl=G.LATIN.w*.077;
const cover=page({nofoot:true,bg:C.or.main,body:art(`<defs>${G.grad(C.or,'cv')}</defs>${rect(0,0,210,297,0,'url(#cv)')}
 ${G.roof(105,40,140,24,'#fff')}${G.name(G.ARABIC,105-wa/2,105,.262,'#fff',null)}
 ${G.fig('elder',105,base,k,'#fff',{extend:5})}${G.fig('kid',105+58*k,base,k,C.bl.deep,{extend:5})}${G.fig('kid',105-58*k,base,k,C.pk.deep,{extend:5})}
 ${G.name(G.LATIN,105-wl/2,257,.077,C.or.deep,null)}`)
 +`<div class="t" style="right:15mm;top:13mm;color:#fff;font-size:5.8mm;font-weight:700;line-height:1.35">دليل الهوية<br>البصرية</div><div class="t ltr" style="left:15mm;top:13mm;color:#fff;font-size:5.8mm;font-weight:700;line-height:1.35">Visual identity<br>guide</div>`});
// 2 contents + print check ---------------------------------------------
const contents=page({title:['المحتويات','Contents'],body:ctx=>{let y=38,h='',s='';for(const i of [1,2,3,4,5,6,7]){
   h+=tx(170,y,25,i,'num',`font-size:11mm;line-height:1.2;font-weight:800;color:${C.or.deep};text-align:right`)
     +tx(80,y+1.7,96,SEC[i][0],'','font-size:7mm;line-height:1.4;font-weight:700')
     +tx(34,y+2.7,90,SEC[i][1],'ltr',`font-size:5mm;line-height:1.5;font-weight:500;color:${C.ink2};text-align:left`)
     +tx(15,y+2.7,16,ctx.start[i]??'','ltr num','font-size:5mm;line-height:1.5;font-weight:700;text-align:left');
   s+=line(15,y+18,195,y+18);y+=22;}
  // 150 mm ruler
  const X=30,Y=254;let r=rect(15,204,180,68,6,C.or.tint);for(let i=0;i<=150;i++){const l=i%10===0?6:i%5===0?4.4:2.8;r+=line(X+i,Y,X+i,Y-l,C.ink,i%10===0?.25:.15);if(i%10===0)r+=st(X+i,Y+4.2,i,{fs:2.8,dir:'ltr'});}
  r+=line(X,Y,X+150,Y,C.ink,.25);
  return art(s+r)+h+tx(25,210,160,'قبل أن تقيس','h2')+tx(25,218.5,160,'كل القياسات في هذا الملف حقيقية بالمليمتر. اطبعه على ورق A4 بحجم 100% وأوقف خيار «ملاءمة الصفحة»، ثم ضع مسطرتك هنا: طول الخط 150 مم بالضبط.','b','line-height:1.65');}});
// 3 poster -------------------------------------------------------------
const poster=page({sec:1,nofoot:true,body:art(`${rect(140,0,70,297,0,C.bl.deep)}${rect(70,0,70.2,297,0,C.or.deep)}${rect(0,0,70.1,297,0,C.pk.deep)}
 ${G.roof(105,131,140,19,'#fff')}
 ${G.fig('elder',105,300,.86,'#fff',{extend:5})}${G.fig('kid',175,300,.86,'#fff',{extend:5})}${G.fig('kid',35,300,.86,'#fff',{extend:5})}`)
 +tx(10,12,185,'بيت واحد،<br>ولكل واحد لونه.','','font-size:28.5mm;line-height:1.2;font-weight:800;color:#fff;white-space:nowrap')
 +tx(15,88,180,'One home. A colour for everyone.','ltr','font-size:7.6mm;font-weight:700;color:#fff;text-align:left')});
// 4 the idea, four parts --------------------------------------------------
const ghost='#FFD3AE';
const part=(on)=>{const c=x=>on===x?C.or.deep:ghost;return G.stroke(G.SHIELD,28,c('s'))+G.stroke(G.ROOF,28,c('r'))+`<g fill="${c('e')}"><circle cx="228" cy="264" r="26"/><path d="M190 364v-28a38 38 0 0 1 76 0v28z"/></g><g fill="${c('k')}"><circle cx="300" cy="296" r="19"/><path d="M274 364v-12a26 26 0 0 1 52 0v12z"/></g>`;};
const parts=[['s','الدرع: الحماية','يحيط بالجميع من كل جهة.'],['r','السقف: البيت','خطّان يلتقيان في القمة ويظلّلان الكبير والصغير.'],['e','الكبير: المشرف','رأس دائري فوق جسم مقوّس.'],['k','الصغير: الطفل','نفس الشكل بحجم أصغر، لأنه من نفس العائلة.']];
const idea=page({sec:1,title:SEC[1],body:(()=>{let s='',h='';parts.forEach((p,i)=>{const x=i%2?15:108,y=i<2?92:186,mh=54;s+=rect(x,y,87,88,6,C.or.tint);s+=`<svg x="${x+(87-mh*G.mark.ratio)/2}" y="${y+7}" width="${mh*G.mark.ratio}" height="${mh}" viewBox="${G.MB.x} ${G.MB.y} ${G.MB.w} ${G.MB.h}">${part(p[0])}</svg>`;h+=tx(x+6,y+64.5,75,p[1],'h2','text-align:center')+tx(x+6,y+72,75,p[2],'b','text-align:center;font-size:4.2mm;line-height:1.35');});
 return art(s)+tx(45,36,150,'فاميليا تجمع أجهزة العائلة تحت سقف واحد. المشرف ينظّم الوقت والتطبيقات والمواقع، والطفل يستعمل جهازه وهو محمي.','lead')+tx(45,58,150,'المشرف قد يكون أباً أو أماً أو أخاً كبيراً، لذلك يرسم الشعار «كبيراً وصغيراً» ولا يحدّد من هو الكبير.','lead')+h;})()});
module.exports=[cover,contents,poster,idea];
