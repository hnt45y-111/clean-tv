/* Hopo UI part 2: screens, layouts, actions, events, init. */
(function () {
  'use strict';
  var H = window.Hopo, ui = H.ui, core = ui.core, S = ui.S, ic = H.ic, esc = ui.esc, U = H.util, NB = ui.NB;
  var root = document.getElementById('root');
  var TV = ui.TV, DESK = ui.DESK;

  /* ---------- navigation ---------- */
  function topScreen() { return S.stack.length ? S.stack[S.stack.length - 1] : null; }
  ui.go = function (name, p) { var s = Object.assign({ name: name }, p || {}); S.stack.push(s); enter(s); render(true); };
  ui.back = function () { var s = S.stack.pop(); leave(s); render(true); };
  function enter(s) {
    if (s.name === 'connect') { S.pairTab = 'show'; ensureCode(); }
    if (s.name === 'remote') { S.remote = { peer: s.id, files: null, denied: false }; core.requestLib(s.id); }
  }
  function leave(s) { if (s && s.name === 'remote') S.remote = null; }
  function setTab(t) { S.tab = t; S.stack = []; render(true); }
  ui.handleBack = function () {
    if (ui.viewing()) { ui.closeViewer(); return true; }
    if (S.modal) { if (S.reqTid) S.dismissed[S.reqTid] = 1; ui.modalClose(); return true; }
    if (S.stack.length) { ui.back(); return true; }
    if (!TV && !DESK && S.tab !== 'home') { setTab('home'); return true; }
    return false;
  };
  window.__hopoBack = function () { return ui.handleBack(); };

  /* ---------- small builders ---------- */
  function pending() { return core.pending.filter(function (t) { return t.state === 'asking'; }); }
  function describe(t) {
    if (t.kind === 'text') return 'نصًا (من الحافظة)';
    return t.files.length === 1 ? 'ملف «' + esc(t.files[0].name) + '»' : t.files.length + ' ملفات';
  }
  function banner(t) {
    var p = core.peerInfo(t.peer);
    return '<div class="card amb pad" style="display:flex;flex-direction:column;gap:12px"><div class="row">' + ui.av(p, 44, { dot: true }) +
      '<div class="fl"><b style="white-space:normal">' + esc(p.name) + ' يريد إرسال ' + describe(t) + '</b><span class="mu sm"><bdi dir="ltr">' + U.fmtSize(t.total) + '</bdi> · مشفّر · ينتهي خلال <bdi dir="ltr" data-cd="' + t.tid + '">' + ui.fmtCd(t.deadline - Date.now()) + '</bdi></span></div>' +
      '<span class="chip a">طلب وارد</span></div><div class="row"><button class="btn f1 sm" data-a="acc" data-id="' + t.tid + '" data-fk="acc-' + t.tid + '">' + ic('check', 18) + ' قبول</button><button class="btn r f1 sm" data-a="rej" data-id="' + t.tid + '" data-fk="rej-' + t.tid + '">' + ic('x', 18) + ' رفض</button></div></div>';
  }
  function banners() { return pending().filter(function (t) { return S.dismissed[t.tid] || (S.modal && S.reqTid !== t.tid) || DESK; }).map(banner).join(''); }
  function activeList() {
    var a = core.activeTransfers().filter(function (t) { return !t.dead && t.state !== 'asking' || (t.dir === 'out' && t.state === 'asking'); });
    if (!a.length) return '';
    return '<div class="sec"><h2>' + ic('bolt', 18) + ' جارية الآن</h2></div>' + a.map(function (t) { return ui.transferCard(t); }).join('');
  }
  function favItem(p) {
    return '<div class="fav" role="button" tabindex="0" data-a="dev" data-id="' + p.id + '" data-fk="dev-' + p.id + '">' + ui.av(p, TV ? 110 : 62, { fav: true, dot: true }) + '<b>' + esc(p.name) + '</b><span>' + (p.online ? 'استلام مباشر' : '<i style="font-style:normal;color:var(--mu)">غير متصل</i>') + '</span></div>';
  }
  function favRow() {
    var f = core.favorites();
    return '<div class="fav-row">' + f.map(favItem).join('') + '<div class="fav" role="button" tabindex="0" data-a="go" data-s="connect" data-fk="fav-add"><div class="av addc" style="width:' + (TV ? 110 : 62) + 'px;height:' + (TV ? 110 : 62) + 'px">' + ic('plus', TV ? 44 : 26) + '</div><b class="mint">إضافة</b></div></div>';
  }
  function recent(n) {
    var h = core.history.slice(0, n);
    if (!h.length) return '<div class="mu" style="padding:4px 2px">لا توجد عمليات بعد</div>';
    return h.map(function (x) {
      var ok = x.state === 'done';
      return '<div class="row"><div class="ico s ' + (ok ? 'im' : 'ia') + '">' + ic(ok ? 'check' : 'x', 20) + '</div><div class="fl"><b class="en" style="text-align:right">' + esc(x.name) + '</b><span class="mu sm">' + (x.dir === 'out' ? 'إلى ' : 'من ') + esc(x.peerName) + ' · <bdi dir="ltr">' + U.fmtSize(x.size) + '</bdi></span></div><span class="mu sm">' + esc(ok ? ui.ago(x.ts) : ui.hstate(x)) + '</span></div>';
    }).join('');
  }
  function connChip() {
    if (core.connected) return '<span class="chip">' + ic('wifi', 14) + ' متصل</span>';
    if (core.everConnected || core.ws) return '<span class="chip a">' + ic('wifi', 14) + ' جاري الاتصال…</span>';
    return '<span class="chip r">' + ic('wifi', 14) + ' غير متصل</span>';
  }
  function quickSend() {
    var b = [['images', 'img', 'صور', 'im'], ['video', 'video', 'فيديو', 'iv'], ['files', 'file', 'ملفات', 'ia'], ['folder', 'folder', 'مجلد', 'im'], ['clip', 'clip', 'حافظة', 'iv']];
    return '<div class="qs">' + b.map(function (x) { return '<button data-a="qs" data-k="' + x[0] + '" data-fk="qs-' + x[0] + '"><div class="ico ' + x[3] + '">' + ic(x[1], 26) + '</div><span>' + x[2] + '</span></button>'; }).join('') + '</div>';
  }
  function noDevices() {
    return '<div class="card empty">' + ui.av({ kind: 'phone' }, 56) + '<b style="color:var(--tx);font-size:17px">اربط أول جهاز</b><span>اعرض رمز QR على جهاز، وامسحه من الجهاز الآخر لتبدأ المشاركة.</span><button class="btn" data-a="go" data-s="connect" data-fk="first-pair">' + ic('qr', 20) + ' ربط جهاز جديد</button></div>';
  }
  function othersList() {
    var all = core.others(), seen = {};
    all.forEach(function (p) { seen[p.id] = 1; });
    var near = core.nearby.filter(function (n) { return !seen[n.id]; }).map(function (n) { return Object.assign({ online: true, nearby: true }, n); });
    return all.concat(near);
  }

  /* ---------- tab bodies ---------- */
  function homeMob() {
    var h = '<div class="row"><div class="fl"><span class="mu">هذا الجهاز</span><b style="font-size:19px;display:block" data-a="rename" role="button" tabindex="0" data-fk="me">' + esc(core.settings.name) + ' <span class="mu">' + ic('pen', 14) + '</span></b></div>' + connChip() + '</div>';
    h += banners() + activeList();
    var fav = core.favorites(), oth = othersList();
    if (!fav.length && !oth.length && !core.peers.size) { h += noDevices(); }
    else {
      h += '<div class="sec"><h2><span class="amb">' + ic('star', 18, true) + '</span> المفضلة <span class="mu" style="font-weight:500">· دائمًا ظاهرة</span></h2></div>' + favRow();
      if (oth.length) h += '<div class="sec"><h2>أجهزة أخرى</h2><span class="chip g">يتطلب موافقة المستلم</span></div>' + oth.map(function (p) { return ui.peerRow(p); }).join('');
    }
    if (!TV) h += '<div class="sec"><h2>إرسال سريع</h2></div>' + quickSend();
    h += '<div class="sec"><h2>آخر العمليات</h2><button class="lnk" data-a="go" data-s="history" data-fk="hist-link">السجل</button></div>' + recent(3);
    return h;
  }
  function devicesBody() {
    var f = core.favorites(), oth = othersList(), q = S.q.trim().toLowerCase();
    function flt(a) { return q ? a.filter(function (p) { return String(p.name).toLowerCase().indexOf(q) >= 0; }) : a; }
    var h = '<div class="row card" style="padding:0 14px;min-height:48px;color:var(--mu)">' + ic('search', 18) + '<input class="inp" style="border:0;background:none;min-height:46px" id="dsearch" placeholder="ابحث عن جهاز" value="' + esc(S.q) + '"></div><div id="devlist" class="col" style="display:flex;flex-direction:column;gap:12px">' + devList(flt(f), flt(oth)) + '</div>';
    return h + '<button class="btn" data-a="go" data-s="connect" data-fk="pair-new">' + ic('plus', 20) + ' ربط جهاز جديد</button>';
  }
  function devList(f, oth) {
    var h = '<div class="sec"><h2><span class="amb">' + ic('star', 18, true) + '</span> المفضلة · ' + f.length + '</h2></div>';
    h += f.length ? f.map(function (p) { return ui.peerRow(p); }).join('') : '<div class="mu">لم تضف مفضلة بعد. اضغط النجمة بجانب أي جهاز.</div>';
    h += '<div class="sec"><h2>أجهزة أخرى</h2></div>';
    h += oth.length ? oth.map(function (p) { return ui.peerRow(p); }).join('') : '<div class="mu">لا توجد أجهزة أخرى.</div>';
    return h;
  }
  function roomsBody() {
    var h = '<div class="row"><button class="btn f1" data-a="room-new" data-fk="room-new">' + ic('plus', 20) + ' إنشاء غرفة مؤقتة</button></div>';
    h += '<div class="card pad col" style="display:flex;flex-direction:column;gap:10px"><b>انضمام إلى غرفة</b><input class="inp en" id="room-code" placeholder="الصق رابط الغرفة أو رمزها" autocomplete="off"><button class="btn g" data-a="room-join" data-fk="room-join">انضمام</button></div>';
    var rooms = Array.from(core.rooms.values());
    h += '<div class="sec"><h2>غرفي</h2></div>';
    h += rooms.length ? rooms.map(roomItem).join('') : '<div class="card empty"><span>لا توجد غرف نشطة. أنشئ غرفة لمشاركة ملفات مع عدة أشخاص برابط ينتهي تلقائيًا.</span></div>';
    return h;
  }
  function roomItem(r) {
    return '<div class="item" role="button" tabindex="0" data-a="go" data-s="room" data-id="' + r.id + '" data-fk="room-' + r.id + '"><div class="ico ia">' + ic(r.locked ? 'lock' : 'door', 22) + '</div><div class="fl"><b>' + esc(r.name) + '</b><span class="mu sm">' + r.members.length + ' مشارك · ينتهي خلال <bdi dir="ltr" data-rcd="' + r.exp + '">' + ui.fmtCd(r.exp - Date.now()) + '</bdi></span></div>' + ic('chev', 20) + '</div>';
  }
  function tg(on, locked) { return '<span class="tg ' + (on ? 'on' : '') + (locked ? ' lock' : '') + '"></span>'; }
  function swRow(icn, cls, title, sub, on, a, locked) {
    return '<div class="row" role="button" tabindex="0" ' + (locked ? '' : 'data-a="' + a + '"') + ' data-fk="sw-' + a + '" style="padding:4px 0"><div class="ico s ' + cls + '">' + ic(icn, 20) + '</div><div class="fl"><b>' + title + '</b>' + (sub ? '<span class="mu sm">' + sub + '</span>' : '') + '</div>' + tg(on, locked) + '</div>';
  }
  function settingsBody() {
    var st = core.settings, h = '';
    h += '<div class="sec"><h2><span class="mint">' + ic('down', 18) + '</span> وضع الاستلام</h2></div>';
    h += '<div class="opt ' + (st.recvMode === 'ask' ? 'on' : '') + '" role="button" tabindex="0" data-a="rm" data-v="ask" data-fk="rm-ask"><span class="radio"></span><div class="fl"><b style="white-space:normal">اسأل قبل الاستلام <span class="chip" style="font-size:11px;padding:2px 8px">موصى به</span></b><span class="mu sm" style="white-space:normal">تظهر لك رسالة قبول أو رفض لكل جهاز</span></div><div class="ico ' + (st.recvMode === 'ask' ? 'im' : 'iv') + '">' + ic('shield', 22) + '</div></div>';
    h += '<div class="opt ' + (st.recvMode === 'auto' ? 'on' : '') + '" role="button" tabindex="0" data-a="rm" data-v="auto" data-fk="rm-auto"><span class="radio"></span><div class="fl"><b>استلام تلقائي</b><span class="mu sm" style="white-space:normal">تُستلم الملفات من كل الأجهزة بدون سؤال</span></div><div class="ico ' + (st.recvMode === 'auto' ? 'im' : 'iv') + '">' + ic('bolt', 22) + '</div></div>';
    h += '<div class="row card amb" style="padding:11px 14px"><span class="amb">' + ic('star', 22, true) + '</span><div class="fl"><b style="white-space:normal;font-size:13px">أجهزة المفضلة تستلم منها بدون موافقة دائمًا</b></div><span class="chip a">' + core.favorites().length + ' أجهزة</span></div>';
    h += '<div class="sec"><h2><span class="mint">' + ic('gear', 18) + '</span> عام</h2></div><div class="card pad" style="display:flex;flex-direction:column;gap:10px">';
    h += swRow('lock', 'im', 'تشفير من طرف لطرف', 'دائم: الملفات تنتقل بين أجهزتك فقط', true, 'x', true);
    h += swRow('clip', 'iv', 'الحافظة المشتركة', 'ينسخ النص الوارد من المفضلة تلقائيًا', st.clipSync, 'set-clipSync');
    h += swRow('shrink', 'ia', 'ضغط الملفات قبل الإرسال', 'يضغط أي ملف يقبل الضغط (نصوص، مستندات، قواعد بيانات…) ويصغّر الصور الكبيرة', st.compress, 'set-compress');
    h += swRow('bell', 'im', 'إشعارات الطلبات الواردة', NB ? 'يُبقي التطبيق جاهزًا للاستلام في الخلفية' : 'تنبيه عند وصول طلب والصفحة في الخلفية', st.notify, 'set-notify');
    if (!TV) h += swRow('cast', 'iv', 'اعرض على الشاشة فور الوصول', 'عند الإرسال إلى شاشة', st.present, 'set-present');
    h += '</div>';
    h += '<div class="card pad" style="display:flex;flex-direction:column;gap:12px">';
    h += '<div class="row" role="button" tabindex="0" data-a="rename" data-fk="set-name"><div class="ico s iv">' + ic('pen', 20) + '</div><div class="fl"><b>اسم هذا الجهاز</b></div><span class="mu">' + esc(st.name) + ' ‹</span></div>';
    if (NB) h += '<div class="row" role="button" tabindex="0" data-a="server" data-fk="set-server"><div class="ico s im">' + ic('globe', 20) + '</div><div class="fl"><b>الاتصال عبر الإنترنت (اختياري)</b><span class="mu sm' + (core.serverUrl ? ' en' : '') + '" style="text-align:right">' + esc(core.serverUrl || 'تلقائي: الأجهزة على نفس الواي فاي') + '</span></div><span class="mu">‹</span></div>';
    h += '<div class="row"><div class="ico s ia">' + ic('wifi', 20) + '</div><div class="fl"><b>الاتصال</b></div>' + connChip() + '</div>';
    h += '<div class="row" role="button" tabindex="0" data-a="go" data-s="library" data-fk="set-lib"><div class="ico s im">' + ic('folder', 20) + '</div><div class="fl"><b>الملفات المستلمة</b><span class="mu sm">' + core.library.length + ' ملف</span></div><span class="mu">‹</span></div>';
    h += '<div class="row" role="button" tabindex="0" data-a="go" data-s="history" data-fk="set-hist"><div class="ico s iv">' + ic('hist', 20) + '</div><div class="fl"><b>سجل العمليات</b></div><span class="mu">‹</span></div>';
    h += '</div><div class="mu sm" style="text-align:center">Hopo ' + esc((ui.info && ui.info.version) || '1.0') + ' · الملفات تُرسل مباشرة بين الأجهزة</div>';
    return h;
  }

  /* ---------- pushed screens ---------- */
  function codeNow() { var c = core.pairCode; return c && c.exp > Date.now() ? c : null; }
  function ensureCode() { if (!codeNow() && core.connected) core.createPairCode(); }
  function connectScreen() {
    var h = '<div class="seg"><button class="' + (S.pairTab === 'show' ? 'on' : '') + '" data-a="ptab" data-v="show" data-fk="ptab-show">' + ic('qr', 18) + ' عرض رمزي</button><button class="' + (S.pairTab === 'scan' ? 'on' : '') + '" data-a="ptab" data-v="scan" data-fk="ptab-scan">' + ic('cam', 18) + ' مسح رمز</button></div>';
    var c = codeNow();
    if (S.pairTab === 'show') {
      h += '<div class="card pad" style="display:flex;flex-direction:column;align-items:center;gap:10px">' + (c ? H.qrSvg(ui.httpBase() + '/?pair=' + c.code, TV ? 280 : 190) : '<div class="mu" style="padding:60px 0">' + (core.connected ? 'جاري تجهيز الرمز…' : 'غير متصل بالسيرفر') + '</div>') + '<div class="mu" style="text-align:center">امسح الرمز من الشاشة أو من صفحة الويب</div></div>';
      h += '<div class="card pad" style="text-align:center"><div class="mu">أو أدخل هذا الرمز في الجهاز الآخر</div><div class="bigcode">' + (c ? esc(c.code.slice(0, 3) + ' ' + c.code.slice(3)) : '--- ---') + '</div>' + (c ? '<span class="chip a">' + ic('timer', 14) + ' ينتهي خلال <bdi dir="ltr" data-pcd="' + c.exp + '">' + ui.fmtCd(c.exp - Date.now()) + '</bdi></span>' : '') + '</div>';
    } else {
      h += '<div class="card pad col" style="display:flex;flex-direction:column;gap:12px"><button class="btn" data-a="scan" data-fk="scan">' + ic('cam', 20) + ' افتح الكاميرا لمسح الرمز</button><div class="mu" style="text-align:center">أو أدخل رمز الجهاز الآخر (6 أرقام)</div><input class="inp code" id="pair-in" inputmode="numeric" maxlength="7" placeholder="000 000" autocomplete="off"><button class="btn g" data-a="pair-join" data-fk="pair-join">ربط</button></div>';
    }
    h += '<div class="row card pad amb" role="button" tabindex="0" data-a="pairfav" data-fk="pairfav"><span class="amb star f" style="border:0">' + ic('star', 22, true) + '</span><div class="fl"><b style="white-space:normal">أضف الجهاز للمفضلة بعد الربط</b><span class="mu sm" style="white-space:normal">يبقى ظاهرًا دائمًا وبدون موافقة</span></div>' + tg(S.pairFav) + '</div>';
    var near = core.nearby;
    h += '<div class="sec"><h2>أجهزة قريبة على شبكتك</h2></div>';
    h += near.length ? near.map(function (n) { return ui.peerRow(Object.assign({ online: true, nearby: true }, n)); }).join('') : '<div class="mu">لا توجد أجهزة قريبة الآن. افتح Hopo على جهاز آخر في نفس الشبكة.</div>';
    return { title: 'ربط جهاز جديد', body: h };
  }
  function xferScreen(s) {
    var t = core.getT(s.id), hist = core.history.filter(function (x) { return x.tid === s.id; })[0];
    if (!t) {
      var h0 = hist ? '<div class="card empty"><div class="ico ' + (hist.state === 'done' ? 'im' : 'ia') + '">' + ic(hist.state === 'done' ? 'check' : 'x', 24) + '</div><b style="color:var(--tx)">' + esc(hist.name) + '</b><span>' + esc(ui.hstate(hist)) + ' · ' + esc(hist.peerName) + '</span></div>' : '<div class="card empty">انتهت هذه العملية</div>';
      return { title: 'العملية', body: h0 + '<button class="btn g" data-a="back" data-fk="xb">رجوع</button>' };
    }
    var p = core.peerInfo(t.peer), pc = ui.pct(t), out = t.dir === 'out';
    var h = '<div class="card pad row" style="gap:16px;border-color:#34E0A144"><div class="ring"><svg width="104" height="104" viewBox="0 0 104 104" role="img" aria-label="التقدم"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34E0A1"/><stop offset="1" stop-color="#8B7BFF"/></linearGradient></defs><circle cx="52" cy="52" r="44" fill="none" stroke="#ffffff14" stroke-width="10"/><circle data-ring="' + t.tid + '" cx="52" cy="52" r="44" fill="none" stroke="url(#rg)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (pc * 2.764) + ' 277"/></svg><b data-rt="' + t.tid + '">' + pc + '%</b></div>' +
      '<div class="fl" style="display:flex;flex-direction:column;gap:6px"><div class="row" style="gap:10px">' + ui.av(p, 40, { fav: core.isFav(p.id) }) + '<div><span class="mu sm">' + (out ? 'إلى' : 'من') + '</span><b style="display:block;font-size:16px">' + esc(p.name) + '</b></div></div><div class="row" style="gap:14px;font-weight:700"><bdi dir="ltr" class="mint" data-sp="' + t.tid + '">' + (t.speed > 1 ? U.fmtSize(t.speed) + '/s' : '--') + '</bdi><span class="mu" style="font-weight:600"><bdi dir="ltr" data-eta="' + t.tid + '">' + ui.eta(t) + '</bdi> متبقي</span></div></div></div>';
    h += '<div class="row w" style="gap:8px"><span class="chip a" data-ts="' + t.tid + '">' + esc(ui.tstate(t)) + '</span><span class="chip v">' + ic('lock', 14) + ' مشفّر</span><span class="chip">' + ic('bolt', 14) + ' P2P</span>' + (t.auto && t.viaFav ? '<span class="chip">' + ic('star', 14, true) + ' مفضلة</span>' : '') + '</div>';
    var before = 0;
    h += t.files.slice(0, 40).map(function (f, i) {
      var x = f.size ? Math.max(0, Math.min(1, (t.done - before) / f.size)) : (t.done >= before ? 1 : 0); before += f.size;
      var cls = U.kindOfMime(f.type, f.name);
      return '<div class="card" style="padding:12px 14px;display:flex;flex-direction:column;gap:8px"><div class="row"><div class="ico s ' + (cls === 'image' ? 'iv' : cls === 'video' ? 'im' : 'ia') + '">' + ic(cls === 'image' ? 'img' : cls === 'video' ? 'video' : cls === 'audio' ? 'music' : 'file', 20) + '</div><div class="fl"><b class="en" style="text-align:right">' + esc(f.name) + '</b><span class="mu sm"><bdi dir="ltr">' + U.fmtSize(f.size) + '</bdi></span></div></div><div class="bar"><i data-fp="' + i + '" data-ft="' + t.tid + '" style="width:' + Math.round(x * 100) + '%"></i></div></div>';
    }).join('');
    if (t.files.length > 40) h += '<div class="mu" style="text-align:center">… و' + (t.files.length - 40) + ' ملفات أخرى</div>';
    if (out && !t.dead) {
      h += '<div class="card pad" style="display:flex;flex-direction:column;gap:12px">' + swRow('cast', 'im', 'اعرض على الشاشة فور الوصول', '', !!t.present, 'x', true) + '</div>';
      h += '<div class="mu" style="text-align:center">إذا انقطع الاتصال يُستأنف الإرسال تلقائيًا من حيث توقف</div>';
    }
    if (!t.dead) {
      h += '<div class="row">' + (out ? '<button class="btn g f1" data-a="pause" data-id="' + t.tid + '" data-fk="pause">' + ic('pause', 18) + ' ' + (t.paused ? 'استئناف' : 'إيقاف مؤقت') + '</button>' : '') + '<button class="btn r f1" data-a="cancel" data-id="' + t.tid + '" data-fk="cancel">' + (t.state === 'asking' ? 'إلغاء الطلب' : 'إلغاء') + '</button></div>';
    } else {
      h += '<button class="btn' + (t.state === 'done' ? '' : ' g') + '" data-a="back" data-fk="xdone">' + (t.state === 'done' ? ic('check', 20) + ' تم، رجوع' : 'رجوع') + '</button>';
    }
    return { title: out ? 'جاري الإرسال' : 'جاري الاستلام', body: h };
  }
  function historyScreen() {
    var h = core.history.length ? core.history.map(function (x) {
      var ok = x.state === 'done';
      return '<div class="item"><div class="ico s ' + (ok ? 'im' : 'ia') + '">' + ic(x.dir === 'out' ? 'up' : 'down', 20) + '</div><div class="fl"><b class="en" style="text-align:right">' + esc(x.name) + '</b><span class="mu sm">' + (x.dir === 'out' ? 'إلى ' : 'من ') + esc(x.peerName) + ' · <bdi dir="ltr">' + U.fmtSize(x.size) + '</bdi> · ' + ui.ago(x.ts) + '</span></div><span class="chip ' + (ok ? '' : 'a') + '">' + esc(ui.hstate(x)) + '</span></div>';
    }).join('') + '<button class="btn r" data-a="clear-hist" data-fk="clear-hist">' + ic('trash', 18) + ' مسح السجل</button>' : '<div class="card empty">لا توجد عمليات بعد</div>';
    return { title: 'سجل العمليات', body: h };
  }
  function libraryScreen() {
    var lib = core.library, imgs = lib.filter(function (e) { return e.kind === 'image'; });
    var h = imgs.length ? '<button class="btn" data-a="slideshow" data-fk="slideshow">' + ic('slides', 20) + ' عرض الصور (' + imgs.length + ')</button>' : '';
    h += lib.length ? lib.map(function (e) {
      var icn = e.kind === 'image' ? 'img' : e.kind === 'video' ? 'video' : e.kind === 'audio' ? 'music' : 'file';
      return '<div class="item" role="button" tabindex="0" data-a="lib-open" data-id="' + e.id + '" data-fk="lib-' + e.id + '"><div class="ico s ' + (e.kind === 'image' ? 'iv' : e.kind === 'video' ? 'im' : 'ia') + '">' + ic(icn, 20) + '</div><div class="fl"><b class="en" style="text-align:right">' + esc(e.name) + '</b><span class="mu sm"><bdi dir="ltr">' + U.fmtSize(e.size) + '</bdi> · من ' + esc(e.fromName || '') + ' · ' + ui.ago(e.ts) + '</span></div>' +
        (NB || e.kind === 'file' ? '' : '') + (!NB ? '<button class="star" data-a="lib-save" data-id="' + e.id + '" aria-label="حفظ" data-fk="ls-' + e.id + '">' + ic('down', 20) + '</button>' : '') + '<button class="star" data-a="lib-del" data-id="' + e.id + '" aria-label="حذف" data-fk="ld-' + e.id + '">' + ic('trash', 20) + '</button></div>';
    }).join('') : '<div class="card empty">' + ic('folder', 30) + '<span>لا توجد ملفات مستلمة بعد</span></div>';
    if (!NB && lib.length) h += '<div class="mu sm" style="text-align:center">الملفات محفوظة داخل المتصفح. اضغط السهم لحفظ نسخة على جهازك.</div>';
    return { title: 'الملفات المستلمة', body: h };
  }
  function remoteScreen(s) {
    var p = core.peerInfo(s.id), r = S.remote, h = '<div class="row card pad">' + ui.av(p, 46, { fav: true, dot: true }) + '<div class="fl"><b>' + esc(p.name) + '</b><span class="mu sm">ملفات هذا الجهاز</span></div></div>';
    if (!r || !r.files) h += '<div class="card empty">' + (r && r.denied ? 'هذا الجهاز لا يسمح بتصفح ملفاته. أضفه للمفضلة من عنده أولًا.' : 'جاري تحميل القائمة…') + '</div>';
    else if (!r.files.length) h += '<div class="card empty">لا توجد ملفات على هذا الجهاز بعد</div>';
    else h += r.files.map(function (f) {
      var k = U.kindOfMime(f.type, f.name);
      return '<div class="item"><div class="ico s ia">' + ic(k === 'image' ? 'img' : k === 'video' ? 'video' : k === 'audio' ? 'music' : 'file', 20) + '</div><div class="fl"><b class="en" style="text-align:right">' + esc(f.name) + '</b><span class="mu sm"><bdi dir="ltr">' + U.fmtSize(f.size) + '</bdi> · ' + ui.ago(f.ts) + '</span></div><button class="btn sm" data-a="pull" data-id="' + f.id + '" data-peer="' + s.id + '" data-fk="pull-' + f.id + '">' + ic('down', 18) + ' تنزيل</button></div>';
    }).join('');
    return { title: 'ملفات ' + p.name, body: h };
  }
  function roomScreen(s) {
    var r = core.rooms.get(s.id);
    if (!r) return { title: 'الغرفة', body: '<div class="card empty">انتهت هذه الغرفة أو أُغلقت</div><button class="btn g" data-a="back" data-fk="rb">رجوع</button>' };
    var mine = r.owner === core.id, link = ui.httpBase() + '/r/' + r.id;
    var h = '<div class="card pad col" style="display:flex;flex-direction:column;gap:12px"><div class="row" style="justify-content:space-between"><b>' + esc(r.name) + '</b><span class="chip">' + ic('users', 14) + ' ' + r.members.length + ' مشاركين</span></div>' +
      '<div class="row" style="background:#ffffff0c;border-radius:14px;padding:11px 12px;justify-content:space-between;color:var(--mu)"><span class="en sm" style="overflow:hidden;text-overflow:ellipsis">' + esc(link) + '</span><button class="mint" data-a="copy" data-v="' + esc(link) + '" data-fk="rcopy" aria-label="نسخ">' + ic('copy', 20) + '</button></div>' +
      '<div class="row"><button class="btn f1" data-a="copy" data-v="' + esc(link) + '" data-fk="rshare">' + ic('link', 18) + ' نسخ رابط الدعوة</button></div><div style="display:flex;justify-content:center">' + H.qrSvg(link, TV ? 220 : 150) + '</div></div>';
    h += '<div class="sec"><h2>الأمان والخصوصية</h2></div><div class="card pad" style="display:flex;flex-direction:column;gap:10px">' +
      '<div class="row"><div class="ico s ia">' + ic('timer', 20) + '</div><div class="fl"><b>تنتهي الغرفة خلال <bdi dir="ltr" data-rcd="' + r.exp + '">' + ui.fmtCd(r.exp - Date.now()) + '</bdi></b><span class="mu sm">تختفي كل العروض عند الانتهاء</span></div></div>' +
      '<div class="row"><div class="ico s iv">' + ic('lock', 20) + '</div><div class="fl"><b>' + (r.locked ? 'محمية بكلمة سر' : 'بدون كلمة سر') + '</b></div></div>' +
      '<div class="row"><div class="ico s im">' + ic('shield', 20) + '</div><div class="fl"><b>تشفير من طرف لطرف</b><span class="mu sm">الملفات تنتقل مباشرة من صاحبها إلى المحمِّل</span></div></div></div>';
    h += '<div class="sec"><h2>ملفات الغرفة</h2></div>';
    var offers = r.offers || [];
    h += offers.length ? offers.map(function (o) {
      var own = o.owner === core.id, k = o.kind || 'file', who = core.peerInfo(o.owner).name;
      return '<div class="item"><div class="ico s iv">' + ic(k === 'image' ? 'img' : k === 'video' ? 'video' : k === 'audio' ? 'music' : 'file', 20) + '</div><div class="fl"><b class="en" style="text-align:right">' + esc(o.name) + '</b><span class="mu sm"><bdi dir="ltr">' + U.fmtSize(o.size) + '</bdi> · من ' + (own ? 'أنت' : esc(who)) + (o.once ? ' · يُحذف بعد أول تحميل' : '') + '</span></div>' +
        (own ? '<button class="star" data-a="woffer" data-rid="' + r.id + '" data-id="' + o.id + '" aria-label="سحب" data-fk="wo-' + o.id + '">' + ic('trash', 20) + '</button>' : '<button class="btn sm" data-a="roffer" data-rid="' + r.id + '" data-id="' + o.id + '" data-fk="ro-' + o.id + '">' + ic('down', 18) + ' تنزيل</button>') + '</div>';
    }).join('') : '<div class="mu">لا توجد ملفات معروضة بعد.</div>';
    h += '<div class="card pad" style="display:flex;flex-direction:column;gap:10px">' + swRow('trash', 'im', 'حذف الملف بعد أول تحميل', 'ينسحب العرض فور تحميله من أول مستلم', S.once, 'set-once') + '<button class="btn" data-a="radd" data-rid="' + r.id + '" data-fk="radd">' + ic('plus', 20) + ' عرض ملفات في الغرفة</button></div>';
    h += mine ? '<button class="btn r" data-a="rclose" data-rid="' + r.id + '" data-fk="rclose">إغلاق الغرفة للجميع</button>' : '<button class="btn r" data-a="rleave" data-rid="' + r.id + '" data-fk="rleave">مغادرة الغرفة</button>';
    return { title: 'غرفة مؤقتة', body: h };
  }
  var SCREENS = { connect: connectScreen, xfer: xferScreen, history: historyScreen, library: libraryScreen, remote: remoteScreen, room: roomScreen,
    settings: function () { return { title: 'الإعدادات', body: settingsBody() }; }, rooms: function () { return { title: 'الغرف المؤقتة', body: roomsBody() }; }, devices: function () { return { title: 'الأجهزة', body: devicesBody() }; } };

  /* ---------- layouts ---------- */
  function needSetup() { return !core.wsUrl(); }
  function setupHtml() {
    return '<div class="body" style="justify-content:center;align-items:center;gap:18px;text-align:center"><div class="brand" style="font-size:40px">' + H.logo(48) + '<span>Hopo</span></div>' +
      '<div class="mu" style="max-width:420px">أدخل عنوان سيرفر Hopo الذي يربط أجهزتك (الملفات لا تمر عبره).</div>' +
      '<input class="inp en" id="setup-url" style="max-width:420px" placeholder="https://hopo.example.com" value="' + esc(core.serverUrl) + '" autocomplete="off" inputmode="url"><button class="btn" style="width:100%;max-width:420px" data-a="setup-save" data-fk="setup">اتصال</button>' +
      '<div class="mu sm" style="max-width:420px">لتجربة محلية شغّل السيرفر على كمبيوتر في نفس الشبكة وأدخل مثلًا <bdi dir="ltr">http://192.168.1.5:8080</bdi></div></div>';
  }
  function topbar(title, canBack, right) {
    return '<div class="top">' + (canBack ? '<button class="ib" data-a="back" aria-label="رجوع" data-fk="back">' + ic('back', 22) + '</button>' : '<div style="width:44px"></div>') + '<h1>' + esc(title) + '</h1>' + (right || '<div style="width:44px"></div>') + '</div>';
  }
  function homeTop() {
    var n = pending().length;
    return '<div class="top"><button class="ib" data-a="bell" aria-label="الطلبات والسجل" data-fk="bell">' + ic('bell', 22) + (n ? '<i class="dot2"></i>' : '') + '</button><div class="brand">' + H.logo(30) + '<span>Hopo</span></div></div>';
  }
  function navBar() {
    var n = pending().length, items = [['home', 'home', 'الرئيسية'], ['devices', 'users', 'الأجهزة'], ['rooms', 'door', 'الغرف'], ['settings', 'gear', 'الإعدادات']];
    return '<div class="nav">' + items.map(function (x) { return '<button class="' + (S.tab === x[0] ? 'on' : '') + '" data-a="tab" data-t="' + x[0] + '" data-fk="tab-' + x[0] + '">' + ic(x[1], 24) + '<span>' + x[2] + '</span>' + (x[0] === 'home' && n ? '<i class="badge">' + n + '</i>' : '') + '</button>'; }).join('') + '</div>';
  }
  function layoutMob() {
    var s = topScreen();
    if (s) { var sc = SCREENS[s.name](s); return topbar(sc.title, true) + '<div class="body">' + sc.body + '</div>' + navBar(); }
    var titles = { devices: 'الأجهزة', rooms: 'الغرف المؤقتة', settings: 'الإعدادات' };
    if (S.tab === 'home') return homeTop() + '<div class="body">' + homeMob() + '</div>' + navBar();
    var body = S.tab === 'devices' ? devicesBody() : S.tab === 'rooms' ? roomsBody() : settingsBody();
    return topbar(titles[S.tab], false) + '<div class="body">' + body + '</div>' + navBar();
  }
  function layoutTV() {
    var s = topScreen();
    if (s) { var sc = SCREENS[s.name](s); return topbar(sc.title, true) + '<div class="body">' + sc.body + '</div><div class="hints"><span><b>◀ ▶ ▲ ▼</b> تنقّل</span><span><b>OK</b> فتح</span><span><b>Back</b> رجوع</span></div>'; }
    var c = codeNow();
    var h = '<div class="top"><div class="row" style="gap:18px">' + ui.av({ kind: 'tv' }, 70, { dot: core.connected }) + '<div><b style="font-size:34px" data-a="rename" role="button" tabindex="0" data-fk="me">' + esc(core.settings.name) + '</b><div class="mu">' + (core.connected ? '<span class="dot"></span> جاهزة · وضع الاستلام: ' + (core.settings.recvMode === 'ask' ? 'بموافقة' : 'تلقائي') : 'غير متصلة بالسيرفر') + '</div></div></div><div class="brand">' + H.logo(54) + '<span>Hopo</span></div></div>';
    h += '<div class="body"><div class="tvgrid"><div class="card tvqr"><b style="font-size:28px">اربط جهازك</b>' + (c ? H.qrSvg(ui.httpBase() + '/?pair=' + c.code, 210) : '<div class="mu" style="padding:100px 0">جاري تجهيز الرمز…</div>') + '<div class="bigcode">' + (c ? esc(c.code.slice(0, 3) + ' ' + c.code.slice(3)) : '--- ---') + '</div><div class="mu" style="text-align:center">امسح الرمز بتطبيق Hopo في الموبايل · وعلى الكمبيوتر افتح <bdi dir="ltr" class="mint">' + esc(ui.httpBase().replace(/^https?:\/\//, '')) + '</bdi></div></div>';
    h += '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:26px"><div class="card pad"><div class="row" style="margin-bottom:16px"><span class="amb">' + ic('star', 30, true) + '</span><b style="font-size:28px">المفضلة</b><span class="mu">· الاستلام منها بدون موافقة</span></div>' + favRow() + '</div>' + banners() + activeList() +
      '<div class="tiles"><button class="tile" data-a="go" data-s="library" data-fk="tile-lib"><div class="ico im" style="width:66px;height:66px">' + ic('down', 34) + '</div>الملفات المستلمة</button><button class="tile" data-a="slideshow" data-fk="tile-slides"><div class="ico iv" style="width:66px;height:66px">' + ic('slides', 34) + '</div>عرض الصور</button><button class="tile" data-a="go" data-s="settings" data-fk="tile-set"><div class="ico ia" style="width:66px;height:66px">' + ic('gear', 34) + '</div>الإعدادات</button></div></div></div></div>';
    h += '<div class="hints"><span><b>◀ ▶ ▲ ▼</b> تنقّل</span><span><b>OK</b> فتح</span><span><b>Back</b> رجوع</span></div>';
    return h;
  }
  function sideHtml() {
    var f = core.favorites(), o = othersList();
    function sp(p) {
      var fav = core.isFav(p.id);
      return '<div class="item" role="button" tabindex="0" data-a="dev" data-id="' + p.id + '" data-fk="dev-' + p.id + '" style="padding:9px 10px">' + ui.av(p, 42, { fav: fav, dot: true }) + '<div class="fl"><b>' + esc(p.name) + '</b><span class="mu sm">' + esc(ui.status(p)) + '</span></div></div>';
    }
    return '<div class="brand" style="font-size:27px">' + H.logo(32) + '<span>Hopo</span></div>' +
      '<div class="row amb" style="gap:8px;margin-top:6px">' + ic('star', 18, true) + '<b style="color:var(--tx)">المفضلة</b></div>' + (f.length ? f.map(sp).join('') : '<div class="mu sm">لا توجد مفضلة بعد</div>') +
      '<b style="margin-top:6px">أجهزة أخرى</b>' + (o.length ? o.map(sp).join('') : '<div class="mu sm">لا توجد أجهزة أخرى</div>') +
      '<button class="btn g" style="min-height:46px;font-size:15px" data-a="go" data-s="connect" data-fk="pair-new">' + ic('qr', 18) + ' ربط جهاز جديد</button><div style="flex:1"></div>' +
      '<button class="card row" style="padding:12px 14px;justify-content:space-between;width:100%" data-a="go" data-s="settings" data-fk="side-mode"><span class="row" style="gap:8px;font-size:14px"><span class="mint">' + ic('shield', 18) + '</span> وضع الاستلام</span><span class="chip">' + (core.settings.recvMode === 'ask' ? 'بموافقة' : 'تلقائي') + ' ▾</span></button>';
  }
  function layoutDesk() {
    var f = core.favorites().filter(function (p) { return p.online; });
    var main = '<div class="top"><h1>جاهز للإرسال<div class="mu" style="font-weight:400;font-size:14px;margin-top:2px">اسحب الملفات أو الصقها · اضغط على جهاز للإرسال إليه</div></h1><div class="row" style="gap:8px">' + connChip() +
      '<button class="ib" data-a="go" data-s="rooms" title="الغرف" aria-label="الغرف" data-fk="d-rooms">' + ic('door', 22) + '</button><button class="ib" data-a="go" data-s="library" title="الملفات المستلمة" aria-label="الملفات المستلمة" data-fk="d-lib">' + ic('folder', 22) + '</button><button class="ib" data-a="go" data-s="history" title="السجل" aria-label="السجل" data-fk="d-hist">' + ic('hist', 22) + '</button><button class="ib" data-a="go" data-s="settings" title="الإعدادات" aria-label="الإعدادات" data-fk="d-set">' + ic('gear', 22) + '</button></div></div>' +
      '<div class="body">' + banners() +
      '<div class="drop" id="drop" role="button" tabindex="0" data-a="drop-pick" data-fk="drop"><div class="ico im" style="width:58px;height:58px">' + ic('down', 30) + '</div><b style="font-size:20px">اسحب الملفات والمجلدات هنا</b><span class="mu">أو اضغط للاختيار · الصق صورة بـ <b class="en" style="background:#ffffff12;padding:2px 8px;border-radius:8px;color:var(--tx)">Ctrl+V</b></span><div class="row" style="gap:10px"><button class="btn g sm" data-a="qs" data-k="files" data-fk="q-files">' + ic('file', 18) + ' ملفات</button><button class="btn g sm" data-a="qs" data-k="folder" data-fk="q-folder">' + ic('folder', 18) + ' مجلد</button><button class="btn g sm" data-a="qs" data-k="clip" data-fk="q-clip">' + ic('clip', 18) + ' الحافظة</button></div></div>' +
      '<div class="card row pad" style="gap:14px"><span class="mu">إرسال سريع إلى:</span>' + (f.length ? f.map(function (p) { return '<button data-a="dev" data-id="' + p.id + '" title="' + esc(p.name) + '" data-fk="dq-' + p.id + '">' + ui.av(p, 44, { fav: true, dot: true }) + '</button>'; }).join('') : '<span class="mu sm">لا توجد مفضلة متصلة</span>') + '</div>' +
      activeList() + '<div class="sec"><h2>آخر العمليات</h2><button class="lnk" data-a="go" data-s="history" data-fk="hist-link">السجل الكامل</button></div>' + recent(5) + '</div>';
    var h = '<div class="side">' + sideHtml() + '</div><div class="main">' + main + '</div>';
    var s = topScreen();
    if (s) { var sc = SCREENS[s.name](s); h += '<div class="panel" data-a="panel-bg"><div class="pbox">' + topbar(sc.title, true) + '<div class="body">' + sc.body + '</div></div></div>'; }
    return h;
  }

  /* ---------- render ---------- */
  var rafId = 0, wantRender = false;
  function typing() { var a = document.activeElement; return a && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
  function render(force) {
    if (!force && typing()) { wantRender = true; return; }
    if (rafId) return;
    rafId = requestAnimationFrame(function () { rafId = 0; doRender(); });
  }
  function doRender() {
    wantRender = false;
    var fk = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-fk');
    var scrolls = ui.$$('.body', root).map(function (b) { return b.scrollTop; });
    var html;
    if (needSetup()) html = setupHtml();
    else html = TV ? layoutTV() : DESK ? layoutDesk() : layoutMob();
    root.innerHTML = html;
    ui.$$('.body', root).forEach(function (b, i) { if (scrolls[i]) b.scrollTop = scrolls[i]; });
    if ((TV || fk) && !S.modal && !ui.viewing()) {
      var t = fk ? root.querySelector('[data-fk="' + fk + '"]') : null;
      if (!t && TV) t = root.querySelector('[data-fk]');
      if (t) { try { t.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }
    ui.updateCountdowns();
  }
  document.addEventListener('focusout', function () { setTimeout(function () { if (wantRender && !typing()) render(); }, 60); });
  ui.updateCountdowns = function () {
    var now = Date.now();
    ui.$$('[data-cd]').forEach(function (e) { var t = core.getT(e.getAttribute('data-cd')); if (t && t.deadline) e.textContent = ui.fmtCd(t.deadline - now); });
    ui.$$('[data-pcd]').forEach(function (e) { e.textContent = ui.fmtCd(+e.getAttribute('data-pcd') - now); });
    ui.$$('[data-rcd]').forEach(function (e) { e.textContent = ui.fmtCd(+e.getAttribute('data-rcd') - now); });
  };
  ui.afterModal = function () { S.reqTid = null; syncRequest(); if (TV) { var t = root.querySelector('[data-fk]'); if (t) t.focus(); } };

  /* ---------- request sheet ---------- */
  function requestHtml(t) {
    var p = core.peerInfo(t.peer), n = pending().length;
    var files = t.kind === 'text' ? '<div class="mu" style="text-align:center">نص من الحافظة (' + t.total + ' حرف)</div>' :
      '<div class="card pad" style="display:flex;flex-direction:column;gap:8px;width:100%">' + t.files.slice(0, 4).map(function (f) {
        var k = U.kindOfMime(f.type, f.name);
        return '<div class="row"><div class="ico s ' + (k === 'image' ? 'iv' : k === 'video' ? 'im' : 'ia') + '">' + ic(k === 'image' ? 'img' : k === 'video' ? 'video' : k === 'audio' ? 'music' : 'file', 20) + '</div><div class="fl"><b class="en" style="text-align:right">' + esc(f.name) + '</b></div><span class="mu"><bdi dir="ltr">' + U.fmtSize(f.size) + '</bdi></span></div>';
      }).join('') + (t.files.length > 4 ? '<div class="mu">+ ' + (t.files.length - 4) + ' ملفات أخرى</div>' : '') + '<div class="sep"></div><div class="row" style="justify-content:space-between"><span class="mu">المجموع</span><b><bdi dir="ltr">' + U.fmtSize(t.total) + '</bdi></b></div></div>';
    var inner = '<div style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center">' + ui.av(p, TV ? 110 : 76, { dot: true }) + '<b style="font-size:' + (TV ? 38 : 21) + 'px">' + esc(p.name) + '</b><span class="mu" style="font-size:' + (TV ? 24 : 15) + 'px">يريد إرسال <b style="color:var(--tx)">' + describe(t) + '</b> إليك</span>' +
      '<div class="row w" style="justify-content:center;gap:8px"><span class="chip v">' + ic('lock', 14) + ' مشفّر</span><span class="chip g">' + ic('timer', 14) + ' ينتهي الطلب خلال <bdi dir="ltr" data-cd="' + t.tid + '">' + ui.fmtCd(t.deadline - Date.now()) + '</bdi></span>' + (n > 1 ? '<span class="chip a">+' + (n - 1) + ' طلبات</span>' : '') + '</div></div>' + files +
      '<div class="row card pad amb" role="button" tabindex="0" data-a="reqfav" data-id="' + t.tid + '" data-fk="reqfav" style="width:100%"><span class="star f" style="border:0">' + ic('star', 22, true) + '</span><div class="fl"><b style="white-space:normal">أضفه إلى المفضلة</b><span class="mu sm" style="white-space:normal">يبقى ظاهرًا دائمًا، والاستلام منه بدون موافقة</span></div>' + tg(!!S.reqFav[t.tid]) + '</div>' +
      '<div class="row" style="width:100%"><button class="btn" style="flex:1.4" data-a="acc" data-id="' + t.tid + '" data-fk="acc" data-autofocus>' + ic('check', 20) + ' قبول</button><button class="btn r f1" data-a="rej" data-id="' + t.tid + '" data-fk="rej">' + ic('x', 20) + ' رفض</button></div>' +
      '<button class="mu" data-a="later" data-id="' + t.tid + '" data-fk="later" style="text-align:center;width:100%">لاحقًا</button>';
    return (TV || DESK) ? '<div class="dlg" role="dialog">' + inner + '</div>' : '<div class="sheet" role="dialog"><div class="grab"></div>' + inner + '</div>';
  }
  function syncRequest() {
    var list = pending().filter(function (t) { return !S.dismissed[t.tid]; });
    if (S.reqTid) {
      var cur = core.getT(S.reqTid);
      if (!cur || cur.state !== 'asking') { S.reqTid = null; if (S.modal) { ui.modalClose(); return; } }
      else { ui.modalRefresh(requestHtml(cur)); return; }
    }
    if (!S.modal && list.length) {
      S.reqTid = list[0].tid;
      ui.modalOpen(requestHtml(list[0]), { focus: TV });
    }
  }

  /* ---------- device sheet ---------- */
  function deviceSheet(id) {
    var p = core.peerInfo(id), paired = core.peers.has(id), fav = core.isFav(id), online = p.online !== false;
    var kinds = [['files', 'file', 'ملفات', 'ia'], ['images', 'img', 'صور', 'im'], ['video', 'video', 'فيديو', 'iv'], ['folder', 'folder', 'مجلد', 'im'], ['clip', 'clip', 'الحافظة', 'iv']];
    var h = '<div style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center">' + ui.av(p, TV ? 100 : 72, { fav: fav, dot: true }) + '<b style="font-size:' + (TV ? 32 : 20) + 'px">' + esc(p.name) + '</b><span class="mu">' + esc(ui.kindName(p.kind)) + ' · ' + esc(ui.status(p)) + '</span></div>';
    if (online && !TV) h += '<div class="qs" style="justify-content:center;gap:10px;flex-wrap:wrap">' + kinds.map(function (x) { return '<button data-a="send-kind" data-k="' + x[0] + '" data-id="' + id + '" data-fk="sk-' + x[0] + '"><div class="ico ' + x[3] + '">' + ic(x[1], 26) + '</div><span>' + x[2] + '</span></button>'; }).join('') + '</div>';
    else if (!online) h += '<div class="card pad mu" style="text-align:center">الجهاز غير متصل الآن. يمكنك إبقاؤه في المفضلة ليظهر دائمًا.</div>';
    if (p.kind === 'tv' && online && !TV) h += swRow('cast', 'im', 'اعرض على الشاشة فور الوصول', '', core.settings.present, 'set-present');
    if (paired && fav && online) h += '<button class="btn g" data-a="go-remote" data-id="' + id + '" data-fk="browse">' + ic('drive', 20) + ' تصفح ملفات هذا الجهاز</button>';
    if (paired) h += '<button class="btn g" data-a="fav" data-id="' + id + '" data-fk="favbtn" data-keep="1"><span class="amb">' + ic('star', 20, fav) + '</span> ' + (fav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة (استلام بدون موافقة)') + '</button><button class="btn r" data-a="unpair" data-id="' + id + '" data-fk="unpair">' + ic('trash', 18) + ' فصل الجهاز</button>';
    else h += '<button class="btn" data-a="pair-nearby" data-id="' + id + '" data-fk="pn">' + ic('link', 20) + ' ربط الجهاز</button>';
    ui.sheet(h, { focus: TV });
  }
  function chooseTarget(then) {
    var ts = core.targets();
    if (!ts.length) { ui.toast('لا يوجد جهاز متصل الآن. اربط جهازًا أولًا'); return; }
    ui.sheet('<b style="font-size:18px;text-align:center">إرسال إلى</b>' + ts.map(function (p) {
      return '<div class="item" role="button" tabindex="0" data-a="target" data-id="' + p.id + '" data-fk="tg-' + p.id + '">' + ui.av(p, 44, { fav: core.isFav(p.id), dot: true }) + '<div class="fl"><b>' + esc(p.name) + '</b><span class="mu sm">' + esc(ui.status(p)) + '</span></div></div>';
    }).join(''), { focus: TV });
    ui.targetFn = then;
  }
  function doSend(id, srcs) {
    if (!srcs || !srcs.length) return;
    var p = core.peerInfo(id);
    core.sendFiles(id, srcs, { present: p.kind === 'tv' && core.settings.present }).then(function (t) { if (t) { if (DESK) ui.toast('بدأ الإرسال إلى ' + p.name); else ui.go('xfer', { id: t.tid }); } });
  }
  async function sendKind(kind, id) { // id optional: otherwise ask where to send
    if (kind === 'clip') {
      var txt = await ui.readClip();
      var go = function (peer, text) { var t = core.sendText(peer, text); if (t) ui.toast('تم إرسال النص إلى ' + core.peerInfo(peer).name); };
      var open = function (peer) {
        if (txt && txt.trim()) go(peer, txt);
        else ui.prompt({ title: 'إرسال نص', text: 'الحافظة فارغة أو غير متاحة. اكتب أو الصق النص:', ok: 'إرسال', max: 100000, fn: function (v) { if (v.trim()) go(peer, v); } });
      };
      if (id) open(id); else chooseTarget(open);
      return;
    }
    var srcs = await ui.pick(kind);
    if (!srcs.length) return;
    if (id) doSend(id, srcs); else chooseTarget(function (peer) { doSend(peer, srcs); });
  }

  /* ---------- actions ---------- */
  function parsePair(text) {
    text = String(text || '').trim();
    var m = text.match(/[?&]pair=(\d{6})/) || text.match(/^(\d{3}\s?\d{3})$/);
    return m ? m[1].replace(/\s/g, '') : '';
  }
  function roomIdFrom(s) { s = String(s || '').trim(); var m = s.match(/\/r\/([A-Za-z0-9]{4,10})/); return m ? m[1] : s.replace(/[^A-Za-z0-9]/g, '').slice(0, 10); }
  function askRoomPass(rid) { ui.prompt({ title: 'غرفة محمية', text: 'أدخل كلمة سر الغرفة', type: 'password', ok: 'دخول', fn: function (v) { core.joinRoom(rid, v); } }); }
  var ACTIONS = {
    tab: function (d) { setTab(d.t); },
    back: function () { ui.back(); },
    go: function (d) { ui.go(d.s, d.id ? { id: d.id } : {}); },
    bell: function () { var p = pending()[0]; if (p) { delete S.dismissed[p.tid]; syncRequest(); } else ui.go('history'); },
    dev: function (d) { deviceSheet(d.id); },
    fav: function (d, el) {
      var on = !core.isFav(d.id); core.setFav(d.id, on);
      ui.toast(on ? 'أُضيف إلى المفضلة — الاستلام منه بدون موافقة' : 'أُزيل من المفضلة');
      if (S.modal && el && el.getAttribute('data-keep')) { ui.modalClose(); deviceSheet(d.id); }
    },
    unpair: function (d) { ui.confirm('فصل الجهاز؟', 'لن يظهر الجهاز في قائمتك ولن يستطيع الإرسال إليك بدون ربط جديد.', 'فصل', function () { core.unpair(d.id); core.setFav(d.id, false); ui.modalClose(); }, true); },
    'pair-nearby': function (d) { core.requestPair(d.id, S.pairFav); ui.toast('أُرسل طلب الربط، بانتظار موافقة الجهاز الآخر'); if (S.modal) ui.modalClose(); },
    'go-remote': function (d) { ui.modalClose(); ui.go('remote', { id: d.id }); },
    acc: function (d) { var t = core.getT(d.id); core.accept(d.id, { fav: !!S.reqFav[d.id] }); if (S.reqTid === d.id) { S.reqTid = null; ui.modalClose(); } if (t && t.dir === 'in' && !DESK && !TV) ui.go('xfer', { id: d.id }); },
    rej: function (d) { core.reject(d.id); if (S.reqTid === d.id) { S.reqTid = null; ui.modalClose(); } },
    later: function (d) { S.dismissed[d.id] = 1; S.reqTid = null; ui.modalClose(); render(true); },
    reqfav: function (d) { S.reqFav[d.id] = !S.reqFav[d.id]; var t = core.getT(d.id); if (t) ui.modalRefresh(requestHtml(t)); },
    'modal-close': function () { if (S.reqTid) { S.dismissed[S.reqTid] = 1; } ui.modalClose(); render(true); },
    'confirm-yes': function () { var f = ui.confirmFn; ui.confirmFn = null; if (f) f(); },
    'prompt-ok': function () { var v = ui.$('#pr-in').value; var f = ui.promptFn; ui.promptFn = null; ui.modalClose(); if (f) f(v); },
    qs: function (d) { sendKind(d.k, null); },
    'send-kind': function (d) { ui.modalClose(); sendKind(d.k, d.id); },
    target: function (d) { var f = ui.targetFn; ui.targetFn = null; ui.modalClose(); if (f) f(d.id); },
    'drop-pick': function (d, el, ev) { if (ev.target.closest('button')) return; sendKind('files', null); },
    ptab: function (d) { S.pairTab = d.v; if (d.v === 'show') ensureCode(); render(true); },
    pairfav: function () { S.pairFav = !S.pairFav; core._favNext = S.pairFav ? Date.now() + 300000 : 0; render(true); },
    scan: function () { scanQr(); },
    'pair-join': function () { var v = ui.$('#pair-in'); var code = parsePair(v && v.value) || (v ? v.value.replace(/\D/g, '') : ''); if (code.length !== 6) { ui.toast('الرمز يتكون من 6 أرقام'); return; } core.joinPair(code, S.pairFav); },
    pause: function (d) { var t = core.getT(d.id); if (t) core.pause(d.id, !t.paused); render(true); },
    cancel: function (d) { core.cancel(d.id); },
    'clear-hist': function () { core.clearHistory(); },
    copy: function (d) { ui.copyText(d.v).then(function (ok) { ui.toast(ok ? 'تم النسخ' : 'تعذر النسخ'); }); },
    rename: function () { ui.prompt({ title: 'اسم هذا الجهاز', value: core.settings.name, max: 40, fn: function (v) { v = v.trim(); if (v) core.saveSettings({ name: v }); } }); },
    server: function () { ui.prompt({ title: 'عنوان سيرفر Hopo (اتركه فارغًا للعمل على نفس الواي فاي)', value: core.serverUrl, placeholder: 'https://hopo.example.com', cls: 'en', max: 200, fn: function (v) { saveServer(v); } }); },
    'setup-save': function () { saveServer(ui.$('#setup-url').value); },
    rm: function (d) { core.saveSettings({ recvMode: d.v }); render(true); },
    'set-clipSync': function () { core.saveSettings({ clipSync: !core.settings.clipSync }); render(true); },
    'set-compress': function () { core.saveSettings({ compress: !core.settings.compress }); render(true); },
    'set-present': function () { core.saveSettings({ present: !core.settings.present }); if (S.modal) deviceSheetRefresh(); render(true); },
    'set-notify': function () {
      var on = !core.settings.notify; core.saveSettings({ notify: on });
      if (on) { if (NB) { NB.requestNotifPermission(); } else if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); }
      applyKeepAlive(); render(true);
    },
    'set-once': function () { S.once = !S.once; render(true); },
    'room-new': function () {
      ui.sheet('<b style="font-size:18px;text-align:center">إنشاء غرفة مؤقتة</b><input class="inp" id="rn" placeholder="اسم الغرفة" maxlength="40" data-autofocus><select class="inp" id="rt"><option value="30">تنتهي بعد 30 دقيقة</option><option value="60">تنتهي بعد ساعة</option><option value="120" selected>تنتهي بعد ساعتين</option><option value="360">تنتهي بعد 6 ساعات</option><option value="1440">تنتهي بعد 24 ساعة</option></select><input class="inp" id="rp" type="password" placeholder="كلمة سر (اختياري)" maxlength="64" autocomplete="new-password"><button class="btn" data-a="room-create">إنشاء</button>', { focus: true });
    },
    'room-create': function () { core.createRoom({ name: ui.$('#rn').value, ttl: +ui.$('#rt').value, pass: ui.$('#rp').value }); },
    'room-join': function () { var id = roomIdFrom(ui.$('#room-code').value); if (id.length < 4) { ui.toast('أدخل رابط الغرفة أو رمزها'); return; } core.joinRoom(id, ''); },
    radd: async function (d) { var srcs = await ui.pick('files'); if (srcs.length) { core.offerToRoom(d.rid, srcs, S.once); ui.toast('عُرضت ' + srcs.length + ' ملفات في الغرفة'); } },
    roffer: function (d) { var r = core.rooms.get(d.rid); var o = r && r.offers.filter(function (x) { return x.id === d.id; })[0]; if (o) { core.downloadOffer(d.rid, o); ui.toast('طُلب الملف من صاحبه…'); } },
    woffer: function (d) { core.withdrawOffer(d.rid, d.id); },
    rclose: function (d) { ui.confirm('إغلاق الغرفة؟', 'ستُغلق للجميع وتختفي كل العروض.', 'إغلاق', function () { core.closeRoom(d.rid); ui.modalClose(); }, true); },
    rleave: function (d) { core.leaveRoom(d.rid); ui.back(); },
    pull: function (d) { core.pullFile(d.peer, d.id); ui.toast('طُلب الملف… ستبدأ عملية الاستلام تلقائيًا'); },
    'lib-open': function (d) { var e = core.library.filter(function (x) { return x.id === d.id; })[0]; if (e) ui.openEntry(e); },
    'lib-save': function (d) { var e = core.library.filter(function (x) { return x.id === d.id; })[0]; if (e) core.saveToDevice(e); },
    'lib-del': function (d) { ui.confirm('حذف الملف؟', 'سيُحذف من هذا الجهاز.', 'حذف', function () { core.removeLib(d.id); ui.modalClose(); }, true); },
    slideshow: function () { var imgs = core.library.filter(function (e) { return e.kind === 'image'; }); if (!imgs.length) { ui.toast('لا توجد صور مستلمة'); return; } ui.viewer(imgs, 0, true); },
    'v-prev': function () { ui.vStep(-1); }, 'v-next': function () { ui.vStep(1); }, 'v-slide': function () { ui.vSlide(); }, 'v-close': function () { ui.closeViewer(); },
    'panel-bg': function (d, el, ev) { if (ev.target === el) ui.back(); },
    'x': function () { }
  };
  function deviceSheetRefresh() { /* sheet toggles re-render via the next open; nothing to do */ }
  function saveServer(v) {
    v = String(v || '').trim();
    try { if (v) localStorage.setItem('hopo.server', v); else localStorage.removeItem('hopo.server'); } catch (e) { /* ignore */ }
    core.setServer(v); render(true);
  }
  function applyKeepAlive() { if (NB) { try { NB.setKeepAlive(!!(core.settings.notify && core.settings.keepAlive)); } catch (e) { /* ignore */ } } }

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-a]'); if (!el) return;
    var a = el.getAttribute('data-a'), f = ACTIONS[a];
    if (!f) return;
    var d = {}; Array.prototype.forEach.call(el.attributes, function (at) { if (at.name.indexOf('data-') === 0) d[at.name.slice(5)] = at.value; });
    try { var r = f(d, el, ev); if (r && r.catch) r.catch(function (e) { console.error(e); }); } catch (e) { console.error(e); }
  });
  document.addEventListener('keydown', function (ev) {
    var t = ev.target;
    if ((ev.key === 'Enter' || ev.key === ' ') && t && t.getAttribute && t.getAttribute('data-a') && t.tagName !== 'BUTTON' && t.tagName !== 'INPUT') { ev.preventDefault(); t.click(); return; }
    if (ev.key === 'Enter' && t && t.id === 'pr-in') { ACTIONS['prompt-ok'](); return; }
    if (ev.key === 'Enter' && t && t.id === 'pair-in') { ACTIONS['pair-join'](); return; }
    if (ev.key === 'Escape' || ev.key === 'BrowserBack' || (TV && ev.key === 'Backspace' && !/^(INPUT|TEXTAREA)$/.test(t.tagName))) { if (ui.handleBack()) ev.preventDefault(); return; }
    if (ui.viewing()) { if (ev.key === 'ArrowLeft') { ui.vStep(1); ev.preventDefault(); } else if (ev.key === 'ArrowRight') { ui.vStep(-1); ev.preventDefault(); } return; }
    if (TV && /^Arrow/.test(ev.key)) { if (spatial(ev.key)) ev.preventDefault(); }
  });
  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'dsearch') { S.q = ev.target.value; var l = ui.$('#devlist'); if (l) { var q = S.q.trim().toLowerCase(); var flt = function (a) { return q ? a.filter(function (p) { return String(p.name).toLowerCase().indexOf(q) >= 0; }) : a; }; l.innerHTML = devList(flt(core.favorites()), flt(othersList())); } }
    if (ev.target.id === 'pair-in') { var v = ev.target.value.replace(/\D/g, '').slice(0, 6); ev.target.value = v.length > 3 ? v.slice(0, 3) + ' ' + v.slice(3) : v; }
  });

  /* ---------- TV spatial navigation ---------- */
  function spatial(key) {
    var scope = ui.$('#viewer') || (S.modal ? ui.$('#modal') : root);
    var els = ui.$$('[data-fk],button,input,select,[tabindex="0"]', scope).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.disabled; });
    var cur = document.activeElement;
    if (!cur || !scope.contains(cur) || cur === document.body) { if (els[0]) { els[0].focus(); return true; } return false; }
    var cr = cur.getBoundingClientRect(), cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2, best = null, bs = Infinity;
    els.forEach(function (e) {
      if (e === cur) return;
      var r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, dx = x - cx, dy = y - cy, ok, prim, sec;
      if (key === 'ArrowLeft') { ok = dx < -4; prim = -dx; sec = Math.abs(dy); }
      else if (key === 'ArrowRight') { ok = dx > 4; prim = dx; sec = Math.abs(dy); }
      else if (key === 'ArrowUp') { ok = dy < -4; prim = -dy; sec = Math.abs(dx); }
      else { ok = dy > 4; prim = dy; sec = Math.abs(dx); }
      if (!ok) return;
      var s = prim + sec * 2.2; if (s < bs) { bs = s; best = e; }
    });
    if (best) { best.focus({ preventScroll: false }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return true; }
    return false;
  }

  /* ---------- QR scanning ---------- */
  window.__hopoScan = function (text, err) {
    if (err || !text) { ui.toast('تعذر قراءة الرمز'); return; }
    var code = parsePair(text);
    if (code) core.joinPair(code, S.pairFav); else ui.toast('هذا الرمز ليس رمز ربط Hopo');
  };
  async function scanQr() {
    if (NB) { NB.scanQr(); return; }
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { ui.toast('المسح بالكاميرا غير مدعوم في هذا المتصفح. أدخل الرمز يدويًا أو استخدم تطبيق الموبايل'); return; }
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { ui.toast('لم يُسمح باستخدام الكاميرا'); return; }
    ui.dialog('<b style="font-size:18px">وجّه الكاميرا نحو الرمز</b><video id="scanv" playsinline muted style="width:100%;border-radius:16px;background:#000"></video><button class="btn g" data-a="modal-close">إلغاء</button>');
    var v = ui.$('#scanv'); v.srcObject = stream; await v.play().catch(function () { });
    var det = new BarcodeDetector({ formats: ['qr_code'] }), stop = false;
    (function loop() {
      if (stop || !ui.$('#scanv')) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      det.detect(v).then(function (r) { if (r && r[0]) { var code = parsePair(r[0].rawValue); if (code) { stop = true; ui.modalClose(); core.joinPair(code, S.pairFav); return; } } setTimeout(loop, 250); }).catch(function () { setTimeout(loop, 400); });
    })();
  }

  /* ---------- core events ---------- */
  function peerName(id) { return core.peerInfo(id).name; }
  core.on('conn', function (ok, why) {
    if (ok) { ensureCode(); if (S.pendingDeepLink) deepLinks(); }
    if (why === 'auth') ui.toast('تعذر التحقق من هوية الجهاز');
    if (why === 'replaced') ui.toast('فُتح Hopo من نافذة أخرى لنفس الجهاز');
    render();
  });
  core.on('peers', function () { render(); if (S.modal && S.modal.html.indexOf('data-a="send-kind"') > 0) { /* keep sheet */ } });
  core.on('settings', function () { render(); });
  core.on('rooms', function () { render(); });
  core.on('library', function () { render(); });
  core.on('history', function () { render(); });
  core.on('paircode', function () { if (topScreen() && topScreen().name === 'connect' || TV) render(true); });
  core.on('paired', function (p) {
    ui.toast('تم الربط مع ' + p.name + (core.isFav(p.id) ? ' وأُضيف للمفضلة' : ''));
    var s = topScreen(); if (s && s.name === 'connect') { S.stack.pop(); }
    render(true);
  });
  core.on('pairfail', function (r) { ui.toast({ bad: 'الرمز غير صحيح أو انتهت صلاحيته', many: 'محاولات كثيرة، انتظر دقيقة', self: 'هذا رمز جهازك أنت', limit: 'وصلت للحد الأقصى من الأجهزة' }[r] || 'تعذر الربط'); });
  core.on('pairdenied', function (id) { ui.toast('رفض الجهاز طلب الربط'); });
  core.on('pairreq', function (p) {
    ui.notify('طلب ربط', p.name + ' يريد الربط معك');
    ui.dialog('<div style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center">' + ui.av(p, 72, { dot: true }) + '<b style="font-size:20px">' + esc(p.name) + '</b><span class="mu">يريد الربط مع جهازك (نفس الشبكة)</span></div><div class="row" style="width:100%"><button class="btn f1" data-a="pr-yes" data-id="' + p.id + '" data-autofocus>قبول</button><button class="btn r f1" data-a="pr-no" data-id="' + p.id + '">رفض</button></div>', { focus: TV });
  });
  ACTIONS['pr-yes'] = function (d) { core.replyPair(d.id, true); ui.modalClose(); };
  ACTIONS['pr-no'] = function (d) { core.replyPair(d.id, false); ui.modalClose(); };
  core.on('incoming', function (t) { ui.notify('طلب استلام', peerName(t.peer) + ' يريد إرسال ' + describe(t).replace(/<[^>]*>/g, '')); syncRequest(); render(); });
  core.on('transfer', function (t) {
    syncRequest();
    var s = topScreen();
    if (s && s.name === 'xfer' && s.id === t.tid) { if (t.dead && t.state === 'done') ui.toast('اكتمل بنجاح'); }
    if (!t.dead && s && s.name === 'xfer') ui.updateProgress(t);
    render();
  });
  core.on('progress', function (t) { ui.updateProgress(t); });
  core.on('received', function (t) {
    ui.notify('وصل ملف', ui.tname(t) + ' من ' + peerName(t.peer));
    if (!t.present && !(t.files.length && core.library.length)) return;
    if (t.present && t.saved.length) { var e = t.saved[0]; if (e.kind === 'image' || e.kind === 'video' || e.kind === 'audio') { var list = t.saved.filter(function (x) { return x.kind !== 'file'; }); ui.viewer(list, 0, list.length > 1); } }
  });
  core.on('text', function (d) {
    var name = peerName(d.from);
    ui.notify('وصل نص', name);
    if (core.settings.clipSync && d.viaFav) ui.copyText(d.text).then(function (ok) { ui.toast('وصل نص من ' + name + (ok ? ' ونُسخ للحافظة' : ''), ok ? null : { label: 'نسخ', fn: function () { ui.copyText(d.text); } }); });
    else ui.toast('وصل نص من ' + name, { label: 'نسخ', fn: function () { ui.copyText(d.text); } });
  });
  core.on('lib', function (from, d) { if (S.remote && S.remote.peer === from) { S.remote.files = d.files || []; S.remote.denied = !!d.denied; render(true); } });
  core.on('roomjoined', function (rid) {
    if (S.modal) ui.modalClose();
    var s = topScreen();
    if (!s || s.name !== 'room' || s.id !== rid) { S.tab = 'rooms'; ui.go('room', { id: rid }); }
  });
  core.on('roomfail', function (r, rid) {
    if (r === 'pass') { ui.toast(S.triedPass ? 'كلمة السر غير صحيحة' : 'الغرفة محمية بكلمة سر'); S.triedPass = true; askRoomPass(rid); return; }
    ui.toast({ none: 'الغرفة غير موجودة أو انتهت', full: 'الغرفة ممتلئة', limit: 'وصلت للحد الأقصى من الغرف' }[r] || 'تعذر الدخول للغرفة');
  });
  core.on('roomclosed', function () { ui.toast('أُغلقت الغرفة'); });

  /* ---------- drag & drop, paste (web desktop) ---------- */
  var dragDepth = 0;
  document.addEventListener('dragenter', function (e) { if (!DESK) return; e.preventDefault(); dragDepth++; var d = ui.$('#drop'); if (d) d.classList.add('over'); });
  document.addEventListener('dragleave', function () { if (!DESK) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) { var d = ui.$('#drop'); if (d) d.classList.remove('over'); } });
  document.addEventListener('dragover', function (e) { if (DESK) e.preventDefault(); });
  document.addEventListener('drop', async function (e) {
    if (!DESK) return; e.preventDefault(); dragDepth = 0; var d = ui.$('#drop'); if (d) d.classList.remove('over');
    var srcs = await ui.filesFromDrop(e.dataTransfer); if (srcs.length) chooseTarget(function (id) { doSend(id, srcs); });
  });
  document.addEventListener('paste', function (e) {
    if (/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName || '')) return;
    var files = e.clipboardData && e.clipboardData.files ? Array.prototype.slice.call(e.clipboardData.files) : [];
    if (!files.length) return;
    e.preventDefault();
    var srcs = files.map(function (f, i) { return H.src.file(new File([f], f.name && f.name !== 'image.png' ? f.name : 'paste-' + Date.now() + '-' + i + '.' + ((f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')), { type: f.type }), ''); });
    chooseTarget(function (id) { doSend(id, srcs); });
  });

  /* ---------- native "share to Hopo" ---------- */
  window.__hopoShared = function (json) {
    var list; try { list = JSON.parse(json); } catch (e) { return; }
    if (!list) return;
    if (list.text) { var go = function (id) { var t = core.sendText(id, list.text); if (t) ui.toast('تم إرسال النص'); }; chooseTarget(go); return; }
    var srcs = core.toSources(list.files || []);
    if (srcs.length) chooseTarget(function (id) { doSend(id, srcs); });
  };

  /* ---------- deep links ---------- */
  function deepLinks() {
    S.pendingDeepLink = false;
    var q = new URLSearchParams(location.search), pc = q.get('pair'), m = location.pathname.match(/^\/r\/([A-Za-z0-9]{4,10})/);
    if (pc && /^\d{6}$/.test(pc)) { core.joinPair(pc, false); }
    if (m) { core.joinRoom(m[1], ''); }
    if (pc || m) { try { history.replaceState(null, '', '/'); } catch (e) { /* ignore */ } }
  }

  /* ---------- init ---------- */
  setInterval(function () {
    ui.updateCountdowns();
    var s = topScreen();
    if (((s && s.name === 'connect' && S.pairTab === 'show') || TV) && core.connected && !codeNow()) core.createPairCode();
    pending().forEach(function (t) { if (t.deadline && t.deadline < Date.now()) { /* core will expire it */ } });
  }, 1000);
  if (!NB && 'Notification' in window && core.settings.notify && Notification.permission === 'default') { document.addEventListener('click', function once() { document.removeEventListener('click', once); try { Notification.requestPermission(); } catch (e) { /* ignore */ } }); }
  applyKeepAlive();
  S.pendingDeepLink = !NB;
  document.title = 'Hopo';
  if (!needSetup()) core.start(); else render(true);
  render(true);
  H.ui.render = render;
})();
