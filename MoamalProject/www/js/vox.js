/* ================= voice changer: works on the device, no internet =================
   The recording is cut into single pitch periods and rebuilt (PSOLA), so the pitch and the size of the throat change separately. */
const VSR=32000;
/* hz: middle pitch of the new voice (0 = as spoken) | f: throat size, below 1 is a bigger body | r: how much the melody moves | t: slower >1 | tr: shaking [Hz, depth] | fx: finishing effect */
const VOXES=[
 {k:'man',n:'رجّال',hz:118,f:.8},{k:'big',n:'رجّال ضخم',hz:84,f:.69,t:1.06,fx:'low'},{k:'grandpa',n:'جدو',hz:128,f:.79,t:1.14,tr:[5.2,.045],br:.05,fx:'old'},{k:'grandma',n:'بيبي العجوز',hz:232,f:.92,t:1.12,tr:[5.8,.06],br:.05,fx:'old'},
 {k:'woman',n:'امرأة',hz:212,f:.93,r:1.15},{k:'girl',n:'بنية',hz:345,f:1.13,r:1.2},{k:'boy',n:'ولد',hz:285,f:1.04},{k:'baby',n:'طفل صغير',hz:455,f:1.32,r:1.35,t:1.05},
 {k:'giant',n:'عملاق',hz:60,f:.58,t:1.16,fx:'cave'},{k:'squirrel',n:'سنجاب',hz:640,f:1.55,r:1.2,t:.84},{k:'robot',n:'رجل آلي',hz:120,f:.92,r:0,fx:'robot'},{k:'monster',n:'وحش',hz:72,f:.64,t:1.05,fx:'growl'},
 {k:'alien',n:'فضائي',hz:300,f:1.22,tr:[7,.16],fx:'alien'},{k:'ghost',n:'شبح',hz:250,f:.95,t:1.2,tr:[2.4,.09],br:.12,fx:'ghost'},{k:'phone',n:'تلفون قديم',hz:0,f:1,fx:'phone'}];
/* pitch every 10 ms (0 = no voice) */
function voxPitch(x,sr){const D=4,n=x.length/D|0,y=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let k=0;k<D;k++)s+=x[i*D+k];y[i]=s/D}
  const fs=sr/D,hop=fs*.01|0,W=fs*.026|0,lo=fs/650|0,hi=fs/75|0,out=[],m=Math.max(0,((n-W-hi)/hop|0));let peak=0;for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(y[i]));const d=new Float32Array(hi+2);
  for(let j=0;j<m;j++){const o=j*hop;let e=0;for(let i=0;i<W;i++)e+=y[o+i]*y[o+i];if(Math.sqrt(e/W)<peak*.035){out.push(0);continue}
    let run=0,best=0,bv=1;d[0]=1;for(let L=1;L<=hi+1;L++){let s=0;for(let i=0;i<W;i+=2){const q=y[o+i]-y[o+i+L];s+=q*q}run+=s;d[L]=run?s*L/run:1}
    for(let L=lo;L<=hi;L++){if(d[L]<.16&&d[L]<=d[L+1]&&d[L]<=d[L-1]){best=L;bv=d[L];break}if(d[L]<bv){bv=d[L];best=L}}
    if(bv>.38||best<=lo||best>=hi){out.push(0);continue}const a=d[best-1],b=d[best],c=d[best+1],k=a-2*b+c;out.push(fs/(best+(k?.5*(a-c)/k:0)))}
  /* one jump frame between two steady ones is an octave slip */
  for(let j=2;j<out.length-2;j++){const s=out.slice(j-2,j+3).filter(Boolean).sort((a,b)=>a-b),md=s[s.length>>1];if(out[j]&&md&&(out[j]>md*1.6||out[j]<md/1.6))out[j]=md}
  return out}
function voxTrim(x,sr){const h=sr*.02|0;let pk=0;for(const v of x)pk=Math.max(pk,Math.abs(v));if(pk<.004)return null;let a=0,b=x.length;const loud=o=>{let s=0;for(let i=o;i<o+h&&i<x.length;i++)s+=x[i]*x[i];return Math.sqrt(s/h)>pk*.045};while(a<b-h&&!loud(a))a+=h;while(b>a+h&&!loud(b-h))b-=h;a=Math.max(0,a-h*3);b=Math.min(x.length,b+h*5);
  const y=x.slice(a,b),g=.82/pk;for(let i=0;i<y.length;i++)y[i]*=g;return y}
