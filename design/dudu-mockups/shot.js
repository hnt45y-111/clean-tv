const { chromium } = require('playwright');
const D = '/home/user/clean-tv/design/dudu-mockups';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1620, height: 1000 }, deviceScaleFactor: 2 });
  await p.goto('file://' + D + '/mockups.html');
  await p.evaluate(() => document.fonts.ready);
  const n = await p.locator('.wrap').count();
  for (let i = 1; i <= n; i++) await p.locator('#s' + i + ' > div:first-child').screenshot({ path: `${D}/dudu-${i}.png` });
  await p.screenshot({ path: D + '/dudu-all.png', fullPage: true });
  const q = await b.newPage({ viewport: { width: 1620, height: 1000 }, deviceScaleFactor: 2 });
  await q.goto('file://' + D + '/logos.html');
  await q.evaluate(() => document.fonts.ready);
  await q.screenshot({ path: D + '/logos.png', fullPage: true });
  for (let i = 1; i <= 5; i++) await q.locator('#l' + i).screenshot({ path: `${D}/logo-${i}.png` });
  await b.close();
})();
