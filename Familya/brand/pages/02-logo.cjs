const {C,contrast}=require('../lib/color.cjs');const G=require('../lib/geo.cjs');const P=require('../lib/page.cjs');
const {tx,art,page,rect,line,st,dimH,dimV,guide,mm}=P;const n=G.n;
const pct=v=>(Math.round(v/512*1000)/10)+'%';
// 5 icon -----------------------------------------------------------------
const icon=page({sec:2,title:['الأيقونة','The icon'],bg:C.or.tint,body:(()=>{let s=G.icon(38,42,134);
 const X=[139,77,15],y=206;s+=`<circle cx="${X[0]+46}" cy="${y+8}" r="8" fill="${C.or.light}"/><circle cx="${X[0]+34}" cy="${y+8}" r="8" fill="${C.or.deep}"/>`;
 s+=`<g transform="translate(${X[1]+56-16*G.mark.ratio} ${y-.6})">${G.mark(0,0,17,C.or.deep)}</g>`;
 s+=`<path d="M${X[2]+38} ${y+16}V${y+4.5}A4.5 4.5 0 0 1 ${X[2]+42.5} ${y}H${X[2]+56}" fill="none" stroke="${C.or.deep}" stroke-width="2.2" stroke-linecap="round" transform="translate(${2*X[2]+94} 0) scale(-1 1)"/>`;
 return art(s)+tx(X[0],y+22,56,'لون متدرّج','h2')+tx(X[0],y+30.5,56,'يبدأ فاتحاً من أعلى اليسار وينتهي غامقاً في أسفل اليمين.')
 +tx(X[1],y+22,56,'رسم أبيض واحد','h2')+tx(X[1],y+30.5,56,'الدرع والسقف والكبير والصغير كلها بيضاء وبلا ظلال.')
 +tx(X[2],y+22,56,'زوايا مدوّرة','h2')+tx(X[2],y+30.5,56,`نصف قطر الزاوية ${pct(116)} من عرض الأيقونة، في كل الأحجام.`);})()});
// 6 name -----------------------------------------------------------------
const nameP=page({sec:2,title:['الاسم','The name'],fc:'#C9C7DB',body:(()=>{const k=.35,x=30,y=57,A=G.ARABIC,L=G.LATIN;const px=d=>x+(d.x-A.x0)*k,py=d=>y+(d.y-A.top)*k;
 let s=rect(0,170,210,127,0,C.ink);s+=G.name(A,x,y,k);const D=A.dots,r=G.DOT*k;
 s+=line(px(D[0]),py(D[0])-r-1.5,px(D[0]),46,C.or.deep,.35)+line(px(D[1]),py(D[1])+r+1.5,px(D[1]),133,C.bl.deep,.35)+line(px(D[2]),py(D[2])+r+1.5,px(D[2]),133,C.pk.deep,.35);
 const kl=150/L.w,yl=203,dx=30+(L.dots[0].x)*kl,dy=yl+(L.dots[0].y-L.top)*kl;s+=G.name(L,30,yl,kl,'#fff');s+=line(dx,dy-G.DOT*kl-1.5,dx,192,C.or.light,.35);
 return art(s)+tx(px(D[0])-20,38.5,40,'المشرف','h3',`text-align:center;color:${C.or.text}`)+tx(px(D[1])-9,133.5,18,'الولد','h3',`text-align:center;color:${C.bl.text}`)+tx(px(D[2])-9,133.5,18,'البنت','h3',`text-align:center;color:${C.pk.text}`)
 +tx(15,150,180,'نقطة الفاء فوق الجميع: المشرف. ونقطتا الياء تحت: الولد والبنت.','lead','text-align:center')
 +tx(dx-20,183,40,'المشرف','h3',`text-align:center;color:${C.or.light}`)
 +tx(30,258,150,'الاسم مرسوم خصيصاً وليس مكتوباً بخط جاهز: سماكة واحدة وأطراف دائرية، مثل السقف في الأيقونة.','b','text-align:center;color:#fff');})()});
// 7 lockups ---------------------------------------------------------------
const lockups=page({sec:2,title:['تركيب الشعار','Lockups'],nofoot:true,body:(()=>{let s=rect(75,123,135,87,0,C.ink)+rect(0,36,75,174,0,C.or.tint)+rect(0,210,210,87,0,C.or.deep);
 const S1=38;s+=G.lockAr(75+(135-G.lockW.ar(S1))/2,51,S1);const S2=30;s+=G.lockEn(75+(135-G.lockW.en(S2))/2,141,S2,{c:'#fff'});
 const S3=28;s+=G.lockBi((210-G.lockW.bi(S3))/2,229,S3,{mono:true,c:'#fff',dots:null});const S4=42;s+=G.lockV(16.5,55,S4);
 return art(s)+tx(85,101,115,'<b>العربي.</b> الأيقونة على اليمين، والاسم بعدها.','b','text-align:center')
 +tx(85,186,115,'<b>الإنكليزي.</b> الأيقونة على اليسار، والاسم بعدها.','b','text-align:center;color:#fff')
 +tx(8,160,59,'<b>العمودي.</b> الأيقونة والاسمان بعرض واحد بالضبط.','b','text-align:center')
 +tx(25,271,160,'<b style="font-weight:800">اللغتان معاً.</b> الإنكليزي يدخل من اليسار والعربي من اليمين، ويلتقيان عند البيت.','b','text-align:center;color:#fff;font-weight:700');})()});
