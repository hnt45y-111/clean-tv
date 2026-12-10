/* ===== لوحة المطعم ===== */
const OS = { f: 'new', mcat: 'all', mq: '' };
const ACTIVE = ['new', 'prep', 'ready'];

function otop(title) {
  return `<div class="otop"><img src="img/logo.jpg" alt=""><div style="flex:1;min-width:0"><b>${REST.name}</b><small><span class="live"></span>${title || 'لوحة المطعم · مباشر'}</small></div>
    <button class="ibtn" data-a="sndTog" title="الصوت">${ic(DB.snd ? 'volume' : 'mute')}</button>
    <button class="ibtn" data-a="toCust" title="تبديل لواجهة الزبون">${ic('swap')}</button></div>`;
}
function otabs() {
  const cur = NAV.cur ? NAV.cur.name : '';
  const nn = DB.orders.filter(o => o.status === 'new').length;
  const t = (id, icon, n, b) => `<button class="tab ${cur === id ? 'a' : ''}" data-a="otab" data-t="${id}">${ic(icon)}${n}${b ? `<span class="dot">${b}</span>` : ''}</button>`;
  return t('oOrders', 'receipt', 'الطلبات', nn) + t('oMenu', 'utensils', 'المنيو') + t('oTables', 'table', 'الطاولات') + t('oStats', 'chart', 'الإحصائيات');
}
ACT.otab = t => go(t.dataset.t, {}, { root: true });
ACT.toCust = () => { setMode('cust'); go(CU.table || CU.type === 'delivery' ? 'menu' : 'locate', {}, { root: true }); };
ACT.sndTog = () => { DB.snd = !DB.snd; saveDB(); repaint(); toast(DB.snd ? 'صوت التنبيه شغّال' : 'تم كتم صوت التنبيه', '', DB.snd ? 'volume' : 'mute'); if (DB.snd) chime('order'); };

