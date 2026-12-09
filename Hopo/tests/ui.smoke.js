const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
process.env.DATA_DIR = require('fs').mkdtempSync('/tmp/hopo-ui-'); const { start } = require(path.join(__dirname, '../server/server.js'));
const OUT = process.env.SHOTS || '/tmp/claude-0/s/204905423304/scratchpad/hopo/ui';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const port = await start(0);
  const base = 'http://127.0.0.1:' + port;
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
  const errs = [];
  async function mk(name, vp, init) {
    const ctx = await br.newContext({ viewport: vp, locale: 'ar', deviceScaleFactor: 1, permissions: ['clipboard-read', 'clipboard-write'] });
    if (init) await ctx.addInitScript(init);
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(name + ' PAGEERR ' + e.message));
    pg.on('console', m => { if (m.type() === 'error') errs.push(name + ' CONSOLE ' + m.text()); });
    await pg.goto(base + '/');
    return pg;
  }
  const desk = await mk('desk', { width: 1280, height: 800 });
  const mob = await mk('mob', { width: 390, height: 800 });
  await desk.waitForTimeout(800);
  await desk.screenshot({ path: OUT + '/desk-empty.png' });
  await mob.screenshot({ path: OUT + '/mob-empty.png' });
  // mobile: go to connect, read code
  await mob.click('[data-a="go"][data-s="connect"]');
  await mob.waitForSelector('.bigcode');
  await mob.waitForFunction(() => /\d{3} \d{3}/.test(document.querySelector('.bigcode').textContent));
  const code = (await mob.textContent('.bigcode')).replace(/\s/g, '');
  await mob.screenshot({ path: OUT + '/mob-connect.png' });
  // desktop: open connect (side button), join code
  await desk.click('.side [data-a="go"][data-s="connect"]');
  await desk.waitForSelector('[data-a="ptab"][data-v="scan"]');
  await desk.click('[data-a="ptab"][data-v="scan"]');
  await desk.fill('#pair-in', code);
  await desk.click('[data-a="pair-join"]');
  await desk.waitForSelector('.side .item[data-a="dev"]', { timeout: 8000 });
  await mob.waitForSelector('.nav');
  await desk.waitForTimeout(500);
  await desk.screenshot({ path: OUT + '/desk-paired.png' });
  await mob.screenshot({ path: OUT + '/mob-paired.png' });
  // desktop sends a file to mobile via file chooser from device sheet -> ask
  fs.writeFileSync('/tmp/hopo-t.txt', 'hello hopo '.repeat(1000));
  await desk.click('.side .item[data-a="dev"]');
  await desk.waitForSelector('[data-a="send-kind"][data-k="files"]');
  const [fc] = await Promise.all([desk.waitForEvent('filechooser'), desk.click('[data-a="send-kind"][data-k="files"]')]);
  await fc.setFiles('/tmp/hopo-t.txt');
  await mob.waitForSelector('.sheet [data-a="acc"]', { timeout: 8000 });
  await mob.screenshot({ path: OUT + '/mob-request.png' });
  await mob.click('.sheet [data-a="reqfav"]');
  await mob.click('.sheet [data-a="acc"]');
  await mob.waitForSelector('[data-a="back"]');
  await mob.waitForTimeout(2500);
  await mob.screenshot({ path: OUT + '/mob-xfer.png' });
  await desk.screenshot({ path: OUT + '/desk-after.png' });
  const lib = await mob.evaluate(() => Hopo.ui.core.library.length + ':' + Hopo.ui.core.isFav(Hopo.ui.core.history[0] && Hopo.ui.core.history[0].peer));
  console.log('mob library/fav', lib);
  // settings + rooms screens
  for (const t of ['devices', 'rooms', 'settings']) {
    await mob.evaluate(() => { while (Hopo.ui.S.stack.length) Hopo.ui.back(); });
    await mob.click('[data-a="tab"][data-t="' + t + '"]'); await mob.waitForTimeout(200);
    await mob.screenshot({ path: OUT + '/mob-' + t + '.png' });
  }
  // TV layout
  const tv = await mk('tv', { width: 1280, height: 720 }, () => {
    window.HopoBridge = new Proxy({ info: () => JSON.stringify({ kind: 'tv', server: location.origin, version: '1.0' }) }, { get: (t, k) => k in t ? t[k] : () => '' });
  });
  await tv.waitForTimeout(1000);
  await tv.screenshot({ path: OUT + '/tv-home.png' });
  console.log('ERRORS', errs.length); errs.forEach(e => console.log(e));
  await br.close(); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
