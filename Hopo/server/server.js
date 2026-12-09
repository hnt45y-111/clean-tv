'use strict';
/*
 * Hopo signaling server.
 * Jobs: pairing (code / QR / nearby), presence, relaying WebRTC signaling and transfer
 * requests between allowed devices, and temporary rooms.
 * Files NEVER pass through this server: they travel peer to peer (WebRTC data channels).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = parseInt(process.env.PORT || '8080', 10);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const WEB_DIR = process.env.WEB_DIR || path.join(__dirname, '..', 'web');
const TRUST_PROXY = process.env.TRUST_PROXY !== '0';
const PAIR_TTL_MS = 5 * 60 * 1000;
const MAX_MSG = 96 * 1024;
const MAX_ROOM_MEMBERS = 50;
const MAX_ROOMS_PER_DEVICE = 5;
const MAX_PAIRS = 200;
const TUNNEL = process.env.TUNNEL === '1'; // pipe transfers through this server instead of WebRTC (LAN hubs)
const TUN_MAX = 1024 * 1024;

/* ---------- ICE servers handed to clients ---------- */
function iceServers() {
  const list = [];
  const stun = (process.env.STUN_URLS || 'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302')
    .split(',').map(s => s.trim()).filter(Boolean);
  if (stun.length) list.push({ urls: stun });
  const turn = (process.env.TURN_URLS || '').split(',').map(s => s.trim()).filter(Boolean);
  if (turn.length) {
    if (process.env.TURN_SECRET) { // coturn "use-auth-secret": short-lived credentials
      const user = String(Math.floor(Date.now() / 1000) + 12 * 3600) + ':hopo';
      const cred = crypto.createHmac('sha1', process.env.TURN_SECRET).update(user).digest('base64');
      list.push({ urls: turn, username: user, credential: cred });
    } else if (process.env.TURN_USER) {
      list.push({ urls: turn, username: process.env.TURN_USER, credential: process.env.TURN_PASS || '' });
    }
  }
  return list;
}

/* ---------- persistent state: devices and their pairs ---------- */
const STATE_FILE = path.join(DATA_DIR, 'state.json');
let state = { devices: {} }; // id -> { th: tokenHash, name, kind, pairs: [ids], seen }
try { state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); if (!state.devices) state.devices = {}; } catch (e) { /* first run */ }
let saveTimer = null;
function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = STATE_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(state));
      fs.renameSync(tmp, STATE_FILE);
    } catch (e) { console.error('save failed', e.message); }
  }, 400);
}
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');

/* ---------- runtime ---------- */
const online = new Map();    // id -> { ws, ip, group, rooms:Set, fails:number, failAt:number, bucket }
const pairCodes = new Map(); // code -> { id, exp }
const rooms = new Map();     // rid -> { id, owner, exp, salt, passHash, name, members:Set, offers:Map }

const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const KINDS = ['phone', 'tv', 'web', 'pc'];
const isId = s => typeof s === 'string' && /^[a-f0-9]{16,40}$/.test(s);

function groupOf(ip) {
  ip = String(ip || '').replace(/^::ffff:/, '');
  if (!ip) return 'x';
  if (ip === '::1' || /^127\./.test(ip) || /^10\./.test(ip) || /^192\.168\./.test(ip) || /^169\.254\./.test(ip) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(ip) || /^f[cd][0-9a-f]{2}:/i.test(ip) || /^fe80:/i.test(ip)) return 'lan';
  if (ip.includes(':')) return ip.split(':').slice(0, 4).join(':'); // IPv6 /64
  return ip;
}
function ipOf(req) {
  if (TRUST_PROXY) {
    const x = req.headers['x-forwarded-for'];
    if (x) return String(x).split(',')[0].trim();
  }
  return req.socket.remoteAddress || '';
}

