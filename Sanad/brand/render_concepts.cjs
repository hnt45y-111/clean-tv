// يطبع concepts.html إلى PDF بمقاس A4 أفقي (297×210 مم). أولاً: python3 tools/build_concepts.py ثم: node render_concepts.cjs (من مجلد Sanad/brand)
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + path.resolve(__dirname, 'concepts.html'), { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.pdf({ path: path.resolve(__dirname, 'SANAD-Logo-Concepts-Hammurabi.pdf'), width: '297mm', height: '210mm', printBackground: true, preferCSSPageSize: true });
  await b.close();
})();
