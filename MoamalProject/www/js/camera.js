/* ================= camera: face filters + animal bodies (everything stays on the device) ================= */
/* prop: [key, name, anchor, width in face-widths, dx, dy in face-heights] */
const PROPS=[['bunny','أرنب','top',1.35,0,-.42],['cat','بزونة','top',1.35,0,-.1],['dog','جرو','face',1.85,0,-.06],['crown','تاج','top',1.15,0,-.2],['party','عيد ميلاد','top',.95,0,-.36],['flowers','ورد','top',1.3,0,-.06],['stars','نجوم','eyes',1.12,0,0],['goggles','سباح','eyes',1.12,0,0],['mask','بطل','eyes',1.18,0,.01],['mustache','شوارب','lip',.72,0,0],['pirate','قرصان','top',1.55,0,-.12],['tophat','ساحر','top',1.4,0,-.34]];
const TONES=[['bw','أبيض وأسود','grayscale(1) contrast(1.1)'],['old','قديم','sepia(.85) contrast(1.05)'],['pop','ألوان قوية','saturate(2.1) contrast(1.12)'],['ice','ثلج','hue-rotate(170deg) saturate(1.15)'],['pink','وردي','sepia(.35) hue-rotate(290deg) saturate(1.9)']];
const HOLES={bear:[0.3424, 0.0752, 0.3086, 0.2852],cat:[0.3255, 0.0869, 0.3346, 0.2822],dino:[0.349, 0.0869, 0.2878, 0.2861],elephant:[0.3451, 0.1104, 0.3086, 0.293],fox:[0.3542, 0.126, 0.2852, 0.2773],lion:[0.3281, 0.0938, 0.3242, 0.3047],monkey:[0.3216, 0.082, 0.3503, 0.3184],panda:[0.3281, 0.1016, 0.332, 0.3057],rabbit:[0.3659, 0.2021, 0.2773, 0.2607],shark:[0.2956, 0.2285, 0.4062, 0.373],sheep:[0.349, 0.0986, 0.2956, 0.293],tiger:[0.3255, 0.0576, 0.3138, 0.2979]};
const HNAMES=[['lion','أسد'],['tiger','نمر'],['cat','بزونة'],['rabbit','أرنب'],['panda','باندا'],['bear','دب'],['fox','ثعلب'],['monkey','شادي'],['elephant','فيل'],['sheep','خروف'],['shark','قرش'],['dino','ديناصور']];
const CAMQ=()=>G2('ابتسم! يلا نتصور','ابتسمي! يلا نتصور');
let FL=null,FLp=null;
function faceModel(){return FLp||(FLp=(async()=>{const m=await import(new URL('mp/vision_bundle.mjs',document.baseURI).href);const base=new URL('mp/',document.baseURI).href;
  const fs={wasmLoaderPath:base+'wasm/vision_wasm_internal.js',wasmBinaryPath:base+'wasm/vision_wasm_internal.wasm'};
  const mk=d=>m.FaceLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:base+'face_landmarker.task',delegate:d},runningMode:'VIDEO',numFaces:1});
  try{FL=await mk('CPU')}catch(e){FL=await mk('GPU')}return FL})().catch(e=>{console.warn('face model',e);FLp=null;return null}))}