// 8 icon construction -------------------------------------------------------
const build=page({sec:2,title:['بناء الأيقونة','Icon construction'],body:(()=>{const u=.2,X=48.4,Y=50,S=102.4,x=v=>X+v*u,y=v=>Y+v*u;let s=G.icon(X,Y,S);const O='#fff';
 // outside dimensions
 s+=dimH(X,X+S,Y-5)+guide(x(94),y(454),x(94),Y+S+8)+guide(x(418),y(254),x(418),Y+S+8)+dimH(x(94),x(418),Y+S+7,{below:true});
 s+=guide(x(256),y(62),184.1,y(62))+guide(x(256),y(454),184.1,y(454))+dimV(183.1,y(62),y(454));
 // leaders to labels: [from x,y] → [to x,y] label
 const lead=(x1,y1,x2,y2,t,side)=>line(x1,y1,x2,y2,C.ink,.2)+`<circle cx="${n(x1)}" cy="${n(y1)}" r=".7" fill="${C.ink}"/>`+st(side==='r'?x2+1.5:x2-1.5,y2+1.1,t,{a:side==='r'?'end':'start'});
 // corner radius
 s+=`<circle cx="${x(116)}" cy="${y(116)}" r="${116*u}" fill="none" stroke="${C.ink}" stroke-width=".15" stroke-dasharray="1 .8"/>`;
 s+=lead(x(116)-116*u*Math.SQRT1_2,y(116)-116*u*Math.SQRT1_2,X-6,Y+4,'الزاوية 23.2 مم','l');
 s+=lead(x(108),y(215),X-6,y(190),'الخط 5.6 مم','l')+lead(x(228-22),y(264),X-6,y(264),'رأس الكبير 10.4 مم','l')+lead(x(196),y(345),X-6,y(338),'جسم الكبير 15.2 مم','l');
 s+=lead(x(318),y(218),X+S+3,y(196),'السقف 42.4 مم','r')+lead(x(315),y(296),X+S+3,y(296),'رأس الصغير 7.6 مم','r')+lead(x(322),y(352),X+S+3,y(356),'جسم الصغير 10.4 مم','r');
 // table
 const rows=[['الزاوية',116],['سماكة الخط',28],['عرض الدرع',324],['ارتفاع الدرع',392],['عرض السقف',212],['رأس الكبير',52],['رأس الصغير',38]];const ty=188;
 let h='';const col=[150,105,60,15],cw=[45,45,45,45];const hd=['الجزء','النسبة من العرض','أيقونة 40 مم','أيقونة 100 مم'];
 hd.forEach((t,i)=>h+=tx(col[i],ty,cw[i],t,'h3',i?'text-align:center':''));s+=line(15,ty+9,195,ty+9,C.ink,.35);
 rows.forEach((r,j)=>{const yy=ty+11+j*10.2;h+=tx(col[0],yy,45,r[0],'b')+tx(col[1],yy,45,(r[1]/5.12).toFixed(1)+'%','b num','text-align:center')+tx(col[2],yy,45,(r[1]/512*40).toFixed(1)+' مم','b num','text-align:center')+tx(col[3],yy,45,(r[1]/512*100).toFixed(1)+' مم','b num','text-align:center');s+=line(15,yy+8.8,195,yy+8.8);});
 return art(s)+h;})()});
