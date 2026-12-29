/* ================= the book as lessons and challenges ================= */
/* words are read exactly as printed in the school book; the app itself talks Iraqi */
const strip=w=>String(w).normalize('NFC').replace(/[\u064B-\u0652\u0670\u0640]/g,'');
const wkey=w=>String(w).replace(/[.،,:؛!؟?()«»"“”…\[\]\-–*]/g,'').trim();
/* what the voice reads: same word with the long-vowel sukun dropped, so spelling variants share one clip */
const akey=k=>String(k).normalize('NFC').replace(/ـ/g,'').replace(/\u064Fو\u0652/g,'\u064Fو').replace(/\u0650ي\u0652/g,'\u0650ي').replace(/ى\u0670/g,'ى').replace(/^ة/,'ت').replace(/ - /g,'، ').replace(/[،؛:]$/,'').trim();
function picOf(w){const k=strip(wkey(w)),t=[k,k.replace(/^ال/,''),k.replace(/^[وفبلك]?ال/,''),k.replace(/ة$/,'ه')];for(const x of t){const e=PIC[x]||emojiOf(x);if(e)return e}return''}
const L_ALL=()=>UNITS.flatMap(u=>u.ls);
const lessonOf=c=>L_ALL().find(l=>l.l===({'ه':'هـ','ا':'أ'}[c]||c));
const lStars=id=>(S.ls||{})[id]||0;
const words=l=>l.split(/\s+/).filter(x=>wkey(x));
/* say book text directly: a book word may also be a child's name, so it skips the name filter of say() */
async function sayW(keys){keys=(Array.isArray(keys)?keys:[keys]).map(akey).filter(Boolean);if(REC&&Date.now()-lastTap<800&&!$('.shade')){lastTap=0;openRec(keys);return}
  const t0=tok;talk(1);try{for(const k of keys){if(t0!==tok)return;await playKey(k)}}finally{talk(-1)}}
/* read a whole line and light up its words with the voice */
async function sayLine(row,line){const ws=$$('.w',row),ks=words(line),t0=tok,off=()=>ws.forEach(x=>x.classList.remove('on'));
  if(!has(akey(line))){for(let i=0;i<ks.length;i++){if(t0!==tok)break;off();ws[i]&&ws[i].classList.add('on');await sayW(wkey(ks[i]))}off();return}
  const len=ks.map(k=>strip(k).length+1.5),sum=len.reduce((a,b)=>a+b,0);
  const iv=setInterval(()=>{const a=curAud;if(!a||!a.duration||t0!==tok)return;let p=a.currentTime/a.duration*sum,i=0;while(i<len.length-1&&p>len[i]){p-=len[i];i++}ws.forEach((x,k)=>x.classList.toggle('on',k===i))},50);
  try{await sayW(line)}finally{clearInterval(iv);off()}}

const lTitle=l=>l.d&&l.d.nm&&!/^(تنوين|الشدة|التاء)/.test(l.d.nm)?'حرف '+l.d.nm:l.t;
const pgImg=n=>{const m=/^(\d+)_(\d)$/.exec(n)||[],u={17:1,31:2,49:3,71:4,89:5,109:6}[m[1]],k=u&&(m[1]==='89'?+m[2]:m[2]-1),fb=u&&k>=0&&k<3?`img/book/u${u}${'abc'[k]}.webp`:'';return`<img src="img/book/pg/${n}.webp" alt="" onerror="${fb?`this.onerror=function(){this.remove()};this.src='${fb}'`:'this.remove()'}">`};
/* stars earned in the older version (three lessons a letter) move to the pages those lessons came from */
function bookMigrate(){S.ls=S.ls||{};if(S.lv===31)return;const o=S.ls,n={};L_ALL().forEach(l=>{const k=o[l.id]||o[l.old];if(k)n[l.id]=k});S.ls=n;S.lv=31;save()}
let UOPEN=null;
SCR.book=v=>{const all=L_ALL(),done=all.filter(l=>lStars(l.id)).length,lp=S.lp&&all.find(l=>l.id===S.lp.id),nx=lp||all.find(l=>!lStars(l.id));if(UOPEN===null)UOPEN=Math.max(0,UNITS.findIndex(u=>u.ls.includes(nx)));
  const node=(l,wide)=>{const st=lStars(l.id);return`<button class="lsn ${st?'done':''} ${wide?'wide':''} ${l===nx?'next':''}" data-id="${l.id}"><span class=bigc>${wide?l.e:AR(l.pg)}</span><span>${wide?`صفحة ${AR(l.pg)}`:esc(l.n)}${wide?` <b>${esc(l.t)}</b>`:''}</span><span class=st>${stars3(st)}</span></button>`};
  const path=u=>{let h='',i=0;while(i<u.ls.length){const l=u.ls[i];if(l.d){const g=u.ls.filter(x=>x.d===l.d);h+=`<div class="trio n${g.length}"><h4><b>${esc(l.l)}</b> ${esc(lTitle(l))}</h4>${g.map(x=>node(x)).join('')}</div>`;i+=g.length}else{h+=node(l,1);i++}}return h};
  v.innerHTML=`${botSay(BOOKQ())}<div class=ltop><b>${AR(done)} من ${AR(all.length)}</b><div class=prog><i style="width:${done/all.length*100}%"></i></div></div>
  ${lp?`<button class="btn b-g contb" id=cont>${ic('play')} كمّل من صفحة ${AR(lp.pg)}</button>`:''}
  <div class=units>${UNITS.map((u,i)=>`<section class="unit ${i===UOPEN?'open':''}" style="--c:${u.c}"><button class=uhead data-u=${i}>${u.e}<b>${esc(u.t)}<small>من صفحة ${AR(u.ls[0].pg)} إلى ${AR(u.ls[u.ls.length-1].pg)}</small></b><em>${AR(u.ls.filter(l=>lStars(l.id)).length)} / ${AR(u.ls.length)}</em></button>
   <div class=path>${i===UOPEN?path(u):''}</div></section>`).join('')}</div>`;
  const wire=()=>bind(v,'.lsn',e=>{sq(e);go('lesson',{id:e.dataset.id})});wire();if(lp)$('#cont').onclick=()=>go('lesson',{id:lp.id});
  $$('.uhead',v).forEach(h=>h.onclick=()=>{SFX.pop();const i=+h.dataset.u,sec=h.parentNode;$$('.unit',v).forEach(x=>{if(x!==sec){x.classList.remove('open');$('.path',x).innerHTML=''}});
    if(sec.classList.toggle('open')){UOPEN=i;$('.path',sec).innerHTML=path(UNITS[i]);wire();sec.scrollIntoView({block:'start',behavior:'smooth'})}else{$('.path',sec).innerHTML='';UOPEN=-1}});
  if(nx&&done){const el=$('.lsn.next',v);setTimeout(()=>el&&el.scrollIntoView({block:'center',behavior:'smooth'}),350)}
  say(BOOKQ())};

/* ---------- what a lesson turns into ---------- */
const SYL=D=>D.sy||(D.l.length>1&&D.l!=='هـ'||D.l==='أ'?[]:['\u064E','\u064E','\u064F','\u064F','\u0650','\u0650'].map((h,i)=>D.l.replace('ـ','')+h+['','ا','','وْ','','يْ'][i]));
const NOJOIN=/[اأإآدذرزوؤىةء][\u064B-\u0652\u0670]*$/;
const shape=p=>p.map((x,i)=>(i&&!NOJOIN.test(p[i-1])?'ـ':'')+x+(i<p.length-1&&!NOJOIN.test(x)?'ـ':''));
const okLine=x=>!/ - /.test(x);
/* one page of the book: its activities in the printed order, then a few challenges on the same words */
function buildSteps(l){const s=[],put=(n,a)=>a.forEach((x,i)=>s.push({...x,nn:n,head:!i}));
  if(!l.d){let last=0;l.s.forEach(x=>{s.push({...x,head:x.nn!==last});last=x.nn});return s}
  const D=l.d,sy=SYL(D),T=D.x.filter(okLine),long=!!(D.p&&D.r.length),F=t=>t&&t.replace('X',D.l==='ة'?'ة ـة':D.l),four=long||D.n;
  const read=()=>{const o=[];for(let i=0;i<D.x.length;i+=6)o.push({k:'text',x:D.x.slice(i,i+6),T:TT.read});return o},wr=()=>D.r.map(r=>({k:'swap',r,T:TT.swap})),ct=()=>D.n?[{k:'cut',x:D.n,T:TT.cut}]:[];
  const base={1:()=>[{k:'words',w:D.w1,T:F(TT[1])}],2:()=>[{k:'syl',c:D.l,nm:D.nm,sy,T:F(TT[2])}],3:()=>[{k:'words',w:D.w3,T:F(TT[3])}],4:()=>[{k:'sak',a:D.k,T:F(TT[4])}],5:()=>D.a.map(b=>({k:'build',p:b[0],w:b[1],show:1,T:TT[5]})),6:()=>D.b.map(b=>({k:'build',p:b[0],w:b[1],T:TT[6]})),
    7:long?wr:four?ct:read,8:long?ct:read,9:()=>D.o?[{k:'order',x:D.o,T:TT.order}]:[],10:()=>[{k:'para',x:D.p,T:TT.para}],11:read};
  if(l.first)s.push({k:'scene',img:D.sc,big:D.l,nm:D.nm,T:D.ax[0]||TT.scene,head:1});
  l.ac.forEach(n=>put(Math.floor(n),(D.ax[n]||base[n])(D)));
  /* challenges */
  const c={'هـ':'ه'}[D.l]||D.l,pw=[...new Set([...(l.ac.includes(1)?D.w1:[]),...(l.ac.includes(3)?D.w3.length?D.w3:D.w:[])])],P=pw.filter(picOf),add=(...x)=>s.push(...x);
  if(l.first){if(LT.includes(c)){add({k:'trace',g:c});const f=forms(c)[1];if(f!==c)add({k:'trace',g:f})}else if(D.l==='ة')add({k:'trace',g:'ة'},{k:'trace',g:'ـة'});else if(D.l==='أ')add({k:'trace',g:'أ'})}
  if(l.ac.includes(2)&&sy.length)add({k:'hear',pool:sy,q:'وين الصوت اللي سمعته؟'});
  if(pw.length>=4){add({k:'hear',pool:pw});if(P.length>=4)add({k:'pic',pool:P},{k:'pic',pool:P})}
  if(l.ac.includes(4)&&D.k.length){const ks=D.k.map(x=>x[1]);D.k.filter(x=>ks.filter(y=>y===x[1]).length===1).slice(0,1).forEach(x=>add({k:'ask',q:'أي كلمة تبدي بهذا المقطع؟',d:x[1]+'ـ',hearD:x[1],o:[x[0],...D.k.filter(y=>y!==x).map(y=>y[0])],a:0,after:x[0]}))}
  if(l===L_ALL().filter(x=>x.d===D).pop()){const tw=[...new Set(D.x.flatMap(words).map(wkey))].filter(x=>strip(x).length>1),ord=shuf(T.filter(x=>{const n=words(x).length;return n>=3&&n<=6})),gap=shuf(T.filter(x=>words(x).length>=3));
    if(tw.length>=3)add({k:'hear',pool:tw});gap.slice(0,2).forEach(x=>add({k:'gap',x,pool:tw}));ord.slice(0,1).forEach(x=>add({k:'order',x}))}
  return s}
const MADL={'الألف':0,'الواو':0,'الياء':0,'ة':1};
const LISTEN=new Set(['words','text','syl','sak','sounds','talk','scene','places','dirs']);
const LQ={words:()=>G2('اسمع الكلمات وردّد ويّاي','اسمعي الكلمات وردّدي ويّاي'),text:()=>G2('اسمع واقرا ويّاي','اسمعي واقري ويّاي'),syl:()=>G2('اسمع الأصوات وردّد ويّاي','اسمعي الأصوات وردّدي ويّاي'),
  sak:()=>G2('اسمع الكلمة وبعدها المقطع الأحمر','اسمعي الكلمة وبعدها المقطع الأحمر'),hear:()=>'وين الكلمة اللي سمعتها؟',pic:()=>'شنو اسم هاي الصورة؟',build:s=>s&&s.show?G2('قطّع الكلمة إلى مقاطع','قطّعي الكلمة إلى مقاطع'):G2('رتّب القطع حتى تصير كلمة','رتّبي القطع حتى تصير كلمة'),
  split:()=>G2('قطّع الكلمة إلى مقاطع','قطّعي الكلمة إلى مقاطع'),cut:()=>G2('دوّس على كلمات الجملة وحدة وحدة','دوّسي على كلمات الجملة وحدة وحدة'),order:()=>G2('رتّب الكلمات حتى تصير جملة','رتّبي الكلمات حتى تصير جملة'),para:()=>G2('رتّب الجمل بالترتيب الصحيح','رتّبي الجمل بالترتيب الصحيح'),
  swap:()=>'شنو الحرف اللي يجي مكان الأحمر؟',gap:()=>'شنو الكلمة الناقصة؟',fill:()=>'شنو الحرف الناقص؟',places:()=>'وين صارت البزونة؟',dirs:()=>'هاي اليمين وهاي اليسار',trace:()=>G2('اكتب الحرف بإصبعك','اكتبي الحرف بإصبعج'),
  talk:()=>G2('شوف الصور واحچيلي عنها','شوفي الصور واحچيلي عنها'),sounds:()=>G2('اسمع صوت الحيوان وقلّده','اسمعي صوت الحيوان وقلّديه'),join2:()=>G2('دوّس على الحرفين حتى يصيرون شدة','دوّسي على الحرفين حتى يصيرون شدة'),
  sound:s=>['شنو أول حرف بالكلمة؟','شنو الحرف اللي بالنص؟','شنو آخر حرف بالكلمة؟'][s?s.at:0],
  all:s=>s&&s.m==='ة'?G2('اختار كل الكلمات اللي بيها تاء مربوطة','اختاري كل الكلمات اللي بيها تاء مربوطة'):G2('اختار كل الكلمات اللي بيها صوت المد '+(s?s.m:'الألف'),'اختاري كل الكلمات اللي بيها صوت المد '+(s?s.m:'الألف')),
  find:s=>G2('دوّس على كل أشكال صوت المد '+(s?s.m:'الألف'),'دوّسي على كل أشكال صوت المد '+(s?s.m:'الألف'))};
const LQALL=()=>[...Object.values(LQ).map(f=>f()),LQ.sound({at:1}),LQ.sound({at:2}),...['الألف','الواو','الياء','ة'].map(m=>LQ.all({m})),...['الألف','الواو','الياء'].map(m=>LQ.find({m}))];
const LDONE=()=>G2('عفية! خلصت الدرس','عفية! خلصتي الدرس'),BOOKQ=()=>'يلا نقرا الكتاب! أي درس نبدي؟';

SCR.lesson=(v,a)=>{const l=L_ALL().find(x=>x.id===a.id),st=a._st||(a._st=buildSteps(l));
  /* the lesson goes on from the step where it was left */
  let i=a.i!=null?a.i:(S.lp&&S.lp.id===l.id&&S.lp.i<st.length?S.lp.i:0),mis=a.mis||(S.lp&&S.lp.id===l.id?S.lp.m:0)||0;
  const next=()=>{i++;i>=st.length?end():show()};
  function show(){stop();const s=st[i];a.i=i;a.mis=mis;S.lp={id:l.id,i,m:mis};save();
    v.innerHTML=`<div class=ltop><b>${esc(lTitle(l))}</b><div class=prog><i style="width:${i/st.length*100}%"></i></div><b>${AR(i+1)}/${AR(st.length)}</b></div><div class=step id=stp></div>
     <div class=lact>${i?`<button class="btn b-w sm" id=lpv>${ic('back')}</button>`:''}<button class="btn b-g" id=lnx>التالي</button></div>`;
    v.scrollTop=0;const nx=$('#lnx'),B=$('#stp');nx.onclick=()=>{SFX.whoosh();next()};if($('#lpv'))$('#lpv').onclick=()=>{i--;show()};
    const listen=LISTEN.has(s.k),Q=s.q||(s.T&&listen?'':LQ[s.k]&&LQ[s.k](s))||'',sayTT=()=>s.T?sayW(sayT(s.T)):null;
    const title=x=>`<div class=acth><span class=pgn>صفحة ${AR(l.pg)}</span>${s.nn?`<span class=acn>نشاط ${AR(s.nn)}</span>`:s.T?'':'<span class="acn q">تحدّي</span>'}</div>${s.T?`<button class="actt ${Q?'':'main'}">${ic('speaker')}<span>${esc(s.T)}</span></button>`:''}${x||Q?`<h3><button class=hb id=qs aria-label="اسمع">${ic('speaker')}</button><span>${esc(x||Q)}</span></h3>`:''}`;
    const lock=()=>{nx.disabled=true};
    const win=async(el,after)=>{SFX.ok();confetti(el||B,0,20);addXP(4,el||B);nx.disabled=false;const t=tok;if(after)await after();if(t!==tok)return;await say(pr(),false);await sleep(250);if(t===tok&&document.contains(B))next()};
    const miss=el=>{mis++;a.mis=mis;SFX.bad();el.classList.add('wrong');setTimeout(()=>el.classList.remove('wrong'),500);say(oops(),false)};
    let ask=()=>Q?say(Q,false):null,auto=null;
    /* listening steps read everything by themselves; the next button lights up when they finish */
    const play=(n,one,o={})=>{const d=document.createElement('div');d.className='row apr';B.appendChild(d);auto=autoPlay(d,n,one,{...o,done:()=>{nx.classList.add('glow');o.done&&o.done()}});return auto};
    STEP[s.k]({s,B,title,lock,win,miss,setAsk:f=>ask=f,Q,play});
    const full=async first=>{const t=tok;if(first&&s.T&&(s.head||listen))await sayTT();if(t!==tok||!document.contains(B))return;await ask();if(t===tok&&document.contains(B)&&auto){await sleep(150);if(t===tok)auto.run(0)}};
    const qs=$('#qs');if(qs)qs.onclick=()=>{stop();full(false)};const tt=$('.actt',B);if(tt)tt.onclick=()=>{stop();sayTT()};const t0=tok;setTimeout(()=>{if(t0===tok&&document.contains(B))full(listen)},250)}
  async function end(){const n=mis===0?3:mis<=3?2:1;S.ls=S.ls||{};delete S.lp;a._st=null;a.i=null;a.mis=0;const first=!S.ls[l.id];S.ls[l.id]=Math.max(S.ls[l.id]||0,n);addStars(n);addXP(15);progress('p');save();checkBadges();
    const all=L_ALL(),nxt=all[all.indexOf(l)+1];
    v.innerHTML=`<div class="card endcard">${boy('yay','height:210px')}<h2 class=t style="color:var(--v);text-shadow:none">${esc(lTitle(l))}</h2><div class=endstars>${[0,1,2].map(()=>`<span>${ic('star')}</span>`).join('')}</div>
     <div class=row>${nxt?'<button class="btn b-g" id=ln>الدرس الجاي</button>':''}<button class="btn b-b" id=la>مرة ثانية</button><button class="btn b-w" id=lb>كل الدروس</button></div></div>`;
    if(nxt)$('#ln').onclick=()=>go('lesson',{id:nxt.id},1);$('#la').onclick=()=>go('lesson',{id:l.id},1);$('#lb').onclick=()=>go('book',null,1);
    const sp=$$('.endstars span',v),t=tok;for(let k=0;k<n;k++){await sleep(350);if(!document.contains(sp[k]))return;sp[k].classList.add('on');SFX.star();confetti(sp[k],0,10)}
    if(t===tok)say(LDONE(),false)}
  show()};

/* lines of text: read one after the other; touch a line to hear that line, touch a word to hear the word */
function readRows(box,X,play){box.innerHTML=X.map((l,i)=>`<div class=ltx data-i=${i}><button class=hb aria-label="اقرا هذا السطر">${ic('play')}</button>${words(l).map(w=>`<button class=w>${esc(w)}</button>`).join('')}</div>`).join('');
  const R=$$('.ltx',box),clr=()=>{R.forEach(r=>r.classList.remove('cur'));$$('.w',box).forEach(y=>y.classList.remove('on'))},one=async i=>{clr();R[i].classList.add('cur');R[i].scrollIntoView({block:'nearest',behavior:'smooth'});await sayLine(R[i],X[i]);R[i].classList.remove('cur')},P=play(R.length,one,{gap:320});
  R.forEach((r,i)=>{const ks=words(X[i]);r.onclick=e=>{const w=e.target.closest('.w');stop();clr();P.at(i);if(!w){one(i);return}w.classList.add('on');sayW(wkey(ks[$$('.w',r).indexOf(w)])).then(()=>w.classList.remove('on'))}})}
const STEP={
 scene({s,B,title,setAsk}){B.innerHTML=`${title()}<div class="scn n${(s.img||[]).length}">${(s.img||[]).map(pgImg).join('')}</div>${s.big?`<div class=bigL><span>${s.big}</span></div>`:''}${s.b?`<h3><span>${esc(s.b)}</span></h3>`:''}`;
  const nm=()=>s.nm?say(/^(التاء|تنوين|الشدة)/.test(s.nm)?s.nm:'حرف '+s.nm,false):s.b?sayW(s.b):null;setAsk(nm);if($('.bigL',B))$('.bigL',B).onclick=e=>{stop();sq(e.currentTarget);nm()};$$('.scn img',B).forEach(x=>x.onclick=()=>{sq(x);x.classList.toggle('zoom')})},
 syl({s,B,title,setAsk,play}){const n=s.sy.length,cls=i=>n===6?[0,0,1,1,2,2][i]:i;B.innerHTML=`${title()}<div class=bigL><span>${s.c}</span></div><div class="syl ${n===6?'six':''}">${(n===6?[0,2,4,1,3,5]:s.sy.map((_,i)=>i)).map(i=>`<button class="cl${cls(i)}" data-i=${i}>${s.sy[i]}</button>`).join('')}</div>`;
  const nm=()=>say(/^(التاء|تنوين|الشدة)/.test(s.nm)?s.nm:'حرف '+s.nm,false),bt=$$('.syl button',B),on=x=>{bt.forEach(y=>y.classList.remove('on'));x.classList.add('on');sq(x)};setAsk(nm);$('.bigL',B).onclick=e=>{stop();sq(e.currentTarget);nm()};
  const P=play(n,async k=>{on(bt[k]);await sayW(s.sy[+bt[k].dataset.i])});bt.forEach((x,k)=>x.onclick=()=>{stop();P.at(k);on(x);sayW(s.sy[+x.dataset.i])})},
 trace({s,B,title,win}){const g=s.g;B.innerHTML=`${title()}<div class=board id=lbd></div><div class=lbar><i id=lbi></i></div><div class=row><button class="btn sm b-r" id=lcl>🧽 امسح</button></div>`;
  const tr=window.__tr=Tracer($('#lbd'),g,()=>{if(LT.includes(g)){const f=Lst(g);f.f[0]=1}progress('w');$('#lbd').classList.add('win');win($('#lbd'))},(p,o,f)=>{const b=$('#lbi');if(b)b.style.width=p*100+'%';if(f==='out')say(G2('ديربالك، اكتب فوق الخط المنقّط','ديربالج، اكتبي فوق الخط المنقّط'),false),tr.clear()});$('#lcl').onclick=()=>tr.clear()},
sak({s,B,title,play}){B.innerHTML=`${title()}<div class="wcards big">${s.a.map(x=>`<button class=wc>${picOf(x[0])?`<span>${picOf(x[0])}</span>`:''}<b>${esc(x[0])}</b><i class=red>${esc(x[1])}</i></button>`).join('')}</div>`;
  const W=$$('.wc',B),one=async i=>{const x=W[i],t=tok;W.forEach(y=>y.classList.remove('on'));x.classList.add('on','done');await sayW(wkey(s.a[i][0]));if(t===tok){await sleep(200);if(t===tok)await sayW(s.a[i][1])}x.classList.remove('on')},P=play(W.length,one);
  W.forEach((x,i)=>x.onclick=()=>{stop();P.at(i);SFX.pop();one(i)})},
 sounds({s,B,title,play}){B.innerHTML=`${title()}<div class="wcards big">${s.a.map(x=>`<button class=wc><img src="img/an_${x[1]}.webp" alt=""><b>${x[0]}</b></button>`).join('')}</div>`;const W=$$('.wc',B),one=async i=>{const x=W[i];W.forEach(y=>y.classList.remove('on'));x.classList.add('on','done');sq(x);await playSrc('snd/'+s.a[i][1]+'.mp3');x.classList.remove('on')},P=play(W.length,one,{gap:700});W.forEach((x,i)=>x.onclick=()=>{stop();P.at(i);one(i)})},
 talk({s,B,title,play}){B.innerHTML=`${title()}<div class=tpics>${s.img.map(pgImg).join('')}</div><div class=txt></div>`;$$('.tpics img',B).forEach(x=>x.addEventListener('click',()=>{sq(x);x.classList.toggle('zoom')}));readRows($('.txt',B),s.x,play)},
 all({s,B,title,lock,win,miss}){lock();const left=new Set(s.a),o=shuf(s.w.map((x,i)=>[x,i]));B.innerHTML=`${title()}<div class="chop ${s.k==='find'?'three':''}">${o.map(x=>`<button data-i=${x[1]}>${s.k==='all'&&picOf(x[0])?`<span>${picOf(x[0])}</span>`:''}${esc(x[0])}</button>`).join('')}</div>`;
  $$('.chop button',B).forEach(x=>x.onclick=async()=>{const i=+x.dataset.i;if(x.classList.contains('right'))return;stop();if(!s.a.includes(i)){miss(x);return}x.classList.add('right');left.delete(i);SFX.pop();if(!left.size)win(x,()=>s.k==='all'?sayW(wkey(s.w[i])):null);else if(s.k==='all')sayW(wkey(s.w[i]))})},
 fill({s,B,title,lock,win,miss,setAsk,Q}){lock();const o=shuf(s.o.map((x,i)=>[x,i])),pc=picOf(s.w);B.innerHTML=`${title()}<div class=qmain>${pc?`<span>${pc}</span>`:''}<b id=fw>${esc(s.d.replace('..','‥'))}</b></div><div class="chop three">${o.map(x=>`<button>${x[0]}</button>`).join('')}</div>`;
  setAsk(async()=>{const k=tok;await say(Q,false);if(k===tok)sayW(s.w)});choose(B,o.findIndex(x=>x[1]===0),win,miss,async()=>{$('#fw').textContent=s.w;await sayW(s.w)})},
 sound({s,B,title,lock,win,miss,setAsk,Q}){lock();const o=shuf([s.a,...s.o]);B.innerHTML=`${title()}<div class=qmain><button class=pcb><span>${picOf(s.w)}</span></button></div><div class="chop three">${o.map(x=>`<button>${x}</button>`).join('')}</div>`;
  $('.pcb',B).onclick=()=>{stop();sayW(s.w)};setAsk(async()=>{const k=tok;await say(Q,false);if(k===tok)sayW(s.w)});choose(B,o.indexOf(s.a),win,miss,async()=>{$('.qmain',B).insertAdjacentHTML('beforeend',`<b>${esc(s.w)}</b>`);await sayW(s.w)})},
 join2({s,B,title,lock,win}){lock();B.innerHTML=`${title()}<div class=qmain><span>${picOf(s.w)}</span></div><div class=join><button>${s.a}</button><em>+</em><button>${s.b}</button></div>`;let n=0;
  $$('.join button',B).forEach((x,i)=>x.onclick=async()=>{if(x.classList.contains('on'))return;stop();SFX.pop();x.classList.add('on');n++;if(n===2){await sleep(300);$('.join',B).innerHTML=`<b class=pop>${s.c}</b>`;$('.qmain',B).insertAdjacentHTML('beforeend',`<b>${esc(s.w)}</b>`);win($('.join',B),()=>sayW(s.w))}})},
 swap({s,B,title,lock,win,miss,setAsk,Q}){lock();const[w,a,b,n]=s.r,c=x=>x.replace(/[\u064B-\u0652]/g,''),h=b.replace(c(b),''),o=shuf([b,...shuf('بتسكنفمز'.split('').filter(x=>x!==c(b)&&x!==c(a))).slice(0,2).map(x=>x+h)]),i=w.indexOf(a);
  const pre=w.slice(0,i),post=w.slice(i+a.length),j1=pre&&!NOJOIN.test(pre)?'\u200d':'',ja=NOJOIN.test(a)?'':'\u200d';
  B.innerHTML=`${title()}<div class=qmain><b id=sw>${pre}${j1}<i class=red>${j1}${a}${ja}</i>${ja}${post}</b></div><div class="chop three">${o.map(x=>`<button>${x}</button>`).join('')}</div>`;
  setAsk(async()=>{const k=tok;await sayW(w);if(k===tok){await say(Q,false);if(k===tok)sayW(n)}});choose(B,o.indexOf(b),win,miss,async()=>{$('#sw').textContent=n;await sayW(n)})},
 cut({s,B,title,lock,win}){lock();const ws=words(s.x);let g=0;B.innerHTML=`${title()}<div class=ltx>${ws.map(w=>`<button class=w>${esc(w)}</button>`).join('')}</div><div class=order></div>`;const O=$('.order',B);
  $$('.w',B).forEach((x,i)=>x.onclick=()=>{if(i<g)return;if(i!==g){SFX.bad();shake(x);return}stop();SFX.pop();x.classList.add('gone');O.insertAdjacentHTML('beforeend',`<span>${esc(ws[i])}</span>`);g++;if(g===ws.length)win(O,()=>sayW(has(akey(s.x))?s.x:ws));else sayW(wkey(ws[i]))})},
 para({s,B,title,lock,win}){lock();let g=0;B.innerHTML=`${title()}<div class=para>${shuf(s.x.map((x,i)=>[x,i])).map(x=>`<button data-i=${x[1]}><em></em>${esc(x[0])}</button>`).join('')}</div>`;
  $$('.para button',B).forEach(x=>x.onclick=async()=>{const i=+x.dataset.i;if(i<g)return;if(i!==g){SFX.bad();shake(x);return}stop();SFX.pop();x.classList.add('on');$('em',x).textContent=AR(i+1);g++;const y=()=>sayW(has(akey(s.x[i]))?s.x[i]:words(s.x[i]).map(wkey));if(g===s.x.length)win(x,y);else y()})},
words({s,B,title,play}){B.innerHTML=`${title()}<div class=wcards>${s.w.map(w=>`<button class=wc>${picOf(w)?`<span>${picOf(w)}</span>`:''}<b>${esc(w)}</b></button>`).join('')}</div>`;const W=$$('.wc',B),seen=new Set();
  const one=async i=>{const x=W[i];W.forEach(y=>y.classList.remove('on'));x.classList.add('on');if(!seen.has(i)){seen.add(i);x.classList.add('done');addXP(1,x);if(seen.size===W.length)confetti(B,0,24)}x.scrollIntoView({block:'nearest',behavior:'smooth'});await sayW(wkey(s.w[i]));x.classList.remove('on')},P=play(W.length,one,{gap:420});
  W.forEach((x,i)=>x.onclick=()=>{stop();P.at(i);SFX.pop();one(i)})},
 text({s,B,title,play}){B.innerHTML=`${title()}${s.song&&s.img?`<div class=sgtop>${songPic(s)}</div>`:''}<div class="txt ${s.song?'song':''}"></div>`;readRows($('.txt',B),s.x,play)},
 hear({s,B,title,lock,win,miss,setAsk,Q}){lock();const t=fresh(s.pool,'h'+s.pool[0]+s.pool.length,akey),o=shuf([t,...shuf(s.pool.filter(x=>akey(x)!==akey(t))).slice(0,3)]);
  B.innerHTML=`${title()}<div class=qmain><button class=hb id=hr aria-label="اسمع الكلمة">${ic('speaker')}</button></div><div class=chop>${o.map(w=>`<button>${esc(w)}</button>`).join('')}</div>`;
  const hr=()=>{stop();sayW(wkey(t))};$('#hr').onclick=hr;setAsk(async()=>{const k=tok;await say(Q,false);if(k===tok)sayW(wkey(t))});
  choose(B,o.indexOf(t),win,miss,()=>sayW(wkey(t)))},
 pic({s,B,title,lock,win,miss}){lock();const t=fresh(s.pool,'p'+s.pool[0]+s.pool.length,akey),pt=picOf(t),o=shuf([t,...shuf(s.pool.filter(x=>picOf(x)!==pt)).slice(0,3)]);
  B.innerHTML=`${title()}<div class=qmain><span>${pt}</span></div><div class=chop>${o.map(w=>`<button>${esc(w)}</button>`).join('')}</div>`;choose(B,o.indexOf(t),win,miss,()=>sayW(wkey(t)))},
 gap({s,B,title,lock,win,miss}){lock();const pool=s.pool||[...new Set((s.from||[s.x]).flatMap(words).map(wkey))].filter(x=>strip(x).length>2),ws=words(s.x),c=ws.map((w,i)=>i).filter(i=>strip(wkey(ws[i])).length>2),g=s.at===-1?ws.length-1:c.length?pickOne(c):ws.length-1,t=wkey(ws[g]),mine=ws.map(w=>strip(wkey(w))),o=shuf([t,...shuf(pool.filter(x=>!mine.includes(strip(x)))).slice(0,2)]);
  B.innerHTML=`${title()}<div class=ltx>${ws.map((w,i)=>i===g?'<span class=gap></span>':`<button class=w>${esc(w)}</button>`).join('')}</div><div class="chop three">${o.map(w=>`<button>${esc(w)}</button>`).join('')}</div>`;
  const rest=ws.filter((_,i)=>i!==g);$$('.w',B).forEach((x,i)=>x.onclick=()=>{stop();sayW(wkey(rest[i]))});
  choose(B,o.indexOf(t),win,miss,async()=>{$('.gap',B).outerHTML=`<span class="w on">${esc(ws[g])}</span>`;await sayW(has(akey(s.x))?s.x:ws.map(wkey))})},
 ask({s,B,title,lock,win,miss,setAsk,Q}){lock();const o=s.o.map((x,i)=>[x,i]),z=s.sz,mix=z||s.keep?o:shuf(o);B.innerHTML=`${title()}${s.d?`<div class=qmain><button class=pcb><b>${s.d}</b></button></div>`:''}<div class="chop ${o.length===3?'three':''}">${mix.map(x=>s.im?`<button class=imb>${pgImg(x[0]).replace('this.remove()',`this.replaceWith('${{'8_b':'🍽️','8_a':'🛏️','8_c':'🏫'}[x[0]]||''}')`)}</button>`:`<button ${z?`style="font-size:${z[x[1]]}px" class=szd`:''}>${x[0]}</button>`).join('')}</div>`;
  const D=s.hearD||(s.d&&/[\u0621-\u064A]/.test(s.d)?s.d:'');if($('.pcb',B))$('.pcb',B).onclick=()=>{stop();D&&sayW(D)};if(D)setAsk(async()=>{const k=tok;await say(Q,false);if(k===tok)sayW(D)});
  choose(B,mix.findIndex(x=>x[1]===s.a),win,miss,()=>s.after?sayW(s.after):s.tell?sayW(D||s.o[s.a]):null)},
 build({s,B,title,lock,win,setAsk,Q}){lock();const pc=picOf(s.w),sh=shape(s.p);let got=0;B.innerHTML=`${title()}<div class=qmain>${pc?`<span>${pc}</span>`:''}${s.show?`<b class=wd>${esc(s.w)}</b>`:''}</div><div class="order ${s.show?'cuts':''}"></div><div class=bank>${shuf(sh.map((x,i)=>[x,i])).map(x=>`<button data-i=${x[1]}>${x[0]}</button>`).join('')}</div>`;
  setAsk(async()=>{const k=tok;await say(Q,false);if(k===tok)sayW(wkey(s.w))});const O=$('.order',B);
  $$('.bank button',B).forEach(b=>b.onclick=async()=>{const i=+b.dataset.i,p=s.p[i];if(p!==s.p[got]){SFX.bad();shake(b);return}stop();SFX.pop();b.classList.add('used');b.disabled=true;O.insertAdjacentHTML('beforeend',`<span>${esc(sh[got])}</span>`);got++;
   if(got===s.p.length){await sleep(250);if(!s.show)O.innerHTML=`<span>${esc(s.w)}</span>`;win(O,()=>sayW(wkey(s.w)))}else sayW(p)})},
 order({s,B,title,lock,win}){lock();const ws=words(s.x);let got=0;B.innerHTML=`${title()}<div class=order></div><div class=bank>${shuf(ws.map((x,i)=>[x,i])).map(x=>`<button data-w="${esc(x[0])}">${esc(wkey(x[0]))}</button>`).join('')}</div><div class=row><button class="btn sm b-b" id=ol>${ic('speaker')} اسمع الجملة</button></div>`;
  const O=$('.order',B),sayAll=()=>sayW(has(akey(s.x))?s.x:ws.map(wkey));$('#ol').onclick=()=>{stop();sayAll()};
  $$('.bank button',B).forEach(b=>b.onclick=async()=>{if(b.dataset.w!==ws[got]){SFX.bad();shake(b);return}stop();SFX.pop();b.classList.add('used');b.disabled=true;O.insertAdjacentHTML('beforeend',`<span>${esc(ws[got])}</span>`);got++;
   if(got===ws.length)win(O,sayAll);else sayW(wkey(ws[got-1]))})},
 places({B,title,play}){B.innerHTML=`${title()}<div class=pstage><span class=pbox>📦</span><span class=pcat data-pos=up>🐱</span></div><div class=chop>${[['up','فوق'],['down','تحت'],['front','أمام'],['back','خلف']].map(x=>`<button data-p=${x[0]}>${x[1]}</button>`).join('')}</div>`;
  const W=$$('.chop button',B),one=async i=>{const x=W[i];W.forEach(y=>y.classList.remove('on'));x.classList.add('on');sq(x);$('.pcat',B).dataset.pos=x.dataset.p;SFX.whoosh();await sayW(x.textContent);x.classList.remove('on')},P=play(4,one,{gap:800});W.forEach((x,i)=>x.onclick=()=>{stop();P.at(i);one(i)})},
dirs({s,B,title,play}){B.innerHTML=`${title()}<div class="scn n1">${(s.img||[]).map(pgImg).join('')}</div><div class=chop><button data-w="يمين"><span>👉</span>يمين</button><button data-w="يسار"><span>👈</span>يسار</button></div>`;const W=$$('.chop button',B),one=async i=>{const x=W[i];W.forEach(y=>y.classList.remove('on'));x.classList.add('on');sq(x);await sayW(x.dataset.w);x.classList.remove('on')},P=play(2,one,{gap:700});W.forEach((x,i)=>x.onclick=()=>{stop();P.at(i);one(i)})}
};
STEP.find=STEP.all;
function choose(B,right,win,miss,after){const b=$$('.chop button',B);let done=0,bad=0;b.forEach((x,i)=>x.onclick=()=>{if(done)return;stop();if(i===right){done=1;x.classList.remove('hint');x.classList.add('right');win(x,after)}else{miss(x);if(++bad>=2)b[right].classList.add('hint')}})}

/* every clip the book needs: words, syllables, lines and questions */
function BOOKTEXT(){const o=new Set(),a=x=>{const k=akey(x);k&&/[\u0621-\u064A]/.test(k)&&o.add(k)},w=x=>words(x).map(wkey).forEach(a),line=x=>{a(x);w(x)};
  const step=x=>{if(x.q)o.add(x.q);if(x.T)a(sayT(x.T));if(x.b)a(x.b);(x.w&&Array.isArray(x.w)&&x.k!=='find'?x.w:typeof x.w==='string'?[x.w]:[]).forEach(y=>a(wkey(y)));(x.pool||[]).forEach(y=>a(wkey(y)));(Array.isArray(x.x)?x.x:x.x?[x.x]:[]).forEach(line);if(x.after)a(x.after);if(x.tell)a(x.d||x.o[x.a]);if(x.hearD)a(x.hearD);else if(x.d&&x.k==='ask')a(x.d)};
  L_ALL().forEach(l=>{buildSteps(l).forEach(step);if(!l.d)return;const D=l.d;if(l.first)SYL(D).forEach(a);[...D.w,...D.w3].forEach(x=>a(wkey(x)));D.k.forEach(x=>x.forEach(a));[...D.a,...D.b].forEach(b=>{b[0].forEach(a);a(b[1])});D.r.forEach(r=>{a(r[0]);a(r[3])});D.x.forEach(line);[D.n,D.o].forEach(x=>x&&line(x));(D.p||[]).forEach(line)});SONGS.forEach(g=>g.x.forEach(line));
  ['وين الصوت اللي سمعته؟','أي كلمة تبدي بهذا المقطع؟'].forEach(x=>o.add(x));POEM.forEach(line);['فوق','تحت','أمام','خلف','يمين','يسار'].forEach(x=>o.add(x));return[...o]}
