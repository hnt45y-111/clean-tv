// The network's hub changes (A and B are redirected to a fresh hub): pairs come back by themselves, transfers work.
'use strict';
const path = require('path'); const assert = require('assert'); const { chromium } = require('playwright');
const OLD = +process.env.OLD_PORT, NEW = +process.env.NEW_PORT;
const until = (p, e, ms = 20000) => p.waitForFunction(e, null, { timeout: ms, polling: 50 });
(async () => {
  const br = await chromium.launch();
  const mk = async n => {
    const pg = await (await br.newContext()).newPage();
    pg.on('pageerror', e => console.log('PAGEERROR', n, e.message));
    await pg.goto(`http://127.0.0.1:${OLD}/healthz`);
    await pg.addScriptTag({ path: path.join(__dirname, '../web/core.js') });
    await pg.evaluate(n => { localStorage.setItem('hopo.settings', JSON.stringify({ name: n })); window.c = new Hopo.Core({ kind: 'web' }); window.got = 0; c.on('received', () => got++); c.start(); }, n);
    await until(pg, 'c.connected'); return pg;
  };
  const A = await mk('A'), B = await mk('B');
  const aid = await A.evaluate('c.id'), bid = await B.evaluate('c.id');
  await A.evaluate('c.createPairCode()'); await until(A, 'c.pairCode');
  await B.evaluate(`c.joinPair('${await A.evaluate('c.pairCode.code')}', true)`);
  await until(A, `c.peers.has('${bid}')`);
  console.log('• paired on the first hub');
  await until(A, `c.curUrl().includes(':${NEW}/')`, 30000); await until(B, `c.curUrl().includes(':${NEW}/')`, 30000);
  await until(A, 'c.connected'); await until(B, 'c.connected');
  await until(A, `c.peers.get('${bid}') && c.peers.get('${bid}').online`); await until(B, `c.peers.get('${aid}') && c.peers.get('${aid}').online`);
  console.log('• redirected to the new hub, pair restored from both sides');
  await A.evaluate(async bid => { const d = new Uint8Array(2e6); crypto.getRandomValues(d.subarray(0, 65536)); await c.sendFiles(bid, [Hopo.src.blob(new Blob([d]), 'x.bin')]); }, bid);
  await until(B, 'got === 1', 30000);
  assert.strictEqual(await B.evaluate(`c.isFav('${aid}')`), true);
  console.log('• favorite transfer through the new hub OK');
  console.log('HUB SWITCH OK'); await br.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
