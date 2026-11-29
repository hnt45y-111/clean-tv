// يصنع أيقونة التطبيق من الصورة المرفقة: إزالة الخلفية البيضاء فقط (تعبئة من الحواف) ثم PNG شفاف + ICO متعدد المقاسات.
const sharp = require('sharp'); const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..'); const SRC = path.join(root, 'assets', 'branding', 'icon-source.jpg');
(async () => {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info; const N = W * H; const bg = new Uint8Array(N);
  const isBg = (i) => data[i * 4] >= 235 && data[i * 4 + 1] >= 235 && data[i * 4 + 2] >= 235;
  const st = []; const push = (i) => { if (!bg[i] && isBg(i)) { bg[i] = 1; st.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (y > 0) push(i - W); if (y < H - 1) push(i + W); }
  // حواف ناعمة: بكسلات مجاورة للخلفية تأخذ شفافية بحسب قربها من الأبيض
  const out = Buffer.from(data);
  for (let i = 0; i < N; i++) {
    if (bg[i]) { out[i * 4 + 3] = 0; continue; }
    const x = i % W, y = (i / W) | 0; let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && bg[ny * W + nx]) { near = true; break; } }
    if (near) { const m = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); out[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(((255 - m) / 70) * 255))); }
  }
  let img = sharp(out, { raw: { width: W, height: H, channels: 4 } });
  const trimmed = await img.png().toBuffer(); const t = await sharp(trimmed).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).toBuffer({ resolveWithObject: true });
  const side = Math.max(t.info.width, t.info.height), pad = Math.round(side * 0.06), S = side + pad * 2;
  const sq = await sharp(t.data).extend({ top: Math.floor((S - t.info.height) / 2), bottom: Math.ceil((S - t.info.height) / 2), left: Math.floor((S - t.info.width) / 2), right: Math.ceil((S - t.info.width) / 2), background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const png512 = await sharp(sq).resize(512, 512).png().toBuffer();
  fs.writeFileSync(path.join(root, 'assets', 'icon.png'), png512); fs.writeFileSync(path.join(root, 'src', 'renderer', 'img', 'logo.png'), await sharp(sq).resize(128, 128).png().toBuffer());
  const sizes = [16, 24, 32, 48, 64, 128, 256]; const pngs = []; for (const s of sizes) pngs.push(await sharp(sq).resize(s, s).png().toBuffer());
  const hdr = Buffer.alloc(6); hdr.writeUInt16LE(0, 0); hdr.writeUInt16LE(1, 2); hdr.writeUInt16LE(sizes.length, 4); let off = 6 + 16 * sizes.length; const ents = []; const bodies = [];
  sizes.forEach((s, i) => { const e = Buffer.alloc(16); e[0] = s === 256 ? 0 : s; e[1] = s === 256 ? 0 : s; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(pngs[i].length, 8); e.writeUInt32LE(off, 12); off += pngs[i].length; ents.push(e); bodies.push(pngs[i]); });
  fs.writeFileSync(path.join(root, 'assets', 'icon.ico'), Buffer.concat([hdr, ...ents, ...bodies]));
  // معاينة على خلفية شطرنجية للتحقق من الشفافية
  const chk = await sharp({ create: { width: 512, height: 512, channels: 3, background: '#8844cc' } }).composite([{ input: png512 }]).png().toBuffer(); fs.writeFileSync(process.env.PREVIEW || '/tmp/icon-preview.png', chk);
  console.log('icon ready', S + 'px source');
})();
