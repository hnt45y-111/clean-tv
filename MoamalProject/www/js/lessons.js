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
let UOPEN=null;
SCR.book=v=>{const all=L_ALL(),done=all.filter(l=>lStars(l.id)).length,nx=all.find(l=>!lStars(l.id));if(UOPEN===null)UOPEN=Math.max(0,UNITS.findIndex(u=>u.ls.includes(nx)));
  const node=(l,wide)=>{const st=lStars(l.id);return`<button class="lsn ${st?'done':''} ${wide?'wide':''} ${l===nx?'next':''}" data-id="${l.id}"><span class=bigc>${l.l||l.e||'📖'}</span><span>${esc(l.n||l.t)}${wide&&l.t!==l.n?` <b>${esc(l.t)}</b>`:''}</span><span class=st>${stars3(st)}</span></button>`};
  const path=u=>{let h='',i=0;while(i<u.ls.length){const l=u.ls[i];if(l.part===1){h+=`<div class=trio><h4>${esc(lTitle(l))}</h4>${u.ls.slice(i,i+3).map(x=>node(x)).join('')}</div>`;i+=3}else{h+=node(l,1);i++}}return h};
  v.innerHTML=`${botSay(BOOKQ())}<div class=ltop><b>${AR(done)} من ${AR(all.length)}</b><div class=prog><i style="width:${done/all.length*100}%"></i></div></div>
  <div class=units>${UNITS.map((u,i)=>`<section class="unit ${i===UOPEN?'open':''}" style="--c:${u.c}"><button class=uhead data-u=${i}>${u.e}<b>${esc(u.t)}</b><em>${AR(u.ls.filter(l=>lStars(l.id)).length)} / ${AR(u.ls.length)}</em></button>
   <div class=path>${i===UOPEN?path(u):''}</div></section>`).join('')}</div>`;
  const wire=()=>bind(v,'.lsn',e=>{sq(e);go('lesson',{id:e.dataset.id})});wire();
  $$('.uhead',v).forEach(h=>h.onclick=()=>{SFX.pop();const i=+h.dataset.u,sec=h.parentNode;$$('.unit',v).forEach(x=>{if(x!==sec){x.classList.remove('open');$('.path',x).innerHTML=''}});
    if(sec.classList.toggle('open')){UOPEN=i;$('.path',sec).innerHTML=path(UNITS[i]);wire();sec.scrollIntoView({block:'start',behavior:'smooth'})}else{$('.path',sec).innerHTML='';UOPEN=-1}});
  if(nx&&done){const el=$('.lsn.next',v);setTimeout(()=>el&&el.scrollIntoView({block:'center',behavior:'smooth'}),350)}
  say(BOOKQ())};