function info(id) {
  const d = state.devices[id];
  if (!d) return null;
  return { id, name: d.name, kind: d.kind, online: online.has(id) };
}
function send(id, msg) {
  const c = online.get(id);
  if (c && c.ws.readyState === 1) { try { c.ws.send(JSON.stringify(msg)); } catch (e) { /* closed */ } }
}
function paired(a, b) {
  const d = state.devices[a];
  return !!d && d.pairs.includes(b);
}
function nearbyOf(id) {
  const me = online.get(id);
  if (!me) return [];
  const out = [];
  for (const [oid, c] of online) {
    if (oid === id || c.group !== me.group || paired(id, oid)) continue;
    out.push({ id: oid, name: state.devices[oid].name, kind: state.devices[oid].kind });
  }
  return out;
}
function pushNearby(group) {
  for (const [id, c] of online) if (c.group === group) send(id, { t: 'nearby', list: nearbyOf(id) });
}
function shareRoom(a, b) {
  const ca = online.get(a), cb = online.get(b);
  if (!ca || !cb) return false;
  for (const r of ca.rooms) if (cb.rooms.has(r)) return true;
  return false;
}
function allowed(a, b) {
  const ca = online.get(a), cb = online.get(b);
  if (!ca || !cb) return false;
  return paired(a, b) || ca.group === cb.group || shareRoom(a, b);
}
function link(a, b) {
  const da = state.devices[a], db = state.devices[b];
  if (!da || !db || a === b) return false;
  if (!da.pairs.includes(b)) da.pairs.push(b);
  if (!db.pairs.includes(a)) db.pairs.push(a);
  saveSoon();
  send(a, { t: 'paired', peer: info(b) });
  send(b, { t: 'paired', peer: info(a) });
  const ca = online.get(a);
  if (ca) pushNearby(ca.group);
  return true;
}
function unlink(a, b) {
  const da = state.devices[a], db = state.devices[b];
  if (da) { da.pairs = da.pairs.filter(x => x !== b); da.claims = (da.claims || []).filter(x => x !== b); }
  if (db) { db.pairs = db.pairs.filter(x => x !== a); db.claims = (db.claims || []).filter(x => x !== a); }
  saveSoon();
  send(a, { t: 'unpaired', id: b });
  send(b, { t: 'unpaired', id: a });
  const ca = online.get(a);
  if (ca) pushNearby(ca.group);
}
function presence(id, extra) {
  const d = state.devices[id];
  if (!d) return;
  for (const p of d.pairs) send(p, Object.assign({ t: 'presence', peer: info(id) }, extra || {}));
}

/* ---------- rooms ---------- */
function roomPublic(r) {
  return {
    id: r.id, name: r.name, exp: r.exp, owner: r.owner, locked: !!r.passHash,
    members: [...r.members].map(id => info(id)).filter(Boolean),
    offers: [...r.offers.values()]
  };
}
function roomBroadcast(r, msg) { for (const m of r.members) send(m, msg); }
function leaveRoom(id, rid, silent) {
  const r = rooms.get(rid);
  const c = online.get(id);
  if (c) c.rooms.delete(rid);
  if (!r) return;
  r.members.delete(id);
  for (const [oid, o] of r.offers) if (o.owner === id) r.offers.delete(oid);
  if (!silent) send(id, { t: 'room-left', rid });
  roomBroadcast(r, { t: 'room', room: roomPublic(r) });
}
function closeRoom(rid) {
  const r = rooms.get(rid);
  if (!r) return;
  rooms.delete(rid);
  for (const m of r.members) {
    const c = online.get(m);
    if (c) c.rooms.delete(rid);
    send(m, { t: 'room-closed', rid });
  }
}
setInterval(() => {
  const now = Date.now();
  for (const [rid, r] of rooms) if (r.exp <= now) closeRoom(rid);
  for (const [code, p] of pairCodes) if (p.exp <= now) pairCodes.delete(code);
}, 15000).unref();