function voxShift(x,sr,p){const F=voxPitch(x,sr),hop=sr*.01,v=F.filter(Boolean).sort((a,b)=>a-b),med=v.length?v[v.length>>1]:0,T=p.t||1,f=p.f||1,r=p.r??1,n=x.length,N=Math.round(n*T)+sr*.05|0,out=new Float32Array(N),w=new Float32Array(N);
  /* marks: one per voice period, sitting on the loudest point of the period */
  const M=[];let i=0;const at=s=>F[Math.min(F.length-1,Math.max(0,s/hop|0))]||0;
  while(i<n){const h=at(i),P=h?sr/h:sr*.008;if(h){const c=M.length&&M[M.length-1].v?M[M.length-1].i+P:i+P/2,R=P*(M.length&&M[M.length-1].v?.22:.5);let bi=Math.round(c),bv=-1;for(let k=Math.max(0,c-R|0);k<=c+R&&k<n;k++)if(x[k]>bv){bv=x[k];bi=k}if(M.length&&bi<=M[M.length-1].i)bi=M[M.length-1].i+Math.round(P);M.push({i:bi,P,v:1});i=bi+P*.55}else{M.push({i:i+P/2|0,P,v:0});i+=P}}
  if(!M.length)return x;let t=0,m=0,ph=0;
  while(t<N){const src=t/T;while(m<M.length-1&&Math.abs(M[m+1].i-src)<=Math.abs(M[m].i-src))m++;const g=M[m],h=sr/g.P;let step=g.P,G=g.P;
    if(g.v&&p.hz&&med){let q=p.hz*Math.pow(h/med,r);if(p.tr){q*=1+p.tr[1]*Math.sin(6.283*p.tr[0]*t/sr)+(p.br?(Math.random()-.5)*p.tr[1]*.5:0)}step=sr/Math.min(1100,Math.max(45,q))}
    /* a low voice needs longer pieces than one period, or it turns into a buzz */
    const L=Math.min(G*1.35,Math.max(G,step*f*.92))/f,a=Math.max(0,Math.ceil(t-L)),b=Math.min(N-1,Math.floor(t+L));
    for(let k=a;k<=b;k++){const u=g.i+(k-t)*f,j=Math.floor(u);if(j<0||j>=n-1)continue;const z=.5+.5*Math.cos(Math.PI*(k-t)/L),fr=u-j;out[k]+=(x[j]*(1-fr)+x[j+1]*fr)*z;w[k]+=z}
    t+=step}
  let pk=1e-4,e=0;for(let k=0;k<N;k++){if(w[k]>.6)out[k]/=w[k];else out[k]/=.6}
  if(p.br){let env=0,q=0;for(let k=0;k<N;k++){env+=(Math.abs(out[k])-env)*.002;q+=((Math.random()*2-1)-q)*.5;out[k]+=q*env*p.br*14}}
  for(let k=0;k<N;k++)pk=Math.max(pk,Math.abs(out[k]));for(let k=0;k<N;k++)out[k]*=.8/pk;return out}
