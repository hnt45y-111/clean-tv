/* ================= animal sounds: farm → jungle → water ================= */
/* key, name the app says, second name (school name) when the Iraqi one differs */
const ZONES=[['farm','المزرعة','#ff9f1c','cow',[['cow','بقرة'],['sheep','خروف'],['goat','صخلة','عنزة'],['horse','حصان'],['donkey','حمار'],['camel','جمل'],['hen','دجاجة'],['rooster','ديك'],['chick','صوص'],['duck','بطة'],['goose','وزة'],['turkey','ديك رومي'],['dog','كلب'],['cat','بزونة','قطة'],['rabbit','أرنب'],['buffalo','جاموسة'],['pigeon','حمامة'],['bee','نحلة']]],
 ['jungle','الغابة','#22a06b','lion',[['lion','أسد'],['tiger','نمر'],['elephant','فيل'],['monkey','شادي','قرد'],['giraffe','زرافة'],['bear','دب'],['wolf','ذيب','ذئب'],['fox','ثعلب'],['cheetah','فهد'],['gazelle','غزال'],['zebra','حمار مخطط'],['rhino','وحيد القرن'],['gorilla','غوريلا'],['snake','حية'],['owl','بومة'],['parrot','ببغاء'],['falcon','صقر'],['panda','باندا']]],
 ['sea','البحر','#1f7bff','shark',[['shark','قرش'],['whale','حوت'],['dolphin','دولفين'],['orca','أوركا'],['seal','فقمة'],['penguin','بطريق'],['fish','سمكة'],['octopus','أخطبوط'],['crab','أبو الجنيب','سرطان البحر'],['frog','عكركة','ضفدع'],['croc','تمساح'],['hippo','فرس النهر'],['turtle','سلحفاة'],['seahorse','حصان البحر'],['jelly','قنديل البحر'],['gull','نورس'],['walrus','فظ البحر'],['shrimp','روبيان']]]];
const ANQ=()=>G2('اختار حيوان واسمع صوته','اختاري حيوان واسمعي صوته');
SCR.animals=(v,a)=>{const z=(a&&a.z)||0,Z=ZONES[z];
  v.innerHTML=`<h2 class=t>أصوات الحيوانات</h2><div class=zones>${ZONES.map((x,i)=>`<button class="${i===z?'on':''}" style="--c:${x[2]}"><img src="img/an_${x[3]}.webp" alt="">${x[1]}</button>`).join('')}</div>
  <div class=angrid>${Z[4].map((n,i)=>`<button class=an style="animation-delay:${Math.min(i,12)*.03}s"><img src="img/an_${n[0]}.webp" alt=""><b>${n[1]}</b></button>`).join('')}</div>`;
  bind(v,'.zones button',(e,i)=>go('animals',{z:i},1));
  bind(v,'.an',(e,i)=>openAnimal(z,i));
  LEAVE.push(()=>{const o=$('.anbig');o&&o.remove()});if(!a)say(ANQ())};
function openAnimal(z,i){const o=document.createElement('div');document.body.appendChild(o);
  const show=async k=>{stop();const t=tok,L=ZONES[z][4];i=(k+L.length)%L.length;const n=L[i];
    o.className='anbig '+ZONES[z][0];
    o.innerHTML=`<button class="rb x" aria-label="سد">${ic('close')}</button><div class=rings><i></i><i></i><i></i></div><div class=pic><img src="img/an_${n[0]}.webp" alt=""></div><h1>${n[1]}</h1>${n[2]?`<div class=an2>${n[2]}</div>`:''}
     <div class=row><button class=rb data-a=p aria-label="السابق" style="--c:#7440ff">${ic('next')}</button><button class="rb big" data-a=r aria-label="مرة ثانية" style="--c:#ff8a1f">${ic('speaker')}</button><button class=rb data-a=n aria-label="التالي" style="--c:#7440ff">${ic('prev')}</button></div>`;
    $('.x',o).onclick=()=>{stop();o.remove()};$('[data-a=n]',o).onclick=()=>show(i+1);$('[data-a=p]',o).onclick=()=>show(i-1);$('[data-a=r]',o).onclick=()=>show(i);
    $('.pic',o).onclick=()=>show(i);
    o.classList.add('name');await sayW(n[1]);if(t!==tok)return;await sleep(180);if(t!==tok)return;
    o.classList.remove('name');o.classList.add('snd');await playSrc('snd/'+n[0]+'.mp3');if(t===tok)o.classList.remove('snd')};
  o._close=()=>{stop();o.remove()};S.an=S.an||{};S.an[ZONES[z][4][i][0]]=1;save();checkBadges();show(i)}
