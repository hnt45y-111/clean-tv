const {C,mix}=require('../lib/color.cjs');const G=require('../lib/geo.cjs');const P=require('../lib/page.cjs');const {I,ic}=require('../lib/icons.cjs');
const {tx,art,page,rect,line,st,dimH,dimV,guide}=P;const n=G.n;
const arch=(x,y,w,h,c)=>`<path d="M${n(x)} ${n(y+h)}V${n(y+w/2)}a${n(w/2)} ${n(w/2)} 0 0 1 ${n(w)} 0V${n(y+h)}z" fill="${c}"/>`;
const empty=t=>mix(t.tint,t.light,.45);
// 20 four shapes, real size --------------------------------------------------------------
const shapes=page({sec:5,title:['الأشكال الأربعة','Four shapes'],nofoot:true,body:(()=>{const H=130.5,y0=36;let s=rect(105,y0,105,H,0,C.or.deep)+rect(0,y0,105.1,H,0,C.ink)+rect(105,y0+H,105,H,0,C.or.light)+rect(0,y0+H,105.1,H,0,C.or.tint),h='';
 const w='#fff';
 s+=`<circle cx="157.5" cy="${y0+50}" r="30" fill="#fff"/>`+dimH(127.5,187.5,y0+86,{c:w,below:true});
 s+=arch(22.5,y0+15,60,65,'#fff')+dimH(22.5,82.5,y0+86,{c:w,below:true})+dimV(89,y0+15,y0+80,{c:w});
 // roof: outer 80 × 40
 const y2=y0+H,sw=10.57,half=(80-sw)/2,ap=y2+30;s+=G.roof(157.5,ap,half,sw,C.ink)+dimH(117.5,197.5,y2+79,{below:true});
 {const e=ap+half*78/92;s+=dimV(203,ap-sw/2,e+sw/2,{side:'l',label:'40 مم'});}
 // shield outline: outer 62 × 75
 const k=62/324;s+=`<g transform="translate(${n(52.5-256*k)} ${n(y2+12-62*k)}) scale(${k.toFixed(5)})">${G.stroke(G.SHIELD,28,C.or.deep)}</g>`+dimH(21.5,83.5,y2+92,{below:true})+dimV(89,y2+12,y2+12+392*k,{label:'75 مم'});
 const cap=(x,y,a,b,c)=>tx(x+8,y,89,a,'h2',`color:${c};text-align:center`)+tx(x+8,y+8.6,89,b,'b',`color:${c};text-align:center;${c===w?'font-weight:700':''}`);
 h+=cap(105,y0+98,'الدائرة','رأس، أو نقطة في الاسم، أو زر.',w)+cap(0,y0+98,'القوس','جسم، أو باب، أو إطار صورة. أعلاه نصف دائرة كاملة.',w)+cap(105,y2+93,'السقف','يظلّل ما تحته. ميله 40.3 درجة وأطرافه دائرية.',C.ink)+cap(0,y2+102,'الدرع','يعني الحماية. لا نغيّر نسبه ولا نقلبه.',C.ink);
 return art(s)+h;})()});
// 21 family -------------------------------------------------------------------------------
const family=page({sec:5,title:['أفراد العائلة','Family members'],body:(()=>{let s='',h='';const X=[137,76,15],w=58;
 const O=C.or.deep,B=C.bl.deep,K=C.pk.deep;const L=[['مشرف وولد',[['elder',-11,O],['kid',11,B]]],['مشرف وبنت',[['elder',-11,O],['kid',11,K]]],['مشرف وولد وبنت',[['elder',0,O],['kid',14.5,B],['kid',-14.5,K]]],['مشرفان وبنت',[['elder',12.4,O],['elder',-12.4,C.or.main],['kid',0,K]]],['مشرف وثلاثة أولاد',[['elder',0,O],['kid',-15.6,C.bl.main],['kid',15.6,C.bl.main],['kid',0,B]]],['مشرفان وأربعة أطفال',[['elder',9.5,O],['elder',-9.5,C.or.main],['kid',18.6,B],['kid',-18.6,K],['kid',6.2,C.bl.main],['kid',-6.2,C.pk.main]]]];
 L.forEach((f,i)=>{const x=X[i%3]+w/2,y=38+(i>2?1:0)*70,base=y+53,k=i===5?.215:.245;s+=G.roof(x,y+4,26,3.4,C.ink);f[1].forEach(m=>s+=G.fig(m[0],x+m[1],base,k,m[2]));h+=tx(X[i%3],y+55.5,w,f[0],'h3','text-align:center');});
 // time gauge
 s+=rect(0,190,210,107,0,C.bl.tint);[[1,'الوقت كامل'],[.55,'نصف الوقت تقريباً'],[.2,'قرُب الانتهاء'],[0,'انتهى الوقت']].forEach((v,i)=>{const cx=172-i*44.6;s+=G.figFill('kid',cx,259,.52,C.bl.deep,empty(C.bl),v[0]);h+=tx(cx-22,262,44,v[1],'h3',`text-align:center;color:${C.bl.text}`);});
 return art(s)+h+tx(15,195.5,180,'جسم الطفل عدّاد: يفرغ مع مرور الوقت، فيفهمه حتى من لا يقرأ.','h3');})()});