function voxVerb(c,sec,dec){const b=c.createBuffer(2,sec*c.sampleRate|0,c.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,dec)}const v=c.createConvolver();v.buffer=b;return v}
const voxCurve=k=>{const c=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;c[i]=Math.tanh(x*k)/Math.tanh(k)}return c};
async function voxFx(y,sr,fx){const tail={cave:1.3,ghost:2,robot:.15}[fx]||.05,C=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=new C(1,y.length+tail*sr|0,sr),b=c.createBuffer(1,y.length,sr);b.copyToChannel?b.copyToChannel(y,0):b.getChannelData(0).set(y);
  const s=c.createBufferSource();s.buffer=b;const out=c.createDynamicsCompressor();out.threshold.value=-16;out.ratio.value=4;const G=c.createGain();G.gain.value=1.25;out.connect(G);G.connect(c.destination);
  const F=(t,f,g,q)=>{const n=c.createBiquadFilter();n.type=t;n.frequency.value=f;if(g!=null)n.gain.value=g;if(q!=null)n.Q.value=q;return n},gain=v=>{const n=c.createGain();n.gain.value=v;return n},chain=(...n)=>{for(let i=0;i<n.length-1;i++)n[i].connect(n[i+1]);return n[n.length-1]},shape=k=>{const n=c.createWaveShaper();n.curve=voxCurve(k);n.oversample='2x';return n},
    ring=(f,d)=>{const g=c.createGain();g.gain.value=1-d;const o=c.createOscillator(),k=c.createGain();o.frequency.value=f;k.gain.value=d;o.connect(k);k.connect(g.gain);o.start();return g};
  const hp=F('highpass',fx==='low'||fx==='cave'||fx==='growl'?45:90);s.connect(hp);
  if(fx==='low')chain(hp,F('lowshelf',170,6),out);
  else if(fx==='old')chain(hp,F('peaking',1500,4,.8),F('lowpass',5200),out);
  else if(fx==='cave'){const v=voxVerb(c,1.2,2.6),w=gain(.42);const l=chain(hp,F('lowshelf',150,7));l.connect(out);chain(l,v,w,out)}
  else if(fx==='ghost'){const v=voxVerb(c,1.9,1.8),w=gain(.75),d=gain(.5);const l=chain(hp,F('highpass',240));chain(l,d,out);chain(l,v,w,out)}
  else if(fx==='robot'){const r=ring(52,.42),m=gain(.55);chain(hp,r,out);for(const ms of [7,11,16]){const d=c.createDelay(.1);d.delayTime.value=ms/1000;const f=gain(.45);r.connect(d);d.connect(f);f.connect(d);chain(d,m,F('peaking',1800,6,1),out)}}
  else if(fx==='growl'){const l=chain(hp,F('lowshelf',180,8),shape(4.5),F('lowpass',3600));l.connect(out);chain(hp,ring(33,.6),gain(.6),out)}
  else if(fx==='growl2'){const l=chain(hp,ring(27,.55),F('peaking',900,6,1));l.connect(out)}
  else if(fx==='duck'){const l=chain(hp,shape(3.2),F('peaking',1350,11,1.6),F('highpass',260),ring(140,.18));l.connect(out)}
  else if(fx==='alien'){const d=c.createDelay(.05),o=c.createOscillator(),k=gain(.0035);d.delayTime.value=.009;o.frequency.value=.9;o.connect(k);k.connect(d.delayTime);o.start();const l=chain(hp,ring(88,.35));l.connect(out);chain(l,d,gain(.7),out)}
  else if(fx==='phone')chain(hp,F('highpass',480,null,.9),F('highpass',480,null,.7),shape(3),F('lowpass',2700,null,1.1),F('peaking',1500,5,1.2),out);
  else hp.connect(out);
  s.start();return new Promise((ok,no)=>{c.oncomplete=e=>{const d=e.renderedBuffer.getChannelData(0);let pk=.01;for(let i=0;i<d.length;i++)pk=Math.max(pk,Math.abs(d[i]));for(let i=0;i<d.length;i++)d[i]*=.96/pk;ok(e.renderedBuffer)};const q=c.startRendering();q&&q.catch&&q.catch(no)})}
/* mono recording at any rate -> VSR */
async function voxResample(x,sr){if(sr===VSR)return x;const C=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=new C(1,Math.ceil(x.length*VSR/sr),VSR),b=c.createBuffer(1,x.length,sr);b.getChannelData(0).set(x);const s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.start();const r=await new Promise((ok,no)=>{c.oncomplete=e=>ok(e.renderedBuffer);const q=c.startRendering();q&&q.catch&&q.catch(no)});return r.getChannelData(0)}
async function voxMake(x,p){const y=p.hz||p.f!==1||p.t?voxShift(x,VSR,p):x;return voxFx(y,VSR,p.fx)}
/* open the microphone; on(chunk, level) runs for every piece of sound. Echo cancelling is off: with it, phones play the answer very quietly */
async function voxMic(on){const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:true,autoGainControl:true}}),a=ac();if(a.state!=='running')try{await a.resume()}catch(e){}
  const s=a.createMediaStreamSource(st),n=a.createScriptProcessor(2048,1,1),z=a.createGain();z.gain.value=0;s.connect(n);n.connect(z);z.connect(a.destination);n.onaudioprocess=e=>{const d=e.inputBuffer.getChannelData(0);let q=0;for(let i=0;i<d.length;i++)q+=d[i]*d[i];on(new Float32Array(d),Math.sqrt(q/d.length))};
  return{sr:a.sampleRate,close(){n.onaudioprocess=null;try{s.disconnect();n.disconnect()}catch(e){}st.getTracks().forEach(t=>t.stop())}}}
const voxJoin=c=>{const r=new Float32Array(c.reduce((a,b)=>a+b.length,0));let o=0;c.forEach(b=>{r.set(b,o);o+=b.length});return r};
/* play a finished buffer; lv(0..1) follows its loudness for lips and bars */
function voxPlay(buf,lv){return new Promise(res=>{const a=ac();if(!a)return res();const s=a.createBufferSource();s.buffer=buf;s.connect(a.destination);const d=buf.getChannelData(0),t0=a.currentTime+.02;let end=0,raf;const fin=()=>{if(end)return;end=1;cancelAnimationFrame(raf);lv&&lv(0);try{s.stop()}catch(e){}res()};
  (function f(){if(end)return;const i=(a.currentTime-t0)*buf.sampleRate|0;if(lv&&i>=0){let q=0;for(let k=i;k<i+700&&k<d.length;k++)q+=d[k]*d[k];lv(Math.min(1,Math.sqrt(q/700)*4.2),i/d.length)}raf=requestAnimationFrame(f)})();
  curRes=fin;s.onended=fin;s.start(t0);setTimeout(fin,buf.duration*1000+600)})}