// 9 name construction ---------------------------------------------------------
const nbuild=page({sec:2,title:['بناء الاسم','Name construction'],body:(()=>{const k=.25,A=G.ARABIC,L=G.LATIN;let s='';
 const draw=(g,X,Y,lx,rx)=>{const x=v=>X+(v-g.x0)*k,y=v=>Y+(v-g.top)*k;let r='';for(const v of [-50,0,100,g.bot])r+=guide(lx,y(v),rx,y(v));r+=G.name(g,X,Y,k);r+=dimV(lx+2,y(-50),y(0),{side:'l'})+dimV(lx+2,y(0),y(100),{side:'l'})+dimV(lx+2,y(100),y(g.bot),{side:'l'});return {r,x,y};};
 const a=draw(A,80,50,68,192);s+=a.r;const al=A.x0+12;s+=dimH(a.x(al-12),a.x(al+12),46);const d=A.dots[0];s+=dimH(a.x(d.x-G.DOT),a.x(d.x+G.DOT),46);s+=dimH(80,80+A.w*k,107,{below:true});
 const b=draw(L,31,131,22,195);s+=b.r;s+=dimH(b.x(0),b.x(24),127.5)+dimH(b.x(L.dots[0].x-G.DOT),b.x(L.dots[0].x+G.DOT),127.5);s+=dimH(31,31+L.w*k,189,{below:true});
 const S=30,X=(210-G.lockW.bi(S))/2,Y=228,m=G.lk(S),wl=L.w*m.k;s+=G.lockBi(X,Y,S);const xi=X+wl+m.gap;s+=dimH(xi,xi+S,Y-4)+dimH(xi-m.gap,xi,Y+S+4,{below:true})+dimH(xi+S,xi+S+m.gap,Y+S+4,{below:true})+dimV(X-3,Y+m.top,Y+m.top+G.NH*m.k,{side:'r',label:''}).replace(/<text.*?<\/text>/,'')+st(X+18,Y-1.5,'ارتفاع الاسم 25.1 مم');
 return art(s)+tx(15,203,180,'الأيقونة والاسم: المسافة بينهما سُدس عرض الأيقونة، وارتفاع الاسم 84% من ارتفاعها.','b','text-align:center');})()});
// 10 clear space + smallest sizes ----------------------------------------------
const space=page({sec:2,title:['المسافة والحجم','Space and size'],body:(()=>{let s='';const S=36,g=6,W=G.lockW.ar(S);const zone=(x,y,w,h)=>`<path d="M${n(x-g)} ${n(y-g)}h${n(w+2*g)}v${n(h+2*g)}h${n(-w-2*g)}zM${n(x)} ${n(y)}v${n(h)}h${n(w)}v${n(-h)}z" fill="${C.or.main}" fill-opacity=".22"/>`;
 const X=195-g-W,Y=66;s+=zone(X,Y,W,S)+G.lockAr(X,Y,S);const X2=15+g;s+=zone(X2,Y,S,S)+G.icon(X2,Y,S);
 s+=dimH(X+W,X+W+g,Y-g-3)+dimV(X-g-3,Y-g,Y,{side:'l'})+dimH(X+G.ARABIC.w*S/240,X+G.ARABIC.w*S/240+g,Y-g-3)+dimH(X2-g,X2,Y-g-3)+dimH(X2,X2+S,Y+S+g+3,{below:true})+dimH(X+W-S,X+W,Y+S+g+3,{below:true});
 // actual smallest sizes
 const y0=170;s+=line(15,140,195,140);
 const cell=[[176,'الأيقونة','8 مم',(x)=>G.icon(x-4,y0-4,8)],[143,'الاسم العربي','12 مم',x=>G.name(G.ARABIC,x-6,y0-2.8,12/G.ARABIC.w)],[107,'الاسم الإنكليزي','16 مم',x=>G.name(G.LATIN,x-8,y0-2.45,16/G.LATIN.w)],[45,'الشعار باللغتين','46.8 مم',x=>G.lockBi(x-G.lockW.bi(8)/2,y0-4,8)]];
 let h='';for(const c of cell){s+=c[3](c[0]);h+=tx(c[0]-25,y0+9,50,c[1],'h3','text-align:center')+tx(c[0]-25,y0+15.5,50,c[2],'b num','text-align:center');}
 // small version
 s+=rect(15,204,180,68,6,C.soft)+G.icon(147,213,36)+G.icon(103,213,36,C.or,{mini:true});
 const yb=258;s+=G.icon(161,yb-4,8)+G.icon(119,yb-2,4,C.or,{mini:true});
 return art(s)+tx(15,122,180,'اترك حول الشعار سُدس عرض الأيقونة فارغاً من كل جهة. هي نفسها المسافة بين الأيقونة والاسم.','b')+tx(15,146,180,'أصغر حجم مسموح، مرسوم هنا بحجمه الحقيقي','h2')+h
 +tx(24,212,70,'النسخة الصغيرة','h2')+tx(24,220.5,70,'تحت 8 مم تضيع التفاصيل. لذلك يصبح الدرع ممتلئاً، ويبقى السقف ورأسان: كبير وصغير. تنزل حتى 4 مم، مثل أيقونة الإشعار.','b')
 +tx(147,262.6,36,'8 مم','c num','text-align:center')+tx(103,262.6,36,'4 مم','c num','text-align:center');})()});
