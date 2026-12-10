/* ===== شاشات الزبون ===== */
const MS = { q: '', cat: 'grill' };            // حالة المنيو
let SI = null;                                    // حالة نافذة الوجبة

/* ---------- البداية واختيار الدور ---------- */
SCREENS.splash = {
  cls: 'splash',
  render() {
    const emo = '🍔 🍕 ☕ 🥙 🍗 🍰 🥗 🍟 🍖 🍚 🌯 🍹 '.repeat(8);
    return `<div class="pat">${emo}</div><img class="logo" src="img/icon-512.png" alt=""><h1>سفرة</h1><div class="lat">SUFRA</div><div class="tag">اطلب من مكانك</div>`;
  },
  after() { setTimeout(() => { if (NAV.cur && NAV.cur.name === 'splash') go('who', {}, { root: true }); }, 1700); }
};

SCREENS.who = {
  cls: 'who',
  render() {
    return `<div class="hd"><img src="img/icon-512.png" alt=""><h1>أهلاً بك في سفرة</h1><div class="muted">نسخة تجريبية تعمل بدون إنترنت</div></div>
    <button class="card role" data-a="roleCust"><div class="ri">${ic('utensils', 'lg')}</div><div><b>أنا زبون</b><span>امسح باركود الطاولة واطلب بدون ما تنتظر</span></div></button>
    <button class="card role own" data-a="roleOwner"><div class="ri">${ic('shop', 'lg')}</div><div><b>أنا صاحب المطعم</b><span>لوحة الطلبات والمنيو والطاولات</span></div></button>
    <div class="muted small" style="text-align:center;margin-top:6px">الطلب اللي يرسله الزبون يوصل للوحة المطعم على نفس الجهاز</div>`;
  }
};
ACT.roleCust = () => { setMode('cust'); go(CU.table || CU.type === 'delivery' ? 'menu' : 'locate', {}, { root: true }); };
ACT.toOwner = () => ACT.roleOwner();
ACT.roleOwner = () => { setMode('owner'); go('oOrders', {}, { root: true }); };

/* ---------- تحديد المطعم بالموقع ---------- */
SCREENS.locate = {
  render(p) {
    const found = !!p.found;
    const list = found ? `
      <div class="muted small" style="font-weight:800">أنت قريب من</div>
      <button class="card rcard sel" data-a="rest"><img class="lg" src="img/logo.jpg" alt=""><div style="flex:1"><div style="font-weight:800;font-size:19px">${REST.name} ${REST.sub}</div><div class="muted small" style="margin-top:3px">${ic('pin', 'sm')} على بعد 15 متر · ${REST.address}</div></div><span class="badge g">${ic('check', 'sm')}</span></button>
      <div class="muted small" style="font-weight:800;margin-top:6px">مطاعم أخرى قريبة</div>
      <div class="card rcard dis"><div class="lg" style="display:flex;align-items:center;justify-content:center;font-size:30px;background:var(--c2)">☕</div><b style="flex:1">كافيه الصباح</b><span class="muted small">40 م · قريباً</span></div>
      <div class="card rcard dis"><div class="lg" style="display:flex;align-items:center;justify-content:center;font-size:30px;background:var(--c2)">🍕</div><b style="flex:1">بيتزا النخيل</b><span class="muted small">85 م · قريباً</span></div>
      <button class="btn" data-a="rest" style="margin-top:auto">نعم، هذا مطعمي</button>
      <button class="btn sm ghost" data-a="manualRest">اختر المطعم يدوياً</button>` :
      `<div class="row" style="justify-content:center;padding:26px 0"><div class="spin"></div><b>جاري تحديد موقعك...</b></div><div class="muted small" style="text-align:center">نبحث عن المطاعم القريبة منك</div>`;
    return `<div class="map"><div class="roads"></div>
      <div class="pn" style="left:22%;top:20%">${ic('pin')}</div>
      <div class="pn ${found ? '' : 'g'}" style="left:60%;top:30%">${ic('pin')}</div>
      <div class="pn g" style="left:70%;top:62%">${ic('pin')}</div>
      <div class="me"></div></div>
      <div class="sheetp">${list}</div>`;
  },
  after(p) {
    if (p.found) return;
    try { navigator.geolocation && navigator.geolocation.getCurrentPosition(() => {}, () => {}, { timeout: 3000, maximumAge: 60000 }); } catch (e) {}
    setTimeout(() => { if (NAV.cur && NAV.cur.name === 'locate') { NAV.cur.params.found = true; paint(); vib(20); } }, 1900);
  }
};
ACT.rest = () => go('scan');
ACT.manualRest = () => toast('في النسخة التجريبية مطعم السعفة فقط', '', 'info');