// 22 corners --------------------------------------------------------------------------------
const corners=page({sec:5,title:['الزوايا','Corners'],body:(()=>{let s='',h='';const O=C.or.deep;
 const row=(y,big,nm,use,draw)=>{h+=tx(150,y,45,big,'num',`font-size:11mm;font-weight:800;line-height:1.1;color:${O}`)+tx(100,y+.6,48,`<b>${nm}</b><br>${use}`,'','font-size:4.3mm;line-height:1.4;font-weight:500');s+=draw;};
 // radius helper: show quarter circle at top-right corner of a box
 const q=(x,y,w,r)=>`<circle cx="${n(x+w-r)}" cy="${n(y+r)}" r="${r}" fill="none" stroke="${C.ink}" stroke-width=".18" stroke-dasharray=".8 .6"/>`;
 h+=tx(15,34,180,'الأرقام نصف قطر الزاوية بالمليمتر، وكل شكل هنا بحجمه الحقيقي.','b');
 row(48,'2 مم','الصغير','صورة تطبيق، مربع اختيار',rect(76,48,12,12,2,O)+rect(60,48,12,12,2,O)+q(76,48,12,2)+dimH(76,88,64.5,{below:true}));
 row(75,'3 مم','الزر والحقل','كل ما يُضغط أو يُكتب فيه',rect(48,75,40,11,3,O)+st(68,82.2,'سماح',{fs:3.4,fw:700,c:'#fff'})+q(48,75,40,3)+dimH(48,88,90.5,{below:true}));
 row(101,'4 مم','البطاقة','طفل، طلب، تقرير',rect(28,101,60,26,4,C.or.tint)+q(28,101,60,4)+dimH(28,88,131.5,{below:true}));
 row(143,'6 مم','اللوحة','تصعد من أسفل الشاشة',`<path d="M20 173V149a6 6 0 0 1 6-6H82a6 6 0 0 1 6 6V173z" fill="${C.or.tint}"/>`+rect(48,146.5,12,1.4,.7,C.or.main)+q(20,143,68,6)+dimH(20,88,177.5,{below:true}));
 row(189,'كاملة','الشريحة والزر الدائري','نصف الارتفاع دائماً',rect(60,190,28,8,4,O)+st(74,195.2,'15 دقيقة',{fs:3.4,fw:700,c:'#fff'})+`<circle cx="50" cy="194" r="4" fill="${O}"/>`+ic('plus',47,191,6,'#fff'));
 s+=line(15,209,195,209,C.ink,.35);
 // nesting rule, real size
 h+=tx(100,214,95,'زاوية داخل زاوية','h2')+tx(100,223,95,'زاوية الداخل لا تقل عن زاوية الخارج ناقص الحافة بينهما. لوحة زاويتها 6 مم وحافتها 3 مم: زرّها 3 مم.','b');
 s+=rect(20,216,68,26,6,C.or.tint)+rect(23,228,62,11,3,O)+st(54,235.2,'طلب وقت إضافي',{fs:3.4,fw:700,c:'#fff'})+dimV(91,239,242,{side:'r'});
 s+=rect(20,250,68,22,6,C.soft)+rect(21.2,261,65.6,10,.8,'#B9B7C8')+`<path d="M92 258.5l5 5m0-5l-5 5" stroke="${C.stop}" stroke-width="1.4" stroke-linecap="round"/>`;h+=tx(102,257,93,'زاوية حادة داخل لوحة مدوّرة.','b');
 return art(s)+h;})()});
