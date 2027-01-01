/* «الواجهات الجديدة»: five home screens drawn from the designer's layer file (nv/themes.js, made by tools/nv_build.py):
   أزرق ليلي، ورقي، زمردي، سينمائي، لافندر. Every theme keeps its own layout; the live parts (clock, weather, network,
   storage, ayah / hadith, occasions, photos) are filled from the app, the apps row is drawn from the real apps.
   Each theme opens its own way of showing the settings (nvs.js). ES5 (old TV WebViews). */
(function () {
  'use strict';
  var K = 1920 / 1672;                     /* design units → stage pixels */
  var THEMES = {
    nv_blue: { t: 'blue', n: 'أزرق ليلي', set: 'preview', acc: '#20daff', dark: 1 },
    nv_paper: { t: 'paper', n: 'ورقي', set: 'tabs', acc: '#a23411', dark: 0 },
    nv_emerald: { t: 'emerald', n: 'زمردي', set: 'tabs', acc: '#ffd263', dark: 1 },
    nv_cine: { t: 'cine', n: 'سينمائي', set: 'panel', acc: '#ffc344', dark: 1 },
    nv_lav: { t: 'lav', n: 'لافندر', set: 'tabs', acc: '#8b5cf6', dark: 1 }
  };
  /* how much wider than the design's sample a text may grow before it shrinks (the paper calendar is narrow) */
  var FIT = { paper: { oname: 0.95, osub: 1.2 }, emerald: { oname: 1.1, wtext: 1 }, blue: { oname: 1.12, wtext: 1.15 }, cine: { wtext: 1.1 }, lav: { oname: 1, wtext: 1.1 } };
  var ORDER = ['nv_emerald', 'nv_blue', 'nv_paper', 'nv_cine', 'nv_lav'];
  var DEF = { acc: '', extraN: 3, extraOp: 20, names: true, divider: true, icon: 'm', font: 'm', cardOp: 100, wisdom: 'mix', occ: true, photoSec: 300, photoAuto: true,
    side: 'right', glyph: false, src: 'auto', pin: '', scl: null, pos: null, xw: null,   /* places and added widgets are kept for each interface by itself */
    w: { info: true, photo: true, occ: true, sc: true }, sc: { edit: true, search: true, inputs: true, devset: true, power: true } };
  var FK = 1, api = null, cur = null, el = null, svg = null, appsEl = null, timer = null, wk = '', row = { off: 0, n: 0, sig: '', tiles: [] }, foc = { row: 'ap', i: 0 }, items = { sc: [], ap: [], xw: [] }, ph = { i: 0, t: 0 }, tpl = { xs: [] }, ED = null;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var TEMP = null;
  function cfg() { var c = TEMP || (api && api.cfg()) || {}, o = {}; for (var k in DEF) o[k] = c[k] === undefined ? DEF[k] : c[k]; o.w = merge(DEF.w, c.w); o.sc = merge(DEF.sc, c.sc); return o; }
  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; if (b) for (k in b) o[k] = b[k]; return o; }
  /* write an attribute only when it really changes: every write makes the TV paint the drawing again */
  function sa(e, k, v) { v = String(v); if (e.getAttribute(k) !== v) e.setAttribute(k, v); }
  function ss(e, k, v) { v = String(v); if (e.style[k] !== v) e.style[k] = v; }
  /* the app's data is costly to collect; one reading serves everything drawn in the same moment */
  var DC = null, DT = 0;
  function data(fresh) { var n = Date.now(); if (fresh || !DC || n - DT > 1500) { DC = api.data(); DT = n; } return DC; }
  function q(k) { return svg ? svg.querySelectorAll('[data-k="' + k + '"]') : []; }
  function setT(k, v, i) {
    var l = q(k); if (!l.length) return;
    for (var j = 0; j < l.length; j++) { if (i !== undefined && j !== i) continue; fit(l[j], v); }
  }
  /* a text keeps the room the design gave its sample: longer text gets a smaller font, never below 62% */
  function fit(t, v) {
    if (t.__v === v) return t.__ok; t.__v = v;
    if (t.__fs === undefined) { t.__smp = t.textContent; t.__fs = parseFloat(t.getAttribute('font-size')) || 20; try { t.__w = Math.max(40, t.getComputedTextLength()); } catch (e) { t.__w = 300; } var kk = t.getAttribute('data-k'), ff = (FIT[THEMES[cur].t] || {})[kk]; t.__max = t.__w * (ff || (kk === 'wtext' || kk === 'oname' ? 1.25 : 1.6)); }
    var fk = FK; t.setAttribute('font-size', (t.__fs * fk).toFixed(1)); t.textContent = v;
    try { var w = t.getComputedTextLength(); if (w > t.__max * fk) { var f2 = t.__fs * fk * t.__max * fk / w; t.setAttribute('font-size', Math.max(t.__fs * fk * 0.62, f2).toFixed(1)); t.__ok = f2 >= t.__fs * fk * 0.62; return t.__ok; } } catch (e) {}
    t.__ok = true; return true;
  }
  /* the design's fonts arrive a moment after the drawing: every sample is measured again with them */
  function refit() {
    if (!svg) return; var l = svg.querySelectorAll('[data-k]');
    for (var i = 0; i < l.length; i++) { var t = l[i]; if (t.__smp === undefined) continue; t.setAttribute('font-size', t.__fs); t.textContent = t.__smp; t.__fs = undefined; t.__v = null; }
    wk = ''; var sb = el.querySelector('.nvscs'); if (sb) sb.__s = null; fill(); paint();
  }
  /* does this text fit every element of key k (at the smallest allowed font)? */
  function fits(k, v) { var l = q(k), ok = true; for (var j = 0; j < l.length; j++) if (fit(l[j], v) === false) ok = false; return ok; }
  function arNum(s) { return String(s).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }); }

  function build(id) {
    var th = THEMES[id], src = window.NV_SVG && window.NV_SVG[th.t];
    if (!src) return false;
    if (!el) { el = document.createElement('div'); el.id = 'nv'; ($('stage') || document.body).appendChild(el); }
    el.className = 'nvh nv-' + th.t + (th.dark ? ' nv-dark' : ' nv-light');
    el.innerHTML = src + '<div class="nvscs"></div><div class="nvxs"></div><div class="nvapps"></div>';   /* no id here: the settings show a copy of this screen */
    svg = el.querySelector('svg'); liftShortcuts(); wrapParts(); svg.setAttribute('width', '1920'); svg.setAttribute('height', '1080');
    appsEl = el.querySelector('.nvapps'); items = { sc: [], ap: [], xw: [] };
    el.__ac = '';
    ph.t = 0; wk = ''; row = { off: 0, n: 0, sig: '', tiles: [] };
    return true;
  }
  var NS = 'http://www.w3.org/2000/svg';
  function partOf(lb) { return /اختصار/.test(lb) ? 'sc' : /صور|ألبوم/.test(lb) ? 'photo' : /مناسب|التقويم/.test(lb) ? 'occ' : 'info'; }
  /* every part of the design gets a wrapper that carries the place and the size the user gives it */
  function wrapParts() {
    var ws = Array.prototype.slice.call(svg.querySelectorAll('[data-w]')), seen = {};
    ws.forEach(function (w) {
      var p = partOf(w.getAttribute('data-w')), g = document.createElementNS(NS, 'g');
      seen[p] = (seen[p] || 0) + 1; g.setAttribute('class', 'nvw'); g.setAttribute('data-p', p + (seen[p] > 1 ? seen[p] : ''));
      w.parentNode.insertBefore(g, w); g.appendChild(w);
    });
  }
  /* the five shortcuts of the design are taken out of the big drawing and kept as patterns. Each one shown is a small drawing of its own, so moving
     between them never repaints the background; any other tool of the app is drawn with the same frame and pen */
  var SC5 = ['edit', 'search', 'tvinput', 'settings', 'power'], SCMAX = 8;
  function liftShortcuts() {
    var g = svg.querySelectorAll('[data-sc]'), ids = { inputs: 'tvinput', devset: 'settings' };
    tpl = { xs: [] };
    for (var i = 0; i < g.length; i++) {
      var m = /translate\(([\d.]+)[ ,]+([\d.]+)/.exec(g[i].getAttribute('transform') || ''); if (!m) continue;
      var id = g[i].getAttribute('data-sc'), tx = g[i].querySelector('text');
      tpl[ids[id] || id] = { g: g[i], y: +m[2], n: tx ? tx.textContent.trim() : '' }; tpl.xs.push(+m[1]);
      g[i].removeAttribute('data-sc'); g[i].parentNode.removeChild(g[i]);
    }
    tpl.xs.sort(function (a, b) { return b - a; });
  }
  function scList(c) { return c.scl ? c.scl.slice(0, SCMAX) : SC5.filter(function (x) { return c.sc[x === 'tvinput' ? 'inputs' : x === 'settings' ? 'devset' : x] !== false; }); }
  function scName(id) { var x; return tpl[id] ? tpl[id].n : (x = api.tool(id)) ? x.n : ''; }
  function drawSc(c) {
    var box = el.querySelector('.nvscs'); if (!box || !tpl.search) return;
    var l = c.w.sc === false && !ED ? [] : scList(c).filter(function (id) { return tpl[id] || api.tool(id); }), sig = l.map(function (id) { return id + ':' + scName(id); }).join('|');
    if (box.__s === sig) return; box.__s = sig; box.innerHTML = '';
    var xs = tpl.xs, n = l.length, step = n > xs.length ? (xs[0] - (THEMES[cur].t === 'paper' ? 690 : 540)) / (n - 1) : 0;
    l.forEach(function (id, i) {
      var T = tpl[id] || tpl.search, g = T.g.cloneNode(true), x = step ? xs[0] - i * step : xs[i], y = T.y, s = document.createElementNS(NS, 'svg'), tx = g.querySelector('text');
      if (!tpl[id]) pen(g, id);
      g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y + ')');
      s.setAttribute('viewBox', (x - 95) + ' ' + (y - 60) + ' 190 150'); s.setAttribute('width', 190 * K); s.setAttribute('height', 150 * K);
      s.setAttribute('class', 'nvsc'); s.setAttribute('data-sc', id); s.setAttribute('data-x', x * K);
      s.style.left = ((x - 95) * K) + 'px'; s.style.top = ((y - 60) * K) + 'px';
      s.appendChild(g); box.appendChild(s);
      if (tx) { tx.textContent = scName(id); try { var w = tx.getComputedTextLength(), room = (step || 184) - 12; if (w > room) tx.setAttribute('font-size', (parseFloat(tx.getAttribute('font-size')) * Math.max(0.6, room / w)).toFixed(1)); } catch (e) {} }
    });
    collect();
  }
  function pen(g, id) {
    var ig = g.querySelector('[data-unit="icon"]'), p0 = ig && ig.querySelector('path,circle,rect,line'); if (!p0) return;
    var st = p0.getAttribute('stroke') || ''; if (!/^#/.test(st)) st = THEMES[cur].acc;   /* a gradient does not paint a straight line */
    ['stroke-width', 'stroke-linecap', 'stroke-linejoin'].forEach(function (a) { if (p0.getAttribute(a)) ig.setAttribute(a, p0.getAttribute(a)); });
    ig.setAttribute('stroke', st); ig.setAttribute('fill', 'none'); ig.style.color = st;
    ig.innerHTML = (window.NX && NX.P[(api.tool(id) || {}).ic]) || '';
  }
  /* what the remote can stand on above the apps: the shortcuts, and the added widgets */
  function collect() {
    var sc = el.querySelectorAll('.nvsc'), xw = el.querySelectorAll('.nvx'), i, far = function (a, b) { return b.x - a.x; };
    items.sc = []; items.xw = [];
    for (i = 0; i < sc.length; i++) items.sc.push({ id: sc[i].getAttribute('data-sc'), x: +sc[i].getAttribute('data-x'), el: sc[i] });
    for (i = 0; i < xw.length; i++) items.xw.push({ t: xw[i].getAttribute('data-t'), x: parseFloat(xw[i].style.left) + 190, el: xw[i] });
    items.sc.sort(far); items.xw.sort(far);
  }
  function fixFoc() {
    if (!items[foc.row].length) foc.row = items.ap.length ? 'ap' : items.sc.length ? 'sc' : 'xw';
    if (foc.i >= items[foc.row].length) foc.i = Math.max(0, items[foc.row].length - 1);
  }
  /* the place and the size the user gave each part */
  function applyPos(c) {
    var P = (c.pos || {})[cur] || {}, ws = svg.querySelectorAll('.nvw'), i;
    for (i = 0; i < ws.length; i++) {
      var w = ws[i], o = P[w.getAttribute('data-p')], t = '';
      if (o) {
        if (!w.__c) { try { var b = w.getBBox(); if (b.width) w.__c = [b.x + b.width / 2, b.y + b.height / 2]; } catch (e) {} }
        var z = w.__c || [836, 320], s = o[2] || 1;
        t = 'translate(' + (o[0] + z[0] * (1 - s)).toFixed(2) + ' ' + (o[1] + z[1] * (1 - s)).toFixed(2) + ') scale(' + s + ')';
      }
      if ((w.getAttribute('transform') || '') !== t) { if (t) w.setAttribute('transform', t); else w.removeAttribute('transform'); }
    }
    box(el.querySelector('.nvscs'), P.sc, 1150, tpl.search ? tpl.search.y : 670); box(appsEl, P.ap, 1100, window.NV_META[THEMES[cur].t].apps.y);
  }
  function box(e, o, x, y) { if (!e) return; ss(e, 'transformOrigin', (x * K).toFixed(0) + 'px ' + (y * K).toFixed(0) + 'px'); ss(e, 'transform', o ? 'translate(' + (o[0] * K).toFixed(1) + 'px, ' + (o[1] * K).toFixed(1) + 'px) scale(' + (o[2] || 1) + ')' : ''); }
  /* the widgets the user added: the same ones of the other interfaces, on a card in this interface's colours */
  function drawX(c) {
    var bx = el && el.querySelector('.nvxs'); if (!bx || !window.NX || !NX.xBody) return;
    c = c || cfg(); var l = (c.xw || {})[cur] || []; if (!l.length && !bx.__h) return;
    var d = data(), t = d.time || {}, V = { time: t.hm, day: d.day, greg: d.greg, hijri: d.hijri, left: (d.next || {}).left, temp: d.wx ? d.wx.t : '—' };
    var h = l.map(function (x) {
      return '<div class="nvx" data-xw="' + x.id + '" data-t="' + x.t + '" style="left:' + x.x + 'px;top:' + x.y + 'px;transform:scale(' + (x.s || 1) + ')">' +
        NX.xBody(x.t, d).replace(/<span data-b="(\w+)"><\/span>/g, function (m, k) { return '<span>' + esc(V[k] == null ? '' : V[k]) + '</span>'; }) + '</div>';
    }).join('');
    if (bx.__h === h) return; bx.__h = h; bx.innerHTML = h; collect(); fixFoc(); if (!ED) paint();
  }
  /* ---------- live data ---------- */
  /* the ayah / hadith of the moment; one too long for this theme's frame gives its turn to the next */
  function wisdom(c) {
    var l = window.WISDOM || []; if (!l.length || !q('wtext').length) return;
    var f = l.filter(function (w) { return (c.wisdom === 'ayah' ? w[2] === 'ayah' : c.wisdom === 'hadith' ? w[2] !== 'ayah' : true) && w[2] !== 'verse'; });
    if (!f.length) f = l;
    var sec = Math.max(20, +(api.wisdomSec() || 60)), i0 = Math.floor(Date.now() / (sec * 1000)) % f.length, key = i0 + '|' + c.wisdom + '|' + FK + '|' + f.length;
    if (key === wk) return; wk = key;   /* chosen once per turn, not measured again every few seconds */
    for (var n = 0; n < f.length && n < 40; n++) {
      var w = f[(i0 + n) % f.length], o = { text: w[0], src: w[1], kind: w[2] };
      if (fits('wtext', o.text)) { setT('wsrc', srcText(o)); return; }
    }
  }
  function srcText(w) {
    if (w.kind === 'ayah') return String(w.src).replace(/\s*-\s*الآية\s*/, ' • ');
    return String(w.src).replace(/\s*\(ع\)/g, ' ' + peace(String(w.src))).replace(/\s*\(ص\)/g, ' صلى الله عليه وآله').replace(/^أمير المؤمنين\s+/, '');
  }
  /* «عليها السلام» for the ladies of the household */
  function peace(name) { return /السيدة|فاطمة|الزهراء|زينب|خديجة|المعصومة|أم البنين|نرجس/.test(name) && !/الإمام|النبي/.test(name) ? 'عليها السلام' : 'عليه السلام'; }
  function splitOcc(name) {
    var m = /^(.*?)\s*\((ع|عج|ص)\)\s*$/.exec(name); if (!m) return [name, ''];
    return [m[1], m[2] === 'ص' ? 'صلى الله عليه وآله' : m[2] === 'عج' ? 'عجّل الله فرجه' : peace(m[1])];
  }
  function fill() {
    if (!svg || !api) return;
    var d = data(), c = cfg(), fk = { s: 0.9, m: 1, l: 1.12 }[c.font] || 1;
    if (fk !== FK) { FK = fk; var all = svg.querySelectorAll('[data-k]'); for (var z = 0; z < all.length; z++) all[z].__v = null; }
    var t = d.time || {}, hm = (t.h24 || '').split(':'), h12 = +t.hm.split(':')[0] || 12;
    setT('time', (h12 < 10 ? '0' + h12 : h12) + ':' + (t.mm || '00'));
    setT('day', d.day || '');
    setT('city', d.city || '');
    setT('temp', d.wx ? String(d.wx.t).replace('°', '') + '°C' : '—');
    setT('net', d.net || ''); setT('netname', d.net === 'غير متصل' ? 'الشبكة' : 'Wi-Fi');
    var hi = api.health(), pct = hi && hi.stTotal ? Math.round(100 * (hi.stTotal - hi.stFree) / hi.stTotal) : null;
    setT('stor', pct == null ? '—' : pct + '%');
    var ring = q('ring');
    for (var i = 0; i < ring.length; i++) { var r = +ring[i].getAttribute('r'), cl = 2 * Math.PI * r; sa(ring[i], 'stroke-dasharray', (cl * (pct || 0) / 100).toFixed(2) + ' ' + cl.toFixed(2)); }
    /* analog clock (emerald) */
    var H = +hm[0] || 0, M = +hm[1] || 0, hh = q('hh')[0], mh = q('mh')[0];
    if (hh) { var ah = ((H % 12) + M / 60) / 12 * 2 * Math.PI; sa(hh, 'x2', (59.6 * Math.sin(ah)).toFixed(1)); sa(hh, 'y2', (-59.6 * Math.cos(ah)).toFixed(1)); }
    if (mh) { var am = M / 60 * 2 * Math.PI; sa(mh, 'x2', (90.3 * Math.sin(am)).toFixed(1)); sa(mh, 'y2', (-90.3 * Math.cos(am)).toFixed(1)); }
    /* ayah / hadith */
    wisdom(c);
    /* occasions (from the Hijri calendar of the app) */
    var oc = d.occ || [], o0 = oc[0];
    if (o0) {
      var sp = splitOcc(o0.name);
      setT('odate', arNum(o0.date)); setT('oname', sp[0]); setT('osub', sp[1]);
      setT('olabel', /^اليوم/.test(o0.left || '') ? 'مناسبة اليوم' : 'المناسبة القادمة');
      var dm = arNum(o0.date).split(' '); setT('oday', dm[0] || ''); setT('omon', dm.slice(1).join(' '));
      for (var j = 0; j < 3; j++) { var oj = oc[j]; setT('od' + j, oj ? arNum(oj.date) : ''); setT('on' + j, oj ? oj.name.replace(/\s*\(ع\)/, ' ' + peace(oj.name)) : ''); }
      var mon = arNum(o0.date).split(' ').slice(1).join(' '); setT('otitle', mon ? 'مناسبات ' + mon : 'المناسبات');
    }
    photos(c);
    show(c);
  }
  /* photos: the user's own album (from the box), the app's daily pictures, or the theme's own; one picture can be pinned in the frame */
  var BAD = {};   /* pictures that could not be opened (deleted from the box): the design's own takes their place */
  function put(s, u) {
    if (s.__d === undefined) s.__d = s.getAttribute('href');
    if (!s.__e) { s.__e = 1; s.addEventListener('error', function () { var h = s.getAttribute('href'); if (h !== s.__d) { BAD[h] = 1; s.setAttribute('href', s.__d); } }); }
    if (!u || BAD[u]) u = s.__d; if (s.getAttribute('href') !== u) s.setAttribute('href', u);
  }
  function album(c) { var l = c.src === 'theme' ? [] : c.src === 'bg' ? api.bgPhotos() : api.photos(); return l && l.length ? l : null; }
  function photos(c, force) {
    var A = album(c), slots = q('photo'), bg = q('bgimg')[0];
    if (!slots.length && !bg) return;
    var now = Date.now();
    if (force || !ph.t) ph.t = now;
    else if (c.photoAuto && now - ph.t >= c.photoSec * 1000) { ph.t = now; ph.i++; }
    var n = A ? A.length : 0;
    for (var i = 0; i < slots.length; i++) put(slots[i], c.pin && i === 0 ? c.pin : n ? A[(ph.i + i) % n] : '');
    if (bg) put(bg, c.pin || (n ? A[ph.i % n] : ''));
    var dots = q('dots')[0];
    if (dots) {
      var ds = dots.children, on = n ? ph.i % ds.length : 0, k;
      if (!dots.__a) { var big = 0; for (k = 1; k < ds.length; k++) if (+ds[k].getAttribute('r') > +ds[big].getAttribute('r')) big = k;
        dots.__a = [ds[big].getAttribute('fill'), ds[big].getAttribute('r')]; var o = ds[big === 0 ? 1 : 0]; dots.__b = [o.getAttribute('fill'), o.getAttribute('r')]; }
      for (k = 0; k < ds.length; k++) { var st = k === on ? dots.__a : dots.__b; sa(ds[k], 'fill', st[0]); sa(ds[k], 'r', st[1]); }
    }
  }
  /* settings that hide parts / change the look */
  function show(c) {
    var ws = svg.querySelectorAll('[data-w]');
    for (var i = 0; i < ws.length; i++) {
      var part = partOf(ws[i].getAttribute('data-w')), vis = c.w[part] !== false && !(part === 'occ' && c.occ === false);
      ss(ws[i], 'display', vis || ED ? '' : 'none');   /* while the places are edited a hidden part shows faint, so it can be picked and shown again */
      if (part !== 'sc') ss(ws[i], 'opacity', !vis ? 0.25 : c.cardOp < 100 ? Math.max(0.2, c.cardOp / 100) : '');
    }
    drawSc(c); applyPos(c); drawX(c);
    var sb = el.querySelector('.nvscs'); if (sb) ss(sb, 'opacity', c.w.sc === false ? 0.25 : '');
    var ac = c.acc || THEMES[cur].acc; if (el.__ac !== ac) { el.__ac = ac; el.style.setProperty('--nv-acc', ac); }
  }
  /* ---------- the apps row: every app in one strip. Ten stand clear from the right, then the thin line, then the next ones faint.
     Going left past the line slides the strip: the faint app comes in with the others and turns clear. The line and the faint apps
     never go away: at the end the strip rests and the last ones stay after the line, each turning clear when the remote stands on it. ---------- */
  function drawApps() {
    if (!appsEl) return;
    var m = window.NV_META[THEMES[cur].t], c = cfg(), list = (data().apps || []).filter(function (a) { return a.pkg; });
    var size = { s: 80, m: 92, l: 104 }[c.icon] || 92, sz = size * K;
    var sig = [cur, c.icon, c.names, c.glyph, list.map(function (a) { return a.pkg + '~' + a.label + '~' + String(a.custom || a.icon || '').length + '~' + (a.isNew ? 1 : 0); }).join()].join('|');
    if (sig !== row.sig) {
      var was = foc.m && items.ap[foc.i] && foc.row === 'ap' ? items.ap[foc.i].pkg : '';
      row.sig = sig; row.n = list.length;
      appsEl.innerHTML = '<i class="nvdiv"></i>' + list.map(function (a) {
        var gl = c.glyph && !a.custom && window.NX, ic = a.custom || (gl ? '' : a.icon);
        return '<div class="nva" data-pkg="' + esc(a.pkg) + '" style="top:' + (m.apps.y * K - sz / 2).toFixed(1) + 'px;width:' + sz.toFixed(1) + 'px"><div class="nvz"><div class="nvi' + (gl ? ' gl' : '') + '" style="height:' + sz.toFixed(1) + 'px' + (gl || ic && !/^__/.test(a.pkg) ? '' : ';background:' + esc(a.color || '#445')) + '">' +
          (gl ? NX.icon(NX.glyph(a), Math.round(sz * 0.52), 1.7) : ic ? '<img src="' + esc(ic) + '" alt="">' : '<b>' + esc((a.label || '?').charAt(0)) + '</b>') + '</div>' +
          (c.names ? '<span style="color:' + m.lbl.fill + ';font-size:' + (m.lbl.fs * K).toFixed(1) + 'px;width:' + (100 * K).toFixed(1) + 'px;margin-right:' + ((sz - 100 * K) / 2).toFixed(1) + 'px">' + esc(a.label) + '</span>' : '') + '</div></div>';
      }).join('');
      row.tiles = Array.prototype.slice.call(appsEl.querySelectorAll('.nva')); row.sz = sz;
      items.ap = list.map(function (a) { return { pkg: a.pkg, x: 0 }; });
      if (was) for (var w = 0; w < list.length; w++) if (list[w].pkg === was) foc.i = w;
      var imgs = appsEl.querySelectorAll('img'); for (var i = 0; i < imgs.length; i++) imgs[i].onerror = function () { this.parentNode.innerHTML = '<b>' + esc((this.parentNode.parentNode.textContent || '?').charAt(0)) + '</b>'; };
    }
    /* until the remote is used the first app keeps the light, also when the apps arrive after the start */
    if (!foc.m && items.ap.length) { foc.row = 'ap'; foc.i = 0; }
    fixFoc(); place(); paint();
  }
  /* where every app of the strip stands now (only moves what changed place) */
  function place() {
    var m = window.NV_META[THEMES[cur].t], c = cfg(), xs = m.apps.x, N = xs.length, exN = Math.max(0, c.extraN), T = row.tiles, step = xs[0] - xs[1], side = function (v) { return c.side === 'left' ? 1672 - v : v; };
    if (foc.row === 'ap') { if (foc.i < row.off) row.off = foc.i; else if (foc.i > row.off + N - 1) row.off = foc.i - N + 1; }
    row.off = Math.max(0, Math.min(row.off, row.n - N - Math.min(exN, Math.max(0, row.n - N))));
    var dx = xs[N - 1] - 75;
    for (var i = 0; i < T.length; i++) {
      var r = i - row.off, x, op;
      if (r < 0) { x = xs[0] + step; op = 0; }
      else if (r < N) { x = xs[r]; op = 1; }
      else { x = dx - 69 - (r - N) * 103; op = r - N < exN && x > 40 ? (foc.row === 'ap' && i === foc.i ? 1 : c.extraOp / 100) : 0; if (x < -80) x = -80; }
      x = side(x); items.ap[i].x = x * K; items.ap[i].on = r >= 0 && r < N;
      var k = x.toFixed(1) + '|' + op; if (T[i].__k === k) continue; T[i].__k = k;
      T[i].style.transform = 'translate3d(' + (x * K - row.sz / 2).toFixed(1) + 'px,0,0)';
      T[i].style.opacity = op; T[i].style.visibility = op ? '' : 'hidden';
    }
    var dv = appsEl.querySelector('.nvdiv');
    if (dv) dv.style.cssText = c.divider && exN > 0 && row.n - row.off > N ? 'left:' + (side(dx) * K - m.div.w * K / 2).toFixed(1) + 'px;top:' + (m.div.y1 * K).toFixed(1) + 'px;height:' + ((m.div.y2 - m.div.y1) * K).toFixed(1) + 'px;width:' + (m.div.w * K).toFixed(1) + 'px;background:' + m.div.stroke : 'display:none';
  }
  var pf = null;
  function paint() {
    var it = items[foc.row][foc.i], e = !it ? null : foc.row === 'ap' ? row.tiles[foc.i] : it.el;
    if (pf && pf !== e) pf.classList.remove('f');
    if (e) e.classList.add('f'); pf = e;
  }
  function nearest(rw, x) { var l = items[rw], b = 0, bd = 1e9; for (var i = 0; i < l.length; i++) { if (l[i].on === false) continue; var dd = Math.abs(l[i].x - x); if (dd < bd) { bd = dd; b = i; } } return b; }
  function act(it, row) {
    if (row === 'ap') return api.launch(it.pkg);
    if (row === 'xw') { api.widget(it.t); setTimeout(function () { NV.refresh(); }, 80); return; }
    if (it.id === 'edit') return window.NVS ? NVS.open() : null;
    api.top(it.id);
  }
  /* ---------- «تعديل الأماكن والأحجام»: the arrows choose a part of the home, OK opens what can be done with it (move, size, hide, delete) ---------- */
  var PN = { info: 'الوقت والطقس والآية', photo: 'صوري', occ: 'المناسبات', sc: 'الاختصارات', ap: 'التطبيقات' };
  function bare(k) { return k.replace(/\d+$/, ''); }
  function edList() {
    var l = [], i, ws = svg.querySelectorAll('.nvw'), xw = el.querySelectorAll('.nvx');
    for (i = 0; i < ws.length; i++) { var p = ws[i].getAttribute('data-p'); if (bare(p) !== 'sc') l.push({ k: p, n: PN[bare(p)] }); }
    l.push({ k: 'sc', n: PN.sc }, { k: 'ap', n: PN.ap });
    for (i = 0; i < xw.length; i++) l.push({ x: +xw[i].getAttribute('data-xw'), n: (NX.types[xw[i].getAttribute('data-t')] || [''])[0] });
    return l;
  }
  /* where a part stands on the screen now, in stage pixels */
  function edRect(p) {
    var b = el.getBoundingClientRect(), k = b.width / 1920 || 1, r = null, i, l = p.k === 'sc' ? el.querySelectorAll('.nvsc') : p.k === 'ap' ? row.tiles : el.querySelectorAll(p.x !== undefined ? '[data-xw="' + p.x + '"]' : '[data-p="' + p.k + '"]');
    for (i = 0; i < l.length; i++) {
      if (l[i].style.visibility === 'hidden') continue;
      var c = l[i].getBoundingClientRect(), a = [(c.left - b.left) / k, (c.top - b.top) / k, (c.right - b.left) / k, (c.bottom - b.top) / k]; if (!c.width) continue;
      r = r ? [Math.min(r[0], a[0]), Math.min(r[1], a[1]), Math.max(r[2], a[2]), Math.max(r[3], a[3])] : a;
    }
    return r || [860, 440, 1060, 540];
  }
  function edNear(k) {
    var r = edRect(ED.l[ED.i]), x = (r[0] + r[2]) / 2, y = (r[1] + r[3]) / 2, best = ED.i, bd = 1e9;
    ED.l.forEach(function (p, i) {
      if (i === ED.i) return; var q2 = edRect(p), dx = (q2[0] + q2[2]) / 2 - x, dy = (q2[1] + q2[3]) / 2 - y;
      var on = k === 'ArrowLeft' ? -dx : k === 'ArrowRight' ? dx : k === 'ArrowUp' ? -dy : dy, off = /Left|Right/.test(k) ? Math.abs(dy) : Math.abs(dx);
      if (on > 12 && on + off * 1.6 < bd) { bd = on + off * 1.6; best = i; }
    });
    return best;
  }
  function edDraw() {
    var p = ED.l[ED.i], r = edRect(p), x = Math.max(8, r[0] - 6), y = Math.max(8, r[1] - 6), c = ED.c, hid = p.k && p.k !== 'ap' && c.w[bare(p.k)] === false;
    ED.box.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + (Math.min(1912, r[2] + 6) - x) + 'px;height:' + (Math.min(1072, r[3] + 6) - y) + 'px';
    ED.o = p.x !== undefined ? ['move', 'size', 'del', 'no'] : p.k === 'ap' ? ['move', 'size', 'no'] : ['move', 'size', 'hide', 'no'];
    var T = { move: 'تحريك', size: 'الحجم', hide: hid ? 'إظهار' : 'إخفاء', del: 'حذف الويدجت', no: 'إلغاء' };
    ED.hud.className = 'nvhud' + (r[3] > 850 ? ' up' : '');   /* never over the part itself */
    ED.hud.innerHTML = '<b>' + esc(p.n) + (hid ? ' · مخفي' : '') + '</b>' + (ED.z === 'menu' ? '<div>' + ED.o.map(function (o, i) { return '<i data-eo="' + i + '"' + (i === ED.m ? ' class="on"' : '') + '>' + T[o] + '</i>'; }).join('') + '</div>' :
      '<span>' + { pick: 'الأسهم لاختيار العنصر · OK للتعديل · رجوع للحفظ والخروج', move: 'حرّك بالأسهم · OK للتثبيت', size: '↑ أكبر · ↓ أصغر · OK للتثبيت' }[ED.z] + '</span>');
  }
  function edStep(p, k) {
    var c = ED.c, x = p.x !== undefined, P = c.pos[cur] = c.pos[cur] || {}, o, was, up = k === 'ArrowUp' || k === 'ArrowLeft';
    o = x ? (c.xw[cur] || []).filter(function (w) { return w.id === p.x; })[0] : (P[p.k] = P[p.k] || [0, 0, 1]); if (!o) return;
    was = JSON.stringify(o);
    if (ED.z === 'size') { var s = +Math.max(0.5, Math.min(1.8, ((x ? o.s : o[2]) || 1) * (up ? 1.05 : 1 / 1.05))).toFixed(3); if (x) o.s = s; else o[2] = s; }
    else {
      var dx = k === 'ArrowRight' ? 16 : k === 'ArrowLeft' ? -16 : 0, dy = k === 'ArrowDown' ? 16 : k === 'ArrowUp' ? -16 : 0;
      if (x) { o.x += dx; o.y += dy; } else { o[0] = +(o[0] + dx / K).toFixed(1); o[1] = +(o[1] + dy / K).toFixed(1); }
    }
    show(c); var r = edRect(p);
    if (r[2] < 140 || r[0] > 1780 || r[3] < 90 || r[1] > 1010) { o = JSON.parse(was); if (x) c.xw[cur] = c.xw[cur].map(function (w) { return w.id === p.x ? o : w; }); else P[p.k] = o; show(c); }   /* it cannot leave the screen */
  }
  function edKey(k) {
    var p = ED.l[ED.i], c = ED.c;
    if (ED.z === 'pick') {
      if (k === 'back') return NV.edit(false);
      if (k === 'ok') { ED.z = 'menu'; ED.m = 0; } else if (/^Arrow/.test(k)) ED.i = edNear(k);
    } else if (ED.z === 'menu') {
      if (k === 'back') ED.z = 'pick';
      else if (k === 'ArrowLeft' || k === 'ArrowDown') ED.m = Math.min(ED.o.length - 1, ED.m + 1);
      else if (k === 'ArrowRight' || k === 'ArrowUp') ED.m = Math.max(0, ED.m - 1);
      else if (k === 'ok') {
        var a = ED.o[ED.m]; ED.z = a === 'move' || a === 'size' ? a : 'pick';
        if (a === 'hide') { var w = bare(p.k); c.w[w] = c.w[w] === false; if (w === 'occ' && c.w.occ) c.occ = true; show(c); }
        if (a === 'del') { c.xw[cur] = (c.xw[cur] || []).filter(function (o) { return o.id !== p.x; }); show(c); ED.l = edList(); ED.i = 0; }
      }
    } else if (k === 'ok' || k === 'back') ED.z = 'pick';
    else if (/^Arrow/.test(k)) edStep(p, k);
    edDraw();
  }
  function edEnd() { if (!ED) return; [ED.box, ED.hud].forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); ED = null; TEMP = null; }
  /* a finger: the first tap picks the part, the second opens what can be done with it */
  function edTap(t) {
    for (; t && t !== el && t.getAttribute; t = t.parentNode) {
      if (t.getAttribute('data-eo') !== null) { ED.m = +t.getAttribute('data-eo'); edKey('ok'); return true; }
      var k = t.classList.contains('nvsc') ? 'sc' : t.classList.contains('nva') ? 'ap' : t.getAttribute('data-p'), x = t.getAttribute('data-xw');
      for (var i = 0; i < ED.l.length; i++) if (x !== null ? ED.l[i].x === +x : k && ED.l[i].k === k) { if (i === ED.i) edKey('ok'); else { ED.i = i; ED.z = 'pick'; edDraw(); } return true; }
    }
    return true;
  }
  /* nothing is refreshed while another screen covers the home; it is brought up to date when the home is back */
  function tick() { if (!cur) return; var l = api.getLayer(); if (l !== 'main' && l !== 'nvs' && l !== 'nxs') return; fill(); }
  var NV = {
    themes: THEMES, order: ORDER, def: DEF,
    init: function (a) { api = a; },
    has: function (id) { return !!THEMES[id]; },
    on: function () { return !!cur; },
    cur: function () { return cur; },
    theme: function (id) { return THEMES[id || cur]; },
    cfg: cfg, data: data,
    /* quiet: the settings page covers the home, so the home is only redrawn when it shows again */
    setTemp: function (c, quiet) { TEMP = c; if (cur && !quiet) { fill(); drawApps(); } },
    name: function (id) { return THEMES[id] ? THEMES[id].n : ''; },
    use: function (id) {
      if (!id || !THEMES[id] || !window.NV_SVG) {
        if (cur) { edEnd(); cur = null; clearInterval(timer); if (el) { el.innerHTML = ''; el.style.display = 'none'; } document.body.classList.remove('nv-on'); svg = null; appsEl = null; if (window.NVS && NVS.isOpen()) NVS.close(); }
        return false;
      }
      if (cur === id && svg) { fill(); drawApps(); return true; }
      edEnd(); cur = id; if (!build(id)) { cur = null; return false; }
      el.style.display = ''; document.body.classList.add('nv-on');
      if (document.fonts && document.fonts.load && !NV.fontsIn) Promise.all(['400 20px "Noto Sans Arabic"', '700 20px "Noto Sans Arabic"', '700 20px "DM Sans"', '400 20px "DM Sans"'].map(function (f) { return document.fonts.load(f, 'ا1'); })).then(function () { NV.fontsIn = 1; refit(); }, function () {});
      foc = { row: 'ap', i: 0 };
      data(true); fill(); drawApps();
      clearInterval(timer); timer = setInterval(tick, 10000);
      return true;
    },
    /* the five templates (≈230 KB) and their fonts are read only when one of these interfaces is chosen */
    load: function (cb) {
      if (window.NV_SVG) { if (cb) cb(); return; }
      if (NV.loading) { NV.loading.push(cb); return; } NV.loading = [cb];
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'nv/fonts.css'; document.head.appendChild(l);
      var sc = document.createElement('script'); sc.src = 'nv/themes.js';
      sc.onload = function () { var w = NV.loading; NV.loading = null; w.forEach(function (f) { if (f) f(); }); };
      sc.onerror = function () { NV.loading = null; };
      document.head.appendChild(sc);
    },
    refresh: function () { if (!cur) return; data(true); fill(); drawApps(); },
    /* the app list changed (it arrives after the start): once per burst */
    appsChanged: function () { if (!cur) return; clearTimeout(NV.acT); NV.acT = setTimeout(function () { if (cur) { data(true); drawApps(); } }, 60); },
    photoNext: function () { ph.i++; ph.t = Date.now(); if (cur) photos(cfg(), true); },
    key: function (k) {
      if (ED) return edKey(k);
      foc.m = 1;
      var l = items[foc.row], d = foc.row === 'ap' && cfg().side === 'left' ? -1 : 1;
      if (k === 'ArrowLeft' || k === 'ArrowRight') foc.i = Math.max(0, Math.min(l.length - 1, foc.i + (k === 'ArrowLeft' ? d : -d)));
      else if (k === 'ArrowUp' || k === 'ArrowDown') {
        var R = ['ap', 'sc', 'xw'], up = k === 'ArrowUp' ? 1 : -1, j = R.indexOf(foc.row) + up, x = (l[foc.i] || {}).x || 0;
        for (; R[j]; j += up) if (items[R[j]].length) { foc.row = R[j]; foc.i = nearest(R[j], x); break; }
      }
      else if (k === 'ok') { if (l[foc.i]) act(l[foc.i], foc.row); return; }
      else if (k === 'menu') { if (window.NVS) NVS.open(); return; }
      place();
      paint();
    },
    /* the Home button: back to the first app */
    home: function () { if (!cur) return; if (ED) NV.edit(false); foc = { row: 'ap', i: 0 }; fixFoc(); place(); paint(); },
    /* places, sizes and added widgets */
    editing: function () { return !!ED; },
    edit: function (v, at) {
      if (v && cur && !ED) {
        var c = JSON.parse(JSON.stringify(cfg())); c.pos = c.pos || {}; c.xw = c.xw || {}; TEMP = c;
        ED = { c: c, z: 'pick', i: 0, m: 0, box: document.createElement('div'), hud: document.createElement('div') }; ED.box.className = 'nved';
        el.appendChild(ED.box); el.appendChild(ED.hud); fill(); drawApps(); ED.l = edList();
        ED.l.forEach(function (p, i) { if (at !== undefined && p.x === at) { ED.i = i; ED.z = 'move'; } });
        edDraw();
      } else if (!v && ED) { var c2 = ED.c; edEnd(); api.setCfg(c2); api.toast('تم حفظ التعديلات'); }
    },
    addX: function (t) {
      if (!cur) return; var c = JSON.parse(JSON.stringify(cfg())), id = Date.now() % 1e7, l; c.xw = c.xw || {}; l = c.xw[cur] = c.xw[cur] || [];
      if (l.length >= 6) return api.toast('أقصى عدد للويدجتات المضافة ٦');
      l.push({ id: id, t: t, x: 770, y: 380, s: 1 }); api.setCfg(c); NV.edit(true, id);
    },
    scList: scList, scName: scName, scMax: SCMAX,
    tap: function (t) {
      if (!cur || !el) return false;
      if (ED) return edTap(t);
      while (t && t !== el) {
        if (t.getAttribute) {
          var xt = t.getAttribute('data-xw') !== null && t.getAttribute('data-t'); if (xt) { act({ t: xt }, 'xw'); return true; }
          var p = t.getAttribute('data-pkg'), s = t.getAttribute('data-sc');
          if (p) { api.launch(p); return true; }
          if (s) { act({ id: s }, 'sc'); return true; }
        }
        t = t.parentNode;
      }
      return false;
    },
    /* a picture of the home screen for the settings preview */
    snapshot: function () {
      if (!el) return '';   /* without the shadows and the apps out of sight: far lighter, and the same picture at this size */
      var c = el.cloneNode(true), l = c.querySelectorAll('.nva'), i;
      for (i = 0; i < l.length; i++) if (l[i].style.visibility === 'hidden') l[i].parentNode.removeChild(l[i]);
      l = c.querySelectorAll('[filter]'); for (i = 0; i < l.length; i++) l[i].removeAttribute('filter');
      return c.innerHTML;
    },
    api: function () { return api; }
  };
  window.NV = NV;
})();
