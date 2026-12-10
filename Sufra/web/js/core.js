/* ===== النواة: التخزين المحلي (أوفلاين)، الأدوات، الشاشات، النوافذ السفلية، الصوت ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = n => Number(n).toLocaleString('en-US');
const money = n => fmt(n) + ' د.ع';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => Date.now();
const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const ago = ts => {
  const s = Math.max(0, Math.floor((now() - ts) / 1000));
  if (s < 45) return 'الآن';
  const m = Math.round(s / 60);
  if (m < 60) return `منذ ${m} د`;
  return `منذ ${Math.round(m / 60)} س`;
};

/* ---------- قاعدة البيانات المحلية ---------- */
const DBK = 'sufra.db.v2', CUK = 'sufra.cust.v2';
let DB, CU;

function seedDB() {
  const menu = RAW.map((r, i) => ({
    id: 'm' + (i + 1), cat: r[0], name: r[1], price: r[2], img: r[3] || null,
    desc: r[4] || '', emo: r[5] || null, vars: r[6] ? r[6].map(v => ({ n: v[0], p: v[1] })) : null,
    on: true
  }));
  // بعض الوجبات «خلصانة» من البداية حتى تشوف الشكل
  ['كبسة لحم', 'مندي لحم عجل', 'كيلو سمك سمتي'].forEach(n => { const m = menu.find(x => x.name === n); if (m) m.on = false; });
  const byName = n => menu.find(m => m.name === n);
  const line = (n, q, note) => { const m = byName(n); return { id: m.id, name: m.name, price: m.price, qty: q, note: note || '' }; };
  const t = now();
  const mk = (id, table, mins, status, items, extra) => {
    const total = items.reduce((s, l) => s + l.price * l.qty, 0);
    return Object.assign({ id, type: 'dine', table, items, total, status, ts: t - mins * 60000, pay: 'cash' }, extra || {});
  };
  const orders = [
    mk(101, 3, 38, 'done', [line('كيلو كباب', 1), line('بيبسي', 4)]),
    mk(102, 8, 33, 'done', [line('نفر مشكل', 2, 'قلل ملح'), line('لبن', 2)]),
    mk(103, 1, 27, 'done', [line('مندي دجاج', 1), line('بيبسي', 2)]),
    mk(104, 6, 24, 'done', [line('بيتزا لحم', 1), line('كرسبي 8 قطع', 1)]),
    mk(105, 10, 18, 'done', [line('نص كيلو مشكل', 1), line('تمن فقط', 2)]),
    mk(106, 5, 14, 'done', [line('كنتاكي 6 قطع', 1), line('بيبسي', 3)]),
    mk(107, 2, 9, 'done', [line('نص مندي دجاج', 2), line('سكنجبيل', 2)]),
    mk(108, 9, 7, 'prep', [line('قوزي لحم', 1, 'قلل لحم'), line('بيبسي', 2)]),
    mk(109, 4, 3, 'new', [line('كيلو كباب', 1, 'بدون بصل'), line('نفر معلاك', 1), line('لبن', 2)]),
    mk(110, null, 1, 'new', [line('لفة كص دجاج', 3), line('بيبسي', 3)], { type: 'delivery', addr: 'حي الجامعة، قرب الجسر', phone: '07701234567', fee: REST.deliveryFee, total: 3 * 1500 + 3 * 500 + REST.deliveryFee })
  ];
  return { menu, tables: 12, occ: [], orders, calls: [], seq: 110, snd: true };
}
function loadDB() {
  try { DB = JSON.parse(localStorage.getItem(DBK)); } catch (e) { DB = null; }
  if (!DB || !DB.menu) { DB = seedDB(); saveDB(true); }
}
function saveDB(quiet) {
  try { localStorage.setItem(DBK, JSON.stringify(DB)); } catch (e) { if (!quiet) toast('المساحة ممتلئة: احذف صوراً مرفوعة', 'r'); }
}
function loadCU() {
  try { CU = JSON.parse(localStorage.getItem(CUK)); } catch (e) { CU = null; }
  if (!CU) CU = { table: null, cart: [], orders: [], type: 'dine', pay: 'cash', addr: '', phone: '', last: null };
}
function saveCU() { try { localStorage.setItem(CUK, JSON.stringify(CU)); } catch (e) {} }
function resetAll() {
  localStorage.removeItem(DBK); localStorage.removeItem(CUK);
  loadDB(); loadCU();
}
const item = id => DB.menu.find(m => m.id === id);
const cat = id => CATS.find(c => c.id === id);
const imgOf = m => m.img ? (m.img.startsWith('data:') ? m.img : `img/${m.img}.jpg`) : null;
const thumb = (m, big) => {
  const src = imgOf(m);
  return src ? `<img src="${src}" alt="" loading="lazy" decoding="async">` : esc(m.emo || '🍽️');
};
const unitPrice = (m, v) => (m.vars && v != null && m.vars[v]) ? m.vars[v].p : m.price;
const cartCount = () => CU.cart.reduce((s, l) => s + l.qty, 0);
const cartTotal = () => CU.cart.reduce((s, l) => s + l.price * l.qty, 0);

