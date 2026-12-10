// renders icon.svg into the launcher icons (legacy + adaptive foreground) and the web icon
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
const bgRect = svg.match(/<rect id="bgrect"[^>]*\/>/)[0];
const RES = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res');
const WEB = path.join(__dirname, '..', 'web', 'img');
(async () => {
  const b = await chromium.launch();
  async function shot(html, px, file, transparent) {
    const pg = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: px / 512 });
    await pg.setContent(html);
    await pg.screenshot({ path: file, omitBackground: transparent });
    await pg.close();
  }
  const full = `<body style="margin:0;background:transparent">${svg}</body>`;
  // foreground: artwork shrunk into the adaptive-icon safe zone (centre 61%)
  const fgSvg = svg.replace(bgRect, '');
  const fg = `<body style="margin:0;background:transparent"><div style="width:512px;height:512px;transform:scale(.62);transform-origin:center">${fgSvg}</div></body>`;
  fs.mkdirSync(WEB, { recursive: true });
  await shot(full, 1024, path.join(WEB, 'icon-1024.png'), true);
  await shot(full, 512, path.join(WEB, 'icon-512.png'), true);
  await shot(full, 192, path.join(WEB, 'icon-192.png'), true);
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, m] of Object.entries(dens)) {
    const dir = path.join(RES, 'mipmap-' + d);
    fs.mkdirSync(dir, { recursive: true });
    await shot(full, Math.round(48 * m), path.join(dir, 'ic_launcher.png'), true);
    await shot(fg, Math.round(108 * m), path.join(dir, 'ic_fg.png'), true);
  }
  await b.close();
})();
