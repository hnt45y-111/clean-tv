import test from 'node:test';
import assert from 'node:assert/strict';
import { mkApp, PNG } from './helpers.js';

test('الاستكشاف: الجنس الآخر فقط، المحظور لا يظهر، والفلاتر تعمل', async () => {
  const t = await mkApp();
  const m = await t.reg({ gender: 'male' });
  const w1 = await t.reg({ gender: 'female', age: 24, city: 'بغداد' });
  const w2 = await t.reg({ gender: 'female', age: 40, marital: 'divorced', children: 2, city: 'البصرة' });
  await t.reg({ gender: 'male' });
  let r = await t.call('GET', '/v1/discover', { token: m.token });
  assert.equal(r.body.users.length, 2);
  assert.ok(r.body.users.every((u) => u.gender === 'female'));
  r = await t.call('GET', '/v1/discover?ageMax=30', { token: m.token });
  assert.deepEqual(r.body.users.map((u) => u.id), [w1.id]);
  r = await t.call('GET', '/v1/discover?hasChildren=yes', { token: m.token });
  assert.deepEqual(r.body.users.map((u) => u.id), [w2.id]);
  r = await t.call('GET', '/v1/discover?city=' + encodeURIComponent('بغداد'), { token: m.token });
  assert.equal(r.body.users.length, 1);
  await t.call('PUT', `/v1/blocks/${w1.id}`, { token: m.token });
  r = await t.call('GET', '/v1/discover', { token: m.token });
  assert.ok(!r.body.users.some((u) => u.id === w1.id));
  // الحظر متبادل: هي أيضاً لا تراه
  r = await t.call('GET', '/v1/discover', { token: w1.token });
  assert.ok(!r.body.users.some((u) => u.id === m.id));
  assert.equal((await t.call('GET', `/v1/users/${m.id}`, { token: w1.token })).status, 404);
  await t.app.close();
});

test('الخصوصية: الدخل مخفي افتراضياً، وآخر ظهور يُخفى بالإعداد', async () => {
  const t = await mkApp();
  const m = await t.reg({ gender: 'male' });
  const w = await t.reg({ gender: 'female', income: 1500000, currency: 'IQD', height: 165 });
  let v = (await t.call('GET', `/v1/users/${w.id}`, { token: m.token })).body.user;
  assert.equal(v.income, null); assert.equal(v.height, 165);
  assert.equal(typeof v.lastSeen, 'number');
  await t.call('PATCH', '/v1/me/settings', { token: w.token, body: { showIncome: true, showLastSeen: false, showOnline: false } });
  v = (await t.call('GET', `/v1/users/${w.id}`, { token: m.token })).body.user;
  assert.equal(v.income, 1500000); assert.equal(v.lastSeen, null); assert.equal(v.online, null);
  const bad = await t.call('PATCH', '/v1/me/settings', { token: w.token, body: { photoVisibility: 'everyone' } });
  assert.equal(bad.status, 400);
  await t.app.close();
});

test('الصورة الشخصية: رفع/حذف، وصلاحية «أشخاص معينون»', async () => {
  const t = await mkApp();
  const m = await t.reg({ gender: 'male' }), m2 = await t.reg({ gender: 'male' });
  const w = await t.reg({ gender: 'female' });
  let r = await t.call('PUT', '/v1/me/photo', { token: w.token, body: { image: 'data:image/png;base64,AAAA' } });
  assert.equal(r.status, 400);
  r = await t.call('PUT', '/v1/me/photo', { token: w.token, body: { image: PNG } });
  assert.equal(r.status, 200); assert.ok(r.body.user.photo);
  assert.equal((await t.call('GET', r.body.user.photo, { token: m.token })).status, 200);
  await t.call('PATCH', '/v1/me/settings', { token: w.token, body: { photoVisibility: 'allowed' } });
  assert.equal((await t.call('GET', `/v1/users/${w.id}/photo`, { token: m.token })).status, 403);
  assert.equal((await t.call('GET', `/v1/users/${w.id}`, { token: m.token })).body.user.photoLocked, true);
  await t.call('PUT', `/v1/me/photo-allow/${m.id}`, { token: w.token });
  assert.equal((await t.call('GET', `/v1/users/${w.id}/photo`, { token: m.token })).status, 200);
  assert.equal((await t.call('GET', `/v1/users/${w.id}/photo`, { token: m2.token })).status, 403);
  r = await t.call('DELETE', '/v1/me/photo', { token: w.token });
  assert.equal(r.body.user.photo, null);
  assert.equal((await t.call('GET', `/v1/users/${w.id}/photo`, { token: m.token })).status, 404);
  await t.app.close();
});

