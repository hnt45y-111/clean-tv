/* ===== التشغيل ===== */
let MODE = 'cust';
const LAST = { o: 0, c: 0 };
function setMode(m) { MODE = m; document.body.classList.toggle('owner', m === 'owner'); closeSheet(); }

window.__back = function () {            // يستدعيها زر الرجوع في أندرويد
  if (closeSheet()) return true;
  if (NAV.stack.length) { back(); return true; }
  const n = NAV.cur && NAV.cur.name;
  if (n && n !== 'who' && n !== 'splash') { setMode('cust'); go('who', {}, { root: true }); return true; }
  return false;
};
$('#sheetBg').addEventListener('click', () => closeSheet());

window.onDBChanged = function () {       // تغيّر من نافذة ثانية (نفس الجهاز) → تنبيه وتحديث لحظي
  if (MODE === 'owner') {
    if (DB.orders.length > LAST.o) incoming(DB.orders[DB.orders.length - 1]);
    else if (DB.calls.length > LAST.c) { chime('call'); toast('الزبون يناديك 🔔', 'o', 'bell'); }
  }
  LAST.o = DB.orders.length; LAST.c = DB.calls.length;
  if (NAV.cur && !SHEET.open) { if (NAV.cur.name === 'menu') refreshMenu(); else if (NAV.cur.name !== 'scan' && NAV.cur.name !== 'locate') repaint(); }
};

loadDB(); loadCU();
LAST.o = DB.orders.length; LAST.c = DB.calls.length;
go('splash', {}, { root: true });
