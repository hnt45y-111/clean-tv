const {C,contrast,rgb}=require('../lib/color.cjs');const G=require('../lib/geo.cjs');const P=require('../lib/page.cjs');const cmyk=require('../lib/cmyk.json');const {status}=require('../lib/icons.cjs');
const {tx,art,page,rect,line,st,dimH,dimV}=P;const n=G.n;
const T=[[C.or,'المشرف','Supervisor'],[C.bl,'الولد','Boy'],[C.pk,'البنت','Girl']];
// 13 the app picks the colour ------------------------------------------------------
const arch=(x,y,w,h,c)=>`<path d="M${n(x)} ${n(y+h)}V${n(y+w/2)}a${n(w/2)} ${n(w/2)} 0 0 1 ${n(w)} 0V${n(y+h)}z" fill="${c}"/>`;
const pick=page({sec:3,title:['التطبيق يختار اللون','Automatic colour'],body:(()=>{let s='';
 // two doors
 s+=arch(108,64,72,104,C.bl.deep)+arch(30,64,72,104,C.pk.deep);
 s+=G.fig('kid',144,168,.98,'#fff')+G.fig('kid',66,168,.98,'#fff');
 s+=line(15,168,195,168,C.ink,.5);
 // result: three devices, same drawing, colour only
 const dev=(x,t,kind)=>{const y=205,w=34,h=62;let r=rect(x,y,w,h,5,C.ink)+rect(x+1.4,y+1.4,w-2.8,h-2.8,3.8,t.tint);r+=`<clipPath id="d${x}"><rect x="${x+1.4}" y="${y+1.4}" width="${w-2.8}" height="${h-2.8}" rx="3.8"/></clipPath><g clip-path="url(#d${x})">${rect(x+1.4,y+1.4,w-2.8,17,0,t.deep)}${G.roof(x+w/2,y+25,14,2.4,t.deep)}${G.fig(kind,x+w/2,y+h-1.4,kind==='elder'?.23:.27,t.deep)}</g>`;return r+rect(x+5,y+7.5,12,2.4,1.2,'#fff','fill-opacity=".55"')+rect(x+20,y+7.5,9,2.4,1.2,'#fff');};
 s+=dev(150,C.or,'elder')+dev(88,C.bl,'kid')+dev(26,C.pk,'kid');
 return art(s)+tx(15,35,180,'عند إضافة طفل يسأل التطبيق المشرف: ولد أم بنت؟ الجواب يلوّن جهاز الطفل وحده.','lead')
 +tx(108,150,72,'ولد','',`font-size:9mm;font-weight:800;text-align:center;color:${C.bl.deep};line-height:1`)+tx(30,150,72,'بنت','',`font-size:9mm;font-weight:800;text-align:center;color:${C.pk.deep};line-height:1`)
 +tx(15,175,180,'يتغيّر اللون فقط. الأشكال والأماكن والخطوط تبقى نفسها في كل جهاز.','b','font-weight:600')
 +tx(140,187,54,'المشرف: برتقالي','h3',`text-align:center;color:${C.or.text}`)+tx(78,187,54,'الولد: أزرق','h3',`text-align:center;color:${C.bl.text}`)+tx(16,187,54,'البنت: وردي','h3',`text-align:center;color:${C.pk.text}`);})()});