/* ---------- صوت التنبيه ---------- */
let AC;
function chime(kind) {
  if (!DB.snd) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = AC.currentTime;
    const seq = kind === 'call' ? [[880, 0], [660, .16], [880, .32]] : [[660, 0], [880, .14], [1175, .28]];
    seq.forEach(([f, d]) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + d); g.gain.linearRampToValueAtTime(.22, t0 + d + .02); g.gain.exponentialRampToValueAtTime(.001, t0 + d + .28);
      o.connect(g); g.connect(AC.destination); o.start(t0 + d); o.stop(t0 + d + .3);
    });
  } catch (e) {}
}

/* ---------- Toast ---------- */
let toastT;
function toast(msg, kind = '', icon) {
  const el = $('#toast');
  el.className = kind;
  el.innerHTML = (icon ? ic(icon) : '') + `<span>${esc(msg)}</span>`;
  requestAnimationFrame(() => el.classList.add('on'));
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('on'), 2600);
}

/* ---------- الشاشات (Navigation stack) ---------- */
const NAV = { stack: [], cur: null };
const SCREENS = {};            // name -> { render(params) -> html, after(params) }
function go(name, params = {}, opts = {}) {
  if (NAV.cur && !opts.replace && !opts.root) NAV.stack.push(NAV.cur);
  if (opts.root) NAV.stack = [];
  NAV.cur = { name, params };
  paint();
}
function back() {
  if (!NAV.stack.length) return false;
  NAV.cur = NAV.stack.pop();
  paint();
  return true;
}
function paint(keepScroll) {
  const { name, params } = NAV.cur;
  const view = $('#view');
  const old = keepScroll && $('.scroll', view);
  const st = old ? old.scrollTop : 0;
  const sc = SCREENS[name];
  const same = keepScroll && view.firstElementChild && view.firstElementChild.dataset.s === name;
  view.innerHTML = `<div class="scr ${sc.cls || ''}" data-s="${name}" ${same ? 'style="animation:none"' : ''}>${sc.render(params)}</div>`;
  if (keepScroll) { const n = $('.scroll', view); if (n) n.scrollTop = st; }
  if (sc.tabs) { $('#tabs').innerHTML = sc.tabs(params); } else $('#tabs').innerHTML = '';
  if (sc.after) sc.after(params);
}
function repaint() { if (NAV.cur) paint(true); }

/* ---------- النافذة السفلية (Sheet) ---------- */
const SHEET = { open: false, onClose: null };
function openSheet(html, after, onClose) {
  const sh = $('#sheet');
  sh.innerHTML = `<div class="grab"></div><div class="shbody">${html}</div>`;
  SHEET.open = true; SHEET.onClose = onClose || null;
  $('#sheetBg').classList.add('on'); sh.classList.add('on');
  if (after) after(sh);
}
function closeSheet() {
  if (!SHEET.open) return false;
  SHEET.open = false;
  $('#sheetBg').classList.remove('on'); $('#sheet').classList.remove('on');
  const f = SHEET.onClose; SHEET.onClose = null; if (f) f();
  return true;
}

/* ---------- مفتاح الإجراءات (Event delegation) ---------- */
const ACT = {};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a]');
  if (!t) return;
  const f = ACT[t.dataset.a];
  if (f) { e.preventDefault(); f(t, e); }
});

/* ---------- QR ---------- */
function qrSvg(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}
const tableLink = n => `sufra://${REST.id}/table/${n}`;

/* ---------- تحديث الوقت الحي بدون إعادة رسم ---------- */
setInterval(() => {
  $$('[data-ago]').forEach(el => { el.textContent = ago(+el.dataset.ago); });
  $$('[data-eta]').forEach(el => {
    const left = Math.max(0, Math.ceil((+el.dataset.eta - now()) / 60000));
    el.textContent = left > 0 ? left + ' دقيقة' : 'قريباً جداً';
  });
}, 5000);

/* ---------- مزامنة بين النوافذ (لتجربة شاشتين على نفس الجهاز) ---------- */
window.addEventListener('storage', e => {
  if (e.key === DBK) { loadDB(); window.onDBChanged && window.onDBChanged(true); }
  if (e.key === CUK) { loadCU(); }
});
