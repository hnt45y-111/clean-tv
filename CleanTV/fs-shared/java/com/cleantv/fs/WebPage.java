package com.cleantv.fs;

/** The page any browser on the same Wi-Fi gets at http://<ip>:8790 — the device's code, then its files: download and upload. */
final class WebPage {
    private WebPage() { }
    static String esc(String s) { return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"); }
    static String html(String name) {
        return "<!doctype html><html lang=ar dir=rtl><head><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>" + esc(name) + " · مدير الملفات</title><style>"
            + ":root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;font:16px system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;background:#141a26;color:#e8edf5}"
            + "header{display:flex;align-items:center;gap:12px;padding:18px 20px;background:#1b2231;position:sticky;top:0;z-index:2}header b{font-size:20px}header small{color:#8e9bb0;margin-inline-start:auto}"
            + "main{max-width:1100px;margin:0 auto;padding:16px}.card{background:#202a3b;border:1px solid #2c3850;border-radius:14px;padding:18px}"
            + "input,button{font:inherit;border-radius:10px;border:1px solid #33415c;background:#18202e;color:#e8edf5;padding:10px 14px}button{background:#2b3a52;cursor:pointer}button.p{background:#3ab7f5;color:#0c1420;border-color:#3ab7f5;font-weight:700}"
            + "#crumb{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 14px;color:#8e9bb0}#crumb a{color:#8e9bb0;cursor:pointer}#crumb a:last-child{color:#fff;font-weight:700}"
            + "#list{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px}.it{background:#202a3b;border:1px solid #2c3850;border-radius:14px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column}"
            + ".it:hover{border-color:#3ab7f5}.th{height:110px;display:flex;align-items:center;justify-content:center;background:#1a2231;font-size:44px}.th img{width:100%;height:100%;object-fit:cover}"
            + ".nm{padding:10px 12px 2px;word-break:break-all;font-weight:600;font-size:14px}.sz{padding:0 12px 10px;color:#8e9bb0;font-size:12px}#bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:6px}"
            + "#prog{color:#3ab7f5;font-size:14px}</style></head><body><header><b>📁 " + esc(name) + "</b><small>مدير الملفات</small></header><main>"
            + "<div id=login class=card><p>اكتب رمز الربط الظاهر على الجهاز (صفحة «الشبكة» بمدير الملفات):</p><input id=code inputmode=numeric maxlength=6 placeholder='000000'> <button class=p onclick=pair()>دخول</button> <span id=lerr></span></div>"
            + "<div id=app hidden><div id=bar><button onclick=up()>⬆ رفع ملفات لهذا المجلد</button><input type=file id=fi multiple hidden onchange=send(this.files)><span id=prog></span></div><div id=crumb></div><div id=list></div></div>"
            + "<script>var K=localStorage.fsk||'',P='',R=[];function $(i){return document.getElementById(i)}"
            + "function api(m,a){return fetch('/fs/api?m='+m+'&a='+encodeURIComponent(JSON.stringify(a||{}))+'&k='+K).then(function(r){if(r.status==403){localStorage.fsk='';location.reload()}return r.json()})}"
            + "function pair(){fetch('/fs/pair',{method:'POST',body:JSON.stringify({code:$('code').value.trim()})}).then(function(r){return r.json().then(function(j){if(!r.ok){$('lerr').textContent='الرمز غلط';return}K=localStorage.fsk=j.key;start()})})}"
            + "function sz(b){if(b==null)return'';var u=['B','KB','MB','GB','TB'],i=0;while(b>=1024&&i<4){b/=1024;i++}return(i?b.toFixed(1):b)+' '+u[i]}"
            + "function ic(k){return{video:'🎬',audio:'🎵',image:'🖼',apk:'🤖',doc:'📄',zip:'🗜'}[k]||'📄'}"
            + "function start(){$('login').hidden=true;$('app').hidden=false;api('roots').then(function(r){R=r;if(!P)P=r[0].p;go(P)})}"
            + "function go(p){P=p;api('list',{p:p}).then(function(j){var root=R.filter(function(r){return p.indexOf(r.p)==0})[0]||R[0],rel=p.slice(root.p.length).split('/').filter(Boolean),acc=root.p,h='<a onclick=\"go(\\''+root.p+'\\')\">'+(root.n||'الذاكرة الداخلية')+'</a>';"
            + "rel.forEach(function(s){acc+='/'+s;h+=' / <a data-p=\"'+encodeURIComponent(acc)+'\" onclick=\"go(decodeURIComponent(this.dataset.p))\">'+s+'</a>'});$('crumb').innerHTML=h;"
            + "var l=(j.items||[]).sort(function(a,b){return(b.d||0)-(a.d||0)||a.n.localeCompare(b.n)}),o='';l.forEach(function(e){var t=e.d?'📁':(e.k=='image'||e.k=='video'||e.k=='apk'?'<img loading=lazy src=\"/fs/thumb?s=320&k='+K+'&p='+encodeURIComponent(e.p)+'\" onerror=\"this.replaceWith(\\''+ic(e.k)+'\\')\">':ic(e.k));"
            + "o+='<div class=it data-p=\"'+encodeURIComponent(e.p)+'\" data-d='+(e.d||0)+'><div class=th>'+t+'</div><div class=nm>'+e.n.replace(/</g,'&lt;')+'</div><div class=sz>'+(e.d?e.c+' عنصر':sz(e.s))+'</div></div>'});$('list').innerHTML=o||'<p>المجلد فاضي</p>'})}"
            + "document.addEventListener('click',function(ev){var it=ev.target.closest('.it');if(!it)return;var p=decodeURIComponent(it.dataset.p);if(it.dataset.d=='1')go(p);else location.href='/fs/get?dl=1&k='+K+'&p='+encodeURIComponent(p)});"
            + "function up(){$('fi').click()}function send(fs){var l=[].slice.call(fs),i=0;(function nx(){if(i>=l.length){$('prog').textContent='تم الرفع ✓';go(P);return}var f=l[i++];$('prog').textContent='يرفع '+f.name+' ('+i+'/'+l.length+')';"
            + "fetch('/fs/put?k='+K+'&d='+encodeURIComponent(P)+'&n='+encodeURIComponent(f.name)+'&t='+f.lastModified,{method:'PUT',headers:{'X-From':'متصفح'},body:f}).then(nx,function(){$('prog').textContent='فشل رفع '+f.name})})()}"
            + "if(K)start();</script></main></body></html>";
    }
}