function voxWav(b){const d=b.getChannelData(0),v=new DataView(new ArrayBuffer(44+d.length*2)),w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));w(0,'RIFF');v.setUint32(4,36+d.length*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,b.sampleRate,true);v.setUint32(28,b.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,d.length*2,true);for(let i=0;i<d.length;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,d[i]))*32767,true);return new Blob([v],{type:'audio/wav'})}
const NOMIC=e=>e&&e.name==='NotAllowedError'?'لازم تسمح للمايك. اطلب من ماما أو بابا يفعّلوه من إعدادات التلفون':'ما لكينا مايك بهذا الجهاز';

const VOXQ=()=>G2('دوّس على المايك واحچي','دوّسي على المايك واحچي'),VOXP=()=>G2('هسه اختار صوت','هسه اختاري صوت');
let VOXIN=null;
SCR.vox=v=>{let mic=null,ch=[],len=0,busy=0,sel=null,cache={},alive=true;
  v.innerHTML=`<h2 class=t>مغيّر الأصوات</h2><div class=vxtop><button class=vxmic id=vm aria-label="سجّل">${ic('mic')}</button><div class=vxbars>${'<i></i>'.repeat(24)}</div><div class=vxs id=vs></div></div>
   <div class="vxg ${VOXIN?'':'off'}">${VOXES.map((p,i)=>`<button class=vx data-i=${i}><span><img src="img/vx_${p.k}.webp" alt=""></span><b>${p.n}</b></button>`).join('')}</div>
   <div class=row><button class="btn b-w sm" id=vo ${VOXIN?'':'hidden'}>${ic('play')} صوتي الأصلي</button></div>`;
  const vm=$('#vm'),bars=$$('.vxbars i',v),st=t=>$('#vs').textContent=t,bar=l=>{for(let i=bars.length-1;i>0;i--)bars[i].style.height=bars[i-1].style.height;bars[0].style.height=6+l*46+'px'},calm=()=>bars.forEach(b=>b.style.height='6px');calm();
  st(VOXIN?VOXP():VOXQ());
  let ended=0;const end=async()=>{if(!mic)return;ended=Date.now();const m=mic;mic=null;m.close();vm.classList.remove('on');vm.innerHTML=ic('mic');calm();const raw=voxJoin(ch);ch=[];const x=voxTrim(await voxResample(raw,m.sr),VSR);if(!alive)return;
    if(!x||x.length<VSR*.25){st(G2('ما سمعتك زين، احچي بصوت أعلى','ما سمعتج زين، احچي بصوت أعلى'));SFX.bad();return}
    VOXIN=x;cache={};$('.vxg',v).classList.remove('off');$('#vo').hidden=false;st(VOXP());SFX.ok();play(sel==null?0:sel)};
  vm.onclick=async()=>{if(busy||Date.now()-ended<700)return;if(mic)return end();stop();busy=1;ch=[];len=0;try{mic=await voxMic((d,l)=>{if(!mic)return;ch.push(d);len+=d.length;bar(Math.min(1,l*7));if(len>mic.sr*12)end()})}catch(e){st(NOMIC(e));busy=0;return}busy=0;if(!alive){mic.close();return}vm.classList.add('on');vm.innerHTML=ic('stop');st(G2('احچي هسه، وبعدها دوّس حتى توقف','احچي هسه، وبعدها دوّسي حتى توقف'))};
  const els=$$('.vx',v);
  async function play(i){if(!VOXIN)return;stop();const t=tok;sel=i;els.forEach((e,j)=>e.classList.toggle('on',j===i));els[i].classList.add('load');let b=cache[i];if(!b){await sleep(20);try{b=cache[i]=await voxMake(VOXIN,VOXES[i])}catch(e){console.warn(e)}}els[i].classList.remove('load');if(t!==tok||!alive||!b)return;
    const im=$('img',els[i]);await voxPlay(b,l=>{bar(l);im.style.transform=`scale(${1+l*.12},${1+l*.2}) rotate(${(l*8*Math.sin(performance.now()/90)).toFixed(1)}deg)`});im.style.transform='';calm()}
  els.forEach((e,i)=>e.onclick=()=>{if(mic)return;if(!VOXIN){shake(vm);say(VOXQ(),false);return}SFX.pop();play(i)});
  $('#vo').onclick=()=>{if(mic||!VOXIN)return;stop();const a=ac(),b=a.createBuffer(1,VOXIN.length,VSR);b.getChannelData(0).set(VOXIN);els.forEach(e=>e.classList.remove('on'));voxPlay(b,bar).then(calm)};
  LEAVE.push(()=>{alive=false;if(mic){mic.close();mic=null}});say(VOXIN?VOXP():VOXQ(),false)};
