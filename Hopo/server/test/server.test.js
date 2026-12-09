'use strict';
process.env.DATA_DIR = require('os').tmpdir() + '/hopo-test-' + process.pid;
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const WebSocket = require('ws');
const srv = require('../server.js');

let port;
test.before(async () => { port = await srv.start(0); });
test.after(() => { srv.wss.close(); srv.server.close(); setTimeout(() => process.exit(0), 50).unref(); });

function dev(name, kind = 'phone') {
  return new Promise(resolve => {
    const id = crypto.randomBytes(8).toString('hex');
    const token = crypto.randomBytes(16).toString('hex');
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const q = []; const waiters = [];
    ws.on('message', raw => {
      const m = JSON.parse(raw);
      const i = waiters.findIndex(w => w.f(m));
      if (i >= 0) waiters.splice(i, 1)[0].r(m); else q.push(m);
    });
    const d = {
      id, token, ws,
      send: m => ws.send(JSON.stringify(m)),
      wait: (f, ms = 2000) => new Promise((res, rej) => {
        const f2 = typeof f === 'string' ? (m => m.t === f) : f;
        const k = q.findIndex(f2);
        if (k >= 0) return res(q.splice(k, 1)[0]);
        const w = { f: f2, r: res };
        waiters.push(w);
        setTimeout(() => { const j = waiters.indexOf(w); if (j >= 0) { waiters.splice(j, 1); rej(new Error('timeout waiting')); } }, ms);
      }),
      none: (f, ms = 250) => new Promise((res, rej) => {
        const f2 = typeof f === 'string' ? (m => m.t === f) : f;
        if (q.some(f2)) return rej(new Error('unexpected message'));
        const w = { f: f2, r: () => rej(new Error('unexpected message')) };
        waiters.push(w);
        setTimeout(() => { const j = waiters.indexOf(w); if (j >= 0) waiters.splice(j, 1); res(); }, ms);
      })
    };
    ws.on('open', () => { d.send({ t: 'hello', id, token, name, kind }); d.wait('welcome').then(() => resolve(d)); });
  });
}

test('pair by code, relay allowed only between linked devices', async () => {
  const a = await dev('A', 'tv'), b = await dev('B', 'phone');
  a.send({ t: 'pair-create' });
  const { code } = await a.wait('pair-code');
  assert.match(code, /^\d{6}$/);
  b.send({ t: 'pair-join', code });
  const pa = await a.wait('paired'), pb = await b.wait('paired');
  assert.strictEqual(pa.peer.id, b.id); assert.strictEqual(pb.peer.id, a.id);
  b.send({ t: 'relay', to: a.id, data: { x: 1 } });
  const r = await a.wait('relay');
  assert.strictEqual(r.from, b.id); assert.strictEqual(r.data.x, 1);
  // a code is single use
  const c = await dev('C');
  c.send({ t: 'pair-join', code });
  assert.strictEqual((await c.wait('pair-fail')).reason, 'bad');
});

test('wrong token is rejected and a bad id is closed', async () => {
  const a = await dev('A2');
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const msgs = [];
  ws.on('message', r => msgs.push(JSON.parse(r)));
  await new Promise(r => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'hello', id: a.id, token: 'x'.repeat(32), name: 'evil', kind: 'web' }));
  await new Promise(r => ws.on('close', r));
  assert.ok(msgs.some(m => m.t === 'error' && m.reason === 'auth'));
});

test('nearby devices on the same network see each other and can pair with consent', async () => {
  const a = await dev('N1'), b = await dev('N2');
  const nb = await b.wait(m => m.t === 'nearby' && m.list.some(x => x.id === a.id));
  assert.ok(nb);
  b.send({ t: 'pair-request', to: a.id });
  const req = await a.wait('pair-request');
  assert.strictEqual(req.from.id, b.id);
  a.send({ t: 'pair-reply', to: b.id, accept: true });
  await b.wait('paired'); await a.wait('paired');
  // relay works for nearby even when unpaired
  const c = await dev('N3');
  c.send({ t: 'relay', to: a.id, data: { hi: 1 } });
  assert.strictEqual((await a.wait('relay')).from, c.id);
});

test('unpair removes the link', async () => {
  const a = await dev('U1'), b = await dev('U2');
  a.send({ t: 'pair-create' }); const { code } = await a.wait('pair-code');
  b.send({ t: 'pair-join', code }); await a.wait('paired'); await b.wait('paired');
  a.send({ t: 'unpair', id: b.id });
  assert.strictEqual((await b.wait('unpaired')).id, a.id);
});

test('rooms: password, members, offers, expiry close', async () => {
  const a = await dev('R1'), b = await dev('R2');
  a.send({ t: 'room-create', ttl: 30, pass: 'secret', name: 'Team' });
  const { room } = await a.wait('room-joined');
  assert.ok(room.locked);
  b.send({ t: 'room-join', rid: room.id, pass: 'nope' });
  assert.strictEqual((await b.wait('room-fail')).reason, 'pass');
  b.send({ t: 'room-join', rid: room.id, pass: 'secret' });
  const j = await b.wait('room-joined');
  assert.strictEqual(j.room.members.length, 2);
  a.send({ t: 'room-offer', rid: room.id, offer: { id: 'f1', name: 'a.txt', size: 5, once: true } });
  const upd = await b.wait(m => m.t === 'room' && m.room.offers.length === 1);
  assert.strictEqual(upd.room.offers[0].owner, a.id);
  b.send({ t: 'relay', to: a.id, data: { q: 1 } });
  assert.ok(await a.wait('relay'));
  b.send({ t: 'room-offer', rid: room.id, del: true, offer: { id: 'f1' } }); // not the owner
  a.send({ t: 'room-offer', rid: room.id, offer: { id: 'f2', name: 'b.txt', size: 1 } });
  const both = await b.wait(m => m.t === 'room' && m.room.offers.some(o => o.id === 'f2'));
  assert.ok(both.room.offers.some(o => o.id === 'f1'), 'non-owner must not delete the offer');
  a.send({ t: 'room-close', rid: room.id });
  await b.wait('room-closed');
});

test('static files and health', async () => {
  const r = await fetch(`http://127.0.0.1:${port}/healthz`);
  assert.strictEqual(await r.text(), 'ok');
  const t = await fetch(`http://127.0.0.1:${port}/../server.js`);
  assert.ok(t.status === 404 || t.status === 403);
});