/* ---------- مسح الباركود ---------- */
SCREENS.scan = {
  cls: 'cam',
  render(p) {
    const n = p.table || CU.table || 7;
    return `<div class="feed"></div>
    <div class="camtop"><button class="ibtn" data-a="back">${ic('back')}</button><div style="flex:1"><div style="font-size:21px;font-weight:800">امسح باركود الطاولة</div><div style="opacity:.75;font-size:13.5px">يتحدد المطعم والطاولة تلقائياً</div></div></div>
    <div class="frame" id="frame"><i></i><i></i><i></i><i></i><div class="qrp">${qrSvg(tableLink(n))}</div><div class="ln"></div></div>
    <div class="scanmsg" id="smsg">وجّه الكاميرا نحو الباركود</div>
    <div class="cambot">
      <button class="btn glass" data-a="manualTable">${ic('table')} إدخال رقم الطاولة يدوياً</button>
      <button class="btn glass" data-a="goDelivery">${ic('bike')} أريد توصيل للبيت</button>
    </div>`;
  },
  after(p) {
    const n = p.table || CU.table || 7;
    setTimeout(() => {
      if (!NAV.cur || NAV.cur.name !== 'scan') return;
      const f = $('#frame'); if (!f) return;
      f.classList.add('ok'); vib([30, 40, 30]);
      $('#smsg').innerHTML = `${ic('check')} ${REST.name} · طاولة ${n}`;
      $('#smsg').style.color = '#7CE3AA';
      setTimeout(() => { if (NAV.cur && NAV.cur.name === 'scan') { setTable(n); go('menu', {}, { root: true }); } }, 950);
    }, 2300);
  }
};
function setTable(n) { CU.table = n; CU.type = 'dine'; saveCU(); }
ACT.manualTable = () => openSheet(tablePicker('اختر رقم طاولتك'), null);
ACT.goDelivery = () => { CU.type = 'delivery'; saveCU(); go('menu', {}, { root: true }); };
function tablePicker(title) {
  let g = '';
  for (let i = 1; i <= DB.tables; i++) g += `<button class="pill ${CU.table === i ? 'a' : ''}" data-a="pickTable" data-n="${i}" style="padding:16px 0;text-align:center;font-size:18px;font-weight:800">${i}</button>`;
  return `<h2>${title}</h2><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px">${g}</div>`;
}
ACT.pickTable = t => {
  closeSheet(); setTable(+t.dataset.n); vib(20);
  toast(`تم تثبيت طاولة ${t.dataset.n}`, 'g', 'check');
  if (NAV.cur.name === 'scan') go('menu', {}, { root: true }); else repaint();
};
ACT.back = () => { if (!back()) go('who', {}, { root: true }); };