/* ---------- الطلبات ---------- */
function orderCard(o) {
  const dine = o.type === 'dine';
  const lines = o.items.map(l => `<div class="ln"><b>${l.qty}×</b><span>${esc(l.name)}</span></div>${l.note ? `<div class="nt">${ic('edit', 'sm')}<span>${esc(l.note)}</span></div>` : ''}`).join('');
  const nextBtn = {
    new: `<button class="btn green" data-a="ost" data-id="${o.id}" data-s="prep">${ic('flame', 'sm')} ابدأ التحضير</button>`,
    prep: `<button class="btn green" data-a="ost" data-id="${o.id}" data-s="ready">${ic('check', 'sm')} الطلب جاهز</button>`,
    ready: `<button class="btn dark" data-a="ost" data-id="${o.id}" data-s="done">${dine ? 'تم التقديم للطاولة' : 'خرج للتوصيل / تم التسليم'}</button>`
  }[o.status] || '';
  return `<div class="card oc ${o.status}"><div class="h"><div class="tb">${dine ? ic('table') + ' طاولة ' + o.table : ic('bike') + ' توصيل'}</div><span class="badge soft">#${o.id}</span><span class="sp"></span><span class="muted small" data-ago="${o.ts}">${ago(o.ts)}</span></div>
    <div style="margin-top:8px">${lines}</div>
    ${dine ? '' : `<div class="muted small" style="margin-top:4px">${ic('pin', 'sm')} ${esc(o.addr)} · <a href="tel:${esc(o.phone)}" style="color:var(--od);font-weight:800">${esc(o.phone)}</a></div>`}
    <div class="ft"><b style="font-size:17px;color:var(--od)">${money(o.total)}</b><span class="muted small">${o.pay === 'cash' ? 'نقداً' : 'أونلاين'}</span><span class="sp"></span>${o.rating ? `<span class="badge" style="background:#FFB400">${ic('star', 'sm fill')} ${o.rating}</span>` : ''}</div>
    ${nextBtn || o.status === 'new' ? `<div class="ft" style="border:0;padding-top:0;margin-top:8px">${nextBtn}${o.status === 'new' ? `<button class="btn xb" data-a="ost" data-id="${o.id}" data-s="cancel" title="رفض">${ic('close')}</button>` : ''}</div>` : ''}</div>`;
}
SCREENS.oOrders = {
  tabs: () => otabs(),
  render() {
    const by = s => DB.orders.filter(o => o.status === s).sort((a, b) => s === 'done' ? b.ts - a.ts : a.ts - b.ts);
    const cols = [['new', 'جديد'], ['prep', 'قيد التحضير'], ['ready', 'جاهز للتقديم'], ['done', 'تم التقديم']];
    const calls = DB.calls.filter(c => !c.done);
    const fil = cols.map(([s, n]) => `<button class="of ${OS.f === s ? 'a' : ''}" data-a="ofil" data-s="${s}">${n}<em>${by(s).length}</em></button>`).join('');
    const body = cols.map(([s, n]) => {
      const list = by(s).slice(0, s === 'done' ? 8 : 99);
      return `<div class="col ${OS.f === s ? 'show' : ''}"><h3><i style="background:${STATUS[s].c}"></i>${n} <span class="muted small">(${by(s).length})</span></h3>${list.map(orderCard).join('') || `<div class="empty" style="padding:26px 10px">${ic('check', 'lg')}لا يوجد</div>`}</div>`;
    }).join('');
    return `${otop()}
    ${calls.length ? `<div class="callst">${calls.map(c => `<div class="callc">${ic('bell', 'sm')} طاولة ${c.table} · ${esc(c.n)}<button data-a="calldone" data-id="${c.id}">تم</button></div>`).join('')}</div>` : ''}
    <div class="ofil">${fil}</div>
    <div class="scroll"><div class="kan">${body}</div><div style="height:90px"></div></div>
    <button class="fab" data-a="demoOrder">${ic('plus')} طلب تجريبي</button>`;
  }
};
ACT.ofil = t => { OS.f = t.dataset.s; repaint(); };
ACT.calldone = t => { const c = DB.calls.find(x => x.id === +t.dataset.id); if (c) c.done = true; saveDB(); vib(15); repaint(); };
ACT.ost = t => {
  const o = DB.orders.find(x => x.id === +t.dataset.id); if (!o) return;
  o.status = t.dataset.s; saveDB(); vib(25);
  if (o.status === 'prep' || o.status === 'ready') OS.f = o.status;
  if (o.status === 'done') OS.f = 'done';
  if (o.status === 'cancel') toast(`تم رفض الطلب #${o.id}`, 'r', 'close');
  else toast(`طلب #${o.id}: ${STATUS[o.status].n}`, 'g', 'check');
  repaint();
};
function demoOrder() {
  const pool = DB.menu.filter(m => m.on && m.price <= 20000 && m.cat !== 'pre');
  const pick = [];
  const n = 2 + Math.floor(Math.random() * 2);
  while (pick.length < n && pool.length) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const items = pick.map(m => {
    const notes = NOTES[m.cat] || [];
    return { id: m.id, name: m.name, price: m.price, qty: 1 + Math.floor(Math.random() * 2), note: Math.random() < .55 && notes.length ? notes[Math.floor(Math.random() * notes.length)] : '' };
  });
  const dine = Math.random() < .75;
  const o = { id: ++DB.seq, type: dine ? 'dine' : 'delivery', table: dine ? 1 + Math.floor(Math.random() * DB.tables) : null, items, status: 'new', ts: now(), pay: 'cash', fee: dine ? 0 : REST.deliveryFee, addr: dine ? '' : 'حي الأمل، قرب المدرسة', phone: dine ? '' : '07709990000' };
  o.total = items.reduce((s, l) => s + l.price * l.qty, 0) + o.fee;
  DB.orders.push(o); saveDB();
  incoming(o);
}
ACT.demoOrder = () => { demoOrder(); OS.f = 'new'; repaint(); };
function incoming(o) {                                 // تنبيه بطلب جديد
  chime('order'); vib([80, 60, 80]);
  toast(`طلب جديد من ${o.type === 'dine' ? 'طاولة ' + o.table : 'توصيل'} 🔔`, 'o', 'bell');
}