/* ---------- message handling ---------- */
function handle(id, c, m) {
  switch (m.t) {
    case 'rename': {
      const name = clean(m.name, 40);
      if (!name) return;
      state.devices[id].name = name; saveSoon();
      presence(id);
      pushNearby(c.group);
      for (const rid of c.rooms) { const r = rooms.get(rid); if (r) roomBroadcast(r, { t: 'room', room: roomPublic(r) }); }
      return;
    }
    case 'pair-create': {
      for (const [code, p] of pairCodes) if (p.id === id) pairCodes.delete(code);
      let code;
      do { code = String(crypto.randomInt(0, 1000000)).padStart(6, '0'); } while (pairCodes.has(code));
      pairCodes.set(code, { id, exp: Date.now() + PAIR_TTL_MS });
      return send(id, { t: 'pair-code', code, ttl: PAIR_TTL_MS });
    }
    case 'pair-join': {
      const now = Date.now();
      if (now - c.failAt > 60000) c.fails = 0;
      if (c.fails >= 6) return send(id, { t: 'pair-fail', reason: 'many' });
      const code = clean(m.code, 8).replace(/\s/g, '');
      const p = pairCodes.get(code);
      if (!p || p.exp <= now || !online.has(p.id)) { c.fails++; c.failAt = now; return send(id, { t: 'pair-fail', reason: 'bad' }); }
      if (p.id === id) return send(id, { t: 'pair-fail', reason: 'self' });
      if (state.devices[id].pairs.length >= MAX_PAIRS || state.devices[p.id].pairs.length >= MAX_PAIRS) return send(id, { t: 'pair-fail', reason: 'limit' });
      pairCodes.delete(code);
      link(id, p.id);
      return;
    }
    case 'pair-request': { // nearby device: the other side must accept
      const to = m.to;
      if (!isId(to) || !online.has(to) || online.get(to).group !== c.group || paired(id, to)) return send(id, { t: 'pair-fail', reason: 'bad' });
      return send(to, { t: 'pair-request', from: info(id) });
    }
    case 'pair-reply': {
      const to = m.to;
      if (!isId(to) || !online.has(to) || online.get(to).group !== c.group) return;
      if (m.accept) link(id, to); else send(to, { t: 'pair-denied', id });
      return;
    }
    case 'unpair': {
      if (isId(m.id)) unlink(id, m.id);
      return;
    }
    case 'relay': {
      if (!isId(m.to) || !m.data || typeof m.data !== 'object') return;
      if (!allowed(id, m.to)) return send(id, { t: 'relay-fail', to: m.to });
      return send(m.to, { t: 'relay', from: id, data: m.data });
    }
    case 'room-create': {
      let mine = 0;
      for (const r of rooms.values()) if (r.owner === id) mine++;
      if (mine >= MAX_ROOMS_PER_DEVICE) return send(id, { t: 'room-fail', reason: 'limit' });
      const ttl = Math.min(1440, Math.max(5, parseInt(m.ttl, 10) || 120));
      const rid = crypto.randomBytes(4).toString('base64url').replace(/[-_]/g, 'x').slice(0, 6);
      const salt = crypto.randomBytes(8).toString('hex');
      const pass = clean(m.pass, 64);
      const r = {
        id: rid, owner: id, exp: Date.now() + ttl * 60000, salt,
        passHash: pass ? sha(salt + pass) : '', name: clean(m.name, 40) || 'غرفة', members: new Set([id]), offers: new Map()
      };
      rooms.set(rid, r); c.rooms.add(rid);
      return send(id, { t: 'room-joined', room: roomPublic(r) });
    }
    case 'room-join': {
      const r = rooms.get(clean(m.rid, 12));
      if (!r || r.exp <= Date.now()) return send(id, { t: 'room-fail', reason: 'none' });
      if (r.passHash && sha(r.salt + clean(m.pass, 64)) !== r.passHash) return send(id, { t: 'room-fail', reason: 'pass', rid: r.id });
      if (!r.members.has(id) && r.members.size >= MAX_ROOM_MEMBERS) return send(id, { t: 'room-fail', reason: 'full' });
      r.members.add(id); c.rooms.add(r.id);
      send(id, { t: 'room-joined', room: roomPublic(r) });
      roomBroadcast(r, { t: 'room', room: roomPublic(r) });
      return;
    }
    case 'room-leave': return leaveRoom(id, clean(m.rid, 12));
    case 'room-close': {
      const r = rooms.get(clean(m.rid, 12));
      if (r && r.owner === id) closeRoom(r.id);
      return;
    }
    case 'room-offer': { // metadata only: the file itself stays on the owner's device
      const r = rooms.get(clean(m.rid, 12));
      if (!r || !r.members.has(id) || !m.offer || typeof m.offer !== 'object') return;
      const o = m.offer;
      const key = clean(o.id, 40);
      if (!key) return;
      if (m.del) { const cur = r.offers.get(key); if (cur && cur.owner === id) r.offers.delete(key); }
      else {
        if (r.offers.size >= 200) return;
        r.offers.set(key, { id: key, owner: id, name: clean(o.name, 200), size: Math.max(0, Number(o.size) || 0), once: !!o.once, kind: clean(o.kind, 80) });
      }
      return roomBroadcast(r, { t: 'room', room: roomPublic(r) });
    }
    default:
  }
}

