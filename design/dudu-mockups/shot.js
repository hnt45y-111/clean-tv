const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1620, height: 1000 }, deviceScaleFactor: 2 });
  await p.goto('file:///home/user/clean-tv/design/dudu-mockups/mockups.html');
  await p.evaluate(() => document.fonts.ready);
  for (let i = 1; i <= 6; i++) {
    await p.locator('#s' + i + ' > div:first-child').screenshot({ path: `/home/user/clean-tv/design/dudu-mockups/dudu-${i}.png` });
  }
  await p.screenshot({ path: '/home/user/clean-tv/design/dudu-mockups/dudu-all.png', fullPage: true });
  await b.close();
})();