/* ---------- what a lesson turns into ---------- */
const SYL=D=>D.sy||(D.l.length>1&&D.l!=='هـ'||D.l==='أ'?[]:['\u064E','\u064E','\u064F','\u064F','\u0650','\u0650'].map((h,i)=>D.l.replace('ـ','')+h+['','ا','','وْ','','يْ'][i]));
const NOJOIN=/[اأإآدذرزوؤىةء][\u064B-\u0652\u0670]*$/;
const shape=p=>p.map((x,i)=>(i&&!NOJOIN.test(p[i-1])?'ـ':'')+x+(i<p.length-1&&!NOJOIN.test(x)?'ـ':''));
const okLine=x=>!/ - /.test(x);
function buildSteps(l){if(l.part===0)return l.s.slice();const D=l.d,s=[],W=D.w,T=D.x.filter(okLine),P=W.filter(picOf);
  if(l.part===1){const c={'هـ':'ه'}[D.l]||D.l,sy=SYL(D);
    if(sy.length)s.push({k:'syl',c:D.l,nm:D.nm,sy});
    if(LT.includes(c)){s.push({k:'trace',g:c});const f=forms(c)[1];if(f!==c)s.push({k:'trace',g:f})}else if(D.l==='ة'){s.push({k:'trace',g:'ة'},{k:'trace',g:'ـة'})}else if(D.l==='أ')s.push({k:'trace',g:'أ'});
    for(let i=0;i<W.length;i+=6)s.push({k:'words',w:W.slice(i,i+6)});
    s.push({k:'hear',pool:W});if(sy.length)s.push({k:'hear',pool:sy,q:'وين الصوت اللي سمعته؟'});if(P.length>=3)s.push({k:'pic',pool:P});s.push({k:'hear',pool:W});if(P.length>=3)s.push({k:'pic',pool:P})}
  if(l.part===2){if(D.k.length){s.push({k:'sak',a:D.k});const ks=D.k.map(x=>x[1]);D.k.filter(x=>ks.filter(y=>y===x[1]).length===1).slice(0,1).forEach(x=>s.push({k:'ask',q:'أي كلمة تبدي بهذا المقطع؟',d:x[1]+'ـ',hearD:x[1],o:[x[0],...D.k.filter(y=>y!==x).map(y=>y[0])],a:0,after:x[0]}))}
    D.s.forEach(x=>s.push(x));D.a.forEach(b=>s.push({k:'build',p:b[0],w:b[1],show:1}));D.b.forEach(b=>s.push({k:'build',p:b[0],w:b[1]}));
    D.r.forEach(r=>s.push({k:'swap',r}));if(D.n)s.push({k:'cut',x:D.n});if(D.o)s.push({k:'order',x:D.o});if(D.p)s.push({k:'para',x:D.p})}
  if(l.part===3){for(let i=0;i<D.x.length;i+=6)s.push({k:'text',x:D.x.slice(i,i+6)});
    const ord=shuf(T.filter(x=>{const n=words(x).length;return n>=3&&n<=6})),gap=shuf(T.filter(x=>words(x).length>=3)),tw=[...new Set(D.x.flatMap(words).map(wkey))].filter(x=>strip(x).length>1);
    if(tw.length>=3){s.push({k:'hear',pool:tw});if(tw.length>5)s.push({k:'hear',pool:tw})}
    gap.slice(0,2).forEach(x=>s.push({k:'gap',x,pool:tw}));ord.slice(0,2).forEach(x=>s.push({k:'order',x}));if(!ord.length&&tw.length>=3)s.push({k:'hear',pool:tw})}
  return s}
const MADL={'الألف':0,'الواو':0,'الياء':0,'ة':1};
const LQ={words:()=>G2('دوّس على الكلمات واسمعها','دوّسي على الكلمات واسمعيها'),text:()=>G2('اسمع واقرا ويّاي','اسمعي واقري ويّاي'),syl:()=>G2('دوّس على الأصوات واسمعها','دوّسي على الأصوات واسمعيها'),
  sak:()=>G2('اسمع الكلمة وبعدها المقطع الأحمر','اسمعي الكلمة وبعدها المقطع الأحمر'),hear:()=>'وين الكلمة اللي سمعتها؟',pic:()=>'شنو اسم هاي الصورة؟',build:s=>s&&s.show?G2('قطّع الكلمة إلى مقاطع','قطّعي الكلمة إلى مقاطع'):G2('رتّب القطع حتى تصير كلمة','رتّبي القطع حتى تصير كلمة'),
  split:()=>G2('قطّع الكلمة إلى مقاطع','قطّعي الكلمة إلى مقاطع'),cut:()=>G2('دوّس على كلمات الجملة وحدة وحدة','دوّسي على كلمات الجملة وحدة وحدة'),order:()=>G2('رتّب الكلمات حتى تصير جملة','رتّبي الكلمات حتى تصير جملة'),para:()=>G2('رتّب الجمل بالترتيب الصحيح','رتّبي الجمل بالترتيب الصحيح'),
  swap:()=>'شنو الحرف اللي يجي مكان الأحمر؟',gap:()=>'شنو الكلمة الناقصة؟',fill:()=>'شنو الحرف الناقص؟',places:()=>'وين صارت البزونة؟',dirs:()=>'هاي اليمين وهاي اليسار',trace:()=>G2('اكتب الحرف بإصبعك','اكتبي الحرف بإصبعج'),
  talk:()=>G2('شوف الصور واحچيلي عنها','شوفي الصور واحچيلي عنها'),sounds:()=>G2('اسمع صوت الحيوان وقلّده','اسمعي صوت الحيوان وقلّديه'),join2:()=>G2('دوّس على الحرفين حتى يصيرون شدة','دوّسي على الحرفين حتى يصيرون شدة'),
  sound:s=>['شنو أول حرف بالكلمة؟','شنو الحرف اللي بالنص؟','شنو آخر حرف بالكلمة؟'][s?s.at:0],
  all:s=>s&&s.m==='ة'?G2('اختار كل الكلمات اللي بيها تاء مربوطة','اختاري كل الكلمات اللي بيها تاء مربوطة'):G2('اختار كل الكلمات اللي بيها صوت المد '+(s?s.m:'الألف'),'اختاري كل الكلمات اللي بيها صوت المد '+(s?s.m:'الألف')),
  find:s=>G2('دوّس على كل أشكال صوت المد '+(s?s.m:'الألف'),'دوّسي على كل أشكال صوت المد '+(s?s.m:'الألف'))};