test('الطلبات: حد 3 يومياً للحساب الجديد، 10 للموثّق بالهوية', async () => {
  const t = await mkApp();
  const m = await t.reg({ gender: 'male' });
  const ws = [];
  for (let i = 0; i < 5; i++) ws.push(await t.reg({ gender: 'female' }));
  for (let i = 0; i < 3; i++) assert.equal((await t.call('POST', '/v1/requests', { token: m.token, body: { to: ws[i].id } })).status, 200);
  let r = await t.call('POST', '/v1/requests', { token: m.token, body: { to: ws[3].id } });
  assert.equal(r.status, 429); assert.equal(r.body.error, 'daily_limit');
  await t.db.run('UPDATE users SET level=2 WHERE id=?', m.id);
  r = await t.call('POST', '/v1/requests', { token: m.token, body: { to: ws[3].id } });
  assert.equal(r.status, 200);
  assert.equal((await t.call('POST', '/v1/requests', { token: m.token, body: { to: ws[3].id } })).body.error, 'pending');
  // نفس الجنس غير مسموح
  const m2 = await t.reg({ gender: 'male' });
  assert.equal((await t.call('POST', '/v1/requests', { token: m.token, body: { to: m2.id } })).status, 404);
  await t.app.close();
});

test('الطلب: «للموثّقين فقط» يمنع غير الموثّق، والقبول ينشئ محادثة', async () => {
  const t = await mkApp();
  const m = await t.reg({ gender: 'male' }), w = await t.reg({ gender: 'female' });
  await t.call('PATCH', '/v1/me/settings', { token: w.token, body: { verifiedOnlyMessages: true } });
  assert.equal((await t.call('POST', '/v1/requests', { token: m.token, body: { to: w.id } })).body.error, 'verified_only');
  await t.db.run('UPDATE users SET level=1 WHERE id=?', m.id);
  const rq = await t.call('POST', '/v1/requests', { token: m.token, body: { to: w.id } });
  assert.equal(rq.status, 200);
  assert.equal((await t.call('POST', `/v1/requests/${rq.body.id}/accept`, { token: m.token })).status, 403); // المُرسِل لا يقبل
  const ac = await t.call('POST', `/v1/requests/${rq.body.id}/accept`, { token: w.token });
  assert.ok(ac.body.conversationId);
  assert.equal((await t.call('GET', '/v1/chats', { token: m.token })).body.chats.length, 1);
  await t.app.close();
});

test('المنشورات: أنماط التعليق الأربعة', async () => {
  const t = await mkApp();
  const a = await t.reg({ gender: 'female' });
  const [x, y, z] = [await t.reg({ gender: 'male' }), await t.reg({ gender: 'male' }), await t.reg({ gender: 'male' })];
  await t.call('PUT', `/v1/favorites/${x.id}`, { token: a.token }); // x «مضاف»
  const mk = async (body) => (await t.call('POST', '/v1/posts', { token: a.token, body: { body: 'منشور', ...body } })).body.post;
  const pAll = await mk({ commentMode: 'all' });
  const pAdded = await mk({ commentMode: 'added' });
  const pChosen = await mk({ commentMode: 'chosen', allowed: [y.id] });
  const pNone = await mk({ commentMode: 'none' });
  const can = async (u, p) => (await t.call('POST', `/v1/posts/${p.id}/comments`, { token: u.token, body: { body: 'تعليق' } })).status === 200;
  assert.deepEqual([await can(z, pAll), await can(x, pAdded), await can(z, pAdded), await can(y, pChosen), await can(z, pChosen), await can(x, pNone), await can(a, pNone)],
    [true, true, false, true, false, false, true]);
  // الواجهة تعرف إن كان المستخدم يستطيع التعليق
  const feed = (await t.call('GET', '/v1/posts', { token: z.token })).body.posts;
  assert.equal(feed.find((p) => p.id === pChosen.id).canComment, false);
  // صاحب المنشور يحذف تعليق غيره
  const cs = (await t.call('GET', `/v1/posts/${pAll.id}/comments`, { token: a.token })).body.comments;
  assert.equal(cs[0].canDelete, true);
  assert.equal((await t.call('DELETE', `/v1/comments/${cs[0].id}`, { token: z.token })).status, 200); // كاتبه
  // تغيير الخيار بعد النشر + الافتراضي من الإعدادات
  await t.call('PATCH', `/v1/posts/${pNone.id}`, { token: a.token, body: { commentMode: 'all' } });
  assert.equal(await can(z, pNone), true);
  await t.call('PATCH', '/v1/me/settings', { token: a.token, body: { commentDefault: 'none' } });
  assert.equal((await mk({})).commentMode, 'none');
  assert.equal((await t.call('PATCH', `/v1/posts/${pAll.id}`, { token: z.token, body: { commentMode: 'all' } })).status, 403);
  await t.app.close();
});
