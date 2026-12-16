/* «قنواتي»: one app for the live channels, the films and the series, drawn exactly as the approved mockups:
   - بث مباشر: folders · search + channels · the playing preview with the programme guide (mockup «قنواتي» gold)
   - الرئيسية / أفلام / مسلسلات / قائمتي: the big title of the item under the focus over its picture, rows of cards (mockup «ظل الصحراء»)
   Live channels come from live.js, films and series from vod.js; playing goes to the native player (Android.playLive).
   Speed: nothing big is read or rebuilt on a key press; rows of channels are reused and only their text changes. ES5 (old TV WebViews). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function S() { return (window.__getSettings && window.__getSettings()) || {}; }
  function L() { return window.Live && window.Live.api; }
  function V() { return window.Vod && window.Vod.api; }
  function A() { return window.Android || null; }
  function toast(t) { if (window.toastMsg) window.toastMsg(t); }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pk(k) { return window.__pk ? window.__pk(k) : k; }
  function b64(s) { try { return decodeURIComponent(escape(atob(String(s || '')))); } catch (e) { try { return atob(String(s || '')); } catch (e2) { return String(s || ''); } } }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function hm(t) { var d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()); }
  function ltr(s) { return '<span dir="ltr">' + s + '</span>'; }
  var DAY_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], MON_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var IC = {
    live: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>',
    film: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18M16 3v18M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4"/></svg>',
    tv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 3l4 4 4-4"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8 14h3M8 17h6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5C19 15.6 12 20 12 20z"/></svg>',
    wifi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.5-4.2M4 4v4h4M4 13a8 8 0 0 0 14.5 4.2M20 20v-4h-4"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor"/></svg>'
  };

  /* ================================================================ state */
  var TABS = [{ id: 'home', n: 'الرئيسية', ic: 'home' }, { id: 'm', n: 'أفلام', ic: 'film' }, { id: 's', n: 'مسلسلات', ic: 'tv' }, { id: 'live', n: 'بث مباشر', ic: 'live' }, { id: 'my', n: 'قائمتي', ic: 'heart' }];
  /* the gold live screen has its own top bar: the logo (back to الرئيسية), then these */
  var LTOP = [{ id: 'logo' }, { id: 'guide', n: 'دليل البرامج', ic: 'cal' }, { id: 'live', n: 'البث المباشر', ic: 'live' }, { id: 'm', n: 'الأفلام', ic: 'film' }, { id: 's', n: 'المسلسلات', ic: 'tv' }, { id: 'b', n: 'بيتي', ic: 'home' }, { id: 'my', n: 'قائمتي', ic: 'heart' }, { id: 'set' }];
  var RAIL = [{ id: 'search', ic: 'search' }, { id: 'home', ic: 'home' }, { id: 'm', ic: 'film' }, { id: 's', ic: 'tv' }, { id: 'live', ic: 'live' }, { id: 'my', ic: 'heart' }, { id: 'set', ic: 'gear' }];
  var st = { tab: 'live', z: 'ch', ti: 1, ri: 0, hb: 0, r: 0, rc: [], fi: 0, chi: 0, fo: 0, co: 0, mv: false, q: '', sub: null, pop: null, pi: 0, si: 0, pane: true, vchip: 'all', set: null };
  /* the settings of «قنواتي» itself (the screen with the gear): kept in one small object */
  var AVS = ['🦁', '🐯', '🦊', '🐼', '🦅', '🐺', '🌙', '⭐'];
  function cfg() { return jget('hubCfg', {}) || {}; }
  function cfgSet(k, v) { var c = cfg(); c[k] = v; jset('hubCfg', c); }
  function cfgOn(k) { return cfg()[k] !== 0; }
  /* the profile (name + picture) is the same one the home settings keep: «hmUi» */
  function uiGet() { return jget(pk('hmUi'), {}) || {}; }
  function uiSet(k, v) { var u = uiGet(); if (v === '' || v == null) delete u[k]; else u[k] = v; jset(pk('hmUi'), u); }
  function prof() { var u = uiGet(); return { name: String(u.pname || u.app || '').trim(), av: u.av == null ? -1 : +u.av, img: u.avImg || '' }; }
  var memo = { k: '', folders: [], items: {}, nos: null };

  function src() { if (!hasXt()) return 'free'; var v = ''; try { v = localStorage.getItem('hubSrc') || ''; } catch (e) {} return v === 'free' || v === 'iptv' ? v : 'all'; }
  function setSrc(v) { try { localStorage.setItem('hubSrc', v); } catch (e) {} st.fi = 0; st.chi = 0; st.fo = 0; st.co = 0; memo.k = ''; }
  function hasXt() { var a = L(); return !!(a && a.xt()); }
  function hasVod() { var a = V(); return !!(a && (a.xt() || a.links().length)); }

  /* ================================================================ live data: folders, channels, numbers */
  function chKey(c) { return c.u + '|' + c.n; }
  var favSet = null;
  function favKeys() { if (!favSet) { favSet = {}; L().favs().forEach(function (x) { favSet[chKey(x)] = 1; }); } return favSet; }
  /* a cheap signature: what would change the folders (no list is read for it) */
  var sigC = { t: 0, v: '' };
  function sig() {
    if (Date.now() - sigC.t < 3000 && sigC.m === (memo.ver || 0) && sigC.s === src()) return sigC.v;
    sigC.t = Date.now(); sigC.m = memo.ver || 0; sigC.s = src();
    return (sigC.v = sig0());
  }
  function sig0() {
    var a = L(), x = a.xt(), xs = '';
    if (x) { try { xs = String(window.__lvW || 0) + a.xtState(); } catch (e) {} }
    var s0 = S();
    return src() + '|' + (window.CHANNELS || []).length + '|' + xs + '|' + String(s0.myM3u || '').length + '|' + (s0.channelsUrl || '') + '|' + (memo.ver || 0);
  }
  function folders() {
    var a = L(); if (!a) return [];
    var k = sig();
    if (memo.k === k) return memo.folders;
    var s = src(), cu = a.custom(), out = [], free = s !== 'iptv', ip = s !== 'free', ord = a.ord();
    if (free) a.cats().forEach(function (c) {
      if (c.kind === 'my' || c.kind === 'sites' || c.id === 'fav' || c.id === 'recent') return;
      if ((c.id === 'xshahid' || c.id === 'xosn') && !ip) return;
      out.push({ id: c.id, n: c.id === 'all' ? 'جميع القنوات' : c.n, get: (function (id) { return function () { var l = a.rawFilter(id); return s === 'free' ? l.filter(function (x) { return !x.xt; }) : l; }; })(c.id) });
    });
    cu.lists.forEach(function (Ls) {
      var isX = Ls.key === 'xt'; if (isX ? !ip : !free) return;
      if (!Ls.items.length) { out.push({ id: 'my:' + Ls.key, n: Ls.name, note: Ls.note || 'القائمة فاضية', iptv: isX, get: function () { return []; } }); return; }
      var gs = a.groupsOf(Ls);
      if (gs) gs.forEach(function (g) { out.push({ id: 'my:' + Ls.key + '§' + g.n, n: g.n, iptv: isX, cnt: g.count, get: function () { return Ls.items.filter(function (c) { return (c.grp || 'بدون مجموعة') === g.n; }); } }); });
      else out.push({ id: 'my:' + Ls.key, n: Ls.name, iptv: isX, cnt: Ls.items.length, get: function () { return Ls.items; } });
    });
    out = a.sortBy(out, ord.cats, function (f) { return f.id; });
    out.unshift({ id: 'fav', n: 'المفضلة', pin: 1, get: function () { return a.favs(); } });
    if (a.recents().length) out.splice(1, 0, { id: 'recent', n: 'آخر ما شاهدت', pin: 1, get: function () { return a.recents(); } });
    /* قنوات إيران is the fifth folder by default (until the user orders the folders himself) */
    if ((ord.cats || []).indexOf('ir') < 0) { for (var ii = 0; ii < out.length; ii++) if (out[ii].id === 'ir') { var irf = out.splice(ii, 1)[0]; out.splice(Math.min(4, out.length), 0, irf); break; } }
    memo.k = k; memo.folders = out; memo.items = {}; memo.nos = null; favSet = null;
    return out;
  }
  function itemsOf(f) {
    if (!f) return [];
    if (memo.items[f.id]) return memo.items[f.id];
    var l = f.get() || [], a = L();
    if (!f.pin && l.length > 1) l = a.sortBy(l, a.ord().ch[f.id], chKey);
    return (memo.items[f.id] = l);
  }
  function countOf(f) { return f.note ? 0 : f.cnt != null ? f.cnt : itemsOf(f).length; }
  /* every channel has one number, as on a receiver: counted over the folders in their order (101, 102 … as the mockup) */
  var BASE = 100;
  function numbers() {
    if (memo.nos) return memo.nos;
    var nos = {}, n = BASE;
    folders().forEach(function (f) { if (f.pin || f.note) return; itemsOf(f).forEach(function (c) { var k = chKey(c); if (!nos[k]) nos[k] = ++n; }); });
    return (memo.nos = nos);
  }
  function noOf(c) { return numbers()[chKey(c)] || ''; }
  function abbr(n) {
    n = String(n || '').replace(/^ال/, '');
    var dg = (n.match(/\d+/) || [''])[0], w = n.replace(/[\d\s+]+/g, ' ').trim().split(/\s+/);
    if (/^[a-z]/i.test(w[0] || '')) return ((w[0] || '').slice(0, dg ? 1 : 3) + dg).toUpperCase().slice(0, 3);
    return dg ? dg.slice(0, 3) : (w[0] || '').slice(0, 2);
  }
  function hueOf(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  /* free channels' logos: their ids are iptv-org ids, so the addresses are read once from the public iptv-org list and kept */
  var LOGO = jget('chLogo2', null);
  function logoPull() {
    if (LOGO && Date.now() - LOGO.t < 20 * 86400000 && LOGO.n === (window.CHANNELS || []).length) return;
    if (!window.__fetchText || logoPull.busy) return; logoPull.busy = 1;
    var want = {}; (window.CHANNELS || []).forEach(function (c) { if (c.i) want[c.i] = 1; });
    window.__fetchText('https://iptv-org.github.io/api/logos.json').then(function (t) {
      return String(t).charAt(0) === '[' ? t : window.__fetchText('https://iptv-org.github.io/api/channels.json');
    }).then(function (t) {
      var arr = null; try { arr = JSON.parse(t); } catch (e) {}
      if (!arr || !arr.length) return;
      var m = {}, rank = {};
      arr.forEach(function (o) {
        var id = o && (o.channel || o.id), u = o && (o.url || o.logo);
        if (!id || !want[id] || !u) return;
        var f = String(o.format || u.split('.').pop() || '').toUpperCase(), r = (f === 'SVG' ? 0 : 2) + (o.feed ? 0 : 1) + ((+o.width || 0) >= 200 ? 1 : 0);
        if (rank[id] == null || r > rank[id]) { rank[id] = r; m[id] = u; }
      });
      LOGO = { t: Date.now(), n: (window.CHANNELS || []).length, m: m }; jset('chLogo2', LOGO); redraw(true);
    }, function () {}).then(function () { logoPull.busy = 0; });
  }
  function logoOf(c) { return c.l || (c.i && LOGO && LOGO.m && LOGO.m[c.i]) || ''; }
  function logoHtml(c, cls) {
    var u = logoOf(c);
    return '<span class="' + cls + '" style="background:hsl(' + hueOf(c.n) + ',62%,40%)"><b>' + esc(abbr(c.n)) + '</b>' + (u ? '<img src="' + esc(u) + '" alt="" onerror="this.parentNode.classList.remove(\'im\');this.parentNode.removeChild(this)" onload="this.parentNode.classList.add(\'im\')">' : '') + '</span>';
  }

  /* ================================================================ programme guide: only what the subscription gives */
  var EPG = {}, epgQ = [], epgBusy = 0;
  /* a free channel has no guide of its own: when the IPTV subscription has the same channel (MBC, beIN…), its guide is borrowed, matched by name */
  function nk(s) {
    return String(s || '').toLowerCase().replace(/^[^|:]{1,6}[|:]\s*/, '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
      .replace(/\b(fhd|uhd|hd|sd|4k|hevc|h265|tv|live|backup|arabic|ar|channel)\b|ال|قناة|تلفزيون/g, ' ').replace(/[^a-z0-9\u0621-\u064a]+/g, '');
  }
  var xtIdx = null, xtIdxK = '';
  function esid(c) {
    if (!c) return '';
    if (c.sid) return c.sid;
    var a = L(); if (!a || !a.xt()) return '';
    var k0 = sig();
    if (!xtIdx || xtIdxK !== k0) {
      xtIdx = {}; xtIdxK = k0;
      a.custom().lists.forEach(function (Ls) { if (Ls.key === 'xt') Ls.items.forEach(function (x) { if (!x.sid) return; var k = nk(x.n); if (k.length > 2 && !xtIdx[k]) xtIdx[k] = x.sid; }); });
    }
    if (c._es !== undefined && c._esK === xtIdxK) return c._es;
    var ks = [nk(c.n)]; if (c.i) ks.push(nk(String(c.i).split('.')[0].replace(/([a-z])([A-Z0-9])/g, '$1 $2')));
    var hit = '';
    for (var i = 0; i < ks.length && !hit; i++) if (ks[i].length > 2 && xtIdx[ks[i]]) hit = xtIdx[ks[i]];
    c._es = hit; c._esK = xtIdxK;
    return hit;
  }
  /* the guide of the free channels we added: the TV reads public XMLTV files and keeps only our channels (EpgFree.java), every 10 hours */
  var FREE = { m: null, t: 0, at: 0, asked: 0, c: {} };
  function freeMap() {
    if (FREE.m && Date.now() - FREE.at < 30 * 60000) return FREE.m;
    var j = null; try { var raw = A() && A().cacheGet ? A().cacheGet('epgFree') : ''; j = raw ? JSON.parse(raw) : null; } catch (e) {}
    FREE.m = j && j.m || {}; FREE.t = j && j.t || 0; FREE.at = Date.now(); FREE.c = {};
    if (Date.now() - FREE.t > 10 * 3600000 && !FREE.asked) setTimeout(freeAsk, 400);
    return FREE.m;
  }
  function freeAsk() {
    if (FREE.asked || !A() || !A().epgFree) return;
    var seen = {}, out = [];
    folders().forEach(function (f) { if (f.note) return; itemsOf(f).forEach(function (c) {
      var k = chKey(c); if (seen[k] || out.length > 2000) return; seen[k] = 1; if (esid(c)) return;
      var ks = [nk(c.n)]; if (c.i) ks.push(nk(String(c.i).split('.')[0].replace(/([a-z])([A-Z0-9])/g, '$1 $2')));
      out.push({ k: k, a: ks });
    }); });
    if (out.length) { FREE.asked = 1; A().epgFree(JSON.stringify(out), (window.__tvgUrls || []).join('\n')); }
    else setTimeout(function () { if (on()) freeAsk(); }, 4000);
  }
  window.__epgFreeDone = function () { FREE.at = 0; epgDirty(); };
  function hasEpg(c) { return c && cfgOn('eg') ? esid(c) || (freeMap()[chKey(c)] ? 'f' : '') : ''; }
  function epgOf(c) {
    var sid = esid(c);
    if (!sid) {
      var k = chKey(c), l = freeMap()[k]; if (!l) return null;
      if (!FREE.c[k]) FREE.c[k] = { t: FREE.t || 1, l: l.map(function (p) { return { s: +p[0], e: +p[1], t: String(p[2]), d: String(p[3] || '') }; }).sort(function (p, q) { return p.s - q.s; }) };
      return FREE.c[k];
    }
    var e = EPG[sid];
    if (e && (e.busy || Date.now() - e.t < 15 * 60000)) return e;
    EPG[sid] = { t: 0, busy: 1, l: e ? e.l : null }; epgQ.push(sid); epgRun();
    return EPG[sid];
  }
  function epgRun() {
    var a = L(), x = a && a.xt(); if (!x || !window.__xtFetch) return;
    while (epgBusy < 2 && epgQ.length) {
      var sid = epgQ.pop(); epgBusy++;
      (function (sid) {
        window.__xtFetch(x, '/player_api.php?username=' + encodeURIComponent(x.user) + '&password=' + encodeURIComponent(x.pass) + '&action=get_short_epg&stream_id=' + sid + '&limit=6').then(function (t) {
          var l = []; try { var j = JSON.parse(t); (j.epg_listings || []).forEach(function (o) { var s = (+o.start_timestamp || Date.parse(String(o.start).replace(' ', 'T')) / 1000) * 1000, e = (+o.stop_timestamp || Date.parse(String(o.end || o.stop).replace(' ', 'T')) / 1000) * 1000; if (s && e) l.push({ t: b64(o.title), d: b64(o.description), s: s, e: e }); }); } catch (er) {}
          var now = Date.now(); l = l.filter(function (p) { return p.e > now; }).sort(function (p, q) { return p.s - q.s; });
          EPG[sid] = { t: Date.now(), l: l };
        }, function () { EPG[sid] = { t: Date.now(), l: [] }; }).then(function () { epgBusy--; epgRun(); epgDirty(); });
      })(sid);
    }
  }
  var epgT = null;
  function epgDirty() { if (epgT) return; epgT = setTimeout(function () { epgT = null; if (on() && st.tab === 'live') { liveRows(true); livePv(true); } }, 250); }
  function nowNext(c) {
    var e = epgOf(c); if (!e || !e.l) return null;
    var now = Date.now(), l = e.l.filter(function (p) { return p.e > now; });
    return { now: l[0] && l[0].s <= now ? l[0] : null, next: l[0] && l[0].s > now ? l[0] : l[1] || null, all: l, none: !l.length && !!e.t };
  }
  function pct(p) { return Math.max(0, Math.min(100, Math.round((Date.now() - p.s) * 100 / Math.max(1, p.e - p.s)))); }

  /* ================================================================ films and series */
  /* ================================================================ «بيتي»: فيديوهات سيرفر البيت (HomeServer) بنفس شاشة الأفلام والمسلسلات */
  var BY = { k: '', cats: [], items: [], busy: false, err: '', at: 0 }, BYS = { scanning: false, msg: '' };
  function bySrv() { try { return localStorage.getItem('baytiSrv') || ''; } catch (e) { return ''; } }
  function bySetSrv(u) { try { if (u) localStorage.setItem('baytiSrv', u); else localStorage.removeItem('baytiSrv'); } catch (e) {} }
  function byEnc(p) { return String(p).split('/').map(encodeURIComponent).join('/'); }
  /* الحساب المختار: اسمه ورمز دخوله (كلمة المرور لا تُحفظ) */
  function byUser() { try { return localStorage.getItem('baytiUser') || ''; } catch (e) { return ''; } }
  function byTok() { try { return localStorage.getItem('baytiTok') || ''; } catch (e) { return ''; } }
  function bySetUser(n, t) { try { if (t) { localStorage.setItem('baytiUser', n); localStorage.setItem('baytiTok', t); } else { localStorage.removeItem('baytiUser'); localStorage.removeItem('baytiTok'); } } catch (e) {} }
  function byK(sep) { var t = byTok(); return t ? sep + 'k=' + t : ''; }
  function byClear() { BY.items = []; BY.cats = []; BY.byCat = null; BY._new = null; BY.at = 0; BY.err = ''; BY.k = String(Date.now()); st.vf = 0; st.vi = 0; st.vo = 0; rowsDirty(); gvKey0 = ''; }
  /* المفضلة والمتابعة: يظهر فقط ما يقدر الحساب الحالي يشوفه، وبروابطه الحالية */
  function byMine(list) {
    var map = {}; BY.items.forEach(function (i) { map[i.id] = i; });
    return list.map(function (o) { return o.t === 'hb' ? map[o.id] || null : o; }).filter(function (o) { return o; });
  }
  function byGet(u) { return window.__fetchText ? window.__fetchText(u) : Promise.resolve('ERR:no'); }
  function byCatName(id) { for (var i = 0; i < BY.cats.length; i++) if (BY.cats[i].id === id) return BY.cats[i].n; return ''; }
  function byLoad(force) {
    var base = bySrv(); if (!base || BY.busy) return;
    if (!force && BY.items.length && Date.now() - BY.at < 10 * 60000) return;
    BY.busy = true; BY.err = ''; gvKey0 = ''; redraw(true);
    var items = [], cats = [], seen = {}, q = [''], n = 0;
    function done() {
      BY.busy = false;
      if (!BY.err) { BY.cats = cats; BY.items = items; BY.at = Date.now(); BY.byCat = null; BY._new = null; }
      BY.k = String(Date.now()); rowsDirty(); gvKey0 = ''; redraw(true);
    }
    function next() {
      if (!q.length || n > 400) return done();
      var f = q.shift(); n++;
      byGet(base + '/api/videos?folder=' + encodeURIComponent(f) + byK('&')).then(function (t) {
        var j = null; try { j = JSON.parse(t); } catch (e) {}
        if (!j) { if (f === '') { BY.err = 'تعذّر الاتصال بسيرفر بيتي · تأكد أنه شغّال'; return done(); } return next(); }
        (j.folders || []).forEach(function (d) { q.push(d.path); });
        var cid = f || '_root';
        (j.videos || []).forEach(function (v) {
          if (!seen[cid]) { seen[cid] = 1; cats.push({ id: cid, n: f ? f.replace(/\//g, ' / ') : 'فيديوهات' }); }
          items.push({ t: 'hb', id: v.path, n: String(v.name || v.path).replace(/\.[^.]+$/, ''), img: base + '/api/thumb?p=' + encodeURIComponent(v.path) + byK('&'), u: base + '/v/' + byEnc(v.path) + byK('?'), c: cid, a: v.mtime || 0 });
        });
        next();
      }, function () { if (f === '') BY.err = 'تعذّر الاتصال بسيرفر بيتي'; next(); });
    }
    next();
  }
  /* أول مرة: نافذة الربط (بحث تلقائي أو كتابة العنوان)؛ بعدها يبقى العنوان محفوظاً */
  function byEnter() {
    if (!bySrv()) { openPop('bayti'); return byScan(); }
    if (!byTok()) return byUsers();
    byGet(bySrv() + '/api/me' + byK('?')).then(function (t) {
      var j = null; try { j = JSON.parse(t); } catch (e) {}
      if (j && !j.user) { bySetUser('', ''); byClear(); redraw(true); return byUsers(); } /* انتهى الدخول */
      byLoad(false);
    });
  }
  function byConnected(u) { bySetSrv(u); bySetUser('', ''); byClear(); BYS.msg = ''; st.pop = null; toast('تم الربط بسيرفر بيتي ✓'); redraw(true); byUsers(); }
  /* قائمة الحسابات؛ إذا ماكو حسابات على السيرفر تظهر الفيديوهات مباشرة */
  function byUsers() {
    byGet(bySrv() + '/api/accounts').then(function (t) {
      var j = null; try { j = JSON.parse(t); } catch (e) {}
      var l = j && j.accounts || [];
      if (!l.length) return byLoad(true);
      BYS.users = l.map(function (a) { return a.name; });
      if (st.tab === 'b') { openPop('byu'); st.pi = Math.max(0, BYS.users.indexOf(byUser())); redraw(); }
    });
  }
  function byPassword(name) {
    var b = $('hbSearch'); st.pop = 'byp'; st.byPass = name; b.disabled = false; b.type = 'password'; b.value = ''; b.classList.add('on'); st.typing = true; pvStop();
    setTimeout(function () { try { b.focus(); } catch (e) {} }, 30); redraw();
  }
  function byPassDone(ok) {
    var b = $('hbSearch'), name = st.byPass, pass = b.value;
    if (ok && !pass) { try { b.focus(); } catch (e) {} return; } /* خانة فارغة: تبقى النافذة */
    st.byPass = null; st.pop = null; b.value = ''; b.type = 'text'; endSearch();
    if (!ok) { openPop('byu'); return; }
    if (!A() || !A().baytiLogin || !window.__bridgeAsync) { toast('تسجيل الدخول يحتاج الشاشة نفسها'); return redraw(true); }
    window.__bridgeAsync('baytiLogin', bySrv(), name, pass).then(function (r) {
      var j = null; try { j = JSON.parse(r); } catch (e) {}
      if (!j || !j.token) { if (st.tab === 'b' && on()) byPassword(name); toast(j && j.error || 'تعذّر الاتصال بسيرفر بيتي'); return; }
      bySetUser(name, j.token); byClear(); toast('أهلاً ' + name + ' ✓'); byLoad(true); redraw(true);
    });
    redraw(true);
  }
  function byScan() {
    if (!A() || !A().baytiScan || !window.__bridgeAsync) { BYS.msg = 'البحث التلقائي يحتاج الشاشة نفسها · أدخل العنوان'; return redraw(); }
    BYS.scanning = true; BYS.msg = ''; redraw();
    window.__bridgeAsync('baytiScan').then(function (r) {
      BYS.scanning = false;
      if (r && String(r).indexOf('http') === 0) return byConnected(String(r));
      BYS.msg = 'ما لقيت السيرفر · تأكد أن برنامج بيتي شغّال وعلى نفس الشبكة، أو أدخل العنوان'; redraw();
    });
  }
  function byTry(v) {
    v = String(v || '').replace(/^\s+|\s+$/g, ''); if (!v) return openPop('bayti');
    if (!/^https?:\/\//i.test(v)) v = 'http://' + v;
    v = v.replace(/^(https?:\/\/[^\/?#]+).*$/i, '$1');
    toast('جارٍ الاتصال بـ ' + v.replace(/^https?:\/\//, '') + '…');
    byGet(v + '/api/app-info').then(function (t) {
      if (String(t).indexOf('"HomeServer"') >= 0) return byConnected(v);
      BYS.msg = 'ما لقيت سيرفر بيتي على العنوان ' + v.replace(/^https?:\/\//, ''); openPop('bayti');
    });
  }
  function byEdit() {
    var b = $('hbSearch'); st.pop = null; st.byEdit = true; b.disabled = false; b.value = bySrv().replace(/^https?:\/\//, ''); b.classList.add('on'); st.typing = true; pvStop();
    toast('اكتب عنوان السيرفر (مثل 10.116.1.127) ثم OK');
    setTimeout(function () { try { b.focus(); } catch (e) {} }, 30); redraw();
  }
  function vsrc(t) { if (t === 'b') return BY; var a = V(); if (!a) return null; var d = a.data(); return t === 'm' ? d.m : d.s; }
  function newest(t, n) { var s = vsrc(t); if (!s || !s.items.length) return []; if (!s._new || s._newN !== s.items.length) { s._newN = s.items.length; s._new = null; } if (!s._new) s._new = s.items.slice().sort(function (a, b) { return (b.a || 0) - (a.a || 0); }); return s._new.slice(0, n); }
  function vfk(it) { return it.t + ':' + it.id; }
  function cont() { return jget(pk('hubCont'), []); }
  function noteCont(it) { var k = vfk(it), l = cont().filter(function (o) { return vfk(o) !== k; }); l.unshift({ t: it.t, n: it.n, id: it.id, ext: it.ext, img: it.img, u: it.u, ep: it.ep || '', at: Date.now() }); jset(pk('hubCont'), l.slice(0, 20)); }
  function progOf(it) {
    try { var u = it.t === 'hb' ? { u: it.u } : V().urlOf(it.t === 'xs' && it.last ? it.last : it); if (!u || !A() || !A().vodPos) return null; var r = String(A().vodPos(u.u) || '').split(','), p = +r[0], d = +r[1]; return d > 0 ? { p: Math.min(100, Math.round(p * 100 / d)), left: Math.max(0, d - p) } : null; } catch (e) { return null; }
  }
  /* details of the film / series under the focus (plot, year, genre, length), asked once and kept */
  var INFO = {};
  function infoOf(it) {
    if (!it || (it.t !== 'xm' && it.t !== 'xs')) return null;
    var k = vfk(it); if (INFO[k]) return INFO[k];
    INFO[k] = { busy: 1 };
    var a = V(); if (!a || !a.xt()) return INFO[k];
    (it.t === 'xm' ? a.json('get_vod_info', '&vod_id=' + it.id) : a.json('get_series_info', '&series_id=' + it.id)).then(function (j) {
      var inf = (j && j.info) || {}; INFO[k] = { inf: inf, eps: it.t === 'xs' ? (j && j.episodes) || {} : null };
      if (on() && st.tab !== 'live') { gvKey0 = ''; redraw(); }
      if (st.sub && vfk(st.sub.it) === k) { buildSeasons(); redraw(true); }
    });
    return INFO[k];
  }

  /* ================================================================ playing */
  function packLive(cur, fid) {
    var a = L(), fs = folders(), chans = [], pos = {}, out = [], fold = 0, nos = numbers(), total = 0, FK = favKeys();
    fs.forEach(function (f) { if (!f.pin) total += f.cnt || 0; });
    function add(c) {
      var k = chKey(c);
      if (pos[k] === undefined) { pos[k] = chans.length; chans.push({ n: c.n, u: c.u, i: c.i || '', s: a.subOf(c), r: c.r || '', ua: c.ua || '', l: logoOf(c), yt: a.isYT(c.u), no: nos[k] || 0, sid: esid(c) || '', f: FK[k] ? 1 : 0 }); }
      return pos[k];
    }
    fs.forEach(function (f) {
      if (f.note) return;
      if (total > 2500 && f.iptv && f.id !== fid && (f.cnt || 0) > 60) return;   /* a very big account: the player gets the open folder and the small ones */
      var l = itemsOf(f); if (!l.length) return;
      if (f.id === fid) fold = out.length;
      out.push({ n: f.n, idx: l.map(add) });
    });
    if (pos[chKey(cur)] === undefined) { out.unshift({ n: 'القناة', idx: [add(cur)] }); fold = 0; }
    var x = a.xt(), p = { list: chans, folders: out, fold: fold, idx: pos[chKey(cur)], dl: cfg().dl || 0 };
    if (x) p.xt = { h: x.host, u: x.user, p: x.pass };
    return p;
  }
  function playCh(c, fid) {
    var a = L(); if (!a || !c || !c.u) return;
    if (Date.now() - (playCh.t || 0) < 1500) return; playCh.t = Date.now();   /* one OK = one start, whatever echoes it */
    if (!A() || !A().playLive) return toast('التشغيل يحتاج الشاشة نفسها');
    pvStop(); a.pushRecent(c); if (window.__logWatch) window.__logWatch('live', c.n);
    var p = packLive(c, fid); memo.ver = (memo.ver || 0) + 1;
    A().playLive(JSON.stringify(p), p.idx);
  }
  function playVod(it, list, idx, title, series) {
    var a = V(); if (!a) return;
    if (!A() || !A().playLive) return toast('التشغيل يحتاج الشاشة نفسها');
    list = list || [it]; idx = idx || 0;
    var items = list.map(function (e) { var u = e.t === 'hb' ? { u: e.u } : (a.urlOf(e) || {}); return { n: e.n, u: u.u || '', ua: u.ua || '', img: e.img || '' }; }).filter(function (e) { return e.u; });
    if (!items.length) return toast(it.t === 'hb' ? 'تعذّر تشغيل الفيديو من سيرفر بيتي' : 'أضف حساب IPTV من مدير الشاشة');
    if (series) noteCont({ t: 'xs', n: series.n, id: series.id, img: series.img, ep: it.n, last: it }); else noteCont(it);
    if (window.__logWatch) window.__logWatch('vod', it.n);
    /* the details shown when the film is paused (OK) */
    var src = series || it, inf = INFO[vfk(src)], ii = inf && inf.inf || {}, mt = [];
    var y = yrOf(src) || String(ii.releasedate || ii.releaseDate || '').slice(0, 4); if (y) mt.push(y);
    if (ii.genre) mt.push(ii.genre); if (ii.duration && !series) mt.push(ii.duration); if (+(src.r || ii.rating)) mt.push('★ ' + (+(src.r || ii.rating)).toFixed(1));
    var info = { d: String(ii.plot || ii.description || ''), m: mt.join(' · ') };
    var go = function () { A().playLive(JSON.stringify({ vod: 1, list: items, folders: [{ n: title || it.n, idx: items.map(function (x, i) { return i; }) }], fold: 0, title: title || '', info: info }), Math.min(idx, items.length - 1)); };
    if (a.cinema()) a.playCinema(go); else go();
  }

  /* ================================================================ the live preview (a native player over the box) */
  var pvT = null, pvOn = '';
  function pvStop() { clearTimeout(pvT); if (pvOn && A() && A().previewStop) A().previewStop(); pvOn = ''; }
  function pvSoon(c) {
    clearTimeout(pvT);
    if (!c || !c.u || L().isYT(c.u) || !A() || !A().previewPlay || !cfgOn('pv')) return;
    pvT = setTimeout(function () {
      var box = $('lvPvVid'); if (!box || !on() || st.tab !== 'live' || st.pop) return;
      var r = box.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
      pvOn = c.u; setPvState('load', '');
      A().previewPlay(JSON.stringify({ u: c.u, ua: c.ua || '', r: c.r || '', x: r.left / W, y: r.top / H, w: r.width / W, h: r.height / H, rad: 16 / W }));
    }, 650);
  }
  function setPvState(s, q) {
    var b = $('lvPvQ'), m = $('lvPvMsg');
    if (b) b.textContent = q || 'FHD';
    if (m) m.textContent = s === 'load' ? 'جارٍ التشغيل…' : s === 'err' ? 'تعذّر تشغيل هذه القناة الآن' : '';
    if ($('lvPvVid')) $('lvPvVid').setAttribute('data-s', s);
  }
  window.__pvState = setPvState;

  /* ================================================================ drawing */
  function on() { var m = $('hubModal'); return !!(m && m.classList.contains('on')); }
  var rafQ = false, rafFull = false;
  function redraw(full) { if (full) rafFull = true; if (rafQ) return; rafQ = true; (window.requestAnimationFrame || setTimeout)(function () { rafQ = false; var f = rafFull; rafFull = false; draw(f); }); }
  function draw(full) {
    if (!on()) return;
    var m = $('hubModal'), sk = st.tab === 'live' ? 'live' : 'gv';
    if (m.getAttribute('data-skin') !== 'live') { m.setAttribute('data-skin', 'live'); full = true; }
    /* the live screen and the posters screen are built once and kept: switching between them puts the kept one back (no rebuild, no images loaded again) */
    var had = mount(sk);
    if (!had) { if (sk === 'live') buildLive(); else buildGv(); }
    else if (full) inval();
    if (sk === 'live') drawLive();
    else { try { drawGv(); } catch (e) { if (window.console) console.error('gv', e); } }
    drawPop(); drawSet();
  }
  var trees = {};
  function mount(sk) {
    var body = $('hbBody'), cur = $('lvRoot');
    if (cur && cur.getAttribute('data-m') === sk) return true;
    if (cur && cur.parentNode === body) { trees[cur.getAttribute('data-m')] = cur; body.removeChild(cur); }
    var t = trees[sk]; if (!t) return false;
    body.innerHTML = ''; body.appendChild(t); inval(); return true;
  }
  /* the drawn parts remember what they show: forget it so the next draw writes everything again (cheap, nothing is rebuilt) */
  function inval() {
    ['ltNav', 'ltFolds', 'ltSub', 'ltPg', 'ltTl'].forEach(function (id) { var e = $(id); if (e) e._h = null; });
    var r = $('ltRows') || $('gvGrid'); if (r) for (var i = 0; i < r.children.length; i++) { r.children[i]._k = ''; r.children[i]._s = null; }
    gvKey0 = '';
  }
  function clockStr() { var d = new Date(); return { hm: two(d.getHours()) + ':' + two(d.getMinutes()), en: DAY_EN[d.getDay()] + ' · ' + d.getDate() + ' ' + MON_EN[d.getMonth()] + ' ' + d.getFullYear(), ar12: (d.getHours() % 12 || 12) + ':' + two(d.getMinutes()) + ' ' + (d.getHours() < 12 ? 'ص' : 'م') }; }

  /* ---------------------------------------------------------------- بث مباشر: «دليل الرسيفر» (blue)
     the channel under the focus on top (picture + what is on now), under it a programme grid: the channels on the right, the programmes laid on a 2-hour timeline */
  var CR = 7, FR = 9, TL_SPAN = 2 * 3600000;
  /* how many folder rows really fit on this screen (measured once drawn): the focused folder must never sit below the edge */
  var foldCap = {};
  function fitFolds(key, fe) {
    var f = fe.querySelector('.lt-f.focus'); if (!f) return false;
    var rows = fe.querySelectorAll('.lt-f'), lim = Math.min(window.innerHeight - 8, getComputedStyle(fe).bottom !== 'auto' ? fe.getBoundingClientRect().bottom - 6 : 1e9), n = 0;
    for (var i = 0; i < rows.length; i++) if (rows[i].getBoundingClientRect().bottom <= lim) n++;
    if (n >= rows.length || n < 3) return false;
    foldCap[key] = n; fe._h = null; return true;
  }
  function topHtml() {
    return '<div class="lt-top"><div class="lt-nav" id="ltNav"></div><div class="lt-search" id="ltSearch"><i>' + IC.search + '</i><span id="ltQ"></span></div><div class="lt-gear" id="ltGear">' + IC.gear + '</div><div class="lt-clock"><b id="ltHm"></b><span id="ltDate"></span></div></div><div class="lt-sub" id="ltSub"></div>';
  }
  /* the corner: the name and / or the picture of the profile (chosen in the settings) instead of the fixed «ق قنواتي» */
  function brandHtml(f) {
    var P = prof(), show = cfg().ps || 'both', h = '';
    if (show !== 'name') h += '<span class="pf-av">' + (P.img ? '<img src="' + esc(P.img.indexOf('file://') === 0 || P.img.indexOf('/') !== 0 ? P.img : 'file://' + P.img) + '" alt="">' : P.av >= 0 && AVS[P.av] ? AVS[P.av] : 'ق') + '</span>';
    if (show !== 'img') h += '<b>' + esc(P.name || 'قنواتي') + '</b>';
    return '<div class="lt-brand' + f + '">' + h + '</div>';
  }
  /* the row under the bar: live = which channels (free / IPTV / all); films & series = all / newest; the refresh button is always the last one */
  function subItems() {
    var l = [];
    if (st.tab === 'live') [['free', 'القنوات المجانية'], ['iptv', 'قنوات IPTV'], ['all', 'جميع القنوات']].forEach(function (x) { l.push({ id: 'src:' + x[0], n: x[1], on: src() === x[0] }); });
    else if (st.tab === 'm' || st.tab === 's' || st.tab === 'b') [['all', 'الكل'], ['new', 'المضاف حديثاً']].forEach(function (x) { l.push({ id: 'vc:' + x[0], n: x[1], on: st.vchip === x[0] }); });
    if (st.tab === 'b') l.push({ id: 'bysrv', n: 'السيرفر' });
    if (st.tab === 'b' && bySrv()) l.push({ id: 'byuser', n: 'تغيير المستخدم' });
    l.push({ id: 'refresh', n: 'تحديث', rf: 1 });
    return l;
  }
  function drawSub() {
    var l = subItems(), h = '';
    l.forEach(function (x, i) { h += '<div class="lt-chip' + (x.on ? ' on' : '') + (x.rf ? ' rf' : '') + (st.z === 'sub' && st.si === i ? ' focus' : '') + '">' + (x.rf ? '<i>' + IC.refresh + '</i>' : '') + esc(x.n) + '</div>'; });
    var e = $('ltSub'); if (e && e._h !== h) { e._h = h; e.innerHTML = h; }
  }
  function subDo(x) {
    if (!x) return;
    if (x.id.indexOf('src:') === 0) {
      var v = x.id.slice(4);
      if (v !== 'free' && !hasXt()) return toast('لا يوجد حساب IPTV · أضفه من تطبيق مدير الشاشة');
      setSrc(v); rowsDirty(); st.q = ''; pvKey = ''; return redraw(true);
    }
    if (x.id.indexOf('vc:') === 0) {
      st.vchip = x.id.slice(3); var fs = gvFolders();
      if (st.vchip === 'new') { for (var i = 0; i < fs.length; i++) if (fs[i].id === 'new') { st.vf = i; break; } st.vi = 0; st.vo = 0; if (gvPaneOn()) { st.pane = false; st.z = 'ch'; } else st.z = 'fold'; }
      else { st.vf = 0; st.vi = 0; st.vo = 0; if (gvPaneOn()) { st.pane = true; } st.z = 'fold'; }
      return redraw(true);
    }
    if (x.id === 'bysrv') { openPop('bayti'); return; }
    if (x.id === 'byuser') { byUsers(); return; }
    if (x.id === 'refresh') return refresh();
  }
  function subKey(k) {
    var l = subItems();
    if (k === 'ArrowRight') st.si = Math.max(0, st.si - 1);
    else if (k === 'ArrowLeft') st.si = Math.min(l.length - 1, st.si + 1);
    else if (k === 'ArrowUp' || k === 'back') st.z = 'top';
    else if (k === 'ArrowDown') { if (st.tab === 'live') st.z = liveList().length ? 'ch' : 'fold'; else st.z = gvPaneOn() && st.pane ? 'fold' : (gvList().length ? 'ch' : 'fold'); pvKey = ''; }
    else if (k === 'ok') return subDo(l[st.si]);
    redraw();
  }
  function drawTop() {
    var c = clockStr(); $('ltHm').textContent = c.hm; $('ltDate').textContent = c.en;
    var nh = '', gv = st.tab !== 'live';
    LTOP.forEach(function (t, i) {
      var f = st.z === 'top' && st.ti === i ? ' focus' : '';
      if (t.id === 'set') { $('ltGear').className = 'lt-gear' + f; return; }
      if (t.id === 'logo') nh += brandHtml(f);
      else if (t.id === 'guide' && gv) nh += '<div class="lt-tab off"></div>';
      else nh += '<div class="lt-tab' + (t.id === st.tab ? ' on' : '') + f + '">' + t.n + '</div>';
    });
    var nav = $('ltNav'); if (nav._h !== nh) { nav._h = nh; nav.innerHTML = nh; }
    $('ltSearch').className = 'lt-search' + (st.z === 'search' ? ' focus' : '') + (st.q ? ' has' : '');
    $('ltQ').textContent = st.q ? st.q : 'بحث';
    drawSub();
  }
  function imgHook(root) {
    var img = root.querySelectorAll('img');
    for (var j = 0; j < img.length; j++) { img[j].onload = function () { this.parentNode.classList.add('im'); }; img[j].onerror = function () { this.parentNode.classList.remove('im'); this.removeAttribute('src'); }; }
  }
  function buildLive() {
    var h = '<div id="lvRoot" data-m="live">' + topHtml() +
      '<div class="s4-epg"><div class="s3-info"><small id="lvPvName"></small><h1 id="lvPvTime"></h1><p id="lvPvDesc"></p><i class="lt-pbar"><u id="lvPvBar"></u></i></div>' +
      '<div class="s3-tl" id="ltTl"></div><div class="s4-pg" id="ltPg"></div></div>' +
      '<div class="lt-vid" id="lvPvVid"><span class="lt-live">● مباشر</span><span class="lt-q" id="lvPvQ">FHD</span><div class="lt-vlogo" id="lvPvLogo"></div><div class="lt-vmsg" id="lvPvMsg"></div></div>' +
      '<div class="s3-fh" id="ltFh"></div>' +
      '<div class="lt-rows" id="ltRows">';
    for (var i = 0; i < CR; i++) h += '<div class="lt-r" data-i="' + i + '"><div class="lt-ch"><em class="lt-no"></em><span class="lt-lg"><b></b><img alt=""></span><b class="lt-cn"></b><i class="lt-st">' + IC.star + '</i></div></div>';
    h += '</div><div class="lt-folds" id="ltFolds"></div></div>';
    $('hbBody').innerHTML = h;
    imgHook($('ltRows'));
  }
  function liveList() { var fs = folders(); return st.q ? searchCh(st.q) : itemsOf(fs[st.fi]); }
  function tlStart() { var n = Date.now(), d = new Date(n); d.setMinutes(d.getMinutes() < 30 ? 0 : 30, 0, 0); return d.getTime(); }
  function drawLive() {
    var fs = folders();
    if (st.fi >= fs.length) st.fi = Math.max(0, fs.length - 1);
    if (fs[st.fi] && fs[st.fi].id === 'fav' && !countOf(fs[st.fi]) && fs.length > 1 && st.z !== 'fold') st.fi = fs[1].id === 'recent' && countOf(fs[1]) ? 1 : Math.min(2, fs.length - 1);
    drawTop();
    /* the folders: a small title over the channels; the whole list opens over them while the focus is on it */
    var fr = foldCap.l || FR;
    if (st.fi < st.fo) st.fo = st.fi; if (st.fi >= st.fo + fr) st.fo = st.fi - fr + 1;
    var fh = '';
    if (st.z === 'fold') for (var i = st.fo; i < Math.min(fs.length, st.fo + fr); i++) {
      var F = fs[i], cl = (i === st.fi ? ' on focus' : '') + (st.mv && i === st.fi ? ' moving' : '');
      fh += '<div class="lt-f' + cl + '"><span>' + esc(F.n) + '</span><em>' + (F.note ? '…' : countOf(F).toLocaleString('en-US')) + '</em></div>';
    }
    var fe = $('ltFolds'); if (fe._h !== fh) { fe._h = fh; fe.innerHTML = fh; fe.style.display = fh ? '' : 'none'; if (fitFolds('l', fe)) return drawLive(); }
    var F0 = fs[st.fi], hh = st.q ? 'نتائج: ' + esc(st.q) : F0 ? '<b>' + esc(F0.n) + '</b><em>' + (F0.note ? '' : countOf(F0).toLocaleString('en-US')) + '</em>' : '';
    var fhe = $('ltFh'); if (fhe._h !== hh) { fhe._h = hh; fhe.innerHTML = hh; }
    /* the timeline */
    var t0 = tlStart(), th = '';
    for (var m = 0; m < 4; m++) th += '<span style="right:' + (m * 25) + '%">' + ltr(hm(t0 + m * 1800000)) + '</span>';
    th += '<i class="s3-now" style="right:' + ((Date.now() - t0) * 100 / TL_SPAN).toFixed(2) + '%"></i>';
    var tl = $('ltTl'); if (tl._h !== th) { tl._h = th; tl.innerHTML = th; }
    $('lvRoot').className = cfgOn('no') ? '' : 'nonums';
    liveRows(false); livePv(false);
  }
  function pgHtml(C, nn, es, foc) {
    var t0 = tlStart(), t1 = t0 + TL_SPAN, now = Date.now(), h = '';
    var l = nn && nn.all ? nn.all.filter(function (p) { return p.e > t0 && p.s < t1; }) : [];
    if (!l.length) {
      var msg = es && (!nn || (!nn.none && !nn.next)) ? 'جارٍ جلب الدليل…' : L().subOf(C) || 'لا يوجد دليل برامج';
      return '<b class="s3-p' + (foc ? ' cur' : '') + ' all" style="right:0;width:100%"><span>' + esc(msg) + '</span></b>';
    }
    l.forEach(function (p) {
      var r = Math.max(0, (p.s - t0) / TL_SPAN), e = Math.min(1, (p.e - t0) / TL_SPAN), on = p.s <= now && p.e > now;
      h += '<b class="s3-p' + (on && foc ? ' cur' : on ? ' on' : '') + '" style="right:' + (r * 100).toFixed(2) + '%;width:' + ((e - r) * 100).toFixed(2) + '%"><span>' + esc(p.t) + '</span></b>';
    });
    return h;
  }
  function liveRows(epgOnly) {
    var list = liveList(), FK = favKeys(), rows = $('ltRows'); if (!rows) return;
    if (st.chi >= list.length) st.chi = Math.max(0, list.length - 1);
    if (st.chi < st.co) st.co = st.chi; if (st.chi >= st.co + CR) st.co = st.chi - CR + 1;
    if (st.co > Math.max(0, list.length - CR)) st.co = Math.max(0, list.length - CR);
    var R = rows.children;
    for (var j = 0; j < CR; j++) {
      var el = R[j], C = list[st.co + j];
      if (!C) { el.style.visibility = 'hidden'; el._k = ''; continue; }
      el.style.visibility = '';
      var k = chKey(C), ch = el.children[0];
      if (el._k !== k) {
        el._k = k;
        ch.children[0].textContent = noOf(C);
        var lg = ch.children[1]; lg.style.background = 'hsl(' + hueOf(C.n) + ',62%,40%)'; lg.children[0].textContent = abbr(C.n);
        var u = logoOf(C), im = lg.children[1];
        if ((im.getAttribute('src') || '') !== u) { lg.classList.remove('im'); if (u) im.setAttribute('src', u); else im.removeAttribute('src'); }
        ch.children[2].textContent = C.n;
      }
      var foc = st.z === 'ch' && st.co + j === st.chi;
      ch.children[3].style.visibility = FK[k] ? '' : 'hidden';
      var cls = 'lt-r' + (foc ? ' focus' : '') + (st.mv && foc ? ' moving' : '');
      if (el.className !== cls) el.className = cls;
    }
    var em = $('ltEmpty');
    if (!list.length) {
      var f = folders()[st.fi];
      if (!em) { em = document.createElement('div'); em.id = 'ltEmpty'; em.className = 'lt-empty'; rows.parentNode.appendChild(em); }
      em.textContent = st.q ? 'لا توجد قناة بهذا الاسم أو الرقم' : f && f.note ? f.note : f && f.id === 'fav' ? 'لا توجد قنوات في المفضلة: اضغط الزر الأحمر على أي قناة' : 'لا توجد قنوات في هذا القسم';
    } else if (em) em.parentNode.removeChild(em);
  }
  var pvKey = '';
  function livePv(epgOnly) {
    var c = liveList()[st.chi];
    if (!c) { pvKey = ''; $('lvPvName').innerHTML = ''; $('lvPvTime').textContent = ''; $('lvPvDesc').textContent = ''; $('lvPvLogo').innerHTML = ''; $('lvPvBar').style.width = '0'; if ($('ltPg')) { $('ltPg')._h = ''; $('ltPg').innerHTML = ''; } pvStop(); return; }
    var k = chKey(c);
    if (pvKey !== k) {
      pvKey = k;
      $('lvPvLogo').innerHTML = logoHtml(c, 'lt-vlg');
      if (pvOn !== c.u) { if (pvOn) pvStop(); setPvState('', ''); }
      if (st.z === 'ch' || st.z === 'fold' || st.z === 'search') pvSoon(c);
    }
    var nn = hasEpg(c) ? nowNext(c) : null, no = noOf(c), d = '';
    var pgh = pgHtml(c, nn, hasEpg(c), true), pge = $('ltPg'); if (pge && pge._h !== pgh) { pge._h = pgh; pge.innerHTML = pgh; }
    $('lvPvName').innerHTML = (no ? ltr(no) + ' · ' : '') + esc(c.n) + (nn && nn.now ? ' · الآن' : '');
    if (nn && nn.now) {
      $('lvPvTime').textContent = nn.now.t;
      d = ltr(hm(nn.now.s) + ' - ' + hm(nn.now.e)) + ' · متبقي ' + Math.max(1, Math.round((nn.now.e - Date.now()) / 60000)) + ' دقيقة' + (nn.now.d ? ' · ' + esc(nn.now.d) : '') + (nn.next ? '<br><em>بعده ' + ltr(hm(nn.next.s)) + ': ' + esc(nn.next.t) + '</em>' : '');
      $('lvPvBar').style.width = pct(nn.now) + '%'; $('lvPvBar').parentNode.style.display = '';
    } else {
      $('lvPvTime').textContent = c.n; $('lvPvBar').parentNode.style.display = 'none';
      d = esc(L().subOf(c) || '') + ' · ' + (!hasEpg(c) ? 'لا يوجد دليل برامج لهذه القناة' : !nn || (!nn.none && !nn.next) ? 'جارٍ جلب دليل البرامج…' : 'لا يوجد دليل برامج لهذه القناة');
    }
    $('lvPvDesc').innerHTML = d;
  }

  /* ---------------------------------------------------------------- أفلام / مسلسلات / قائمتي: the same gold screen as بث مباشر
     folders on the right, the posters of the chosen folder in the middle, the details on the left */
  var GC = 4, GR = 4, gvKey0 = '';
  /* the folders are worked out once per change (a big account has tens of thousands of films: sorting them on every key press made the screen lag) */
  var gvMemo = { k: '', v: null };
  function gvSig() {
    var a = V(), d = a ? a.data() : {}, f = '', c = '';
    try { f = localStorage.getItem(pk('vodFav')) || ''; c = localStorage.getItem(pk('hubCont')) || ''; } catch (e) {}
    var n = function (x) { return x ? x.items.length + '.' + x.cats.length + (x.lazy ? 'z' + Object.keys(x.done).length : '') : '-'; };
    return st.tab + '|' + (st.tab === 'b' ? 'B' + BY.k + (BY.busy ? 'b' : '') + BY.items.length : '') + '|' + (st.sub ? (st.sub.it && st.sub.it.id) + ':' + st.sub.rows.length : '') + '|' + d.k + '|' + n(d.m) + '|' + n(d.s) + '|' + f.length + ':' + f.slice(0, 40) + '|' + c.length + ':' + c.slice(0, 60);
  }
  function gvFolders() { var k = gvSig(); if (gvMemo.k !== k) { gvMemo.k = k; gvMemo.v = gvFolders0(); } return gvMemo.v; }
  function byCatOf(sv) {
    if (sv.byCat && sv._bcN === sv.items.length) return sv.byCat;
    var o = {}; sv.items.forEach(function (i) { (o[i.c] || (o[i.c] = [])).push(i); });
    sv._bcN = sv.items.length; return (sv.byCat = o);
  }
  function gvFolders0() {
    if (st.sub) return st.sub.rows.map(function (R) { return { id: 'sn' + R.season, n: R.n, l: R.l, season: R.season }; });
    var out = [], a = V(), t = st.tab;
    var cn = cont().filter(function (o) { return t === 'my' || (t === 'b' ? o.t === 'hb' : t === 'm' ? o.t !== 'xs' && o.t !== 'hb' : o.t === 'xs'); });
    var fv = byMine(a ? a.favs() : []);
    cn = byMine(cn);
    if (t === 'my') {
      out.push({ id: 'fm', n: 'أفلامي', l: fv.filter(function (f) { return f.t !== 'xs'; }) });
      out.push({ id: 'fs', n: 'مسلسلاتي', l: fv.filter(function (f) { return f.t === 'xs'; }) });
      out.push({ id: 'cont', n: 'متابعة المشاهدة', l: cn, cont: 1 });
      return out;
    }
    if (cn.length) out.push({ id: 'cont', n: 'متابعة المشاهدة', l: cn, cont: 1 });
    var f2 = fv.filter(function (f) { return t === 'b' ? f.t === 'hb' : t === 'm' ? f.t !== 'xs' && f.t !== 'hb' : f.t === 'xs'; });
    if (f2.length) out.push({ id: 'fav', n: 'المفضلة', l: f2 });
    var sv = vsrc(t); if (!sv) return out;
    out.push({ id: 'new', n: 'الأحدث', l: newest(t, 80) });
    sv.cats.forEach(function (ct) {
      if (sv.lazy) { var done = sv.done[ct.id]; out.push({ id: ct.id, n: ct.n, lazy: done ? 0 : ct.id, get: function () { return byCatOf(sv)[ct.id] || []; } }); }
      else { var l = byCatOf(sv)[ct.id] || []; if (l.length) out.push({ id: ct.id, n: ct.n, l: l }); }
    });
    return out;
  }
  function gvItems(F) { if (!F) return []; if (F.l) return F.l; if (F.lazy && !F._asked) { F._asked = 1; V().lazyLoad(st.tab, F.lazy, function () { redraw(); }); } return F.get ? F.get() : []; }
  function gvList() {
    if (st.q && !st.sub) { var q = st.q.toLowerCase(), out = []; (st.tab === 'my' ? ['m', 's'] : [st.tab]).forEach(function (t) { var s2 = vsrc(t); if (s2) s2.items.forEach(function (i) { if (out.length < 300 && String(i.n).toLowerCase().indexOf(q) >= 0) out.push(i); }); }); return out; }
    return gvItems(gvFolders()[st.vf]);
  }
  function buildGv() {
    var h = '<div id="lvRoot" data-m="gv">' + topHtml() +
      '<div class="gv-po"><span class="gv-im"><b></b><img id="gvPo" alt=""></span></div><div class="lt-vid gv-vid" id="gvVid"><img id="gvBg" alt=""><div class="gv-cont" id="gvCont"></div></div>' +
      '<div class="s3-info"><small id="lvPvTime"></small><h1 id="lvPvName"></h1><p id="lvPvDesc"></p><div class="gv-btns" id="lvPvCards"></div></div>' +
      '<div class="lt-folds" id="ltFolds"></div><div class="gv-grid" id="gvGrid">';
    for (var i = 0; i < GC * GR; i++) h += '<div class="gv-c"><span class="gv-im"><b></b><img alt=""></span><div class="gv-tx"><em class="gv-no"></em><b class="gv-n"></b><small class="gv-m"></small></div><i class="gv-pr"><u></u></i><i class="lt-st">' + IC.star + '</i></div>';
    h += '</div></div>';
    $('hbBody').innerHTML = h;
    imgHook($('gvGrid')); imgHook($('gvPo').parentNode.parentNode);
    gvKey0 = '';
  }
  /* the films and series are rows: one row per folder, 4 cards each (the focus moves along the row, up/down changes the row);
     inside a series and while searching it is a grid of 4 columns instead */
  function gvRowsMode() { return !st.sub && !st.q; }
  /* films / series: the folders open as a list on the right (35% of the screen, the full names); OK hides it and only that folder's items are shown */
  function gvPaneOn() { return gvRowsMode() && cfgOn('pn'); }
  function gvMode() { return gvRowsMode() ? (gvPaneOn() ? (st.pane ? 'pane' : 'f') : 'rows') : st.sub ? 'ep' : 'q'; }
  function rowOff(F) { st.ro = st.ro || {}; return st.ro[F.id] || 0; }
  function duMin(d) { var m = /^(\d+):(\d+)(?::\d+)?$/.exec(String(d || '')); return m ? (+m[1] * 60 + +m[2]) + ' دقيقة' : esc(d || ''); }
  function yrOf(it) { var y = String(it.y || '').slice(0, 4); return /^\d{4}$/.test(y) ? y : ''; }
  function cardMeta(it) { var m = []; if (yrOf(it)) m.push(ltr(yrOf(it))); if (it.r && +it.r) m.push('<i class="gv-r">★</i> ' + ltr((+it.r).toFixed(1))); return m.join(' · '); }
  function fillCard(el, it, k, ix, FV, isCont, foc) {
    if (!it) { el.style.visibility = 'hidden'; el._k = ''; return; }
    el.style.visibility = '';
    if (el._k !== k) {
      el._k = k; var im = el.children[0];
      im.children[0].textContent = String(it.n).replace(/^ال/, '').slice(0, 2);
      if ((im.children[1].getAttribute('src') || '') !== (it.img || '')) { im.classList.remove('im'); if (it.img) im.children[1].setAttribute('src', it.img); else im.children[1].removeAttribute('src'); }
      var tx = el.children[1];
      tx.children[0].textContent = it.t === 'xe' ? (it.e || ix + 1) : '';
      tx.children[1].textContent = it.t === 'xe' ? String(it.n).replace(/^(الحلقة|Episode|E)\s*\d+\s*[-:•.]?\s*/i, '') || it.n : it.n;
    }
    var pg = isCont || it.t === 'xe' ? progOf(it) : null, meta;
    if (it.t === 'xe') meta = pg ? (pg.p >= 92 ? '✓ شاهدتها' : 'باقي ' + Math.max(1, Math.round(pg.left / 60000)) + ' دقيقة') : duMin(it.du);
    else meta = cardMeta(it);
    var mm = el.children[1].children[2]; if (mm._h !== meta) { mm._h = meta; mm.innerHTML = meta; }
    el.children[2].style.display = pg ? '' : 'none'; if (pg) el.children[2].firstChild.style.width = pg.p + '%';
    el.children[3].style.visibility = FV[vfk(it)] ? '' : 'hidden';
    var cls = 'gv-c' + (it.t === 'xe' ? ' ep' : '') + (foc ? ' focus' : '');
    if (el.className !== cls) el.className = cls;
  }
  function drawGv() {
    var fs = gvFolders(), rm = gvRowsMode();
    if (st.vf >= fs.length) st.vf = Math.max(0, fs.length - 1);
    drawTop();
    $('ltQ').textContent = st.q ? st.q : 'بحث';
    var FV = {}; if (V()) V().favs().forEach(function (f) { FV[vfk(f)] = 1; });
    var cells = $('gvGrid').children, F0 = fs[st.vf], list = gvList(), fh = '', mode = gvMode();
    $('lvRoot').setAttribute('data-g', mode);
    if (mode === 'pane') st.vi = 0;
    if (st.vi >= list.length) st.vi = Math.max(0, list.length - 1);
    if (mode === 'pane') {
      var FP = foldCap.p || 11; st.vfo = st.vfo || 0; if (st.vf < st.vfo) st.vfo = st.vf; if (st.vf >= st.vfo + FP) st.vfo = st.vf - FP + 1;
      fh = '<h4>القوائم · ' + fs.length + '</h4>';
      for (var pi = st.vfo; pi < Math.min(fs.length, st.vfo + FP); pi++) {
        var PF = fs[pi], pc = PF.l ? PF.l.length : PF.lazy ? '' : gvItems(PF).length;
        fh += '<div class="lt-f' + (pi === st.vf ? ' on focus' : '') + '"><span>' + esc(PF.n) + '</span><em>' + (pc === '' ? '…' : Number(pc).toLocaleString('en-US')) + '</em></div>';
      }
      for (var pj = 0; pj < cells.length; pj++) { var pit = pj < 12 ? list[pj] : null; fillCard(cells[pj], pit, pit ? vfk(pit) + (pit.ep || '') : '', pj, FV, F0 && F0.cont, false); }
    } else if (mode === 'f') {
      var frow = Math.floor(st.vi / GC); if (frow < st.vo) st.vo = frow; if (frow >= st.vo + GR) st.vo = frow - GR + 1;
      fh = F0 ? '<div class="lt-ft"><b>' + esc(F0.n) + '</b><small>' + Number(F0.l ? F0.l.length : list.length).toLocaleString('en-US') + '</small></div>' : '';
      for (var fj = 0; fj < cells.length; fj++) { var fix = st.vo * GC + fj, fit = list[fix]; fillCard(cells[fj], fit, fit ? vfk(fit) + (fit.ep || '') : '', fix, FV, F0 && F0.cont, st.z === 'ch' && fix === st.vi); }
    } else if (rm) {
      /* 4 rows on the screen: the labels on the right, the cards beside them */
      st.vfo = st.vfo || 0; if (st.vf < st.vfo) st.vfo = st.vf; if (st.vf >= st.vfo + GR) st.vfo = st.vf - GR + 1;
      if (F0) { var o = rowOff(F0); if (st.vi < o) o = st.vi; if (st.vi >= o + GC) o = st.vi - GC + 1; st.ro[F0.id] = o; }
      for (var r = 0; r < GR; r++) {
        var F = fs[st.vfo + r], l = F ? gvItems(F) : [], off = F ? rowOff(F) : 0;
        if (F) { var cnt = F.l ? F.l.length : F.lazy ? '' : l.length; fh += '<div class="lt-f' + (st.vfo + r === st.vf ? ' on' : '') + (st.z === 'fold' && st.vfo + r === st.vf ? ' focus' : '') + '"><span>' + esc(F.n) + '</span><em>' + (cnt === '' ? '…' : Number(cnt).toLocaleString('en-US')) + '</em></div>'; }
        for (var c = 0; c < GC; c++) {
          var it = l[off + c];
          fillCard(cells[r * GC + c], it, it ? vfk(it) + (it.ep || '') : '', off + c, FV, F && F.cont, st.z === 'ch' && st.vfo + r === st.vf && off + c === st.vi);
        }
      }
    } else {
      var gr = st.sub ? 3 : GR;
      st.vfo = st.vfo || 0; if (st.vf < st.vfo) st.vfo = st.vf; if (st.vf >= st.vfo + 8) st.vfo = st.vf - 7;
      if (st.sub) for (var i = st.vfo; i < Math.min(fs.length, st.vfo + 8); i++) fh += '<div class="lt-f' + (i === st.vf ? ' on' : '') + (st.z === 'fold' && i === st.vf ? ' focus' : '') + '"><span>' + esc(fs[i].n) + '</span><em>' + fs[i].l.length + '</em></div>';
      else fh = '<div class="lt-f on' + (st.z === 'fold' ? ' focus' : '') + '"><span>نتائج البحث</span><em>' + list.length + '</em></div>';
      var row = Math.floor(st.vi / GC); if (row < st.vo) st.vo = row; if (row >= st.vo + gr) st.vo = row - gr + 1;
      for (var j = 0; j < cells.length; j++) {
        var ix = st.vo * GC + j, it2 = j < gr * GC ? list[ix] : null;
        fillCard(cells[j], it2, it2 ? vfk(it2) + (it2.ep || '') : '', ix, FV, false, st.z === 'ch' && ix === st.vi);
      }
    }
    if (!fs.length) fh += '<div class="lt-empty">' + (st.sub ? 'جارٍ جلب الحلقات…' : st.tab === 'b' ? (BY.err || (BY.busy ? 'جارٍ جلب الفيديوهات من بيتي…' : bySrv() ? 'لا توجد فيديوهات بعد' : 'اربط سيرفر بيتي من زر «السيرفر»')) : hasVod() ? 'جارٍ التحميل…' : 'أضف حساب IPTV من مدير الشاشة') + '</div>';
    var fe = $('ltFolds'); if (fe._h !== fh) { fe._h = fh; fe.innerHTML = fh; if (mode === 'pane' && fitFolds('p', fe)) return drawGv(); }
    var em = $('ltEmpty');
    if (!list.length && (!rm || mode === 'f')) {
      if (!em) { em = document.createElement('div'); em.id = 'ltEmpty'; em.className = 'lt-empty'; $('gvGrid').parentNode.appendChild(em); }
      em.textContent = mode === 'f' ? (F0 && F0.lazy ? 'جارٍ التحميل…' : 'لا توجد عناصر في هذه القائمة') : st.q ? 'لا توجد نتيجة بهذا الاسم' : st.sub && INFO[vfk(st.sub.it)] && !INFO[vfk(st.sub.it)].busy ? 'لا توجد حلقات لهذا المسلسل' : 'جارٍ جلب الحلقات…';
    } else if (em) em.parentNode.removeChild(em);
    var cur = list[st.vi];
    gvPv(st.z === 'ch' || st.z === 'fold' ? cur || (st.sub ? st.sub.it : null) : st.sub ? st.sub.it : cur, F0 && F0.cont && !st.q);
  }
  function gvPv(it, isCont) {
    var ser = st.sub && it && it.t === 'xe' ? st.sub.it : null, main = ser || it;
    var k = it ? vfk(it) + (it.ep || '') + (st.sub ? 's' : '') : '';
    var inf = main ? infoOf(main) : null, ii = inf && inf.inf || {};
    var FV = V() && main ? V().favs().some(function (f) { return vfk(f) === vfk(main); }) : false;
    var sig2 = k + '|' + (inf && inf.busy ? 1 : 0) + '|' + (ii.plot || ii.description || '').length + '|' + FV;
    if (sig2 === gvKey0) return; gvKey0 = sig2;
    var bg = $('gvBg'), po = $('gvPo');
    if (!it) { $('lvPvName').textContent = ''; $('lvPvTime').innerHTML = ''; $('lvPvDesc').textContent = ''; $('lvPvCards').innerHTML = ''; $('gvCont').innerHTML = ''; bg.removeAttribute('src'); po.removeAttribute('src'); return; }
    var back = (ii.backdrop_path && ii.backdrop_path[0]) || '', pimg = main.img || ii.cover || ii.movie_image || '';
    if (back) { bg.className = 'wide'; bg.src = back; } else if (pimg) { bg.className = 'blur'; bg.src = pimg; } else bg.removeAttribute('src');
    po.parentNode.firstChild.textContent = String(main.n).replace(/^ال/, '').slice(0, 2);
    if (pimg) { if (po.getAttribute('src') !== pimg) { po.parentNode.classList.remove('im'); po.src = pimg; } } else { po.parentNode.classList.remove('im'); po.removeAttribute('src'); }
    $('lvPvName').textContent = main.n;
    var meta = [main.t === 'hb' ? 'فيديو' : main.t === 'xs' ? 'مسلسل' : 'فيلم'];
    var y = yrOf(main) || String(ii.releasedate || ii.releaseDate || '').slice(0, 4); if (y) meta.push(ltr(y));
    if (main.t === 'xs' && st.sub && st.sub.rows.length) meta.push(st.sub.rows.length + ' مواسم');
    if (ii.genre) meta.push(esc(ii.genre)); if (ii.duration && main.t !== 'xs') meta.push(esc(ii.duration));
    var r = +(main.r || ii.rating || 0); if (r) meta.push('<i class="gv-r">★ ' + ltr(r.toFixed(1)) + '</i>');
    $('lvPvTime').innerHTML = meta.join(' · ');
    $('lvPvDesc').textContent = main.t === 'hb' ? 'من «بيتي» · ' + (byCatName(main.c) || 'فيديوهات') : ii.plot || ii.description || (inf && inf.busy ? 'جارٍ جلب التفاصيل…' : '');
    var pg = isCont || it.t === 'xe' ? progOf(it) : null, b1, cont = '';
    if (it.t === 'xe') { b1 = pg && pg.left && pg.p < 92 ? 'متابعة الحلقة ' + (it.e || '') : 'تشغيل الحلقة ' + (it.e || ''); if (pg && pg.p < 92) cont = 'متابعة: ' + esc(it.n) + ' · باقي ' + Math.max(1, Math.round(pg.left / 60000)) + ' دقيقة'; }
    else if (it.t === 'xs') b1 = isCont && it.last ? 'متابعة ' + esc(it.ep || '') : 'المواسم والحلقات';
    else { b1 = pg && pg.left ? 'المتابعة من حيث توقفت' : 'تشغيل'; if (pg && pg.left) cont = 'باقي ' + Math.max(1, Math.round(pg.left / 60000)) + ' دقيقة'; }
    $('lvPvCards').innerHTML = '<span class="gv-b on"><i>' + IC.play + '</i>' + b1 + '</span><span class="gv-b"><i>' + (FV ? IC.check : IC.plus) + '</i>قائمتي</span>';
    $('gvCont').innerHTML = cont ? '<span>' + cont + '</span>' : '';
  }
  function gvOpen() {
    var list = gvList(), it = list[st.vi], F = gvFolders()[st.vf]; if (!it) return;
    if (it.t === 'xe') return playVod(it, list, st.vi, st.sub.it.n + ' • الموسم ' + F.season, st.sub.it);
    if (it.t === 'xs') { if (F && F.cont && it.last && !st.q) return playVod(it.last, [it.last], 0, it.n, it); return openSeries(it); }
    return playVod(it, null, 0);
  }
  /* moving to another row keeps the focus in the same place on the screen */
  function gvRow(d) {
    var fs = gvFolders(), F = fs[st.vf], nf = st.vf + d; if (nf < 0 || nf >= fs.length) return false;
    var col = F ? st.vi - rowOff(F) : 0, F2 = fs[nf], n2 = gvItems(F2).length, o2 = rowOff(F2);
    st.vf = nf; st.vi = Math.max(0, Math.min(n2 - 1, o2 + col)); return true;
  }
  function gvKey(k) {
    var fs = gvFolders(), list = gvList(), n = list.length, rm = gvRowsMode(), mode = gvMode();
    if (st.z === 'sub') return subKey(k);
    if (mode === 'pane' && st.z !== 'top') {
      if (k === 'back') { st.z = 'top'; st.ti = LTOP.map(function (t) { return t.id; }).indexOf(st.tab); return redraw(); }
      if (k === 'ArrowUp') { if (st.vf > 0) { st.vf--; st.vi = 0; st.vo = 0; } else st.z = 'sub'; }
      else if (k === 'ArrowDown') { if (st.vf < fs.length - 1) { st.vf++; st.vi = 0; st.vo = 0; } }
      else if (k === 'ok' || k === 'ArrowLeft') { st.pane = false; st.z = 'ch'; st.vi = 0; st.vo = 0; st.vchip = fs[st.vf] && fs[st.vf].id === 'new' ? 'new' : 'all'; }
      return redraw(true);
    }
    if (mode === 'f' && k === 'back' && st.z === 'ch') { st.pane = true; st.z = 'fold'; return redraw(true); }
    if (mode === 'f' && st.z === 'fold') st.z = 'ch';
    if (k === 'back') {
      if (st.q) { st.q = ''; $('hbSearch').value = ''; st.vi = 0; st.vo = 0; return redraw(); }
      if (st.sub) { var b = st.sub.back; st.sub = null; st.vf = b.vf; st.vi = b.vi; st.vo = b.vo; st.vfo = b.vfo; st.z = 'ch'; return redraw(true); }
      if (st.z === 'ch') { st.z = 'fold'; return redraw(); }
      if (st.z !== 'top') { st.z = 'top'; st.ti = LTOP.map(function (t) { return t.id; }).indexOf(st.tab); return redraw(); }
      return close();
    }
    if (st.z === 'top') {
      if (k === 'ArrowLeft') { st.ti = Math.min(LTOP.length - 1, st.ti + 1); if (LTOP[st.ti].id === 'guide') st.ti = Math.min(LTOP.length - 1, st.ti + 1); }
      else if (k === 'ArrowRight') { st.ti = Math.max(0, st.ti - 1); if (LTOP[st.ti].id === 'guide') st.ti--; }
      else if (k === 'ArrowDown') { st.z = 'sub'; st.si = 0; }
      else if (k === 'ok') { var t = LTOP[st.ti]; if (t.id === 'logo' || t.id === 'set') return openSet(t.id === 'logo' ? 'prof' : null); if (t.id === st.tab) { st.z = 'sub'; st.si = 0; return redraw(); } return goTab(t.id); }
      return redraw();
    }
    if (st.z === 'fold') {
      if (k === 'ArrowUp') { if (st.q && !st.sub) st.z = 'search'; else if (st.vf > 0) { if (rm) gvRow(-1); else { st.vf--; st.vi = 0; st.vo = 0; } } else st.z = 'search'; }
      else if (k === 'ArrowDown') { if (!(st.q && !st.sub) && st.vf < fs.length - 1) { if (rm) gvRow(1); else { st.vf++; st.vi = 0; st.vo = 0; } } }
      else if (k === 'ArrowLeft' || k === 'ok') { st.z = n ? 'ch' : 'search'; }
      return redraw();
    }
    if (st.z === 'search') {
      if (k === 'ok') return startSearch();
      if (k === 'ArrowDown') { st.z = n ? 'ch' : 'fold'; }
      else if (k === 'ArrowUp') { st.z = 'sub'; st.si = 0; }
      else if (k === 'ArrowRight') st.z = 'fold';
      return redraw();
    }
    if (mode === 'f') {
      var fcol = st.vi % GC;
      if (k === 'ArrowLeft') { if (fcol < GC - 1 && st.vi < n - 1) st.vi++; }
      else if (k === 'ArrowRight') { if (fcol > 0) st.vi--; }
      else if (k === 'ArrowUp') { if (st.vi >= GC) st.vi -= GC; else { st.z = 'sub'; st.si = 0; } }
      else if (k === 'ArrowDown') { if (st.vi + GC < n) st.vi += GC; else if (Math.floor(st.vi / GC) < Math.floor((n - 1) / GC)) st.vi = n - 1; }
      else if (k === 'ok') return gvOpen();
      return redraw();
    }
    if (rm) {
      var o = fs[st.vf] ? rowOff(fs[st.vf]) : 0;
      if (k === 'ArrowLeft') { if (st.vi < n - 1) st.vi++; }
      else if (k === 'ArrowRight') { if (st.vi > 0 && st.vi > o) st.vi--; else if (st.vi > 0) st.vi--; else st.z = 'fold'; }
      else if (k === 'ArrowUp') { if (!gvRow(-1)) { st.z = 'sub'; st.si = 0; } }
      else if (k === 'ArrowDown') gvRow(1);
      else if (k === 'ok') return gvOpen();
      return redraw();
    }
    var col = st.vi % GC;
    if (k === 'ArrowLeft') { if (col < GC - 1 && st.vi < n - 1) st.vi++; }
    else if (k === 'ArrowRight') { if (col > 0) st.vi--; else st.z = 'fold'; }
    else if (k === 'ArrowUp') { if (st.vi >= GC) st.vi -= GC; else st.z = 'search'; }
    else if (k === 'ArrowDown') { if (st.vi + GC < n) st.vi += GC; else if (Math.floor(st.vi / GC) < Math.floor((n - 1) / GC)) st.vi = n - 1; }
    else if (k === 'ok') return gvOpen();
    redraw();
  }
  function searchCh(q) {
    q = String(q).toLowerCase().replace(/^\s+|\s+$/g, ''); var out = [], seen = {}, num = /^\d+$/.test(q), nos = numbers();
    folders().forEach(function (f) { if (f.pin || f.note) return; itemsOf(f).forEach(function (c) { var k = chKey(c); if (seen[k]) return; if (num ? String(nos[k] || '').indexOf(q) === 0 : String(c.n).toLowerCase().indexOf(q) >= 0) { seen[k] = 1; out.push(c); } }); });
    return out.slice(0, 300);
  }

  /* ---------------------------------------------------------------- الرئيسية / أفلام / مسلسلات / قائمتي (the big title over the picture) */
  var CW = 400, CG = 26;
  function buildVod() {
    var h = '<div id="vdRoot"><div class="vh-bg" id="vhBg"></div><div class="vh-bg2" id="vhBg2"></div><div class="vh-shade"></div>' +
      '<div class="vh-logo">ق</div><div class="vh-rail" id="vhRail"></div><div class="vh-tabs" id="vhTabs"></div>' +
      '<div class="vh-me"><span class="vh-time" id="vhTime"></span><span class="vh-net">' + IC.wifi + '<em>متصل</em></span><span class="vh-av" id="vhAv"></span></div>' +
      '<div class="vh-hero" id="vhHero"></div><div class="vh-rows" id="vhRows"></div>' +
      '<div class="vh-keys"><span><kbd>OK</kbd>تشغيل</span><span><kbd>◀▶</kbd>تنقّل</span><span><kbd>رجوع</kbd>خروج</span></div></div>';
    $('hbBody').innerHTML = h;
  }
  function rowsOf(id) {
    var a = L(), v = V(), rows = [];
    if (st.sub) return st.sub.rows;
    if (id === 'search') {
      var q = st.q.toLowerCase();
      var ch = searchCh(st.q).slice(0, 30); if (ch.length) rows.push({ n: 'قنوات', k: 'ch', l: ch });
      ['m', 's'].forEach(function (t) { var s = vsrc(t); if (s) { var l = s.items.filter(function (i) { return i.n.toLowerCase().indexOf(q) >= 0; }).slice(0, 40); if (l.length) rows.push({ n: t === 'm' ? 'أفلام' : 'مسلسلات', k: 'v', l: l }); } });
      return rows;
    }
    var c = cont().filter(function (o) { return id === 'home' || id === 'my' || (id === 'm' ? o.t !== 'xs' : o.t === 'xs'); });
    if (id === 'my') {
      if (a.favs().length) rows.push({ n: 'قنواتي المفضلة', k: 'ch', l: a.favs() });
      if (v) { var fm = v.favs().filter(function (f) { return f.t !== 'xs'; }), fs = v.favs().filter(function (f) { return f.t === 'xs'; }); if (fm.length) rows.push({ n: 'أفلامي', k: 'v', l: fm }); if (fs.length) rows.push({ n: 'مسلسلاتي', k: 'v', l: fs }); }
      if (a.recents().length) rows.push({ n: 'آخر القنوات', k: 'ch', l: a.recents() });
      return rows;
    }
    if (c.length && hasVod()) rows.push({ n: 'أكمل المشاهدة', k: 'v', l: c, cont: 1 });
    if (id === 'home') {
      if (a.favs().length) rows.push({ n: 'قنواتك المفضلة', k: 'ch', l: a.favs().slice(0, 30) });
      if (a.recents().length) rows.push({ n: 'آخر ما شاهدت', k: 'ch', l: a.recents() });
      var nm = newest('m', 30), ns = newest('s', 30);
      if (nm.length) rows.push({ n: 'أحدث الأفلام', k: 'v', l: nm }); if (ns.length) rows.push({ n: 'أحدث المسلسلات', k: 'v', l: ns });
      var sp = folders().filter(function (f) { return f.id === 'sport' || f.id === 'news'; });
      sp.forEach(function (f) { var l = itemsOf(f).slice(0, 30); if (l.length) rows.push({ n: f.n, k: 'ch', l: l, fid: f.id }); });
      return rows;
    }
    var s = vsrc(id); if (!s) return rows;
    var nw = newest(id, 30); if (nw.length) rows.push({ n: id === 'm' ? 'أحدث الأفلام' : 'أحدث المسلسلات', k: 'v', l: nw });
    s.cats.forEach(function (ct) {
      if (s.lazy) { var done = s.done[ct.id]; rows.push({ n: ct.n, k: 'v', l: done ? (byCatOf(s)[ct.id] || []).slice(0, 60) : [], lazy: done ? 0 : ct.id }); }
      else { var l = byCatOf(s)[ct.id] || []; if (l.length) rows.push({ n: ct.n, k: 'v', l: l.slice(0, 60), cnt: l.length }); }
    });
    return rows;
  }
  function curTabId() { return st.q && st.tab !== 'live' ? 'search' : st.tab; }
  var rowsCache = { k: '', rows: [] };
  function getRows() {
    var id = curTabId(), k = id + '|' + st.q + '|' + (st.sub ? vfk(st.sub.it) + st.sub.v : '') + '|' + (memo.rv || 0) + '|' + (V() && V().data().k) + '|' + (vsrc('m') ? vsrc('m').items.length : 0) + '|' + (vsrc('s') ? vsrc('s').items.length : 0);
    if (rowsCache.k !== k) { rowsCache.k = k; rowsCache.rows = rowsOf(id); }
    return rowsCache.rows;
  }
  function rowsDirty() { memo.rv = (memo.rv || 0) + 1; }
  /* the item the big title shows: the card under the focus, or the newest one of the tab */
  function heroItem(rows) {
    if (st.z === 'rows' && rows[st.r]) { var R = rows[st.r], it = R.l[st.rc[st.r] || 0]; if (it) return { it: it, k: R.k, row: R }; }
    if (st.sub) return { it: st.sub.it, k: 'v' };
    var pool = [];
    if (st.tab === 'home' || st.tab === 'm') pool = pool.concat(newest('m', 8));
    if (st.tab === 'home' || st.tab === 's') pool = pool.concat(newest('s', st.tab === 's' ? 8 : 4));
    pool = pool.filter(function (i) { return i.img; });
    if (pool.length) return { it: pool[Math.floor(Date.now() / 900000) % pool.length], k: 'v' };
    if (rows[0] && rows[0].l[0]) return { it: rows[0].l[0], k: rows[0].k, row: rows[0] };
    return null;
  }
  var heroKey = '', heroT = null;
  function drawVod(full) {
    var c = clockStr(); $('vhTime').textContent = c.ar12;
    var me = String(S().owner || '').trim(); $('vhAv').textContent = (me && me.indexOf('مؤمل') < 0 ? me : 'م').charAt(0);
    var id = curTabId(), rh = '';
    RAIL.forEach(function (r, i) {
      var cur = (r.id === id) || (r.id === 'search' && id === 'search') || (r.id === 'set' && st.pop === 'set');
      rh += '<div class="vh-ri' + (cur ? ' on' : '') + (st.z === 'rail' && st.ri === i ? ' focus' : '') + (r.id === 'set' ? ' end' : '') + '">' + IC[r.ic] + '</div>';
    });
    var rl = $('vhRail'); if (rl._h !== rh) { rl._h = rh; rl.innerHTML = rh; }
    var th = '';
    TABS.forEach(function (t, i) { th += '<div class="vh-tab' + (t.id === st.tab && !st.q ? ' on' : '') + (st.z === 'top' && st.ti === i ? ' focus' : '') + '">' + t.n + '</div>'; });
    var te = $('vhTabs'); if (te._h !== th) { te._h = th; te.innerHTML = th; }
    drawRows(full);
    clearTimeout(heroT);
    if (full) drawHero(false); else heroT = setTimeout(function () { drawHero(false); }, 90);
  }
  function drawHero(force) {
    var rows = getRows(), H = heroItem(rows), el = $('vhHero'); if (!el) return;
    var bs = heroBtns(H), k = H ? (H.k === 'ch' ? 'c:' + chKey(H.it) : vfk(H.it)) : '';
    var btnSig = bs.map(function (b) { return b.id + b.n; }).join(',') + '|' + (st.z === 'hero' ? st.hb : -1);
    if (!force && heroKey === k && el._b === btnSig) return;
    var same = heroKey === k && !force; heroKey = k; el._b = btnSig;
    if (!H) { el.innerHTML = '<h1 class="vh-t">' + (st.tab === 'm' || st.tab === 's' ? (hasVod() ? 'جارٍ التحميل…' : 'أضف اشتراك IPTV') : 'قنواتي') + '</h1><p class="vh-d">' + (hasVod() || st.tab === 'home' || st.tab === 'my' ? '' : 'الأفلام والمسلسلات تجي من اشتراك IPTV أو رابط قائمة من مزوّدك. أضفه من تطبيق «مدير الشاشة» ← قنواتي الخاصة ← حساب IPTV') + '</p>'; setBg(''); return; }
    var it = H.it, tag = '', meta = [], badges = '', desc = '';
    if (H.k === 'ch') {
      var nn = hasEpg(it) ? nowNext(it) : null;
      tag = 'بث مباشر' + (noOf(it) ? ' • القناة ' + noOf(it) : '');
      meta.push(esc(L().subOf(it)));
      desc = nn && nn.now ? 'الآن: ' + nn.now.t + (nn.next ? ' — التالي: ' + nn.next.t : '') : '';
      badges = '<span class="vh-bd">LIVE</span>';
      setBg('', it);
    } else {
      var info = infoOf(it), inf = info && info.inf ? info.inf : {};
      tag = H.row && H.row.cont ? 'أكمل المشاهدة' : st.sub ? 'مسلسل • ' + (st.sub.sn ? 'الموسم ' + st.sub.sn : '') : it.t === 'xs' ? 'مسلسل • جديد على حسابك' : 'فيلم • جديد على حسابك';
      var r = +(inf.rating || it.r || 0);
      if (r) meta.push('<span class="vh-imdb">IMDb</span><b class="vh-rt">' + r.toFixed(1) + '</b>');
      var y = String(inf.releasedate || inf.releaseDate || inf.release_date || it.y || '').slice(0, 4); if (y) meta.push(y);
      if (inf.genre || it.gn) meta.push(esc(String(inf.genre || it.gn).split(/[,،\/]/).slice(0, 2).join('،')));
      var du = +(inf.duration_secs || 0); if (du) meta.push(ltr(Math.floor(du / 3600) ? Math.floor(du / 3600) + 'س' + Math.round(du % 3600 / 60) + 'د' : Math.round(du / 60) + 'د')); else if (inf.duration) meta.push(esc(inf.duration));
      if (inf.video && inf.video.height) badges += '<span class="vh-bd">' + (inf.video.height >= 2000 ? '4K' : inf.video.height >= 1000 ? 'FHD' : 'HD') + '</span>';
      if (inf.age || inf.mpaa_rating) badges += '<span class="vh-bd">' + esc(inf.age || inf.mpaa_rating) + '</span>';
      desc = inf.plot || inf.description || (info && info.busy ? '' : '');
      if (H.row && H.row.cont && it.ep) desc = it.ep + (desc ? ' — ' + desc : '');
      var bg = (inf.backdrop_path && inf.backdrop_path[0]) || it.img || '';
      setBg(bg);
    }
    var h = '<div class="vh-tag"><i>ق</i>' + esc(tag) + '</div><h1 class="vh-t' + (String(it.n).length > 18 ? ' long' : '') + '">' + esc(it.n) + '</h1>' +
      '<div class="vh-meta">' + meta.join('<i class="vh-dot"></i>') + (badges ? '<span class="vh-bds">' + badges + '</span>' : '') + '</div>' +
      '<p class="vh-d">' + esc(String(desc || '').slice(0, 220)) + '</p><div class="vh-btns">';
    bs.forEach(function (b, i) { h += '<div class="vh-btn ' + b.c + (st.z === 'hero' && st.hb === i ? ' focus' : '') + '">' + b.h + '</div>'; });
    h += '</div>';
    el.innerHTML = h;
    if (!same) { try { el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh'); } catch (e) {} }
  }
  function heroBtns(H) {
    if (!H) return [];
    var it = H.it, b = [];
    if (H.k === 'ch') { b.push({ id: 'play', c: 'pri', n: 'شاهد', h: IC.play + 'شاهد الآن' }); b.push({ id: 'fav', c: '', n: favKeys()[chKey(it)] ? 1 : 0, h: (favKeys()[chKey(it)] ? IC.check : IC.plus) + 'قائمتي' }); return b; }
    var fav = V() && V().favs().some(function (f) { return vfk(f) === vfk(it); });
    b.push({ id: 'play', c: 'pri', n: 'play', h: IC.play + (it.t === 'xs' && !st.sub ? 'الحلقات' : 'تشغيل') });
    if (it.t !== 'xe') b.push({ id: 'fav', c: '', n: fav ? 1 : 0, h: (fav ? IC.check : IC.plus) + 'قائمتي' });
    b.push({ id: 'info', c: 'sq', n: 'i', h: IC.info });
    return b;
  }
  var bgCur = '', bgT = null;
  function setBg(u, ch) {
    var a = $('vhBg'), b = $('vhBg2'); if (!a) return;
    var key = u || (ch ? 'ch:' + ch.n : '');
    if (key === bgCur) return; bgCur = key;
    clearTimeout(bgT);
    bgT = setTimeout(function () {
      var top = a.classList.contains('show') ? b : a, low = top === a ? b : a;
      if (u) { top.style.backgroundImage = 'url("' + String(u).replace(/"/g, '%22') + '")'; top.innerHTML = ''; top.className = top.className.replace(/ ?ch/g, ''); }
      else if (ch) { top.style.backgroundImage = ''; top.innerHTML = logoHtml(ch, 'vh-chlg'); if (top.className.indexOf(' ch') < 0) top.className += ' ch'; }
      else { top.style.backgroundImage = ''; top.innerHTML = ''; }
      top.classList.add('show'); low.classList.remove('show');
    }, 160);
  }
  var ROWH = 330;
  function drawRows(full) {
    var rows = getRows(), box = $('vhRows'); if (!box) return;
    if (st.r >= rows.length) st.r = Math.max(0, rows.length - 1);
    var FK = favKeys(), FV = {}; if (V()) V().favs().forEach(function (f) { FV[vfk(f)] = 1; });
    var sig0 = rowsCache.k + '|' + st.r + '|' + (st.z === 'rows' ? st.rc[st.r] || 0 : -1) + '|' + st.z;
    var h = '';
    /* the focused row sits where the mockup shows «أكمل المشاهدة»; the one under it peeks */
    for (var r = st.r; r < Math.min(rows.length, st.r + 1); r++) {
      var R = rows[r], c = st.rc[r] || 0;
      if (R.lazy != null && R.lazy !== 0 && !R._asked) { R._asked = 1; (function (R) { V().lazyLoad(st.tab, R.lazy, function () { rowsDirty(); redraw(); }); })(R); }
      if (c >= R.l.length) c = st.rc[r] = Math.max(0, R.l.length - 1);
      var off = Math.max(0, c - 3), cells = '';
      for (var i = off; i < Math.min(R.l.length, off + 6); i++) cells += card(R, R.l[i], st.z === 'rows' && st.r === r && i === c, R.k === 'ch' ? FK[chKey(R.l[i])] : FV[vfk(R.l[i])]);
      if (!R.l.length) cells = '<div class="vh-load">' + (R.lazy ? 'جارٍ تحميل القسم…' : 'فاضي') + '</div>';
      h += '<div class="vh-row' + (r === st.r ? ' cur' : '') + '"><h3>' + esc(R.n) + '<span>' + ((R.cnt || R.l.length) + ' ' + ((R.cnt || R.l.length) > 10 ? 'عنصر' : 'عناصر')) + '</span></h3><div class="vh-cards">' + cells + '</div></div>';
    }
    if (!rows.length) h = '<div class="vh-row cur"><h3>' + (st.q ? 'لا توجد نتيجة لـ «' + esc(st.q) + '»' : st.tab === 'my' ? 'قائمتك فاضية: اضغط «قائمتي» على أي فيلم أو قناة' : '') + '</h3></div>';
    if (box._s !== sig0 || full) { box._s = sig0; box.innerHTML = h; }
  }
  function card(R, it, f, fav) {
    if (R.k === 'ch') {
      var nn = hasEpg(it) ? nowNext(it) : null;
      return '<div class="vh-card ch' + (f ? ' focus' : '') + '">' + logoHtml(it, 'vh-clg') + '<div class="vh-cx"><small>' + (noOf(it) ? ltr(noOf(it)) + ' • ' : '') + esc(nn && nn.now ? nn.now.t : L().subOf(it)) + '</small><b>' + esc(it.n) + '</b></div>' + (nn && nn.now ? '<i class="vh-pr"><u style="width:' + pct(nn.now) + '%"></u></i>' : '') + (fav ? '<i class="vh-fv">' + IC.star + '</i>' : '') + '</div>';
    }
    var pg = R.cont ? progOf(it) : null, sub = '';
    if (pg && pg.left) sub = 'متبقي ' + (pg.left >= 3600000 ? Math.floor(pg.left / 3600000) + 'س ' : '') + Math.max(1, Math.round(pg.left % 3600000 / 60000)) + ' دقيقة';
    else if (it.ep) sub = it.ep;
    else if (it.t === 'xe') sub = it.du || '';
    else sub = [it.t === 'xs' ? 'مسلسل' : 'فيلم', it.y || '', it.r && +it.r ? '★ ' + (+it.r).toFixed(1) : ''].filter(function (x) { return x; }).join(' • ');
    return '<div class="vh-card' + (f ? ' focus' : '') + '">' + (it.img ? '<img src="' + esc(it.img) + '" alt="" onerror="this.parentNode.removeChild(this)">' : '<b class="vh-ini">' + esc(String(it.n).replace(/^ال/, '').slice(0, 2)) + '</b>') +
      '<div class="vh-cx"><small>' + esc(sub) + '</small><b>' + esc(it.n) + '</b></div>' + (pg ? '<i class="vh-pr"><u style="width:' + pg.p + '%"></u></i>' : '') + (fav ? '<i class="vh-fv">' + IC.star + '</i>' : '') + '</div>';
  }
  /* a series opens in place: its seasons become the rows */
  function openSeries(it) {
    st.sub = { it: it, rows: [], v: 0, back: { vf: st.vf, vi: st.vi, vo: st.vo, vfo: st.vfo } }; st.vf = 0; st.vi = 0; st.vo = 0; st.vfo = 0; st.z = 'fold';
    var info = infoOf(it); if (info && info.eps) buildSeasons();
    rowsDirty(); redraw(true);
  }
  function buildSeasons() {
    var it = st.sub.it, info = INFO[vfk(it)]; if (!info || !info.eps) return;
    var ss = info.eps, rows = [];
    Object.keys(ss).sort(function (p, q) { return p - q; }).forEach(function (sn) {
      var eps = (ss[sn] || []).map(function (e) { return { t: 'xe', id: e.id, ext: e.container_extension || 'mp4', img: (e.info && e.info.movie_image) || it.img, n: 'الحلقة ' + (e.episode_num || '') + (e.title && !/^\s*$/.test(e.title) && e.title.indexOf(it.n) < 0 ? ' • ' + e.title : ''), du: (e.info && e.info.duration) || '', sn: sn, e: e.episode_num || '' }; });
      if (eps.length) rows.push({ n: 'الموسم ' + sn, k: 'v', l: eps, season: sn });
    });
    if (!rows.length) toast('لا توجد حلقات لهذا المسلسل');
    st.sub.rows = rows; st.sub.v++; rowsDirty();
  }

  /* ---------------------------------------------------------------- small windows: settings (source, order, refresh) and the guide */
  function popItems() {
    if (st.pop === 'byu') return (BYS.users || []).map(function (n, i) { return { id: 'by:u:' + i, n: n, on: n === byUser() }; });
    if (st.pop === 'bayti') {
      if (BYS.scanning) return [{ n: 'جارٍ البحث عن سيرفر بيتي على شبكة البيت…', d: 'قد يأخذ بضع ثوانٍ' }];
      var bl = [{ id: 'by:scan', n: 'بحث تلقائي عن السيرفر', d: BYS.msg || 'يبحث عن برنامج «بيتي» على نفس الواي فاي' }, { id: 'by:ip', n: 'إدخال عنوان السيرفر', d: 'مثل 10.116.1.127' }];
      if (bySrv()) bl.push({ id: 'by:off', n: 'فصل السيرفر الحالي', d: bySrv().replace(/^https?:\/\//, '') });
      return bl;
    }
    if (st.pop === 'set') {
      var l = [];
      if (hasXt()) [['free', 'القنوات المجانية فقط'], ['iptv', 'قنوات IPTV فقط'], ['all', 'المجانية و IPTV معاً']].forEach(function (s) { l.push({ id: 'src:' + s[0], n: s[1], on: src() === s[0], grp: 'مصدر القنوات' }); });
      l.push({ id: 'order', n: st.mv ? 'إنهاء ترتيب القنوات' : 'ترتيب الفولدرات والقنوات', grp: 'الترتيب' });
      l.push({ id: 'refresh', n: 'تحديث القنوات والأفلام', grp: 'القوائم' });
      return l;
    }
    if (st.pop === 'guide') {
      var c = liveList()[st.chi], nn = c && hasEpg(c) ? nowNext(c) : null;
      if (!c) return [{ n: 'اختر قناة أولاً' }];
      if (!hasEpg(c)) return [{ n: 'لا يوجد دليل برامج لهذه القناة' }];
      if (!nn || (!nn.all.length && !nn.none)) return [{ n: 'جارٍ جلب دليل البرامج…' }];
      if (!nn.all.length) return [{ n: 'لا يوجد دليل برامج لهذه القناة' }];
      return nn.all.map(function (p) { return { n: p.t, t: hm(p.s) + ' - ' + hm(p.e), d: p.d, on: p.s <= Date.now() }; });
    }
    return [];
  }
  function drawPop() {
    var el = $('hbPop'); if (!el) { el = document.createElement('div'); el.id = 'hbPop'; $('hubModal').appendChild(el); }
    if (!st.pop) { if (el._h) { el._h = ''; el.innerHTML = ''; el.className = ''; } return; }
    if (st.pop === 'byp') { /* كلمة المرور: نقاط بدل الحروف */
      var pv = $('hbSearch').value, ph = '<div class="pp-box"><h3>' + esc(st.byPass) + '</h3><div class="pp-i focus"><b>' + (pv ? new Array(pv.length + 1).join('•') : 'اكتب كلمة المرور') + '</b></div><div class="pp-k"><kbd>OK</kbd>دخول · <kbd>رجوع</kbd>الحسابات</div></div>';
      if (el._h !== ph) { el._h = ph; el.innerHTML = ph; el.className = 'on red'; }
      return;
    }
    var l = popItems(), c = liveList()[st.chi];
    if (st.pi >= l.length) st.pi = Math.max(0, l.length - 1);
    var h = '<div class="pp-box"><h3>' + (st.pop === 'bayti' ? 'ربط سيرفر بيتي' : st.pop === 'byu' ? 'اختر الحساب' : st.pop === 'set' ? 'الإعدادات' : 'دليل البرامج' + (c ? ' - ' + esc(c.n) : '')) + '</h3>', g = '';
    l.forEach(function (x, i) {
      if (x.grp && x.grp !== g) { g = x.grp; h += '<h4>' + esc(g) + '</h4>'; }
      h += '<div class="pp-i' + (i === st.pi ? ' focus' : '') + (x.on ? ' on' : '') + '">' + (x.t ? '<small>' + ltr(x.t) + '</small>' : '') + '<b>' + esc(x.n) + '</b>' + (x.d ? '<p>' + esc(String(x.d).slice(0, 140)) + '</p>' : '') + (x.id && x.id.indexOf('src:') === 0 ? '<i class="pp-r"></i>' : '') + '</div>';
    });
    h += '<div class="pp-k"><kbd>OK</kbd>اختيار · <kbd>رجوع</kbd>إغلاق</div></div>';
    if (el._h !== h) { el._h = h; el.innerHTML = h; el.className = 'on ' + (st.tab === 'live' ? 'gold' : 'red'); }
  }
  function openPop(p) { st.pop = p; st.pi = 0; pvStop(); if (p === 'set') popItems().forEach(function (x, i) { if (x.on) st.pi = i; }); redraw(); }
  function closePop() { st.pop = null; redraw(); if (st.tab === 'live') { pvKey = ''; redraw(); } }
  function popKey(k) {
    var l = popItems();
    if (k === 'back' || (k === 'green' && st.pop === 'guide')) return closePop();
    if (k === 'ArrowUp') st.pi = Math.max(0, st.pi - 1);
    else if (k === 'ArrowDown') st.pi = Math.min(l.length - 1, st.pi + 1);
    else if (k === 'ok') {
      var x = l[st.pi]; if (!x || !x.id) return closePop();
      if (x.id.indexOf('src:') === 0) { setSrc(x.id.slice(4)); rowsDirty(); }
      else if (x.id === 'order') { st.pop = null; if (st.tab !== 'live') { st.tab = 'live'; } st.mv = !st.mv; st.z = 'fold'; toast(st.mv ? 'اختر المجلد أو القناة وحرّكها بـ ▲▼ ثم OK' : 'تم حفظ الترتيب'); return redraw(true); }
      else if (x.id === 'refresh') { st.pop = null; refresh(); return redraw(); }
      else if (x.id === 'by:scan') { byScan(); return; }
      else if (x.id === 'by:ip') { byEdit(); return; }
      else if (x.id.indexOf('by:u:') === 0) { byPassword(BYS.users[+x.id.slice(5)]); return; }
      else if (x.id === 'by:off') { bySetUser('', ''); bySetSrv(''); BY.items = []; BY.cats = []; BY.k = String(Date.now()); st.pop = null; toast('تم فصل السيرفر'); rowsDirty(); return redraw(true); }
    }
    redraw();
  }

  /* ================================================================ the settings screen of «قنواتي» (the gear) */
  var PS_N = { both: 'الاسم والصورة', name: 'الاسم فقط', img: 'الصورة فقط' }, PS_O = ['both', 'name', 'img'];
  function onOff(k) { return cfgOn(k) ? 'مفعّل' : 'متوقف'; }
  function cycleSrc() { var o = ['free', 'iptv', 'all'], i = o.indexOf(src()), n = o[(i + 1) % 3]; if (n !== 'free' && !hasXt()) { toast('لا يوجد حساب IPTV · أضفه من تطبيق مدير الشاشة'); n = 'free'; } setSrc(n); rowsDirty(); pvKey = ''; }
  var DL_N = ['متجاورتان', 'نصفين كاملين', 'مائلتان', 'رئيسية وصغيرة', 'أزرار جانبية', 'منظور'];
  function setSecs() {
    var P = prof();
    return [
      { id: 'prof', n: 'الملف الشخصي', rows: [
        { n: 'الاسم', d: 'يظهر بالزاوية اليمنى بدل «قنواتي» · OK للكتابة', v: function () { return P.name || 'غير محدد'; }, a: function () { st.nameEdit = 1; var b = $('hbSearch'); b.disabled = false; b.value = prof().name; b.classList.add('on'); st.typing = true; setTimeout(function () { try { b.focus(); } catch (e) {} }, 30); } },
        { n: 'الصورة', d: 'اختر رمزاً جاهزاً · OK للتبديل', v: function () { var q = prof(); return q.img ? 'صورة من الملفات' : q.av >= 0 ? AVS[q.av] : 'الحرف ق'; }, a: function () { var q = prof(), n2 = q.img ? 0 : q.av + 1; uiSet('avImg', ''); if (n2 >= AVS.length) { uiSet('av', ''); } else uiSet('av', n2); } },
        { n: 'صورة من الملفات', d: 'يفتح مدير الملفات واختار صورة', v: function () { return '›'; }, a: function () { pickAvatar(); } },
        { n: 'إزالة الصورة', d: 'يرجع الحرف ق', v: function () { return '›'; }, a: function () { uiSet('avImg', ''); uiSet('av', ''); } },
        { n: 'الذي يظهر في الزاوية', d: 'الاسم والصورة / الاسم فقط / الصورة فقط', v: function () { return PS_N[cfg().ps || 'both']; }, a: function () { cfgSet('ps', PS_O[(PS_O.indexOf(cfg().ps || 'both') + 1) % 3]); } }
      ] },
      { id: 'live', n: 'البث المباشر', rows: [
        { n: 'القنوات المعروضة', d: 'المجانية فقط / IPTV فقط / الكل (نفس خيارات الصف تحت الشريط)', v: function () { return { free: 'المجانية فقط', iptv: 'IPTV فقط', all: 'جميع القنوات' }[src()]; }, a: cycleSrc },
        { n: 'شكل عرض القناتين', d: 'يظهر لما تختار «عرض قناتين» من قائمة المشغل (ضغطتين OK)', v: function () { return DL_N[cfg().dl || 0]; }, a: function () { cfgSet('dl', ((cfg().dl || 0) + 1) % DL_N.length); } },
        { n: 'تشغيل المعاينة تلقائياً', d: 'يشغّل القناة بالمشغل الكبير بمجرد الوقوف عليها', v: function () { return onOff('pv'); }, a: function () { cfgSet('pv', cfgOn('pv') ? 0 : 1); if (!cfgOn('pv')) pvStop(); else pvKey = ''; } },
        { n: 'إظهار أرقام القنوات', d: 'الرقم جنب اسم كل قناة', v: function () { return onOff('no'); }, a: function () { cfgSet('no', cfgOn('no') ? 0 : 1); } },
        { n: 'ترتيب الفولدرات والقنوات', d: 'حرّك الفولدر أو القناة بـ ▲▼ ثم OK', v: function () { return '›'; }, a: function () { st.set = null; if (st.tab !== 'live') st.tab = 'live'; st.mv = true; st.z = 'fold'; toast('اختر المجلد أو القناة وحرّكها بـ ▲▼ ثم OK'); } },
        { n: 'القوائم المضافة (M3U / IPTV)', d: 'تُضاف وتُحذف من تطبيق «مدير الشاشة» في الهاتف', v: function () { return ''; }, a: function () { toast('من تطبيق مدير الشاشة في الهاتف'); } }
      ] },
      { id: 'vod', n: 'الأفلام والمسلسلات', rows: [
        { n: 'قائمة الفولدرات أولاً', d: 'تظهر القوائم بالاسم الكامل وOK يعرض محتواها', v: function () { return onOff('pn'); }, a: function () { cfgSet('pn', cfgOn('pn') ? 0 : 1); st.pane = true; st.vf = 0; st.vi = 0; st.vo = 0; } },
        { n: 'تحديث الأفلام والمسلسلات', d: 'يجلب القوائم من جديد', v: function () { return '›'; }, a: function () { var v = V(); toast('جارٍ تحديث الأفلام والمسلسلات…'); if (v && hasVod()) v.pull(true); INFO = {}; setTimeout(function () { rowsDirty(); redraw(true); }, 3000); } }
      ] },
      { id: 'epg', n: 'دليل البرامج EPG', rows: [
        { n: 'عرض دليل البرامج', d: 'الشريط أعلى المشغل', v: function () { return onOff('eg'); }, a: function () { cfgSet('eg', cfgOn('eg') ? 0 : 1); pvKey = ''; } },
        { n: 'تحديث الدليل الآن', d: 'يمسح المحفوظ ويجلب دليل القنوات المجانية من جديد', v: function () { return '›'; }, a: function () { EPG = {}; FREE.t = 0; FREE.asked = 0; FREE.at = 0; FREE.m = null; toast('جارٍ جلب دليل البرامج…'); setTimeout(freeAsk, 200); } },
        { n: 'مصدر الدليل', d: 'القنوات المجانية: ملفات XMLTV عربية · قنوات IPTV: من حسابك', v: function () { return ''; }, a: function () {} }
      ] },
      { id: 'upd', n: 'التحديث والذاكرة', rows: [
        { n: 'تحديث كل شيء', d: 'القنوات والأفلام والدليل', v: function () { return '›'; }, a: function () { st.set = null; refresh(); } },
        { n: 'مسح شعارات القنوات المحفوظة', d: 'تنجلب من جديد', v: function () { return '›'; }, a: function () { try { localStorage.removeItem('chLogo2'); } catch (e) {} LOGO = null; logoPull(); toast('تم المسح'); } }
      ] },
      { id: 'about', n: 'حول', rows: [
        { n: 'قنواتي', d: 'بث مباشر · أفلام · مسلسلات · دليل برامج', v: function () { return ''; }, a: function () {} },
        { n: 'منتقي الملفات', d: 'كل اختيار صورة أو ملف يفتح «مدير الملفات» داخل المنصة', v: function () { return ''; }, a: function () {} }
      ] }
    ];
  }
  function pickAvatar() {
    if (window.Files && window.FS) { st.set = null; pvStop(); window.Files.open({ pick: 'image', onPick: function (p) { uiSet('avImg', 'file://' + p); uiSet('av', ''); toast('تم اختيار الصورة'); setTimeout(function () { if (window.__hubResume) window.__hubResume(); st.set = { sec: 0, row: 2, z: 'rows' }; redraw(true); }, 50); }, onCancel: function () { st.set = { sec: 0, row: 2, z: 'rows' }; redraw(true); } }); }
    else toast('مدير الملفات غير متوفر');
  }
  function openSet(sec) {
    var secs = setSecs(), i = 0; if (sec) for (var j = 0; j < secs.length; j++) if (secs[j].id === sec) i = j;
    pvStop(); st.pop = null; st.set = { sec: i, row: 0, z: sec ? 'rows' : 'side' }; redraw(true);
  }
  function drawSet() {
    var el = $('hbSet');
    if (!st.set) { if (el && el._h) { el._h = ''; el.innerHTML = ''; el.className = ''; } return; }
    if (!el) { el = document.createElement('div'); el.id = 'hbSet'; $('hubModal').appendChild(el); }
    var secs = setSecs(), S0 = st.set, sc = secs[S0.sec], h = '<div class="st-top"><b>إعدادات قنواتي</b><small>فوق/تحت للتنقل · OK للتغيير</small></div><div class="st-side">';
    secs.forEach(function (x, i) { h += '<div class="st-s' + (i === S0.sec ? ' on' : '') + (S0.z === 'side' && i === S0.sec ? ' focus' : '') + '">' + esc(x.n) + '</div>'; });
    h += '</div><div class="st-pane"><h2>' + esc(sc.n) + '</h2>';
    sc.rows.forEach(function (r, i) {
      h += '<div class="st-r' + (S0.z === 'rows' && i === S0.row ? ' focus' : '') + '"><div><b>' + esc(r.n) + '</b><small>' + esc(r.d || '') + '</small></div><span>' + esc(r.v()) + '</span></div>';
    });
    h += '</div>';
    if (el._h !== h) { el._h = h; el.innerHTML = h; el.className = 'on'; }
  }
  function setKey(k) {
    var secs = setSecs(), S0 = st.set, sc = secs[S0.sec];
    if (k === 'back') { if (S0.z === 'rows') { S0.z = 'side'; return redraw(); } st.set = null; pvKey = ''; return redraw(true); }
    if (S0.z === 'side') {
      if (k === 'ArrowUp') { S0.sec = Math.max(0, S0.sec - 1); S0.row = 0; }
      else if (k === 'ArrowDown') { S0.sec = Math.min(secs.length - 1, S0.sec + 1); S0.row = 0; }
      else if (k === 'ArrowLeft' || k === 'ok') S0.z = 'rows';
    } else {
      if (k === 'ArrowUp') S0.row = Math.max(0, S0.row - 1);
      else if (k === 'ArrowDown') S0.row = Math.min(sc.rows.length - 1, S0.row + 1);
      else if (k === 'ArrowRight') S0.z = 'side';
      else if (k === 'ok' || k === 'ArrowLeft') { var r = sc.rows[S0.row]; if (r && r.a) r.a(); }
    }
    redraw(true);
  }

  /* ================================================================ keys */
  function moveIn(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return i; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; return j; }
  function liveMove(d) {
    var a = L(), fs = folders(), ord = a.ord();
    if (st.z === 'fold') {
      var F = fs[st.fi]; if (!F || F.pin) return toast('هذا الفولدر ثابت فوق');
      var ids = fs.filter(function (f) { return !f.pin; }).map(function (f) { return f.id; }), i = ids.indexOf(F.id), j = moveIn(ids, i, d);
      if (j === i) return; ord.cats = ids.concat((ord.cats || []).filter(function (x) { return ids.indexOf(x) < 0; })); a.saveOrd(); memo.ver = (memo.ver || 0) + 1; st.fi += j - i;
    } else if (st.z === 'ch') {
      var f = fs[st.fi]; if (!f || f.pin || st.q) return toast('الترتيب داخل المجلدات فقط');
      var l = itemsOf(f).map(chKey), k = moveIn(l, st.chi, d); if (k === st.chi) return;
      ord.ch[f.id] = l; a.saveOrd(); memo.ver = (memo.ver || 0) + 1; st.chi = k;
    }
  }
  function toggleFavCh(c) { var on2 = L().toggleFav(c); favSet = null; memo.items.fav = null; rowsDirty(); toast(on2 ? '⭐ أُضيفت إلى المفضلة: ' + c.n : 'أُزيلت من المفضلة: ' + c.n); }
  function toggleFavV(it) { if (!it || it.t === 'xe') return; var on2 = V().toggleFav(it); rowsDirty(); toast(on2 ? '⭐ أُضيف إلى قائمتي: ' + it.n : 'أُزيل من قائمتي: ' + it.n); }
  function favCur() {
    if (st.tab === 'live') { var c = liveList()[st.chi]; if (c) toggleFavCh(c); return; }
    var it = gvList()[st.vi]; if (it) toggleFavV(it);
  }
  function refresh() {
    if (st.tab === 'b') { if (!bySrv()) { openPop('bayti'); return byScan(); } toast('جارٍ تحديث فيديوهات بيتي…'); return byLoad(true); }
    var a = L(), v = V(); toast('جارٍ تحديث القنوات والأفلام…');
    if (a) a.pull(true); if (v && hasVod()) v.pull(true); EPG = {}; INFO = {};
    setTimeout(function () { memo.ver = (memo.ver || 0) + 1; rowsDirty(); redraw(true); }, 3000);
  }
  function startSearch() {
    var b = $('hbSearch'); b.disabled = false; b.value = st.q || ''; b.classList.add('on'); st.typing = true; pvStop();
    if (st.tab === 'live') st.z = 'search';
    setTimeout(function () { try { b.focus(); } catch (e) {} }, 30);
  }
  function endSearch() { var b = $('hbSearch'); st.typing = false; try { b.blur(); } catch (e) {} b.classList.remove('on'); b.disabled = true; }
  /* the hidden search box must never keep the TV's focus (the WebView gives it back after the player): OK would open the keyboard instead of playing */
  function unfocus() { var ae = document.activeElement; if (ae && ae.tagName === 'INPUT' && ae.id === 'hbSearch') { try { ae.blur(); } catch (e) {} } var b = $('hbSearch'); if (b) b.disabled = true; }
  function digit(n) {
    if (st.tab !== 'live') return;
    st.num = (st.num || '') + n; clearTimeout(st.numT);
    var nb = $('hbNum'); nb.textContent = st.num; nb.classList.add('on');
    st.numT = setTimeout(function () {
      var want = +st.num; st.num = ''; nb.classList.remove('on');
      var fs = folders(), done = false;
      fs.forEach(function (f, fi) { if (done || f.pin) return; itemsOf(f).forEach(function (c, ci) { if (!done && noOf(c) === want) { done = true; st.fi = fi; st.chi = ci; st.z = 'ch'; st.q = ''; } }); });
      if (!done) toast('لا توجد قناة برقم ' + want); redraw();
    }, 1300);
  }
  function goTab(id) {
    if (id === 'set') return openSet();
    if (id === 'guide') return openPop('guide');
    if (id === 'search') return startSearch();
    if (id === 'home') id = 'm';
    if (id === 'guide' || id === 'set') return;
    var moFrom = LTOP.map(function (t) { return t.id; }).indexOf(st.tab), moTo = LTOP.map(function (t) { return t.id; }).indexOf(id);
    if (window.moPlay && moFrom !== moTo && $('hbBody')) setTimeout(function () { moPlay($('hbBody'), moTo > moFrom ? 'mo-l' : 'mo-r', 500); }, 0);
    st.tab = id; st.q = ''; st.sub = null; st.mv = false; st.pane = true; st.vchip = 'all'; st.si = 0; st.r = 0; st.rc = []; st.hb = 0; st.vf = 0; st.vi = 0; st.vo = 0; st.vfo = 0;
    if (id !== 'live') pvStop(); else pvKey = '';
    if (id !== 'live' && V() && hasVod()) V().pull();
    if (id === 'b') setTimeout(byEnter, 0);
    /* the gold bar and the red bar list their tabs in different orders: the focus follows the tab that was picked, never the old index */
    if (!/^(top|fold|ch|search)$/.test(st.z)) st.z = 'top';
    var ti = LTOP.map(function (t) { return t.id; }).indexOf(id);
    st.ti = ti < 0 ? 1 : ti;
    redraw(true);
  }
  function key(k) {
    if (!st.typing) unfocus();
    if (st.typing && st.nameEdit) {
      if (k === 'ok' || k === 'back' || k === 'ArrowDown' || k === 'ArrowUp') {
        var nv = $('hbSearch').value.replace(/^\s+|\s+$/g, ''), ed = st.nameEdit; st.nameEdit = null;
        if (k !== 'back') { uiSet('pname', nv.slice(0, 20)); toast(nv ? 'تم حفظ الاسم' : 'أُعيد الاسم الافتراضي'); }
        $('hbSearch').value = ''; endSearch(); redraw(true);
      }
      return;
    }
    if (st.typing && st.byPass) {
      if (k === 'ok' || k === 'back') byPassDone(k === 'ok');
      return;
    }
    if (st.typing && st.byEdit) {
      if (k === 'ok' || k === 'back' || k === 'ArrowDown' || k === 'ArrowUp') { var bv = $('hbSearch').value; st.byEdit = false; $('hbSearch').value = ''; endSearch(); if (k !== 'back' && bv) byTry(bv); else openPop('bayti'); }
      return;
    }
    if (st.typing) {
      if (k === 'ok' || k === 'back' || k === 'ArrowDown' || k === 'ArrowUp') {
        if (k === 'back') { st.q = ''; $('hbSearch').value = ''; }
        endSearch(); st.chi = 0; st.co = 0; st.r = 0; st.rc = []; rowsDirty();
        st.z = st.q ? 'ch' : 'search'; st.vi = 0; st.vo = 0;
        redraw(true);
      }
      return;
    }
    if (st.set) return setKey(k);
    if (st.pop) return popKey(k);
    if (/^d\d$/.test(k)) return digit(k.charAt(1));
    if (k === 'red') { favCur(); return redraw(); }
    if (k === 'green') { if (st.tab === 'live') return openPop('guide'); return refresh(); }
    if (k === 'blue' && st.tab !== 'live') return;
    if (k === 'yellow') return startSearch();
    if (k === 'blue') { if (st.tab === 'live') { st.mv = !st.mv; if (st.z !== 'fold' && st.z !== 'ch') st.z = 'fold'; } return redraw(); }
    if (st.tab === 'live') return liveKey(k);
    return gvKey(k);
  }
  function liveKey(k) {
    var fs = folders(), list = liveList();
    if (st.mv && (k === 'ArrowUp' || k === 'ArrowDown') && (st.z === 'fold' || st.z === 'ch')) { liveMove(k === 'ArrowUp' ? -1 : 1); return redraw(); }
    if (st.mv && (k === 'ok' || k === 'back')) { st.mv = false; toast('تم حفظ الترتيب'); return redraw(); }
    if (k === 'back') {
      if (st.q) { st.q = ''; $('hbSearch').value = ''; st.chi = 0; st.co = 0; return redraw(); }
      if (st.z !== 'top') { st.z = 'top'; st.ti = 2; pvStop(); pvKey = ''; return redraw(); }
      return close();
    }
    if (st.z === 'top') {
      if (k === 'ArrowLeft') st.ti = Math.min(LTOP.length - 1, st.ti + 1);
      else if (k === 'ArrowRight') st.ti = Math.max(0, st.ti - 1);
      else if (k === 'ArrowDown') { st.z = 'sub'; st.si = 0; }
      else if (k === 'ok') { var t = LTOP[st.ti]; if (t.id === 'logo' || t.id === 'set') return openSet(t.id === 'logo' ? 'prof' : null); if (t.id === 'live') { st.z = 'sub'; st.si = 0; } else return goTab(t.id); }
      return redraw();
    }
    if (st.z === 'sub') return subKey(k);
    if (st.z === 'fold') {
      if (k === 'ArrowUp') { if (st.fi > 0) { st.fi--; st.chi = 0; st.co = 0; st.q = ''; } else { st.z = 'sub'; st.si = 0; } }
      else if (k === 'ArrowDown') { if (st.fi < fs.length - 1) { st.fi++; st.chi = 0; st.co = 0; st.q = ''; } }
      else if (k === 'ArrowLeft' || k === 'ok') { if (itemsOf(fs[st.fi]).length) st.z = 'ch'; else st.z = 'search'; }
      return redraw();
    }
    if (st.z === 'search') {
      if (k === 'ok') return startSearch();
      if (k === 'ArrowDown') { if (list.length) st.z = 'ch'; }
      else if (k === 'ArrowUp') { st.z = 'sub'; st.si = 0; }
      else if (k === 'ArrowRight') st.z = 'fold';
      return redraw();
    }
    if (k === 'ArrowUp') { if (st.chi > 0) st.chi--; else { st.z = 'sub'; st.si = 0; } }
    else if (k === 'ArrowDown') { if (st.chi < list.length - 1) st.chi++; }
    else if (k === 'ArrowRight') st.z = 'fold';
    else if (k === 'ok') { var c = list[st.chi]; if (c) playCh(c, st.q ? '' : fs[st.fi] && fs[st.fi].id); return; }
    redraw();
  }
  function vodKey(k) {
    var rows = getRows(), H;
    if (k === 'back') {
      if (st.z === 'rail' || st.z === 'top') { if (st.sub) { st.sub = null; st.r = 0; st.rc = []; st.z = 'hero'; rowsDirty(); return redraw(true); } if (st.q) { st.q = ''; rowsDirty(); st.r = 0; st.rc = []; return redraw(true); } return close(); }
      if (st.sub) { st.sub = null; st.r = 0; st.rc = []; st.z = 'hero'; st.hb = 0; rowsDirty(); return redraw(true); }
      if (st.z === 'rows' && st.r > 0) { st.r = 0; return redraw(); }
      st.z = 'top'; st.ti = TABS.map(function (t) { return t.id; }).indexOf(st.tab); if (st.ti < 0) st.ti = 0; return redraw();
    }
    if (st.z === 'rail') {
      if (k === 'ArrowUp') st.ri = Math.max(0, st.ri - 1);
      else if (k === 'ArrowDown') st.ri = Math.min(RAIL.length - 1, st.ri + 1);
      else if (k === 'ArrowLeft') st.z = 'hero';
      else if (k === 'ok') return goTab(RAIL[st.ri].id);
      return redraw();
    }
    if (st.z === 'top') {
      if (k === 'ArrowLeft') st.ti = Math.min(TABS.length - 1, st.ti + 1);
      else if (k === 'ArrowRight') { if (st.ti > 0) st.ti--; else { st.z = 'rail'; st.ri = RAIL.map(function (r) { return r.id; }).indexOf(st.tab); if (st.ri < 0) st.ri = 1; } }
      else if (k === 'ArrowDown') { st.z = 'hero'; st.hb = 0; }
      else if (k === 'ok') return goTab(TABS[st.ti].id);
      return redraw();
    }
    if (st.z === 'hero') {
      H = heroItem(rows); var bs = heroBtns(H);
      if (k === 'ArrowLeft') st.hb = Math.min(bs.length - 1, st.hb + 1);
      else if (k === 'ArrowRight') { if (st.hb > 0) st.hb--; else { st.z = 'rail'; st.ri = Math.max(0, RAIL.map(function (r) { return r.id; }).indexOf(st.tab)); } }
      else if (k === 'ArrowUp') { st.z = 'top'; st.ti = Math.max(0, TABS.map(function (t) { return t.id; }).indexOf(st.tab)); }
      else if (k === 'ArrowDown') { if (rows.length) { st.z = 'rows'; } }
      else if (k === 'ok' && bs[st.hb]) return heroDo(H, bs[st.hb].id);
      return redraw();
    }
    /* rows */
    var R = rows[st.r]; if (!R) { st.z = 'hero'; return redraw(); }
    var c = st.rc[st.r] || 0;
    if (k === 'ArrowLeft') st.rc[st.r] = Math.min(R.l.length - 1, c + 1);
    else if (k === 'ArrowRight') { if (c > 0) st.rc[st.r] = c - 1; else { st.z = 'rail'; st.ri = Math.max(0, RAIL.map(function (r) { return r.id; }).indexOf(st.tab)); } }
    else if (k === 'ArrowUp') { if (st.r > 0) st.r--; else { st.z = 'hero'; st.hb = 0; } }
    else if (k === 'ArrowDown') { if (st.r < rows.length - 1) st.r++; }
    else if (k === 'ok') { var it = R.l[c]; if (!it) return; return openItem(R, it, c); }
    redraw();
  }
  function openItem(R, it, i) {
    if (R.k === 'ch') return playCh(it, R.fid || (R.n.indexOf('مفضل') >= 0 ? 'fav' : 'recent'));
    if (it.t === 'xe') return playVod(it, R.l, i, st.sub.it.n + ' • الموسم ' + R.season, st.sub.it);
    if (it.t === 'xs') { if (R.cont && it.last) return playVod(it.last, [it.last], 0, it.n, it); return openSeries(it); }
    return playVod(it);
  }
  function heroDo(H, id) {
    var it = H.it;
    if (H.k === 'ch') { if (id === 'play') return playCh(it, 'fav'); if (id === 'fav') { toggleFavCh(it); return redraw(true); } return; }
    if (id === 'fav') { toggleFavV(it); heroKey = ''; return redraw(); }
    if (id === 'info' || (id === 'play' && it.t === 'xs' && !st.sub)) { if (it.t === 'xs') return openSeries(it); var inf = infoOf(it); toast(inf && inf.inf && (inf.inf.plot || inf.inf.description) ? String(inf.inf.plot || inf.inf.description).slice(0, 200) : 'لا توجد تفاصيل إضافية'); return; }
    if (id === 'play') {
      if (st.sub) { var rr = st.sub.rows[0]; if (H.row && H.row.season) return openItem(H.row, it, st.rc[st.r] || 0); if (rr && rr.l[0]) return openItem(rr, rr.l[0], 0); return; }
      if (H.row) return openItem(H.row, it, st.rc[st.r] || 0);
      return playVod(it);
    }
  }

  /* ================================================================ open / close */
  var tick = null, watch = null;
  function open(tab) {
    var m = $('hubModal'); if (!m) return;
    st.tab = tab || st.tab || 'live'; if (st.tab === 'home') st.tab = 'm'; st.sub = null; st.vf = 0; st.vi = 0; st.vo = 0; st.vfo = 0; st.mv = false; st.pop = null; st.q = ''; st.pane = true; st.vchip = 'all'; st.si = 0; st.set = null;
    st.z = st.tab === 'live' ? 'ch' : 'fold'; st.hb = 0; st.r = 0; st.rc = []; pvKey = '';
    try { logoPull(); } catch (e) {}
    try { if (L()) L().pull(false); if (window.Live && window.Live.prefetch) window.Live.prefetch(); if (V() && hasVod()) V().pull(); } catch (e) {}
    m.classList.add('on'); document.body.classList.add('hub-on'); m.removeAttribute('data-skin'); endSearch();
    if (window.__setLayer) window.__setLayer('hub');
    try { localStorage.setItem('lvSeenSig', String(Date.now())); } catch (e) {}
    clearInterval(tick); tick = setInterval(function () { if (!on()) { clearInterval(tick); return; } var c = clockStr(); if ($('ltHm')) $('ltHm').textContent = c.hm; if (st.tab === 'live') { liveRows(true); livePv(true); } }, 30000);
    draw(true);
    if (st.tab === 'b') setTimeout(byEnter, 0);
    else if (st.tab === 'my' && bySrv()) setTimeout(function () { byLoad(false); }, 0);
    /* lists that arrive later (the account, a slow link) redraw the screen: only a cheap signature is compared */
    clearInterval(watch); var n = 0, s0 = sig(), v0 = V() ? V().data().k + (vsrc('m') ? vsrc('m').items.length : 0) : '';
    watch = setInterval(function () {
      if (!on() || ++n > 40) { clearInterval(watch); return; }
      var s1 = sig(), v1 = V() ? V().data().k + (vsrc('m') ? vsrc('m').items.length : 0) : '';
      if (s1 !== s0 || v1 !== v0) { s0 = s1; v0 = v1; rowsDirty(); redraw(true); }
    }, 2000);
  }
  function close() {
    var m = $('hubModal'); if (m) { if (window.moClose) moClose(m); else m.classList.remove('on'); } document.body.classList.remove('hub-on');
    pvStop(); if (st.byPass) { st.byPass = null; st.pop = null; $('hbSearch').value = ''; $('hbSearch').type = 'text'; } endSearch(); clearInterval(tick); clearInterval(watch);
    if (window.__closeHub) window.__closeHub();
  }
  document.addEventListener('DOMContentLoaded', function () {
    var b = $('hbSearch');
    if (b) b.disabled = true;
    if (b) b.addEventListener('blur', function () { if (st.typing) setTimeout(function () { if (st.typing && document.activeElement !== b) { if (st.byPass) { if (b.value) byPassDone(true); return; } if (st.byEdit) { var bv = b.value; st.byEdit = false; b.value = ''; endSearch(); if (bv) byTry(bv); else openPop('bayti'); return; } endSearch(); redraw(true); } }, 300); });
    if (b) b.addEventListener('input', function () { if (st.byPass) return drawPop(); if (st.nameEdit || st.byEdit) return; st.q = b.value.replace(/^\s+|\s+$/g, ''); st.chi = 0; st.co = 0; st.r = 0; st.rc = []; rowsDirty(); redraw(true); });
  });
  /* back from the full player: the preview starts again on the same channel */
  /* app.js (loaded after this file) calls this from its own onAppResume */
  window.__hubResume = function () { if (on()) { if (st.byPass) { st.byPass = null; st.pop = null; $('hbSearch').value = ''; $('hbSearch').type = 'text'; redraw(); } st.typing = false; unfocus(); if (window.__setLayer) window.__setLayer('hub'); } if (on() && st.tab === 'live') { pvOn = ''; pvKey = ''; memo.ver = (memo.ver || 0) + 1; redraw(); } };
  /* the player's star button: add the playing channel to the favourites */
  window.__liveFav = function (u, n) {
    var a = L(); if (!a) return '';
    var c = null; folders().forEach(function (f) { if (!c) itemsOf(f).forEach(function (x) { if (!c && x.u === u && x.n === n) c = x; }); });
    var on2 = a.toggleFav(c || { n: n, u: u }); favSet = null; memo.items.fav = null; return on2 ? '1' : '0';
  };
  /* the films / series arrived (or changed) after the screen opened: draw the folders again */
  window.__hubData = function () { if (!on() || st.tab === 'live') return; var sv = vsrc(st.tab); if (st.vf > 0 && !(sv && sv.items.length)) st.vf = 0; gvKey0 = ''; redraw(true); };
  /* ---- what the professional interfaces show on their home: real cards from the account (continue watching, the newest films and series, the last channels) ---- */
  var homeCards = [];
  function recentCh() { return jget(pk('lvRecent'), []); }
  function cards(n) {
    var out = [], seen = {};
    function add(c) { var k = c.k + '|' + c.n; if (seen[k] || !c.n) return; seen[k] = 1; out.push(c); }
    cont().slice(0, n).forEach(function (o) { add({ k: 'c', n: o.n, img: o.img || '', sub: o.ep ? o.ep : 'تابع المشاهدة', it: o }); });
    try { newest('m', n).forEach(function (o) { add({ k: 'm', n: o.n, img: o.img || '', sub: 'فيلم جديد', it: o }); }); } catch (e) {}
    try { newest('s', n).forEach(function (o) { add({ k: 's', n: o.n, img: o.img || '', sub: 'مسلسل', it: o }); }); } catch (e) {}
    recentCh().slice(0, n).forEach(function (c) { add({ k: 'ch', n: c.n, img: c.logo || c.img || '', sub: 'قناة مباشرة', it: c }); });
    /* films and channels take turns, so a row never shows one kind only */
    var a = out.filter(function (c) { return c.k !== 'ch'; }), b = out.filter(function (c) { return c.k === 'ch'; }), mixd = [];
    while ((a.length || b.length) && mixd.length < n) { if (a.length) mixd.push(a.shift()); if (b.length && mixd.length < n && (mixd.length % 3 === 2 || !a.length)) mixd.push(b.shift()); }
    homeCards = mixd; return mixd;
  }
  function playCard(i) {
    var c = homeCards[i]; if (!c) return open('m');
    if (c.k === 'ch') return playCh(c.it, 'recent');
    if (c.k === 'c') { if (c.it.t === 'xs' && c.it.last) return playVod(c.it.last, [c.it.last], 0, c.it.n, c.it); return playVod(c.it); }
    if (c.k === 's') { open('s'); return openSeries(c.it); }
    return playVod(c.it);
  }
  /* the big button of a professional interface: the last channel again, or the live screen when there is none yet */
  function resume() { var r = recentCh()[0]; if (r && r.u) return playCh(r, 'recent'); open('live'); }
  function lastCh() { return recentCh()[0] || null; }
    window.Hub = { open: open, close: close, key: key, draw: draw, on: on, typing: function () { return !!st.typing; }, esid: esid, cards: cards, playCard: playCard, resume: resume, lastCh: lastCh, hasVod: hasVod };
  function hook() {
    if (window.Live && !window.Live._open) { window.Live._open = window.Live.open; window.Live.open = function () { open('live'); }; window.Live.search = function (v) { open('live'); st.q = v || ''; redraw(true); }; }
    if (window.Vod && !window.Vod._open) { window.Vod._open = window.Vod.open; window.Vod.open = function () { open('m'); }; }
  }
  hook();
})();
