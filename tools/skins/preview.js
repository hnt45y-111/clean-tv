/* renders skins/pv/<id>.jpg (home screen) and skins/pv/<id>-s.jpg (settings) for every interface.
   needs: node + playwright + python PIL; serves the app assets on :8765 and the skins on :8766 (see the commands in the PR notes) */
const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{
  const cat=JSON.parse(fs.readFileSync('/home/user/clean-tv/skins/index.json','utf8')).list.map(x=>x.id);
  const b=await chromium.launch();fs.mkdirSync('/tmp/sk',{recursive:true});
  const p0=await b.newPage();await p0.goto('http://localhost:8765/index.html');
  const all=await p0.evaluate(()=>NX.list.map(x=>x[0]));await p0.close();
  const ids=process.argv.length>2?process.argv.slice(2):all.concat(cat);
  for(const id of ids){
    const p=await b.newPage({viewport:{width:1920,height:1080}});
    p.on('pageerror',e=>console.log(id,'ERR',e.message.slice(0,120)));
    await p.goto('http://localhost:8765/index.html');
    if(cat.includes(id)){const js=fs.readFileSync('/home/user/clean-tv/skins/'+id+'.js','utf8');await p.evaluate(j=>{(0,eval)(j)},js);}
    await p.evaluate(id=>{var s=window.__getSettings();s.skin=id;s.nxBg='skin';NX.use(id);NX.refresh(true)},id);
    await p.evaluate(()=>{var b=document.getElementById('boot');if(b)b.remove();});await p.waitForTimeout(1800);
    await p.screenshot({path:'/tmp/sk/'+id+'.png'});
    await p.evaluate(()=>{NXS.open('home')});await p.waitForTimeout(1200);
    await p.screenshot({path:'/tmp/sk/'+id+'-s.png'});
    await p.close();
  }
  await b.close();
})();
