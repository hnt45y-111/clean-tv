/* splits a stylesheet into per-interface sheets: every selector that names [data-s=id] goes to that interface */
function blocks(css) {
  var out = [], i = 0, n = css.length;
  while (i < n) {
    while (i < n && /\s/.test(css[i])) i++;
    if (i >= n) break;
    if (css.substr(i, 2) === '/*') { var e = css.indexOf('*/', i); e = e < 0 ? n : e + 2; out.push({ t: 'c', s: css.slice(i, e) }); i = e; continue; }
    var st = i, depth = 0, q = '';
    while (i < n) {
      var ch = css[i];
      if (q) { if (ch === '\\') i++; else if (ch === q) q = ''; }
      else if (ch === '"' || ch === "'") q = ch;
      else if (css.substr(i, 2) === '/*') { var e2 = css.indexOf('*/', i); i = e2 < 0 ? n : e2 + 1; }
      else if (ch === '{') depth++;
      else if (ch === '}') { depth--; if (depth === 0) { i++; break; } }
      else if (ch === ';' && depth === 0) { i++; break; }
      i++;
    }
    var text = css.slice(st, i), b = text.indexOf('{');
    out.push({ t: 'r', s: text, head: b < 0 ? text : text.slice(0, b).trim(), body: b < 0 ? '' : text.slice(b) });
  }
  return out;
}
function splitSel(h) {                       /* split on commas outside () and [] */
  var r = [], d = 0, cur = '';
  for (var i = 0; i < h.length; i++) { var c = h[i]; if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ',' && d === 0) { r.push(cur.trim()); cur = ''; } else cur += c; }
  if (cur.trim()) r.push(cur.trim()); return r;
}
var RX = /\[data-s="?([a-z0-9_]+)"?\]/g;
function idsOf(sel) { var m, o = {}; RX.lastIndex = 0; while ((m = RX.exec(sel))) o[m[1]] = 1; return Object.keys(o); }
/* ids = interfaces of this stylesheet. returns {per:{id:css}, rest:css} */
function split(css, ids) {
  var per = {}, rest = [], set = {}; ids.forEach(function (i) { per[i] = []; set[i] = 1; });
  function rule(head, body) {
    var mine = {}, other = [];
    splitSel(head).forEach(function (s) { var ii = idsOf(s).filter(function (x) { return set[x]; }); if (!ii.length) other.push(s); else ii.forEach(function (x) { (mine[x] = mine[x] || []).push(s); }); });
    Object.keys(mine).forEach(function (x) { per[x].push(mine[x].join(',\n') + ' ' + body); });
    if (other.length) rest.push(other.join(',\n') + ' ' + body);
  }
  blocks(css).forEach(function (b) {
    if (b.t === 'c') return;
    if (/^@(media|supports)/.test(b.head)) {                     /* nested rules */
      var inner = b.body.slice(1, b.body.lastIndexOf('}')), sub = {}, left = [];
      blocks(inner).forEach(function (r) { if (r.t !== 'r') return; var ss = splitSel(r.head), keep = [];
        ss.forEach(function (s) { var ii = idsOf(s).filter(function (x) { return set[x]; }); if (!ii.length) keep.push(s); else ii.forEach(function (x) { (sub[x] = sub[x] || []).push(s + ' ' + r.body); }); });
        if (keep.length) left.push(keep.join(',\n') + ' ' + r.body); });
      Object.keys(sub).forEach(function (x) { per[x].push(b.head + ' {\n' + sub[x].join('\n') + '\n}'); });
      if (left.length) rest.push(b.head + ' {\n' + left.join('\n') + '\n}');
    } else if (/^@/.test(b.head)) rest.push(b.s);                  /* @font-face, @keyframes, @import: kept (handled by the caller) */
    else rule(b.head, b.body);
  });
  return { per: Object.keys(per).reduce(function (o, k) { o[k] = per[k].join('\n'); return o; }, {}), rest: rest.join('\n') };
}
module.exports = { split: split, blocks: blocks };
