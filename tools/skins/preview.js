/* usage: node pvshot.js id [id...]  -> /tmp/sk/<id>.jpg (1280x720 shot of the home screen with that interface) */
const {chromium}=require('/opt/node-tools/node_modules/playwright');const fs=require('fs');
(async()=>{const ids=process.argv.slice(2);fs.mkdirSync('/tmp/sk',{recursive:true});const b=await chromium.launch();
for(const id of ids){const p=await b.newPage({viewport:{width:1920,height:1080}});
p.on('pageerror',e=>console.log(id,'ERR',e.message.slice(0,150)));
let js='';try{js=fs.readFileSync('/home/user/clean-tv/skins/'+id+'.js','utf8')}catch(e){}
await p.addInitScript(([id])=>{try{var k=Object.keys(localStorage);var s=JSON.parse(localStorage.getItem('settings')||'{}');s.skin=id;s.v26=1;s.nxBg='skin';localStorage.setItem('settings',JSON.stringify(s));localStorage.setItem('cleantv.settings',JSON.stringify(s))}catch(e){}},[id]);
await p.goto('http://localhost:8765/index.html');
if(js){await p.evaluate(j=>{(0,eval)(j)},js);}
await p.evaluate(id=>{var s=window.__getSettings();s.skin=id;s.nxBg='skin';},id);
await p.waitForTimeout(500);
await p.evaluate(id=>{if(window.NX&&NX.has(id)){NX.use(id);NX.refresh(true)}},id);
await p.waitForTimeout(1800);
const on=await p.evaluate(()=>window.NX&&NX.id());
await p.screenshot({path:'/tmp/sk/'+id+'.png'});console.log(id,on);await p.close()}
await b.close()})();