// 23 icons -------------------------------------------------------------------------------------
const icons=page({sec:5,title:['رسم الأيقونات','Icon drawing'],body:(()=>{let s='',h='';const X=15,Y=42,S=72,u=3;s+=rect(X,Y,S,S,0,C.or.tint);for(let i=0;i<=24;i++){s+=line(X+i*u,Y,X+i*u,Y+S,'#F6C7A6',i%4?.08:.2)+line(X,Y+i*u,X+S,Y+i*u,'#F6C7A6',i%4?.08:.2);}
 s+=ic('lock',X,Y,S,C.or.deep)+dimH(X,X+S,Y+S+5,{below:true})+dimH(X+3.2*u,X+5.2*u,Y-3);
 h+=tx(100,41,95,'شبكة 24 × 24','h2')+tx(100,49.5,95,'كل أيقونة تُرسم داخل هذا المربّع، وتبقى خانتان فارغتان تقريباً من كل جهة.','b')
 +tx(100,69,95,'الخط خانتان','h2')+tx(100,77.5,95,'سماكة واحدة بأطراف دائرية، مثل السقف والدرع. الأيقونة خط فقط، بلا تعبئة ولا ظل.','b')
 +tx(100,96,95,'6 مم على الشاشة','h2')+tx(100,104.5,95,'خطها نصف مليمتر. وداخل الأزرار تصغر إلى 4 مم.','b');
 const K=['screen','sleep','apps','approve','lock','place','report','more','web','reset'];K.forEach((k,i)=>{const x=195-36-(i%5)*36,y=140+(i>4?1:0)*46;s+=ic(k,x+6,y,24,C.or.deep);h+=tx(x,y+27.5,36,I[k][0],'',`text-align:center;font-size:4.2mm;line-height:1.35;font-weight:600`);});
 s+=line(15,129,195,129,C.ink,.35)+line(15,236,195,236,C.ink,.35);
 K.forEach((k,i)=>{s+=ic(k,195-6-i*12,251,6,C.ink);});h+=tx(15,240.5,180,'الحجم الحقيقي على الموبايل: 6 مم','h3');
 [[C.or,'المشرف'],[C.bl,'الولد'],[C.pk,'البنت']].forEach((t,i)=>{const x=189-i*61;s+=`<circle cx="${x}" cy="270" r="5.5" fill="${t[0].deep}"/>`+ic('more',x-3,267,6,'#fff')+`<circle cx="${x-14}" cy="270" r="5.5" fill="${t[0].tint}"/>`+ic('more',x-17,267,6,t[0].deep);h+=tx(x-55,266.6,34,t[1],'h3',`color:${t[0].text}`);});
 return art(s)+h;})()});
// 24 pattern --------------------------------------------------------------------------------------
const pattern=page({sec:5,title:['النمط','Pattern'],body:(()=>{let s='';const t=30,y0=33;
 // each tile: background, shape, colour
 const M=[['O','c','w'],['L','r','i'],['B','a','w'],['T','s','O'],['P','c','w'],['i','r','w'],['O','a','w']];
 const col={O:C.or.deep,L:C.or.light,T:C.or.tint,B:C.bl.deep,b:C.bl.light,P:C.pk.deep,p:C.pk.light,i:C.ink,w:'#fff'};
 const G8=['Oaw Lri Bcw Tso Paw irw Ocw','iaP bsw Oaw prw Lai Bsw TcO','Lcw Oaw irb Bai Tao OaL Prw','Baw TrO Psw Oci ibw Lai OaT','Oap Bcw LaO iaw Oaw prK Bab','irL Pai Oaw Tcp BaL Oaw isw','Tao Lci bai Orw Paw icO OaL','Bap Osw Tai Paw irw Oab Lcw'];
 const sh={c:(x,y,c)=>`<circle cx="${x+15}" cy="${y+15}" r="9.5" fill="${c}"/>`,a:(x,y,c)=>`<circle cx="${x+15}" cy="${y+9.4}" r="5.4" fill="${c}"/>`+arch(x+7,y+17,16,13,c),r:(x,y,c)=>G.roof(x+15,y+9.5,10,4.4,c),s:(x,y,c)=>{const k=22/392;return `<g transform="translate(${n(x+15-256*k)} ${n(y+4-62*k)}) scale(${k.toFixed(5)})">${G.stroke(G.SHIELD,34,c)}</g>`;},b:(x,y,c)=>arch(x+6,y+6,18,24,c)};
 G8.forEach((row,j)=>row.split(' ').forEach((q,i)=>{const bg=col[q[0]]||C.or.tint,c=col[q[2]]||(q[2]==='K'?C.pk.text:q[2]==='o'?C.or.deep:'#fff');const x=180-i*t,y=y0+j*t;s+=rect(x,y,t+.1,t+.1,0,bg)+(sh[q[1]]||sh.c)(x,y,c===bg?C.ink:c);}));
 return art(s)+tx(15,275,180,'المربع 30 مم، والأشكال من الشعار فقط. يصلح للخلفيات والتغليف، ولا يوضع فوقه نص.','','font-size:4.2mm;line-height:1.3;font-weight:500');})()});
module.exports=[shapes,family,corners,icons,pattern];
