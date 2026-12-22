const {C,mix}=require('../lib/color.cjs');const G=require('../lib/geo.cjs');const P=require('../lib/page.cjs');const U=require('../lib/ui.cjs');const {ic,status}=require('../lib/icons.cjs');
const {tx,art,page,rect,line,st,dimH,dimV}=P;const n=G.n;const K=.8,PX=[139,77.8,16.6]; // phone x (right, middle, left) at 80 %
const SCALE='الموبايلات في هذه الصفحة مصغّرة إلى 80%.';
const note=(y=274)=>tx(15,y,180,SCALE,'',`font-size:3.7mm;line-height:1.3;font-weight:500;color:${C.ink2};text-align:center`);
const clip=(x,y,w,h,inner)=>{const i=G.id('cl');return `<clipPath id="${i}"><rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/></clipPath><g clip-path="url(#${i})">${inner}</g>`;};
const moon=(x,y,k,c)=>`<g transform="translate(${n(x)} ${n(y)}) scale(${k})"><path d="${U.MOON}" fill="${c}"/></g>`;
// 27 on the phone ------------------------------------------------------------------------------
const phone=page({sec:7,title:['على الموبايل','On the phone'],bg:C.or.tint,body:(()=>{let s='';const y=[44,58,44];
 s+=U.phone(PX[0],y[0],K,U.launcher('فاميليا'),C.ink2)+U.phone(PX[1],y[1],K,U.splash(),C.or.main)+U.phone(PX[2],y[2],K,U.shade(),C.ink2);
 const cap=(i,a,b)=>tx(PX[i]-2,y[i]+126,58.4,a,'h2','text-align:center')+tx(PX[i]-2,y[i]+134,58.4,b,'b','text-align:center;line-height:1.4');
 const yy=241;s+=line(15,yy-19,195,yy-19,C.ink,.35);[[C.or,184],[C.bl,121],[C.pk,58]].forEach(a=>s+=G.icon(a[1],yy,11,a[0]));
 return art(s)+cap(0,'الشاشة الرئيسية','الأيقونة بين باقي التطبيقات.')+cap(1,'شاشة البداية','الدرع والاسم فوق التدرّج.')+cap(2,'الإشعارات','النسخة الصغيرة، 4 مم.')
 +tx(15,yy-14,180,'الأيقونة بحجمها الحقيقي على الشاشة الرئيسية: 11 مم','h3')
 +[['جهاز المشرف',C.or.text,138],['جهاز الولد',C.bl.text,75],['جهاز البنت',C.pk.text,12]].map(a=>tx(a[2],yy+2.2,43,a[0],'h3',`color:${a[1]}`)).join('')+note();})()});
// 28 one app, three colours: the supervisor in the middle, as in every family drawing ---------------
const three=page({sec:7,title:['ثلاثة ألوان','Three colours'],tc:'#fff',nofoot:true,body:(()=>{let s=rect(140,0,70,297,0,C.bl.deep)+rect(70,0,70.1,297,0,C.or.deep)+rect(0,0,70.1,297,0,C.pk.deep);
 s+=G.roof(105,36,140,11,'#fff');const X=[147.8,77.8,7.8],Y=[131,84,131];
 s+=U.phone(X[0],Y[0],K,U.child(C.bl,'يوسف','45','دقيقة باقية اليوم',.45),C.bl.tint)+U.phone(X[1],Y[1],K,U.supervisor(),C.or.tint)+U.phone(X[2],Y[2],K,U.child(C.pk,'مريم','80','دقيقة باقية اليوم',.8),C.pk.tint);
 const cap=(i,a,b)=>tx([140,70,0][i]+4,Y[i]+125.5,62,a,'','font-size:8mm;font-weight:800;color:#fff;text-align:center;line-height:1.3')+tx([140,70,0][i]+(i===1?4:8),Y[i]+136.5,i===1?62:54,b,'b','font-weight:700;color:#fff;text-align:center;line-height:1.4');
 return art(s)+cap(0,'الولد','وقته الباقي واضح، وزر واحد للطلب.')+cap(1,'المشرف','يرى كل طفل بلونه، ويسمح أو يرفض من مكان واحد.')+cap(2,'البنت','نفس الشاشة بالضبط، بلونها هي.')
 +tx(74,276,62,'الموبايلات مصغّرة إلى 80%.','','font-size:3.7mm;line-height:1.3;font-weight:700;color:#fff;text-align:center');})()});
