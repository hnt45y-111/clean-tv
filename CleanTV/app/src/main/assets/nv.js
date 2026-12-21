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
  var FIT = { paper: { oname: 0.95, osub: 1.2 }, emerald: { oname: 1.15 } };
  var ORDER = ['nv_emerald', 'nv_blue', 'nv_paper', 'nv_cine', 'nv_lav'];
  var DEF = { acc: '', extraN: 3, extraOp: 20, names: true, divider: true, icon: 'm', font: 'm', cardOp: 100, wisdom: 'mix', occ: true, photoSec: 300, photoAuto: true,
    w: { info: true, photo: true, occ: true, sc: true }, sc: { edit: true, search: true, inputs: true, devset: true, power: true } };
  var FK = 1, api = null, cur = null, el = null, svg = null, appsEl = null, timer = null, last = {}, foc = { row: 'ap', i: 0 }, items = { sc: [], ap: [] }, ph = { i: 0, t: 0 };
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var TEMP = null;
  function cfg() { var c = TEMP || (api && api.cfg()) || {}, o = {}; for (var k in DEF) o[k] = c[k] === undefined ? DEF[k] : c[k]; o.w = merge(DEF.w, c.w); o.sc = merge(DEF.sc, c.sc); return o; }
  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; if (b) for (k in b) o[k] = b[k]; return o; }
  function q(k) { return svg ? svg.querySelectorAll('[data-k="' + k + '"]') : []; }
  function setT(k, v, i) {
    var l = q(k); if (!l.length) return;
    for (var j = 0; j < l.length; j++) { if (i !== undefined && j !== i) continue; fit(l[j], v); }
  }
  /* a text keeps the room the design gave its sample: longer text gets a smaller font, never below 62% */
  function fit(t, v) {
    if (t.__v === v) return t.__ok; t.__v = v;
    if (t.__fs === undefined) { t.__fs = parseFloat(t.getAttribute('font-size')) || 20; try { t.__w = Math.max(40, t.getComputedTextLength()); } catch (e) { t.__w = 300; } var kk = t.getAttribute('data-k'), ff = (FIT[THEMES[cur].t] || {})[kk]; t.__max = t.__w * (ff || (kk === 'wtext' || kk === 'oname' ? 1.25 : 1.6)); }
    var fk = FK; t.setAttribute('font-size', (t.__fs * fk).toFixed(1)); t.textContent = v;
    try { var w = t.getComputedTextLength(); if (w > t.__max * fk) { var f2 = t.__fs * fk * t.__max * fk / w; t.setAttribute('font-size', Math.max(t.__fs * fk * 0.62, f2).toFixed(1)); t.__ok = f2 >= t.__fs * fk * 0.62; return t.__ok; } } catch (e) {}
    t.__ok = true; return true;
  }
  /* does this text fit every element of key k (at the smallest allowed font)? */
  function fits(k, v) { var l = q(k), ok = true; for (var j = 0; j < l.length; j++) if (fit(l[j], v) === false) ok = false; return ok; }
  function arNum(s) { return String(s).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }); }

  function build(id) {
    var th = THEMES[id], src = window.NV_SVG && window.NV_SVG[th.t];
    if (!src) return false;
    if (!el) { el = document.createElement('div'); el.id = 'nv'; ($('stage') || document.body).appendChild(el); }
    el.className = 'nvh nv-' + th.t + (th.dark ? ' nv-dark' : ' nv-light');
    el.innerHTML = src + '<div id="nvApps" class="nvapps"></div>';
    svg = el.querySelector('svg'); svg.setAttribute('width', '1920'); svg.setAttribute('height', '1080');
    appsEl = $('nvApps');
    el.style.setProperty('--nv-acc', th.acc);
    last = {}; ph.t = 0;
    return true;
  }
  /* ---------- live data ---------- */
  /* the ayah / hadith of the moment; one too long for this theme's frame gives its turn to the next */
  function wisdom(c) {
    var l = window.WISDOM || []; if (!l.length || !q('wtext').length) return;
    var f = l.filter(function (w) { return (c.wisdom === 'ayah' ? w[2] === 'ayah' : c.wisdom === 'hadith' ? w[2] !== 'ayah' : true) && w[2] !== 'verse'; });
    if (!f.length) f = l;
    var sec = Math.max(20, +(api.wisdomSec() || 60)), i0 = Math.floor(Date.now() / (sec * 1000)) % f.length;
    for (var n = 0; n < f.length && n < 40; n++) {
      var w = f[(i0 + n) % f.length], o = { text: w[0], src: w[1], kind: w[2] };
      if (fits('wtext', o.text)) { setT('wsrc', srcText(o)); return; }
    }
  }
  function srcText(w) {
    if (w.kind === 'ayah') return String(w.src).replace(/\s*-\s*الآية\s*/, ' • ');
    return String(w.src).replace(/\s*\(ع\)/g, ' عليه السلام').replace(/\s*\(ص\)/g, ' صلى الله عليه وآله').replace(/^أمير المؤمنين\s+/, '');
  }
  function splitOcc(name) {
    var m = /^(.*?)\s*\((ع|عج|ص)\)\s*$/.exec(name); if (!m) return [name, ''];
    return [m[1], m[2] === 'ص' ? 'صلى الله عليه وآله' : m[2] === 'عج' ? 'عجّل الله فرجه' : 'عليه السلام'];
  }
  function fill() {
    if (!svg || !api) return;
    var d = api.data(), c = cfg(), th = THEMES[cur], fk = { s: 0.9, m: 1, l: 1.12 }[c.font] || 1;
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
    for (var i = 0; i < ring.length; i++) { var r = +ring[i].getAttribute('r'), cl = 2 * Math.PI * r; ring[i].setAttribute('stroke-dasharray', (cl * (pct || 0) / 100).toFixed(2) + ' ' + cl.toFixed(2)); }
    /* analog clock (emerald) */
    var H = +hm[0] || 0, M = +hm[1] || 0, hh = q('hh')[0], mh = q('mh')[0];
    if (hh) { var ah = ((H % 12) + M / 60) / 12 * 2 * Math.PI; hh.setAttribute('x2', (59.6 * Math.sin(ah)).toFixed(1)); hh.setAttribute('y2', (-59.6 * Math.cos(ah)).toFixed(1)); }
    if (mh) { var am = M / 60 * 2 * Math.PI; mh.setAttribute('x2', (90.3 * Math.sin(am)).toFixed(1)); mh.setAttribute('y2', (-90.3 * Math.cos(am)).toFixed(1)); }
    /* ayah / hadith */
    wisdom(c);
    /* occasions (from the Hijri calendar of the app) */
    var oc = d.occ || [], o0 = oc[0];
    if (o0) {
      var sp = splitOcc(o0.name);
      setT('odate', arNum(o0.date)); setT('oname', sp[0]); setT('osub', sp[1]);
      setT('olabel', /^اليوم/.test(o0.left || '') ? 'مناسبة اليوم' : 'المناسبة القادمة');
      var dm = arNum(o0.date).split(' '); setT('oday', dm[0] || ''); setT('omon', dm.slice(1).join(' '));
      for (var j = 0; j < 3; j++) { var oj = oc[j]; setT('od' + j, oj ? arNum(oj.date) : ''); setT('on' + j, oj ? oj.name.replace(/\s*\(ع\)/, ' عليه السلام') : ''); }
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
      for (k = 0; k < ds.length; k++) { var st = k === on ? dots.__a : dots.__b; ds[k].setAttribute('fill', st[0]); ds[k].setAttribute('r', st[1]); }
    }
  }
  /* settings that hide parts / change the look */
  function show(c) {
    var ws = svg.querySelectorAll('[data-w]');
    for (var i = 0; i < ws.length; i++) {
      var lb = ws[i].getAttribute('data-w'), part = /اختصار/.test(lb) ? 'sc' : /صور|ألبوم/.test(lb) ? 'photo' : /مناسب|التقويم/.test(lb) ? 'occ' : 'info';
      var vis = c.w[part] !== false && !(part === 'occ' && c.occ === false);
      ws[i].style.display = vis ? '' : 'none';
      if (part !== 'sc') ws[i].style.opacity = c.cardOp < 100 ? Math.max(0.2, c.cardOp / 100) : '';
    }
    var sc = svg.querySelectorAll('[data-sc]');
    for (i = 0; i < sc.length; i++) sc[i].style.display = c.sc[sc[i].getAttribute('data-sc')] === false ? 'none' : '';
    el.style.setProperty('--nv-acc', c.acc || THEMES[cur].acc);
  }
  /* ---------- the apps row: real apps, ten from the right, a thin line, then the extra apps very faint ---------- */
  function drawApps() {
    if (!appsEl) return;
    var m = window.NV_META[THEMES[cur].t], c = cfg(), d = api.data(), list = (d.apps || []).filter(function (a) { return a.pkg; });
    var xs = m.apps.x, y = m.apps.y, size = { s: 80, m: 92, l: 104 }[c.icon] || 92, main = list.slice(0, xs.length), ex = list.slice(xs.length, xs.length + Math.max(0, c.extraN));
    var h = '', lx = main.length ? xs[main.length - 1] : xs[0];
    items.ap = [];
    function tile(a, x, extra) {
      var px = x * K, py = y * K, sz = size * K, ic = a.custom || a.icon;
      items.ap.push({ pkg: a.pkg, x: px, extra: extra });
      return '<div class="nva' + (extra ? ' ex' : '') + '" data-pkg="' + esc(a.pkg) + '" style="left:' + (px - sz / 2).toFixed(1) + 'px;top:' + (py - sz / 2).toFixed(1) + 'px;width:' + sz.toFixed(1) + 'px;' + (extra ? 'opacity:' + (c.extraOp / 100) : '') + '">' +
        '<div class="nvi" style="height:' + sz.toFixed(1) + 'px' + (ic ? '' : ';background:' + esc(a.color || '#445') ) + '">' + (ic ? '<img src="' + esc(ic) + '" alt="">' : '<b>' + esc((a.label || '?').charAt(0)) + '</b>') + '</div>' +
        (c.names ? '<span style="color:' + m.lbl.fill + ';font-size:' + (m.lbl.fs * K).toFixed(1) + 'px;width:' + (100 * K).toFixed(1) + 'px;margin-right:' + ((sz - 100 * K) / 2).toFixed(1) + 'px">' + esc(a.label) + '</span>' : '') + '</div>';
    }
    main.forEach(function (a, i) { h += tile(a, xs[i], false); });
    if (ex.length) {
      var dx = lx - 75;
      if (c.divider) h += '<i class="nvdiv" style="left:' + (dx * K - m.div.w * K / 2).toFixed(1) + 'px;top:' + (m.div.y1 * K + (y - 813) * K).toFixed(1) + 'px;height:' + ((m.div.y2 - m.div.y1) * K).toFixed(1) + 'px;width:' + (m.div.w * K).toFixed(1) + 'px;background:' + m.div.stroke + '"></i>';
      ex.forEach(function (a, i) { var x = dx - 69 - i * 103; if (x > 40) h += tile(a, x, true); });
    }
    appsEl.innerHTML = h;
    var imgs = appsEl.querySelectorAll('img'); for (var i = 0; i < imgs.length; i++) imgs[i].onerror = function () { this.parentNode.innerHTML = '<b>' + esc((this.parentNode.parentNode.textContent || '?').charAt(0)) + '</b>'; };
    items.sc = [];
    var sc = svg.querySelectorAll('[data-sc]');
    for (i = 0; i < sc.length; i++) { if (sc[i].style.display === 'none') continue; var tr = /translate\(([\d.]+)/.exec(sc[i].getAttribute('transform') || ''); items.sc.push({ id: sc[i].getAttribute('data-sc'), x: tr ? +tr[1] * K : 0, el: sc[i] }); }
    items.sc.sort(function (a, b) { return b.x - a.x; });
    if (foc.i >= items[foc.row].length) foc.i = Math.max(0, items[foc.row].length - 1);
    paint();
  }
  function paint() {
    var a = appsEl ? appsEl.querySelectorAll('.nva') : [], i;
    for (i = 0; i < a.length; i++) a[i].classList.toggle('f', foc.row === 'ap' && i === foc.i);
    for (i = 0; i < items.sc.length; i++) { var e = items.sc[i].el; if (e.classList) e.classList.toggle('nvf', foc.row === 'sc' && i === foc.i); else e.setAttribute('class', foc.row === 'sc' && i === foc.i ? 'nvf' : ''); }
  }
  function nearest(row, x) { var l = items[row], b = 0, bd = 1e9; for (var i = 0; i < l.length; i++) { var dd = Math.abs(l[i].x - x); if (dd < bd) { bd = dd; b = i; } } return b; }
  function act(it, row) {
    if (row === 'ap') return api.launch(it.pkg);
    if (it.id === 'edit') return window.NVS ? NVS.open() : null;
    api.top({ power: 'power', devset: 'settings', inputs: 'tvinput', search: 'search' }[it.id] || it.id);
  }
  function tick() { if (!cur) return; fill(); }
  var NV = {
    themes: THEMES, order: ORDER, def: DEF,
    init: function (a) { api = a; },
    has: function (id) { return !!THEMES[id]; },
    on: function () { return !!cur; },
    cur: function () { return cur; },
    theme: function (id) { return THEMES[id || cur]; },
    cfg: cfg, setTemp: function (c) { TEMP = c; if (cur) { tick(); drawApps(); } },
    name: function (id) { return THEMES[id] ? THEMES[id].n : ''; },
    use: function (id) {
      if (!id || !THEMES[id] || !window.NV_SVG) {
        if (cur) { cur = null; clearInterval(timer); if (el) { el.innerHTML = ''; el.style.display = 'none'; } document.body.classList.remove('nv-on'); svg = null; appsEl = null; }
        return false;
      }
      if (cur === id && svg) { tick(); drawApps(); return true; }
      cur = id; if (!build(id)) { cur = null; return false; }
      el.style.display = ''; document.body.classList.add('nv-on');
      foc = { row: 'ap', i: 0 };
      tick(); drawApps();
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
    refresh: function () { if (!cur) return; tick(); drawApps(); },
    photoNext: function () { ph.i++; ph.t = Date.now(); if (cur) photos(cfg(), true); },
    key: function (k) {
      var l = items[foc.row];
      if (k === 'ArrowLeft') { if (foc.i < l.length - 1) foc.i++; }
      else if (k === 'ArrowRight') { if (foc.i > 0) foc.i--; }
      else if (k === 'ArrowUp') { if (foc.row === 'ap' && items.sc.length) { var x = (l[foc.i] || {}).x || 0; foc.row = 'sc'; foc.i = nearest('sc', x); } }
      else if (k === 'ArrowDown') { if (foc.row === 'sc' && items.ap.length) { var x2 = (l[foc.i] || {}).x || 0; foc.row = 'ap'; foc.i = nearest('ap', x2); } }
      else if (k === 'ok') { if (l[foc.i]) act(l[foc.i], foc.row); return; }
      else if (k === 'menu') { if (window.NVS) NVS.open(); return; }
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
    snapshot: function () { return el ? el.innerHTML : ''; },
    api: function () { return api; }
  };
  window.NV = NV;
})();