/* ---------- http (static web app) + websocket ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json'
};
const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (p === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  if (p === '/' || p.startsWith('/r/')) p = '/index.html';
  const file = path.normalize(path.join(WEB_DIR, p));
  if (!file.startsWith(path.normalize(WEB_DIR))) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'content-type': MIME[ext] || 'application/octet-stream',
      'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer'
    });
    res.end(buf);
  });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MSG });
const tss = new WebSocketServer({ noServer: true, maxPayload: TUN_MAX });
server.on('upgrade', (req, socket, head) => {
  let p = '';
  try { p = new URL(req.url, 'http://x').pathname; } catch (e) { /* bad url */ }
  if (p === '/ws') wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  else if (p === '/tun' && TUNNEL) tss.handleUpgrade(req, socket, head, ws => tss.emit('connection', ws, req));
  else socket.destroy();
});

/* ---------- tunnels: one transfer = two sockets (sender + receiver) piped together ---------- */
const tunnels = new Map(); // tid -> { id, peer, side, ws, timer }
tss.on('connection', (ws, req) => {
  let q;
  try { q = new URL(req.url, 'http://x').searchParams; } catch (e) { return ws.close(); }
  const tid = String(q.get('tid') || ''), side = q.get('side'), id = q.get('id'), peer = q.get('peer'), token = String(q.get('token') || '');
  const d = state.devices[id];
  if (!/^[a-f0-9]{8,32}$/.test(tid) || (side !== 'in' && side !== 'out') || !isId(id) || !isId(peer) || !d || d.th !== sha(token) || !allowed(id, peer)) return ws.close(4003, 'denied');
  const w = tunnels.get(tid);
  if (w && w.side !== side && w.id === peer && w.peer === id && w.ws.readyState === 1) {
    tunnels.delete(tid); clearTimeout(w.timer);
    pipe(ws, w.ws); pipe(w.ws, ws);
    ws.send('{"t":"_open"}'); w.ws.send('{"t":"_open"}');
    return;
  }
  if (w) { try { w.ws.close(); } catch (e) { /* ignore */ } clearTimeout(w.timer); }
  const me = { id, peer, side, ws, timer: setTimeout(() => { if (tunnels.get(tid) === me) tunnels.delete(tid); ws.close(); }, 30000) };
  tunnels.set(tid, me);
  ws.on('close', () => { if (tunnels.get(tid) === me) { tunnels.delete(tid); clearTimeout(me.timer); } });
});
function pipe(a, b) {
  a.on('message', (data, bin) => {
    if (b.readyState !== 1) return;
    b.send(data, { binary: bin });
    if (b.bufferedAmount > 4 * 1024 * 1024 && a._socket) { a._socket.pause(); const r = () => { if (b.bufferedAmount < 1024 * 1024 || b.readyState !== 1) a._socket.resume(); else setTimeout(r, 20); }; setTimeout(r, 20); }
  });
  a.on('close', () => { try { b.close(); } catch (e) { /* ignore */ } });
  a.on('error', () => { /* close follows */ });
}
wss.on('connection', (ws, req) => {
  const ip = ipOf(req);
  let id = null;
  let conn = null;
  let alive = true;
  ws.on('pong', () => { alive = true; });
  const hb = setInterval(() => {
    if (!alive) { ws.terminate(); return; }
    alive = false;
    try { ws.ping(); ws.send('{"t":"hb"}'); } catch (e) { /* ignore */ }
  }, 25000);
  const helloTimer = setTimeout(() => { if (!id) ws.close(4001, 'hello'); }, 10000);
  let count = 0, windowAt = Date.now();

  ws.on('message', raw => {
    const now = Date.now();
    if (now - windowAt > 10000) { windowAt = now; count = 0; }
    if (++count > 400) { ws.close(4008, 'rate'); return; }
    let m;
    try { m = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;

    if (!id) {
      if (m.t !== 'hello') return;
      if (!isId(m.id) || typeof m.token !== 'string' || m.token.length < 16 || m.token.length > 128) { ws.close(4002, 'bad'); return; }
      const th = sha(m.token);
      let d = state.devices[m.id];
      if (d && d.th !== th) { ws.send(JSON.stringify({ t: 'error', reason: 'auth' })); ws.close(4003, 'auth'); return; }
      if (!d) d = state.devices[m.id] = { th, name: '', kind: 'web', pairs: [], seen: 0 };
      d.name = clean(m.name, 40) || d.name || 'جهاز';
      d.kind = KINDS.includes(m.kind) ? m.kind : 'web';
      d.seen = Date.now();
      // pairs both sides still remember (e.g. after this hub restarted with empty state)
      d.claims = Array.isArray(m.claims) ? m.claims.filter(isId).slice(0, MAX_PAIRS) : [];
      for (const c of d.claims) {
        const o = state.devices[c];
        if (o && c !== m.id && (o.claims || []).includes(m.id) && !d.pairs.includes(c)) { d.pairs.push(c); if (!o.pairs.includes(m.id)) o.pairs.push(m.id); }
      }
      saveSoon();
      id = m.id;
      clearTimeout(helloTimer);
      const old = online.get(id);
      if (old) { try { old.ws.close(4000, 'replaced'); } catch (e) { /* ignore */ } }
      conn = { ws, ip, group: groupOf(ip), rooms: new Set(), fails: 0, failAt: 0 };
      online.set(id, conn);
      ws.send(JSON.stringify({
        t: 'welcome', id, ice: TUNNEL ? [] : iceServers(), tun: TUNNEL, serverTime: Date.now(),
        peers: d.pairs.map(info).filter(Boolean), nearby: nearbyOf(id)
      }));
      presence(id);
      pushNearby(conn.group);
      return;
    }
    if (online.get(id) !== conn) return; // replaced by a newer connection
    try { handle(id, conn, m); } catch (e) { console.error('handler error', m.t, e.message); }
  });

  ws.on('close', () => {
    clearInterval(hb); clearTimeout(helloTimer);
    if (id && online.get(id) === conn) {
      for (const rid of [...conn.rooms]) leaveRoom(id, rid, true);
      online.delete(id);
      for (const [code, p] of pairCodes) if (p.id === id) pairCodes.delete(code);
      presence(id);
      pushNearby(conn.group);
    }
  });
  ws.on('error', () => { /* handled by close */ });
});

function start(port) {
  return new Promise(resolve => server.listen(port, () => resolve(server.address().port)));
}
if (require.main === module) {
  start(PORT).then(p => console.log('Hopo server on :' + p + '  web=' + WEB_DIR));
  process.on('SIGTERM', () => { try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(state)); } catch (e) { /* ignore */ } process.exit(0); });
}
module.exports = { start, server, wss, state, rooms, pairCodes, online, groupOf };