const LQALL=()=>[...Object.values(LQ).map(f=>f()),LQ.sound({at:1}),LQ.sound({at:2}),...['الألف','الواو','الياء','ة'].map(m=>LQ.all({m})),...['الألف','الواو','الياء'].map(m=>LQ.find({m}))];
const LDONE=()=>G2('عفية! خلصت الدرس','عفية! خلصتي الدرس'),BOOKQ=()=>'يلا نقرا الكتاب! أي درس نبدي؟';

SCR.lesson=(v,a)=>{const l=L_ALL().find(x=>x.id===a.id),st=buildSteps(l);let i=0,mis=0;
  const next=()=>{i++;i>=st.length?end():show()};
  function show(){stop();const s=st[i];
    v.innerHTML=`<div class=ltop><b>${esc(lTitle(l))}</b><div class=prog><i style="width:${i/st.length*100}%"></i></div><b>${AR(i+1)}/${AR(st.length)}</b></div><div class=step id=stp></div>
     <div class=lact>${i?`<button class="btn b-w sm" id=lpv>${ic('back')}</button>`:''}<button class="btn b-g" id=lnx>التالي</button></div>`;
    v.scrollTop=0;const nx=$('#lnx'),B=$('#stp');nx.onclick=()=>{SFX.whoosh();next()};if($('#lpv'))$('#lpv').onclick=()=>{i--;show()};
    const Q=s.q||(LQ[s.k]&&LQ[s.k](s))||'';
    const title=x=>`<h3><button class=hb id=qs aria-label="اسمع">${ic('speaker')}</button><span>${esc(x||Q)}</span></h3>`;
    const lock=()=>{nx.disabled=true};
    const win=async(el,after)=>{SFX.ok();confetti(el||B,0,20);addXP(4,el||B);nx.disabled=false;if(after)await after();const t=tok;await say(pr(),false);await sleep(250);if(t===tok&&document.contains(B))next()};
    const miss=el=>{mis++;SFX.bad();el.classList.add('wrong');setTimeout(()=>el.classList.remove('wrong'),500);say(oops(),false)};
    let ask=()=>say(Q,false);
    STEP[s.k]({s,B,title,lock,win,miss,setAsk:f=>ask=f,Q});
    const qs=$('#qs');if(qs)qs.onclick=()=>{stop();ask()};setTimeout(()=>document.contains(B)&&ask(),250)}
  async function end(){const n=mis===0?3:mis<=3?2:1;S.ls=S.ls||{};const first=!S.ls[l.id];S.ls[l.id]=Math.max(S.ls[l.id]||0,n);addStars(n);addXP(15);progress('p');save();checkBadges();
    const all=L_ALL(),nxt=all[all.indexOf(l)+1];
    v.innerHTML=`<div class="card endcard">${owl('yay')}<h2 class=t style="color:var(--v);text-shadow:none">${esc(lTitle(l))}</h2><div class=endstars>${[0,1,2].map(()=>`<span>${ic('star')}</span>`).join('')}</div>
     <div class=row>${nxt?'<button class="btn b-g" id=ln>الدرس الجاي</button>':''}<button class="btn b-b" id=la>مرة ثانية</button><button class="btn b-w" id=lb>كل الدروس</button></div></div>`;
    if(nxt)$('#ln').onclick=()=>go('lesson',{id:nxt.id},1);$('#la').onclick=()=>go('lesson',{id:l.id},1);$('#lb').onclick=()=>go('book',null,1);
    const sp=$$('.endstars span',v),t=tok;for(let k=0;k<n;k++){await sleep(350);if(!document.contains(sp[k]))return;sp[k].classList.add('on');SFX.star();confetti(sp[k],0,10)}
    if(t===tok)say(LDONE(),false)}
  show()};

