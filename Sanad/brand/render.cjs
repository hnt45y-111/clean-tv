// طباعة HTML إلى PDF:  node render.cjs <in.html> <out.pdf> <عرض مم> <ارتفاع مم>   (من مجلد Sanad/brand)
const { chromium } = require('playwright'); const path = require('path');
const [inp, out, w, h] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + path.resolve(__dirname, inp), { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(800);
  await p.pdf({ path: path.resolve(__dirname, out), width: w + 'mm', height: h + 'mm', printBackground: true, preferCSSPageSize: true });
  await b.close();
})();
