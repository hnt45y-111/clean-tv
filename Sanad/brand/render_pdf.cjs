// يطبع guidelines.html إلى PDF بمقاس A4 (210×297 مم) وبالقياسات الحقيقية. أولاً: python3 tools/build.py ثم: node render_pdf.cjs (من مجلد Sanad/brand)
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + path.resolve(__dirname, 'guidelines.html'), { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.pdf({ path: path.resolve(__dirname, 'SANAD-Visual-Identity-Guidelines.pdf'), width: '210mm', height: '297mm', printBackground: true, preferCSSPageSize: true });
  await b.close();
})();
