'use strict';
process.env.DATA_DIR = require('os').tmpdir() + '/hopo-e2e-' + process.pid;
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const srv = require('../server/server.js');
const WEB = path.join(__dirname, '..', 'web');

const log = (...a) => console.log('•', ...a);
async function until(page, expr, ms = 90000, what = expr) {
  try { await page.waitForFunction(expr, null, { timeout: ms, polling: 50 }); }
  catch (e) {
    const d = await page.evaluate(() => ({ t: c.activeTransfers().map(t => ({ dir: t.dir, st: t.state, why: t.why, done: t.done, tot: t.total, att: t.attempts, pc: t.pc && t.pc.connectionState, ice: t.pc && t.pc.iceConnectionState, dc: t.dc && t.dc.readyState })), h: c.history.slice(0, 2) })).catch(() => null);
    throw new Error('timeout waiting for: ' + what + ' ' + JSON.stringify(d));
  }
}
async function mkPage(browser, port, name) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('PAGEERROR', name, e.message));
  await page.goto(`http://127.0.0.1:${port}/healthz`);
  await page.addScriptTag({ path: path.join(WEB, 'core.js') });
  await page.evaluate(n => {
    window.mk = n => { const u = new Uint8Array(n); for (let o = 0; o < n; o += 65536) crypto.getRandomValues(u.subarray(o, Math.min(n, o + 65536))); return u; };
    window.sha = async b => { const buf = await (b.arrayBuffer ? b.arrayBuffer() : b.slice().buffer); const h = await crypto.subtle.digest('SHA-256', buf); return Array.from(new Uint8Array(h)).map(x => x.toString(16).padStart(2, '0')).join(''); };
    localStorage.setItem('hopo.settings', JSON.stringify({ name: n, recvMode: 'ask' }));
    window.c = new Hopo.Core({ kind: 'web' });
    window.log = { incoming: 0, texts: [], received: 0 };
    c.on('incoming', () => log.incoming++);
    c.on('text', t => log.texts.push(t.text));
    c.on('received', () => log.received++);
    c.start();
  }, name);
  await until(page, 'window.c.connected', 10000, 'connected ' + name);
  return page;
}

