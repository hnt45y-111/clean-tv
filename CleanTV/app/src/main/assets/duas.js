/* «الأدعية والزيارات»: its own app next to the Quran (design 4: one big card in the middle, neighbours on both sides).
   Data: duasdata.js (window.DUAS / window.DUA_READERS). Playing goes through the same audio player as the Quran.
   app.js calls Duas.setup({...}) once, Duas.open() / Duas.key(k) / Duas.tap(el) / Duas.current().
   ES5 on purpose (old TV WebViews). */
(function () {
  'use strict';
  var H = null, root = null, built = false;
  var TABS = [['dua', 'الأدعية'], ['ziyara', 'الزيارات'], ['munajat', 'المناجاة'], ['taqib', 'التعقيبات'], ['ramadan', 'شهر رمضان'], ['hajj', 'الحج']];
  var st = { z: 'stage', tab: 0, idx: 0, rc: 0, btn: 1, list: [], cards: [], playing: null, timer: null, last: null };
  var rd = {};      // اختيار القارئ لكل دعاء (يُحفظ)
  var bars = [], barPos = -1;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(v) { return String(v).replace(/\d/g, function (d) { return AR.charAt(+d); }); }
  function fmt(sec) { sec = Math.max(0, Math.floor(sec || 0)); var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60; return ar((h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s).slice(-2)); }
  function readers() { return window.DUA_READERS || []; }
  function rname(id) { var r = readers(); for (var i = 0; i < r.length; i++) if (r[i][0] === id) return r[i][1]; return ''; }
  function short(name) { return name.replace(/^الشيخ\s+/, ''); }
  function url(t) { if (t[0] === 'SV') return 'https://shiavoice.com/stream-' + t[1]; if (t[0] === 'RAW') return 'https://raw.githubusercontent.com/hnt45y-111/clean-tv/main/duaaudio/' + t[1]; return 'https://archive.org/download/' + t[0] + '/' + encodeURIComponent(t[1]); }
  function dua(id) { var l = window.DUAS || []; for (var i = 0; i < l.length; i++) if (l[i][0] === id) return l[i]; return null; }
  function avail(d) { var o = [], r = readers(); for (var i = 0; i < r.length; i++) if (d[5][r[i][0]]) o.push(r[i][0]); return o; }
  function pick(d) { var a = avail(d), c = rd[d[0]]; return a.indexOf(c) >= 0 ? c : (a.indexOf(d[4]) >= 0 ? d[4] : a[0]); }

  function css() {
    var s = document.createElement('style');
    s.textContent =
      '#duasModal{background:linear-gradient(160deg,#0a2c25 0%,#04201b 45%,#020c0a 100%);color:#f3ead2;font-family:Plex,sans-serif;overflow:hidden}' +
      '#duasModal .dx-pat{position:absolute;left:50%;top:560px;width:1500px;height:1500px;margin:-750px 0 0 -750px;opacity:.09}' +
      '.dx-top{position:absolute;top:34px;right:80px;left:80px;height:70px;display:flex;align-items:center}' +
      '.dx-ttl{font-family:Amiri,serif;font-weight:700;font-size:46px;color:#f6e3ad;display:flex;align-items:center}' +
      '.dx-ttl i{width:12px;height:12px;background:#d8b45a;-webkit-transform:rotate(45deg);transform:rotate(45deg);margin-left:14px;display:block}' +
      '.dx-clk{margin-right:auto;font-size:22px;color:rgba(243,234,210,.6)}.dx-clk b{font-size:36px;color:#f6e3ad;margin-left:12px}' +
      '.dx-tabs{position:absolute;top:120px;right:0;left:0;text-align:center}' +
      '.dx-tab{display:inline-block;margin:0 6px;height:56px;line-height:52px;padding:0 28px;border-radius:28px;font-size:23px;font-weight:700;background:#0c2823;border:2px solid #163a33;color:rgba(243,234,210,.75);box-sizing:border-box}' +
      '.dx-tab.on{background:#1f5e4b;border-color:#d8b45a;color:#f6e3ad}' +
      '.dx-stage{position:absolute;top:205px;right:0;left:0;height:520px}' +
      '.dx-c{position:absolute;top:0;left:50%;width:660px;margin-left:-330px;height:500px;box-sizing:border-box;border-radius:36px;background:linear-gradient(160deg,#12302a,#0c2823);border:2px solid #2b4c44;text-align:center;opacity:0;visibility:hidden;-webkit-transition:-webkit-transform .28s,opacity .28s;transition:transform .28s,opacity .28s;padding-top:46px}' +
      '.dx-c .o{font-family:Amiri,serif;font-size:44px;color:#d8b45a;line-height:1}' +
      '.dx-c .k{font-size:21px;color:#d8b45a;font-weight:700;margin-top:6px}' +
      '.dx-c .n{font-family:Amiri,serif;font-weight:700;color:#f3ead2;line-height:1.15;margin-top:14px;font-size:104px;padding:0 24px;white-space:nowrap;overflow:hidden}' +
      '.dx-c .d{font-size:24px;color:rgba(243,234,210,.55);margin-top:4px}' +
      '.dx-c .rdr{display:inline-block;margin-top:26px;height:64px;line-height:64px;padding:0 34px;border-radius:32px;background:linear-gradient(145deg,#f6dc94,#b58a2c);color:#1b1405;font-size:26px;font-weight:700}' +
      '.dx-c .rdr s{text-decoration:none;display:inline-block;width:44px;height:44px;line-height:44px;border-radius:50%;background:#1b1405;color:#f6e3ad;font-family:Amiri,serif;font-size:24px;margin-left:12px;vertical-align:middle;margin-top:-4px}' +
      '.dx-c .hint{position:absolute;bottom:22px;right:0;left:0;font-size:18px;color:rgba(243,234,210,.5)}' +
      '.dx-c .part{display:inline-block;margin-right:10px;font-size:17px;color:#1b1405;background:rgba(27,20,5,.18);border-radius:12px;padding:0 12px;line-height:30px;vertical-align:middle}' +
      '.dx-c.p0{opacity:1;visibility:visible;z-index:3;background:linear-gradient(160deg,#1f5e4b 0%,#12302a 60%,#0c2420);border:3px solid #d8b45a;-webkit-box-shadow:0 0 0 10px #0c2823,0 0 0 12px #8a7235,0 30px 80px rgba(0,0,0,.5);box-shadow:0 0 0 10px #0c2823,0 0 0 12px #8a7235,0 30px 80px rgba(0,0,0,.5)}' +
      '.dx-c.p0 .n{color:#f6e3ad}' +
      '.dx-c.pm1,.dx-c.pp1{opacity:.75;visibility:visible;z-index:2;padding-top:70px}' +
      '.dx-c.pm2,.dx-c.pp2{opacity:.38;visibility:visible;z-index:1;padding-top:70px}' +
      '.dx-c.pm1{-webkit-transform:translateX(710px) scale(.64);transform:translateX(710px) scale(.64)}' +
      '.dx-c.pp1{-webkit-transform:translateX(-710px) scale(.64);transform:translateX(-710px) scale(.64)}' +
      '.dx-c.pm2{-webkit-transform:translateX(1060px) scale(.46);transform:translateX(1060px) scale(.46)}' +
      '.dx-c.pp2{-webkit-transform:translateX(-1060px) scale(.46);transform:translateX(-1060px) scale(.46)}' +
      '.dx-c.pm1 .o,.dx-c.pp1 .o,.dx-c.pm2 .o,.dx-c.pp2 .o,.dx-c.pm1 .k,.dx-c.pp1 .k,.dx-c.pm2 .k,.dx-c.pp2 .k,.dx-c.pm1 .hint,.dx-c.pp1 .hint,.dx-c.pm2 .hint,.dx-c.pp2 .hint{display:none}' +
      '.dx-c.pm1 .n,.dx-c.pp1 .n,.dx-c.pm2 .n,.dx-c.pp2 .n{font-size:84px}' +
      '.dx-c.play{border-color:#5fd39a}' +
      '.dx-c.focus{-webkit-box-shadow:0 0 0 10px #0c2823,0 0 0 14px #fff,0 30px 80px rgba(0,0,0,.5);box-shadow:0 0 0 10px #0c2823,0 0 0 14px #fff,0 30px 80px rgba(0,0,0,.5)}' +
      '.dx-dots{position:absolute;top:742px;right:0;left:0;text-align:center;height:10px;font-size:0}' +
      '.dx-dots i{display:inline-block;width:10px;height:10px;border-radius:5px;background:rgba(216,180,90,.3);margin:0 5px}.dx-dots i.on{width:34px;background:#d8b45a}' +
      '.dx-rcs{position:absolute;top:772px;right:0;left:0;text-align:center}' +
      '.dx-rc{display:inline-block;margin:0 6px;height:56px;line-height:52px;padding:0 24px;border-radius:28px;font-size:21px;font-weight:700;background:#0c2823;border:2px solid #3a4a2c;color:rgba(243,234,210,.75);box-sizing:border-box}' +
      '.dx-rc.on{background:linear-gradient(145deg,#f6dc94,#b58a2c);color:#1b1405;border:2px solid transparent}' +
      '.dx-rc.focus{outline:4px solid #fff}' +
      '.dx-tab.focus{outline:4px solid #fff}' +
      '.dx-bar{position:absolute;right:80px;left:80px;bottom:34px;height:150px;box-sizing:border-box;border-radius:30px;background:#12302a;border:2px solid #3a4a2c;padding:0 30px;display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center}' +
      '.dx-b{width:64px;height:64px;border-radius:50%;background:#1b3d36;border:2px solid #2b4c44;display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;-webkit-justify-content:center;justify-content:center;margin-left:22px;-webkit-flex:none;flex:none;box-sizing:border-box}' +
      '.dx-b svg{width:26px;height:26px;fill:#f3ead2}' +
      '.dx-b.big{width:96px;height:96px;background:linear-gradient(145deg,#f6dc94,#b58a2c);border:none}.dx-b.big svg{width:42px;height:42px;fill:#1b1405}' +
      '.dx-b.focus{outline:4px solid #fff}' +
      '.dx-mid{-webkit-flex:1;flex:1;min-width:0;margin-right:10px}' +
      '.dx-mt{font-family:Amiri,serif;font-weight:700;font-size:36px;color:#f6e3ad;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dx-mt span{font-family:Plex,sans-serif;font-weight:400;font-size:19px;color:rgba(243,234,210,.6);margin-right:10px}' +
      '.dx-row{display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;margin-top:6px;direction:ltr;font-size:18px;color:rgba(243,234,210,.55)}' +
      '.dx-wv{-webkit-flex:1;flex:1;height:44px;display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;margin:0 14px;direction:rtl}' +
      '.dx-wv i{-webkit-flex:1;flex:1;margin:0 1px;border-radius:2px;background:rgba(216,180,90,.22)}.dx-wv i.f{background:#d8b45a}' +
      '.dx-empty{position:absolute;top:300px;right:0;left:0;text-align:center;font-size:30px;color:rgba(243,234,210,.6)}';
    document.head.appendChild(s);
  }
  var IC = {
    prev: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><path d="M6 6h12v12H6z"/></svg>'
  };
  function build() {
    if (built) return; built = true; css();
    root = document.createElement('div'); root.className = 'modal'; root.id = 'duasModal';
    var w = '';
    for (var i = 0; i < 64; i++) { var v = 5 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23)) * 34; w += '<i style="height:' + Math.round(v) + 'px"></i>'; }
    root.innerHTML =
      '<svg class="dx-pat" viewBox="0 0 200 200"><g fill="none" stroke="#d8b45a" stroke-opacity=".1" stroke-width=".4"><circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="76"/><circle cx="100" cy="100" r="52"/><rect x="38" y="38" width="124" height="124"/><rect x="38" y="38" width="124" height="124" transform="rotate(45 100 100)"/></g></svg>' +
      '<div class="dx-top"><div class="dx-ttl"><i></i>الأدعية والزيارات</div><div class="dx-clk" id="dxClk"></div></div>' +
      '<div class="dx-tabs" id="dxTabs"></div><div class="dx-stage" id="dxStage"></div><div class="dx-dots" id="dxDots"></div><div class="dx-rcs" id="dxRcs"></div>' +
      '<div class="dx-bar"><div class="dx-b" data-z="bar" data-i="0"></div><div class="dx-b big" data-z="bar" data-i="1"></div><div class="dx-b" data-z="bar" data-i="2"></div><div class="dx-b" data-z="bar" data-i="3"></div>' +
      '<div class="dx-mid"><div class="dx-mt" id="dxMt">اختر دعاءً واستمع</div><div class="dx-row"><span id="dxT1">٠:٠٠</span><div class="dx-wv" id="dxWv">' + w + '</div><span id="dxT2">٠:٠٠</span></div></div></div>';
    (document.getElementById('stage') || document.body).appendChild(root);
    bars = root.querySelectorAll('#dxWv i');
  }
  function tabList(t) { var l = window.DUAS || [], k = TABS[t][0], o = []; for (var i = 0; i < l.length; i++) if (l[i][2] === k) o.push(l[i]); return o; }
  function clock() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes(), ap = h >= 12 ? 'م' : 'ص';
    h = h % 12 || 12; var days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    $('dxClk').innerHTML = '<b><span style="direction:ltr;unicode-bidi:bidi-override;display:inline-block">' + ar(h + ':' + ('0' + m).slice(-2)) + '</span> ' + ap + '</b>' + days[d.getDay()];
  }
  function drawTabs() {
    $('dxTabs').innerHTML = TABS.map(function (t, i) { return '<div class="dx-tab' + (i === st.tab ? ' on' : '') + '" data-z="tab" data-i="' + i + '">' + t[1] + ' · ' + ar(tabList(i).length) + '</div>'; }).join('');
  }
  function cardHtml(d) {
    var r = pick(d), tr = d[5][r], part = tr && tr[3];
    return '<div class="o">۞</div><div class="k">' + esc(d[3]) + '</div><div class="n">' + esc(d[1]) + '</div>' +
      '<div class="d">' + (avail(d).length > 1 ? ar(avail(d).length) + ' أصوات' : 'صوت واحد') + ' · ' + fmt(tr ? tr[2] : 0) + '</div>' +
      '<div class="rdr"><s>' + esc(rname(r).replace(/^الشيخ\s+/, '').charAt(0)) + '</s>' + esc(short(rname(r))) + (part ? '<span class="part">مقطع</span>' : '') + '</div>' +
      '<div class="hint">OK للاستماع · ↓ لتغيير القارئ</div>';
  }
  function drawStage() {
    st.list = tabList(st.tab);
    if (st.idx >= st.list.length) st.idx = Math.max(0, st.list.length - 1);
    $('dxStage').innerHTML = st.list.length ? st.list.map(function (d, i) { return '<div class="dx-c" data-z="stage" data-i="' + i + '">' + cardHtml(d) + '</div>'; }).join('') : '<div class="dx-empty">لا توجد أصوات في هذا القسم بعد</div>';
    st.cards = $('dxStage').querySelectorAll('.dx-c'); st.pos = [];
    layoutCards(); fitNames(); drawDots(); drawReaders();
  }
  /* long names (زيارة الإمامين الكاظمين…) shrink until they fit the card */
  function fitNames() {
    for (var i = 0; i < st.cards.length; i++) {
      var n = st.cards[i].querySelector('.n'); if (!n) continue;
      var fs = 104; n.style.fontSize = fs + 'px';
      while (n.scrollWidth > n.clientWidth + 2 && fs > 40) { fs -= 6; n.style.fontSize = fs + 'px'; }
    }
  }
  function layoutCards() {
    for (var i = 0; i < st.cards.length; i++) {
      var o = i - st.idx, c = st.cards[i], cls = 'dx-c';
      if (o === 0) cls += ' p0'; else if (o === -1) cls += ' pm1'; else if (o === 1) cls += ' pp1'; else if (o === -2) cls += ' pm2'; else if (o === 2) cls += ' pp2';
      if (st.playing && st.list[i] && st.list[i][0] === st.playing.id) cls += ' play';
      if (o === 0 && st.z === 'stage') cls += ' focus';
      if (c.className !== cls) c.className = cls;
    }
  }
  function drawDots() {
    var n = st.list.length, h = '';
    if (n > 1 && n <= 12) for (var i = 0; i < n; i++) h += '<i' + (i === st.idx ? ' class="on"' : '') + '></i>';
    else if (n > 12) h = '<span style="font-size:20px;color:rgba(243,234,210,.55)">' + ar(st.idx + 1) + ' / ' + ar(n) + '</span>';
    $('dxDots').innerHTML = h;
  }
  function drawReaders() {
    var d = st.list[st.idx]; if (!d) { $('dxRcs').innerHTML = ''; return; }
    var a = avail(d), cur = pick(d);
    if (st.rc >= a.length) st.rc = Math.max(0, a.indexOf(cur));
    $('dxRcs').innerHTML = a.map(function (r, i) { return '<div class="dx-rc' + (r === cur ? ' on' : '') + (st.z === 'rc' && i === st.rc ? ' focus' : '') + '" data-z="rc" data-i="' + i + '">' + esc(rname(r)) + '</div>'; }).join('');
  }
  function drawBar() {
    var on = H.status().state, pl = on === 'playing' || on === 'loading';
    var b = [IC.next, pl ? IC.pause : IC.play, IC.prev, IC.stop], els = root.querySelectorAll('.dx-b');
    for (var i = 0; i < els.length; i++) { els[i].innerHTML = b[i]; els[i].className = 'dx-b' + (i === 1 ? ' big' : '') + (st.z === 'bar' && st.btn === i ? ' focus' : ''); }
  }
  function drawTabFocus() {
    var el = $('dxTabs').children; for (var i = 0; i < el.length; i++) el[i].className = 'dx-tab' + (i === st.tab ? ' on' : '') + (st.z === 'tab' && i === st.tab ? ' focus' : '');
  }
  function paint() { drawTabs(); drawTabFocus(); layoutCards(); drawReaders(); drawBar(); progress(); }
  function progress() {
    if (!built) return;
    var s = H.status(), on = s.state === 'playing' || s.state === 'paused' || s.state === 'loading';
    var pos = s.pos || 0, dur = s.dur || 0;
    $('dxT1').textContent = fmt(pos / 1000); $('dxT2').textContent = fmt(dur / 1000);
    var f = dur ? Math.floor(Math.min(1, pos / dur) * bars.length) : 0;
    if (f !== barPos) { barPos = f; for (var i = 0; i < bars.length; i++) bars[i].className = (bars.length - 1 - i) < f ? 'f' : ''; }
    var cur = st.playing;
    if (!on && cur && (s.state === 'stopped' || s.state === 'ended')) { st.playing = null; layoutCards(); }
    if (cur) $('dxMt').innerHTML = esc(cur.name) + '<span>' + (s.state === 'loading' ? 'جارٍ التحميل… · ' : s.state === 'paused' ? 'متوقف مؤقتاً · ' : '') + esc(cur.reader) + '</span>';
    else $('dxMt').textContent = 'اختر دعاءً واستمع';
    if (s.state === 'error' && cur) $('dxMt').innerHTML = esc(cur.name) + '<span>لم يعمل · تحقّق من الإنترنت</span>';
    var tg = root.querySelectorAll('.dx-b')[1]; if (tg) tg.innerHTML = (s.state === 'playing' || s.state === 'loading') ? IC.pause : IC.play;
    clock();
  }
  function play(d, r) {
    var tr = d[5][r]; if (!tr) return;
    rd[d[0]] = r; H.save('duaRd', rd);
    st.playing = { id: d[0], name: d[1], reader: rname(r), rid: r };
    if (H.onPlay) H.onPlay();
    if (!H.has) { H.toast('تشغيل ' + d[1] + ' · ' + rname(r)); layoutCards(); return; }
    H.A.quranPlay(url(tr), d[1] + ' · ' + rname(r));
    H.toast('جارٍ تشغيل ' + d[1]);
    barPos = -1; layoutCards(); setTimeout(function () { if (built) { drawBar(); progress(); } }, 800);
  }
  function step(dir) {
    var l = st.list, cur = st.playing ? st.idx : st.idx; if (!l.length) return;
    var pi = -1; if (st.playing) for (var i = 0; i < l.length; i++) if (l[i][0] === st.playing.id) pi = i;
    var n = (pi >= 0 ? pi : st.idx) + dir; if (n < 0 || n >= l.length) return;
    st.idx = n; st.rc = 0; play(l[n], pick(l[n])); drawStage(); paint();
  }
  function open() {
    build();
    var s = {}; try { s = H.load('duaRd', {}); } catch (e) {} rd = s && typeof s === 'object' ? s : {};
    st.z = 'stage'; H.setLayer('duas'); root.classList.add('on');
    var p = st.playing && dua(st.playing.id);
    if (p) { for (var t = 0; t < TABS.length; t++) if (TABS[t][0] === p[2]) st.tab = t; }
    drawTabs(); drawStage();
    if (p) { for (var i = 0; i < st.list.length; i++) if (st.list[i][0] === p[0]) st.idx = i; layoutCards(); drawDots(); drawReaders(); }
    paint(); clearInterval(st.timer);
    st.timer = setInterval(function () { if (!root.classList.contains('on')) { clearInterval(st.timer); return; } progress(); }, 1000);
  }
  function key(k) {
    var d = st.list[st.idx], a = d ? avail(d) : [];
    if (k === 'back') { H.close(); return; }
    if (st.z === 'stage') {
      if (k === 'ArrowLeft') { if (st.idx < st.list.length - 1) { st.idx++; st.rc = 0; } }
      else if (k === 'ArrowRight') { if (st.idx > 0) { st.idx--; st.rc = 0; } }
      else if (k === 'ArrowUp') st.z = 'tab';
      else if (k === 'ArrowDown') { if (a.length) { st.z = 'rc'; st.rc = Math.max(0, a.indexOf(pick(d))); } else st.z = 'bar'; }
      else if (k === 'ok' && d) play(d, pick(d));
      layoutCards(); drawDots(); drawReaders(); drawTabFocus(); drawBar(); return;
    }
    if (st.z === 'tab') {
      if (k === 'ArrowLeft') { if (st.tab < TABS.length - 1) { st.tab++; st.idx = 0; drawStage(); } }
      else if (k === 'ArrowRight') { if (st.tab > 0) { st.tab--; st.idx = 0; drawStage(); } }
      else if (k === 'ArrowDown' || k === 'ok') st.z = 'stage';
      paint(); return;
    }
    if (st.z === 'rc') {
      if (k === 'ArrowLeft') st.rc = Math.min(a.length - 1, st.rc + 1);
      else if (k === 'ArrowRight') st.rc = Math.max(0, st.rc - 1);
      else if (k === 'ArrowUp') st.z = 'stage';
      else if (k === 'ArrowDown') st.z = 'bar';
      else if (k === 'ok' && d && a[st.rc]) { rd[d[0]] = a[st.rc]; H.save('duaRd', rd); var c = st.cards[st.idx]; if (c) c.innerHTML = cardHtml(d); play(d, a[st.rc]); }
      layoutCards(); drawReaders(); drawBar(); return;
    }
    if (k === 'ArrowLeft') st.btn = Math.min(3, st.btn + 1);
    else if (k === 'ArrowRight') st.btn = Math.max(0, st.btn - 1);
    else if (k === 'ArrowUp') st.z = 'rc';
    else if (k === 'ok') {
      if (st.btn === 0) step(-1);
      else if (st.btn === 2) step(1);
      else if (st.btn === 1) {
        var s = H.status();
        if (!H.has || !st.playing || !s.state || s.state === 'stopped' || s.state === 'ended' || s.state === 'error') { if (d) play(d, pick(d)); }
        else H.A.quranToggle();
      } else if (st.btn === 3) { if (H.has) H.A.quranStop(); st.playing = null; layoutCards(); }
      setTimeout(function () { if (built) { drawBar(); progress(); } }, 400);
    }
    drawReaders(); drawBar();
  }
  function tap(el) {
    var z = el.getAttribute('data-z'), i = +el.getAttribute('data-i') || 0;
    if (z === 'tab') { st.z = 'tab'; st.tab = i; st.idx = 0; drawStage(); paint(); return true; }
    if (z === 'stage') { if (i === st.idx) { st.z = 'stage'; key('ok'); } else { st.idx = i; st.z = 'stage'; layoutCards(); drawDots(); drawReaders(); } return true; }
    if (z === 'rc') { st.z = 'rc'; st.rc = i; key('ok'); return true; }
    if (z === 'bar') { st.z = 'bar'; st.btn = i; key('ok'); return true; }
    return false;
  }
  window.Duas = {
    setup: function (h) { H = h; },
    open: open, key: key, tap: tap,
    /* what is playing now (from the title the player was given: «اسم الدعاء · القارئ») */
    current: function () { return st.playing; },
    has: function () { return !!(window.DUAS && window.DUAS.length); }
  };
})();
