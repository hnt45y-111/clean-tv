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
    w: { info: true, photo: true, occ: true, sc: true }, sc: { edit: true, search: true, inputs: true, devset: true, power: true } };
  var FK = 1, api = null, cur = null, el = null, svg = null, appsEl = null, timer = null, wk = '', row = { off: 0, n: 0, sig: '', tiles: [] }, foc = { row: 'ap', i: 0 }, items = { sc: [], ap: [] }, ph = { i: 0, t: 0 };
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
    wk = ''; fill();
  }
  /* does this text fit every element of key k (at the smallest allowed font)? */
  function fits(k, v) { var l = q(k), ok = true; for (var j = 0; j < l.length; j++) if (fit(l[j], v) === false) ok = false; return ok; }
  function arNum(s) { return String(s).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }); }

  function build(id) {
    var th = THEMES[id], src = window.NV_SVG && window.NV_SVG[th.t];
    if (!src) return false;
    if (!el) { el = document.createElement('div'); el.id = 'nv'; ($('stage') || document.body).appendChild(el); }
    el.className = 'nvh nv-' + th.t + (th.dark ? ' nv-dark' : ' nv-light');
    el.innerHTML = src + '<div class="nvscs"></div><div id="nvApps" class="nvapps"></div>';
    svg = el.querySelector('svg'); liftShortcuts(); svg.setAttribute('width', '1920'); svg.setAttribute('height', '1080');
    appsEl = $('nvApps');
    el.__ac = '';
    ph.t = 0; wk = ''; row = { off: 0, n: 0, sig: '', tiles: [] };
    return true;
  }
  /* each shortcut gets a small drawing of its own, so moving between them never repaints the big background */
  function liftShortcuts() {
    var box = el.querySelector('.nvscs'), g = svg.querySelectorAll('[data-sc]'), NS = 'http://www.w3.org/2000/svg';
    for (var i = 0; i < g.length; i++) {
      var m = /translate\(([\d.]+)[ ,]+([\d.]+)/.exec(g[i].getAttribute('transform') || ''); if (!m) continue;
      var x = +m[1], y = +m[2], s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', (x - 95) + ' ' + (y - 60) + ' 190 150'); s.setAttribute('width', 190 * K); s.setAttribute('height', 150 * K);
      s.setAttribute('class', 'nvsc'); s.setAttribute('data-sc', g[i].getAttribute('data-sc')); s.setAttribute('data-x', x * K);
      s.style.left = ((x - 95) * K) + 'px'; s.style.top = ((y - 60) * K) + 'px';
      g[i].removeAttribute('data-sc'); s.appendChild(g[i]); box.appendChild(s);
    }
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
  /* photos: the user's own album (from the phone / the box), or the theme's pictures when there are none */
  function album() { var l = (api.photos && api.photos()) || []; return l.length ? l : null; }
  function photos(c, force) {
    var A = album(), slots = q('photo'), bg = q('bgimg')[0];
    if (!slots.length && !bg) return;
    if (!slots.__def) { slots.__def = 1; }
    var now = Date.now();
    if (force || !ph.t) ph.t = now;
    else if (c.photoAuto && now - ph.t >= c.photoSec * 1000) { ph.t = now; ph.i++; }
    var n = A ? A.length : 0;
    for (var i = 0; i < slots.length; i++) {
      var s = slots[i]; if (s.__d === undefined) s.__d = s.getAttribute('href');
      var u = n ? A[(ph.i + i) % n] : s.__d; if (s.getAttribute('href') !== u) s.setAttribute('href', u);
    }
    if (bg) { if (bg.__d === undefined) bg.__d = bg.getAttribute('href'); var ub = n ? A[ph.i % n] : bg.__d; if (bg.getAttribute('href') !== ub) bg.setAttribute('href', ub); }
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
      var lb = ws[i].getAttribute('data-w'), part = /اختصار/.test(lb) ? 'sc' : /صور|ألبوم/.test(lb) ? 'photo' : /مناسب|التقويم/.test(lb) ? 'occ' : 'info';
      var vis = c.w[part] !== false && !(part === 'occ' && c.occ === false);
      ss(ws[i], 'display', vis ? '' : 'none');
      if (part !== 'sc') ss(ws[i], 'opacity', c.cardOp < 100 ? Math.max(0.2, c.cardOp / 100) : '');
    }
    var sc = el.querySelectorAll('.nvsc');
    for (i = 0; i < sc.length; i++) ss(sc[i], 'display', c.w.sc === false || c.sc[sc[i].getAttribute('data-sc')] === false ? 'none' : '');
    var ac = c.acc || THEMES[cur].acc; if (el.__ac !== ac) { el.__ac = ac; el.style.setProperty('--nv-acc', ac); }
  }
  /* ---------- the apps row: every app in one strip. Ten stand clear from the right, then the thin line, then the next ones faint.
     Going left past the line slides the strip: the faint app comes in with the others and turns clear. The line and the faint apps
     never go away: at the end the strip rests and the last ones stay after the line, each turning clear when the remote stands on it. ---------- */
  function drawApps() {
    if (!appsEl) return;
    var m = window.NV_META[THEMES[cur].t], c = cfg(), list = (data().apps || []).filter(function (a) { return a.pkg; });
    var size = { s: 80, m: 92, l: 104 }[c.icon] || 92, sz = size * K;
    var sig = [cur, c.icon, c.names, list.map(function (a) { return a.pkg + '~' + a.label + '~' + String(a.custom || a.icon || '').length + '~' + (a.isNew ? 1 : 0); }).join()].join('|');
    if (sig !== row.sig) {
      var was = items.ap[foc.i] && foc.row === 'ap' ? items.ap[foc.i].pkg : '';
      row.sig = sig; row.n = list.length;
      appsEl.innerHTML = '<i class="nvdiv"></i>' + list.map(function (a) {
        var ic = a.custom || a.icon;
        return '<div class="nva" data-pkg="' + esc(a.pkg) + '" style="top:' + (m.apps.y * K - sz / 2).toFixed(1) + 'px;width:' + sz.toFixed(1) + 'px"><div class="nvz"><div class="nvi" style="height:' + sz.toFixed(1) + 'px' + (ic && !/^__/.test(a.pkg) ? '' : ';background:' + esc(a.color || '#445')) + '">' +
          (ic ? '<img src="' + esc(ic) + '" alt="">' : '<b>' + esc((a.label || '?').charAt(0)) + '</b>') + '</div>' +
          (c.names ? '<span style="color:' + m.lbl.fill + ';font-size:' + (m.lbl.fs * K).toFixed(1) + 'px;width:' + (100 * K).toFixed(1) + 'px;margin-right:' + ((sz - 100 * K) / 2).toFixed(1) + 'px">' + esc(a.label) + '</span>' : '') + '</div></div>';
      }).join('');
      row.tiles = Array.prototype.slice.call(appsEl.querySelectorAll('.nva')); row.sz = sz;
      items.ap = list.map(function (a) { return { pkg: a.pkg, x: 0 }; });
      if (was) for (var w = 0; w < list.length; w++) if (list[w].pkg === was) foc.i = w;
      var imgs = appsEl.querySelectorAll('img'); for (var i = 0; i < imgs.length; i++) imgs[i].onerror = function () { this.parentNode.innerHTML = '<b>' + esc((this.parentNode.parentNode.textContent || '?').charAt(0)) + '</b>'; };
    }
    items.sc = [];
    var sc = el.querySelectorAll('.nvsc');
    for (i = 0; i < sc.length; i++) if (sc[i].style.display !== 'none') items.sc.push({ id: sc[i].getAttribute('data-sc'), x: +sc[i].getAttribute('data-x'), el: sc[i] });
    items.sc.sort(function (a, b) { return b.x - a.x; });
    if (!items[foc.row].length) foc.row = items.ap.length ? 'ap' : 'sc';
    if (foc.i >= items[foc.row].length) foc.i = Math.max(0, items[foc.row].length - 1);
    place(); paint();
  }
  /* where every app of the strip stands now (only moves what changed place) */
  function place() {
    var m = window.NV_META[THEMES[cur].t], c = cfg(), xs = m.apps.x, N = xs.length, exN = Math.max(0, c.extraN), T = row.tiles, step = xs[0] - xs[1];
    if (foc.row === 'ap') { if (foc.i < row.off) row.off = foc.i; else if (foc.i > row.off + N - 1) row.off = foc.i - N + 1; }
    row.off = Math.max(0, Math.min(row.off, row.n - N - Math.min(exN, Math.max(0, row.n - N))));
    var dx = xs[N - 1] - 75;
    for (var i = 0; i < T.length; i++) {
      var r = i - row.off, x, op;
      if (r < 0) { x = xs[0] + step; op = 0; }
      else if (r < N) { x = xs[r]; op = 1; }
      else { x = dx - 69 - (r - N) * 103; op = r - N < exN && x > 40 ? (foc.row === 'ap' && i === foc.i ? 1 : c.extraOp / 100) : 0; if (x < -80) x = -80; }
      items.ap[i].x = x * K; items.ap[i].on = r >= 0 && r < N;
      var k = x.toFixed(1) + '|' + op; if (T[i].__k === k) continue; T[i].__k = k;
      T[i].style.transform = 'translate3d(' + (x * K - row.sz / 2).toFixed(1) + 'px,0,0)';
      T[i].style.opacity = op; T[i].style.visibility = op ? '' : 'hidden';
    }
    var dv = appsEl.querySelector('.nvdiv');
    if (dv) dv.style.cssText = c.divider && exN > 0 && row.n - row.off > N ? 'left:' + (dx * K - m.div.w * K / 2).toFixed(1) + 'px;top:' + (m.div.y1 * K).toFixed(1) + 'px;height:' + ((m.div.y2 - m.div.y1) * K).toFixed(1) + 'px;width:' + (m.div.w * K).toFixed(1) + 'px;background:' + m.div.stroke : 'display:none';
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
    if (it.id === 'edit') return window.NVS ? NVS.open() : null;
    api.top({ power: 'power', devset: 'settings', inputs: 'tvinput', search: 'search' }[it.id] || it.id);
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
        if (cur) { cur = null; clearInterval(timer); if (el) { el.innerHTML = ''; el.style.display = 'none'; } document.body.classList.remove('nv-on'); svg = null; appsEl = null; }
        return false;
      }
      if (cur === id && svg) { fill(); drawApps(); return true; }
      cur = id; if (!build(id)) { cur = null; return false; }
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
      var l = items[foc.row];
      if (k === 'ArrowLeft') { if (foc.i < l.length - 1) foc.i++; }
      else if (k === 'ArrowRight') { if (foc.i > 0) foc.i--; }
      else if (k === 'ArrowUp') { if (foc.row === 'ap' && items.sc.length) { var x = (l[foc.i] || {}).x || 0; foc.row = 'sc'; foc.i = nearest('sc', x); } }
      else if (k === 'ArrowDown') { if (foc.row === 'sc' && items.ap.length) { var x2 = (l[foc.i] || {}).x || 0; foc.row = 'ap'; foc.i = nearest('ap', x2); } }
      else if (k === 'ok') { if (l[foc.i]) act(l[foc.i], foc.row); return; }
      else if (k === 'menu') { if (window.NVS) NVS.open(); return; }
      place();
      paint();
    },
    tap: function (t) {
      if (!cur || !el) return false;
      while (t && t !== el) {
        if (t.getAttribute) {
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