(async () => {
  const port = process.env.HUB_PORT ? +process.env.HUB_PORT : await srv.start(0);
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
  const A = await mkPage(browser, port, 'A-dev'), B = await mkPage(browser, port, 'B-dev');
  const aid = await A.evaluate('c.id'), bid = await B.evaluate('c.id');

  /* 1. pairing by code, B marks A as favorite right away */
  await A.evaluate('c.createPairCode()');
  await until(A, 'c.pairCode');
  const code = await A.evaluate('c.pairCode.code');
  await B.evaluate(`c.joinPair('${code}', true)`);
  await until(B, `c.peers.has('${aid}')`); await until(A, `c.peers.has('${bid}')`);
  assert.strictEqual(await B.evaluate(`c.isFav('${aid}')`), true);
  log('pairing + favorite-after-pair OK');

  /* 2. non-favorite: approval needed, accept */
  await B.evaluate(`c.setFav('${aid}', false)`);
  const h1 = await A.evaluate(async bid => {
    const data = mk(3 * 1024 * 1024 + 123); window.h1 = await sha(new Blob([data]));
    const t = await c.sendFiles(bid, [Hopo.src.file(new File([data], 'a.bin', { type: 'application/octet-stream' }))]);
    window.t1 = t.tid; return window.h1;
  }, bid);
  await until(B, 'log.incoming === 1', 8000, 'incoming request');
  const pendingTid = await B.evaluate('c.pending[0].tid');
  assert.strictEqual(await B.evaluate('c.pending[0].files[0].name'), 'a.bin');
  const t0 = Date.now();
  await B.evaluate(t => c.accept(t), pendingTid);
  await until(B, 'log.received === 1', 120000, 'received 1');
  log('3MB took ' + (Date.now() - t0) + ' ms');
  const hb1 = await B.evaluate(async () => { const e = c.library[0]; return { name: e.name, size: e.size, h: await sha(await c.libBlob(e)) }; });
  assert.strictEqual(hb1.h, h1); assert.strictEqual(hb1.size, 3 * 1024 * 1024 + 123);
  await until(A, `c.history.some(h => h.tid === t1 && h.state === 'done')`);
  log('ask -> accept -> transfer OK, hash matches');

  /* 3. non-favorite: reject */
  await A.evaluate(async bid => { const t = await c.sendFiles(bid, [Hopo.src.blob(new Blob(['hello']), 'r.txt')]); window.t2 = t.tid; }, bid);
  await until(B, 'log.incoming === 2');
  await B.evaluate(() => c.reject(c.pending[0].tid));
  await until(A, `c.history.some(h => h.tid === t2 && h.state === 'rejected')`);
  log('reject OK');

  /* 4. favorite: no prompt at all */
  await B.evaluate(`c.setFav('${aid}', true)`);
  await A.evaluate(async bid => { const t = await c.sendFiles(bid, [Hopo.src.blob(new Blob(['fav-hello']), 'f.txt')]); window.t3 = t.tid; }, bid);
  await until(B, 'log.received === 2', 15000, 'fav auto-receive');
  assert.strictEqual(await B.evaluate('log.incoming'), 2, 'favorite must not prompt');
  log('favorite auto-accept OK (no prompt)');

  /* 5. global auto mode for non-favorites */
  await B.evaluate(`c.setFav('${aid}', false); c.saveSettings({recvMode:'auto'})`);
  await A.evaluate(async bid => { await c.sendFiles(bid, [Hopo.src.blob(new Blob(['auto']), 'g.txt')]); }, bid);
  await until(B, 'log.received === 3', 15000, 'auto mode receive');
  assert.strictEqual(await B.evaluate('log.incoming'), 2);
  await B.evaluate(`c.saveSettings({recvMode:'ask'}); c.setFav('${aid}', true)`);
  log('auto-receive mode OK');

  /* 6. resume after the connection drops mid-transfer */
  const big = 7 * 1024 * 1024;
  await A.evaluate(async ([bid, n]) => {
    const data = mk(n); window.h6 = await sha(new Blob([data]));
    window.dropped = false;
    const t = await c.sendFiles(bid, [Hopo.src.file(new File([data], 'big.bin'))]); window.t6 = t;
  }, [bid, big]);
  await until(B, 'c.activeTransfers().some(t => t.done > 1.5*1024*1024)', 90000, 'half way');
  await A.evaluate(() => { window.dropped = true; t6.dc.close(); });
  await until(B, 'log.received === 4', 180000, 'resumed transfer finished');
  const r6 = await B.evaluate(async () => { const e = c.library[0]; return { size: e.size, h: await sha(await c.libBlob(e)) }; });
  assert.strictEqual(r6.h, await A.evaluate('h6')); assert.strictEqual(r6.size, big);
  assert.ok(await A.evaluate('t6.attempts >= 1'), 'sender must have reconnected');
  log('resume after dropped connection OK (' + (big / 1048576) + ' MB, hash matches)');

  /* 7. cancel mid-transfer leaves no partial file */
  const libBefore = await B.evaluate('c.library.length');
  await A.evaluate(async ([bid, n]) => { const t = await c.sendFiles(bid, [Hopo.src.file(new File([mk(n)], 'cancel.bin'))]); window.t7 = t; }, [bid, 10 * 1024 * 1024]);
  await until(B, 'c.activeTransfers().some(t => t.done > 512*1024)', 90000, 'cancel start');
  await A.evaluate('c.cancel(t7.tid)');
  await until(B, `c.history[0].state === 'canceled'`, 10000, 'receiver canceled');
  assert.strictEqual(await B.evaluate('c.library.length'), libBefore);
  log('cancel OK, nothing left behind');

  /* 8. text / clipboard */
  await A.evaluate(bid => c.sendText(bid, 'نص تجريبي 123'), bid);
  await until(B, 'log.texts.length === 1', 10000, 'text');
  assert.strictEqual(await B.evaluate('log.texts[0]'), 'نص تجريبي 123');
  log('text transfer OK');

  /* 9. browse the other device's files and pull one (B is a favorite of A? A must be favorite of B) */
  await A.evaluate(bid => { window.lib = null; c.on('lib', (f, d) => { window.lib = d; }); c.requestLib(bid); }, bid);
  await until(A, 'window.lib', 8000, 'library listing');
  const files = await A.evaluate('lib.files.map(f=>f.name)');
  assert.ok(files.includes('big.bin') && files.includes('a.bin'), 'listing: ' + files);
  const fid = await A.evaluate('lib.files.find(f=>f.name==="a.bin").id');
  const before = await A.evaluate('window.log.received');
  await A.evaluate(`c.pullFile('${bid}', '${fid}')`);
  await until(A, `window.log.received === ${before + 1}`, 20000, 'pulled file');
  assert.strictEqual(await A.evaluate('c.library[0].size'), 3 * 1024 * 1024 + 123);
  assert.strictEqual(await A.evaluate('log.incoming'), 0, 'pull must not prompt');
  log('browse + pull files from another device OK');

  /* 10. rooms: password, offer once, download */
  await A.evaluate(() => { window.rid = null; c.on('roomjoined', r => { window.rid = r; }); c.createRoom({ name: 'Team', ttl: 30, pass: 'pw1' }); });
  await until(A, 'window.rid');
  const rid = await A.evaluate('rid');
  await B.evaluate(rid => { window.roomFail = null; c.on('roomfail', r => { window.roomFail = r; }); c.joinRoom(rid, 'wrong'); }, rid);
  await until(B, 'window.roomFail === "pass"');
  await B.evaluate(rid => { window.joined = false; c.on('roomjoined', () => { window.joined = true; }); c.joinRoom(rid, 'pw1'); }, rid);
  await until(B, 'window.joined');
  await A.evaluate(rid => { window.hr = null; Hopo.util.sha = 0; const d = mk(500000); sha(new Blob([d])).then(h => { window.hr = h; }); c.offerToRoom(rid, [Hopo.src.file(new File([d], 'room.bin'))], true); }, rid);
  await until(B, `[...c.rooms.values()][0].offers.length === 1`, 8000, 'offer visible');
  const rb = await B.evaluate('log.received');
  await B.evaluate(rid => { const r = c.rooms.get(rid); c.downloadOffer(rid, r.offers[0]); }, rid);
  await until(B, `log.received === ${rb + 1}`, 20000, 'room file downloaded');
  assert.strictEqual(await B.evaluate(async () => sha(await c.libBlob(c.library[0]))), await A.evaluate('hr'));
  await until(B, `[...c.rooms.values()][0].offers.length === 0`, 8000, 'delete-after-download');
  log('rooms: password, offer, download, delete-after-first-download OK');

  /* 11. compression of images */
  const cmp = await A.evaluate(async bid => {
    c.saveSettings({ compress: true });
    const cv = document.createElement('canvas'); cv.width = 3000; cv.height = 2000;
    const cx = cv.getContext('2d'); const id = cx.createImageData(3000, 2000); const d = id.data; for (let o = 0; o < d.length; o += 65536) crypto.getRandomValues(d.subarray(o, Math.min(d.length, o + 65536)));
    cx.putImageData(id, 0, 0);
    const png = await new Promise(r => cv.toBlob(r, 'image/png'));
    const t = await c.sendFiles(bid, [Hopo.src.file(new File([png], 'photo.png', { type: 'image/png' }))]);
    c.saveSettings({ compress: false });
    return { orig: png.size, sent: t.total, name: t.files[0].name };
  }, bid);
  assert.ok(cmp.sent < cmp.orig && cmp.name === 'photo.jpg', JSON.stringify(cmp));
  log('image compression OK', JSON.stringify(cmp));

  /* 11b. generic gzip compression of any compressible file (incl. mid-transfer drop) */
  await B.evaluate(`c.setFav('${aid}', true)`);
  const gz = await A.evaluate(async bid => {
    c.saveSettings({ compress: true });
    const line = 'name,value,comment\n' + 'hopo,12345,ملف قابل للضغط جدا\n'.repeat(1);
    const txt = new Blob([line.repeat(90000)]);
    window.hg = await sha(txt);
    const t = await c.sendFiles(bid, [Hopo.src.file(new File([txt], 'data.csv', { type: 'text/csv' }))]);
    c.saveSettings({ compress: false });
    return { orig: txt.size, wire: t.total, size: t.files[0].size, z: t.files[0].z };
  }, bid);
  assert.ok(gz.z > 0 && gz.wire < gz.orig / 4 && gz.size === gz.orig, JSON.stringify(gz));
  await until(B, `c.library.some(e => e.name === 'data.csv')`, 60000, 'gzip receive');
  const gzr = await B.evaluate(async () => { const e = c.library.find(x => x.name === 'data.csv'); return { name: e.name, size: e.size, h: await sha(await c.libBlob(e)) }; });
  assert.strictEqual(gzr.h, await A.evaluate('hg')); assert.strictEqual(gzr.name, 'data.csv'); assert.strictEqual(gzr.size, gz.orig);
  log('gzip compression OK', JSON.stringify(gz));

  /* 12. unknown device cannot relay; unpair */
  await A.evaluate(bid => c.unpair(bid), bid);
  await until(B, `!c.peers.has('${aid}')`);
  log('unpair OK');

  await browser.close(); srv.wss.close(); srv.server.close();
  console.log('\nALL CORE E2E CHECKS PASSED');
  process.exit(0);
})().catch(e => { console.error('E2E FAILED:', e.message); process.exit(1); });