// 29 moments ----------------------------------------------------------------------------------------
const moments=page({sec:7,title:['لحظات مهمة','Key moments'],bg:C.soft,body:(()=>{const y=44;
 let s=U.phone(PX[0],y,K,U.sheet(),C.or.tint)+U.phone(PX[1],y,K,U.timeUp(C.bl),C.bl.deep)+U.phone(PX[2],y,K,U.sleep(C.pk),C.ink);
 const cap=(i,a,b,c)=>tx(PX[i]-2,y+127,58.4,a,'h2',`text-align:center;color:${c}`)+tx(PX[i]-2,y+135.5,58.4,b,'b','text-align:center;line-height:1.45');
 const yy=211;s+=rect(0,yy,210,86,0,'#fff');[['ok',C.ok,'#fff'],['wait',C.wait,C.ink],['stop',C.stop,'#fff']].forEach((a,i)=>s+=status(a[0],185-i*61,yy+34,10,a[1],a[2]));
 return art(s)+cap(0,'طلب وقت','المشرف يختار المدة ويسمح بضغطة.',C.or.text)+cap(1,'انتهى الوقت','الجسم فارغ والشاشة بلون الولد.',C.bl.text)+cap(2,'وقت النوم','كحلي هادئ وقمر بلون البنت.',C.pk.text)
 +tx(15,yy+8,180,'الحالة تظهر دائماً بلون وأيقونة وكلمة معاً','h2')
 +[['مسموح','أخضر مع علامة صح'],['بانتظار الموافقة','أصفر مع ساعة'],['ممنوع','أحمر مع علامة خطأ']].map((a,i)=>tx(185-i*61-53,yy+27.4,40,`<b>${a[0]}</b><br>${a[1]}`,'','font-size:4.4mm;line-height:1.5;font-weight:500')).join('')+note();})()});
// 30 store + posts ------------------------------------------------------------------------------------
const store=page({sec:7,title:['المتجر والمنشورات','Store and posts'],bg:C.or.tint,body:(()=>{let s='',h='';
 // banner 1024:500
 const bh=180*500/1024,bb=38+bh+1;s+=`<defs>${G.grad(C.or,'bn')}</defs>`+clip(15,38,180,bh,`<rect x="15" y="38" width="180" height="${n(bh)}" fill="url(#bn)"/>${G.roof(64,50.5,39,8,'#fff')}${G.fig('elder',64,bb,.45,'#fff')}${G.fig('kid',64+26,bb,.45,C.bl.deep)}${G.fig('kid',64-26,bb,.45,C.pk.deep)}`)+G.name(G.ARABIC,187-52,48,52/G.ARABIC.w,'#fff',null);
 h+=tx(100,85,87,'بيت واحد،<br>ولكل واحد لونه.','','font-size:11.5mm;line-height:1.2;font-weight:800;color:#fff;white-space:nowrap');
 // square post
 const qx=97.5,qy=134,q=97.5,qc=qx+q/2;s+=clip(qx,qy,q,q,`<rect x="${qx}" y="${qy}" width="${q}" height="${q}" fill="${C.ink}"/>`+moon(qx+4,qy+34,1.05,C.or.light)+G.roof(qc,qy+45,40.5,8,'#fff')+G.fig('kid',qc+11.4,qy+q+1,.38,C.bl.main)+G.fig('kid',qc-11.4,qy+q+1,.38,C.pk.main));
 h+=tx(qx+7,qy+6,q-14,'وقت النوم؟<br>الشاشة تنام أولاً.','','font-size:9.4mm;line-height:1.22;font-weight:800;color:#fff;white-space:nowrap');
 // story 9:16
 const w=76.5,sh=136;s+=clip(15,qy,w,sh,`<rect x="15" y="${qy}" width="${w}" height="${sh}" fill="${C.bl.deep}"/>`+G.figFill('kid',15+w/2,qy+sh+2,1.12,'#fff',mix(C.bl.deep,'#FFFFFF',.3),.45));
 h+=tx(21,qy+6,w-12,'وقت اللعب واضح،<br>حتى لمن لا يقرأ.','','font-size:8.2mm;line-height:1.25;font-weight:800;color:#fff;white-space:nowrap');
 return art(s)+h+tx(97.5,236.5,97.5,'عنوان واحد كبير، ورسم من أشكال العائلة، ولون أساسي واحد. لا صور جاهزة ولا أكثر من جملتين.','b','font-weight:500')
 +tx(97.5,263.5,97.5,'اللافتة 1024 × 500 بكسل، والمنشور مربّع، والقصة 9 × 16.','c');})()});
