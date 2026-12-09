/* Hopo core: connection, pairing, favorites, approval flow, WebRTC transfers with resume, rooms, library.
 * Pure logic, no DOM. The UI listens to events: core.on('name', fn). */
(function () {
  'use strict';
  var H = window.Hopo = window.Hopo || {};
  var NB = window.HopoBridge || null; // Android bridge (null on the web)

  /* ---------------- helpers ---------------- */
  function hex(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function jget(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* quota */ } }
  function cleanName(s) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f\\/:*?"<>|]/g, '_').replace(/^\.+/, '').trim();
    if (!s) s = 'file';
    if (s.length > 160) { var m = s.match(/\.[A-Za-z0-9]{1,8}$/); s = s.slice(0, 150) + (m ? m[0] : ''); }
    return s;
  }
  function cleanPath(p) {
    return String(p || '').split(/[\\/]+/).filter(function (x) { return x && x !== '.' && x !== '..'; }).slice(0, 12).map(cleanName).join('/');
  }
  function fmtSize(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    var u = ['KB', 'MB', 'GB', 'TB']; var i = -1;
    do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1);
    return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.?0+$/, '') + ' ' + u[i];
  }
  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) return '--:--';
    sec = Math.round(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    var p = function (x) { return (x < 10 ? '0' : '') + x; };
    return (h ? h + ':' + p(m) : p(m)) + ':' + p(s);
  }
  function kindOfMime(t, name) {
    t = String(t || '').toLowerCase(); name = String(name || '').toLowerCase();
    if (t.indexOf('image/') === 0 || /\.(jpe?g|png|gif|webp|bmp|avif|heic)$/.test(name)) return 'image';
    if (t.indexOf('video/') === 0 || /\.(mp4|mkv|webm|mov|avi|3gp|m4v)$/.test(name)) return 'video';
    if (t.indexOf('audio/') === 0 || /\.(mp3|m4a|wav|ogg|flac|aac)$/.test(name)) return 'audio';
    return 'file';
  }
  function b64ToBuf(b64) {
    var bin = atob(b64), n = bin.length, u = new Uint8Array(n);
    for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }
  function blobToB64(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { var s = String(fr.result); res(s.slice(s.indexOf(',') + 1)); };
      fr.onerror = function () { rej(fr.error); };
      fr.readAsDataURL(blob);
    });
  }
  H.util = { hex: hex, sleep: sleep, fmtSize: fmtSize, fmtTime: fmtTime, kindOfMime: kindOfMime, cleanName: cleanName };

  /* ---------------- sources (what we send) ---------------- */
  function srcFromFile(file, path) {
    return { name: cleanName(file.name), size: file.size, type: file.type || '', path: cleanPath(path || ''), blob: file,
      slice: function (a, b) { return file.slice(a, b).arrayBuffer(); }, release: function () {} };
  }
  function srcFromNative(d) { // d: {nid,name,size,type,path}
    return { name: cleanName(d.name), size: Number(d.size) || 0, type: d.type || '', path: cleanPath(d.path || ''), nid: d.nid,
      slice: function (a, b) {
        var s = NB.readB64(d.nid, a, b - a);
        if (s == null || (s === '' && b > a)) return Promise.reject(new Error('read'));
        return Promise.resolve(b64ToBuf(s));
      },
      release: function () { try { NB.release(d.nid); } catch (e) { /* ignore */ } } };
  }
  function srcFromBlob(blob, name, type) {
    return { name: cleanName(name), size: blob.size, type: type || blob.type || '', path: '', blob: blob,
      slice: function (a, b) { return blob.slice(a, b).arrayBuffer(); }, release: function () {} };
  }
  H.src = { file: srcFromFile, native: srcFromNative, blob: srcFromBlob };

  var NOZ = /\.(zip|rar|7z|gz|tgz|bz2|xz|zst|jpe?g|png|webp|gif|avif|heic|mp[34]|m4[av]|mkv|webm|mov|avi|3gp|aac|ogg|opus|flac|apk|aab|jar|docx|xlsx|pptx|pdf)$/i;
  var GZ_MAX = 400 * 1024 * 1024;
  async function gzipSrc(src) { // any file: lossless gzip, skipped when it does not help
    try {
      if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') return src;
      if (src.size < 4096 || src.size > GZ_MAX || NOZ.test(src.name)) return src;
      var probe = await src.slice(0, Math.min(src.size, 262144));
      var pb = await new Response(new Blob([probe]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
      if (pb.size > probe.byteLength * 0.9) return src;
      var cs = new CompressionStream('gzip'), w = cs.writable.getWriter(), outP = new Response(cs.readable).blob();
      for (var off = 0; off < src.size; off += 1 << 20) { await w.write(new Uint8Array(await src.slice(off, Math.min(off + (1 << 20), src.size)))); }
      await w.close();
      var out = await outP;
      if (out.size >= src.size * 0.95) return src;
      var ns = srcFromBlob(out, src.name, src.type); ns.path = src.path; ns.z = true; ns.origSize = src.size;
      src.release();
      return ns;
    } catch (e) { return src; }
  }
  async function compressSrc(src) { // images: max 2048px, JPEG 0.82; everything else: gzip
    if (!/^image\/(jpeg|png|webp)$/.test(src.type) || src.size < 300 * 1024) return gzipSrc(src);
    try {
      var blob = src.blob;
      if (!blob) { var parts = [], off = 0; while (off < src.size) { var e = Math.min(off + (1 << 20), src.size); parts.push(await src.slice(off, e)); off = e; } blob = new Blob(parts, { type: src.type }); }
      var bmp = await createImageBitmap(blob);
      var sc = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
      var w = Math.max(1, Math.round(bmp.width * sc)), h = Math.max(1, Math.round(bmp.height * sc));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(bmp, 0, 0, w, h);
      if (bmp.close) bmp.close();
      var out = await new Promise(function (r) { cv.toBlob(r, 'image/jpeg', 0.82); });
      if (!out || out.size >= src.size) return src;
      var nm = src.name.replace(/\.(png|webp|jpe?g)$/i, '') + '.jpg';
      var ns = srcFromBlob(out, nm, 'image/jpeg'); ns.path = src.path;
      src.release();
      return ns;
    } catch (e) { return src; }
  }

  /* ---------------- savers (where we write what we receive) ---------------- */
  function NativeSaver(name, type, rel) {
    this.name = name; this.id = NB.saveOpen(name, type || 'application/octet-stream', rel || '');
    this.q = []; this.qb = 0;
    if (this.id < 0) throw new Error('save-open');
    this.chain = Promise.resolve();
  }
  NativeSaver.prototype.write = function (buf) {
    var self = this; this.q.push(buf); this.qb += buf.byteLength;
    if (this.qb >= (1 << 20)) return this.flush();
    return this.chain;
  };
  NativeSaver.prototype.flush = function () {
    var self = this; if (!this.q.length) return this.chain;
    var blob = new Blob(this.q); this.q = []; this.qb = 0;
    this.chain = this.chain.then(function () { return blobToB64(blob); }).then(function (b) {
      if (!NB.saveWriteB64(self.id, b)) throw new Error('save-write');
    });
    return this.chain;
  };
  NativeSaver.prototype.close = function () {
    var self = this;
    return this.flush().then(function () { var u = NB.saveClose(self.id); if (!u) throw new Error('save-close'); return { store: 'native', uri: u }; });
  };
  NativeSaver.prototype.abort = function () { try { NB.saveAbort(this.id); } catch (e) { /* ignore */ } };

  function OpfsSaver(key, name) { this.key = key; this.name = name; this.w = null; this.ready = null; }
  OpfsSaver.prototype.init = async function () {
    var root = await navigator.storage.getDirectory();
    var dir = await root.getDirectoryHandle('hopo', { create: true });
    this.dir = dir;
    var fh = await dir.getFileHandle(this.key, { create: true });
    this.w = await fh.createWritable({ keepExistingData: false });
  };
  OpfsSaver.prototype.write = function (buf) { return this.w.write(buf); };
  OpfsSaver.prototype.close = async function () { await this.w.close(); return { store: 'opfs', key: this.key }; };
  OpfsSaver.prototype.abort = async function () { try { await this.w.abort(); } catch (e) { /* ignore */ } try { await this.dir.removeEntry(this.key); } catch (e) { /* ignore */ } };

  function MemSaver(name, type) { this.parts = []; this.type = type || 'application/octet-stream'; }
  MemSaver.prototype.write = function (buf) { this.parts.push(buf); return Promise.resolve(); };
  MemSaver.prototype.close = function () { return Promise.resolve({ store: 'mem', blob: new Blob(this.parts, { type: this.type }) }); };
  MemSaver.prototype.abort = function () { this.parts = []; return Promise.resolve(); };

  var opfsOk = null;
  async function supportsOpfs() {
    if (H.cfg && H.cfg.noOpfs) return false;
    if (opfsOk !== null) return opfsOk;
    try {
      var root = await navigator.storage.getDirectory();
      var dir = await root.getDirectoryHandle('hopo', { create: true });
      var fh = await dir.getFileHandle('.probe', { create: true });
      var w = await fh.createWritable(); await w.write(new Uint8Array([1])); await w.close();
      await dir.removeEntry('.probe');
      opfsOk = true;
    } catch (e) { opfsOk = false; }
    return opfsOk;
  }
  async function makeSaver(name, type, rel, key) {
    if (NB) return new NativeSaver(name, type, rel);
    if (await supportsOpfs()) { var s = new OpfsSaver(key, name); await s.init(); return s; }
    return new MemSaver(name, type);
  }

  /* ---------------- core ---------------- */
  var CH_MAX = 65536, CH_MIN = 16384;
  H.cfg = H.cfg || {};
  function bufHigh() { return H.cfg.bufHigh || 1024 * 1024; }
  var REQ_WAIT = 60000, ASK_WAIT = 45000;
  var memLib = {}; // id -> Blob for entries kept only in memory

  function Core(opts) {
    opts = opts || {};
    this.ev = {};
    this.kind = opts.kind || 'web';
    this.serverUrl = opts.serverUrl || '';
    var idn = jget('hopo.id', null);
    if (!idn || !idn.id || !idn.token) { idn = { id: hex(16), token: hex(24) }; jset('hopo.id', idn); }
    this.id = idn.id; this.token = idn.token;
    var def = { name: '', recvMode: 'ask', notify: true, compress: false, present: true, clipSync: true, keepAlive: true };
    this.settings = Object.assign(def, jget('hopo.settings', {}));
    if (!this.settings.name) {
      var base = { phone: 'موبايل', tv: 'شاشة', web: 'كمبيوتر', pc: 'كمبيوتر' }[this.kind] || 'جهاز';
      this.settings.name = base + ' ' + (1000 + Math.floor(Math.random() * 9000));
      jset('hopo.settings', this.settings);
    }
    this.favs = new Set(jget('hopo.favs', []));
    this.claims = new Set(jget('hopo.paired', [])); // devices we paired with (re-announced to a new local hub)
    this.known = jget('hopo.known', {}); // id -> {name,kind} remembered for offline favorites
    this.peers = new Map();   // paired: id -> {id,name,kind,online}
    this.nearby = [];         // unpaired same-network devices
    this.transfers = new Map();
    this.pending = [];        // incoming requests waiting for a decision (transfer objects)
    this.pairReq = [];        // incoming nearby pairing requests
    this.history = jget('hopo.history', []);
    this.library = jget('hopo.lib', []);
    this.rooms = new Map();
    this.roomOffers = new Map(); // offerId -> {rid, src, once}
    this.pulls = new Map();      // 'peer:ref' -> expiry
    this.ice = [{ urls: ['stun:stun.l.google.com:19302'] }];
    this.connected = false; this.everConnected = false;
    this.pairCode = null; this._favNext = 0;
    this._retry = 0; this._last = 0; this._hubUrl = null; this._hops = []; this.tun = false;
  }
  var P = Core.prototype;
  P.on = function (n, f) { (this.ev[n] = this.ev[n] || []).push(f); return this; };
  P.emit = function (n, a, b) { (this.ev[n] || []).slice().forEach(function (f) { try { f(a, b); } catch (e) { console.error(e); } }); };
  P.saveSettings = function (patch) {
    Object.assign(this.settings, patch || {}); jset('hopo.settings', this.settings);
    if (patch && patch.name && this.connected) this.ws.send(JSON.stringify({ t: 'rename', name: this.settings.name }));
    this.emit('settings');
  };

  /* ----- connection ----- */
  P.wsUrl = function () {
    var u = this.serverUrl;
    if (!u) { if (!/^https?:$/.test(location.protocol) || location.hostname === 'appassets.androidplatform.net') return ''; return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'; }
    u = u.trim().replace(/\/+$/, '');
    if (!/^[a-z]+:\/\//i.test(u)) u = (/^[\w.-]+(:\d+)?$/.test(u) && /^(localhost|\d+\.\d+\.\d+\.\d+)/.test(u) ? 'http://' : 'https://') + u;
    return u.replace(/^http/i, 'ws') + '/ws';
  };
  P.start = function () { this._watch = setInterval(this._tick.bind(this), 5000); this.connect(); };
  P._tick = function () {
    if (this.ws && this.connected && Date.now() - this._last > 75000) { try { this.ws.close(); } catch (e) { /* ignore */ } }
    var now = Date.now(); var self = this;
    this.pulls.forEach(function (v, k) { if (v < now) self.pulls.delete(k); });
  };
  P.connect = function () {
    var self = this; clearTimeout(this._rt);
    var url = this._hubUrl || this.wsUrl(); this._redirOk = false;
    if (!url) { this.emit('conn', false, 'nourl'); return; }
    var ws;
    try { ws = new WebSocket(url); } catch (e) { this._reconnect(); return; }
    this.ws = ws;
    ws.onopen = function () {
      ws.send(JSON.stringify({ t: 'hello', id: self.id, token: self.token, name: self.settings.name, kind: self.kind, claims: Array.from(self.claims).slice(0, 200) }));
    };
    ws.onmessage = function (e) { self._last = Date.now(); var m; try { m = JSON.parse(e.data); } catch (x) { return; } try { self._onMsg(m); } catch (x2) { console.error(x2); } };
    ws.onclose = function (e) {
      if (self.ws !== ws) return;
      var was = self.connected; self.connected = false;
      if (e.code === 4003) { self.emit('conn', false, 'auth'); return; }
      self.peers.forEach(function (p) { p.online = false; }); self.nearby = [];
      self.emit('conn', false, e.code === 4000 ? 'replaced' : 'down');
      if (e.code === 4005 && self._hubUrl && self._redirOk) { self._retry = 0; self.connect(); } // redirected to the network's hub
      else if (e.code !== 4000) { if (self._hubUrl && url === self._hubUrl) { self._hubUrl = null; self._retry = 0; } self._reconnect(); }
      else self._retry = 5;
      if (was) self.emit('peers');
    };
    ws.onerror = function () { /* onclose follows */ };
  };
  P._reconnect = function () {
    var self = this; this._retry = Math.min(this._retry + 1, 7);
    var d = Math.min(30000, 1000 * Math.pow(1.7, this._retry)) * (0.7 + Math.random() * 0.6);
    this._rt = setTimeout(function () { self.connect(); }, d);
  };
  P.reconnectNow = function () { this._retry = 0; try { if (this.ws) { var w = this.ws; this.ws = null; w.close(); } } catch (e) { /* ignore */ } this.connected = false; this.connect(); };
  P.setServer = function (url) { this.serverUrl = url; this._hubUrl = null; this.reconnectNow(); };
  P.curUrl = function () { return this._hubUrl || this.wsUrl(); };
  P._claim = function (id, on) { if (on) this.claims.add(id); else this.claims.delete(id); jset('hopo.paired', Array.from(this.claims)); };
  P.send = function (m) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(m)); return true; } return false; };
  P.relay = function (to, data) { return this.send({ t: 'relay', to: to, data: data }); };

  P._onMsg = function (m) {
    var self = this;
    switch (m.t) {
      case 'welcome':
        this.connected = true; this.everConnected = true; this._retry = 0;
        if (m.ice) this.ice = m.ice;
        this.tun = !!m.tun;
        this.peers = new Map();
        (m.peers || []).forEach(function (p) { self.peers.set(p.id, p); self._remember(p); if (!self.claims.has(p.id)) self._claim(p.id, true); });
        this.nearby = m.nearby || [];
        this.emit('conn', true); this.emit('peers');
        this._resumeAll();
        break;
      case 'presence': {
        var p = m.peer; if (!p) break;
        this.peers.set(p.id, p); this._remember(p); if (!this.claims.has(p.id)) this._claim(p.id, true);
        this.emit('peers'); if (!p.online) this._peerGone(p.id);
        break;
      }
      case 'nearby': this.nearby = m.list || []; this.emit('peers'); break;
      case 'paired': {
        var np = m.peer; var first = !this.peers.has(np.id);
        this.peers.set(np.id, np); this._remember(np); this._claim(np.id, true);
        if (first && this._favNext > Date.now()) { this.favs.add(np.id); jset('hopo.favs', Array.from(this.favs)); this._favNext = 0; }
        this.pairCode = null;
        this.emit('paired', np); this.emit('peers');
        break;
      }
      case 'unpaired': this.peers.delete(m.id); this._claim(m.id, false); this.favs.delete(m.id); jset('hopo.favs', Array.from(this.favs)); this.emit('peers'); break;
      case 'pair-code': this.pairCode = { code: m.code, exp: Date.now() + m.ttl }; this.emit('paircode', this.pairCode); break;
      case 'pair-fail': this.emit('pairfail', m.reason); break;
      case 'pair-request': this.pairReq.push(m.from); this.emit('pairreq', m.from); break;
      case 'pair-denied': this.emit('pairdenied', m.id); break;
      case 'relay': this._onRelay(m.from, m.data); break;
      case 'relay-fail': this._onRelayFail(m.to); break;
      case 'room': this._roomUpdate(m.room); break;
      case 'room-joined': this._roomUpdate(m.room); this.emit('roomjoined', m.room.id); break;
      case 'room-left': this.rooms.delete(m.rid); this._dropOffers(m.rid); this.emit('rooms'); break;
      case 'room-closed': this.rooms.delete(m.rid); this._dropOffers(m.rid); this.emit('rooms'); this.emit('roomclosed', m.rid); break;
      case 'room-fail': this.emit('roomfail', m.reason, m.rid); break;
      case 'error': if (m.reason === 'auth') this.emit('conn', false, 'auth'); break;
      case 'hub': { // this local server is not the network's hub: follow it (loop-guarded)
        var now = Date.now(); this._hops = this._hops.filter(function (x) { return now - x < 20000; });
        if (typeof m.url === 'string' && /^wss?:\/\/[\w.:\[\]-]+\/ws$/.test(m.url) && this._hops.length < 6) { this._hops.push(now); this._hubUrl = m.url; this._redirOk = true; }
        break;
      }
      default:
    }
  };
  P._remember = function (p) { this.known[p.id] = { name: p.name, kind: p.kind }; jset('hopo.known', this.known); };

  /* ----- peers ----- */
  P.isFav = function (id) { return this.favs.has(id); };
  P.setFav = function (id, on) { if (on) this.favs.add(id); else this.favs.delete(id); jset('hopo.favs', Array.from(this.favs)); this.emit('peers'); };
  P.peerInfo = function (id) {
    var p = this.peers.get(id); if (p) return p;
    var n = this.nearby.filter(function (x) { return x.id === id; })[0]; if (n) return Object.assign({ online: true }, n);
    var found = null;
    this.rooms.forEach(function (r) { r.members.forEach(function (mm) { if (mm.id === id) found = mm; }); });
    if (found) return found;
    var k = this.known[id]; if (k) return { id: id, name: k.name, kind: k.kind, online: false };
    return { id: id, name: 'جهاز', kind: 'web', online: false };
  };
  P.pairedList = function () {
    var self = this, a = Array.from(this.peers.values());
    this.claims.forEach(function (id) { if (!self.peers.has(id) && self.known[id]) a.push({ id: id, name: self.known[id].name, kind: self.known[id].kind, online: false }); });
    a.sort(function (x, y) { return (self.isFav(y.id) - self.isFav(x.id)) || ((y.online ? 1 : 0) - (x.online ? 1 : 0)) || String(x.name).localeCompare(String(y.name)); });
    return a;
  };
  P.favorites = function () { var self = this; return this.pairedList().filter(function (p) { return self.isFav(p.id); }); };
  P.others = function () { var self = this; return this.pairedList().filter(function (p) { return !self.isFav(p.id); }); };
  P.unpair = function (id) { this.send({ t: 'unpair', id: id }); this._claim(id, false); this.peers.delete(id); this.emit('peers'); };
  P.createPairCode = function () { this.send({ t: 'pair-create' }); };
  P.joinPair = function (code, fav) { this._favNext = fav ? Date.now() + 15000 : 0; return this.send({ t: 'pair-join', code: String(code).replace(/\D/g, '') }); };
  P.requestPair = function (id, fav) { this._favNext = fav ? Date.now() + 120000 : 0; this.send({ t: 'pair-request', to: id }); };
  P.replyPair = function (id, accept) { this.pairReq = this.pairReq.filter(function (x) { return x.id !== id; }); this.send({ t: 'pair-reply', to: id, accept: !!accept }); };
  P.targets = function () { // everyone we can send to right now
    var out = this.pairedList().filter(function (p) { return p.online; });
    var ids = {}; out.forEach(function (p) { ids[p.id] = 1; });
    this.nearby.forEach(function (n) { if (!ids[n.id]) out.push(Object.assign({ online: true, nearby: true }, n)); });
    return out;
  };

  /* ----- transfers ----- */
  function newT(core, tid, dir, peer, kind) {
    return { tid: tid, dir: dir, peer: peer, kind: kind, files: [], total: 0, done: 0, confirmed: 0, state: 'asking', speed: 0, startedAt: 0,
      srcs: [], run: 0, pc: null, dc: null, attempts: 0, ts: Date.now(), cur: null, wq: Promise.resolve(), saved: [], paused: false, ice: [], text: '' };
  }
  P.activeTransfers = function () { return Array.from(this.transfers.values()); };
  P.getT = function (tid) { return this.transfers.get(tid); };

  P.sendFiles = async function (peerId, srcs, opts) {
    opts = opts || {};
    if (!srcs.length) return null;
    var self = this, tid = hex(8);
    var t = newT(this, tid, 'out', peerId, 'files');
    t.state = 'preparing'; this.transfers.set(tid, t); this.emit('transfer', t);
    if (this.settings.compress && opts.compress !== false) {
      var out = []; for (var k = 0; k < srcs.length; k++) out.push(await compressSrc(srcs[k]));
      srcs = out;
    }
    t.srcs = srcs;
    t.files = srcs.map(function (s, i) { return { i: i, name: s.name, size: s.z ? s.origSize : s.size, z: s.z ? s.size : 0, type: s.type, path: s.path }; });
    t.total = t.files.reduce(function (a, f) { return a + (f.z || f.size); }, 0);
    t.present = !!opts.present; t.pull = !!opts.pull; t.ref = opts.ref || '';
    t.state = 'asking';
    var ok = this.relay(peerId, { k: 'req', tid: tid, kind: 'files', total: t.total, present: t.present, pull: t.pull, ref: t.ref,
      files: t.files.map(function (f) { return { n: f.name, s: f.size, z: f.z || 0, t: f.type, p: f.path }; }) });
    if (!ok) { this._end(t, 'failed', 'offline'); return t; }
    t.timer = setTimeout(function () { if (t.state === 'asking') { self.relay(peerId, { k: 'bye', tid: tid }); self._end(t, 'expired'); } }, REQ_WAIT);
    this.emit('transfer', t);
    return t;
  };
  P.sendText = function (peerId, text) {
    var self = this, tid = hex(8);
    text = String(text || '').slice(0, 1000000);
    if (!text) return null;
    var t = newT(this, tid, 'out', peerId, 'text'); t.text = text; t.total = text.length; t.state = 'asking';
    t.files = [{ i: 0, name: 'نص', size: text.length, type: 'text/plain', path: '' }];
    this.transfers.set(tid, t);
    if (!this.relay(peerId, { k: 'req', tid: tid, kind: 'text', total: text.length, files: [] })) { this._end(t, 'failed', 'offline'); return t; }
    t.timer = setTimeout(function () { if (t.state === 'asking') { self.relay(peerId, { k: 'bye', tid: tid }); self._end(t, 'expired'); } }, REQ_WAIT);
    this.emit('transfer', t);
    return t;
  };

  P._onRelay = function (from, d) {
    if (!d || typeof d.k !== 'string') return;
    switch (d.k) {
      case 'req': this._onReq(from, d); break;
      case 'res': this._onRes(from, d); break;
      case 'sdp': this._onSdp(from, d); break;
      case 'ice': this._onIce(from, d); break;
      case 'tun': this._onTun(from, d); break;
      case 'bye': { var t = this.transfers.get(d.tid); if (t && t.peer === from) this._end(t, 'canceled', 'remote'); break; }
      case 'lib?': this._onLibReq(from); break;
      case 'lib': this.emit('lib', from, d); break;
      case 'pull': this._onPull(from, d); break;
      case 'rget': this._onRoomGet(from, d); break;
      default:
    }
  };
  P._onRelayFail = function (to) {
    var self = this;
    this.transfers.forEach(function (t) { if (t.peer === to && (t.state === 'asking' || t.state === 'connecting' && !t.dc)) { self._end(t, 'failed', 'offline'); } });
  };

  P._onReq = function (from, d) {
    var self = this;
    var tid = String(d.tid || '').slice(0, 32);
    if (!/^[a-f0-9]{8,32}$/.test(tid) || this.transfers.has(tid)) return;
    var pend = 0; this.pending.forEach(function (x) { if (x.peer === from) pend++; });
    if (pend >= 5) { this.relay(from, { k: 'res', tid: tid, ok: false, why: 'busy' }); return; }
    var t = newT(this, tid, 'in', from, d.kind === 'text' ? 'text' : 'files');
    if (t.kind === 'files') {
      var fl = Array.isArray(d.files) ? d.files.slice(0, 5000) : [];
      if (!fl.length) return;
      t.files = fl.map(function (f, i) { return { i: i, name: cleanName(f.n), size: Math.max(0, Math.min(1e13, Number(f.s) || 0)), type: String(f.t || '').slice(0, 100), path: cleanPath(f.p), z: Math.max(0, Math.min(1e13, Number(f.z) || 0)) }; });
      t.total = t.files.reduce(function (a, f) { return a + (f.z || f.size); }, 0);
    } else { t.total = Math.max(0, Math.min(1000000, Number(d.total) || 0)); t.files = [{ i: 0, name: 'نص', size: t.total, type: 'text/plain', path: '' }]; }
    t.present = !!d.present; t.pull = !!d.pull; t.ref = String(d.ref || '').slice(0, 40);
    this.transfers.set(tid, t);
    var pk = from + ':' + t.ref, isPull = t.pull && t.ref && this.pulls.has(pk);
    var auto = isPull || this.isFav(from) || this.settings.recvMode === 'auto';
    if (isPull) this.pulls.delete(pk);
    t.auto = auto; t.viaFav = this.isFav(from);
    if (auto) { this.accept(tid); this.emit('transfer', t); return; }
    this.pending.push(t);
    t.timer = setTimeout(function () { if (t.state === 'asking') self.reject(tid, 'expired'); }, ASK_WAIT);
    t.deadline = Date.now() + ASK_WAIT;
    this.emit('incoming', t); this.emit('transfer', t);
  };
  P.accept = function (tid, opts) {
    var self = this, t = this.transfers.get(tid);
    if (!t || t.dir !== 'in' || t.state !== 'asking') return;
    clearTimeout(t.timer);
    if (opts && opts.fav) this.setFav(t.peer, true);
    this.pending = this.pending.filter(function (x) { return x !== t; });
    t.state = 'connecting'; t.startedAt = Date.now();
    this.relay(t.peer, { k: 'res', tid: tid, ok: true });
    t.timer = setTimeout(function () { if (t.state === 'connecting' && !t.dc) self._end(t, 'failed', 'noroute'); }, 60000);
    this.emit('transfer', t);
  };
  P.reject = function (tid, why) {
    var t = this.transfers.get(tid); if (!t || t.state !== 'asking') return;
    this.pending = this.pending.filter(function (x) { return x !== t; });
    this.relay(t.peer, { k: 'res', tid: tid, ok: false, why: why || 'no' });
    this._end(t, why === 'expired' ? 'expired' : 'rejected', 'local');
  };
  P._onRes = function (from, d) {
    var t = this.transfers.get(d.tid); if (!t || t.dir !== 'out' || t.peer !== from || t.state !== 'asking') return;
    clearTimeout(t.timer);
    if (!d.ok) return this._end(t, d.why === 'expired' ? 'expired' : 'rejected', 'remote');
    t.state = 'connecting'; t.startedAt = Date.now();
    this.emit('transfer', t);
    this._connectOut(t);
  };

  /* WebRTC */
  P._newPC = function (t) {
    var self = this;
    if (t.pc) { try { t.pc.onconnectionstatechange = null; t.pc.close(); } catch (e) { /* ignore */ } }
    t.dc = null;
    var pc = new RTCPeerConnection({ iceServers: this.ice }); t.pc = pc; t.ice = []; t.remoteSet = false;
    pc.onicecandidate = function (e) { if (e.candidate && t.pc === pc) self.relay(t.peer, { k: 'ice', tid: t.tid, c: e.candidate }); };
    pc.onconnectionstatechange = function () {
      if (t.pc !== pc) return;
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') self._lost(t, pc);
      else if (pc.connectionState === 'disconnected') setTimeout(function () { if (t.pc === pc && pc.connectionState === 'disconnected') self._lost(t, pc); }, 8000);
    };
    return pc;
  };
  /* Tunnel (local hub): the hub pipes this transfer's channel between the two devices over plain WebSockets */
  function TunDC(url) {
    var self = this; this.readyState = 'connecting'; this.bufferedAmountLowThreshold = 0; this.binaryType = 'arraybuffer';
    var ws = this.ws = new WebSocket(url); ws.binaryType = 'arraybuffer';
    ws.onmessage = function (e) {
      if (self.readyState === 'connecting') { if (e.data === '{"t":"_open"}') { self.readyState = 'open'; if (self.onopen) self.onopen(); } return; }
      if (self.onmessage) self.onmessage({ data: e.data });
    };
    ws.onclose = function () { var was = self.readyState; self.readyState = 'closed'; if (was !== 'closed' && self.onclose) self.onclose(); };
    ws.onerror = function () { /* close follows */ };
  }
  Object.defineProperty(TunDC.prototype, 'bufferedAmount', { get: function () { return this.ws.bufferedAmount; } });
  TunDC.prototype.send = function (d) { if (this.readyState !== 'open') throw new Error('closed'); this.ws.send(d); };
  TunDC.prototype.close = function () { var was = this.readyState; this.readyState = 'closed'; try { this.ws.close(); } catch (e) { /* ignore */ } if (was !== 'closed' && this.onclose) { var f = this.onclose; this.onclose = null; setTimeout(f, 0); } };
  P._tunUrl = function (t, side) {
    var u = this.curUrl().replace(/\/ws$/, '/tun');
    return u + '?tid=' + t.tid + '&side=' + side + '&id=' + this.id + '&token=' + encodeURIComponent(this.token) + '&peer=' + t.peer;
  };
  P._newTun = function (t, side) {
    if (t.pc) { try { t.pc.onconnectionstatechange = null; t.pc.close(); } catch (e) { /* ignore */ } }
    t.dc = null;
    var dc = new TunDC(this._tunUrl(t, side));
    var pc = { tun: true, sctp: { maxMessageSize: 65536 }, close: function () { dc.onclose = null; dc.close(); } };
    t.pc = pc;
    this._bindDC(t, dc);
    return pc;
  };
  P._onTun = function (from, d) {
    var t = this.transfers.get(d.tid); if (!t || t.peer !== from || t.dead || t.dir !== 'in' || t.state === 'asking') return;
    this._newTun(t, 'in');
  };
  P._connectOut = async function (t) {
    var self = this;
    if (this.tun) {
      var tp = this._newTun(t, 'out');
      this.relay(t.peer, { k: 'tun', tid: t.tid });
      clearTimeout(t.cto);
      t.cto = setTimeout(function () { if (t.pc === tp && !t.dcOpen && !t.dead) self._lost(t, tp); }, 25000);
      return;
    }
    try {
      var pc = this._newPC(t);
      var dc = pc.createDataChannel('hopo', { ordered: true });
      this._bindDC(t, dc);
      var off = await pc.createOffer(); await pc.setLocalDescription(off);
      this.relay(t.peer, { k: 'sdp', tid: t.tid, type: 'offer', sdp: pc.localDescription.sdp });
      clearTimeout(t.cto);
      t.cto = setTimeout(function () { if (t.pc === pc && !t.dcOpen && !t.dead) self._lost(t, pc); }, 25000);
    } catch (e) { this._end(t, 'failed', 'rtc'); }
  };
  P._onSdp = async function (from, d) {
    var t = this.transfers.get(d.tid); if (!t || t.peer !== from || t.dead) return;
    try {
      if (d.type === 'offer' && t.dir === 'in') {
        if (t.state === 'asking') return; // not accepted yet
        var self = this, pc = this._newPC(t);
        pc.ondatachannel = function (e) { self._bindDC(t, e.channel); };
        await pc.setRemoteDescription({ type: 'offer', sdp: String(d.sdp) });
        t.remoteSet = true; this._flushIce(t);
        var ans = await pc.createAnswer(); await pc.setLocalDescription(ans);
        this.relay(from, { k: 'sdp', tid: t.tid, type: 'answer', sdp: pc.localDescription.sdp });
      } else if (d.type === 'answer' && t.dir === 'out' && t.pc) {
        await t.pc.setRemoteDescription({ type: 'answer', sdp: String(d.sdp) });
        t.remoteSet = true; this._flushIce(t);
      }
    } catch (e) { if (t.dir === 'in') this._end(t, 'failed', 'rtc'); }
  };
  P._onIce = function (from, d) {
    var t = this.transfers.get(d.tid); if (!t || t.peer !== from || !d.c) return;
    if (!t.pc || !t.remoteSet) { t.ice.push(d.c); return; }
    t.pc.addIceCandidate(d.c).catch(function () { /* stale candidate */ });
  };
  P._flushIce = function (t) {
    var list = t.ice; t.ice = [];
    list.forEach(function (c) { t.pc.addIceCandidate(c).catch(function () { /* ignore */ }); });
  };
  P._lost = function (t, pc) { // connection dropped: the sender retries and resumes from the receiver's offset
    var self = this;
    if (t.dead || t.pc !== pc || t.state === 'done') return;
    t.dcOpen = false; t.run++;
    if (t.dir === 'out') {
      if (t.attempts >= 6) return this._end(t, 'failed', t.sentAny ? 'lost' : 'noroute');
      t.attempts++; t.state = 'reconnecting'; this.emit('transfer', t);
      var delay = [800, 2000, 4000, 8000, 15000, 30000][t.attempts - 1] || 30000;
      clearTimeout(t.rto);
      t.rto = setTimeout(function () { if (!t.dead) { t.state = 'connecting'; self.emit('transfer', t); self._connectOut(t); } }, delay);
    } else {
      t.state = 'reconnecting'; this.emit('transfer', t);
      clearTimeout(t.rto);
      t.rto = setTimeout(function () { if (!t.dead && t.state === 'reconnecting') self._end(t, 'failed', 'lost'); }, 120000);
    }
  };
  P._resumeAll = function () { /* after a signaling reconnect the sender simply retries on its own timers */ };

  P._bindDC = function (t, dc) {
    var self = this;
    t.dc = dc; dc.binaryType = 'arraybuffer'; dc.bufferedAmountLowThreshold = bufHigh() / 2;
    dc.onopen = async function () {
      if (t.dc !== dc) return;
      t.dcOpen = true; clearTimeout(t.cto); clearTimeout(t.rto); clearTimeout(t.timer);
      if (t.state === 'reconnecting' || t.state === 'connecting') t.state = t.paused ? 'paused' : 'active';
      if (!t.startedAt) t.startedAt = Date.now();
      self.emit('transfer', t);
      if (t.dir === 'in') {
        await t.wq.catch(function () { /* surfaced elsewhere */ });
        if (t.dc !== dc) return;
        var ri = null;
        if (t.cur && t.cur.w && t.cur.off > 0) { // a gzip stream cannot resume mid-way: restart this file
          var old = t.cur; t.cur = null; t.done = Math.max(0, t.done - old.off);
          try { await old.w.abort(); } catch (e) { /* ignore */ }
          try { await old.saver.abort(); } catch (e) { /* ignore */ }
          ri = old.i;
        }
        dc.send(JSON.stringify({ t: 'go', i: ri != null ? ri : (t.cur ? t.cur.i : t.saved.length), off: t.cur ? t.cur.off : 0 }));
        self._startAck(t);
      }
    };
    dc.onclose = function () { if (t.dc === dc && t.pc) self._lost(t, t.pc); };
    dc.onerror = function () { /* close follows */ };
    dc.onmessage = function (e) { if (t.dc === dc) self._onDC(t, e.data); };
  };
  P._startAck = function (t) {
    var self = this; clearInterval(t.ack);
    t.ack = setInterval(function () {
      if (t.dead || !t.dc || t.dc.readyState !== 'open') return;
      t.dc.send(JSON.stringify({ t: 'p', n: t.done })); self._speed(t, t.done); self.emit('progress', t);
    }, 300);
  };
  P._speed = function (t, n) {
    var now = Date.now(); t._s = t._s || { n: n, at: now, v: 0 };
    var dt = (now - t._s.at) / 1000;
    if (dt >= 0.5) { var v = (n - t._s.n) / dt; t.speed = t._s.v ? t._s.v * 0.6 + v * 0.4 : v; t._s = { n: n, at: now, v: t.speed }; }
  };

  P._onDC = function (t, data) {
    if (t.dir === 'out') return this._outMsg(t, data);
    return this._inMsg(t, data);
  };

  /* sender side */
  P._outMsg = function (t, data) {
    if (typeof data !== 'string') return;
    var m; try { m = JSON.parse(data); } catch (e) { return; }
    if (m.t === 'go') {
      if (t.kind === 'text') { t.dc.send(JSON.stringify({ t: 'txt', text: t.text })); return; }
      this._runSend(t, Math.max(0, m.i | 0), Math.max(0, Number(m.off) || 0));
    } else if (m.t === 'p') {
      t.done = Math.max(t.done, Number(m.n) || 0); this._speed(t, t.done); this.emit('progress', t);
    } else if (m.t === 'fin') {
      t.done = t.total; this._end(t, 'done');
    } else if (m.t === 'x') {
      this._end(t, 'canceled', 'remote');
    }
  };
  P._waitDrain = function (dc, t) {
    return new Promise(function (res) {
      if (dc.bufferedAmount <= bufHigh()) return res();
      var iv = setInterval(function () { if (dc.readyState !== 'open' || dc.bufferedAmount <= bufHigh() / 2 || t.dead) { clearInterval(iv); res(); } }, 15);
      dc.onbufferedamountlow = function () { if (dc.bufferedAmount <= bufHigh() / 2) { clearInterval(iv); res(); } };
    });
  };
  P._runSend = async function (t, i0, off0) {
    var run = ++t.run, dc = t.dc;
    var chunk = CH_MIN;
    try { chunk = Math.max(CH_MIN, Math.min(CH_MAX, (t.pc && t.pc.sctp && t.pc.sctp.maxMessageSize) || CH_MIN)); } catch (e) { /* default */ }
    t.sentAny = true;
    try {
      for (var i = i0; i < t.files.length; i++) {
        var f = t.files[i], src = t.srcs[i], wire = f.z || f.size, off = i === i0 ? off0 : 0;
        if (off > wire || (f.z && i !== i0)) off = 0;
        dc.send(JSON.stringify({ t: 'f', i: i, name: f.name, size: f.size, z: f.z || 0, path: f.path, type: f.type, off: off }));
        while (off < wire) {
          if (t.run !== run || t.dead || dc.readyState !== 'open') return;
          while (t.paused && t.run === run && !t.dead) await sleep(120);
          await this._waitDrain(dc, t);
          if (t.run !== run || t.dead || dc.readyState !== 'open') return;
          var end = Math.min(off + chunk, wire);
          var buf = await src.slice(off, end);
          if (t.run !== run || t.dead || dc.readyState !== 'open') return;
          dc.send(buf); off = end;
        }
        dc.send(JSON.stringify({ t: 'e', i: i }));
      }
      dc.send(JSON.stringify({ t: 'done' }));
    } catch (e) {
      if (t.run === run && !t.dead) { if (dc.readyState === 'open') { try { dc.send(JSON.stringify({ t: 'x' })); } catch (x) { /* ignore */ } } this._end(t, 'failed', 'read'); }
    }
  };
  P.pause = function (tid, on) {
    var t = this.transfers.get(tid); if (!t || t.dir !== 'out') return;
    t.paused = !!on; if (t.state === 'active' || t.state === 'paused') t.state = on ? 'paused' : 'active';
    this.emit('transfer', t);
  };
  P.cancel = function (tid) {
    var t = this.transfers.get(tid); if (!t || t.dead) return;
    if (t.state === 'asking' && t.dir === 'in') return this.reject(tid);
    try { if (t.dc && t.dc.readyState === 'open') t.dc.send(JSON.stringify({ t: 'x' })); } catch (e) { /* ignore */ }
    this.relay(t.peer, { k: 'bye', tid: tid });
    this._end(t, 'canceled', 'local');
  };

  /* receiver side */
  P._inMsg = function (t, data) {
    var self = this;
    if (typeof data === 'string') {
      var m; try { m = JSON.parse(data); } catch (e) { return; }
      if (m.t === 'f') {
        t.wq = t.wq.then(async function () {
          if (t.dead) return;
          var idx = m.i | 0, f = t.files[idx];
          if (!f) throw new Error('index');
          if (t.cur && t.cur.i === idx) { // resuming the same file
            if ((Number(m.off) || 0) !== t.cur.off) throw new Error('offset');
            return;
          }
          if ((Number(m.off) || 0) !== 0) throw new Error('offset');
          var key = t.tid + '_' + idx;
          var saver = await makeSaver(f.name, f.type, (t.folder ? t.folder + '/' : '') + f.path, key);
          t.cur = { i: idx, off: 0, saver: saver, key: key };
          if (f.z) {
            var ds = new DecompressionStream('gzip'); t.cur.w = ds.writable.getWriter();
            t.cur.rd = (async function () { var r = ds.readable.getReader(); for (;;) { var x = await r.read(); if (x.done) break; await saver.write(x.value); } })();
            t.cur.rd.catch(function () { /* surfaced at close */ });
          }
        }).catch(function () { self._failIn(t); });
      } else if (m.t === 'e') {
        t.wq = t.wq.then(async function () {
          if (t.dead || !t.cur || t.cur.i !== (m.i | 0)) return;
          var cur = t.cur, f = t.files[cur.i];
          if (cur.off !== (f.z || f.size)) throw new Error('size');
          if (cur.w) { await cur.w.close(); await cur.rd; }
          var r = await cur.saver.close();
          var entry = { id: hex(8), name: f.name, size: f.size, type: f.type, path: f.path, ts: Date.now(), from: t.peer, fromName: self.peerInfo(t.peer).name, store: r.store, uri: r.uri || '', key: r.key || '', kind: kindOfMime(f.type, f.name) };
          if (r.store === 'mem') memLib[entry.id] = r.blob;
          t.saved.push(entry); t.cur = null;
          self._libAdd(entry);
        }).catch(function () { self._failIn(t); });
      } else if (m.t === 'done') {
        t.wq = t.wq.then(function () { if (!t.dead) self._finishIn(t); });
      } else if (m.t === 'txt') {
        t.text = String(m.text || '').slice(0, 1000000); t.done = t.total;
        self.emit('text', { from: t.peer, text: t.text, viaFav: t.viaFav });
        try { t.dc.send(JSON.stringify({ t: 'fin' })); } catch (e) { /* ignore */ }
        self._end(t, 'done');
      } else if (m.t === 'x') { self._end(t, 'canceled', 'remote'); }
      return;
    }
    // binary chunk
    var len = data.byteLength;
    t.wq = t.wq.then(async function () {
      if (t.dead || !t.cur) return;
      if (t.cur.w) await t.cur.w.write(data); else await t.cur.saver.write(data);
      t.cur.off += len; t.done += len;
    }).catch(function () { self._failIn(t); });
  };
  P._finishIn = function (t) {
    try { t.dc.send(JSON.stringify({ t: 'fin' })); } catch (e) { /* ignore */ }
    t.done = t.total;
    this._end(t, 'done');
    this.emit('received', t);
  };
  P._failIn = function (t) {
    if (t.dead) return;
    try { if (t.dc && t.dc.readyState === 'open') t.dc.send(JSON.stringify({ t: 'x' })); } catch (e) { /* ignore */ }
    this.relay(t.peer, { k: 'bye', tid: t.tid });
    this._end(t, 'failed', 'save');
  };

  P._end = function (t, state, why) {
    if (t.dead) return;
    t.dead = true; t.state = state; t.why = why || ''; t.endedAt = Date.now();
    var self = this;
    clearTimeout(t.timer); clearTimeout(t.cto); clearTimeout(t.rto); clearInterval(t.ack);
    this.pending = this.pending.filter(function (x) { return x !== t; });
    if (state !== 'done' && t.dir === 'in') { // discard partial data
      if (t.cur && t.cur.saver) { Promise.resolve(t.cur.saver.abort()).catch(function () { /* ignore */ }); t.cur = null; }
      t.saved.forEach(function (e) { self.removeLib(e.id, true); });
      t.saved = [];
    }
    var pc = t.pc, dc = t.dc;
    setTimeout(function () { try { if (dc) { dc.onclose = null; dc.close(); } } catch (e) { /* ignore */ } try { if (pc) { pc.onconnectionstatechange = null; pc.close(); } } catch (e2) { /* ignore */ } }, state === 'done' ? 600 : 0);
    t.srcs.forEach(function (s) { if (state !== 'done' || !t.keepSrc) { try { s.release(); } catch (e) { /* ignore */ } } });
    if (t.offerId) this._offerSent(t, state);
    var pi = this.peerInfo(t.peer);
    var h = { tid: t.tid, dir: t.dir, peer: t.peer, peerName: pi.name, kind: t.kind, name: t.kind === 'text' ? 'نص' : (t.files.length === 1 ? t.files[0].name : t.files.length + ' ملفات'), count: t.files.length, size: t.total, state: state, ts: Date.now() };
    this.history.unshift(h); this.history = this.history.slice(0, 100); jset('hopo.history', this.history);
    this.emit('transfer', t); this.emit('history');
    setTimeout(function () { self.transfers.delete(t.tid); self.emit('transfer', t); }, 4000);
  };

  /* ----- library of received files ----- */
  P._libAdd = function (e) {
    this.library.unshift(e); this.library = this.library.slice(0, 500); this._libSave(); this.emit('library');
  };
  P._libSave = function () { jset('hopo.lib', this.library.filter(function (x) { return x.store !== 'mem'; })); };
  P.removeLib = async function (id, silent) {
    var e = this.library.filter(function (x) { return x.id === id; })[0]; if (!e) return;
    this.library = this.library.filter(function (x) { return x.id !== id; }); this._libSave();
    try {
      if (e.store === 'opfs') { var root = await navigator.storage.getDirectory(); var dir = await root.getDirectoryHandle('hopo'); await dir.removeEntry(e.key); }
      else if (e.store === 'native' && NB) NB.deleteUri(e.uri);
      else if (e.store === 'mem') delete memLib[e.id];
    } catch (x) { /* already gone */ }
    if (!silent) this.emit('library');
  };
  P.libBlob = async function (e) {
    if (e.store === 'opfs') { var root = await navigator.storage.getDirectory(); var dir = await root.getDirectoryHandle('hopo'); var fh = await dir.getFileHandle(e.key); return fh.getFile(); }
    if (e.store === 'mem') return memLib[e.id] || null;
    return null;
  };
  P.libUrl = async function (e) {
    if (e.store === 'native') return NB.viewUrl(e.uri);
    var b = await this.libBlob(e); if (!b) return '';
    return URL.createObjectURL(b);
  };
  P.libSource = async function (e) { // make a Src out of a library entry to send it again
    if (e.store === 'native') { var nid = NB.openRead(e.uri); if (nid < 0) throw new Error('open'); return srcFromNative({ nid: nid, name: e.name, size: e.size, type: e.type, path: e.path }); }
    var b = await this.libBlob(e); if (!b) throw new Error('gone');
    var s = srcFromBlob(b, e.name, e.type); s.path = e.path || ''; return s;
  };
  P.saveToDevice = async function (e) { // web: hand the file to the browser's download manager
    if (e.store === 'native') { if (NB) NB.openUri(e.uri, e.type || '*/*'); return; }
    var b = await this.libBlob(e); if (!b) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = e.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  };
  P.openLib = function (e) { if (e.store === 'native' && NB) NB.openUri(e.uri, e.type || '*/*'); };
  P.clearHistory = function () { this.history = []; jset('hopo.history', []); this.emit('history'); };

  /* browsing the files stored on another favorite device ("the screen as storage") */
  P.requestLib = function (peerId) { return this.relay(peerId, { k: 'lib?' }); };
  P._onLibReq = function (from) {
    if (!this.isFav(from)) return this.relay(from, { k: 'lib', denied: true, files: [] });
    var files = this.library.slice(0, 300).map(function (e) { return { id: e.id, name: e.name, size: e.size, type: e.type, ts: e.ts }; });
    this.relay(from, { k: 'lib', files: files });
  };
  P.pullFile = function (peerId, id) { this.pulls.set(peerId + ':' + id, Date.now() + 60000); this.relay(peerId, { k: 'pull', id: String(id) }); };
  P._onPull = async function (from, d) {
    if (!this.isFav(from)) return;
    var e = this.library.filter(function (x) { return x.id === d.id; })[0]; if (!e) return;
    try { var s = await this.libSource(e); await this.sendFiles(from, [s], { pull: true, ref: e.id, compress: false }); } catch (x) { /* file gone */ }
  };

  /* ----- rooms ----- */
  P.createRoom = function (o) { this.send({ t: 'room-create', name: o.name, ttl: o.ttl, pass: o.pass || '' }); };
  P.joinRoom = function (rid, pass) { this.send({ t: 'room-join', rid: rid, pass: pass || '' }); };
  P.leaveRoom = function (rid) { this.send({ t: 'room-leave', rid: rid }); };
  P.closeRoom = function (rid) { this.send({ t: 'room-close', rid: rid }); };
  P._roomUpdate = function (r) { this.rooms.set(r.id, r); this.emit('rooms'); };
  P._dropOffers = function (rid) { var self = this; this.roomOffers.forEach(function (v, k) { if (v.rid === rid) { try { v.src.release(); } catch (e) { /* ignore */ } self.roomOffers.delete(k); } }); };
  P.offerToRoom = function (rid, srcs, once) {
    var self = this;
    srcs.forEach(function (s) {
      var id = hex(8);
      self.roomOffers.set(id, { rid: rid, src: s, once: !!once });
      self.send({ t: 'room-offer', rid: rid, offer: { id: id, name: s.name, size: s.size, once: !!once, kind: kindOfMime(s.type, s.name) } });
    });
  };
  P.withdrawOffer = function (rid, id) {
    var o = this.roomOffers.get(id); if (o) { try { o.src.release(); } catch (e) { /* ignore */ } this.roomOffers.delete(id); }
    this.send({ t: 'room-offer', rid: rid, del: true, offer: { id: id } });
  };
  P.downloadOffer = function (rid, offer) {
    this.pulls.set(offer.owner + ':' + offer.id, Date.now() + 60000);
    this.relay(offer.owner, { k: 'rget', rid: rid, id: offer.id });
  };
  P._onRoomGet = async function (from, d) {
    var o = this.roomOffers.get(String(d.id)); if (!o) return;
    var r = this.rooms.get(o.rid);
    if (!r || !r.members.some(function (m) { return m.id === from; })) return;
    var s = o.src;
    var t = await this.sendFiles(from, [{ name: s.name, size: s.size, type: s.type, path: '', slice: s.slice, release: function () {} }], { pull: true, ref: String(d.id), compress: false });
    if (t) { t.offerId = String(d.id); t.offerRid = o.rid; t.keepSrc = true; }
  };
  P._offerSent = function (t, state) {
    var o = this.roomOffers.get(t.offerId);
    if (state === 'done' && o && o.once) this.withdrawOffer(t.offerRid, t.offerId);
  };

  /* ----- native pickers glue ----- */
  P.toSources = function (list) { return (list || []).map(function (d) { return srcFromNative(d); }); };

  H.Core = Core;
})();