// 11 colour versions --------------------------------------------------------------
const versions=page({sec:2,title:['نسخ الشعار','Logo versions'],nofoot:true,body:(()=>{let s='',h='';const cx=[175,105,35],rows=[36,123,210];const bg=[[C.or.tint,C.bl.tint,C.pk.tint],['#fff',C.ink,C.or.deep],['#fff',C.ink,C.bl.deep]];
 bg.forEach((r,j)=>r.forEach((c,i)=>s+=rect(cx[i]-35,rows[j],70.1,87.1,0,c)));s+=line(140,210,210,210);
 [C.or,C.bl,C.pk].forEach((t,i)=>s+=G.icon(cx[i]-21,rows[0]+12,42,t));
 ['ink','#fff','#fff'].forEach((c,i)=>{const H=44,w=H*G.mark.ratio;s+=G.mark(cx[i]-w/2,rows[1]+11,H,c==='ink'?C.ink:c);});
 const k=50/G.ARABIC.w;[[C.ink,G.FULL],['#fff',G.FULL],['#fff',null]].forEach((v,i)=>s+=G.name(G.ARABIC,cx[i]-25,rows[2]+21,k,v[0],v[1]));
 const cap=[[['التطبيق وجهاز المشرف',C.or.text],['جهاز الولد',C.bl.text],['جهاز البنت',C.pk.text]],[['لون واحد كحلي',C.ink],['أبيض فوق الكحلي','#fff'],['أبيض فوق الألوان','#fff']],[['نقاط ملوّنة',C.ink],['نقاط ملوّنة','#fff'],['الاسم كله أبيض','#fff']]];
 cap.forEach((r,j)=>r.forEach((c,i)=>h+=tx(cx[i]-33,rows[j]+66,66,c[0],'h3',`text-align:center;color:${c[1]}`)));
 return art(s)+h;})()});
// 12 avoid ------------------------------------------------------------------------
const avoid=page({sec:2,title:['لا تفعل','Avoid'],body:(()=>{let s='',h='';const cw=87,ch=56,X=[108,15],Y=i=>39+i*60.5;
 const kidless=(x,y,S)=>G.icon(x,y,S).replace('<circle cx="300" cy="296" r="19"/><path d="M274 364v-12a26 26 0 0 1 52 0v12z"/>','');const S=28;
 const it=[['لا تستعمل لوناً غير معتمد.',(x,y)=>G.icon(x-S/2,y,S,{light:'#8FD66B',deep:'#2E9B4F'})],
  ['لا تمطّ الشعار.',(x,y)=>`<g transform="translate(${x} ${y+5}) scale(1.75 .72)">${G.icon(-S/2,0,S)}</g>`],
  ['لا تُمِل الشعار.',(x,y)=>`<g transform="rotate(-16 ${x} ${y+S/2})">${G.icon(x-S/2,y,S)}</g>`],
  ['لا تضف ظلاً أو إطاراً.',(x,y)=>rect(x-S/2+3,y+3.5,S,S,6.3,'#B9B7C8')+G.icon(x-S/2,y,S)+`<rect x="${x-S/2}" y="${y}" width="${S}" height="${S}" rx="6.34" fill="none" stroke="${C.ink}" stroke-width="1"/>`],
  ['لا تحذف أحداً من العائلة.',(x,y)=>kidless(x-S/2,y,S)],
  ['لا تبدّل ألوان النقاط.',(x,y)=>G.name(G.ARABIC,x-26,y+2,52/G.ARABIC.w,C.ink,{top:C.pk.main,boy:C.or.main,girl:C.ok})],
  ['لا تكتب الاسم بخط آخر.',(x,y)=>`<text x="${x}" y="${y+20}" font-size="15" text-anchor="middle" direction="ltr" style="font-family:'Liberation Serif'" fill="${C.ink}">Familya</text>`],
  ['لا تضعه فوق خلفية مزدحمة.',(x,y,i)=>{let r='';for(let a=0;a<12;a++)r+=`<rect x="${x-43.5+a*7.25}" y="${y-7}" width="3.63" height="42" fill="${a%3===0?C.pk.main:a%3===1?C.bl.main:C.or.main}"/>`;return r+G.name(G.ARABIC,x-26,y+2,52/G.ARABIC.w);}]];
 it.forEach((o,i)=>{const x=X[i%2],y=Y(i>>1);s+=rect(x,y,cw,42,5,C.soft);if(i===7)s+=`<clipPath id="bz"><rect x="${x}" y="${y}" width="${cw}" height="42" rx="5"/></clipPath><g clip-path="url(#bz)">${o[1](x+cw/2,y+7,i)}</g>`;else s+=o[1](x+cw/2,y+7,i);
  s+=`<g stroke="${C.stop}" stroke-width="1.1" stroke-linecap="round"><path d="M${x+cw-5} ${y+46.6}l3.4 3.4M${x+cw-1.6} ${y+46.6}l-3.4 3.4"/></g>`;h+=tx(x,y+44.2,cw-8.5,o[0],'b','font-weight:600');});
 return art(s)+h;})()});
module.exports=[icon,nameP,lockups,build,nbuild,space,versions,avoid];
