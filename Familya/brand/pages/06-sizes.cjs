const {C}=require('../lib/color.cjs');const G=require('../lib/geo.cjs');const P=require('../lib/page.cjs');const U=require('../lib/ui.cjs');const {ic}=require('../lib/icons.cjs');
const {tx,art,page,rect,line,st,dimH,dimV,guide}=P;const n=G.n;
// 25 the screen, 1:1 ---------------------------------------------------------------------------
const screen=page({sec:6,title:['مقاسات الشاشة','Screen sizes'],body:(()=>{const X=71,Y=44;let s=U.phone(X,Y,1,U.supervisor(),C.or.tint);const r=(y1,y2,l)=>dimV(147,Y+y1,Y+y2,{side:'r',label:l}),L=(y1,y2,l)=>dimV(63,Y+y1,Y+y2,{side:'l',label:l});
 const g=(y,a,b)=>guide(a,Y+y,b,Y+y);
 s+=r(20,52,'البطاقة 32 مم')+r(52,56,'فراغ 4 مم')+r(102,131,'الطلب 29 مم')+r(137,151,'الشريط السفلي 14 مم');for(const y of [20,52,56,102,131,137])s+=g(y,X+64,148);
 s+=L(8,16,'زر دائري 8 مم')+L(40,49,'زر البطاقة 9 مم')+L(58,86,'صورة الطفل 28 مم')+L(119,128,'زر الطلب 9 مم');for(const y of [8,16,40,49,58,86,119,128])s+=g(y,62,X+4);
 s+=dimH(X,X+4,Y+U.H+6,{below:true})+dimH(X+4,X+64,Y+U.H+6,{below:true})+dimH(X+64,X+68,Y+U.H+6,{below:true});
 s+=dimH(X,X+68,Y-5.5);
 return art(s)+tx(15,214,180,'ضع موبايلك فوق هذا الرسم: الشاشة 68 × 151 مم، وكل بطاقة وزر بمقاسه الفعلي.','lead')
 +tx(137,233,58,'الهامش 4 مم','h2')+tx(137,241.5,58,'من يمين الشاشة ويسارها، وبين البطاقات.','b')
 +tx(76,233,58,'8 مم للإصبع','h2')+tx(76,241.5,58,'لا يوجد زر أصغر من 8 مم في أي شاشة.','b')
 +tx(15,233,58,'مليمترات كاملة','h2')+tx(15,241.5,58,'المسافات 1 و2 و3 و4 و6 و8 مم فقط، حتى يبقى الترتيب واحداً.','b');})()});
// 26 parts, 1:1 --------------------------------------------------------------------------------
const parts=page({sec:6,title:['الأزرار والبطاقات','Buttons and cards'],body:(()=>{let s='',h='';const {btn,R,T}=U;const lab=(x,y,w,t)=>{h+=tx(x,y,w,t,'h3');};
 // buttons
 lab(108,36,87,'الزر الرئيسي');s+=btn(122,46,60,11,'طلب وقت إضافي',C.or.deep,'#fff','more')+dimH(122,182,62,{below:true})+dimV(186,46,57,{side:'r'});
 lab(15,36,87,'مضغوط ومعطّل');s+=btn(64,46,32,11,'سماح',C.or.text,'#fff')+btn(26,46,32,11,'سماح',C.line,C.ink2)+dimH(64,96,62,{below:true})+dimH(26,58,62,{below:true});
 lab(108,74,87,'الزر الهادئ');s+=btn(122,84,60,11,'تغيير الموعد',C.or.tint,C.or.text)+dimH(122,182,100,{below:true});
 lab(15,74,87,'الحقل');s+=R(36,84,60,11,3,'#fff',`stroke="${C.or.deep}" stroke-width=".5"`)+T(93,90.6,'اسم الطفل',3.4,500,C.ink2)+dimH(36,96,100,{below:true});
 // switch, chips, avatar
 lab(150,112,45,'المفتاح');s+=R(173,122,14,8,4,C.or.deep)+`<circle cx="177" cy="126" r="3" fill="#fff"/>`+R(154,122,14,8,4,C.line)+`<circle cx="164" cy="126" r="3" fill="#fff"/>`+dimH(173,187,135,{below:true});
 lab(82,112,60,'الشرائح');[['ولد',C.bl.deep,'#fff'],['بنت',C.pk.tint,C.pk.text],['15 دقيقة',C.or.tint,C.or.text]].forEach((c,i)=>{const w=[16,16,22][i],x=[126,108,84][i];s+=R(x,122,w,8,4,c[1])+T(x+w/2,127.1,c[0],3.4,700,c[2],'c');});s+=dimV(81,122,130,{side:'l'});
 lab(15,112,50,'الصورة الدائرية');[[C.or,'elder',58],[C.bl,'kid',43],[C.pk,'kid',28]].forEach(a=>{const i=G.id('av');s+=`<circle cx="${a[2]}" cy="126" r="6" fill="${U.empty(a[0])}"/><clipPath id="${i}"><circle cx="${a[2]}" cy="126" r="6"/></clipPath><g clip-path="url(#${i})">${G.fig(a[1],a[2],a[1]==='elder'?136:134,a[1]==='elder'?.112:.142,a[0].deep)}</g>`;});s+=dimH(52,64,135,{below:true});
 s+=rect(0,146,210,151,0,C.or.tint);
 // cards
 lab(108,151,87,'بطاقة الطفل');s+=U.childCard(122,161,C.bl,'يوسف','بقي 45 دقيقة',.45)+dimH(122,182,198,{below:true})+dimV(186,161,193,{side:'r'});
 lab(15,151,87,'بطاقة الطلب');s+=U.requestCard(36,161,C.pk,'مريم تطلب 15 دقيقة','لتكمل الدرس')+dimH(36,96,195,{below:true})+dimV(32,161,190,{side:'l'});
 lab(108,210,87,'اللوحة السفلية');s+=`<g transform="translate(114 219)">${R(0,0,68,36,6,'#fff')}${R(28,2.5,12,1.2,.6,C.line)}${T(34,12.4,'قفل جهاز يوسف الآن؟',4.8,800,C.ink,'c')}${btn(35.5,21,29.5,11,'قفل',C.or.deep,'#fff','lock')}${btn(3,21,29.5,11,'رجوع',C.soft,C.ink)}</g>`+dimH(114,182,260,{below:true})+dimV(186,219,255,{side:'r'});
 lab(15,210,87,'الشريط السفلي');s+=`<g transform="translate(28 219)"><clipPath id="nv"><rect y="137" width="68" height="14" rx="4"/></clipPath><g transform="translate(0 -137)" clip-path="url(#nv)">${U.nav(C.or)}</g></g>`+dimH(28,96,238,{below:true})+dimV(24,219,233,{side:'l'});
 h+=tx(28,246,68,'الأيقونة 6 مم داخل حبة ملوّنة 12 × 10 مم للصفحة الحالية.','b','font-size:4.2mm;line-height:1.4');
 return art(s)+h;})()});
module.exports=[screen,parts];
