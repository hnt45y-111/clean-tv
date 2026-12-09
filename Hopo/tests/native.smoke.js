const { chromium } = require('playwright'); const path = require('path');
process.env.DATA_DIR = require('fs').mkdtempSync('/tmp/hopo-n-');
const { start } = require('../server/server.js');
const SHOT = '/tmp/claude-0/s/204905423304/scratchpad/hopo/ui/';
(async () => {
  const port = process.env.HUB_PORT ? +process.env.HUB_PORT : await start(0), base = 'http://127.0.0.1:' + port;
  const br = await chromium.launch(); const errs = [];
  const mk = async (kind, vp, server) => {
    const ctx = await br.newContext({ viewport: vp, locale: 'ar' });
    await ctx.addInitScript(([k, s]) => { window.HopoBridge = new Proxy({ info: () => JSON.stringify({ kind: k, server: s, version: '1.0.0' }), lanBase: () => 'http://192.168.1.20:47800' }, { get: (t, p) => p in t ? t[p] : () => '' }); }, [kind, server]);
    const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(kind + ' ' + e.message)); pg.on('console', m => m.type() === 'error' && errs.push(kind + ' ' + m.text()));
    await pg.goto(base + '/'); return pg;
  };
  // the app opens straight on the home screen: no address to type
  const a = await mk('phone', { width: 390, height: 800 }, '');
  await a.waitForSelector('.nav', { timeout: 8000 });
  await a.waitForFunction(() => Hopo.ui.core.connected, null, { timeout: 8000 });
  if (await a.$('#setup-url')) throw new Error('setup screen shown');
  await a.screenshot({ path: SHOT + 'native-home.png' });
  const tv = await mk('tv', { width: 1280, height: 720 }, '');
  await tv.waitForFunction(() => /\d{3} \d{3}/.test((document.querySelector('.bigcode') || {}).textContent || ''), null, { timeout: 8000 });
  await tv.screenshot({ path: SHOT + 'tv-home2.png' });
  // D-pad navigation
  await tv.keyboard.press('ArrowDown'); await tv.keyboard.press('ArrowLeft');
  console.log('focus', await tv.evaluate(() => document.activeElement.getAttribute('data-fk')));
  // the phone sees the TV as a nearby device right away and can pair with one tap
  await a.waitForFunction(() => Hopo.ui.core.nearby.length === 1, null, { timeout: 8000 });
  console.log('nearby ok');
  console.log('errors', errs); await br.close(); process.exit(errs.length ? 1 : 0);
})();