// 31 paper, real size -------------------------------------------------------------------------------------
const paper=page({sec:7,title:['على الورق','On paper'],body:(()=>{let s='';const {T}=U;
 // card 85 × 55, front + back
 const L=11;s+=`<defs>${G.grad(C.or,'cd')}</defs><rect x="110" y="42" width="85" height="55" rx="3" fill="url(#cd)"/>`+G.lockBi(152.5-G.lockW.bi(L)/2,42+27.5-L/2,L,{mono:true,c:'#fff',dots:null});
 s+=rect(15,42,85,55,3,'#fff',`stroke="${C.line}" stroke-width=".3"`)+G.icon(84,47,11)+T(80,54.2,'هذا الجهاز لـ',4.6,700)+line(21,55,53,55,C.ink,.25)+T(95,70.4,'إذا وجدته، اتصل بعائلته:',4.6,700)+line(21,80.5,95,80.5,C.ink,.25)+line(21,90.5,95,90.5,C.ink,.25);
 s+=dimH(110,195,37.5)+dimH(15,100,37.5)+line(105,42,105,66.6,C.ink,.18)+line(105,72.4,105,97,C.ink,.18)+line(103.7,42,106.3,42,C.ink,.18)+line(103.7,97,106.3,97,C.ink,.18)+st(105,70.6,'55 مم');
 // round stickers, Ø 44: a ring of the person's colour stays around the drawing
 const stk=(cx,cy,t,kind)=>{const i=G.id('sk');return `<circle cx="${cx}" cy="${cy}" r="22" fill="${t.deep}"/><clipPath id="${i}"><circle cx="${cx}" cy="${cy}" r="19.6"/></clipPath><g clip-path="url(#${i})">${G.roof(cx,cy-13.5,26,3.4,'#fff')}${G.fig(kind,cx,cy+24,kind==='elder'?.24:.32,'#fff')}</g>`;};
 s+=stk(87,138,C.or,'elder')+stk(37,138,C.bl,'kid')+stk(62,185,C.pk,'kid')+dimH(65,109,112);
 // fridge sheet: A5 at one half
 const X=121,Y=112,w=74,H=105;s+=rect(X,Y,w,H,0,'#fff',`stroke="${C.line}" stroke-width=".3"`)+rect(X,Y,w,27,0,C.or.deep)+T(X+w-6,Y+13,'اتفاق عائلتنا',7,800,'#fff')+T(X+w-6,Y+20.5,'نتفق عليه معاً، ونعلّقه على الثلاجة.',2.9,700,'#fff');
 [['screen','وقت اللعب'],['book','وقت الدراسة'],['sleep','وقت النوم'],['apps','نستأذن قبل']].forEach((a,i)=>{const y=Y+33+i*12.3;s+=ic(a[0],X+w-12,y,6,C.or.deep)+T(X+w-15,y+4.4,a[1],3.4,700)+line(X+6,y+5.4,X+w-37,y+5.4,C.ink2,.2);});
 s+=G.roof(X+w/2,Y+83,23.4,1.8,C.ink)+G.fig('elder',X+w/2,Y+H-.15,.115,C.or.deep)+G.fig('kid',X+w/2+8.5,Y+H-.15,.115,C.bl.deep)+G.fig('kid',X+w/2-8.5,Y+H-.15,.115,C.pk.deep);
 const col=(x,a,b)=>tx(x,238,57,a,'h2')+tx(x,246.5,57,b,'b','line-height:1.5');
 return art(s)+tx(15,222,180,'البطاقة والملصق بحجمهما الحقيقي، وورقة الثلاجة A5 مصغّرة إلى النصف.','b','font-weight:600')
 +col(138,'بطاقة الجهاز','85 × 55 مم داخل غلاف الموبايل، حتى يرجع إذا ضاع.')+col(77,'ملصق لكل فرد','قطره 44 مم، بلون صاحبه، على الجهاز أو العلبة أو الدفتر.')+col(15,'ورقة الاتفاق','148 × 210 مم، تُكتب باليد حتى تكون القواعد معروفة للجميع.');})()});
// 32 back cover ----------------------------------------------------------------------------------------------
const back=page({nofoot:true,bg:C.ink,body:(()=>{const S=30;return art(G.roof(105,58,140,24,C.or.deep)+G.lockBi((210-G.lockW.bi(S))/2,176,S,{c:'#fff'}))+tx(15,270,180,'دليل الهوية البصرية، الإصدار 1.0، كانون الأول 2026','','font-size:4.6mm;line-height:1.4;font-weight:500;color:#C9C7DB;text-align:center');})()});
module.exports=[phone,three,moments,store,paper,back];
