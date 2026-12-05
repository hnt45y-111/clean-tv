/* node tools/skins/pro/build.js -> skins/pro_*.js and their rows in skins/index.json (build.js runs it after its own interfaces) */
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var OUT = path.join(__dirname, '../../../skins'), eng = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8'), free = fs.readFileSync(path.join(__dirname, 'free.js'), 'utf8'), D = require('./designs.js');
var list = D.map(function (x) { return x.concat(['PRO', eng]); }).concat(D.free.map(function (x) { return x.concat(['FREE', free]); }));
var idx = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'));
idx.list = idx.list.filter(function (x) { return !/^pro_/.test(x.id); });
list.forEach(function (x) {
  var js = '(function () {\n' + x[5] + '\n' + x[4] + '.add(' + JSON.stringify(x[0]) + ', ' + JSON.stringify(x[1]) + ', ' + JSON.stringify(x[2]) + ', ' + JSON.stringify(x[3]) + ');\n})();\n';
  fs.writeFileSync(path.join(OUT, x[0] + '.js'), js);
  idx.list.push({ id: x[0], n: x[1], d: x[2], k: 'pro', acc: x[3].acc, bg: x[3].base || '#07080c', dark: x[3].light ? 0 : 1, sz: Buffer.byteLength(js), h: crypto.createHash('md5').update(js).digest('hex').slice(0, 8) });
});
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(idx));
console.log(list.length, 'professional interfaces');
