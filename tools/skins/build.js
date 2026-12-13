/* the packs that used to ship inside the app live in tools/skins/src/ (nx2.js is built from tools/nx2/nx2.src.js); preview.js renders skins/<id>.jpg */
/* Builds the online interface library from the packs that used to ship inside the app.
   node tools/skins/build.js  ->  skins/<id>.js (one interface: code + its own sheet) and skins/index.json (the catalogue the app and the phone read) */
var fs = require('fs'), crypto = require('crypto'), path = require('path'), espree = require('/opt/node-tools/node_modules/espree'), css = require('./cssplit.js');
var A = path.join(__dirname, '../../CleanTV/app/src/main/assets'), OUT = path.join(__dirname, '../../skins');
fs.mkdirSync(OUT, { recursive: true });
var cat = [];
function fromNx2() {
  var src = fs.readFileSync(path.join(__dirname, 'src/nx2.js'), 'utf8'), ast = espree.parse(src, { ecmaVersion: 2015, range: true });
  var last = ast.body[ast.body.length - 1], body = last.expression.callee.body.body, text = function (n) { return src.slice(n.range[0], n.range[1]); };
  var head = ast.body.slice(0, ast.body.length - 1).map(text).join('\n'), prelude = [], T = {}, LIST, VARS;
  body.forEach(function (st) {
    if (st.type === 'ExpressionStatement' && st.expression.type === 'AssignmentExpression' && /^T\./.test(text(st.expression.left))) { T[text(st.expression.left).slice(2)] = text(st); return; }
    if (st.type === 'ExpressionStatement' && st.expression.type === 'CallExpression' && /^NX\.reg/.test(text(st))) return;
    if (st.type === 'VariableDeclaration' && st.declarations[0].id.name === 'LIST') { LIST = st.declarations[0].init; return; }
    if (st.type === 'VariableDeclaration' && st.declarations[0].id.name === 'VARS') { VARS = st.declarations[0].init; return; }
    if (st.type === 'VariableDeclaration' && st.declarations[0].id.name === 'T') return;
    prelude.push(text(st));
  });
  var sheet = css.split(fs.readFileSync(path.join(__dirname, 'src/nx2.css'), 'utf8'), Object.keys(T));
  LIST.elements.forEach(function (el) {
    var id = JSON.parse(text(el.elements[0]).replace(/'/g, '"')), vp = VARS.properties.filter(function (p) { return (p.key.name || p.key.value) === id; })[0];
    var js = head + '\n(function () {\n' + prelude.join('\n') + '\n  var T = {};\n  ' + T[id] + '\n  NX.css(' + JSON.stringify(id) + ', ' + JSON.stringify(sheet.per[id]) + ');\n  NX.reg({\n    list: [' + text(el) + '],\n    vars: ' + JSON.stringify({}).replace('{}', '{' + JSON.stringify(id) + ': ' + text(vp.value) + '}') + ',\n    T: T\n  });\n})();\n';
    fs.writeFileSync(path.join(OUT, id + '.js'), js);
    var v = eval('(' + text(vp.value) + ')'), e = eval('(' + text(el) + ')');
    cat.push({ id: id, n: e[1], d: e[2], k: e[3], acc: v.acc, bg: v.bg, dark: v.dark ? 1 : 0, sz: Buffer.byteLength(js), h: crypto.createHash('md5').update(js).digest('hex').slice(0, 8) });
  });
  return sheet.rest;
}
fromNx2();
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ list: cat }));
require('./pro/build.js');
require('./v4/build.js');
console.log(cat.length, 'interfaces,', cat.reduce(function (a, c) { return a + c.sz; }, 0), 'bytes');
