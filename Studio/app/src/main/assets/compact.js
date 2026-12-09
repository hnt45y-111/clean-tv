'use strict';
/* ============================================================ compact settings
   Every settings box of the design editor becomes one short row: its name and what is chosen now.
   Tapping the row opens that box only, as a sheet from the bottom. A one-choice box closes by itself after the pick.
   In «الإعدادات» only the basic boxes show; the rest wait behind «خيارات أكثر».
   This file only changes how the boxes are shown: every button keeps its own code, because the open box stays inside #dPanel. */
(function () {
  const BASIC = ['اسم الشاشة', 'شاشة التوقف', 'تنبيه الأذان', 'المدينة', 'مباريات أي فريق', 'الدين والمذهب', 'قنواتي الخاصة', 'تطبيق الأفلام والمسلسلات', 'وضع الهدوء الليلي'];
  const MULTI = ['src', 'ttool', 'tmove'];
  let openKey = null, closeAfter = false, moreOpen = false, ctlOpen = null;
  const css = document.createElement('style');
  css.textContent = `
.cxRow{display:flex;align-items:center;gap:10px;width:100%;text-align:right;background:var(--panel);border:1px solid var(--line);border-radius:var(--r2);padding:14px 14px;margin-bottom:8px;color:var(--ink);font:inherit;min-height:54px}
.cxRow:active{background:var(--panel2)}
.cxRow .cxT{flex:1;min-width:0;font-weight:700;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cxRow .cxV{max-width:46%;color:var(--act);font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cxRow svg{width:18px;height:18px;flex:none;stroke:var(--mute);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.cxRow.cxMore{background:transparent;border-style:dashed;justify-content:center}
.cxRow.cxMore .cxT{flex:none}
.cxBody{display:none!important}
.cxBody.cxOpen{display:block!important;position:fixed;left:0;right:0;bottom:0;max-height:82vh;overflow-y:auto;z-index:51;margin:0!important;border-radius:26px 26px 0 0!important;padding:12px 16px max(22px,env(safe-area-inset-bottom))!important;box-shadow:0 -20px 60px rgba(0,0,0,.45);animation:cxUp .24s cubic-bezier(.2,.8,.2,1)}
.cxBody.cxOpen.cxNoAnim{animation:none}
.cxBody.cxOpen::before{content:'';display:block;width:44px;height:5px;border-radius:5px;background:var(--ac);opacity:.55;margin:0 auto 12px}
@keyframes cxUp{from{transform:translateY(40%);opacity:.4}to{transform:none;opacity:1}}
body.cxOn #design{z-index:30}
#dPanel.cxHas{animation:none!important;transform:none!important}
#cxMask{position:fixed;top:0;right:0;bottom:0;left:0;background:rgba(3,6,14,.6);z-index:50;display:none}
#cxMask.on{display:block}
.cxDone{margin-top:14px}
.cxCtl{display:flex;align-items:center;gap:10px;width:100%;background:var(--panel2);border:1px solid var(--line);border-radius:var(--r2);padding:12px 14px;color:var(--ink);font:inherit;text-align:right}
.cxCtl span{flex:1;font-weight:700;font-size:14px}
.cxCtl b{color:var(--act);font-size:13px;font-weight:600;max-width:50%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cxCtl svg{width:16px;height:16px;stroke:var(--mute);fill:none;stroke-width:2}
.ctl.cxC>.lb,.ctl.cxC>.chips{display:none}
.ctl.cxC.cxCOpen>.chips{display:flex;margin-top:10px}
`;
  document.head.appendChild(css);
  const chev = '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>';
  const down = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

  function title(pn) { const h = pn.querySelector('h2'); return h ? clean(h.textContent).replace(/[؟?]$/, '') : ''; }
  function summary(pn) {
    const on = [...pn.querySelectorAll('.chip.on')].filter(c => !c.closest('[data-tmove]')).map(c => clean(c.textContent).replace(/^\d+\s*·\s*/, ''));
    if (on.length) return on.length > 2 ? on.slice(0, 2).join('، ') + ' +' + (on.length - 2) : on.join('، ');
    const tag = pn.querySelector('.tag'); if (tag) { const it = tag.closest('.item'); const b = it && it.querySelector('b'); if (b) return clean(b.textContent); }
    const tg = pn.querySelector('.toggle'); if (tg) return tg.classList.contains('on') ? 'شغّال' : 'متوقف';
    const inp = pn.querySelector('input:not([type=range]):not([type=file])'); if (inp && inp.value) return inp.value;
    return '';
  }
  /* a box with one group of choices and nothing else to set: closes by itself after the pick */
  function oneChoice(pn) {
    const groups = pn.querySelectorAll('.chips,.list').length;
    if (groups !== 1) return false;
    if (pn.querySelector('input,textarea,select,.toggle')) return false;
    const other = [...pn.querySelectorAll('button')].filter(b => !b.classList.contains('chip') && !b.classList.contains('cxDone'));
    return !other.length;
  }
  function mask() {
    let m = document.getElementById('cxMask');
    const p = document.getElementById('dPanel');
    if (!m || m.parentNode !== p) { if (m) m.remove(); m = document.createElement('div'); m.id = 'cxMask'; p.appendChild(m); }
    return m;
  }
  function closeBox() {
    openKey = null;
    document.querySelectorAll('#dPanel .cxOpen').forEach(x => { x.classList.remove('cxOpen'); const d = x.querySelector(':scope > .cxDone'); if (d) d.remove(); });
    const m = document.getElementById('cxMask'); if (m) m.classList.remove('on');
    const p = document.getElementById('dPanel'); if (p) p.classList.remove('cxHas'); document.body.classList.remove('cxOn');
  }
  function openBox(pn, anim) {
    document.querySelectorAll('#dPanel .cxOpen').forEach(x => { if (x !== pn) x.classList.remove('cxOpen'); });
    openKey = pn.dataset.cxk;
    pn.classList.toggle('cxNoAnim', !anim);
    pn.classList.add('cxOpen');
    if (!pn.querySelector(':scope > .cxDone')) { const d = document.createElement('button'); d.className = 'btn sec full cxDone'; d.textContent = 'تم'; pn.appendChild(d); }
    mask().classList.add('on');
    document.getElementById('dPanel').classList.add('cxHas'); document.body.classList.add('cxOn');
  }

  function compactCtls(pn) {
    /* inside the editor of one part: each choice line (font, colour, shape…) becomes a short line that opens in place */
    pn.querySelectorAll('.ctl').forEach((c, i) => {
      if (c.classList.contains('cxC') || !c.querySelector(':scope > .chips')) return;
      const lb = c.querySelector(':scope > .lb span'), name = lb ? clean(lb.textContent) : '';
      const on = [...c.querySelectorAll('.chip.on')].map(x => clean(x.textContent)).join('، ') || 'الافتراضي';
      const key = name || String(i);
      c.classList.add('cxC'); c.dataset.cxc = key;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cxCtl'; b.innerHTML = `<span></span><b></b>${down}`;
      b.querySelector('span').textContent = name; b.querySelector('b').textContent = on;
      b.onclick = ev => { ev.stopPropagation(); const o = !c.classList.contains('cxCOpen'); pn.querySelectorAll('.cxCOpen').forEach(x => x.classList.remove('cxCOpen')); c.classList.toggle('cxCOpen', o); ctlOpen = o ? key : null; };
      c.insertBefore(b, c.firstChild);
      if (ctlOpen === key && !closeAfter) c.classList.add('cxCOpen');
    });
  }

  function compact() {
    const p = document.getElementById('dPanel'); if (!p || typeof D === 'undefined' || !D) return;
    const tab = D.tab;
    let carD = false; try { carD = typeof isCarD === 'function' && isCarD(); } catch (e) {}
    const panels = [...p.querySelectorAll('.panel')].filter(pn => !pn.dataset.cxk && !pn.closest('.cxBody') && pn.querySelector('h2'));
    const more = [];
    panels.forEach((pn, i) => {
      if (pn.querySelector('[data-hide],[data-reset]')) { compactCtls(pn); return; }   /* the editor of the part you picked stays open */
      const t = title(pn); if (!t) return;
      const key = tab + ':' + t;
      pn.dataset.cxk = key; pn.classList.add('cxBody');
      const row = document.createElement('button'); row.type = 'button'; row.className = 'cxRow'; row.dataset.cxr = key;
      row.innerHTML = `<span class="cxT"></span><span class="cxV"></span>${chev}`;
      row.querySelector('.cxT').textContent = t; row.querySelector('.cxV').textContent = summary(pn);
      pn.parentNode.insertBefore(row, pn);
      if (tab === 'set' && !carD && !BASIC.some(b => t.indexOf(b) === 0)) { row.classList.add('cxAdv'); more.push(row); }
    });
    if (more.length && !p.querySelector('.cxMore')) {
      const m = document.createElement('button'); m.type = 'button'; m.className = 'cxRow cxMore';
      m.innerHTML = `<span class="cxT">${moreOpen ? 'خيارات أقل' : 'خيارات أكثر (' + more.length + ')'}</span>${down}`;
      m.onclick = ev => { ev.stopPropagation(); moreOpen = !moreOpen; designPanel(); };
      p.appendChild(m);
    }
    /* the advanced rows all move under «خيارات أكثر», in their order */
    const mb = p.querySelector('.cxMore');
    if (mb) more.forEach(r => { const pn = r.nextElementSibling; mb.parentNode.insertBefore(r, null); if (pn && pn.classList.contains('cxBody')) mb.parentNode.insertBefore(pn, null); r.style.display = moreOpen ? '' : 'none'; });
    /* toggles left loose at the end of «الإعدادات» go under «خيارات أكثر» too */
    if (mb && tab === 'set') [...p.children].forEach(ch => { if (ch.classList.contains('list') && !ch.closest('.cxBody')) { mb.parentNode.appendChild(ch); ch.style.display = moreOpen ? '' : 'none'; } });
    if (openKey && !closeAfter) { const pn = p.querySelector('.cxBody[data-cxk="' + CSS.escape(openKey) + '"]'); if (pn) openBox(pn, false); else closeBox(); }
    else if (closeAfter) closeBox();
    closeAfter = false;
  }

  document.addEventListener('click', e => {
    const p = document.getElementById('dPanel'); if (!p || !p.contains(e.target)) return;
    if (e.target.id === 'cxMask' || e.target.closest('.cxDone')) { e.stopPropagation(); closeBox(); return; }
    const row = e.target.closest('.cxRow[data-cxr]');
    if (row) { e.stopPropagation(); const pn = p.querySelector('.cxBody[data-cxk="' + CSS.escape(row.dataset.cxr) + '"]'); if (pn) { try { tap(); } catch (er) {} openBox(pn, true); } return; }
    const box = e.target.closest('.cxOpen'), pick = e.target.closest('.chip,.item.tap');
    if (box && pick && oneChoice(box) && !MULTI.some(k => pick.dataset[k] !== undefined)) {
      closeAfter = true;
      setTimeout(() => { if (closeAfter) { closeAfter = false; closeBox(); designPanel(); } }, 0);
    }
    if (!box && pick && pick.closest('.ctl.cxC')) closeAfter = true, ctlOpen = null, setTimeout(() => { closeAfter = false; }, 0);
  }, true);

  if (typeof designPanel === 'function') {
    const _dp = designPanel;
    designPanel = function () { const r = _dp.apply(this, arguments); try { compact(); } catch (e) {} return r; };
  }
  /* changing tab or leaving the editor closes any open box */
  if (typeof show === 'function') { const _sh = show; show = function (id) { closeBox(); moreOpen = false; return _sh.apply(this, arguments); }; }
})();
