// Converts Lucide SVG icons into Android vector drawables (res/drawable/ic_*.xml).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(path.resolve('../extension/package.json'));
const svgpath = require('svgpath');
const ICONS = path.dirname(require.resolve('lucide-static/package.json')) + '/icons';
const OUT = path.resolve('../app/src/main/res/drawable');
const names = fs.readFileSync(path.resolve('icons.txt'), 'utf8').split(/\s+/).filter(Boolean);
const num = (s) => parseFloat(s || '0');
function attrs(tag) { const a = {}; for (const m of tag.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) a[m[1]] = m[2]; return a; }
function toPath(name, a) {
  switch (name) {
    case 'path': return a.d;
    case 'circle': { const cx = num(a.cx), cy = num(a.cy), r = num(a.r); return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`; }
    case 'ellipse': { const cx = num(a.cx), cy = num(a.cy), rx = num(a.rx), ry = num(a.ry); return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`; }
    case 'line': return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
    case 'polyline': case 'polygon': { const p = a.points.trim().split(/[\s,]+/); let d = `M${p[0]} ${p[1]}`; for (let i = 2; i < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`; return d + (name === 'polygon' ? 'z' : ''); }
    case 'rect': {
      const x = num(a.x), y = num(a.y), w = num(a.width), h = num(a.height); let rx = num(a.rx || a.ry), ry = num(a.ry || a.rx);
      if (!rx) return `M${x} ${y}h${w}v${h}h${-w}z`;
      return `M${x + rx} ${y}h${w - 2 * rx}a${rx} ${ry} 0 0 1 ${rx} ${ry}v${h - 2 * ry}a${rx} ${ry} 0 0 1 ${-rx} ${ry}h${-(w - 2 * rx)}a${rx} ${ry} 0 0 1 ${-rx} ${-ry}v${-(h - 2 * ry)}a${rx} ${ry} 0 0 1 ${rx} ${-ry}z`;
    }
  }
  return null;
}
let n = 0;
for (const name of names) {
  const svg = fs.readFileSync(`${ICONS}/${name}.svg`, 'utf8');
  const paths = [];
  for (const m of svg.matchAll(/<(path|circle|ellipse|line|polyline|polygon|rect)\b([^>]*)\/?>/g)) {
    const d = toPath(m[1], attrs(m[2]));
    if (d) paths.push(svgpath(d).abs().unarc().round(3).toString());
  }
  const body = paths.map((d) => `    <path android:pathData="${d}" android:strokeColor="#FFFFFFFF" android:fillColor="#00000000" android:strokeWidth="1.8" android:strokeLineCap="round" android:strokeLineJoin="round"/>`).join('\n');
  const xml = `<?xml version="1.0" encoding="utf-8"?>\n<!-- Lucide icon "${name}" (ISC license) -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">\n${body}\n</vector>\n`;
  fs.writeFileSync(`${OUT}/ic_${name.replace(/-/g, '_')}.xml`, xml);
  n++;
}
console.log('icons:', n);
