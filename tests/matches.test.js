const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const vm = require('vm');

function load() {
  const window = {};
  const ctx = { window, document: { getElementById: () => null }, localStorage: { getItem: () => null }, setTimeout, clearTimeout, setInterval, clearInterval, Promise, Date, JSON, Math, String, RegExp };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(__dirname + '/../CleanTV/app/src/main/assets/matches.js', 'utf8'), ctx);
  return window.Matches._p;
}

/* trimmed copies of Yallakora's real markup (December 2026) */
const DAY = '<div class="3033 matchCard matchesList"><div class="title"><a class="tourTitle" href="/tour/93/x"><div class="imgCntnr"> <img src="https://m.example/tour\\pl.webp" alt="" /></div><h2> الدوري الإنجليزي </h2></a>' +
  '<a class="more" title="ترتيب الفرق" href="/tour-standing/93/abc)#Matches-Standing">ترتيب الفرق</a></div><div class="ul">' +
  '<div liveScoreMatchId="115060" class="item finish liItem"><a href="/epl/3033/match/115060/x#MC_MatcheDetails"><div class="allData"><div class="channel icon-channel">beIN SPORTS 5</div>' +
  '<div class="topData"><div class="date">الأسبوع الخامس عشر </div><div class="matchStatus"> <span>انتهت</span> </div></div><div class="teamCntnr"><div class="teamsData">' +
  '<div class="teams teamA"><img src="https://m.example/120\\2019\\ipswich.jpg" alt="" /> <p>إيبسويتش تاون</p></div>' +
  '<div class="MResult"><span class="score">0</span><span>-</span><span class="score">3</span><span class="time">17:00</span></div>' +
  '<div class="teams teamB"><img src="https://m.example/new castle.jpg" alt="" /> <p>نيوكاسل</p></div></div></div></div></a></div>' +
  '<div liveScoreMatchId="115099" class="item future liItem"><a href="/epl/3033/match/115099/y"><div class="allData"><div class="channel icon-channel"></div><div class="topData"><div class="date">الأسبوع 16</div><div class="matchStatus"><span>لم تبدأ</span></div></div>' +
  '<div class="teams teamA"><img src="a.png"><p>ليفربول</p></div><div class="MResult"><span class="score">-</span><span>-</span><span class="score">-</span><span class="time">22:00</span></div><div class="teams teamB"><img src="b.png"><p>أرسنال</p></div></div></a></div></div></div>';

test('matches: the day page gives league, teams, score, channel, round, links and logos', () => {
  const l = load().day(DAY, new Date(2026, 11, 12, 12));
  assert.strictEqual(l.length, 2);
  const e = l[0];
  assert.strictEqual(e.lg, 'الدوري الإنجليزي');
  assert.strictEqual(e.a.n, 'إيبسويتش تاون'); assert.strictEqual(e.b.n, 'نيوكاسل');
  assert.strictEqual(e.sa, 0); assert.strictEqual(e.sb, 3); assert.strictEqual(e.state, 'post');
  assert.strictEqual(e.ch, 'beIN SPORTS 5'); assert.strictEqual(e.round, 'الأسبوع الخامس عشر');
  assert.strictEqual(e.href, 'https://www.yallakora.com/epl/3033/match/115060/x');
  assert.strictEqual(e.stUrl, 'https://www.yallakora.com/tour-standing/93/abc');
  assert.strictEqual(e.a.img, 'https://m.example/120/2019/ipswich.jpg');
  assert.strictEqual(e.b.img, 'https://m.example/new%20castle.jpg');
  assert.strictEqual(l[1].state, 'pre'); assert.strictEqual(l[1].sa, null); assert.strictEqual(l[1].ch, '');
});

test('matches: Cairo times become real instants (winter +2, summer +3)', () => {
  const P = load();
  assert.strictEqual(new Date(P.kickoff(new Date(2026, 11, 12, 12), '17:00')).toISOString(), '2026-12-12T15:00:00.000Z');
  assert.strictEqual(new Date(P.kickoff(new Date(2026, 6, 12, 12), '17:00')).toISOString(), '2026-07-12T14:00:00.000Z');
});

test('matches: scorers go to the right team', () => {
  const h = '<div class="team teamA playerScorers"> </div><div class="resultDiv playerScorers"> </div><div class="team teamB playerScorers"><div class="matchScorer">' +
    '<div class="goal icon-goal "><span class="playerName">باردو</span> <span class="time">1</span> <span class="time">7</span></div>' +
    '<div class="goal icon-goal owngoal"><span class="playerName">اوشيه</span> <span class="time">10</span></div></div></div></div></li></div><div class="tabs">';
  const g = load().match(h).goals;
  assert.strictEqual(g.length, 2);
  assert.strictEqual(g[0].home, false); assert.strictEqual(g[0].min, '1، 7');
  assert.strictEqual(g[1].og, true);
});

test('matches: line-ups, coaches and formation', () => {
  const pl = (n, x) => '<li><a href="#"><div class="playerNum">' + n + '</div> <p class="playerName">' + x + '</p></a></li>';
  const h = '<div class="formation"><div class="teamA form442 0"></div><div class="teamB form4231 0"></div></div><h3>الأساسي</h3><div class="teamList"><div class="teamA"><div class="matchSquad main"><ul>' + pl(1, 'أ1') + pl(2, 'أ2') +
    '</ul></div></div><div class="teamB"><div class="matchSquad main"><ul>' + pl(9, 'ب9') + '</ul></div></div></div><h3>الإحتياطي</h3><div class="teamList"><div class="teamA"><div class="matchSquad sub"><ul>' + pl(12, 'أ12') +
    '</ul></div></div><div class="teamB"><div class="matchSquad sub"><ul>' + pl(13, 'ب13') + pl(14, 'ب14') + '</ul></div></div></div><h3>المدرب</h3><p class="coach"><span>مدرب أ </span></p><p class="coach"><span>مدرب ب</span></p>';
  const s = load().squad(h);
  assert.strictEqual(s.a.form, '4-4-2'); assert.strictEqual(s.b.form, '4-2-3-1');
  assert.strictEqual(s.a.main.length, 2); assert.strictEqual(s.b.main.length, 1);
  assert.strictEqual(s.a.sub.length, 1); assert.strictEqual(s.b.sub.length, 2);
  assert.strictEqual(s.a.coach, 'مدرب أ'); assert.strictEqual(s.b.coach, 'مدرب ب');
});

test('matches: statistics and the league table', () => {
  const P = load();
  const st = P.stats('<li> <div class="team teamA"> 0 </div> <div class="desc">الأهداف</div> <div class="team teamB"> 3 </div> </li>');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st)), [{ k: 'الأهداف', a: '0', b: '3' }]);
  const row = '<div class="wRow" tourid="1"> <div class="item arrng"> 1 </div> <div class="item team"> <a href="#"><img src="x\\a.jpg" alt="" /> <p>أرسنال</p></a></div>' +
    ['14', '9', '4', '1', '21', '11', '31'].map(v => '<div class="item dtls"> ' + v + ' </div>').join('') + '</div>';
  const t = P.table(row);
  assert.strictEqual(t.length, 1); assert.strictEqual(t[0].n, 'أرسنال'); assert.strictEqual(t[0].pts, '31'); assert.strictEqual(t[0].img, 'x/a.jpg');
});

test('matches: a page with another shape gives nothing instead of failing', () => {
  const P = load();
  assert.strictEqual(P.day('<html><body>تغيرت الصفحة</body></html>', new Date()).length, 0);
  assert.strictEqual(P.table('<html></html>').length, 0);
});
