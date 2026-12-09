const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1700, height: 900 }, deviceScaleFactor: 2 });
  await p.goto('file:///home/user/clean-tv/design/dudu-mockups/mockups.html');
  for (let i = 1; i <= 5; i++) {
    await p.locator('#s' + i + ' .phone').screenshot({ path: `/home/user/clean-tv/design/dudu-mockups/dudu-${i}.png` });
  }
  await p.screenshot({ path: '/home/user/clean-tv/design/dudu-mockups/dudu-all.png', fullPage: true });
  await b.close();
})();