/* ---------- المنيو ---------- */
SCREENS.oMenu = {
  tabs: () => otabs(),
  render() {
    const q = OS.mq.trim();
    const its = DB.menu.filter(m => (OS.mcat === 'all' || m.cat === OS.mcat) && (!q || m.name.includes(q)));
    const off = DB.menu.filter(m => !m.on).length;
    const chips = `<button class="cc ${OS.mcat === 'all' ? 'a' : ''}" data-a="ocat" data-c="all" style="padding-left:14px">الكل</button>` +
      CATS.map(c => `<button class="cc ${OS.mcat === c.id ? 'a' : ''}" data-a="ocat" data-c="${c.id}" style="padding-left:14px">${c.n}</button>`).join('');
    const rows = its.map(m => `<div class="card orow ${m.on ? '' : 'off'}" data-a="oedit" data-id="${m.id}"><div class="th">${thumb(m)}</div>
      <div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.name)}</b><span class="muted small">${cat(m.cat).n}</span><div class="o" style="font-weight:800">${m.vars ? 'من ' + fmt(Math.min(...m.vars.map(v => v.p))) : fmt(m.price)} د.ع</div></div>
      <div style="text-align:center"><div class="sw ${m.on ? 'on' : ''}" data-a="otog" data-id="${m.id}"></div><div class="small" style="font-weight:800;margin-top:3px;color:${m.on ? 'var(--gd)' : 'var(--m)'}">${m.on ? 'متوفر' : 'خلصان'}</div></div></div>`).join('');
    return `${otop('إدارة المنيو')}
    <div class="row pad" style="padding-top:12px"><div class="search" style="margin:0;flex:1">${ic('search', 'sm')}<input id="oq" placeholder="ابحث عن وجبة..." value="${esc(OS.mq)}" autocomplete="off"></div><button class="ibtn" style="width:46px;height:46px;background:var(--o);color:#fff" data-a="oadd">${ic('plus')}</button></div>
    <div class="chips" style="padding-top:10px">${chips}</div>
    <div class="row pad small muted" style="padding-bottom:8px"><span>${its.length} وجبة${off ? ` · <b style="color:var(--r)">${off} خلصانة</b>` : ''}</span><span class="sp"></span>${off ? `<button class="o" style="font-weight:800" data-a="allon">تفعيل الكل</button>` : ''}</div>
    <div class="scroll pad" id="olist" style="padding-bottom:20px">${rows || `<div class="empty">${ic('search', 'xl')}لا توجد نتائج</div>`}</div>`;
  },
  after() {
    const q = $('#oq');
    q.addEventListener('input', () => { OS.mq = q.value; const st = $('#olist'); repaintKeep(); q.focus(); });
  }
};
function repaintKeep() {                          // يعيد رسم القائمة فقط (حتى ما يضيع التركيز عن مربع البحث)
  const tmp = document.createElement('div'); tmp.innerHTML = SCREENS.oMenu.render();
  $('#olist').innerHTML = $('#olist', tmp).innerHTML;
}
ACT.ocat = t => { OS.mcat = t.dataset.c; repaint(); };
ACT.otog = (t, e) => {
  e.stopPropagation();
  const m = item(t.dataset.id); m.on = !m.on; saveDB(); vib(20);
  toast(`${m.name}: ${m.on ? 'متوفر' : 'خلصان — يظهر للزبائن فوراً'}`, m.on ? 'g' : 'o', m.on ? 'check' : 'close');
  repaint();
};
ACT.allon = () => { DB.menu.forEach(m => m.on = true); saveDB(); toast('كل الوجبات صارت متوفرة', 'g', 'check'); repaint(); };
ACT.oadd = () => editDish(null);
ACT.oedit = t => editDish(t.dataset.id);

