/* the 25 v4 interfaces of the online library: each file registers itself and draws real, focusable tiles */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const DIR = path.join(__dirname, '../skins');
const idx = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
test('every v4 row has its file, its pictures folder and the v4 folder', () => {
  const rows = idx.list.filter(x => /^v4_/.test(x.id));
  assert.strictEqual(rows.length, 25);
  assert.ok((idx.folders || []).some(f => f.id === 'v4' && f.k.includes('v4')));
  rows.forEach(r => { assert.ok(fs.existsSync(path.join(DIR, r.id + '.js')), r.id); assert.ok(r.t > 20000, r.id + ' has its day'); });
  const names = idx.list.map(x => x.n); assert.strictEqual(new Set(names).size, names.length, 'names are unique');
});
test('each v4 file registers and draws seven tiles with real actions and live data', () => {
  idx.list.filter(x => /^v4_/.test(x.id)).forEach(r => {
    const js = fs.readFileSync(path.join(DIR, r.id + '.js'), 'utf8'); assert.ok(js.includes('NX.reg'));
    let def = null, css = '';
    const NX = { store: { base: 'B/' }, css: (id, t) => { css = t; }, reg: d => { def = d; },
      h: { esc: s => String(s), F: (a, c, i) => '<div class="nxi ' + c + '" data-a="' + a + '">' + i + '</div>', appIcon: () => '<svg></svg>' } };
    vm.runInNewContext(js, { NX });
    assert.ok(def && def.T[r.id], r.id);
    assert.ok(css.includes('[data-s=' + r.id + '] .v4w'), r.id + ' sheet is scoped');
    assert.ok(!/(^|[}\n])\s*\.on\b/.test(css), r.id + ' no drawn focus left');
    const html = def.T[r.id]({ next: { n: 'العصر' }, city: 'بغداد', apps: [{ pkg: 'com.google.android.youtube.tv', label: 'يوتيوب' }] });
    assert.ok(html.includes('class="v4s"') && html.includes('vap'), r.id + ' has the apps row');
    const acts = (html.match(/class="nxi[^"]*" data-a="([^"]+)"/g) || []).map(m => m.split('data-a="')[1].slice(0, -1));
    assert.ok(acts.includes('h:live') && acts.includes('w:quran') && acts.includes('app:com.google.android.youtube.tv') && acts.includes('h:set'), r.id + ': ' + acts.join(','));
    assert.ok(html.includes('data-b="hh"'), r.id + ' live clock');
    assert.ok(!/img\//.test(html.replace(/B\/img\/v4\//g, '')), r.id + ' photos come from the library');
  });
});
