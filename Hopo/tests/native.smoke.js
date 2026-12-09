const { chromium } = require('playwright'); const path = require('path');
process.env.DATA_DIR = require('fs').mkdtempSync('/tmp/hopo-n-');
const { start } = require('../server/server.js');
(async () => {
  const port = await start(0), base = 'http://127.0.0.1:' + port;
  const br = await chromium.launch(); const errs = [];
  const mk = async (kind, vp, server) => {
    const ctx = await br.newContext({ viewport: vp, locale: 'ar' });
    await ctx.addInitScript(([k, s]) => { window.HopoBridge = new Proxy({ info: () => JSON.stringify({ kind: k, server: s, version: '1.0.0' }) }, { get: (t, p) => p in t ? t[p] : () => '' }); }, [kind, server]);
    const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(kind + ' ' + e.message)); pg.on('console', m => m.type() === 'error' && errs.push(kind + ' ' + m.text()));
    await pg.goto(base + '/'); return pg;
  };
  const a = await mk('phone', { width: 390, height: 800 }, '');
  await a.waitForSelector('#setup-url'); await a.screenshot({ path: '/tmp/claude-0/s/204905423304/scratchpad/hopo/ui/native-setup.png' });
  await a.fill('#setup-url', base); await a.click('[data-a="setup-save"]');
  await a.waitForSelector('.nav', { timeout: 8000 });
  await a.waitForFunction(() => Hopo.ui.core.connected, null, { timeout: 8000 });
  const tv = await mk('tv', { width: 1280, height: 720 }, base);
  await tv.waitForFunction(() => /\d{3} \d{3}/.test((document.querySelector('.bigcode') || {}).textContent || ''), null, { timeout: 8000 });
  await tv.screenshot({ path: '/tmp/claude-0/s/204905423304/scratchpad/hopo/ui/tv-home2.png' });
  // D-pad navigation
  await tv.keyboard.press('ArrowDown'); await tv.keyboard.press('ArrowLeft');
  console.log('focus', await tv.evaluate(() => document.activeElement.getAttribute('data-fk')));
  console.log('errors', errs); await br.close(); process.exit(errs.length ? 1 : 0);
})();