const STEP={
 syl({s,B,title,setAsk}){const n=s.sy.length,cls=i=>n===6?[0,0,1,1,2,2][i]:i;B.innerHTML=`${title()}<div class=bigL><span>${s.c}</span></div><div class="syl ${n===6?'six':''}">${(n===6?[0,2,4,1,3,5]:s.sy.map((_,i)=>i)).map(i=>`<button class="cl${cls(i)}" data-i=${i}>${s.sy[i]}</button>`).join('')}</div>`;
  const nm=()=>say(/^التاء/.test(s.nm)?s.nm:'حرف '+s.nm,false);setAsk(nm);$('.bigL',B).onclick=e=>{stop();sq(e.currentTarget);nm()};
  $$('.syl button',B).forEach(x=>x.onclick=()=>{stop();$$('.syl button',B).forEach(y=>y.classList.remove('on'));x.classList.add('on');sq(x);sayW(s.sy[+x.dataset.i])})},
 trace({s,B,title,win}){const g=s.g;B.innerHTML=`${title()}<div class=board id=lbd></div><div class=lbar><i id=lbi></i></div><div class=row><button class="btn sm b-r" id=lcl>🧽 امسح</button></div>`;
  const tr=window.__tr=Tracer($('#lbd'),g,()=>{if(LT.includes(g)){const f=Lst(g);f.f[0]=1}progress('w');$('#lbd').classList.add('win');win($('#lbd'))},(p,o,f)=>{const b=$('#lbi');if(b)b.style.width=p*100+'%';if(f==='out')say(G2('ديربالك، اكتب فوق الخط المنقّط','ديربالج، اكتبي فوق الخط المنقّط'),false),tr.clear()});$('#lcl').onclick=()=>tr.clear()},
 sak({s,B,title}){B.innerHTML=`${title()}<div class="wcards big">${s.a.map(x=>`<button class=wc>${picOf(x[0])?`<span>${picOf(x[0])}</span>`:''}<b>${esc(x[0])}</b><i class=red>${esc(x[1])}</i></button>`).join('')}</div>`;
  $$('.wc',B).forEach((x,i)=>x.onclick=async()=>{stop();$$('.wc',B).forEach(y=>y.classList.remove('on'));x.classList.add('on','done');SFX.pop();const t=tok;await sayW(wkey(s.a[i][0]));if(t===tok){await sleep(250);if(t===tok)await sayW(s.a[i][1])}x.classList.remove('on')})},
 sounds({s,B,title}){const Z=ZONES.flatMap(z=>z[4]);B.innerHTML=`${title()}<div class="wcards big">${s.a.map(x=>`<button class=wc><img src="img/an_${x[1]}.webp" alt=""><b>${x[0]}</b></button>`).join('')}</div>`;$$('.wc',B).forEach((x,i)=>x.onclick=()=>{stop();sq(x);x.classList.add('done');playSrc('snd/'+s.a[i][1]+'.mp3')})},
 talk({s,B,title}){B.innerHTML=`${title()}<div class=tpics>${s.img.map(x=>`<img src="img/book/${x}.webp" alt="">`).join('')}</div><div class=txt></div>`;const d=document.createElement('div');STEP.text({s,B:d,title:()=>''});$('.txt',B).replaceWith($('.txt',d))},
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
 words({s,B,title}){B.innerHTML=`${title()}<div class=wcards>${s.w.map(w=>`<button class=wc>${picOf(w)?`<span>${picOf(w)}</span>`:''}<b>${esc(w)}</b></button>`).join('')}</div>`;const seen=new Set();
  $$('.wc',B).forEach((x,i)=>x.onclick=async()=>{stop();$$('.wc',B).forEach(y=>y.classList.remove('on'));x.classList.add('on');SFX.pop();if(!seen.has(i)){seen.add(i);x.classList.add('done');addXP(1,x);if(seen.size===s.w.length)confetti(B,0,24)}await sayW(wkey(s.w[i]));x.classList.remove('on')})},
 text({s,B,title}){B.innerHTML=`${title()}<div class=txt>${s.x.map((l,i)=>`<div class=ltx data-i=${i}><button class=hb aria-label="اقرا">${ic('play')}</button>${words(l).map(w=>`<button class=w>${esc(w)}</button>`).join('')}</div>`).join('')}</div>`;
  $$('.ltx',B).forEach((r,i)=>{const ks=words(s.x[i]);$('.hb',r).onclick=()=>{stop();sayLine(r,s.x[i])};
   $$('.w',r).forEach((x,j)=>x.onclick=async()=>{stop();$$('.w',B).forEach(y=>y.classList.remove('on'));x.classList.add('on');await sayW(wkey(ks[j]));x.classList.remove('on')})})},
 hear({s,B,title,lock,win,miss,setAsk,Q}){lock();const t=pickOne(s.pool),o=shuf([t,...shuf(s.pool.filter(x=>akey(x)!==akey(t))).slice(0,3)]);
  B.innerHTML=`${title()}<div class=qmain><button class=hb id=hr aria-label="اسمع الكلمة">${ic('speaker')}</button></div><div class=chop>${o.map(w=>`<button>${esc(w)}</button>`).join('')}</div>`;
  const hr=()=>{stop();sayW(wkey(t))};$('#hr').onclick=hr;setAsk(async()=>{const k=tok;await say(Q,false);if(k===tok)sayW(wkey(t))});
  choose(B,o.indexOf(t),win,miss,()=>sayW(wkey(t)))},
 pic({s,B,title,lock,win,miss}){lock();const t=pickOne(s.pool),pt=picOf(t),o=shuf([t,...shuf(s.pool.filter(x=>picOf(x)!==pt)).slice(0,3)]);
  B.innerHTML=`${title()}<div class=qmain><span>${pt}</span></div><div class=chop>${o.map(w=>`<button>${esc(w)}</button>`).join('')}</div>`;choose(B,o.indexOf(t),win,miss,()=>sayW(wkey(t)))},
 gap({s,B,title,lock,win,miss}){lock();const pool=s.pool||[...new Set(s.from.flatMap(words).map(wkey))].filter(x=>strip(x).length>2),ws=words(s.x),c=ws.map((w,i)=>i).filter(i=>strip(wkey(ws[i])).length>2),g=c.length?pickOne(c):ws.length-1,t=wkey(ws[g]),mine=ws.map(w=>strip(wkey(w))),o=shuf([t,...shuf(pool.filter(x=>!mine.includes(strip(x)))).slice(0,2)]);
  B.innerHTML=`${title()}<div class=ltx>${ws.map((w,i)=>i===g?'<span class=gap></span>':`<button class=w>${esc(w)}</button>`).join('')}</div><div class="chop three">${o.map(w=>`<button>${esc(w)}</button>`).join('')}</div>`;
  const rest=ws.filter((_,i)=>i!==g);$$('.w',B).forEach((x,i)=>x.onclick=()=>{stop();sayW(wkey(rest[i]))});
  choose(B,o.indexOf(t),win,miss,async()=>{$('.gap',B).outerHTML=`<span class="w on">${esc(ws[g])}</span>`;await sayW(has(akey(s.x))?s.x:ws.map(wkey))})},
 ask({s,B,title,lock,win,miss,setAsk,Q}){lock();const o=s.o.map((x,i)=>[x,i]),z=s.sz,mix=z||s.keep?o:shuf(o);B.innerHTML=`${title()}${s.d?`<div class=qmain><button class=pcb><b>${s.d}</b></button></div>`:''}<div class="chop ${o.length===3?'three':''}">${mix.map(x=>`<button ${z?`style="font-size:${z[x[1]]}px" class=szd`:''}>${x[0]}</button>`).join('')}</div>`;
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
 places({B,title}){B.innerHTML=`${title()}<div class=pstage><span class=pbox>📦</span><span class=pcat data-pos=up>🐱</span></div><div class=chop>${[['up','فوق'],['down','تحت'],['front','أمام'],['back','خلف']].map(x=>`<button data-p=${x[0]}>${x[1]}</button>`).join('')}</div>`;
  $$('.chop button',B).forEach(x=>x.onclick=()=>{stop();sq(x);$('.pcat',B).dataset.pos=x.dataset.p;SFX.whoosh();sayW(x.textContent)})},
 dirs({B,title}){B.innerHTML=`${title()}<div class=chop><button data-w="يمين"><span>👉</span>يمين</button><button data-w="يسار"><span>👈</span>يسار</button></div>`;$$('.chop button',B).forEach(x=>x.onclick=()=>{stop();sq(x);sayW(x.dataset.w)})}
};
STEP.find=STEP.all;
function choose(B,right,win,miss,after){const b=$$('.chop button',B);let done=0;b.forEach((x,i)=>x.onclick=()=>{if(done)return;stop();if(i===right){done=1;x.classList.add('right');win(x,after)}else miss(x)})}

/* every clip the book needs: words, syllables, lines and questions */
function BOOKTEXT(){const o=new Set(),a=x=>{const k=akey(x);k&&/[\u0621-\u064A]/.test(k)&&o.add(k)},w=x=>words(x).map(wkey).forEach(a),line=x=>{a(x);w(x)};
  const step=x=>{if(x.q)o.add(x.q);(x.w&&Array.isArray(x.w)&&x.k!=='find'?x.w:typeof x.w==='string'?[x.w]:[]).forEach(y=>a(wkey(y)));(x.pool||[]).forEach(y=>a(wkey(y)));(Array.isArray(x.x)?x.x:x.x?[x.x]:[]).forEach(line);if(x.after)a(x.after);if(x.tell)a(x.d||x.o[x.a]);if(x.hearD)a(x.hearD);else if(x.d&&x.k==='ask')a(x.d)};
  L_ALL().forEach(l=>{(l.s||[]).forEach(step);if(!l.d)return;const D=l.d;if(l.part===1){SYL(D).forEach(a)}D.w.forEach(x=>a(wkey(x)));D.k.forEach(x=>x.forEach(a));[...D.a,...D.b].forEach(b=>{b[0].forEach(a);a(b[1])});D.r.forEach(r=>{a(r[0]);a(r[3])});D.x.forEach(line);[D.n,D.o].forEach(x=>x&&line(x));(D.p||[]).forEach(line);D.s.forEach(step)});
  ['وين الصوت اللي سمعته؟','أي كلمة تبدي بهذا المقطع؟'].forEach(x=>o.add(x));POEM.forEach(line);['فوق','تحت','أمام','خلف','يمين','يسار'].forEach(x=>o.add(x));return[...o]}
