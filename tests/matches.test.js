const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const vm = require('vm');

function load() {
  const window = {};
  const ctx = { window, document: { getElementById: () => null }, localStorage: { getItem: () => null }, setTimeout, clearTimeout, setInterval, clearInterval, Promise, Date, JSON, Math, String };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname + '/../CleanTV/app/src/main/assets/matches.js', 'utf8'), ctx);
  return window.Matches;
}

test('matches: yallakora match centre gives teams, channel and match link', () => {
  const M = load();
  const html = '<div class="liItem finish"><a href="/match/123/x"><div class="teamA"><p>ريال مدريد</p></div><div class="MResult"></div>' +
    '<div class="teamB"><p>برشلونة</p></div><div class="channel icon-channel">beIN SPORTS 1 HD</div></a></div>' +
    '<div class="liItem"><div class="teamA"><p>الشرطة</p></div><div class="teamB"><p>الزوراء</p></div></div>';
  const l = M._parse(html);
  assert.strictEqual(l.length, 2);
  assert.strictEqual(l[0].ch, 'beIN SPORTS 1 HD');
  assert.strictEqual(l[0].href, 'https://www.yallakora.com/match/123/x');
  assert.strictEqual(l[1].ch, '');
});

test('matches: a page with another shape gives nothing instead of failing', () => {
  assert.strictEqual(load()._parse('<html><body>تغيرت الصفحة</body></html>').length, 0);
});
