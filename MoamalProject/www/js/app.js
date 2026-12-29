
/* ================= helpers ================= */
let S;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rnd=n=>Math.random()*n|0,pickOne=a=>a[rnd(a.length)];
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const todayStr=(o=0)=>{const d=new Date(Date.now()+o*864e5);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* ================= icons (one consistent line set) ================= */
const ICONS={
 back:'<path d="M5 12h14M13.5 6l6 6-6 6"/>',
 play:'<path fill="currentColor" stroke="none" d="M8 5.2v13.6c0 .8.9 1.3 1.6.9l10.6-6.8a1 1 0 0 0 0-1.8L9.6 4.3C8.9 3.9 8 4.4 8 5.2z"/>',
 pause:'<rect x="6.5" y="5" width="4" height="14" rx="1.5" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1.5" fill="currentColor" stroke="none"/>',
 next:'<path fill="currentColor" stroke="none" d="M17 6.2v11.6c0 .8-.9 1.3-1.6.8l-8.4-5.8a1 1 0 0 1 0-1.6l8.4-5.8c.7-.5 1.6 0 1.6.8z"/><path d="M5.5 6v12"/>',
 prev:'<path fill="currentColor" stroke="none" d="M7 6.2v11.6c0 .8.9 1.3 1.6.8l8.4-5.8a1 1 0 0 0 0-1.6L8.6 5.4C7.9 4.9 7 5.4 7 6.2z"/><path d="M18.5 6v12"/>',
 speaker:'<path d="M4 9.5h3.5L12.5 5v14l-5-4.5H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.6 6.5a7.5 7.5 0 0 1 0 11"/>',
 repeat:'<path d="M5 10V9a3 3 0 0 1 3-3h10M15 3l3 3-3 3M19 14v1a3 3 0 0 1-3 3H6M9 21l-3-3 3-3"/>',
 close:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
 flip:'<path d="M4 9a8 8 0 0 1 14-3l2 2M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M20 3.5V8h-4.5M4 20.5V16h4.5"/>',
 stop:'<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none"/>',
 video:'<rect x="3.5" y="6.5" width="11.5" height="11" rx="3"/><path fill="currentColor" d="M15.5 11l5-3v8l-5-3z"/>',
 share:'<path d="M12 15V4M8 7.5L12 3.5l4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
 check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>'
};
const IC3={home:'home',letters:'letters',pencil:'write',game:'games',mosque:'quran',book:'book',music:'music',mic:'mic',trophy:'trophy',gear:'gear',gift:'gift',star:'star',search:'search',image:'image',puzzle:'puzzle',question:'question',headphones:'headphones',wave:'wave',num:'num',plus:'plus',cards:'cards',bubbles:'bubbles',eye:'eye',animals:'animals',camera:'camera',medal:'medal',flame:'flame',bulb:'bulb',target:'target',loud:'speaker',vox:'vox',talker:'talker'};
const icSrc=n=>n==='kid'?(S&&S.g==='f'?'girl':'boy'):IC3[n];
const ic=(n,cls)=>icSrc(n)?`<img class="i3 ${cls||''}" src="img/ic_${icSrc(n)}.webp" alt="">`:`<svg class="ico ${cls||''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;

function hsh(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}return('0000000'+h.toString(16)).slice(-8)}

/* ================= state ================= */
const DEF={ob:0,name:'',g:'m',stars:0,xp:0,streak:0,last:'',L:{},pages:{},found:{},games:{},played:0,perfect:0,popped:0,badges:[],day:{d:'',g:0,w:0,p:0,done:0},sfx:1,rate:.95,today:null,voices:0,nums:{},ls:{},an:{},shots:0,wish:null,wishes:[]};
function load(){let raw=null;try{raw=localStorage.getItem('mq3')}catch(e){}
  try{S=Object.assign(JSON.parse(JSON.stringify(DEF)),raw?JSON.parse(raw):{})}catch(e){S=JSON.parse(JSON.stringify(DEF))}}
function save(){try{localStorage.setItem('mq3',JSON.stringify(S))}catch(e){}hud()}
const G2=(m,f)=>S.g==='f'?f:m;
const stars3=n=>[0,1,2].map(k=>ic('star',k<n?'':'off')).join('');
const lvl=()=>Math.floor(S.xp/100)+1;
function hud(){$('#hName').textContent=(S.name||'')+'  ·  '+lvl();$('#hAv').innerHTML=ic('kid');$('#hStars').textContent=S.stars;$('#hXp').style.width=(S.xp%100)+'%';const w=wishToday();$('#hGift').innerHTML=w?w[0]:ic('gift')}
function addXP(n,el){const before=lvl();S.xp+=n;if(el)floatTxt(el,'+'+n);save();if(lvl()>before)levelUp()}
function addStars(n,el){S.stars+=n;if(el)flyStar(el);save();checkBadges()}
function ensureDay(){if(S.day.d!==todayStr())S.day={d:todayStr(),g:0,w:0,p:0,done:0}}
const MIS=[['g',3,'game'],['w',4,'pencil'],['p',2,'book']];
function progress(k){ensureDay();S.day[k]++;save();if(!S.day.done&&MIS.every(m=>S.day[m[0]]>=m[1])){S.day.done=1;save();setTimeout(()=>{SFX.lvl();confetti(innerWidth/2,innerHeight/2,40);toast('🎁','خلّصت كل مهمات اليوم!');addXP(50);say(G2('عفية! خلصت كل مهمات اليوم','عفية! خلصتي كل مهمات اليوم'))},900)}}

/* ================= sound fx ================= */
let AC;function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC}
function tone(f,d=.12,type='sine',v=.15,when=0,slide=0){const a=ac();if(!a||!S.sfx)return;const t=a.currentTime+when,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.03)}
const SFX={tap:()=>tone(620,.08,'sine',.12,0,940),pop:()=>{tone(320,.12,'sine',.22,0,1300);tone(1600,.05,'triangle',.05,.05)},
 ok:()=>[659,784,988,1319].forEach((f,i)=>tone(f,.2,'triangle',.14,i*.08)),bad:()=>{tone(330,.18,'sine',.12,0,220);tone(250,.25,'sine',.1,.13,180)},
 lvl:()=>[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,.22,'triangle',.12,i*.1)),whoosh:()=>tone(240,.35,'sine',.1,0,900),
 star:()=>{tone(1250,.1,'triangle',.1);tone(1660,.16,'triangle',.1,.07)},flip:()=>tone(520,.08,'sine',.1,0,860),boing:()=>tone(180,.3,'sine',.18,0,520)};
let lastTap=0;
document.addEventListener('pointerdown',e=>{lastTap=Date.now();if(e.target.closest('button'))SFX.tap()},true);
document.addEventListener('pointermove',e=>{const x=(e.clientX/innerWidth-.5)*10,y=(e.clientY/innerHeight-.5)*8;document.documentElement.style.setProperty('--px',x.toFixed(1)+'px');document.documentElement.style.setProperty('--py',y.toFixed(1)+'px')},{passive:true});

/* ================= voice ================= */
const VSET=new Set((window.VOICES||'').split(',').filter(Boolean));
let voice=null,KEEP=null,tok=0,REC=0,talkN=0,curAud=null,curRes=null,ttsId=0;const ttsWait={};
window.__ttsDone=id=>{const r=ttsWait[id];if(r){delete ttsWait[id];r()}};
function pickV(){if(!window.speechSynthesis)return;const a=speechSynthesis.getVoices().filter(v=>/^ar/i.test(v.lang));voice=a.find(v=>/IQ/i.test(v.lang))||a.find(v=>/female|laila|zariyah|hoda|salma|sara|amina|fatima|rana|google/i.test(v.name))||a[0]||null}
if(window.speechSynthesis){pickV();speechSynthesis.onvoiceschanged=pickV}
function netTTS(t,r){if(!navigator.onLine)return r();try{const a=new Audio('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ar&q='+encodeURIComponent(t));curAud=a;curRes=r;a.onended=r;a.onerror=r;a.play().catch(r)}catch(e){r()}}
function tts(t){return new Promise(res=>{let done=0;const r=()=>{if(!done){done=1;clearTimeout(w);res()}};let w=setTimeout(r,Math.max(3500,t.length*420));
  if(window.AndroidTTS&&AndroidTTS.ok&&AndroidTTS.ok()){const id='t'+(++ttsId);ttsWait[id]=r;curRes=r;try{AndroidTTS.speak(id,t,S.rate)}catch(e){r()}return}
  const ss=window.speechSynthesis;if(!ss||!voice){netTTS(t,r);return}
  try{ss.cancel();ss.resume()}catch(e){}
  setTimeout(()=>{const u=new SpeechSynthesisUtterance(t);KEEP=u;u.lang=voice.lang;u.voice=voice;u.rate=S.rate*.9;u.pitch=1.15;u.onend=r;u.onerror=e=>{if(e&&(e.error==='interrupted'||e.error==='canceled'))r();else netTTS(t,r)};try{ss.speak(u)}catch(e){netTTS(t,r)}},60)})}
let DB;const idb=()=>DB||(DB=new Promise((res,rej)=>{try{const q=indexedDB.open('aud',1);q.onupgradeneeded=()=>q.result.createObjectStore('a');q.onsuccess=()=>res(q.result);q.onerror=()=>rej()}catch(e){rej()}}));
async function aget(k){try{const d=await idb();return await new Promise(r=>{const q=d.transaction('a').objectStore('a').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r()})}catch(e){}}
async function aset(k,b){try{const d=await idb();await new Promise(r=>{const tx=d.transaction('a','readwrite');tx.objectStore('a').put(b,k);tx.oncomplete=r;tx.onerror=r});RC.add(k)}catch(e){}}
async function adel(k){try{const d=await idb();await new Promise(r=>{const tx=d.transaction('a','readwrite');tx.objectStore('a').delete(k);tx.oncomplete=r;tx.onerror=r});RC.delete(k)}catch(e){}}
const RC=new Set();
async function loadKeys(){try{const d=await idb();await new Promise(r=>{const q=d.transaction('a').objectStore('a').getAllKeys();q.onsuccess=()=>{q.result.forEach(k=>RC.add(k));r()};q.onerror=r})}catch(e){}}
function playSrc(src,isBlob){return new Promise(r=>{try{const a=new Audio(src);curAud=a;curRes=r;a.playbackRate=S.rate<.85?.9:1;a.onended=()=>{if(isBlob)URL.revokeObjectURL(src);r()};a.onerror=()=>r('err');a.play().catch(()=>r('err'))}catch(e){r('err')}})}
const has=k=>RC.has(k)||VSET.has(hsh(k));
async function playKey(k){if(RC.has(k)){const b=await aget(k);if(b)return playSrc(URL.createObjectURL(b),1)}if(VSET.has(hsh(k))){const e=await playSrc('voices/'+hsh(k)+'.mp3');if(e!=='err')return}return tts(k)}
function talk(d){talkN=Math.max(0,talkN+d);document.body.classList.toggle('talking',talkN>0)}
function stop(){tok++;try{speechSynthesis.cancel()}catch(e){}try{window.AndroidTTS&&AndroidTTS.stop()}catch(e){}if(curAud){try{curAud.pause()}catch(e){}curAud=null}if(curRes){const r=curRes;curRes=null;r()}Object.keys(ttsWait).forEach(k=>{ttsWait[k]();delete ttsWait[k]})}
/* ---- v2.25: compose sentences from short clips; drop names / navigation / side talk ---- */
const NOSAY=/^(هلا! آني صديقك|شنو اسمك|دوّس على اسمك|ماكو مشكلة! يلا نلعب|تشرفنا|أي درس نقرا|أي حرف (نتعلم|انطوك|نكتب)|أي لعبة نلعب|اختار الحرف|عفية! يلا نتعلم|أهلاً وسهلاً|نار نار|خرافي|عفية! نجمتين|واو! صعدت|واو! صعدتي|يا بط|قل للسمكة|ميلي عنها|وعلى الجرف|عفية! خلصت كل|عفية! خلصتي كل|عفية! اكتشفت|يلا نقرا الكتاب|الكتاب$|الحروف$|الكتابة$|الألعاب$|النشيد$|الأصوات$|جوائزي$|البيت$)/;
const isName=x=>x&&(x===S.name||NAMES_M.includes(x)||NAMES_F.includes(x));
function planOne(p){let m;if(NOSAY.test(p))return null;
  if(m=p.match(/^حرف (.+) وحده$/))return['حرف '+m[1]];
  if(p==='اقلبي البطاقات ولاقي كل حرف ويّا صورته')return[p.replace('اقلبي','اقلب')];
  if(p==='رتّبي القطع حتى تصير كلمة')return['رتّب القطع حتى تصير كلمة'];
  if(p==='هاي جوائزج')return['هاي جوائزك'];
  if(p==='إذا تحفظين اليوم زين، شنو تريدين هدية؟')return['إذا تحفظ اليوم زين، شنو تريد هدية؟'];
  if(p.length===1){try{const L=letObj(p);if(L&&L[1])return['حرف '+L[1]]}catch(e){}}
  if(m=p.match(/^هسه نكتب حرف .+ (في (?:أول|وسط|آخر) الكلمة)، مثل كلمة (.+)$/))return['هسه نكتب '+m[1]+'، مثل كلمة',m[2]];
  if(m=p.match(/^أي شكل لحرف .+ يناسب كلمة (.+)؟$/))return['أي شكل يناسب كلمة',m[1]];
  if(m=p.match(/^شنو الحرف الناقص من كلمة (.+)؟$/))return['شنو الحرف الناقص من كلمة',m[1]];
  if(m=p.match(/^وين صورة (.+)؟$/))return['وين صورة',m[1]];
  if(m=p.match(/^أي كلمة بيها صوت المد (.+)؟$/))return['أي كلمة بيها صوت المد',m[1]];
  if(m=p.match(/^شنو الرقم اللي (بعد|قبل) (.+)؟$/))return['شنو الرقم اللي '+m[1],m[2]];
  if(m=p.match(/^هسه نكتب الرقم (.+)$/))return['هسه نكتب الرقم',m[1]];
  if(m=p.match(/^واو! كتبنا (حرف .+) بكل أشكاله$/))return['واو! كتبنا',m[1],'بكل أشكاله'];
  if(m=p.match(/^(?:عفية! بابا راح يجيبل([كج])|تدلل(?:ين)?! بابا راح يجيبل([كج])|تذكّر(?:ي)?، إذا تخلص(?:ين)? بابا يجيبل([كج])) (.+?)(?: إذا حفظت(?:ي)?\. تدلل(?:ي|ين)?!)?$/)){const f=(m[1]||m[2]||m[3])==='ج';return[f?'عفية! بابا راح يجيبلج':'عفية! بابا راح يجيبلك',m[4],f?'إذا حفظتي. تدللي!':'إذا حفظت. تدلل!']}
  return[p]}
function plan(t){const raw=(Array.isArray(t)?t:[t]).filter(x=>x&&!isName(x));const out=[];for(const p of raw){const r=planOne(p);if(r)out.push(...r)}return out.length?out:null}
async function say(t,show){if(t==null)return;const parts=plan(t);if(!parts)return;const full=(Array.isArray(t)?t:[t]).filter(x=>x&&!isName(x)).join(' ');
  if(REC&&Date.now()-lastTap<800&&!$('.shade')){lastTap=0;openRec(parts.length>1?[full,...parts]:[full]);return}
  if(show!==false)$$('.live').forEach(e=>typeIn(e,full));
  const t0=tok;talk(1);
  try{if(parts.length===1&&has(parts[0]))return await playKey(parts[0]);
    if(parts.length>1&&parts.some(has)){for(const p of parts){if(t0!==tok)return;await playKey(p)}return}
    await tts(full)}finally{talk(-1)}}
function typeIn(el,txt){clearInterval(el._ti);let i=0;el.textContent='';el._ti=setInterval(()=>{el.textContent=txt.slice(0,++i);if(i>=txt.length)clearInterval(el._ti)},26)}
/* phrases */
const PRAISE_M=['أحسنت','صح'],PRAISE_F=PRAISE_M;
const OOPS_M=['حاول مرة ثانية'],OOPS_F=OOPS_M;
const pr=()=>pickOne(PRAISE_M);
const oops=()=>pickOne(OOPS_M);
const GREET=()=>'شنو انطوك اليوم بالمدرسة؟';
const HOMEQ=()=>'أهلاً وسهلاً! وين نروح اليوم؟';
const GIFTS=[['🍫','شوكولاتة'],['🍦','آيس كريم'],['🧸','دبدوب'],['⚽','طوبة'],['🚲','بايسكل'],['🎈','بالونات'],['🎂','كيكة'],['🚗','سيارة لعبة'],['🍭','مصاصة'],['🎮','لعبة جديدة'],['🍟','جبس'],['🪁','طيارة ورق']];
const WISH_Q=()=>G2('إذا تحفظ اليوم زين، شنو تريد هدية؟','إذا تحفظين اليوم زين، شنو تريدين هدية؟');
const WISH_OK=g=>G2(`عفية! بابا راح يجيبلك ${g} إذا حفظت. تدلل!`,`عفية! بابا راح يجيبلج ${g} إذا حفظتي. تدللي!`);
const WISH_DONE=g=>G2(`تدلل! بابا راح يجيبلك ${g}`,`تدللين! بابا راح يجيبلج ${g}`);
const WISH_REM=g=>G2(`تذكّر، إذا تخلص بابا يجيبلك ${g}`,`تذكّري، إذا تخلصين بابا يجيبلج ${g}`);
const wishToday=()=>S.wish&&S.wish.d===todayStr()?GIFTS[S.wish.i]:null;

/* ================= fx ================= */
function ctr(el){if(!el)return[innerWidth/2,innerHeight/2];const r=el.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}
function confetti(x,y,n=22,set=['⭐','🎉','🌟','🍬','🎈','💖','🌈']){if(typeof x!=='number'){[x,y]=ctr(x)}for(let i=0;i<n;i++){const s=document.createElement('span');s.className='fx';s.textContent=set[i%set.length];const a=Math.random()*Math.PI*2,d=80+Math.random()*180;s.style.left=x+'px';s.style.top=y+'px';s.style.setProperty('--dx',Math.cos(a)*d+'px');s.style.setProperty('--dy',Math.sin(a)*d-60+'px');s.style.setProperty('--rt',(Math.random()*720-360)+'deg');s.style.fontSize=(18+Math.random()*22)+'px';document.body.appendChild(s);setTimeout(()=>s.remove(),1100)}}
function floatTxt(el,t){const[x,y]=ctr(el),s=document.createElement('div');s.className='ftxt';s.textContent=t;s.style.left=x+'px';s.style.top=y+'px';document.body.appendChild(s);setTimeout(()=>s.remove(),1250)}
function flyStar(el){const[x,y]=ctr(el),tg=$('#hStars').getBoundingClientRect(),s=document.createElement('div');s.textContent='⭐';s.style.cssText=`position:fixed;z-index:99;left:${x}px;top:${y}px;font-size:44px;transition:all .8s cubic-bezier(.5,-0.4,.6,1);pointer-events:none;transform:translate(-50%,-50%)`;document.body.appendChild(s);requestAnimationFrame(()=>requestAnimationFrame(()=>{s.style.left=tg.left+tg.width/2+'px';s.style.top=tg.top+tg.height/2+'px';s.style.fontSize='18px'}));setTimeout(()=>{s.remove();SFX.star();$('#hStars').parentNode.animate([{transform:'scale(1.4)'},{transform:'scale(1)'}],{duration:350})},820)}
function toast(e,t){const d=document.createElement('div');d.className='toast';d.innerHTML=`<span class=e>${e}</span><span>${esc(t)}</span>`;document.body.appendChild(d);setTimeout(()=>d.remove(),3300)}
function levelUp(){SFX.lvl();const d=document.createElement('div');d.className='lvlup';d.innerHTML=`<div><img class=i3 style="width:110px;height:110px" src="img/ic_medal.webp" alt=""><b>المستوى ${lvl()}!</b><div style="font-size:20px">${G2('صرت أشطر وأشطر!','صرتي أشطر وأشطر!')}</div></div>`;document.body.appendChild(d);confetti(innerWidth/2,innerHeight/2,50);say(G2('واو! صعدت للمستوى الجديد','واو! صعدتي للمستوى الجديد'));d.onclick=()=>d.remove();setTimeout(()=>d.remove(),3500)}
function shake(el){el.animate([{transform:'translateX(0)'},{transform:'translateX(-10px)'},{transform:'translateX(10px)'},{transform:'translateX(0)'}],{duration:350})}
function sq(el){el.classList.remove('sq');void el.offsetWidth;el.classList.add('sq')}
/* the boy: poses, blinking, lip movement while the voice plays, and a different reaction for every part you touch */
const POSES={hi:'stand',stand:'stand',wave:'wave',yay:'yay',think:'think',laugh:'laugh',read:'read',listen:'listen'};
const boyIn=p=>`<img class=b0 src="img/boy_${p}.webp" alt="" draggable=false>${p==='stand'?'<img class=ey src="img/boy_eye.webp" alt=""><img class=ma src="img/boy_ma.webp" alt=""><img class=mo src="img/boy_mo.webp" alt="">':''}`;
const boy=(p,st)=>`<span class="boy" role=button aria-label="الولد" data-home="${POSES[p]||'stand'}" data-p="${POSES[p]||'stand'}" ${st?`style="${st}"`:''}>${boyIn(POSES[p]||'stand')}</span>`;
function pose(b,p,ms){if(!b||!b.isConnected)return;clearTimeout(b._t);if(b.dataset.p!==p){b.dataset.p=p;b.innerHTML=boyIn(p)}b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');if(ms)b._t=setTimeout(()=>pose(b,b.dataset.home),ms)}
const mood=(p,ms=1600)=>$$('.boy').forEach(b=>pose(b,p,ms));
const BOYSAY=()=>({laugh:['هههه! لا تدغدغني!','هههه! شكد تضحّك!'],wave:[G2('هلا بيك! شلونك اليوم؟','هلا بيج! شلونج اليوم؟'),'آني كلش فرحان اليوم!'],yay:['هوووو! شوف شلون أطفر!','يلا نلعب سوا!'],think:['دا أفكّر، شنو نلعب هسه؟'],read:['آني كلش أحب القراءة!'],listen:[G2('سمعني صوتك الحلو','سمعيني صوتج الحلو')]});
/* the boy speaks with the same recorded voice, played a little higher */
async function boySay(t){stop();talk(1);const k=tok;try{if(has(t)&&!RC.has(t)&&VSET.has(hsh(t))){const a=new Audio('voices/'+hsh(t)+'.mp3');a.preservesPitch=false;a.playbackRate=1.2;curAud=a;await new Promise(r=>{curRes=r;a.onended=r;a.onerror=r;a.play().catch(r)})}else await playKey(t)}finally{talk(-1)}return k===tok}
let boyN=0;
document.addEventListener('click',e=>{const b=e.target.closest('.boy');if(!b||b.closest('button'))return;const r=b.getBoundingClientRect(),y=(e.clientY-r.top)/r.height,x=(e.clientX-r.left)/r.width;
  const p=y<.17?'think':y<.37?'laugh':y<.62?(x<.3||x>.7?'wave':'laugh'):y<.8?'read':'yay',n=p===b._l?pickOne(['listen','wave','yay','read','laugh'].filter(q=>q!==p)):p;b._l=n;
  pose(b,n,2600);SFX.boing();confetti(e.clientX||r.left+r.width/2,e.clientY||r.top+r.height/3,6,['⭐','✨']);const L=BOYSAY()[n];boySay(L[boyN++%L.length])});
const boyLife=b=>{const iv=setInterval(()=>{if(!document.body.classList.contains('talking')&&b.dataset.p===b.dataset.home)pose(b,pickOne(['wave','think','listen','read']),2400)},9000);LEAVE.push(()=>clearInterval(iv))};
/* never ask the same thing twice in a row: every pool is used up before anything comes back */
const RQ={};
function fresh(arr,ns,kf=x=>String(x)){const r=RQ[ns]=RQ[ns]||[];let c=arr.filter(x=>!r.includes(kf(x)));if(!c.length){const last=r[r.length-1];r.length=0;c=arr.filter(x=>kf(x)!==last);if(!c.length)c=arr}const x=pickOne(c);r.push(kf(x));return x}
/* plays a whole list by itself; one button to pause and go on. Touching any item stops it (stop() changes tok) */
function autoPlay(host,n,one,o={}){let i=0,live=false,id=0;const b=document.createElement('button');b.className='btn b-g apb';host.appendChild(b);
  const ui=()=>{b.innerHTML=ic(live?'pause':'play')+`<span>${live?'وقّف':'اسمع الكل'}</span>`;b.classList.toggle('live',live)};ui();
  const run=async k=>{stop();const t=tok,me=++id;live=true;if(k!=null)i=k;if(i>=n)i=0;ui();
    while(i<n&&t===tok&&b.isConnected){await one(i);if(t!==tok)break;i++;await sleep(o.gap??260)}
    if(me!==id)return;const full=i>=n&&t===tok;live=false;if(i>=n)i=0;ui();if(full&&b.isConnected&&o.done)o.done()};
  b.onclick=()=>{if(live)stop();else run()};return{run,b,at:k=>{i=k}}}
const botSay=(txt)=>`<div class=bot><span class=bust>${boy('hi')}</span><div class="speech live">${esc(Array.isArray(txt)?txt.join(' '):txt)}</div></div>`;

/* ================= data ================= */
const D2=[['وين المختلف؟',()=>{const p=shuf(['🍎','🐟','⚽','🚗','🌹','🦆','🎈','🐱']);return{o:[p[0],p[0],p[0],p[1]],a:3}}],['وين الأطول؟',()=>({o:['🦒','🦒','🦒'],z:[60,84,120],a:2})],['وين الأقصر؟',()=>({o:['✏️','✏️','✏️'],z:[120,90,54],a:2})],['وين الأكبر؟',()=>({o:['🐘','🐘','🐘'],z:[58,84,124],a:2})],['وين الأصغر؟',()=>({o:['⚽','⚽','⚽'],z:[118,88,48],a:2})],['وين المختلف؟',()=>{const p=shuf(['🔴','🟢','🔵','🟡']);return{o:[p[0],p[0],p[0],p[1]],a:3}}]];
const BW=[['با','ب'],['با','با'],['با','بي'],['ما','ما'],['بو','م'],['دا','دا'],['دو','د'],['فا','دي'],['مُ','في','د'],['دُ','فو','ف'],['ف','م']];
const MW=['باب','دار','نار','غزال','ميزان','نجوم','خروف','بوق','توت','فيل','حليب','ريش','بطة','قلم','جمل','حبر','بقرة'];
const DN=['صفر','واحد','اثنين','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة'],DG='٠١٢٣٤٥٦٧٨٩';
const LET=[
['ا','الألف',['أسد','🦁'],['باب','🚪'],['عصا','🦯']],['ب','الباء',['بطة','🦆'],['جبل','⛰️'],['عنب','🍇']],['ت','التاء',['تفاحة','🍎'],['كتاب','📘'],['بيت','🏠']],
['ث','الثاء',['ثعلب','🦊'],['كمثرى','🍐'],['مثلث','🔺']],['ج','الجيم',['جمل','🐪'],['نجمة','⭐'],['ثلج','❄️']],['ح','الحاء',['حصان','🐴'],['بحر','🌊'],['ملح','🧂']],
['خ','الخاء',['خروف','🐑'],['نخلة','🌴'],['بطيخ','🍉']],['د','الدال',['دب','🐻'],['هدية','🎁'],['أسد','🦁']],['ذ','الذال',['ذئب','🐺'],['حذاء','👟'],['تلميذ','🧒']],
['ر','الراء',['ريشة','🪶'],['برتقال','🍊'],['قمر','🌙']],['ز','الزاي',['زرافة','🦒'],['ميزان','⚖️'],['خبز','🍞']],['س','السين',['سمكة','🐟'],['مسطرة','📏'],['شمس','☀️']],
['ش','الشين',['شمس','☀️'],['عشب','🌿'],['ريش','🪶']],['ص','الصاد',['صقر','🦅'],['عصفور','🐦'],['مقص','✂️']],['ض','الضاد',['ضفدع','🐸'],['بيضة','🥚'],['مريض','🤒']],
['ط','الطاء',['طائرة','✈️'],['بطة','🦆'],['خيط','🧵']],['ظ','الظاء',['ظرف','✉️'],['نظارة','👓'],['حفظ','📖']],['ع','العين',['عين','👁️'],['ثعلب','🦊'],['شمع','🕯️']],
['غ','الغين',['غيمة','☁️'],['ببغاء','🦜'],['صمغ','🧴']],['ف','الفاء',['فيل','🐘'],['سفينة','🚢'],['سيف','🗡️']],['ق','القاف',['قمر','🌙'],['بقرة','🐄'],['طبق','🍽️']],
['ك','الكاف',['كتاب','📘'],['سمكة','🐟'],['ديك','🐓']],['ل','اللام',['ليمون','🍋'],['قلم','✏️'],['جمل','🐪']],['م','الميم',['موز','🍌'],['سمكة','🐟'],['قلم','✏️']],
['ن','النون',['نجمة','⭐'],['عنب','🍇'],['لبن','🥛']],['ه','الهاء',['هاتف','📱'],['فهد','🐆'],['وجه','😊']],['و','الواو',['وردة','🌹'],['حوت','🐳'],['دلو','🪣']],['ي','الياء',['يد','✋'],['فيل','🐘'],['كرسي','🪑']]];
const LT=LET.map(l=>l[0]),NM=LET.map(l=>l[1]);
const NJ=new Set('اأإآدذرزوؤةءى'.split(''));
const BASE=c=>'أإآ'.includes(c)?'ا':c;
const POSN=['وحده','في أول الكلمة','في وسط الكلمة','في آخر الكلمة'],POSS=['وحده','أول','وسط','آخر'];
function forms(c){return NJ.has(c)?[c,c,'ـ'+c,'ـ'+c]:[c,c+'ـ','ـ'+c+'ـ','ـ'+c]}
function idxIn(w,c,p){const m=ch=>BASE(ch)===c;if(p===1)return 0;if(p===3)return w.length-1;for(let i=1;i<w.length-1;i++)if(m(w[i]))return i;return 1}
function formAt(w,i){const c=w[i],jp=i>0&&!NJ.has(w[i-1]),jn=i<w.length-1&&!NJ.has(c);return(jp?'ـ':'')+c+(jn?'ـ':'')}
function hl(w,i){const pre=w.slice(0,i),c=w[i],post=w.slice(i+1),jp=i>0&&!NJ.has(w[i-1]),jn=post.length&&!NJ.has(c),Z='‍';return esc(pre)+(jp?Z:'')+'<span class=hl>'+(jp?Z:'')+esc(c)+(jn?Z:'')+'</span>'+(jn?Z:'')+esc(post)}
function gapW(w,i){const pre=w.slice(0,i),post=w.slice(i+1),jp=i>0&&!NJ.has(w[i-1]),jn=post.length&&!NJ.has(w[i]);return esc(pre)+(jp?'ـ':'')+'<span class=gap></span>'+(jn&&post?'ـ':'')+esc(post)}
const WL=[['بقرة','🐄'],['برتقال','🍊'],['باب','🚪'],['تفاحة','🍎'],['ثعلب','🦊'],['جمل','🐪'],['حصان','🐴'],['خروف','🐑'],['دب','🐻'],['ديك','🐓'],['زرافة','🦒'],['سمكة','🐟'],['شمس','☀️'],['قمر','🌙'],['فيل','🐘'],['فراشة','🦋'],['قلم','✏️'],['كتاب','📘'],['موز','🍌'],['مفتاح','🔑'],['نجمة','⭐'],['ورد','🌹'],['أسد','🦁'],['ساعة','⏰'],['طائرة','✈️'],['عنب','🍇'],['غيمة','☁️'],['هاتف','📱'],['لمبة','💡'],['بطة','🦆'],['ليمون','🍋'],['بيت','🏠'],['حوت','🐳'],['فهد','🐆'],['بيضة','🥚'],['سفينة','🚢'],['ذئب','🐺'],['ضفدع','🐸'],['صقر','🦅'],['عين','👁️'],['يد','✋'],['دار','🏡'],['بوق','📯'],['توت','🍓'],['بطيخ','🍉'],['نخلة','🌴'],['كرسي','🪑'],['ثوم','🧄']];
const ALLW=(()=>{const m=new Map();WL.forEach(w=>m.set(w[0],w[1]));LET.forEach(l=>[l[2],l[3],l[4]].forEach(w=>{if(!m.has(w[0]))m.set(w[0],w[1])}));return[...m]})();
const emojiOf=w=>(ALLW.find(x=>x[0]===w)||[])[1]||'';
const HAR=c=>[c+'َ',c+'ُ',c+'ِ',c+'ا',c+'و',c+'ي'];
const letObj=c=>LET.find(l=>l[0]===c);
const Lst=c=>(S.L[c]=S.L[c]||{f:[0,0,0,0],seen:0});
const NAMES_M=['مؤمل','محمد','علي','حسين','حسن','أحمد','مصطفى','مرتضى','منتظر','مهدي','عباس','كرار','سجاد','حيدر','يوسف','آدم','زين','ياسين','عمر','عبدالله','إبراهيم','جعفر','باقر','صادق','رضا','أمير','يحيى','مجتبى','حمزة','محمد علي','أنس','ريان'];
const NAMES_F=['فاطمة','زهراء','زينب','مريم','رقية','نور','سارة','ملاك','رحمة','آية','حوراء','بنين','نرجس','تبارك','رغد','جنى','ليان','لمى','شهد','هبة','أميرة','ريتاج','سجى','غدير','حنين','رزان','روان','دانية','ميار','لين'];
const POEM=['مَامَا بَابَا فَرْحَةُ قَلْبِي','مَامَا بَابَا نَبْضُ الْحُبِّ','وَمُعَلِّمَتِي أُمِّي الأُخْرَى','أَنْتِ أَنْتِ فِي مَدْرَسَتِي'];
const CL=i=>'cl'+(i%8);

/* ================= router ================= */
const SCR={};let cur=null,LEAVE=[];const HIST=[];
const NAVG={home:'home',hello:'home',awards:'home',studio:'home',poem:'home',vox:'home',talker:'animals',letters:'letters',letter:'letters',write:'write',trace:'write',games:'games',game:'games',gpick:'games',book:'book',lesson:'book',animals:'animals',camera:'home',quran:'quran',surah:'quran'};
function go(n,a,back){stop();LEAVE.forEach(f=>{try{f()}catch(e){}});LEAVE=[];$$('.shade').forEach(s=>s.remove());
  if(cur&&!back&&!(cur[0]===n&&(n==='trace'||n==='letter'||n==='lesson')))HIST.push(cur);if(HIST.length>40)HIST.shift();if(n==='home')HIST.length=0;cur=[n,a];
  const v=$('#view');v.classList.remove('enter');void v.offsetWidth;v.innerHTML='';v.classList.add('enter');
  const plain=(n==='onboard');$('#hud').hidden=plain;const busy=['lesson','game','trace'].includes(n);$('#nav').hidden=plain||busy;document.body.classList.toggle('busy',busy);$('#backBtn').hidden=(n==='home'||n==='hello'||plain);
  $$('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.go===NAVG[n]));
  v.scrollTop=0;SCR[n](v,a)}
function goBack(){const p=HIST.pop();if(p)go(p[0],p[1],1);else go('home',null,1)}
window.appBack=()=>{const an=$('.anbig');if(an){an._close();return'ok'}const st=$('.shot [data-s="0"]');if(st){st.click();return'ok'}const sh=$('.shade');if(sh){sh.remove();return'ok'}if($('.lvlup')){$('.lvlup').remove();return'ok'}if(!cur||cur[0]==='home'||cur[0]==='onboard'||$('#splash'))return'exit';goBack();return'ok'};
$('#backBtn').onclick=goBack;
const NAVI={home:'home',letters:'letters',write:'pencil',games:'game',quran:'mosque',book:'book',animals:'animals'};$$('#nav button').forEach(b=>{b.querySelector('span').innerHTML=ic(NAVI[b.dataset.go]);b.onclick=()=>{sq(b);go(b.dataset.go)}});
function bind(v,sel,fn){$$(sel,v).forEach((e,i)=>e.onclick=ev=>fn(e,i,ev))}

/* ================= splash / onboarding / hello ================= */
$('#startBtn').onclick=()=>{ac();SFX.whoosh();const s=$('#splash');s.style.transition='opacity .5s,transform .5s';s.style.opacity=0;s.style.transform='scale(1.15)';setTimeout(()=>s.remove(),500);go(S.ob?'hello':'onboard')};
SCR.onboard=(v,a)=>{const step=(a&&a.s)||1;
  if(step===1){v.innerHTML=`<div style="height:20px"></div>${botSay('هلا! آني صديقك الجديد. إنت ولد لو بنت؟')}
    <div class=gender><button class="chip cl3" data-g=m><span class=e><img class=i3 src="img/ic_boy.webp" alt=""></span>ولد</button><button class="chip cl5" data-g=f><span class=e><img class=i3 src="img/ic_girl.webp" alt=""></span>بنت</button></div>`;
    bind(v,'.gender button',e=>{S.g=e.dataset.g;save();confetti(e,0,14);setTimeout(()=>go('onboard',{s:2,back:a&&a.back},1),300)});
    setTimeout(()=>say('هلا! آني صديقك الجديد. إنت ولد لو بنت؟'),400);return}
  const list=G2(NAMES_M,NAMES_F);let sel=S.name&&list.includes(S.name)?S.name:'';
  v.innerHTML=`<div style="height:10px"></div>${botSay('شنو اسمك؟ دوّس على اسمك')}
   <div class=card style="padding:14px"><div class=names>${list.map((n,i)=>`<button style="animation-delay:${i*.015}s" class="${n===sel?'sel':''}">${n}</button>`).join('')}</div>
   <label class=field>أو اكتب اسم ثاني:<input type=text id=cn maxlength=20 placeholder="الاسم…" value="${sel?'':esc(S.name||'')}"></label>
   <div class=row><button class="btn b-w sm" id=bk>↩ رجوع</button><button class="btn b-g" id=ok>✅ هذا اسمي</button></div></div>`;
  bind(v,'.names button',(e,i)=>{$$('.names button',v).forEach(x=>x.classList.remove('sel'));e.classList.add('sel');sq(e);sel=list[i];$('#cn').value='';say(sel,false)});
  $('#cn').oninput=()=>{sel='';$$('.names button',v).forEach(x=>x.classList.remove('sel'))};
  $('#bk').onclick=()=>go('onboard',{s:1,back:a&&a.back},1);
  $('#ok').onclick=async()=>{const n=sel||$('#cn').value.trim();if(!n){shake($('.names',v));say('دوّس على اسمك');return}
    S.name=n;S.ob=1;save();SFX.lvl();confetti(innerWidth/2,innerHeight/2,50);await say([n,'تشرفنا! يلا نبدأ المغامرة']);if(a&&a.back)go('home');else go('hello')};
  setTimeout(()=>say('شنو اسمك؟ دوّس على اسمك'),300)};
const TOPTS=[['letters','الحروف',()=>go('letters',{pick:1})],['book','الكتاب',()=>go('book')],['pencil','الكتابة',()=>go('write')],['num','الأرقام',()=>go('game',{id:'count'})],['music','النشيد',()=>go('poem')],['home','ما انطونه شي',()=>go('home')]];
SCR.hello=v=>{
  v.innerHTML=`<div style="text-align:center;margin-top:4px">${boy('think','height:min(34vh,250px)')}</div><div class="speech live" style="text-align:center;font-size:24px;margin:8px 0 16px">${esc(GREET())}</div>
  <div class=chips>${TOPTS.map((o,i)=>`<button class="chip ${CL(i)}" style="animation-delay:${i*.06}s"><span class=e>${ic(o[0])}</span>${o[1]}</button>`).join('')}</div>
  <div class=row><button class="btn b-w" id=hrep>🔊 اسمع مرة ثانية</button></div>`;
  bind(v,'.chip',async(e,i)=>{const o=TOPTS[i];sq(e);confetti(e,0,14);S.today={d:todayStr(),i};save();
    if(i===5){o[2]();setTimeout(()=>say('ماكو مشكلة! يلا نلعب ونتعلم سوا'),400)}else{o[2]();setTimeout(()=>say(`عفية! يلا نتعلم ${o[1]} سوا`),450)}});
  $('#hrep').onclick=()=>say(GREET());setTimeout(()=>say(GREET()),350)};

/* ================= home: adventure map ================= */
SCR.home=v=>{ensureDay();const d=S.day,w=wishToday();const tdy=S.today&&S.today.d===todayStr()&&S.today.i<5?TOPTS[S.today.i]:null;
  const P=[['letters','الحروف','#2f8bff','letters'],['pencil','الكتابة','#7440ff','write'],['game','الألعاب','#ff4f9a','games'],['animals','أصوات الحيوانات','#22b573','animals'],['camera','الكاميرا','#ff8a1f','camera'],['music','الأناشيد','#f5ae00','poem'],['talker','الحيوان المقلّد','#ff4d5e','talker'],['vox','مغيّر الأصوات','#8a4dff','vox'],['mic','صوتي','#2aa7c9','studio'],['trophy','جوائزي','#12bfae','awards']];
  v.innerHTML=`<div class=hero>${boy('wave')}<div class="speech live">${esc(HOMEQ())}</div></div>
  ${tdy?`<div class="card todaychip"><span style="font-size:30px">📌</span><span>درس اليوم: <b>${esc(tdy[1])}</b></span><button class="btn sm b-p" id=tdy>كمّل</button></div>`:''}
  <div class=hgrid>
   <button class="hm wide" data-go=book style="--c:#ff8a1f"><span class=ic>${ic('book')}</span><b>الكتاب</b></button>
   ${P.map((p,k)=>`<button class=hm data-go="${p[3]}" style="--c:${p[2]};animation-delay:${(k+1)*.05}s"><span class=ic>${ic(p[0])}</span><b>${p[1]}</b></button>`).join('')}
   <button class="hm wide" data-go=quran style="--c:#0f9f86"><span class=ic>${ic('mosque')}</span><b>حفظ القرآن</b></button>
  </div>
  <div class=topcards><div class="card mini"><h4>${ic('target')} مهمات اليوم ${d.done?'✅':''}</h4>${MIS.map(m=>{const n=Math.min(d[m[0]],m[1]);return`<div class="mrow ${n>=m[1]?'ok':''}"><span>${ic(m[2])}</span><div class=bar><i style="width:${n/m[1]*100}%"></i></div><b>${n}/${m[1]}</b></div>`}).join('')}</div>
   <button class="card mini giftc" id=gift><span class=e>${w?w[0]:ic('gift')}</span><b>${w?'هديتي: '+w[1]:'اختار هديتك!'}</b><small style="color:var(--mut)">${w?(d.done?'تستاهلها!':'خلّص المهمات'):'دوّس هنا'}</small></button></div>`;
  bind(v,'.hm',e=>{const b=$('.ic',e);b.classList.remove('wob');void b.offsetWidth;b.classList.add('wob');confetti(b,0,10);setTimeout(()=>go(e.dataset.go),300)});
  $('#gift').onclick=()=>askWish();
  if(tdy)$('#tdy').onclick=()=>tdy[2]();
  const nodes=$$('.hm .ic',v),iv=setInterval(()=>{const b=pickOne(nodes);b.classList.remove('wob');void b.offsetWidth;b.classList.add('wob')},2600);LEAVE.push(()=>clearInterval(iv));
  boyLife($('.hero .boy',v));setTimeout(()=>{say(HOMEQ());setTimeout(()=>pose($('.hero .boy'),'stand'),1500);const b=$('.hero .boy');if(b)b.dataset.home='stand'},300)};

/* ================= wish (gift) ================= */
function askWish(){return new Promise(res=>{const sh=document.createElement('div');sh.className='shade';
  sh.innerHTML=`<div class=sheet><div style="display:flex;justify-content:center">${boy('think','height:150px')}</div><h3 class=live>${esc(WISH_Q())}</h3><div class=gifts>${GIFTS.map((g,i)=>`<button style="animation-delay:${i*.03}s"><span class=e>${g[0]}</span>${g[1]}</button>`).join('')}</div><button class="btn sm b-w" id=skip>بعدين</button></div>`;
  document.body.appendChild(sh);
  bind(sh,'.gifts button',async(e,i)=>{S.wish={d:todayStr(),i};S.wishes.unshift({d:todayStr(),i});S.wishes=S.wishes.slice(0,20);save();sq(e);SFX.ok();confetti(e,0,24,[GIFTS[i][0],'🎉','⭐','💖']);$('.gifts',sh).style.pointerEvents='none';await say(WISH_OK(GIFTS[i][1]));sh.remove();if(cur&&cur[0]==='home')go('home',null,1);res()});
  $('#skip',sh).onclick=()=>{stop();sh.remove();res()};sh.onclick=e=>{if(e.target===sh){stop();sh.remove();res()}};
  setTimeout(()=>say(WISH_Q(),false),200)})}
let lastRem=0;async function wishGate(){const w=wishToday();if(!w)await askWish();else if(Date.now()-lastRem>8*60e3){lastRem=Date.now();toast(w[0],WISH_REM(w[1]));await say(WISH_REM(w[1]))}}

/* ================= poem ================= */
const songPic=g=>{const f=g.img?(g.img.startsWith('an_')?`img/${g.img}.webp`:`img/book/pg/${g.img}.webp`):'';return f?`<img class=sgp src="${f}" alt="" onerror="this.outerHTML=boy('read','height:190px')">`:boy('read','height:190px')};
SCR.poem=(v,a)=>{if(!a||a.i==null){v.innerHTML=`<h2 class=t>الأناشيد</h2><div class=songs>${SONGS.map((g,i)=>`<button class=sgc style="--c:${['#ff8a1f','#ff4f9a','#2f8bff','#22b573','#7440ff','#12bfae'][i%6]}"><span class=n>${ic('music')}</span><b>${esc(g.t)}</b><small>صفحة ${AR(g.pg)}</small>${ic('play')}</button>`).join('')}</div>`;
    bind(v,'.sgc',(e,i)=>{sq(e);go('poem',{i})});return}
  const g=SONGS[a.i],X=g.x;let echo=0;
  v.innerHTML=`<h2 class=t>${esc(g.t)}</h2><div class=sgtop>${songPic(g)}</div>
  <div class="txt song">${X.map((l,k)=>`<div class="ltx" data-k=${k}>${words(l).map(w=>`<button class=w>${esc(w)}</button>`).join('')}</div>`).join('')}</div>
  <div class=row id=sgr></div><div class=row><button class="btn b-b sm" id=rep>${ic('mic')} ردّد ويّاي</button><button class="btn b-w sm" id=sn>النشيد الجاي</button></div>`;
  const rows=$$('.ltx',v),nxt=()=>go('poem',{i:(a.i+1)%SONGS.length},1);
  const one=async k=>{rows.forEach((r,j)=>r.classList.toggle('cur',j===k));rows[k].scrollIntoView({block:'nearest',behavior:'smooth'});const t=tok;await sayLine(rows[k],X[k]);if(echo&&t===tok){await say('هسه دورك',false);if(t!==tok)return;rows[k].classList.add('mine');await waitT(3400,t);rows[k].classList.remove('mine')}rows[k].classList.remove('cur')};
  const P=autoPlay($('#sgr'),X.length,one,{gap:200,done:()=>{SFX.ok();confetti(innerWidth/2,innerHeight/2,30,['🎵','🎶','⭐','💖']);addXP(10);mood('yay');const t=tok;setTimeout(()=>{if(t===tok&&document.contains(rows[0]))nxt()},3200)}});
  rows.forEach((r,k)=>{r.onclick=e=>{if(e.target.closest('.w'))return;stop();rows.forEach(x=>x.classList.remove('cur'));P.at(k);sayLine(r,X[k])};$$('.w',r).forEach((x,j)=>x.onclick=()=>{stop();P.at(k);sayW(wkey(words(X[k])[j]))})});
  $('#rep').onclick=e=>{echo=echo?0:1;e.currentTarget.classList.toggle('b-g',!!echo);P.run(0)};$('#sn').onclick=nxt;
  const st=tok;setTimeout(()=>{if(st===tok&&document.contains(rows[0]))P.run(0)},350)};

/* ================= letters ================= */
SCR.letters=(v,a)=>{v.innerHTML=`${botSay(a&&a.pick?'أي حرف انطوك اليوم؟ دوّس عليه':'أي حرف نتعلم اليوم؟')}<div class=lgrid>${LET.map((l,i)=>{const s=S.L[l[0]],f=s?s.f:[0,0,0,0],dn=f.every(Boolean);return`<button class="lt ${CL(i)}" style="animation-delay:${i*.02}s">${dn?'<span class=crown>👑</span>':''}${l[0]}<small>${l[1]}</small><span class=dots>${f.map(x=>`<i class=${x?'y':''}></i>`).join('')}</span></button>`}).join('')}</div>
  <div class=tip>🟡 النقاط الصفرة تبيّن كم شكل كتبت من كل حرف · 👑 يعني كتبته كله</div>`;
  bind(v,'.lt',(e,i)=>{sq(e);go('letter',LT[i])});say(a&&a.pick?'أي حرف انطوك اليوم؟ دوّس عليه':'أي حرف نتعلم اليوم؟')};
SCR.letter=(v,c)=>{const L=letObj(c),fm=forms(c),st=Lst(c);if(!st.seen){st.seen=1;save()}const ex=[null,L[2],L[3],L[4]];
  v.innerHTML=`<div class=bigL><span>${c}</span></div><h2 class=t style="margin-top:0">حرف ${L[1]}</h2>
  <div class=row id=lap></div><div class=har>${HAR(c).map(s=>`<button>${s}</button>`).join('')}</div>
  <div class=forms>${fm.map((f,p)=>{const w=ex[p];return`<button class="fcard ${CL(p+2)}" style="animation-delay:${p*.08}s"><small>${POSS[p]} ${st.f[p]?'✅':''}</small><span class=g>${f}</span>${w?`<span class=w><span>${w[1]}</span><span>${hl(w[0],idxIn(w[0],c,p))}</span></span>`:'<span class=w>🔤 وحده</span>'}</button>`}).join('')}</div>
  ${NJ.has(c)?`<div class=tip>💡 حرف ${L[1]} ما يتصل باللي بعده، فشكله بأول الكلمة نفس شكله وحده</div>`:''}
  <div class=row><button class="btn b-p" id=wr>✏️ نكتبه</button><button class="btn b-g" id=qz>🎯 اختبرني</button>${lessonOf(c)?`<button class="btn b-o" id=bk>📖 درسه بالكتاب</button>`:''}</div>
  <div class=row><button class="btn sm b-w" id=pv>➡️ الحرف السابق</button><button class="btn sm b-w" id=nx>الحرف التالي ⬅️</button></div>`;
  $('.bigL',v).onclick=e=>{stop();sq(e.currentTarget);confetti(e.currentTarget,0,12);say('حرف '+L[1])};
  const hb=$$('.har button',v),fb=$$('.fcard',v),off=()=>[...hb,...fb].forEach(x=>x.classList.remove('on')),fsay=p=>{const w=ex[p];return say(w?`حرف ${L[1]} ${POSN[p]}، مثل ${w[0]}`:`حرف ${L[1]} وحده`)};
  const A=autoPlay($('#lap'),10,async k=>{off();const e=k<6?hb[k]:fb[k-6];e.classList.add('on');sq(e);if(k>5)e.scrollIntoView({block:'nearest',behavior:'smooth'});await(k<6?say(HAR(c)[k]):fsay(k-6));e.classList.remove('on')},{gap:180});
  bind(v,'.har button',(e,k)=>{stop();off();A.at(k);sq(e);say(HAR(c)[k])});
  bind(v,'.fcard',(e,p)=>{stop();off();A.at(6+p);sq(e);confetti(e,0,8);fsay(p)});
  const nf=st.f.findIndex(x=>!x);$('#wr').onclick=()=>go('trace',{c,p:nf<0?0:nf});
  $('#qz').onclick=()=>go('game',{id:'mix',letter:c});if($('#bk'))$('#bk').onclick=()=>go('lesson',{id:lessonOf(c).id});
  const ix=LT.indexOf(c);$('#pv').onclick=()=>go('letter',LT[(ix+27)%28],1);$('#nx').onclick=()=>go('letter',LT[(ix+1)%28],1);
  const st0=tok;setTimeout(async()=>{if(st0!==tok||!document.contains(hb[0]))return;const t=tok;await say('هذا حرف '+L[1]);if(t===tok&&document.contains(hb[0]))A.run(0)},300)};

/* ================= writing ================= */
SCR.write=(v,a)=>{const tab=(a&&a.tab)||'l';
  v.innerHTML=`${botSay('أي حرف نكتب؟')}
  <div class=tabs><button class="${tab==='l'?'on':''}" data-t=l>🔤 الحروف</button><button class="${tab==='n'?'on':''}" data-t=n>🔢 الأرقام</button></div>
  <div class=row><button class="btn b-o" id=rand>🎲 حرف عشوائي</button><button class="btn b-b" id=test>📝 اختبار الكتابة</button></div>
  ${tab==='l'?`<div class=lgrid>${LET.map((l,i)=>{const f=(S.L[l[0]]||{f:[0,0,0,0]}).f;return`<button class="lt ${CL(i)}" style="animation-delay:${i*.02}s">${f.every(Boolean)?'<span class=crown>👑</span>':''}${l[0]}<small>${f.filter(Boolean).length} من 4</small><span class=dots>${f.map(x=>`<i class=${x?'y':''}></i>`).join('')}</span></button>`}).join('')}</div>`
  :`<div class=lgrid>${[...'١٢٣٤٥٦٧٨٩٠'].map((d,i)=>`<button class="lt ${CL(i)}">${S.nums[d]?'<span class=crown>👑</span>':''}${d}<small>${DN[DG.indexOf(d)]}</small></button>`).join('')}</div>`}`;
  bind(v,'.tabs button',e=>go('write',{tab:e.dataset.t},1));
  bind(v,'.lt',(e,i)=>{sq(e);tab==='l'?go('trace',{c:LT[i],p:Math.max(0,(S.L[LT[i]]||{f:[0]}).f.findIndex(x=>!x))}):go('trace',{num:'١٢٣٤٥٦٧٨٩٠'[i]})});
  $('#rand').onclick=()=>go('trace',{c:pickOne(LT),p:rnd(4),rand:1});
  $('#test').onclick=async()=>{await wishGate();go('trace',{test:{n:0,mis:0,q:shuf(LT).slice(0,10).map(c=>[c,rnd(4)])}})};
  say('أي حرف نكتب؟')};
/* Writing check: the letter's centre line is cut into points. A stroke that passes near a point counts it.
   Passed = the whole line was followed once and every dot was put. Amount of ink does not matter. */
function thin(m,w,h){const P=(x,y)=>m[y*w+x];let ch=true;while(ch){ch=false;for(let s=0;s<2;s++){const del=[];for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){if(!P(x,y))continue;
    const a=[P(x,y-1),P(x+1,y-1),P(x+1,y),P(x+1,y+1),P(x,y+1),P(x-1,y+1),P(x-1,y),P(x-1,y-1)];let n=0,t=0;for(let i=0;i<8;i++){n+=a[i];if(!a[i]&&a[(i+1)%8])t++}
    if(n<2||n>6||t!==1)continue;if(s===0?(a[0]&a[2]&a[4])||(a[2]&a[4]&a[6]):(a[0]&a[2]&a[6])||(a[0]&a[4]&a[6]))continue;del.push(y*w+x)}
  if(del.length){ch=true;del.forEach(i=>m[i]=0)}}}return m}
function glyphPath(data,W,H){const Q=3,w=W/Q|0,h=H/Q|0,m=new Uint8Array(w*h);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)m[y*w+x]=data[((y*Q+1)*W+x*Q+1)*4+3]>110?1:0;
  const lab=new Int16Array(w*h),parts=[];for(let i=0;i<m.length;i++)if(m[i]&&!lab[i]){const id=parts.length+1,st=[i],px=[];lab[i]=id;while(st.length){const c=st.pop();px.push(c);for(const d of [1,-1,w,-w,w+1,w-1,-w+1,-w-1]){const n=c+d;if(m[n]&&!lab[n]){lab[n]=id;st.push(n)}}}parts.push(px)}
  if(!parts.length)return[];const big=Math.max(...parts.map(p=>p.length));const sk=thin(m.slice(),w,h);
  return parts.filter(p=>p.length>6).map(px=>{const xs=px.map(i=>i%w),ys=px.map(i=>i/w|0),bw=Math.max(...xs)-Math.min(...xs)+1,bh=Math.max(...ys)-Math.min(...ys)+1,cx=xs.reduce((a,b)=>a+b)/px.length,cy=ys.reduce((a,b)=>a+b)/px.length;
    const dot=px.length<big*.3&&Math.max(bw,bh)<Math.min(bw,bh)*1.5&&px.length>bw*bh*.45;
    const line=px.filter(i=>sk[i]);const wide=line.length?px.length/line.length*Q:bw*Q;
    return{dot,wide,r:dot?Math.max(bw,bh)*Q/2:0,pts:(dot||!line.length?[[cx*Q+1,cy*Q+1]]:line.map(i=>[(i%w)*Q+1,(i/w|0)*Q+1])).map(p=>({x:p[0],y:p[1],hit:0}))}})}
function Tracer(host,glyph,onWin,onProg){
  const W=420,H=350,dpr=Math.min(devicePixelRatio||1,2);host.innerHTML='<canvas></canvas><canvas></canvas><canvas></canvas>';
  const [cg,cu,cf]=$$('canvas',host);[cg,cu,cf].forEach(c=>{c.width=W*dpr;c.height=H*dpr;c.getContext('2d').setTransform(dpr,0,0,dpr,0,0)});
  const g=cg.getContext('2d'),u=cu.getContext('2d'),fx=cf.getContext('2d');
  const off=(()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c.getContext('2d',{willReadFrequently:true})})();
  let FONT,X=W/2,Y=H/2,help=2,won=false,PARTS=[],near=null,tot=0,far=0,INK=26;
  function fit(){let fs=240;const fam="'Vazirmatn',Tahoma,sans-serif";off.font=`800 ${fs}px ${fam}`;off.direction='rtl';off.textAlign='center';const m=off.measureText(glyph);const w=(m.actualBoundingBoxLeft+m.actualBoundingBoxRight)||m.width,hh=((m.actualBoundingBoxAscent||fs*.7)+(m.actualBoundingBoxDescent||fs*.2));const s=Math.min(W*.8/w,H*.78/hh,1.5);fs=Math.round(fs*s);FONT=`800 ${fs}px ${fam}`;off.font=FONT;const m2=off.measureText(glyph);const asc=m2.actualBoundingBoxAscent||fs*.6,des=m2.actualBoundingBoxDescent||fs*.2;Y=H/2+(asc-des)/2;const l=m2.actualBoundingBoxLeft||0,r=m2.actualBoundingBoxRight||0;X=W/2+(l-r)/2}
  function txt(c,mode,lw){c.font=FONT;c.direction='rtl';c.textAlign='center';c.textBaseline='alphabetic';if(mode==='f')c.fillText(glyph,X,Y);else{c.lineWidth=lw;c.lineJoin='round';c.strokeText(glyph,X,Y)}}
  function build(){fit();g.clearRect(0,0,W,H);g.save();const tc=document.createElement('canvas');tc.width=W;tc.height=H;const t2=tc.getContext('2d');t2.fillStyle=t2.strokeStyle='#fff';txt(t2,'f');txt(t2,'s',2);g.globalAlpha=help===2?.22:.08;g.drawImage(tc,0,0,W,H);t2.clearRect(0,0,W,H);t2.setLineDash([12,9]);txt(t2,'s',6);t2.globalCompositeOperation='destination-out';t2.setLineDash([]);txt(t2,'f');txt(t2,'s',2);
    g.globalAlpha=help===2?1:.4;g.drawImage(tc,0,0,W,H);g.restore();
    off.clearRect(0,0,W,H);off.fillStyle=off.strokeStyle='#000';txt(off,'f');PARTS=glyphPath(off.getImageData(0,0,W,H).data,W,H);
    const body=PARTS.filter(p=>!p.dot);INK=Math.max(22,Math.min(44,body.length?body[0].wide*.8:30));
    txt(off,'s',70);near=off.getImageData(0,0,W,H).data;off.clearRect(0,0,W,H);tot=far=0}
  build();if(document.fonts&&document.fonts.load)document.fonts.load(`800 100px 'Vazirmatn'`,glyph).then(()=>{if(!tot)build()},()=>{});
  const COLS=['#ffd23f','#ff8fc7','#7fd3ff','#9be15d','#ffb347'];let ci=rnd(5);
  let dn=false,lx,ly,parts=[];
  const pt=e=>{const r=cu.getBoundingClientRect();return[(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]};
  const mark=(x,y)=>{for(const p of PARTS){const R=p.dot?Math.max(26,p.r+10):Math.max(22,Math.min(34,p.wide*.6));for(const q of p.pts)if(!q.hit&&(q.x-x)**2+(q.y-y)**2<R*R)q.hit=1}};
  function seg(x,y){u.strokeStyle=COLS[ci];u.lineWidth=INK;u.lineCap=u.lineJoin='round';u.beginPath();u.moveTo(lx,ly);u.lineTo(x,y);u.stroke();
    const d=Math.hypot(x-lx,y-ly),n=Math.max(1,Math.ceil(d/6));for(let i=1;i<=n;i++){const a=lx+(x-lx)*i/n,b=ly+(y-ly)*i/n;mark(a,b);tot+=d/n;const k=((b|0)*W+(a|0))*4+3;if(!(near[k]>60))far+=d/n}
    lx=x;ly=y;if(Math.random()<.5)parts.push({x,y,vx:Math.random()*4-2,vy:Math.random()*4-3,l:28,c:COLS[rnd(5)]})}
  cu.onpointerdown=e=>{if(won)return;e.preventDefault();dn=true;try{cu.setPointerCapture(e.pointerId)}catch(_){}[lx,ly]=pt(e);seg(lx+.1,ly)};
  cu.onpointermove=e=>{if(!dn)return;const c=e.getCoalescedEvents?e.getCoalescedEvents():[];(c.length?c:[e]).forEach(v=>seg(...pt(v)));tell()};
  cu.onpointerup=cu.onpointercancel=()=>{if(!dn)return;dn=false;ci=(ci+1)%5;check()};
  const done=p=>p.pts.filter(q=>q.hit).length/p.pts.length,okp=p=>p.dot?done(p)===1:done(p)>=.92;
  const cover=()=>{let a=0,b=0;PARTS.forEach(p=>{const w=p.dot?14:p.pts.length;a+=done(p)*w;b+=w});return b?a/b:0};
  function tell(f){onProg&&onProg(won?1:Math.min(.99,cover()),tot?far/tot:0,f)}
  function check(){if(won)return;const out=tot?far/tot:0;if(tot>160&&out>.45)return tell('out');
    if(PARTS.length&&PARTS.every(okp)){won=true;u.save();u.clearRect(0,0,W,H);u.fillStyle=COLS[ci];txt(u,'f');u.restore();tell();onWin()}else tell()}
  /* when the line is finished but a dot is missing, the dot blinks */
  let raf;(function anim(){fx.clearRect(0,0,W,H);parts=parts.filter(p=>p.l-->0);for(const p of parts){p.x+=p.vx;p.y+=p.vy;fx.globalAlpha=p.l/28;fx.fillStyle=p.c;fx.font='16px sans-serif';fx.fillText('★',p.x,p.y)}
    if(!won&&!dn&&tot&&PARTS.some(p=>!p.dot)&&PARTS.filter(p=>!p.dot).every(okp)){const k=.5+.5*Math.sin(performance.now()/160);fx.globalAlpha=.4+.6*k;fx.strokeStyle='#ffd23f';fx.lineWidth=6;PARTS.filter(p=>p.dot&&!okp(p)).forEach(p=>{fx.beginPath();fx.arc(p.pts[0].x,p.pts[0].y,p.r+8+6*k,0,7);fx.stroke()})}
    fx.globalAlpha=1;raf=requestAnimationFrame(anim)})();LEAVE.push(()=>cancelAnimationFrame(raf));
  return{parts:()=>PARTS,clear(){u.clearRect(0,0,W,H);PARTS.forEach(p=>p.pts.forEach(q=>q.hit=0));tot=far=0;won=false;onProg&&onProg(0,0)},toggle(){help=help===2?1:2;const keep=PARTS,t=tot,f=far;build();if(t){PARTS=keep;tot=t;far=f}return help}}}
const traceInstr=(c,p)=>{const L=letObj(c);return p===0?`هسه نكتب حرف ${L[1]} وحده`:`هسه نكتب حرف ${L[1]} ${POSN[p]}، مثل كلمة ${[null,L[2],L[3],L[4]][p][0]}`};
SCR.trace=(v,a)=>{let c,p,glyph,w=null,instr,isNum=!!a.num,test=a.test;
  if(test){[c,p]=test.q[test.n]}else{c=a.c;p=a.p||0}
  if(isNum){glyph=a.num;instr='هسه نكتب الرقم '+DN[DG.indexOf(glyph)]}else{const L=letObj(c);glyph=forms(c)[p];w=[null,L[2],L[3],L[4]][p];instr=traceInstr(c,p)}
  const st=isNum?null:Lst(c);
  v.innerHTML=`${test?`<div class=ghead><div class=prog>${test.q.map((_,k)=>`<i class="${k<test.n?'d':k===test.n?'c':''}"></i>`).join('')}</div></div>`:''}
  ${!isNum&&!test?`<div class=steps>${POSS.map((s,k)=>`<span class="${k===p?'cur':st.f[k]?'ok':''}" data-k=${k}>${st.f[k]?'✅ ':''}${s}</span>`).join('')}</div>`:''}
  <div class="card example">${w?`<span class=em>${w[1]}</span><span>${hl(w[0],idxIn(w[0],c,p))}</span><span style="opacity:.4">←</span>`:''}<b style="font-size:44px;color:var(--pnk)">${glyph}</b></div>
  <div style="text-align:center;font-size:18px;margin-bottom:8px" class="live onsky">${esc(instr)}</div>
  <div class=board id=bd></div>
  <div class=meter><span>🖍️</span><div class=bar><i id=mt style="width:0"></i></div><b id=mp>0%</b></div>
  <div class=row><button class="btn b-r" id=cl>🧽 امسح</button><button class="btn b-b" id=sy>🔊 اسمع</button><button class="btn b-w" id=hp>💡 مساعدة</button>${!test?'<button class="btn b-g" id=nx>التالي ⬅️</button>':''}</div>`;
  const bd=$('#bd');let warned=0;
  const tr=window.__tr=Tracer(bd,glyph,async()=>{bd.classList.add('win');SFX.ok();confetti(bd,0,30);
      if(isNum){S.nums[glyph]=1}else{st.f[p]=1;progress('w')}
      addXP(10,bd);addStars(1,bd);checkBadges();const allDone=!isNum&&st.f.every(Boolean);
      await say(pr());
      if(test){test.n++;if(test.n>=test.q.length)return finish(v,'wtest',test.mis,null);return go('trace',{test},1)}
      if(allDone&&!a.rand&&p===3){toast('👑',`كتبت حرف ${letObj(c)[1]} بكل أشكاله!`);confetti(innerWidth/2,innerHeight/2,50);await say(`واو! كتبنا حرف ${letObj(c)[1]} بكل أشكاله`)}
      await sleep(300);nextStep()},
    (cov,out,flag)=>{$('#mt').style.width=Math.round(cov*100)+'%';$('#mp').textContent=Math.round(cov*100)+'%';if(flag==='out'&&!warned){warned=1;SFX.bad();shake(bd);if(test)test.mis++;say(G2('ديربالك، اكتب فوق الخط المنقّط','ديربالج، اكتبي فوق الخط المنقّط'));setTimeout(()=>{tr.clear();warned=0},1200)}});
  function nextStep(){if(isNum){const s='١٢٣٤٥٦٧٨٩٠',k=s.indexOf(glyph);return go('trace',{num:s[(k+1)%10]},1)}if(a.rand)return go('trace',{c:pickOne(LT),p:rnd(4),rand:1},1);if(p<3)return go('trace',{c,p:p+1},1);go('trace',{c:LT[(LT.indexOf(c)+1)%28],p:0},1)}
  $('#cl').onclick=()=>tr.clear();$('#sy').onclick=()=>say(instr);$('#hp').onclick=e=>{const h=tr.toggle();e.currentTarget.textContent=h===2?'💡 مساعدة':'💡 بدون مساعدة'};
  if($('#nx'))$('#nx').onclick=nextStep;bind(v,'.steps span',e=>go('trace',{c,p:+e.dataset.k},1));
  setTimeout(()=>say(instr),300)};

/* ================= games ================= */
const G={
 letter:{t:'وين الحرف؟',e:'🔤',mk(o){const i=o&&o.letter?LT.indexOf(o.letter):rnd(28),s=new Set([i]);while(s.size<4)s.add(rnd(28));const a=shuf([...s]);return{q:`وين حرف ${NM[i]}؟`,vis:ic('eye'),big:1,opts:a.map(x=>({h:LT[x],ok:x===i,say:'حرف '+NM[x]}))}}},
 first:{t:'أول صوت',e:'🖼️',mk(oo){const pool=oo&&oo.letter?ALLW.filter(w=>BASE(w[0][0])===oo.letter):ALLW;const t=pickOne(pool.length?pool:ALLW),l=BASE(t[0][0]);const o=[t];let g=0;while(o.length<3&&g++<200){const x=pickOne(ALLW);if(BASE(x[0][0])!==l&&!o.includes(x))o.push(x)}const n=NM[LT.indexOf(l)];return{q:`أي صورة تبدأ بحرف ${n}؟`,vis:`<span class=neon>${l}</span>`,big:1,c3:1,opts:shuf(o).map(x=>({h:x[1],ok:x===t,say:x[0]}))}}},
 pos:{t:'مكان الحرف',e:'🧩',mk(o){const L=o.letter?letObj(o.letter):pickOne(LET),p=o.p||1+rnd(3),w=L[1+p][0],em=L[1+p][1],i=idxIn(w,L[0],p),ch=w[i],right=formAt(w,i);const fs=[...new Set([ch,ch+(NJ.has(ch)?'':'ـ'),'ـ'+ch+(NJ.has(ch)?'':'ـ'),'ـ'+ch])];
   return{q:`أي شكل لحرف ${L[1]} يناسب كلمة ${w}؟`,vis:`<div>${em}</div><div style="font-size:60px">${gapW(w,i)}</div>`,big:1,opts:shuf(fs).map(f=>({h:f,ok:f===right})),after:el=>{$('.vis',el).innerHTML=`<div>${em}</div><div class=word-done>${hl(w,i)}</div>`},afterSay:w}}},
 miss:{t:'الحرف الناقص',e:'❓',mk(o){let w,i;const L=o&&o.letter,pool=L?ALLW.filter(x=>[...x[0]].some(c=>BASE(c)===L)):ALLW;for(let g=0;g<50;g++){w=(o&&o.w)||pickOne(pool.length?pool:ALLW);if(L){const ix=[...w[0]].map((c,j)=>BASE(c)===L?j:-1).filter(j=>j>=0);if(ix.length){i=pickOne(ix);break}}i=rnd(w[0].length);if(!L&&LT.includes(BASE(w[0][i])))break}const ans=BASE(w[0][i]),s=new Set([ans]);while(s.size<4)s.add(pickOne(LT));return{q:`شنو الحرف الناقص من كلمة ${w[0]}؟`,vis:`<div>${w[1]}</div><div style="font-size:60px">${gapW(w[0],i)}</div>`,big:1,opts:shuf([...s]).map(x=>({h:x,ok:x===ans,say:'حرف '+NM[LT.indexOf(x)]})),after:el=>{$('.vis',el).innerHTML=`<div>${w[1]}</div><div class=word-done>${hl(w[0],i)}</div>`},afterSay:w[0]}}},
 read:{t:'اقرا واختار',e:'📖',mk(){const t=pickOne(ALLW),o=new Set([t]);while(o.size<3)o.add(pickOne(ALLW));return{q:'شنو صورة هاي الكلمة؟',vis:`<span class=neon style="font-size:74px">${t[0]}</span>`,big:1,c3:1,opts:shuf([...o]).map(x=>({h:x[1],ok:x===t,say:x[0]}))}}},
 hear:{t:'اسمع واختار',e:'🎧',mk(){const t=pickOne(ALLW),o=new Set([t]);while(o.size<4)o.add(pickOne(ALLW));return{q:t[0],txt:'🔊 اسمع الكلمة واختار صورتها',vis:ic('headphones'),big:1,opts:shuf([...o]).map(x=>({h:x[1],ok:x===t}))}}},
 madd:{t:'صوت المد',e:'🎶',mk(){const l=pickOne([['ا','الألف'],['و','الواو'],['ي','الياء']]),ok=MW.filter(x=>x.includes(l[0])),no=MW.filter(x=>!x.includes(l[0])),c=pickOne(ok),o=new Set([c]);while(o.size<4)o.add(pickOne(no));return{q:`أي كلمة بيها صوت المد ${l[1]}؟`,vis:`<span class=neon>${l[0]}</span>`,opts:shuf([...o]).map(x=>({h:x,ok:x===c,say:x}))}}},
 haraka:{t:'الحركات',e:'🎵',mk(){const c=pickOne(['ب','م','د','ف','ت','س','ل','ن','ر','ك']),grp=rnd(2)?[c+'َ',c+'ُ',c+'ِ']:[c+'ا',c+'و',c+'ي'],t=pickOne(grp);return{q:t,txt:'🔊 اسمع المقطع واختاره',vis:ic('headphones'),big:1,c3:1,opts:shuf(grp).map(x=>({h:x,ok:x===t,say:x}))}}},
 count:{t:'عدّ واختار',e:'🔢',mk(){const n=1+rnd(9),e=pickOne(['🍎','⭐','🐟','🎈','🌹','🐥','🍩','🦋']),s=new Set([n]);while(s.size<4)s.add(1+rnd(9));return{q:'كم صورة أكو هنا؟',vis:`<div style="font-size:42px;line-height:1.4">${e.repeat(n)}</div>`,big:1,opts:shuf([...s]).map(x=>({h:DG[x],ok:x===n,say:DN[x]}))}}},
 mix:{t:'تمرين الحرف',e:'🎯',hide:1},
 next:{t:'قبل وبعد',e:'➕',mk(){const n=1+rnd(8),af=rnd(2)===0,r=af?n+1:n-1;if(r<1)return this.mk();const s=new Set([r]);while(s.size<4)s.add(1+rnd(9));return{q:`شنو الرقم اللي ${af?'بعد':'قبل'} ${DN[n]}؟`,vis:`<span class=neon>${DG[n]}</span>`,big:1,opts:shuf([...s]).map(x=>({h:DG[x],ok:x===r,say:DN[x]}))}}},
 build:{t:'ركّب الكلمة',e:'🧱',custom:1},memory:{t:'لعبة الذاكرة',e:'🃏',custom:1},bubbles:{t:'فقاعات الحروف',e:'🎈',custom:1},hunt:{t:'صيد الصور',e:'🔍',custom:1},odd:{t:'المختلف والأطول',e:'👁️',custom:1},wtest:{t:'اختبار الكتابة',e:'📝',custom:1,hide:1}};
const LGAMES=['letter','first','pos','miss','bubbles'];
const GICON={"letter": "search", "first": "letters", "pos": "puzzle", "miss": "question", "read": "target", "hear": "headphones", "madd": "wave", "haraka": "music", "count": "num", "next": "plus", "build": "bulb", "memory": "cards", "bubbles": "bubbles", "hunt": "image", "odd": "eye"};
SCR.games=v=>{v.innerHTML=`${botSay('أي لعبة نلعب؟')}<div class=gcards>${Object.entries(G).filter(g=>!g[1].hide).map(([k,g],i)=>{const b=S.games[k]||0;return`<button class="gcard ${CL(i)}" data-k=${k} style="animation-delay:${i*.04}s"><span class=e>${ic(GICON[k]||'game')}</span><b>${g.t}</b><span class=st>${stars3(b)}</span></button>`}).join('')}</div>`;
  bind(v,'.gcard',e=>{sq(e);const k=e.dataset.k;LGAMES.includes(k)?go('gpick',{id:k}):go('game',{id:k})});say('أي لعبة نلعب؟')};
SCR.gpick=(v,o)=>{const g=G[o.id];const BC=['#ff5da2','#4cc9f0','#6bcb77','#ff8e3c','#8e6cf0','#ffd93d','#ff595e','#2ec4b6'];
  v.innerHTML=`<h2 class=t>${g.t}</h2><div class=row><button class="btn b-y" id=allL>كل الحروف</button></div>
  <div class=balls>${LET.map((l,i)=>{const b=S.games[o.id+':'+l[0]]||0;return`<button class=bal style="animation-delay:${i*.02}s"><div style="--c:${BC[i%8]}">${l[0]}</div>${b?`<em>${'⭐'.repeat(b)}</em>`:''}</button>`}).join('')}</div>`;
  bind(v,'.bal',(e,i)=>{e.classList.add('pop');SFX.pop();confetti(e,0,10,['🎈','⭐','✨']);say('حرف '+NM[i],false);setTimeout(()=>go('game',{id:o.id,letter:LT[i]}),420)});
  $('#allL').onclick=()=>go('game',{id:o.id});
  say('اختار الحرف اللي تريد تتدرّب عليه')};
SCR.game=async(v,o)=>{v.innerHTML=`<div class=wait>${boy('wave','height:min(42vh,320px)')}</div>`;await wishGate();if(!cur||cur[1]!==o)return;
  if(o.id==='build')return gBuild(v,o);if(o.id==='memory')return gMem(v,o);if(o.id==='bubbles')return gBub(v,o);if(o.id==='hunt')return gHunt(v,o);if(o.id==='odd')return gOdd(v,o);runMC(v,o.id,o)};
function head(n,c,combo){return`<div class=ghead><div class=prog>${[...Array(n)].map((_,k)=>`<i class="${k<c?'d':k===c?'c':''}"></i>`).join('')}</div><span class="combo ${combo>=3?'hot':''}">${ic('flame')} ${combo}</span><button class=hb id=rq>${ic('speaker')}</button></div>`}
/* every question that exists for one letter, by kind. A drill mixes the kinds and does not repeat a question */
function letterQs(c){const L=letObj(c),n=L[1],out=[],opt=(t,k,ok=x=>true)=>{const o=[t];let g=0;while(o.length<k&&g++<300){const x=pickOne(ALLW);if(!o.some(y=>y[0]===x[0]||y[1]===x[1])&&ok(x))o.push(x)}return shuf(o)},P=(kind,key,mk)=>out.push({kind,key:kind+':'+key,mk});
  const near=()=>{const G=['بتثني','جحخ','دذرز','سشصض','طظكل','عغفق','هموا'].find(x=>x.includes(c))||'',o=shuf([...G].filter(x=>x!==c)).slice(0,2);while(o.length<3){const x=pickOne(LT);if(x!==c&&!o.includes(x))o.push(x)}return shuf([c,...o])};
  P('letter',1,()=>({q:`وين حرف ${n}؟`,vis:ic('eye'),big:1,opts:near().map(x=>({h:x,ok:x===c,say:'حرف '+letObj(x)[1]}))}));
  ALLW.filter(w=>BASE(w[0][0])===c).forEach(t=>P('first',t[0],()=>({q:`أي صورة تبدأ بحرف ${n}؟`,vis:`<span class=neon>${c}</span>`,big:1,c3:1,opts:opt(t,3,x=>BASE(x[0][0])!==c).map(x=>({h:x[1],ok:x===t,say:x[0]}))})));
  for(let p=1;p<4;p++)P('pos',p,()=>G.pos.mk({letter:c,p}));
  const has1=ALLW.filter(x=>[...x[0]].some(y=>BASE(y)===c));
  has1.forEach(w=>{P('miss',w[0],()=>G.miss.mk({letter:c,w}));P('read',w[0],()=>({q:'شنو صورة هاي الكلمة؟',vis:`<span class=neon style="font-size:74px">${w[0]}</span>`,big:1,c3:1,opts:opt(w,3).map(x=>({h:x[1],ok:x===w,say:x[0]}))}));P('hear',w[0],()=>({q:w[0],txt:'اسمع الكلمة واختار صورتها',vis:ic('headphones'),big:1,opts:opt(w,4).map(x=>({h:x[1],ok:x===w}))}))});
  const H=HAR(c);H.forEach((h,k)=>P('haraka',k,()=>({q:h,txt:'اسمع المقطع واختاره',vis:ic('headphones'),big:1,opts:shuf([h,...shuf(H.filter(x=>x!==h)).slice(0,3)]).map(x=>({h:x,ok:x===h,say:x}))})));
  return out}
function letterDeck(c,id,N){S.rk=S.rk||{};let used=S.rk[c]=S.rk[c]||[];const all=letterQs(c);if(all.length-used.length<N)used=S.rk[c]=used.slice(-Math.max(4,Math.min(N,all.length-N)));
  const free=all.filter(q=>!used.includes(q.key)),by={};shuf(free).forEach(q=>(by[q.kind]=by[q.kind]||[]).push(q));const out=[];let last='';
  while(out.length<N){let ks=Object.keys(by).filter(k=>by[k].length&&k!==last);if(!ks.length)ks=Object.keys(by).filter(k=>by[k].length);if(!ks.length)break;
    const k=by[id]&&by[id].length&&last!==id&&out.length%2===0?id:ks.sort((a,b)=>out.filter(q=>q.kind===a).length-out.filter(q=>q.kind===b).length)[0];out.push(by[k].shift());last=k}
  return out}
const qKey=d=>d.q+'|'+d.opts.filter(x=>x.ok).map(x=>x.h).join('')+'|'+(d.afterSay||'')+'|'+(/neon/.test(d.vis||'')?d.vis:'');
function runMC(v,id,o){const g=G[id],N=8;
  /* the place in the drill is kept with the screen: coming back after a wrong touch goes on from the same question */
  const m=o._m=o._m||{r:0,mis:0,combo:0,qs:[]};if(o.letter&&!m.deck)m.deck=letterDeck(o.letter,id,N);
  const get=()=>{if(m.qs[m.r])return m.qs[m.r];let d;if(m.deck&&m.deck[m.r]){const q=m.deck[m.r];S.rk[o.letter].push(q.key);save();d=q.mk()}else{const R1=RQ['g'+id]=RQ['g'+id]||[];for(let k=0;k<60;k++){d=g.mk(o);if(!R1.includes(qKey(d)))break}R1.push(qKey(d));if(R1.length>24)R1.shift()}return m.qs[m.r]=d};
  const round=()=>{const d=get();let lock=false,bad=0;
    v.innerHTML=`${head(N,m.r,m.combo)}<div class=gplay><div class="card qbox"><div class="q live">${esc(d.txt||d.q)}</div><div class=vis>${d.vis||''}</div></div><div class="opts ${d.c3?'c3':''}">${d.opts.map((x,k)=>`<button class="opt ${d.big?'big':''}" style="animation-delay:${k*.06}s">${x.h}</button>`).join('')}</div></div>`;
    $('#rq').onclick=()=>{stop();say(d.q,false)};const next=()=>{m.r++;if(m.r>=N){const mis=m.mis;delete o._m;finish(v,id,mis,o)}else round()};
    bind(v,'.opt',async(e,k)=>{if(lock||e.classList.contains('wrong'))return;const x=d.opts[k];stop();const t=tok;
      if(x.ok){lock=true;e.classList.remove('hint');e.classList.add('right');SFX.ok();confetti(e,0,16);if(!bad)m.combo++;addXP(5+Math.min(m.combo,5),e);if(d.after)d.after(v);
        if(x.say&&!d.afterSay)await say(x.say,false);if(d.afterSay&&t===tok)await say(d.afterSay,false);if(t===tok)await say(m.combo>=3&&m.combo%3===0?'نار نار! كمّلها!':pr(),false);if(document.contains(e))next()}
      else{e.classList.add('wrong');SFX.bad();m.mis++;bad++;m.combo=0;$('.combo',v).innerHTML=ic('flame')+' 0';$('.combo',v).classList.remove('hot');if(x.say)await say(x.say,false);if(t!==tok)return;
        if(bad>=2){const i=d.opts.findIndex(q=>q.ok);$$('.opt',v)[i].classList.add('hint')}else say(oops(),false)}});
    say(d.q,false)};round()}
async function finish(v,id,mis,o,starsOverride){stop();const st=starsOverride||(mis===0?3:mis<=2?2:1);S.games[id]=Math.max(S.games[id]||0,st);if(o&&o.letter){const kk=id+':'+o.letter;S.games[kk]=Math.max(S.games[kk]||0,st)}S.played++;if(st===3)S.perfect++;S.stars+=st;progress('g');addXP(20);save();checkBadges();const w=wishToday();
  v.innerHTML=`<div class="card endcard">${boy(st===3?'yay':'wave','height:210px')}<h2 class=t style="color:var(--v);text-shadow:none">${st===3?'🏆 خرافي!':st===2?'🎉 عفية!':'👍 زين!'}</h2><div class=endstars>${[0,1,2].map(()=>`<span>${ic('star')}</span>`).join('')}</div><div style="font-size:18px">+${st} نجوم · +20 نقطة ${mis?`· غلطات: ${mis}`:'· بلا ولا غلطة!'}</div>
   ${w?`<div><span class=giftbox id=gb>${ic('gift')}</span><div class=live style="font-size:20px;color:var(--pnk)"></div></div>`:''}
   <div class=row><button class="btn b-p" id=again>🔁 مرة ثانية</button><button class="btn b-g" id=more>🎮 ألعاب ثانية</button><button class="btn b-w" id=hm>${ic('home')}</button></div></div>`;
  $('#again').onclick=()=>id==='wtest'?go('trace',{test:{n:0,mis:0,q:shuf(LT).slice(0,10).map(c=>[c,rnd(4)])}},1):go('game',Object.assign({},o||{id},{_m:undefined}),1);$('#more').onclick=()=>go('games');$('#hm').onclick=()=>go('home');
  const sp=$$('.endstars span',v),t0=tok;for(let k=0;k<st;k++){await sleep(380);sp[k].classList.add('on');SFX.star();confetti(sp[k],0,10)}
  if(t0!==tok)return;await say(st===3?'خرافي! ثلاث نجوم!':st===2?'عفية! نجمتين!':G2('زين! كمّل وتصير أشطر','زين! كمّلي وتصيرين أشطر'),false);
  if(w&&t0===tok){const gb=$('#gb');if(gb){gb.classList.add('open');gb.textContent=w[0];SFX.lvl();confetti(gb,0,30,[w[0],'🎉','💖','⭐']);await say(WISH_DONE(w[1]))}}}
function gBuild(v){const N=6;let r=0,mis=0,combo=0;const Q=G2('رتّب القطع حتى تصير كلمة','رتّبي القطع حتى تصير كلمة');
  const round=()=>{let parts,word,em='';if(rnd(2)){parts=fresh(BW,'bw');word=parts.join('')}else{const w=fresh(ALLW.filter(x=>x[0].length>=2&&x[0].length<=4),'gb',x=>x[0]);word=w[0];em=w[1];parts=[...word]}
    let got=[];const sh=shuf(parts.map((p,k)=>({p,k})));
    v.innerHTML=`${head(N,r,combo)}<div class="card qbox"><div class="q live">${Q}</div><div class=vis>${em||'🧱'}</div><div class=slots>${parts.map(()=>'<div class=slot></div>').join('')}</div></div><div class=tiles>${sh.map((x,k)=>`<button class=tile style="animation-delay:${k*.06}s">${x.p}</button>`).join('')}</div><div class=row><button class="btn sm b-w" id=undo>↩️ رجّع</button></div>`;
    $('#rq').onclick=()=>say(word,false);const slots=$$('.slot',v),tiles=$$('.tile',v);
    const paint=()=>{slots.forEach((s,k)=>{s.textContent=got[k]!=null?sh[got[k]].p:'';s.classList.toggle('f',got[k]!=null)})};
    $('#undo').onclick=()=>{const k=got.pop();if(k!=null){tiles[k].classList.remove('used');paint()}};
    bind(v,'.tile',async(e,k)=>{if(e.classList.contains('used')||got.length>=parts.length)return;got.push(k);e.classList.add('used');paint();say(sh[k].p,false);
      if(got.length===parts.length){const made=got.map(j=>sh[j].p).join('');await sleep(500);
        if(made===word){SFX.ok();combo++;$('.slots',v).outerHTML=`<div class=word-done>${word}</div>`;confetti(innerWidth/2,innerHeight/2.5,24);addXP(6,$('.word-done',v));await say(word,false);await say(pr(),false);r++;r>=N?finish(v,'build',mis):round()}
        else{SFX.bad();mis++;combo=0;shake($('.slots',v));await say(oops(),false);got=[];tiles.forEach(t=>t.classList.remove('used'));paint()}}});
    say([Q,word],false)};round()}
function gMem(v){const ls=shuf(LET).slice(0,6);const cards=shuf([...ls.map((l,k)=>({k,f:l[0]})),...ls.map((l,k)=>({k,f:l[2][1]}))]);let open=[],moves=0,got=0,lock=false;const Q=G2('اقلب البطاقات ولاقي كل حرف ويّا صورته','اقلبي البطاقات ولاقي كل حرف ويّا صورته');
  v.innerHTML=`${botSay(Q)}<div class=card style="text-align:center;margin-bottom:10px;padding:8px">🎯 محاولات: <b id=mv>0</b> · ✅ <b id=gt>0</b>/6</div><div class=mem>${cards.map((c,i)=>`<button class=mc style="animation-delay:${i*.03}s"><div class=bk>${ic('question')}</div><div class=fr>${c.f}</div></button>`).join('')}</div>`;
  const els=$$('.mc',v);
  bind(v,'.mc',async(e,i)=>{if(lock||e.classList.contains('up')||e.classList.contains('m'))return;SFX.flip();e.classList.add('up');open.push(i);const c=cards[i],l=ls[c.k];say(LT.includes(c.f)?'حرف '+l[1]:l[2][0],false);
    if(open.length===2){lock=true;moves++;$('#mv').textContent=moves;const[a,b]=open;await sleep(800);
      if(cards[a].k===cards[b].k){[a,b].forEach(j=>{els[j].classList.remove('up');els[j].classList.add('m')});SFX.ok();confetti(els[b],0,14);got++;$('#gt').textContent=got;addXP(4,els[b]);await say(`حرف ${l[1]} ${POSN[1]}، مثل ${l[2][0]}`,false);if(got===6){await sleep(400);open=[];return finish(v,'memory',Math.max(0,moves-8),null,moves<=9?3:moves<=13?2:1)}}
      else{SFX.bad();await sleep(300);[a,b].forEach(j=>els[j].classList.remove('up'))}open=[];lock=false}});
  say(Q)}
function gBub(v,o){const tg=o&&o.letter?letObj(o.letter):pickOne(LET),GOAL=10,TIME=60;let sc=0,mis=0,left=TIME,on=true;
  v.innerHTML=`<div class="card qbox" style="display:flex;align-items:center;gap:12px;justify-content:center;padding:10px"><span class=q style="margin:0">فقّع حرف</span><span class=neon style="font-size:60px">${tg[0]}</span><b style="font-size:22px">🎈 <span id=sc>0</span>/${GOAL}</b></div><div class=timer><i id=tm></i></div><div class=arena id=ar></div>`;
  const ar=$('#ar'),cols=['#ff6b6b','#4d96ff','#3ec46d','#9b5de5','#ff9f1c','#f15bb5','#1fc7c1'];
  const spawn=()=>{if(!on)return;const b=document.createElement('button');const isT=Math.random()<.42;const ch=isT?tg[0]:pickOne(LT.filter(x=>x!==tg[0]));b.className='bub';b.textContent=ch;b.style.left=(4+Math.random()*76)+'%';b.style.setProperty('--d',(6+Math.random()*3)+'s');b.style.setProperty('--sx',(Math.random()*60-30)+'px');b.style.setProperty('--bc',pickOne(cols));
    b.onpointerdown=e=>{e.preventDefault();if(b.classList.contains('pop'))return;if(ch===tg[0]){b.classList.add('pop');SFX.pop();confetti(b,0,8,['💧','✨','⭐']);sc++;S.popped++;$('#sc').textContent=sc;addXP(2,b);if(sc>=GOAL)end()}else{SFX.bad();mis++;shake(b);say('حرف '+NM[LT.indexOf(ch)],false)}};
    b.addEventListener('animationend',()=>b.remove());ar.appendChild(b)};
  const sp=setInterval(spawn,800),tm=setInterval(()=>{left--;$('#tm').style.width=left/TIME*100+'%';if(left<=0)end()},1000);
  const cleanup=()=>{on=false;clearInterval(sp);clearInterval(tm)};LEAVE.push(cleanup);
  function end(){if(!on)return;cleanup();save();finish(v,'bubbles',mis,null,sc>=GOAL?(mis<=1?3:mis<=4?2:1):1)}
  say(`يلا نفقّع فقاعات حرف ${tg[1]}`);spawn()}
const SCENES=[['',['بقرة','خروف','ديك','حصان','بطة','فراشة','وردة','شمس','نخلة','عصفور','جمل','صقر']],['sea',['سمكة','حوت','سفينة','طائرة','شمس','بطة','غيمة','ضفدع']],['room',['كتاب','قلم','ساعة','هاتف','كرسي','مفتاح','هدية','نظارة','مقص','بيضة','دلو','تفاحة','موز','عنب']]];
const SPOTS=[[6,6],[38,3],[69,8],[8,37],[39,34],[70,39],[5,69],[37,66],[69,70]];
function gHunt(v,o){const N=6;let r=0,mis=0,combo=0;
  const round=()=>{const sc=pickOne(SCENES),pl=shuf(SPOTS),h=shuf(sc[1].filter(emojiOf)).slice(0,7),w=fresh(h,'hunt'),k=h.indexOf(w);
    v.innerHTML=`${head(N,r,combo)}<div class="card qbox" style="padding:10px"><div class="q live">وين صورة ${w}؟</div></div><div class="scene2 ${sc[0]}">${h.map((x,j)=>`<button data-j=${j} style="left:${pl[j][0]}%;top:${pl[j][1]}%;font-size:min(20vw,96px);transform:rotate(${rnd(24)-12}deg)">${emojiOf(x)}</button>`).join('')}</div>`;
    $('#rq').onclick=()=>say(`وين صورة ${w}؟`,false);let lock=false;
    bind(v,'.scene2 button',async(e,j)=>{if(lock)return;if(j===k){lock=true;e.classList.add('ok');SFX.ok();confetti(e,0,16);combo++;addXP(5,e);await say(pr(),false);r++;r>=N?finish(v,'hunt',mis,o):round()}else{e.classList.add('no');setTimeout(()=>e.classList.remove('no'),400);SFX.bad();mis++;combo=0;await say(h[j],false);say(oops(),false)}});
    say(`وين صورة ${w}؟`,false)};round()}
function gOdd(v){const L=shuf(D2);let r=0,mis=0;
  const round=()=>{const q=L[r][0],d=L[r][1](),mix=shuf(d.o.map((x,i)=>[x,i]));v.innerHTML=`${head(L.length,r,0)}<div class="card qbox" style="padding:12px"><div class="q live">${q}</div></div><div class="opts big ${mix.length===3?'c3':''}" style="align-items:end">${mix.map(x=>`<button class="opt szd" style="min-height:150px;font-size:${d.z?d.z[x[1]]:84}px">${x[0]}</button>`).join('')}</div>`;
    $('#rq').onclick=()=>say(q,false);let lock=false;
    bind(v,'.opt',async(e,j)=>{if(lock)return;if(mix[j][1]===d.a){lock=true;e.classList.add('right');SFX.ok();confetti(e,0,16);addXP(5,e);await say(pr(),false);r++;r>=L.length?finish(v,'odd',mis):round()}else{e.classList.add('wrong');setTimeout(()=>e.classList.remove('wrong'),500);SFX.bad();mis++;say(oops(),false)}});
    say(q,false)};round()}

/* ================= all phrases (for voice generation) ================= */
function ALLPHRASES(){const out=new Set(),add=x=>{(Array.isArray(x)?x:[x]).forEach(s=>s&&out.add(s))};const g0=S.g;
  for(const g of ['m','f']){S.g=g;add([...G2(PRAISE_M,PRAISE_F),...G2(OOPS_M,OOPS_F),WISH_Q(),G2('عفية! خلصت كل مهمات اليوم','عفية! خلصتي كل مهمات اليوم'),G2('واو! صعدت للمستوى الجديد','واو! صعدتي للمستوى الجديد'),G2('عفية! اكتشفت كل الصور','عفية! اكتشفتي كل الصور'),G2('ديربالك، اكتب فوق الخط المنقّط','ديربالج، اكتبي فوق الخط المنقّط'),G2('زين! كمّل وتصير أشطر','زين! كمّلي وتصيرين أشطر'),G2('رتّب القطع حتى تصير كلمة','رتّبي القطع حتى تصير كلمة'),G2('اقلب البطاقات ولاقي كل حرف ويّا صورته','اقلبي البطاقات ولاقي كل حرف ويّا صورته'),G2('هاي جوائزك','هاي جوائزج')]);GIFTS.forEach(x=>add([WISH_OK(x[1]),WISH_DONE(x[1]),WISH_REM(x[1])]))}S.g=g0;
  add(['شنو انطوك اليوم بالمدرسة؟','أهلاً وسهلاً! وين نروح اليوم؟','تشرفنا! يلا نبدأ المغامرة','هلا! آني صديقك الجديد. إنت ولد لو بنت؟','شنو اسمك؟ دوّس على اسمك','ماكو مشكلة! يلا نلعب ونتعلم سوا','أي درس نقرا؟','أي حرف نتعلم اليوم؟','أي حرف انطوك اليوم؟ دوّس عليه','أي حرف نكتب؟','أي لعبة نلعب؟','شنو صورة هاي الكلمة؟','كم صورة أكو هنا؟','نار نار! كمّلها!','خرافي! ثلاث نجوم!','عفية! نجمتين!','هسه دورك']);
  TOPTS.slice(0,5).forEach(o=>add(`عفية! يلا نتعلم ${o[1]} سوا`));
  ['الكتاب','الحروف','الكتابة','الألعاب','النشيد','الأصوات','جوائزي'].forEach(add);for(const g of ['m','f']){S.g=g;Object.values(BOYSAY()).forEach(add);add([VOXQ(),VOXP(),TALKQ()])}S.g=g0;
  add([...NAMES_M,...NAMES_F]);
  LET.forEach((L,ix)=>{const c=L[0],n=L[1];add([`حرف ${n}`,`هذا حرف ${n}`,`وين حرف ${n}؟`,`أي صورة تبدأ بحرف ${n}؟`,`حرف ${n} وحده`,`يلا نفقّع فقاعات حرف ${n}`,`واو! كتبنا حرف ${n} بكل أشكاله`]);
    for(let p=0;p<4;p++)add(traceInstr(c,p));for(let p=1;p<4;p++){const w=L[1+p][0];add([`حرف ${n} ${POSN[p]}، مثل ${w}`,`أي شكل لحرف ${n} يناسب كلمة ${w}؟`])}
    add(HAR(c))});
  ALLW.forEach(w=>add([w[0],`شنو الحرف الناقص من كلمة ${w[0]}؟`]));
  SCENES.forEach(s=>s[1].forEach(w=>add([w,`وين صورة ${w}؟`])));MW.forEach(add);D2.forEach(d=>add(d[0]));
  for(const g of ['m','f']){S.g=g;LQALL().forEach(x=>add(x));add([LDONE(),ANQ(),CAMQ(),G2('الله! شكد حلو','الله! شكد حلوة')])}S.g=g0;
  ['الألف','الواو','الياء'].forEach(l=>add(`أي كلمة بيها صوت المد ${l}؟`));
  BW.forEach(b=>{add(b);add(b.join(''))});
  DN.forEach((d,i)=>{add(d);add('هسه نكتب الرقم '+d);if(i>0&&i<9){add(`شنو الرقم اللي بعد ${d}؟`);add(`شنو الرقم اللي قبل ${d}؟`)}});
  add(['اختار الحرف اللي تريد تتدرّب عليه','حفظ القرآن','أي سورة نحفظ اليوم؟','هسه دورك! ردّد الآية','اقرا الآية من حفظك','ما سمعتك زين، قرّب واقرا بصوت أعلى','ممتاز! الآية صحيحة','ماشاء الله! حفظت السورة كلها']);for(const g of ['m','f']){S.g=g;add([G2('قريب! اسمع الآية وجرّب مرة ثانية','قريبة! اسمعي الآية وجرّبي مرة ثانية'),G2('عفية! ختمت السورة','عفية! ختمتي السورة')])}S.g=g0;
  QS.forEach(q=>add('سورة '+q[1]));
  const clips=new Set();out.forEach(x=>{if(isName(x))return;const r=planOne(x);r&&r.forEach(c=>clips.add(c))});
  BOOKTEXT().forEach(c=>clips.add(c));ZONES.forEach(z=>z[4].forEach(n=>clips.add(n[1])));return[...clips]}
/* ================= quran (juz amma) ================= */
const QS=[[1,'الفاتحة',7],[114,'الناس',6],[113,'الفلق',5],[112,'الإخلاص',4],[111,'المسد',5],[110,'النصر',3],[109,'الكافرون',6],[108,'الكوثر',3],[107,'الماعون',7],[106,'قريش',4],[105,'الفيل',5],[104,'الهمزة',9],[103,'العصر',3],[102,'التكاثر',8],[101,'القارعة',11],[100,'العاديات',11],[99,'الزلزلة',8],[98,'البينة',8],[97,'القدر',5],[96,'العلق',19],[95,'التين',8],[94,'الشرح',8],[93,'الضحى',11],[92,'الليل',21],[91,'الشمس',15],[90,'البلد',20],[89,'الفجر',30],[88,'الغاشية',26],[87,'الأعلى',19],[86,'الطارق',17],[85,'البروج',22],[84,'الانشقاق',25],[83,'المطففين',36],[82,'الانفطار',19],[81,'التكوير',29],[80,'عبس',42],[79,'النازعات',46],[78,'النبأ',40]];
const AR=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const QBC=['#ff5da2','#4cc9f0','#6bcb77','#ff8e3c','#8e6cf0','#ffd93d','#ff595e','#2ec4b6'];
const QD=n=>{const D=window.QURAN_DATA;return D&&D.surahs&&D.surahs[n]?D.surahs[n]:null};
const Qst=n=>{S.q=S.q||{};return S.q[n]=S.q[n]||{c:0}};
/* ---------- player: one audio element per surah, seamless pauses ---------- */
const QP={a:null,src:null};
function qAudio(src){if(QP.src!==src){if(QP.a){try{QP.a.pause()}catch(e){}}QP.a=new Audio(src);QP.a.preload='auto';QP.src=src}return QP.a}
function qFade(a,to,ms){return new Promise(r=>{const from=a.volume,st=performance.now();(function f(){const k=Math.min(1,(performance.now()-st)/ms);try{a.volume=Math.max(0,Math.min(1,from+(to-from)*k))}catch(e){}k<1?setTimeout(f,16):r()})()})}
function qSeek(a,sec){return new Promise(r=>{let done=false;const fin=()=>{if(!done){done=true;a.removeEventListener('seeked',fin);r()}};
  const go=()=>{if(Math.abs(a.currentTime-sec)<.05)return fin();a.addEventListener('seeked',fin);try{a.currentTime=sec}catch(e){fin()}};
  if(a.readyState<1)a.addEventListener('loadedmetadata',go,{once:true});else go();setTimeout(fin,2500)})}
async function waitT(ms,t){const end=Date.now()+ms;while(Date.now()<end){if(t!==tok)return false;await sleep(80)}return t===tok}
/* opts:{single,rep,pause(i)->ms|0,onAyah(i),onTurn(i)} ; returns 'end' | 'one' | 'stop' */
async function qRun(n,startI,o){stop();const t=tok,D=QD(n),N=D.u.length,rep=o.rep||1;let i=startI;
  if(D.f&&D.t&&!D.a){const a=qAudio(D.f),T=D.t;curAud=a;curRes=null;a.volume=1;
    await qSeek(a,T[i][0]/1000);if(t!==tok)return'stop';o.onAyah&&o.onAyah(i);
    try{await a.play()}catch(e){return'stop'}curAud=a;
    let r=1;
    const FD=170;
    while(t===tok){await sleep(25);const ms=a.currentTime*1000,last=i>=N-1;
      const pm=(!o.single&&!last&&r>=rep&&o.pause)?o.pause(i,T[i][1]-T[i][0]):0;
      const stopping=r<rep||o.single||last||pm>0;
      if(a.ended||ms>=T[i][1]-(stopping?FD:25)){
        if(r<rep){r++;await qFade(a,0,FD);a.pause();await qSeek(a,T[i][0]/1000);if(t!==tok)return'stop';a.volume=0;try{await a.play()}catch(e){return'stop'}curAud=a;qFade(a,1,FD);continue}
        r=1;
        if(o.single||last){await qFade(a,0,FD);a.pause();a.volume=1;return last?'end':'one'}
        if(pm){await qFade(a,0,FD);a.pause();o.onTurn&&o.onTurn(i);if(!await waitT(pm,t))return'stop'}
        i++;o.onAyah&&o.onAyah(i);
        if(a.paused){await qSeek(a,T[i][0]/1000);if(t!==tok)return'stop';a.volume=0;try{await a.play()}catch(e){return'stop'}curAud=a;qFade(a,1,FD)}
      }}
    return'stop'}
  /* per-ayah files */
  for(;i<N;i++){o.onAyah&&o.onAyah(i);
    for(let r=0;r<rep;r++){if(i===0&&r===0&&n!==1&&window.QURAN_DATA.bsm){await qClip(window.QURAN_DATA.bsm);if(t!==tok)return'stop'}
      const t1=Date.now();await qClip(D.a[i]);if(t!==tok)return'stop';
      if(r===rep-1&&!o.single&&i<N-1){const pm=o.pause?o.pause(i,Date.now()-t1):0;if(pm){o.onTurn&&o.onTurn(i);if(!await waitT(pm,t))return'stop'}}}
    if(o.single)return'one'}
  return'end'}
function qClip(src){return new Promise(r=>{if(!src)return r();const a=new Audio(src);let d=0;const fin=()=>{if(!d){d=1;r()}};curAud=a;curRes=fin;a.onended=fin;a.onerror=fin;a.play().catch(fin)})}

const QMODES=[['cont','القارئ والأطفال يقرون السورة كاملة','headphones'],['pause','بعد كل آية وقفة حتى يردد '+'ابني','kid'],['solo','القارئ يكمّل السورة، وبعدها ابني يقرا وحده','mic']];
function qModeSheet(onDone){const sh=document.createElement('div');sh.className='shade';const m=S.qm||'cont',r=S.qrep||1;
  sh.innerHTML=`<div class=sheet><h3>طريقة القراءة</h3><div class=qmodes>${QMODES.map(x=>`<button class="qmode ${x[0]===m?'on':''}" data-m=${x[0]}>${ic(x[2])}<span>${x[1].replace('ابني',esc(S.name||'ابني'))}</span>${x[0]===m?ic('check','ck'):''}</button>`).join('')}</div>
   <div class=reprow><span>${ic('repeat')}</span>${[1,2,3].map(k=>`<button data-r=${k} class="${k===r?'on':''}">${AR(k)}</button>`).join('')}</div>
   <div class=row><button class="btn b-g" id=ok>${ic('check')}</button></div></div>`;
  document.body.appendChild(sh);
  bind(sh,'.qmode',e=>{S.qm=e.dataset.m;save();$$('.qmode',sh).forEach(x=>{x.classList.toggle('on',x===e);const c=x.querySelector('.ck');if(c)c.remove()});e.insertAdjacentHTML('beforeend',ic('check','ck'))});
  bind(sh,'[data-r]',e=>{S.qrep=+e.dataset.r;save();$$('[data-r]',sh).forEach(x=>x.classList.toggle('on',x===e))});
  const close=()=>{sh.remove();onDone&&onDone()};$('#ok',sh).onclick=close;sh.onclick=e=>{if(e.target===sh)close()}}

SCR.quran=v=>{const D=window.QURAN_DATA;
  v.innerHTML=`<div class=qban><span class=moon>${ic('mosque')}</span><b>حفظ القرآن</b></div>
  ${!D?`<div class=tip>ملفات القرآن بعدها ما نزلت. </div>`:''}
  <div class=surs>${QS.map((q,i)=>{const st=qStars(q[0]);return`<div class=sur role=button tabindex=0 data-i=${i} style="animation-delay:${Math.min(i,12)*.03}s"><span class=num style="--c:${QBC[i%8]}">${AR(q[0])}</span><span class=n><b>${q[1]}</b><small>${AR(q[2])} ${q[2]>2&&q[2]<11?'آيات':'آية'}</small></span><span class=st>${stars3(st)}</span><button class=spk data-i=${i} aria-label="اسم السورة">${ic('speaker')}</button></div>`}).join('')}</div>`;
  $$('.sur',v).forEach(e=>e.onclick=ev=>{const q=QS[+e.dataset.i];if(ev.target.closest('.spk')){sq(ev.target.closest('.spk'));say('سورة '+q[1]);return}sq(e);say('سورة '+q[1]);setTimeout(()=>go('surah',{n:q[0]}),650)});
  say('أي سورة نحفظ اليوم؟')};
function qStars(n){const p=(S.q||{})[n];const c=p&&p.c||0;return c>=5?3:c>=3?2:c>=1?1:0}

SCR.surah=(v,a)=>{const q=QS.find(x=>x[0]===a.n),D=QD(a.n);
  if(!D){v.innerHTML=`<h2 class=t>سورة ${q[1]}</h2><div class=tip>ملفات هاي السورة بعدها ما نزلت.</div>`;return}
  const N=D.u.length,P=Qst(a.n);let i=0,playing=false;
  v.innerHTML=`<div class=shead><h2 class=t>سورة ${q[1]}</h2><button class="hb splay" id=pl aria-label="تشغيل">${ic('play')}</button></div>
   <div class=mushaf id=mus>${D.u.map((u,k)=>`<button class=ay data-k=${k}>${esc(u.replace(/\ufeff/g,''))}<span class=am>${AR(k+1)}</span></button>`).join(' ')}</div>`;
  const ays=$$('.ay',v),pl=$('#pl');
  const mark=k=>{i=k;ays.forEach((e,j)=>{e.classList.toggle('on',j===k);e.classList.remove('turn')});const e=ays[k];if(e){const m=$('#mus');const r=e.getBoundingClientRect(),vr=$('#view').getBoundingClientRect();if(r.top<vr.top+60||r.bottom>vr.bottom-150)e.scrollIntoView({block:'center',behavior:'smooth'})}};
  const turn=k=>{ays[k]&&ays[k].classList.add('turn')};
  const setBtn=p=>{playing=p;pl.innerHTML=ic(p?'pause':'play')};
  const pauseFn=(k,dur)=>{const m=S.qm||'cont';if(m!=='pause')return 0;const kidsRec=D.f&&!D.a;return Math.min(14000,Math.max(2500,dur*(kidsRec?.55:1)))};
  const runFrom=async(k,single)=>{setBtn(!single);const res=await qRun(a.n,k,{single,rep:S.qrep||1,pause:single?null:pauseFn,onAyah:mark,onTurn:turn});
    if(res==='end'&&!single){P.c=(P.c||0)+1;save();setBtn(false);
      if((S.qm||'cont')==='solo'){ays.forEach(e=>e.classList.remove('on'));$('#mus').classList.add('solo');await say('هسه دورك');}
      else{SFX.lvl();confetti(innerWidth/2,innerHeight/2,40,['⭐','🌙','✨']);addXP(15);addStars(1,pl);say(G2('عفية! ختمت السورة','عفية! ختمتي السورة'))}}
    else if(res!=='stop')setBtn(false)};
  pl.onclick=()=>{if(playing){stop();setBtn(false);return}$('#mus').classList.remove('solo');runFrom(i,false)};
  bind(v,'.ay',(e,k)=>{stop();$('#mus').classList.remove('solo');mark(k);runFrom(k,true);setBtn(false)});
  LEAVE.push(()=>{if(QP.a){try{QP.a.pause()}catch(e){}}});
  mark(0);setTimeout(()=>document.contains(pl)&&!playing&&runFrom(0,false),350)};

/* ================= TV remote / keyboard navigation ================= */
(function(){const vis=el=>{if(el.disabled||el.closest('[hidden]'))return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight+400};
  const D={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  document.addEventListener('pointerdown',()=>document.body.classList.remove('kbd'),true);
  document.addEventListener('keydown',e=>{const k=e.key;const ae=document.activeElement;if(ae&&ae.tagName==='INPUT'&&(k==='ArrowLeft'||k==='ArrowRight'))return;
    if(D[k]){document.body.classList.add('kbd');const scope=$('.shade')||document;const cand=$$('button,[tabindex="0"],input,label.btn',scope).filter(vis);
      const cur=ae&&cand.includes(ae)?ae:null;e.preventDefault();
      if(!cur){const f=cand.find(x=>x.closest('#view'))||cand[0];f&&f.focus();return}
      const r=cur.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,[dx,dy]=D[k];let best=null,bs=1e9;
      for(const el of cand){if(el===cur)continue;const q=el.getBoundingClientRect(),vx=q.left+q.width/2-cx,vy=q.top+q.height/2-cy,along=vx*dx+vy*dy;if(along<=6)continue;if(Math.abs(vx*dy-vy*dx)>along*3)continue;const sc=along+Math.abs(vx*dy-vy*dx)*2.5;if(sc<bs){bs=sc;best=el}}
      if(best){best.focus({preventScroll:true});best.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'})}}
    else if((k==='Enter'||k===' ')&&ae&&ae!==document.body&&ae.tagName!=='BUTTON'&&ae.tagName!=='INPUT'){e.preventDefault();ae.click()}
    else if(k==='Escape'||k==='BrowserBack'||k==='GoBack'){if(window.appBack)appBack()}});
})();

/* ================= studio & recorder ================= */
const CATS=[['👦','اسم الطفل',()=>[S.name].filter(Boolean)],['🕌','أسماء السور',()=>QS.map(q=>'سورة '+q[1])],['⭐','تشجيع',()=>[...G2(PRAISE_M,PRAISE_F),...G2(OOPS_M,OOPS_F),GREET(),WISH_Q()]],['🔤','الحروف',()=>NM.map(n=>'حرف '+n)],['🎵','الحركات',()=>LT.flatMap(HAR)],['🖼️','الكلمات',()=>[...new Set([...ALLW.map(w=>w[0]),...MW])]],['📖','جمل الكتاب',()=>BOOKTEXT()],['🔢','الأرقام',()=>DN.slice()],['✅','اللي سجلته',()=>[...RC]]];
SCR.studio=(v,a)=>{const ci=(a&&a.c)||0;
  v.innerHTML=`${botSay('سجّل صوتك للكلمات، والبرنامج يحجي بصوتك!')}
  <div class=card style="padding:14px;margin-bottom:12px;text-align:center"><b style="font-size:17px">🎙️ التسجيل السريع</b><div style="font-size:14px;color:var(--mut);margin:6px 0 10px">شغّله واضغط على أي شي بالبرنامج، يطلعلك مسجّل لنفس الكلمة</div><button class="btn ${REC?'b-g':'b-r'}" id=qr>${REC?'⏹ وقّف التسجيل السريع':'🔴 شغّل التسجيل السريع'}</button>
  <div style="font-size:13px;color:var(--mut);margin-top:8px">🔵 صوت جاهز · 🟢 صوتك المسجّل · الأصوات الجاهزة: ${VSET.size}</div></div>
  <div class=tabs>${CATS.map((c,i)=>`<button class="${i===ci?'on':''}">${c[0]} ${c[1]}</button>`).join('')}</div>
  <input class=srch id=sr placeholder="🔎 دوّر على كلمة…"><div id=lst></div>`;
  bind(v,'.tabs button',(e,i)=>go('studio',{c:i},1));$('#qr').onclick=()=>{setRec(!REC);go('studio',{c:ci},1)};
  const items=CATS[ci][2]();const draw=()=>{const q=$('#sr').value.trim();$('#lst').innerHTML=items.filter(x=>!q||x.includes(q)).slice(0,400).map(x=>`<div class=vrow><i class="d ${RC.has(x)?'y':VSET.has(hsh(x))?'g':''}"></i><span>${esc(x)}</span><button data-a=p>▶️</button><button data-a=r>🎙️</button>${RC.has(x)?'<button data-a=d>🗑️</button>':''}</div>`).join('')||'<div class=sub>ماكو شي هنا بعد</div>';
    $$('.vrow',v).forEach(row=>{const x=row.querySelector('span').textContent;row.querySelectorAll('button').forEach(b=>b.onclick=async()=>{const t=b.dataset.a;if(t==='p'){stop();say(x,false)}else if(t==='r')openRec([x],()=>draw());else{await adel(x);toast('🗑️','انحذف صوتك ورجع الصوت الجاهز');draw()}})})};
  $('#sr').oninput=draw;draw()};
function setRec(on){REC=on?1:0;$('#recBtn').classList.toggle('on',!!REC);$('#recbar').hidden=!REC;if(REC)toast('🎙️','اضغط على أي شي حتى تسجّل صوته')}
$('#backBtn').innerHTML=ic('back');$('#setBtn').innerHTML=ic('gear');$('#recBtn').innerHTML=ic('mic');$('#hStarP').insertAdjacentHTML('afterbegin',ic('star'));$('#recBtn').onclick=()=>setRec(!REC);$('#hGift').onclick=()=>askWish();$('#recOff').onclick=()=>setRec(false);
function openRec(keys,onDone){stop();let key=keys[0],blob=null,mr=null,stream=null,raf=null,tmo=null;
  const sh=document.createElement('div');sh.className='shade';sh.innerHTML=`<div class=sheet><h3>🎙️ سجّل صوتك</h3>${keys.length>1?`<div style="font-size:14px;color:var(--mut)">اختار شنو تسجّل:</div><div class=row style="margin:6px 0">${keys.map((k,i)=>`<button class="btn sm ${i?'b-w':'b-p'}" data-i=${i}>${esc(k)}</button>`).join('')}</div>`:''}
   <div class=rtext id=rt>${esc(key)}</div><button class=mic id=mic>${ic('mic')}</button><canvas id=viz width=300 height=50 style="width:100%;max-width:300px;height:50px"></canvas><div class=rstat id=rs>${RC.has(key)?'✅ عنده صوت مسجّل. سجّل من جديد إذا تريد تغيّره':'اضغط على المايك واقرا الكلمة بصوت واضح'}</div>
   <div class=row><button class="btn sm b-b" id=pl>▶️ اسمع</button><button class="btn sm b-g" id=sv disabled style="opacity:.5">✅ احفظ</button><button class="btn sm b-w" id=dl>🗑️ احذف</button><label class="btn sm b-w">📂 ملف<input type=file accept="audio/*" hidden id=fl></label><button class="btn sm b-r" id=cx>✖ سد</button></div></div>`;
  document.body.appendChild(sh);const rs=$('#rs',sh),mic=$('#mic',sh),sv=$('#sv',sh);
  $$('[data-i]',sh).forEach(b=>b.onclick=()=>{key=keys[+b.dataset.i];$('#rt',sh).textContent=key;$$('[data-i]',sh).forEach(x=>x.className='btn sm b-w');b.className='btn sm b-p';blob=null;sv.disabled=true;sv.style.opacity=.5;rs.textContent=RC.has(key)?'✅ عنده صوت مسجّل':'اضغط على المايك واقرا'});
  const close=()=>{try{mr&&mr.state!=='inactive'&&mr.stop()}catch(e){}stream&&stream.getTracks().forEach(t=>t.stop());cancelAnimationFrame(raf);clearTimeout(tmo);sh.remove();onDone&&onDone()};
  $('#cx',sh).onclick=close;sh.onclick=e=>{if(e.target===sh)close()};
  const stopRec=()=>{if(mr&&mr.state!=='inactive')mr.stop()};
  mic.onclick=async()=>{if(mr&&mr.state==='recording')return stopRec();
    try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){rs.textContent='⚠️ المايك مو متاح. اسمح للمايك أو استخدم 📂 ملف صوتي';return}
    const ch=[];mr=new MediaRecorder(stream);mr.ondataavailable=e=>e.data.size&&ch.push(e.data);
    mr.onstop=()=>{stream.getTracks().forEach(t=>t.stop());cancelAnimationFrame(raf);clearTimeout(tmo);mic.classList.remove('on');mic.innerHTML=ic('mic');blob=new Blob(ch,{type:mr.mimeType||'audio/webm'});sv.disabled=false;sv.style.opacity=1;rs.textContent='👂 اسمع التسجيل، وإذا زين اضغط احفظ';playSrc(URL.createObjectURL(blob),1)};
    mr.start();mic.classList.add('on');mic.textContent='⏹️';rs.textContent='🔴 دا يسجّل… اضغط مرة ثانية حتى توقف';tmo=setTimeout(stopRec,10000);
    try{const a=ac(),src=a.createMediaStreamSource(stream),an=a.createAnalyser();an.fftSize=256;src.connect(an);const buf=new Uint8Array(an.frequencyBinCount),cv=$('#viz',sh),x=cv.getContext('2d');
      (function dr(){an.getByteFrequencyData(buf);x.clearRect(0,0,300,50);for(let i=0;i<60;i++){const h=buf[i*2]/255*48;x.fillStyle=`hsl(${i*6},90%,60%)`;x.fillRect(i*5,25-h/2,3,h||2)}raf=requestAnimationFrame(dr)})()}catch(e){}};
  $('#pl',sh).onclick=()=>{stop();blob?playSrc(URL.createObjectURL(blob),1):say(key,false)};
  sv.onclick=async()=>{if(!blob)return;await aset(key,blob);S.voices++;save();checkBadges();SFX.ok();confetti(sv,0,16);toast('✅','انحفظ صوتك: '+key);close()};
  $('#dl',sh).onclick=async()=>{await adel(key);rs.textContent='🗑️ انحذف صوتك'};
  $('#fl',sh).onchange=e=>{const f=e.target.files[0];if(f){blob=f;sv.disabled=false;sv.style.opacity=1;rs.textContent='📂 تم اختيار الملف، اضغط احفظ';playSrc(URL.createObjectURL(f),1)}}}

/* ================= awards & settings ================= */
const BADGES=[['🌟','أول نجمة','اجمع أول نجمة',()=>S.stars>=1],['💫','جامع النجوم','اجمع ٥٠ نجمة',()=>S.stars>=50],['🌈','ملك النجوم','اجمع ٢٠٠ نجمة',()=>S.stars>=200],
 ['✏️','الكاتب الصغير','اكتب حرف بكل أشكاله',()=>LT.some(c=>S.L[c]&&S.L[c].f.every(Boolean))],['🖋️','الخطّاط','اكتب ١٠ حروف كاملة',()=>LT.filter(c=>S.L[c]&&S.L[c].f.every(Boolean)).length>=10],['👑','بطل الكتابة','اكتب كل الحروف',()=>LT.every(c=>S.L[c]&&S.L[c].f.every(Boolean))],
 ['📖','القارئ','خلّص ١٠ دروس',()=>Object.keys(S.ls).length>=10],['📚','قارئ الكتاب','خلّص كل دروس الكتاب',()=>L_ALL().every(l=>S.ls[l.id])],
 ['🎮','اللاعب','العب ١٠ ألعاب',()=>S.played>=10],['🏆','بلا غلطة','خلّص لعبة بثلاث نجوم',()=>S.perfect>=1],['🎈','صياد الفقاعات','فقّع ٥٠ فقاعة',()=>S.popped>=50],
 ['🔥','ثلاث أيام','العب ٣ أيام ورا بعض',()=>S.streak>=3],['🎙️','صوتي الحلو','سجّل أول صوت',()=>S.voices>=1||RC.size>0],['🦁','صديق الحيوانات','اسمع ١٥ حيوان',()=>Object.keys(S.an||{}).length>=15],['📸','المصوّر','صوّر ٥ صور',()=>(S.shots||0)>=5],['🚀','المستوى ٥','وصل للمستوى ٥',()=>lvl()>=5]];
function checkBadges(){BADGES.forEach(b=>{if(!S.badges.includes(b[1])&&b[3]()){S.badges.push(b[1]);save();setTimeout(()=>{SFX.lvl();toast(b[0],'وسام جديد: '+b[1]);confetti(innerWidth/2,90,24)},600)}})}
SCR.awards=v=>{v.innerHTML=`<div class=card style="padding:16px;text-align:center"><img class=i3 style="width:96px;height:96px" src="img/ic_${G2('boy','girl')}.webp" alt=""><h2 class=t style="margin:4px 0;color:var(--v);text-shadow:none">${esc(S.name)}</h2><div>المستوى ${lvl()}</div><div class=xp style="height:14px;margin:10px auto;max-width:300px"><i style="width:${S.xp%100}%"></i></div><small style="color:var(--mut)">${100-S.xp%100} نقطة للمستوى الجاي</small></div>
  <div class=stats><div><b>${S.stars}</b><small>⭐ نجمة</small></div><div><b>${S.streak}</b><small>🔥 يوم</small></div><div><b>${S.played}</b><small>🎮 لعبة</small></div><div><b>${Object.keys(S.ls).length}</b><small>📖 درس</small></div><div><b>${LT.filter(c=>S.L[c]&&S.L[c].f.every(Boolean)).length}</b><small>✏️ حرف كامل</small></div><div><b>${S.badges.length}</b><small>🏅 وسام</small></div></div>
  ${S.wishes.length?`<div class=card style="padding:12px;margin-bottom:12px"><b>🎁 الهدايا اللي طلبها (للأهل):</b><div style="margin-top:6px;font-size:15px">${S.wishes.slice(0,7).map(x=>`<div>${GIFTS[x.i][0]} ${GIFTS[x.i][1]} · <small style="color:var(--mut)">${x.d}</small></div>`).join('')}</div></div>`:''}
  <h3 class=onsky style="text-align:center">🏅 الأوسمة (${S.badges.length}/${BADGES.length})</h3><div class=badges>${BADGES.map((b,i)=>`<div class="badge ${S.badges.includes(b[1])?'':'lock'}" style="animation-delay:${i*.04}s"><div class=e>${b[0]}</div><b>${b[1]}</b><small>${b[2]}</small></div>`).join('')}</div>`;
  say(G2('هاي جوائزك','هاي جوائزج'))};
$('#setBtn').onclick=()=>{const sh=document.createElement('div');sh.className='shade';sh.innerHTML=`<div class=sheet><h3>⚙️ الإعدادات</h3>
  <div class=card style="padding:12px;margin:8px 0"><div style="font-size:15px;color:var(--mut)">اسم الطفل</div><div style="font-size:26px">${esc(S.name)}</div><div class=row><button class="btn sm b-p" id=chn>✏️ غيّر الاسم</button><button class="btn sm b-r" id=rcn>🎙️ سجّل الاسم بصوتك</button></div></div>
  <button class="btn b-t" id=qmS style="width:100%;margin:6px 0">${ic('mosque')} طريقة قراءة القرآن</button>
  <label class=field>سرعة الصوت: <b id=rv>${S.rate}</b><input type=range id=rt min=.6 max=1.2 step=.05 value=${S.rate}></label>
  <div class=row><button class="btn sm ${S.sfx?'b-g':'b-w'}" id=sf>${S.sfx?'🔔 المؤثرات شغالة':'🔕 المؤثرات طافية'}</button><button class="btn sm b-b" id=ts>🔊 جرّب الصوت</button></div>
  <div class=sub style="margin:6px 0">${VSET.size?`🔵 الأصوات الجاهزة: ${VSET.size}`:(window.AndroidTTS?'🗣️ صوت التلفون':voice?'🗣️ '+esc(voice.name):'⚠️ ماكو أصوات جاهزة ولا صوت عربي بالجهاز')}</div>
  <div class=row><button class="btn b-g" id=ok>✅ تمام</button><button class="btn sm b-w" id=rs>♻️ صفّر التقدّم</button></div></div>`;document.body.appendChild(sh);
  $('#rt',sh).oninput=e=>{S.rate=+e.target.value;$('#rv',sh).textContent=S.rate};
  $('#sf',sh).onclick=e=>{S.sfx=S.sfx?0:1;e.currentTarget.textContent=S.sfx?'🔔 المؤثرات شغالة':'🔕 المؤثرات طافية';e.currentTarget.className='btn sm '+(S.sfx?'b-g':'b-w')};
  $('#ts',sh).onclick=()=>say(GREET(),false);
  $('#qmS',sh).onclick=()=>{save();sh.remove();qModeSheet()};
  $('#chn',sh).onclick=()=>{save();sh.remove();go('onboard',{s:1,back:1})};
  $('#rcn',sh).onclick=()=>{sh.remove();openRec([S.name])};
  $('#rs',sh).onclick=()=>{if(confirm('أكيد تريد تصفّر النجوم والتقدّم؟ (الاسم والأصوات تبقى)')){const k={ob:S.ob,name:S.name,g:S.g};S=Object.assign(JSON.parse(JSON.stringify(DEF)),k);save();sh.remove();go('home')}};
  const close=()=>{save();sh.remove();if(cur&&cur[0]==='home')go('home',null,1)};
  $('#ok',sh).onclick=close;sh.onclick=e=>{if(e.target===sh)close()}};

/* ================= every emoji in the app becomes a 3D picture from img/e ================= */
const EMOSET=new Set((window.EMO||'').split(',')),EMORE=/(?:\p{RI}\p{RI}|\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})*(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})*)*)/gu;
const ecode=e=>[...e].map(c=>c.codePointAt(0).toString(16)).filter(c=>c!=='fe0f').join('-');
function emojify(n){if(n.nodeType===3){const t=n.data;EMORE.lastIndex=0;if(!EMORE.test(t))return;EMORE.lastIndex=0;const p=n.parentNode;if(!p||/^(SCRIPT|STYLE|TEXTAREA|OPTION|text)$/i.test(p.nodeName))return;const f=document.createDocumentFragment();let i=0,m,hit=0;
    while(m=EMORE.exec(t)){const c=ecode(m[0]);if(!EMOSET.has(c))continue;hit=1;if(m.index>i)f.append(t.slice(i,m.index));const im=new Image();im.className='pi';im.alt=m[0];im.src='img/e/'+c+'.webp';f.append(im);i=m.index+m[0].length}
    if(hit){if(i<t.length)f.append(t.slice(i));p.replaceChild(f,n)}return}
  if(n.nodeType===1&&n.nodeName!=='IMG')[...n.childNodes].forEach(emojify)}
new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(n=>n.isConnected&&emojify(n)))).observe(document.body,{childList:true,subtree:true});