let ED = null;
function editDish(id) {
  const m = id ? item(id) : { name: '', price: 0, desc: '', cat: OS.mcat !== 'all' ? OS.mcat : CATS[0].id, img: null, emo: '🍽️', on: true };
  ED = { id, img: m.img, data: null };
  openSheet(`<div class="row"><h2 style="flex:1">${id ? 'تعديل الوجبة' : 'إضافة وجبة'}</h2><button class="ibtn" data-a="closeSheet">${ic('close')}</button></div>
    <div class="row" style="margin-top:14px;gap:14px"><div class="th" id="edth" style="width:96px;height:96px">${thumb(m)}</div>
      <div style="flex:1"><button class="btn sm out" data-a="pickImg">${ic('camera', 'sm')} ${id ? 'تغيير الصورة' : 'رفع صورة'}</button><div class="muted small" style="margin-top:6px">صورة حقيقية للوجبة تزيد المبيعات</div></div>
      <input type="file" id="ef" accept="image/*" class="hide"></div>
    <div class="lbl">اسم الوجبة</div><input class="field" id="en" value="${esc(m.name)}" placeholder="مثلاً: كباب لحم">
    <div class="row" style="gap:10px"><div style="flex:1"><div class="lbl">السعر (د.ع)</div><input class="field" id="ep" type="number" inputmode="numeric" value="${m.vars ? m.vars[0].p : m.price}" ${m.vars ? 'disabled' : ''}></div>
      <div style="flex:1"><div class="lbl">القسم</div><select class="field" id="ec">${CATS.map(c => `<option value="${c.id}" ${c.id === m.cat ? 'selected' : ''}>${c.n}</option>`).join('')}</select></div></div>
    <div class="lbl">الوصف</div><textarea class="field" id="ed" placeholder="وصف قصير يظهر للزبون">${esc(m.desc)}</textarea>
    <div class="row" style="margin-top:18px;gap:10px"><button class="btn" data-a="esave" style="flex:1">${ic('check')} حفظ</button>${id ? `<button class="btn out sm" style="width:54px;height:54px;color:var(--r);box-shadow:inset 0 0 0 2px #F3C9CB" data-a="edel">${ic('trash')}</button>` : ''}</div>`,
    () => {
      $('#ef').addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return;
        try { ED.data = await shrink(f); $('#edth').innerHTML = `<img src="${ED.data}" alt="">`; } catch (x) { toast('تعذر قراءة الصورة', 'r', 'warn'); }
      });
    });
}
ACT.pickImg = () => $('#ef').click();
function shrink(file) {                              // يصغّر الصورة المرفوعة حتى ما تثقّل التطبيق
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const s = Math.min(1, 640 / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', .78));
      };
      im.onerror = rej; im.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
}
ACT.esave = () => {
  const name = $('#en').value.trim(), price = +$('#ep').value, c = $('#ec').value, d = $('#ed').value.trim();
  if (!name) return toast('اكتب اسم الوجبة', 'o', 'warn');
  let m = ED.id ? item(ED.id) : null;
  if (!m) { m = { id: 'u' + (++DB.seq), on: true, vars: null, emo: '🍽️' }; DB.menu.push(m); }
  m.name = name; m.cat = c; m.desc = d;
  if (!m.vars) { if (!(price > 0)) return toast('اكتب السعر', 'o', 'warn'); m.price = price; }
  if (ED.data) m.img = ED.data;
  saveDB(); closeSheet(); vib(20); toast('تم حفظ الوجبة', 'g', 'check'); repaint();
};
ACT.edel = t => {
  if (!t.dataset.sure) { t.dataset.sure = 1; t.style.background = 'var(--r)'; t.style.color = '#fff'; return toast('اضغط مرة ثانية لتأكيد الحذف', 'o', 'trash'); }
  DB.menu = DB.menu.filter(m => m.id !== ED.id); saveDB(); closeSheet(); toast('تم حذف الوجبة', 'r', 'trash'); repaint();
};

/* ---------- الطاولات والباركود ---------- */
const tableBusy = n => DB.occ.includes(n) || DB.orders.some(o => o.table === n && ACTIVE.includes(o.status));
SCREENS.oTables = {
  tabs: () => otabs(),
  render() {
    let g = '';
    for (let i = 1; i <= DB.tables; i++) { const b = tableBusy(i); g += `<button class="tc ${b ? 'occ' : ''}" data-a="otable" data-n="${i}">${ic('chair')}<b>طاولة ${i}</b><small>${b ? 'مشغولة' : 'فارغة'}</small></button>`; }
    const nb = Array.from({ length: DB.tables }, (_, i) => i + 1).filter(tableBusy).length;
    return `${otop('إدارة الطاولات')}
    <div class="scroll"><div class="row pad" style="padding-top:14px"><span class="badge g">${DB.tables - nb} فارغة</span><span class="badge">${nb} مشغولة</span><span class="sp"></span>
      <div class="mini" style="background:#fff;box-shadow:var(--sh)"><button data-a="tcount" data-d="1">${ic('plus', 'sm')}</button><b>${DB.tables}</b><button data-a="tcount" data-d="-1">${ic('minus', 'sm')}</button></div></div>
    <div class="muted small pad" style="margin-top:6px">اضغط على طاولة لعرض باركودها أو تجربتها كزبون</div>
    <div class="tg">${g}</div>
    <div class="pad" style="padding-bottom:24px"><div class="card" style="padding:16px"><div class="row"><b style="flex:1">${ic('pin', 'sm')} موقع المطعم على الخريطة</b><span class="badge g">${ic('check', 'sm')} مثبت</span></div><div class="mapcard"><div class="roads"></div>${ic('pin')}</div><div class="muted small" style="margin-top:8px">${REST.address} · بهذا الموقع يظهر مطعمك تلقائياً للزبائن القريبين</div></div></div></div>`;
  }
};
ACT.tcount = t => {
  const n = DB.tables + (+t.dataset.d);
  if (n < 1 || n > 40) return;
  DB.tables = n; saveDB(); vib(10); repaint();
};
ACT.otable = t => {
  const n = +t.dataset.n, b = tableBusy(n);
  const act = DB.orders.filter(o => o.table === n && ACTIVE.includes(o.status));
  openSheet(`<div class="row"><h2 style="flex:1">طاولة ${n}</h2><span class="badge ${b ? '' : 'g'}">${b ? 'مشغولة' : 'فارغة'}</span></div>
    <div class="qrbox">${qrSvg(tableLink(n))}</div>
    <div class="muted small" style="text-align:center">باركود الطاولة: يفتح المطعم والطاولة تلقائياً داخل التطبيق<br><span style="direction:ltr;display:inline-block;font-size:12px;opacity:.8">${tableLink(n)}</span></div>
    ${act.length ? `<div class="muted small" style="margin-top:10px">طلبات نشطة: ${act.map(o => '#' + o.id).join('، ')}</div>` : ''}
    <div style="display:flex;flex-direction:column;gap:10px;margin-top:16px">
      <button class="btn" data-a="tryScan" data-n="${n}">${ic('scan')} جرّب المسح كزبون على هذه الطاولة</button>
      <button class="btn out sm" data-a="tflip" data-n="${n}">${DB.occ.includes(n) ? 'تحويلها إلى فارغة' : 'تعليمها كمشغولة'}</button></div>`);
};
ACT.tflip = t => { const n = +t.dataset.n; DB.occ = DB.occ.includes(n) ? DB.occ.filter(x => x !== n) : [...DB.occ, n]; saveDB(); closeSheet(); repaint(); };
ACT.tryScan = t => { closeSheet(); setMode('cust'); CU.table = +t.dataset.n; CU.type = 'dine'; saveCU(); go('scan', { table: +t.dataset.n }, { root: true }); };