// 14 family palette: every person is a palette -------------------------------------
const family=page({sec:3,title:['ألوان العائلة','Family colours'],body:(()=>{let s='',h='';const base=270;
 const P3=[[C.or,105,1.0,'elder','المشرف'],[C.bl,170,1,'kid','الولد'],[C.pk,40,1,'kid','البنت']];
 // widths in mm
 const person=(t,cx,W,topBody,headR,name,ink)=>{const id=G.id('pp');const x=cx-W/2;s+=`<clipPath id="${id}"><path d="M${x} ${base}V${topBody+W/2}a${W/2} ${W/2} 0 0 1 ${W} 0V${base}z"/></clipPath>`;
  const hy=topBody-5-headR;s+=`<circle cx="${cx}" cy="${hy}" r="${headR}" fill="${t.main}"/>`;const H=base-topBody,b0=W/2+8;const rest=(H-b0)/3;const bands=[[t.light,topBody,b0,'فاتح',C.ink],[t.deep,topBody+b0,rest,'غامق','#fff'],[t.text,topBody+b0+rest,rest,'كتابة','#fff'],[t.tint,topBody+b0+2*rest,rest,'خلفية',C.ink]];
  s+=`<g clip-path="url(#${id})">${bands.map(b=>rect(x,b[1],W,b[2]+.1,0,b[0])).join('')}</g>`;
  const lab=(y,nm,hex,c)=>tx(x,y,W,`<b>${nm}</b><br><span class="ltr">${hex}</span>`,'',`text-align:center;font-size:4.3mm;line-height:1.35;font-weight:${c==='#fff'?700:500};color:${c}`);
  h+=lab(hy-6,'أساسي',t.main,C.ink);bands.forEach((b,i)=>h+=lab(b[1]+b[2]/2-6+(i===0?6:0),b[3],b[0],b[4]));
  h+=tx(x-6,hy-headR-11,W+12,name,'',`text-align:center;font-size:7mm;font-weight:800;line-height:1.2;color:${t.text}`);};
 person(C.or,105,62,118,27,'المشرف');person(C.bl,170,50,161,20,'الولد');person(C.pk,40,50,161,20,'البنت');
 return art(s+line(15,base,195,base,C.ink,.5))+h;})()});
// 15 supporting colours + press values ----------------------------------------------
const support=page({sec:3,title:['الألوان المساعدة','Supporting colours'],body:(()=>{let s='',h='';
 const N=[[C.ink,'كحلي','كل الكتابة','#fff'],[C.ink2,'كحلي هادئ','الشرح والتواريخ','#fff'],[C.line,'خط','الفواصل',C.ink],[C.soft,'سطح','خلفية البطاقات',C.ink],[C.white,'أبيض','الورق والشاشة',C.ink]];
 N.forEach((c,i)=>{const w=[42,38,33,34,33][i];const x=195-[42,80,113,147,180][i];s+=rect(x,36,w,42,0,c[0]);h+=tx(x+3.5,39.5,w-7,`<b>${c[1]}</b><br>${c[2]}`,'',`font-size:4.2mm;line-height:1.35;font-weight:500;color:${c[3]}`)+tx(x+3.5,69.5,w-7,c[0],'ltr',`font-size:4mm;font-weight:600;color:${c[3]};text-align:right`);});
 s+=`<rect x="15" y="36" width="180" height="42" fill="none" stroke="${C.line}" stroke-width=".3"/>`;
 // status: circle + word + icon
 [[C.ok,'مسموح','ok','#fff',170],[C.wait,'بانتظار الموافقة','wait',C.ink,105],[C.stop,'ممنوع','stop','#fff',40]].forEach(a=>{s+=status(a[2],a[4],109,10.5,a[0],a[3]);h+=tx(a[4]-28,122,56,a[1],'h3','text-align:center')+tx(a[4]-28,128.3,56,a[0],'ltr',`text-align:center;font-size:4mm;font-weight:500;color:${C.ink2}`);});
 h+=tx(15,85.5,180,'ثلاثة ألوان للحالة. لا تظهر وحدها أبداً: معها أيقونة وكلمة.','b','font-weight:600');
 // table
 const rows=[];for(const [t,nm] of T)for(const [k,l] of [['light','فاتح'],['main','أساسي'],['deep','غامق'],['text','كتابة'],['tint','خلفية']])rows.push([nm+' '+l,t[k]]);rows.push(['كحلي',C.ink]);
 const y0=153,rh=6.95;h+=tx(150,y0-8.6,45,'للشاشة وللمطبعة','h3')+tx(105,y0-8,30,'HEX','ltr','font-size:3.9mm;font-weight:700;text-align:center')+tx(64,y0-8,38,'RGB','ltr','font-size:3.9mm;font-weight:700;text-align:center')+tx(15,y0-8,46,'CMYK','ltr','font-size:3.9mm;font-weight:700;text-align:center');s+=line(15,y0-.4,195,y0-.4,C.ink,.35);
 rows.forEach((r,i)=>{const y=y0+i*rh+(i>=5?1.2:0)+(i>=10?1.2:0)+(i>=15?1.2:0);s+=`<circle cx="191.8" cy="${n(y+rh/2)}" r="2.5" fill="${r[1]}" ${r[1]===C.or.tint||r[1]===C.bl.tint||r[1]===C.pk.tint?`stroke="${C.line}" stroke-width=".25"`:''}/>`;const f='font-size:3.9mm;line-height:6.9mm;font-weight:500;';h+=tx(140,y,48,r[0],'',f)+tx(105,y,30,r[1],'ltr num',f+'text-align:center')+tx(64,y,38,rgb(r[1]).join(', '),'ltr num',f+'text-align:center')+tx(15,y,46,cmyk[r[1]].join(' / '),'ltr num',f+'text-align:center');if([4,9,14].includes(i))s+=line(15,y+rh+.6,195,y+rh+.6);});
 return art(s)+h+tx(15,y0+16*rh+5.2,180,'قيم المطبعة محسوبة لورق مصقول حسب معيار FOGRA39. الألوان على الورق تظهر أهدأ من الشاشة.','c');})()});
