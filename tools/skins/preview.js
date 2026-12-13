/* renders skins/pv/<id>.jpg, <id>-2.jpg, <id>-3.jpg (home screen: three moments) and <id>-s.jpg (settings) for every interface,
   with demo data (weather, matches, news) so each one shows what it looks like when it is full.
   serves: the app assets on :8765 and skins/ on :8766 (npx http-server). node tools/skins/preview.js [id ...] ; python converts /tmp/sk/*.png to jpg */
const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
const seed=()=>{
  const now=Date.now(),H=3600000,iso=d=>new Date(now+d).toISOString();
  const m=(id,lg,h,a,d,live)=>({id:id,league:lg,date:iso(d),state:live?'in':'pre',clock:live?'67':'',home:{name:h,score:live?'2':'',logo:''},away:{name:a,score:live?'1':'',logo:''}});
  localStorage.setItem('matchesCache',JSON.stringify({t:now,list:[m('1','الدوري الإنجليزي','ليفربول','تشيلسي',-0.5*H,1),m('2','الدوري الإسباني','ريال مدريد','برشلونة',5*H),m('3','دوري أبطال أوروبا','بايرن ميونخ','آرسنال',29*H),m('4','الدوري الإيطالي','إنتر','ميلان',50*H)]}));
  const d=[];for(let i=0;i<4;i++){const t=new Date(now+i*86400000);d.push(t.toISOString().slice(0,10))}
  localStorage.setItem('wxCache',JSON.stringify({t:now,city:0,d:{current:{temperature_2m:24,weather_code:1},daily:{time:d,weather_code:[1,2,3,61],temperature_2m_max:[26,27,25,22],temperature_2m_min:[14,15,13,12]}}}));
  const it=[['التحالف يطلق عملية عسكرية بعد هجوم على ميناء','تغطية لأهم الأحداث في المنطقة'],['ارتفاع أسعار النفط مع توقعات بزيادة الطلب','الأسواق العالمية تترقب'],['افتتاح مشروع جديد لتطوير شبكة الكهرباء','وزارة الكهرباء تعلن'],['منتخب العراق يستعد لمواجهة مهمة','تدريبات مكثفة']].map(x=>({t:x[0],s:x[1],img:'',d:'٥ كانون الأول'}));
  ['arabic','club'].forEach(k=>localStorage.setItem('newsCache_'+k,JSON.stringify({t:now,items:it})));
};
(async()=>{
  const cat=JSON.parse(fs.readFileSync('/home/user/clean-tv/skins/index.json','utf8')).list.map(x=>x.id);
  const b=await chromium.launch();fs.mkdirSync('/tmp/sk',{recursive:true});
  const p0=await b.newPage();await p0.goto('http://localhost:8765/index.html');
  const all=await p0.evaluate(()=>NX.list.map(x=>x[0]));await p0.close();
  const ids=process.argv.length>2?process.argv.slice(2):all.concat(cat);
  for(const id of ids){
    const p=await b.newPage({viewport:{width:1920,height:1080}});
    p.on('pageerror',e=>console.log(id,'ERR',e.message.slice(0,120)));
    await p.addInitScript(seed);
    await p.goto('http://localhost:8765/index.html?preview=1');await p.waitForTimeout(1800);
    await p.evaluate(()=>{NX.store.base='http://localhost:8766/'});
    if(cat.includes(id)){const js=fs.readFileSync('/home/user/clean-tv/skins/'+id+'.js','utf8');await p.evaluate(j=>{(0,eval)(j)},js);}
    await p.evaluate(id=>{var b=document.getElementById('boot');if(b)b.remove();var s=window.__getSettings();s.skin=id;s.nxBg='skin';NX.use(id);NX.refresh(true)},id);
    await p.waitForTimeout(1800);
    await p.screenshot({path:'/tmp/sk/'+id+'.png'});
    for(const [n,keys] of [['2',['ArrowLeft','ArrowLeft']],['3',['ArrowDown','ArrowDown','ArrowRight']]]){
      for(const k of keys){await p.keyboard.press(k);await p.waitForTimeout(350)}
      await p.waitForTimeout(500);await p.screenshot({path:'/tmp/sk/'+id+'-'+n+'.png'});
    }
    await p.evaluate(()=>{NXS.open('home')});await p.waitForTimeout(1200);
    await p.screenshot({path:'/tmp/sk/'+id+'-s.png'});
    await p.close();
  }
  await b.close();
})();