/* ---------- المنيو الحي ---------- */
function itemHTML(m) {
  const sold = !m.on;
  const inCart = CU.cart.filter(l => l.id === m.id).reduce((s, l) => s + l.qty, 0);
  const price = m.vars ? `<small>ابتداءً من</small> ${fmt(Math.min(...m.vars.map(v => v.p)))}` : fmt(m.price);
  return `<button class="card it ${sold ? 'sold' : ''}" data-a="open" data-id="${m.id}">
    <div class="th">${thumb(m)}${sold ? '<div class="thsold">خلصان</div>' : ''}</div>
    <div style="flex:1;min-width:0"><div class="nm">${esc(m.name)}</div>
      ${sold ? `<span class="soldtag">${ic('close', 'sm')} خلصان حالياً</span>` :
        `<div class="ds">${esc(m.desc)}</div><div class="pr">${price} <small>د.ع</small></div>`}</div>
    <span class="add" data-a="quick" data-id="${m.id}">${ic('plus')}${inCart ? `<span class="q">${inCart}</span>` : ''}</span>
  </button>`;
}
function listHTML() {
  const q = MS.q.trim();
  let out = '';
  CATS.forEach(c => {
    const its = DB.menu.filter(m => m.cat === c.id && (!q || m.name.includes(q) || m.desc.includes(q)));
    if (!its.length) return;
    out += `<div class="sec" id="sec-${c.id}" data-cat="${c.id}"><b>${c.n}</b><span>${its.length} وجبة</span></div>` + its.map(itemHTML).join('');
  });
  return out || `<div class="empty">${ic('search', 'xl')}<b>ما لقينا وجبة بهذا الاسم</b></div>`;
}
function chipsHTML() {
  return CATS.map(c => `<button class="cc ${MS.cat === c.id ? 'a' : ''}" data-a="chip" data-c="${c.id}"><span class="th" style="width:30px;height:30px;font-size:17px;border-radius:50%">${c.img ? `<img src="img/${c.img}.jpg" alt="">` : c.emo}</span>${c.n}</button>`).join('');
}
function cbarHTML() {
  const n = cartCount();
  return n ? `<div class="cbar" id="cbar"><span class="n">${n}</span><span>عرض السلة</span><span style="opacity:.8;font-weight:700">${money(cartTotal())}</span><button class="go" data-a="toCart">متابعة ${ic('next', 'sm')}</button></div>` : '';
}
SCREENS.menu = {
  render() {
    const dine = CU.type === 'dine';
    return `<div class="mhead"><img class="lg" src="img/logo.jpg" alt="">
      <div class="t"><span class="muted small">أهلاً بك في</span><b>${REST.name}</b></div>
      ${dine ? `<button class="badge" data-a="chgTable">${ic('table', 'sm')} طاولة ${CU.table || '؟'}</button>` : `<button class="badge k" data-a="chgMode">${ic('bike', 'sm')} توصيل</button>`}
      ${dine ? `<button class="ibtn" data-a="captain">${ic('bell')}</button>` : ''}</div>
    <div class="search">${ic('search', 'sm')}<input id="q" placeholder="ابحث عن وجبة..." value="${esc(MS.q)}" autocomplete="off"></div>
    <div class="chips" id="chips">${chipsHTML()}</div>
    <div class="scroll" id="mscroll"><div id="list">${listHTML()}</div><div style="height:96px"></div></div>
    <div id="cbarw">${cbarHTML()}</div>`;
  },
  tabs: () => custTabs(),
  after() {
    const q = $('#q');
    q.addEventListener('input', () => { MS.q = q.value; $('#list').innerHTML = listHTML(); $('#mscroll').scrollTop = 0; });
    const sc = $('#mscroll');
    let tick = false;
    sc.addEventListener('scroll', () => {
      if (tick) return; tick = true;
      requestAnimationFrame(() => {
        tick = false;
        const secs = $$('.sec', sc); if (!secs.length) return;
        const top = sc.getBoundingClientRect().top + 30;
        let cur = secs[0];
        secs.forEach(s => { if (s.getBoundingClientRect().top <= top) cur = s; });
        if (cur.dataset.cat !== MS.cat) { MS.cat = cur.dataset.cat; markChip(true); }
      });
    }, { passive: true });
  }
};
function markChip(scrollChip) {
  $$('#chips .cc').forEach(b => {
    const a = b.dataset.c === MS.cat; b.classList.toggle('a', a);
    if (a && scrollChip) b.scrollIntoView({ inline: 'center', block: 'nearest' });
  });
}
ACT.chip = t => {
  MS.cat = t.dataset.c; markChip();
  if (MS.q) { MS.q = ''; $('#q').value = ''; $('#list').innerHTML = listHTML(); }
  const s = $('#sec-' + MS.cat); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
ACT.chgTable = () => openSheet(tablePicker('غيّر الطاولة'), null);
ACT.chgMode = () => { CU.type = 'dine'; saveCU(); go('scan', {}, { root: true }); };
ACT.toCart = () => go('cart', {}, { root: true });

function refreshMenu() {                       // تحديث القائمة وشريط السلة بدون فقدان مكان التمرير
  const l = $('#list'); if (!l) return;
  const sc = $('#mscroll'), st = sc.scrollTop;
  l.innerHTML = listHTML(); sc.scrollTop = st;
  const cb = $('#cbarw'); if (cb) cb.innerHTML = cbarHTML();
  const t = $('#tabs'); if (t && NAV.cur.name === 'menu') t.innerHTML = custTabs();
}

/* ---------- إضافة للسلة ---------- */
function addLine(m, v, qty, note, editIdx) {
  const price = unitPrice(m, v);
  const name = m.name + (m.vars && v != null ? ' (' + m.vars[v].n + ')' : '');
  if (editIdx != null) CU.cart.splice(editIdx, 1);
  const ex = CU.cart.find(l => l.id === m.id && l.v === v && l.note === note);
  if (ex) ex.qty += qty; else CU.cart.push({ id: m.id, v, name, price, qty, note });
  saveCU();
}
ACT.quick = (t, e) => {
  e.stopPropagation();
  const m = item(t.dataset.id);
  if (!m.on) return toast('هذي الوجبة خلصت حالياً', 'o', 'warn');
  if (m.vars) return openItem(m.id);
  addLine(m, null, 1, ''); vib(15); refreshMenu();
};
ACT.open = t => { const m = item(t.dataset.id); if (!m.on) return toast('هذي الوجبة خلصت حالياً', 'o', 'warn'); openItem(m.id); };

function openItem(id, editIdx) {
  const m = item(id);
  let line = editIdx != null ? CU.cart[editIdx] : null;
  const known = NOTES[m.cat] || [];
  const noteParts = line && line.note ? line.note.split(' · ') : [];
  SI = { id, v: m.vars ? (line ? line.v : 0) : null, qty: line ? line.qty : 1, sel: new Set(noteParts.filter(x => known.includes(x))), text: noteParts.filter(x => !known.includes(x)).join(' · '), edit: editIdx };
  const hero = imgOf(m) ? `<img src="${imgOf(m)}" alt="">` : esc(m.emo || '🍽️');
  openSheet(`<div class="hero">${hero}<button class="ibtn x" data-a="closeSheet">${ic('close')}</button></div>
    <div class="row"><h2 style="flex:1">${esc(m.name)}</h2><b class="o" style="font-size:20px" id="ipr">${fmt(unitPrice(m, SI.v))} د.ع</b></div>
    <div class="muted small" style="margin-top:3px">${esc(m.desc)}</div>
    ${m.vars ? `<div class="lbl">الحجم</div><div class="pills" id="vars">${m.vars.map((v, i) => `<button class="pill ${SI.v === i ? 'a' : ''}" data-a="siVar" data-i="${i}">${v.n} · ${fmt(v.p)}</button>`).join('')}</div>` : ''}
    <div class="lbl">تعديلات سريعة</div>
    <div class="pills" id="nts">${known.map(k => `<button class="pill ${SI.sel.has(k) ? 'a' : ''}" data-a="siNote" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>
    <div class="lbl">ملاحظة خاصة للمطبخ</div>
    <textarea class="field" id="itext" placeholder="مثلاً: قلل لحم وزيادة خضار...">${esc(SI.text)}</textarea>
    <div class="row" style="margin-top:18px;gap:12px">
      <div class="stepper"><button data-a="siQ" data-d="1">${ic('plus')}</button><b id="iq">${SI.qty}</b><button data-a="siQ" data-d="-1">${ic('minus')}</button></div>
      <button class="btn" data-a="siAdd" id="iadd" style="flex:1"></button></div>`,
    () => { $('#itext').addEventListener('input', e => { SI.text = e.target.value; }); updItem(); });
}
function updItem() {
  const m = item(SI.id);
  $('#iq').textContent = SI.qty;
  $('#iadd').innerHTML = `${SI.edit != null ? 'حفظ التعديل' : 'أضف للسلة'} · ${money(unitPrice(m, SI.v) * SI.qty)}`;
  $('#ipr').textContent = fmt(unitPrice(m, SI.v)) + ' د.ع';
}
ACT.closeSheet = () => closeSheet();
ACT.siVar = t => { SI.v = +t.dataset.i; $$('#vars .pill').forEach((b, i) => b.classList.toggle('a', i === SI.v)); updItem(); };
ACT.siNote = t => { const k = t.dataset.k; SI.sel.has(k) ? SI.sel.delete(k) : SI.sel.add(k); t.classList.toggle('a'); vib(8); };
ACT.siQ = t => { SI.qty = Math.max(1, SI.qty + (+t.dataset.d)); updItem(); vib(8); };
ACT.siAdd = () => {
  const m = item(SI.id);
  const note = [...SI.sel, SI.text.trim()].filter(Boolean).join(' · ');
  addLine(m, SI.v, SI.qty, note, SI.edit);
  closeSheet(); vib(20);
  toast(SI.edit != null ? 'تم حفظ التعديل' : `أضفنا ${m.name} للسلة`, 'g', 'check');
  if (NAV.cur.name === 'menu') refreshMenu(); else repaint();
};

/* ---------- شريط التبويب للزبون ---------- */
function custTabs() {
  const cur = NAV.cur ? NAV.cur.name : '';
  const act = DB.orders.filter(o => CU.orders.includes(o.id) && o.status !== 'done' && o.status !== 'cancel').length;
  const t = (id, icon, n, badge, a) => `<button class="tab ${cur === id ? 'a' : ''}" data-a="${a || 'tab'}" data-t="${id}">${ic(icon)}${n}${badge ? `<span class="dot">${badge}</span>` : ''}</button>`;
  return t('menu', 'utensils', 'المنيو') + t('cart', 'bag', 'السلة', cartCount()) + t('orders', 'receipt', 'طلباتي', act) +
    (CU.type === 'dine' ? t('x', 'bell', 'الكابتن', 0, 'captain') : '');
}
ACT.tab = t => go(t.dataset.t, {}, { root: true });

/* ---------- السلة والدفع ---------- */
SCREENS.cart = {
  tabs: () => custTabs(),
  render() {
    const dine = CU.type === 'dine';
    const fee = dine ? 0 : REST.deliveryFee;
    const sub = cartTotal();
    if (!CU.cart.length) return `<div class="mhead"><h1 style="flex:1">طلبك</h1></div><div class="empty scroll">${ic('bag', 'xl')}<b style="font-size:18px;color:var(--k)">السلة فارغة</b><div style="margin:6px 0 18px">أضف وجبات من المنيو</div><button class="btn" style="max-width:240px;margin:auto" data-a="tab" data-t="menu">تصفح المنيو</button></div>`;
    const lines = CU.cart.map((l, i) => {
      const m = item(l.id);
      return `<div class="card line"><div class="th">${m ? thumb(m) : '🍽️'}</div>
        <div style="flex:1;min-width:0"><b>${esc(l.name)}</b>${l.note ? `<div class="note">${ic('edit', 'sm')}<span>${esc(l.note)}</span></div>` : ''}
        <div class="o" style="font-weight:800;margin-top:3px">${fmt(l.price * l.qty)}</div></div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px">
          <div class="mini"><button data-a="lq" data-i="${i}" data-d="1">${ic('plus', 'sm')}</button><b>${l.qty}</b><button data-a="lq" data-i="${i}" data-d="-1">${ic(l.qty === 1 ? 'trash' : 'minus', 'sm')}</button></div>
          <button class="small o" style="font-weight:800" data-a="le" data-i="${i}">تعديل</button></div></div>`;
    }).join('');
    const delivery = dine ? '' : `<div class="lbl" style="margin-top:6px">عنوان التوصيل</div>
      <input class="field" id="addr" placeholder="المنطقة، أقرب نقطة دالة" value="${esc(CU.addr)}">
      <input class="field" id="phone" type="tel" inputmode="tel" placeholder="رقم هاتفك" value="${esc(CU.phone)}">`;
    return `<div class="mhead"><h1 style="flex:1">طلبك</h1><button class="ibtn" data-a="toOwner" title="لوحة المطعم">${ic('shop')}</button>${dine ? `<span class="badge">${ic('table', 'sm')} طاولة ${CU.table || '؟'}</span>` : ''}</div>
    <div class="scroll pad" style="padding-bottom:20px">
      <div class="seg" style="margin:6px 0 14px"><button class="${dine ? 'a' : ''}" data-a="ctype" data-t="dine">${ic('table', 'sm')} على الطاولة</button><button class="${dine ? '' : 'a'}" data-a="ctype" data-t="delivery">${ic('bike', 'sm')} توصيل للبيت</button></div>
      ${dine && !CU.table ? `<button class="card" style="width:100%;padding:14px;margin-bottom:12px;color:var(--od);font-weight:800;display:flex;gap:10px;align-items:center" data-a="scanFirst">${ic('scan')} امسح باركود طاولتك أولاً</button>` : ''}
      ${lines}${delivery}
      <div class="card sum"><div class="r"><span>المجموع الفرعي</span><span>${money(sub)}</span></div>${fee ? `<div class="r"><span>أجور التوصيل</span><span>${money(fee)}</span></div>` : ''}<div class="t"><span>الإجمالي</span><span>${money(sub + fee)}</span></div></div>
      <div class="lbl">طريقة الدفع</div>
      <div class="pay"><button class="${CU.pay === 'cash' ? 'a' : ''}" data-a="cpay" data-p="cash">${ic('cash')} ${dine ? 'عند الطاولة' : 'عند الاستلام'}</button><button class="${CU.pay === 'online' ? 'a' : ''}" data-a="cpay" data-p="online">${ic('card')} أونلاين</button></div>
    </div>
    <div class="bottomact"><button class="btn" data-a="submit">${ic('flash')} إرسال الطلب للمطبخ · ${money(sub + fee)}</button></div>`;
  },
  after() {
    const a = $('#addr'), p = $('#phone');
    if (a) a.addEventListener('input', () => { CU.addr = a.value; saveCU(); });
    if (p) p.addEventListener('input', () => { CU.phone = p.value; saveCU(); });
  }
};
ACT.lq = t => {
  const i = +t.dataset.i, l = CU.cart[i];
  l.qty += +t.dataset.d; if (l.qty <= 0) CU.cart.splice(i, 1);
  saveCU(); vib(8); repaint();
};
ACT.le = t => openItem(CU.cart[+t.dataset.i].id, +t.dataset.i);
ACT.ctype = t => { CU.type = t.dataset.t; saveCU(); repaint(); };
ACT.cpay = t => { CU.pay = t.dataset.p; saveCU(); repaint(); };
ACT.scanFirst = () => go('scan', {}, { root: true });
ACT.submit = () => {
  if (!CU.cart.length) return;
  const dine = CU.type === 'dine';
  if (dine && !CU.table) return toast('امسح باركود طاولتك أو اختر رقمها', 'o', 'warn'), go('scan', {}, { root: true });
  if (!dine && (CU.addr.trim().length < 4 || CU.phone.trim().length < 7)) return toast('اكتب العنوان ورقم الهاتف للتوصيل', 'o', 'warn');
  // الوجبات اللي خلصت أثناء ما الزبون يتصفح
  const gone = CU.cart.filter(l => { const m = item(l.id); return !m || !m.on; });
  if (gone.length) { CU.cart = CU.cart.filter(l => !gone.includes(l)); saveCU(); repaint(); return toast(`خلصت: ${gone.map(g => g.name).join('، ')}`, 'r', 'warn'); }
  const fee = dine ? 0 : REST.deliveryFee;
  const o = {
    id: ++DB.seq, type: CU.type, table: dine ? CU.table : null,
    items: CU.cart.map(l => ({ id: l.id, name: l.name, price: l.price, qty: l.qty, note: l.note })),
    total: cartTotal() + fee, fee, status: 'new', ts: now(), pay: CU.pay,
    addr: dine ? '' : CU.addr.trim(), phone: dine ? '' : CU.phone.trim()
  };
  DB.orders.push(o); saveDB();
  CU.orders.unshift(o.id); CU.cart = []; CU.last = o.id; saveCU();
  vib([40, 60, 40]);
  go('orders', { fresh: o.id }, { root: true });
};

/* ---------- تتبع الطلبات ---------- */
const STEPS = ['تم الاستلام', 'قيد التحضير', 'جاهز', null];
const sIdx = s => ({ new: 0, prep: 1, ready: 2, done: 3 }[s] ?? 0);
SCREENS.orders = {
  tabs: () => custTabs(),
  render(p) {
    const mine = CU.orders.map(id => DB.orders.find(o => o.id === id)).filter(Boolean);
    if (!mine.length) return `<div class="mhead"><h1 style="flex:1">طلباتي</h1><button class="ibtn" data-a="toOwner" title="لوحة المطعم">${ic('shop')}</button></div><div class="empty scroll">${ic('receipt', 'xl')}<b style="font-size:18px;color:var(--k)">ما عندك طلبات بعد</b><div style="margin:6px 0 18px">اطلب من المنيو وتابع حالته هنا لحظة بلحظة</div><button class="btn" style="max-width:240px;margin:auto" data-a="tab" data-t="menu">ابدأ الطلب</button></div>`;
    const cur = mine.find(o => o.status !== 'done' && o.status !== 'cancel') || mine[0];
    const idx = sIdx(cur.status), dine = cur.type === 'dine';
    const last = dine ? 'وصل لطاولتك' : 'تم التوصيل';
    const titles = [`وصل طلبك للمطبخ`, `طلبك قيد التحضير`, dine ? 'طلبك جاهز وبالطريق إلك!' : 'طلبك جاهز وبالطريق إلك!', 'بالعافية! نتمنى لك وجبة هنيّة'];
    const etaTs = cur.ts + (10 + Math.min(15, cur.items.reduce((s, l) => s + l.qty, 0) * 2)) * 60000;
    const steps = STEPS.map((s, i) => `<div class="s ${i < idx ? 'd' : i === idx ? (idx === 3 ? 'd' : 'cur') : ''}"><div class="c">${i < idx || (i === idx && idx === 3) ? ic('check', 'sm') : ''}</div>${s || last}</div>`).join('');
    const others = mine.filter(o => o.id !== cur.id).map(o => `<div class="card ordc"><div class="row"><b>طلب #${o.id}</b><span class="badge" style="background:${STATUS[o.status].c}">${STATUS[o.status].n}</span><span class="sp"></span><span class="o" style="font-weight:800">${money(o.total)}</span></div><div class="muted small" style="margin-top:5px">${o.items.map(l => l.qty + '× ' + esc(l.name)).join('، ')}</div></div>`).join('');
    return `<div class="mhead"><h1 style="flex:1">طلباتي</h1><button class="ibtn" data-a="toOwner" title="لوحة المطعم">${ic('shop')}</button><span class="badge soft">طلب #${cur.id}</span></div>
    <div class="scroll"><div class="hero2 ${idx === 3 ? 'done' : ''}"><div class="ch">${ic(idx === 3 ? 'heart' : idx === 2 ? 'bell' : 'chef')}</div><h2 style="margin-top:16px">${p.fresh === cur.id ? '✅ تم إرسال طلبك! ' : ''}${titles[idx]}</h2><div class="muted" style="margin-top:4px">${dine ? 'طاولة ' + cur.table : 'توصيل إلى ' + esc(cur.addr)} · ${cur.items.reduce((s, l) => s + l.qty, 0)} وجبات · ${money(cur.total)}</div></div>
      ${idx < 3 ? `<div class="card eta"><span class="muted">الوقت المتوقع</span><b data-eta="${etaTs}">${Math.max(1, Math.ceil((etaTs - now()) / 60000))} دقيقة</b></div>` : ''}
      <div class="stp"><div class="rail"><i style="height:${idx / 3 * 100}%"></i></div>${steps}</div>
      <div class="pad" style="display:flex;gap:10px;margin:8px 0 10px">
        ${dine && idx < 3 ? `<button class="btn out sm" style="flex:1" data-a="captain">${ic('bell', 'sm')} نادي الكابتن</button>` : ''}
        ${idx === 3 && !cur.rating ? `<button class="btn sm" style="flex:1" data-a="rate" data-id="${cur.id}">${ic('star', 'sm')} قيّم تجربتك</button>` : ''}
        <button class="btn ${idx === 3 ? '' : 'sm'}" style="flex:1" data-a="tab" data-t="menu">${ic('plus', 'sm')} اطلب المزيد</button></div>
      ${idx < 3 ? `<div class="pad"><button class="btn sm ghost" data-a="advance" data-id="${cur.id}">⏩ تجربة: قدّم حالة الطلب (يسوّيها المطبخ عادةً)</button></div>` : ''}
      <div class="pad" style="margin-top:14px">${others ? `<h3 style="margin-bottom:10px">طلبات سابقة</h3>` + others : ''}</div><div style="height:20px"></div></div>`;
  }
};
ACT.advance = t => {
  const o = DB.orders.find(x => x.id === +t.dataset.id); if (!o) return;
  const nx = { new: 'prep', prep: 'ready', ready: 'done' }[o.status];
  if (nx) { o.status = nx; saveDB(); vib(25); repaint(); }
};
ACT.rate = t => {
  const id = +t.dataset.id; let r = 0;
  openSheet(`<div style="text-align:center"><h2>كيف كانت تجربتك؟</h2><div class="muted small">رأيك يساعد المطعم يتحسن</div><div class="stars" id="stars">${[1, 2, 3, 4, 5].map(i => `<button data-a="star" data-n="${i}">${ic('star')}</button>`).join('')}</div><button class="btn" data-a="sendRate" data-id="${id}">إرسال التقييم</button></div>`);
  window._rate = 0;
};
ACT.star = t => { window._rate = +t.dataset.n; $$('#stars button').forEach((b, i) => b.classList.toggle('a', i < window._rate)); vib(10); };
ACT.sendRate = t => {
  if (!window._rate) return toast('اختر عدد النجوم', 'o', 'star');
  const o = DB.orders.find(x => x.id === +t.dataset.id); if (o) { o.rating = window._rate; saveDB(); }
  closeSheet(); toast('شكراً لتقييمك! 💛', 'g', 'heart'); repaint();
};

/* ---------- نداء الكابتن ---------- */
ACT.captain = () => {
  if (CU.type !== 'dine' || !CU.table) return toast('نداء الكابتن متاح داخل المطعم بعد تحديد الطاولة', 'o', 'info');
  const w = CU.calls || {};
  openSheet(`<div class="row"><h2 style="flex:1">ماذا تحتاج؟</h2><span class="badge">${ic('table', 'sm')} طاولة ${CU.table}</span></div>
    <div class="cgrid">${CALLS.map(c => `<button class="cbtn ${now() - (w[c.k] || 0) < 45000 ? 'wait' : ''}" data-a="callk" data-k="${c.k}">${ic(c.ic)}${c.n}</button>`).join('')}</div>`);
};
ACT.callk = t => {
  const c = CALLS.find(x => x.k === t.dataset.k);
  CU.calls = CU.calls || {};
  if (now() - (CU.calls[c.k] || 0) < 45000) return toast('وصل طلبك للكابتن، انتظر لحظات', 'o', 'info');
  CU.calls[c.k] = now(); saveCU();
  DB.calls.push({ id: ++DB.seq, table: CU.table, k: c.k, n: c.n, ts: now(), done: false }); saveDB();
  t.classList.add('wait'); vib([30, 40, 30]);
  toast(`تم إبلاغ الكابتن: ${c.n}`, 'g', 'check');
  setTimeout(closeSheet, 650);
};
