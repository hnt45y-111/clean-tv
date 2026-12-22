const {C}=require('../lib/color.cjs');const G=require('../lib/geo.cjs');const P=require('../lib/page.cjs');const W=require('../lib/words.json');const U=require('../lib/ui.cjs');
const {tx,art,page,rect,line,st,dimH,dimV,guide}=P;const n=G.n;
// 17 the typeface --------------------------------------------------------------------
const face=page({sec:4,title:['الخط','The typeface'],bg:C.ink,tc:'#fff',fc:'#C9C7DB',body:(()=>{const w=W.baytuna,k=172/(w.x1-w.x0),X=19,Y=44;const cols=[C.or.main,C.pk.main,C.bl.main,C.pk.main,C.bl.main,C.or.main];
 let s=`<g transform="translate(${n(X-w.x0*k)} ${n(Y-w.y0*k)}) scale(${k.toFixed(5)})"><path d="${w.body}" fill="#fff"/>${w.dots.map((d,i)=>`<path d="${d.d}" fill="${cols[i]}"/>`).join('')}</g>`,h='';
 const ws=[[400,'النص الطويل'],[500,'الشرح'],[600,'التسميات القصيرة'],[700,'الأزرار والبطاقات'],[800,'العناوين والأرقام']];ws.forEach((r,i)=>{const y=190+i*17;s+=line(15,y,195,y,'#4A4768',.25);h+=tx(115,y+2.6,80,'بقي لك 45 دقيقة','',`font-size:7.4mm;line-height:1.5;font-weight:${r[0]};color:#fff`)+tx(15,y+2.6,70,'45 minutes left','ltr',`font-size:7.4mm;line-height:1.5;font-weight:${r[0]};color:#fff;text-align:left`)+tx(80,y+3,42,`${r[1]}<br><span class="ltr">${r[0]}</span>`,'',`font-size:3.8mm;line-height:1.45;font-weight:500;color:#C9C7DB;text-align:center`);});
 return art(s)+tx(15,154,180,'<span class="ltr" style="font-weight:700">Baloo Bhaijaan 2</span> خط واحد للعربي والإنكليزي. نقاطه مدوّرة مثل رؤوس العائلة، وحروفه ليّنة الحواف. مجاني ومفتوح للاستعمال التجاري.','lead','color:#fff')+h;})()});
// 18 sizes ------------------------------------------------------------------------------
const sizes=page({sec:4,title:['أحجام الخط','Type sizes'],body:(()=>{let s='',h='';
 const row=(y,fs,fw,t,nm,use,c=C.ink)=>{h+=tx(62,y,133,t,'',`font-size:${fs}mm;line-height:1.3;font-weight:${fw};color:${c};white-space:nowrap`);const hh=fs*1.3;h+=tx(15,y+hh/2-5.6,45,`<b>${fs} مم</b><br>${nm}`,'num','font-size:3.9mm;line-height:1.42;font-weight:500;text-align:left');return y+hh;};
 h+=tx(15,34,180,'على شاشة الموبايل، بالحجم الحقيقي','h2',`color:${C.or.text}`);let y=44;
 for(const r of [[11,800,'45:00','رقم الوقت'],[4.8,800,'أجهزة العائلة','عنوان الشاشة واسم الطفل'],[3.4,700,'يوسف يطلب 15 دقيقة إضافية','البطاقة والزر والحقل'],[2.9,500,'ينتهي وقت اليوم عند الساعة 8:30 مساءً.','النص'],[2.4,500,'آخر تحديث قبل دقيقتين','أصغر نص مسموح']]){y=Math.max(y,0);const hh=Math.max(r[0]*1.3,13)+2;const off=(hh-r[0]*1.3)/2;row(y+off,r[0],r[1],r[2],r[3]);y+=hh+2.2;s+=line(15,y-.6,195,y-.6);y+=1.6;}
 y+=5;h+=tx(15,y,180,'على الورق، بالحجم الحقيقي','h2',`color:${C.or.text}`);y+=10.5;
 for(const r of [[22,800,'بيت واحد','الغلاف والملصق'],[10.5,800,'ألوان العائلة','عنوان الصفحة'],[5.6,700,'نقاطه مدوّرة مثل رؤوس العائلة','عنوان الفقرة'],[4.6,400,'المشرف ينظّم الوقت، والطفل يستعمل جهازه وهو محمي.','النص'],[3.7,500,'قيم المطبعة محسوبة لورق مصقول.','الملاحظة']]){const hh=Math.max(r[0]*1.3,13)+(r[0]===10.5?4:2);const off=(hh-r[0]*1.3)/2+(r[0]===10.5?1:0);row(y+off,r[0],r[1],r[2],r[3]);y+=hh+1.6;s+=line(15,y-.4,195,y-.4);y+=1.4;}
 return art(s)+h;})()});
// 19 two languages ------------------------------------------------------------------------
const two=page({sec:4,title:['العربي والإنكليزي','Two languages'],body:(()=>{let s='',h='';
 s+=rect(105,36,105,82,0,C.or.tint)+rect(0,36,105,82,0,C.ink);
 h+=tx(115,45,80,'النوم أولاً.','','font-size:13mm;line-height:1.25;font-weight:800')+tx(115,66,80,'يقفل الجهاز نفسه عند التاسعة مساءً، ويفتح عند السابعة صباحاً. المشرف وحده يغيّر الموعد.','b','font-size:5mm')
 +tx(15,45,80,'Sleep first.','ltr','font-size:13mm;line-height:1.25;font-weight:800;color:#fff;text-align:left')+tx(15,66,80,'The device locks itself at 9 pm and opens at 7 am. Only the supervisor can change the time.','ltr','font-size:5mm;line-height:1.6;color:#fff;text-align:left');
 // mirrored card, real size 60 × 29
 const y=152;s+=U.requestCard(120,y,C.bl,'يوسف يطلب 15 دقيقة','بقي له 5 دقائق',{line:true})+U.requestCard(30,y,C.bl,'Yousif wants 15 min','5 minutes left',{line:true,en:true});
 s+=dimH(120,180,y-4)+dimV(184,y,y+29)+dimH(30,90,y-4)+dimV(26,y,y+29,{side:'l'});
 h+=tx(15,127,180,'الشاشة الإنكليزية هي مرآة العربية: الأيقونة تنتقل إلى الجهة الأخرى، والمقاسات لا تتغيّر.','b','font-weight:600');
 const rules=[['حجم واحد','العربي والإنكليزي بنفس الحجم والسماكة وعلى نفس السطر.'],['أرقام واحدة','نكتب 0123456789 في اللغتين.'],['سطور مرتاحة','المسافة بين سطور النص 1.6 من حجم الخط، وبين سطور العنوان 1.25.'],['بلا تمديد','لا نمدّ الحروف العربية ولا نميل الخط ولا نباعد بين الحروف.']];
 rules.forEach((r,i)=>{const x=i%2?15:108,yy=200+(i>>1)*38;s+=line(x,yy,x+87,yy,C.ink,.35);h+=tx(x,yy+3.5,87,r[0],'h2')+tx(x,yy+12.5,87,r[1],'b');});
 return art(s)+h;})()});
module.exports=[face,sizes,two];
