/* Hopo UI part 1: environment, state, helpers, components, pickers, viewer. */
(function () {
  'use strict';
  var H = window.Hopo, U = H.util, ic = H.ic, NB = window.HopoBridge || null;
  var ui = H.ui = {};

  function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  ui.NB = NB;
  ui.info = NB ? (parse(NB.info()) || {}) : null;
  ui.KIND = ui.info ? (ui.info.kind || 'phone') : 'web';
  ui.TV = ui.KIND === 'tv';
  ui.DESK = !NB && window.matchMedia('(min-width: 900px)').matches;
  document.body.classList.add(ui.TV ? 'tv' : ui.DESK ? 'desk' : 'mob');

  var server = '';
  try { server = localStorage.getItem('hopo.server') || ''; } catch (e) { /* ignore */ }
  if (!server && ui.info && ui.info.server) server = ui.info.server;
  var core = ui.core = new H.Core({ kind: ui.KIND, serverUrl: NB ? server : '' });

  var S = ui.S = { stack: [], tab: 'home', q: '', reqFav: {}, dismissed: {}, pairTab: 'show', pairFav: false, roomFav: false, once: true, modal: null, viewer: null, remote: null, text: [] };

  /* ---------- tiny helpers ---------- */
  var esc = ui.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  ui.$ = function (s, r) { return (r || document).querySelector(s); };
  ui.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  ui.ago = function (ts) {
    var d = Math.max(0, (Date.now() - ts) / 1000);
    if (d < 45) return 'الآن';
    if (d < 3600) return 'قبل ' + Math.round(d / 60) + ' د';
    if (d < 86400) return 'قبل ' + Math.round(d / 3600) + ' س';
    return 'قبل ' + Math.round(d / 86400) + ' يوم';
  };
  ui.fmtCd = function (ms) { return U.fmtTime(Math.max(0, ms) / 1000); };

  var toastTimer = {};
  ui.toast = function (msg, action) {
    var box = ui.$('#toast'); var el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button class="mint bold" data-a="toast-act">' + esc(action.label) + '</button>' : '');
    if (action) el.querySelector('button').onclick = function () { action.fn(); el.remove(); };
    box.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, action ? 8000 : 3500);
  };

  /* ---------- device presentation ---------- */
  var KIND_AV = { tv: 'tv', phone: 'phone', web: 'web', pc: 'pc' };
  var KIND_IC = { tv: 'tv', phone: 'phone', web: 'monitor', pc: 'monitor' };
  var KIND_NAME = { tv: 'شاشة', phone: 'موبايل', web: 'متصفح', pc: 'كمبيوتر' };
  ui.kindName = function (k) { return KIND_NAME[k] || 'جهاز'; };
  ui.av = function (p, size, o) {
    o = o || {}; var k = KIND_AV[p.kind] || 'web';
    return '<div class="av ' + k + (p.online === false ? ' off' : '') + '" style="width:' + size + 'px;height:' + size + 'px">' + ic(KIND_IC[p.kind] || 'monitor', Math.round(size * 0.46)) +
      (o.fav ? '<span class="st">' + ic('star', 13, true) + '</span>' : '') + (o.dot && p.online !== false ? '<span class="on"></span>' : '') + '</div>';
  };
  ui.status = function (p) {
    if (p.nearby && !core.peers.has(p.id)) return 'قريب منك · غير مربوط';
    if (p.online === false) return 'غير متصل';
    return core.isFav(p.id) ? 'متصل · بدون موافقة' : 'متصل · يتطلب موافقة المستلم';
  };
  ui.peerRow = function (p, o) {
    o = o || {};
    var fav = core.isFav(p.id), paired = core.peers.has(p.id);
    var chip = !paired ? '<span class="chip g">' + ic('wifi', 12) + ' قريب</span>' :
      (fav ? '<span class="chip">' + ic('bolt', 12) + ' استلام بدون موافقة</span>' : '<span class="chip g">' + ic('shield', 12) + ' يتطلب موافقتك</span>');
    return '<div class="item" role="button" tabindex="0" data-a="dev" data-id="' + p.id + '" data-fk="dev-' + p.id + '">' + ui.av(p, o.size || 46, { fav: fav, dot: true }) +
      '<div class="fl"><b>' + esc(p.name) + '</b><span class="mu sm">' + esc(ui.status(p)) + '</span><div style="margin-top:4px">' + chip + '</div></div>' +
      (paired ? '<button class="star ' + (fav ? 'f' : '') + '" data-a="fav" data-id="' + p.id + '" aria-label="مفضلة" data-fk="star-' + p.id + '">' + ic('star', 22, fav) + '</button>'
        : '<button class="btn sm" data-a="pair-nearby" data-id="' + p.id + '" data-fk="pn-' + p.id + '">ربط</button>') + '</div>';
  };

  /* ---------- transfers ---------- */
  var ST = { preparing: 'جاري التجهيز…', asking: 'بانتظار الموافقة…', connecting: 'جاري الاتصال…', reconnecting: 'انقطع الاتصال… إعادة المحاولة', active: '', paused: 'متوقف مؤقتًا',
    done: 'تم', failed: 'فشل', rejected: 'رُفض الطلب', canceled: 'أُلغي', expired: 'انتهت مهلة الطلب' };
  var WHY = { noroute: 'تعذر الاتصال المباشر بين الجهازين (قد تحتاج الشبكة إلى خادم TURN)', offline: 'الجهاز غير متصل', lost: 'انقطع الاتصال', save: 'تعذر حفظ الملف على هذا الجهاز', read: 'تعذر قراءة الملف', busy: 'الجهاز مشغول بطلبات كثيرة', rtc: 'تعذر إنشاء الاتصال' };
  ui.tstate = function (t) {
    if (t.state === 'active') return t.dir === 'out' ? 'جاري الإرسال' : 'جاري الاستلام';
    var s = ST[t.state] || t.state;
    if (t.state === 'failed' && WHY[t.why]) s += ' · ' + WHY[t.why];
    return s;
  };
  ui.hstate = function (h) { return h.state === 'done' ? 'تم' : (ST[h.state] || h.state); };
  ui.pct = function (t) { return t.total ? Math.min(100, Math.floor(t.done * 100 / t.total)) : (t.state === 'done' ? 100 : 0); };
  ui.eta = function (t) { return t.speed > 1 ? U.fmtTime((t.total - t.done) / t.speed) : '--:--'; };
  ui.tname = function (t) { return t.kind === 'text' ? 'نص (حافظة)' : (t.files.length === 1 ? t.files[0].name : t.files.length + ' ملفات'); };
  ui.transferCard = function (t) {
    var p = core.peerInfo(t.peer), pc = ui.pct(t);
    return '<div class="item" role="button" tabindex="0" data-a="go" data-s="xfer" data-id="' + t.tid + '" data-fk="t-' + t.tid + '" style="flex-direction:column;align-items:stretch;gap:8px">' +
      '<div class="row"><div class="ico ' + (t.dir === 'out' ? 'iv' : 'im') + ' s">' + ic(t.dir === 'out' ? 'up' : 'down', 20) + '</div><div class="fl"><b class="en" style="text-align:right">' + esc(ui.tname(t)) + '</b>' +
      '<span class="mu sm">' + (t.dir === 'out' ? 'إلى ' : 'من ') + esc(p.name) + ' · <span data-ts="' + t.tid + '">' + esc(ui.tstate(t)) + '</span></span></div>' +
      '<b data-pp="' + t.tid + '">' + pc + '%</b></div><div class="bar"><i data-pb="' + t.tid + '" style="width:' + pc + '%"></i></div></div>';
  };
  ui.updateProgress = function (t) {
    var pc = ui.pct(t);
    ui.$$('[data-pb="' + t.tid + '"]').forEach(function (e) { e.style.width = pc + '%'; });
    ui.$$('[data-pp="' + t.tid + '"]').forEach(function (e) { e.textContent = pc + '%'; });
    ui.$$('[data-ts="' + t.tid + '"]').forEach(function (e) { e.textContent = ui.tstate(t); });
    ui.$$('[data-ring="' + t.tid + '"]').forEach(function (e) { e.setAttribute('stroke-dasharray', (pc * 2.764) + ' 277'); });
    ui.$$('[data-rt="' + t.tid + '"]').forEach(function (e) { e.textContent = pc + '%'; });
    ui.$$('[data-sp="' + t.tid + '"]').forEach(function (e) { e.textContent = t.speed > 1 ? U.fmtSize(t.speed) + '/s' : '--'; });
    ui.$$('[data-eta="' + t.tid + '"]').forEach(function (e) { e.textContent = ui.eta(t); });
    ui.$$('[data-fp]').forEach(function (e) {
      if (e.getAttribute('data-ft') !== t.tid) return;
      var i = +e.getAttribute('data-fp'), before = 0, k;
      for (k = 0; k < i; k++) before += t.files[k].size;
      var f = t.files[i], x = f.size ? Math.max(0, Math.min(1, (t.done - before) / f.size)) : (t.done >= before ? 1 : 0);
      e.style.width = Math.round(x * 100) + '%';
    });
  };

  /* ---------- modal / dialog layer ---------- */
  ui.modalOpen = function (html, o) {
    o = o || {};
    S.modal = { html: html, o: o };
    var m = ui.$('#modal'); m.innerHTML = '<div class="shade" data-a="modal-close"></div>' + html;
    var first = ui.$('[data-autofocus]', m) || ui.$('[data-fk]', m) || ui.$('button,input,[tabindex]', m);
    if (first && (ui.TV || o.focus)) { try { first.focus(); } catch (e) { /* ignore */ } }
  };
  ui.modalClose = function () { S.modal = null; ui.$('#modal').innerHTML = ''; if (ui.afterModal) ui.afterModal(); };
  ui.modalRefresh = function (html) { if (!S.modal) return; var m = ui.$('#modal'); var sc = m.firstElementChild && m.querySelector('.sheet,.dlg'); var top = sc ? sc.scrollTop : 0; S.modal.html = html; m.innerHTML = '<div class="shade" data-a="modal-close"></div>' + html; var n = m.querySelector('.sheet,.dlg'); if (n) n.scrollTop = top; if (ui.TV) { var f = ui.$('[data-autofocus]', m) || ui.$('[data-fk]', m); if (f) f.focus(); } };
  ui.sheet = function (inner, o) { ui.modalOpen('<div class="sheet' + (ui.TV ? '' : '') + '" role="dialog">' + (ui.TV ? '' : '<div class="grab"></div>') + inner + '</div>', o); };
  ui.dialog = function (inner, o) { ui.modalOpen('<div class="dlg" role="dialog">' + inner + '</div>', o); };
  ui.confirm = function (title, text, yes, fn, danger) {
    ui.dialog('<b style="font-size:19px">' + esc(title) + '</b><div class="mu">' + esc(text) + '</div><div class="row" style="width:100%"><button class="btn f1 ' + (danger ? 'r' : '') + '" data-a="confirm-yes" data-autofocus>' + esc(yes) + '</button><button class="btn g f1" data-a="modal-close">إلغاء</button></div>');
    ui.confirmFn = fn;
  };
  ui.prompt = function (o) { // o: title, value, placeholder, ok, fn, type
    ui.dialog('<b style="font-size:19px">' + esc(o.title) + '</b>' + (o.text ? '<div class="mu">' + esc(o.text) + '</div>' : '') +
      '<input class="inp ' + (o.cls || '') + '" id="pr-in" data-autofocus value="' + esc(o.value || '') + '" placeholder="' + esc(o.placeholder || '') + '" ' + (o.type ? 'type="' + o.type + '"' : '') + ' maxlength="' + (o.max || 120) + '" autocomplete="off">' +
      '<div class="row" style="width:100%"><button class="btn f1" data-a="prompt-ok">' + esc(o.ok || 'حفظ') + '</button><button class="btn g f1" data-a="modal-close">إلغاء</button></div>', { focus: true });
    ui.promptFn = o.fn;
  };

  /* ---------- pickers ---------- */
  ui.pick = function (kind) { // 'files' | 'images' | 'video' | 'folder' -> Promise<Src[]>
    return new Promise(function (resolve) {
      if (NB) { window.__hopoPicked = function (json) { resolve(core.toSources(parse(json) || [])); }; NB.pickFiles(kind); return; }
      var inp = document.createElement('input'); inp.type = 'file'; inp.style.display = 'none';
      if (kind === 'folder') inp.webkitdirectory = true; else inp.multiple = true;
      if (kind === 'images') inp.accept = 'image/*'; else if (kind === 'video') inp.accept = 'video/*';
      document.body.appendChild(inp);
      var done = false;
      function fin(list) { if (done) return; done = true; inp.remove(); resolve(list); }
      inp.onchange = function () {
        var out = [];
        Array.prototype.forEach.call(inp.files || [], function (f) {
          var rel = f.webkitRelativePath || '', dir = rel.indexOf('/') >= 0 ? rel.replace(/\/[^/]*$/, '') : '';
          out.push(H.src.file(f, dir));
        });
        fin(out);
      };
      inp.addEventListener('cancel', function () { fin([]); });
      inp.click();
    });
  };
  ui.filesFromDrop = async function (dt) { // supports folders through webkitGetAsEntry
    var out = [];
    async function walk(entry, dir) {
      if (entry.isFile) { var f = await new Promise(function (r, j) { entry.file(r, j); }); out.push(H.src.file(f, dir)); }
      else if (entry.isDirectory) {
        var rd = entry.createReader(), all = [], batch;
        do { batch = await new Promise(function (r, j) { rd.readEntries(r, j); }); all = all.concat(Array.prototype.slice.call(batch)); } while (batch.length);
        for (var i = 0; i < all.length; i++) await walk(all[i], (dir ? dir + '/' : '') + entry.name);
      }
    }
    var items = dt.items ? Array.prototype.slice.call(dt.items) : [];
    var entries = items.map(function (it) { return it.webkitGetAsEntry ? it.webkitGetAsEntry() : null; });
    if (items.length && entries.every(Boolean)) {
      for (var i = 0; i < entries.length; i++) { try { await walk(entries[i], entries[i].isDirectory ? '' : ''); } catch (e) { /* skip unreadable */ } }
    } else Array.prototype.forEach.call(dt.files || [], function (f) { out.push(H.src.file(f, '')); });
    return out;
  };
  ui.readClip = async function () {
    try {
      if (NB) return NB.readClip() || '';
      if (navigator.clipboard && navigator.clipboard.readText) return await navigator.clipboard.readText();
    } catch (e) { /* denied */ }
    return '';
  };
  ui.copyText = async function (text) {
    try {
      if (NB) { NB.copyText(text); return true; }
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* fall through */ }
    try { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; }
  };
  ui.httpBase = function () {
    if (!NB) return location.origin;
    if (!core.serverUrl && NB.lanBase) { try { var lb = NB.lanBase(); if (lb) return lb; } catch (e) { /* ignore */ } }
    var u = core.wsUrl(); return u.replace(/^ws/i, 'http').replace(/\/ws$/, '');
  };

  /* ---------- notifications ---------- */
  ui.notify = function (title, body) {
    try {
      if (NB) { NB.notify(title, body); return; }
      if (!core.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
      if (document.hidden) { var n = new Notification(title, { body: body, icon: 'icon.svg' }); n.onclick = function () { window.focus(); n.close(); }; }
    } catch (e) { /* ignore */ }
  };

  /* ---------- viewer (images / video / audio, slideshow) ---------- */
  var vw = null;
  ui.viewer = function (list, idx, slide) {
    ui.closeViewer();
    vw = { list: list, i: idx || 0, slide: !!slide, timer: null, url: '' };
    var el = document.createElement('div'); el.className = 'viewer'; el.id = 'viewer'; document.body.appendChild(el);
    S.viewer = vw; draw();
  };
  function revoke() { if (vw && vw.url && vw.url.indexOf('blob:') === 0) URL.revokeObjectURL(vw.url); if (vw) vw.url = ''; }
  async function draw() {
    if (!vw) return; var el = ui.$('#viewer'); if (!el) return;
    var e = vw.list[vw.i]; clearTimeout(vw.timer); revoke();
    var token = ++vw.tok || (vw.tok = 1);
    var url = '';
    try { url = await core.libUrl(e); } catch (x) { url = ''; }
    if (!vw || vw.tok !== token) return;
    vw.url = url;
    var media = !url ? '<div class="mu">تعذر فتح الملف</div>' :
      e.kind === 'image' ? '<img src="' + esc(url) + '" alt="' + esc(e.name) + '">' :
      e.kind === 'video' ? '<video src="' + esc(url) + '" controls autoplay playsinline id="vmedia"></video>' :
      e.kind === 'audio' ? '<div class="col" style="text-align:center"><div class="ico im" style="width:96px;height:96px;margin:0 auto 16px">' + ic('music', 44) + '</div><audio src="' + esc(url) + '" controls autoplay id="vmedia"></audio></div>' :
      '<div class="mu">هذا النوع لا يُعرض داخل التطبيق</div>';
    el.innerHTML = '<div class="stage">' + media + '</div><div class="bar2">' +
      '<button class="btn g sm" data-a="v-prev" data-fk="v-prev" aria-label="السابق">' + ic('next', 20) + '</button>' +
      '<b class="en">' + esc(e.name) + ' (' + (vw.i + 1) + '/' + vw.list.length + ')</b>' +
      '<button class="btn g sm" data-a="v-next" data-fk="v-next" aria-label="التالي">' + ic('chev', 20) + '</button>' +
      (e.kind === 'image' ? '<button class="btn sm" data-a="v-slide" data-fk="v-slide">' + ic(vw.slide ? 'pause' : 'play', 18) + ' ' + (vw.slide ? 'إيقاف العرض' : 'عرض تلقائي') + '</button>' : '') +
      '<button class="btn g sm" data-a="v-close" data-fk="v-close" data-autofocus>' + ic('x', 18) + ' إغلاق</button></div>';
    var m = ui.$('#vmedia'); if (m) { m.onerror = function () { if (e.store === 'native') { ui.toast('تعذر التشغيل داخل التطبيق، سيُفتح بتطبيق آخر'); core.openLib(e); } }; if (ui.TV) m.focus && m.blur && m.blur(); }
    if (vw.slide && e.kind === 'image' && vw.list.length > 1) vw.timer = setTimeout(function () { ui.vStep(1); }, 5000);
    if (ui.TV) { var f = ui.$('[data-fk="v-close"]', el); if (f) f.focus(); }
  }
  ui.vStep = function (d) { if (!vw) return; vw.i = (vw.i + d + vw.list.length) % vw.list.length; draw(); };
  ui.vSlide = function () { if (!vw) return; vw.slide = !vw.slide; draw(); };
  ui.closeViewer = function () { if (!vw) return; clearTimeout(vw.timer); revoke(); var el = ui.$('#viewer'); if (el) el.remove(); vw = null; S.viewer = null; };
  ui.viewing = function () { return !!vw; };
  ui.openEntry = function (e, list) {
    if (e.kind === 'image' || e.kind === 'video' || e.kind === 'audio') {
      var media = (list || core.library).filter(function (x) { return x.kind === e.kind || (e.kind !== 'audio' && (x.kind === 'image' || x.kind === 'video')); });
      ui.viewer(media, Math.max(0, media.indexOf(e)), false);
    } else if (e.store === 'native') core.openLib(e); else core.saveToDevice(e);
  };
})();