/* ---------- الإحصائيات والإعدادات ---------- */
SCREENS.oStats = {
  tabs: () => otabs(),
  render() {
    const ok = DB.orders.filter(o => o.status !== 'cancel');
    const rev = ok.reduce((s, o) => s + o.total, 0);
    const cnt = {};
    ok.forEach(o => o.items.forEach(l => { const k = l.name.replace(/ \(.*\)$/, ''); cnt[k] = (cnt[k] || 0) + l.qty; }));
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6), mx = top.length ? top[0][1] : 1;
    const rated = ok.filter(o => o.rating), avgR = rated.length ? (rated.reduce((s, o) => s + o.rating, 0) / rated.length).toFixed(1) : '—';
    const dl = ok.filter(o => o.type === 'delivery').length;
    return `${otop('الإحصائيات')}
    <div class="scroll"><div class="kpi">
      <div class="card"><b>${ok.length}</b><span>طلب اليوم</span></div>
      <div class="card"><b class="o">${fmt(rev)}</b><span>إيراد اليوم (د.ع)</span></div>
      <div class="card"><b>${ok.length ? fmt(Math.round(rev / ok.length)) : 0}</b><span>متوسط الطلب (د.ع)</span></div>
      <div class="card"><b>${avgR} <span style="font-size:16px;color:#FFB400">★</span></b><span>تقييم الزبائن (${rated.length})</span></div></div>
    <div class="pad"><div class="card" style="padding:16px"><h3>الأكثر طلباً</h3>${top.map(([n, v]) => `<div class="bar"><span class="nm">${esc(n)}</span><div class="tr"><i style="width:${v / mx * 100}%"></i></div><span class="v">${v}</span></div>`).join('') || '<div class="muted">لا توجد بيانات</div>'}</div>
      <div class="card" style="padding:16px;margin-top:12px"><h3>نوع الطلبات</h3><div class="bar"><span class="nm">على الطاولة</span><div class="tr"><i style="width:${ok.length ? (ok.length - dl) / ok.length * 100 : 0}%"></i></div><span class="v">${ok.length - dl}</span></div><div class="bar"><span class="nm">توصيل</span><div class="tr"><i style="width:${ok.length ? dl / ok.length * 100 : 0}%"></i></div><span class="v">${dl}</span></div></div>
      <div class="card" style="padding:16px;margin:12px 0"><h3>${REST.name} ${REST.sub}</h3><div class="muted small" style="margin-top:6px;line-height:1.9">${ic('pin', 'sm')} ${REST.address}<br>${ic('phone', 'sm')} ${REST.phones.join(' · ')}<br>${ic('user', 'sm')} إنستغرام ${REST.insta}</div></div>
      <button class="btn out" data-a="resetAll" style="margin-bottom:24px">${ic('refresh')} إعادة ضبط بيانات التجربة</button></div></div>`;
  }
};
ACT.resetAll = t => {
  if (!t.dataset.sure) { t.dataset.sure = 1; t.innerHTML = 'اضغط مرة ثانية لتأكيد المسح'; return; }
  resetAll(); OS.f = 'new'; repaint(); toast('رجعنا بيانات التجربة للبداية', 'g', 'check');
};