// 16 colour on colour + proportion ---------------------------------------------------
const on=page({sec:3,title:['اللون فوق اللون','Colour on colour'],body:(()=>{let s='',h='';const X=[137,76,15],w=58,H=25.5;
 const R=[[t=>t.tint,t=>C.ink,'نص عادي'],[t=>t.light,t=>C.ink,'نص عادي'],['#fff',t=>t.text,'نص ملوّن'],[t=>t.text,t=>'#fff','نص أبيض صغير'],[t=>t.deep,t=>'#fff','نص أبيض 3 مم وعريض'],[t=>t.light,t=>'#fff','لا تستعمل']];
 T.forEach(([t,nm],i)=>{h+=tx(X[i],52,w,nm,'h2',`text-align:center;color:${t.text}`);R.forEach((r,j)=>{const bg=typeof r[0]==='string'?'#FFFFFF':r[0](t),fg=r[1](t)==='#fff'?'#FFFFFF':r[1](t);const y=61+j*(H+2.4);s+=rect(X[i],y,w,H,4,bg,bg==='#FFFFFF'?`stroke="${C.line}" stroke-width=".3"`:'');h+=tx(X[i]+4,y+3.2,w-8,r[2],'',`font-size:${j===4?4.9:4.4}mm;font-weight:${j===4?800:600};color:${fg};line-height:1.35`)+tx(X[i]+4,y+14.6,w-8,contrast(bg,fg).toFixed(1),'ltr num',`font-size:5.6mm;font-weight:800;color:${fg};text-align:left;line-height:1.3`);if(j===5)s+=`<path d="M${X[i]+w-10} ${y+15.4}l5 5m0-5l-5 5" stroke="${C.stop}" stroke-width="1.4" stroke-linecap="round"/>`;});});
 // proportion bar
 const y=242;const seg=[[108,'#fff','60%','أبيض وخلفية'],[45,C.or.deep,'25%','لون صاحب الجهاز'],[27,C.ink,'15%','كحلي']];let x=195;seg.forEach((g,i)=>{x-=g[0];s+=rect(x,y,g[0],16,0,i===0?C.or.tint:g[1]);h+=tx(x,y+3.6,g[0],g[2],'ltr',`text-align:center;font-size:5.4mm;font-weight:800;line-height:1.6;color:${i===0?C.ink:'#fff'}`)+tx(x,y+17.4,g[0],g[3],'','text-align:center;font-size:4.2mm;font-weight:600');});
 return art(s)+tx(15,33,180,'الرقم يقيس وضوح الكتابة فوق اللون. 4.5 فأكثر يصلح لأي نص، و3 فأكثر للعناوين والأزرار العريضة فقط.','b')+h+tx(15,232,180,'كم من كل لون في الشاشة الواحدة؟','h3');})()});
module.exports=[pick,family,support,on];