const IMGC={};const cimg=src=>IMGC[src]||(IMGC[src]=(()=>{const i=new Image();i.src=src;return i})());
SCR.camera=v=>{v.innerHTML='';const W=900,H=1200;let tab='f',sel='bunny',facing='user',stream=null,on=true,raf=0,lm=null,seen=0,lastT=-1,busy=0;
  const o=document.createElement('div');o.className='cam';
  o.innerHTML=`<div class=stage><canvas class=out width=${W} height=${H}></canvas><div class=msg>${owl('hi')}<span>لحظة، دا نفتح الكاميرا</span></div><div class=top><button class=rb data-a=x style="--c:#ff4d5e" aria-label="رجوع">${ic('close')}</button><button class=rb data-a=flip style="--c:#2f8bff" aria-label="بدّل الكاميرا">${ic('flip')}</button></div></div>
   <div class=foot><div class=ctabs><button data-t=f class=on>فلاتر</button><button data-t=a>حيوانات</button></div><div class=strip></div><div class=shut><button class=go aria-label="صوّر"></button></div></div>`;
  document.body.appendChild(o);const cv=$('canvas',o),x=cv.getContext('2d'),vid=document.createElement('video');vid.playsInline=true;vid.muted=true;
  const strip=$('.strip',o);
  const draw=()=>{const list=tab==='f'?[...PROPS.map(p=>[p[0],p[1],`<span class=th><img src="img/pr_${p[0]}.webp" alt=""></span>`]),...TONES.map(t=>[t[0],t[1],`<span class="th cov"><img src="img/ic_boy.webp" alt="" style="filter:${t[2]}"></span>`])]:HNAMES.map(h=>[h[0],h[1],`<span class="th cov"><img src="img/hole_${h[0]}.webp" alt=""></span>`]);
    if(!list.some(l=>l[0]===sel))sel=list[0][0];
    strip.innerHTML=list.map(l=>`<button data-k=${l[0]} class="${l[0]===sel?'on':''}">${l[2]}${l[1]}</button>`).join('');strip.scrollLeft=0;
    $$('button',strip).forEach(b=>b.onclick=()=>{sel=b.dataset.k;$$('button',strip).forEach(y=>y.classList.toggle('on',y===b))})};
  $$('.ctabs button',o).forEach(b=>b.onclick=()=>{tab=b.dataset.t;sel='';$$('.ctabs button',o).forEach(y=>y.classList.toggle('on',y===b));draw()});draw();
  const msg=t=>{const m=$('.msg',o);if(!t){m.style.display='none';return}m.style.display='';$('span:last-child',m).textContent=t};
  const halt=()=>{stream&&stream.getTracks().forEach(t=>t.stop());stream=null};
  async function start(){halt();lm=null;msg('لحظة، دا نفتح الكاميرا');
    try{const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:facing,width:{ideal:1280},height:{ideal:960}}});if(!on){s.getTracks().forEach(t=>t.stop());return}stream=s;vid.srcObject=s;await vid.play();msg('')}
    catch(e){if(on)msg(e&&e.name==='NotAllowedError'?'لازم تسمح للكاميرا حتى نتصور. اطلب من ماما أو بابا يفعّلوها من إعدادات التلفون':'ما لكينا كاميرا بهذا الجهاز')}}
  faceModel().then(()=>{if(on)seen=0});
  /* where the video frame lands on the canvas: cover, mirrored for the front camera */
  const fit=()=>{const vw=vid.videoWidth,vh=vid.videoHeight,s=Math.max(W/vw,H/vh);return{s,vw,vh,ox:(W-vw*s)/2,oy:(H-vh*s)/2}};
  const mir=()=>facing==='user';
  function track(){if(!FL||vid.readyState<2||vid.currentTime===lastT)return;lastT=vid.currentTime;let r;try{r=FL.detectForVideo(vid,performance.now())}catch(e){return}
    const p=r&&r.faceLandmarks&&r.faceLandmarks[0];if(!p){if(Date.now()-seen>500)lm=null;return}seen=Date.now();
    const vw=vid.videoWidth,vh=vid.videoHeight,P=i=>[p[i].x*vw,p[i].y*vh],mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const el=P(33),er=P(263),top=P(10),chin=P(152),l=P(234),rr=P(454);
    const n={c:mid(mid(top,chin),mid(l,rr)),eyes:mid(el,er),top,lip:mid(P(2),P(0)),a:Math.atan2(er[1]-el[1],er[0]-el[0]),w:Math.hypot(rr[0]-l[0],rr[1]-l[1]),h:Math.hypot(chin[0]-top[0],chin[1]-top[1])};
    if(!lm){lm=n;return}const k=.55,mix=(a,b)=>a+(b-a)*k;for(const q of ['c','eyes','top','lip'])lm[q]=[mix(lm[q][0],n[q][0]),mix(lm[q][1],n[q][1])];lm.a=mix(lm.a,n.a);lm.w=mix(lm.w,n.w);lm.h=mix(lm.h,n.h)}
  function paint(){if(vid.readyState<2||!vid.videoWidth)return;const f=fit(),m=mir();
    if(tab==='f'){const tone=TONES.find(t=>t[0]===sel);x.save();if(m){x.translate(W,0);x.scale(-1,1)}x.filter=tone?tone[2]:'none';x.drawImage(vid,f.ox,f.oy,f.vw*f.s,f.vh*f.s);x.restore();
      const p=PROPS.find(q=>q[0]===sel);if(p&&lm){const im=cimg('img/pr_'+p[0]+'.webp');if(!im.complete||!im.naturalWidth)return;
        const an=p[2]==='face'?lm.c:lm[p[2]],fw=lm.w*f.s,fh=lm.h*f.s;let ax=an[0]*f.s+f.ox;const ay=an[1]*f.s+f.oy;if(m)ax=W-ax;const w=fw*p[3];
        x.save();x.translate(ax,ay);x.rotate(m?-lm.a:lm.a);x.drawImage(im,-w/2+p[4]*fw,-w/2+p[5]*fh,w,w);x.restore()}}
    else{const im=cimg('img/hole_'+sel+'.webp'),h=HOLES[sel];if(!im.complete||!im.naturalWidth||!h)return;const hx=h[0]*W,hy=h[1]*H,hw=h[2]*W,hh=h[3]*H;
      const F=lm||{c:[f.vw/2,f.vh/2],a:0,w:Math.min(f.vw,f.vh)*.42,h:Math.min(f.vw,f.vh)*.56};
      const s=Math.max(hw/(F.w*.98),hh/(F.h*1.04));
      x.clearRect(0,0,W,H);x.save();x.beginPath();x.ellipse(hx+hw/2,hy+hh/2,hw/2+6,hh/2+6,0,0,7);x.clip();
      x.translate(hx+hw/2,hy+hh/2);if(m)x.scale(-1,1);x.rotate(-F.a);x.scale(s,s);x.translate(-F.c[0],-F.c[1]);x.drawImage(vid,0,0);x.restore();
      x.save();x.translate(hx+hw/2,hy+hh/2);x.scale(1,hh/hw);const g=x.createRadialGradient(0,0,hw*.4,0,0,hw*.52);g.addColorStop(0,'rgba(40,15,10,0)');g.addColorStop(1,'rgba(40,15,10,.5)');x.fillStyle=g;x.beginPath();x.arc(0,0,hw/2+6,0,7);x.fill();x.restore();
      x.drawImage(im,0,0,W,H)}}
  (function loop(){if(!on)return;raf=requestAnimationFrame(loop);if(document.hidden)return;track();paint()})();
  const close=()=>{if(!on)return;on=false;cancelAnimationFrame(raf);halt();o.remove()};LEAVE.push(close);
  $('[data-a=x]',o).onclick=()=>goBack();$('[data-a=flip]',o).onclick=()=>{facing=facing==='user'?'environment':'user';start()};
  const vis=()=>{if(document.hidden)halt();else if(on&&!stream)start()};document.addEventListener('visibilitychange',vis);LEAVE.push(()=>document.removeEventListener('visibilitychange',vis));
  $('.go',o).onclick=()=>{if(!stream||busy)return;busy=1;stop();const url=cv.toDataURL('image/jpeg',.92);tone(1500,.05,'square',.12);tone(900,.09,'square',.1,.07);
    $('.stage',o).insertAdjacentHTML('beforeend','<div class=flash></div>');setTimeout(()=>{const z=$('.flash',o);z&&z.remove()},500);
    const d=document.createElement('div');d.className='shot';d.innerHTML=`<img src="${url}" alt=""><div class=row><button class="btn b-g" data-s=1>احفظ الصورة</button><button class="btn b-w" data-s=0>صورة ثانية</button></div>`;o.appendChild(d);S.shots=(S.shots||0)+1;save();checkBadges();confetti(innerWidth/2,innerHeight/2,24);say(G2('الله! شكد حلو','الله! شكد حلوة'),false);
    $('[data-s="0"]',d).onclick=()=>{d.remove();busy=0};
    $('[data-s="1"]',d).onclick=()=>{let ok=true;const told=ok=>toast(ok?'📸':'⚠️',ok?'انحفظت الصورة بالاستوديو':'ما كدرنا نحفظ الصورة');window.__camSaved=told;const nm='moamal_'+Date.now()+'.jpg';if(window.AndroidCam){try{ok=AndroidCam.save(nm,url.split(',')[1])!==false}catch(e){ok=false}}else{const a=document.createElement('a');a.href=url;a.download=nm;a.click()}
      if(ok||!(AndroidCam.waiting&&AndroidCam.waiting()))told(ok);d.remove();busy=0}};
  start();say(CAMQ())};
