import test from 'node:test';
import assert from 'node:assert/strict';
import { mkApp, PNG } from './helpers.js';
import { runRetention } from '../src/retention.js';

test('الصلاحيات: المراجع لا يملك صلاحيات المدير، ولا يصل لأرشيف المحادثات', async () => {
  const t = await mkApp();
  const mgr = await t.admin('manager'), ver = await t.admin('verifier'), mod = await t.admin('moderator');
  const u = await t.reg();
  assert.equal((await t.call('GET', '/v1/admin/users', { token: ver.token })).status, 200);
  assert.equal((await t.call('GET', '/v1/admin/reports', { token: ver.token })).status, 403);
  assert.equal((await t.call('GET', '/v1/admin/verifications', { token: mod.token })).status, 403);
  assert.equal((await t.call('GET', '/v1/admin/audit', { token: mod.token })).status, 403);
  assert.equal((await t.call('POST', '/v1/admin/codes', { token: mod.token, body: { days: 30 } })).status, 403);
  assert.equal((await t.call('GET', '/v1/admin/users', { token: u.token })).status, 401); // توكن مستخدم ≠ توكن إدارة
  assert.equal((await t.call('GET', '/v1/admin/users')).status, 401);
  const r = await t.call('POST', '/v1/admin/codes', { token: mgr.token, body: { days: 30, count: 2 } });
  assert.equal(r.body.codes.length, 2);
  // المستخدم يستعمل الكود مرة واحدة
  assert.equal((await t.call('POST', '/v1/me/redeem', { token: u.token, body: { code: r.body.codes[0] } })).body.days, 30);
  assert.equal((await t.call('POST', '/v1/me/redeem', { token: u.token, body: { code: r.body.codes[0] } })).status, 400);
  await t.app.close();
});

test('الإدارة ترى بيانات الحساب كاملة لكن كل فتح يُسجَّل في سجل التدقيق', async () => {
  const t = await mkApp();
  const mgr = await t.admin('manager');
  const u = await t.reg({ income: 900000, currency: 'IQD' });
  const r = await t.call('GET', `/v1/admin/users/${u.id}`, { token: mgr.token });
  assert.equal(r.body.user.email, u.email); assert.equal(r.body.user.income, 900000);
  assert.ok(!JSON.stringify(r.body).includes('pw_hash') && !JSON.stringify(r.body).includes('argon2')); // كلمة المرور لا تظهر لأحد
  const log = (await t.call('GET', '/v1/admin/audit', { token: mgr.token })).body;
  assert.ok(log.entries.some((e) => e.action === 'user.open' && e.target === u.id));
  assert.equal(log.chain.ok, true);
  await t.app.close();
});

test('سجل التدقيق مترابط: أي تلاعب يُكتشف', async () => {
  const t = await mkApp();
  const mgr = await t.admin('manager');
  const u = await t.reg();
  for (let i = 0; i < 3; i++) await t.call('GET', `/v1/admin/users/${u.id}`, { token: mgr.token });
  assert.equal((await t.call('GET', '/v1/admin/audit', { token: mgr.token })).body.chain.ok, true);
  await t.db.run("UPDATE audit SET actor='someone-else' WHERE seq=(SELECT MIN(seq)+1 FROM audit)");
  const c = (await t.call('GET', '/v1/admin/audit', { token: mgr.token })).body.chain;
  assert.equal(c.ok, false);
  await t.app.close();
});

test('أمر المحكمة: يحتاج موافقة مديرَين آخرَين ونافذة 24 ساعة', async () => {
  const t = await mkApp();
  const m1 = await t.admin('manager'), m2 = await t.admin('manager'), m3 = await t.admin('manager'), mod = await t.admin('moderator');
  const { m, w, conv } = await t.pair();
  await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { text: 'رسالة سرية للتحقيق' } });
  // المشرف لا يستطيع
  assert.equal((await t.call('POST', '/v1/admin/court', { token: mod.token, body: { targetUserId: m.id, scope: ['chats'], caseNo: '1/ج/2026', court: 'محكمة', judge: 'القاضي' } })).status, 403);
  const c = await t.call('POST', '/v1/admin/court', { token: m1.token, body: { targetUserId: m.id, scope: ['profile', 'chats'], caseNo: '1/ج/2026', court: 'محكمة جنح بغداد', judge: 'القاضي س' } });
  assert.equal(c.status, 200);
  const exp = (tok) => t.call('GET', `/v1/admin/court/${c.body.id}/export`, { token: tok });
  assert.equal((await exp(m1.token)).status, 403); // قبل الموافقات
  // مقدّم الطلب لا يوافق على طلبه
  assert.equal((await t.call('POST', `/v1/admin/court/${c.body.id}/decision`, { token: m1.token, body: { approve: true } })).status, 403);
  assert.equal((await t.call('POST', `/v1/admin/court/${c.body.id}/decision`, { token: m2.token, body: { approve: true } })).body.status, 'pending');
  assert.equal((await exp(m2.token)).status, 403); // موافقة واحدة لا تكفي
  assert.equal((await t.call('POST', `/v1/admin/court/${c.body.id}/decision`, { token: m3.token, body: { approve: true } })).body.status, 'active');
  const ok = await exp(m2.token);
  assert.equal(ok.status, 200);
  assert.equal(ok.body.chats[0].messages[0].text, 'رسالة سرية للتحقيق');
  assert.equal(ok.body.profile.email, m.email);
  // كل التصدير مسجّل
  const log = (await t.call('GET', '/v1/admin/audit', { token: m1.token })).body.entries;
  assert.ok(log.some((e) => e.action === 'court.export'));
  assert.ok(log.some((e) => e.action === 'court.approve'));
  // بعد 24 ساعة تنتهي النافذة
  await t.db.run('UPDATE court_requests SET window_until=? WHERE id=?', Date.now() - 1000, c.body.id);
  const late = await exp(m2.token);
  assert.equal(late.status, 403); assert.equal(late.body.error, 'court_expired');
  await t.app.close();
});

test('أمر المحكمة: الرفض يغلقه، وحجز الحساب يمنع الحذف التلقائي', async () => {
  const t = await mkApp();
  const m1 = await t.admin('manager'), m2 = await t.admin('manager');
  const u = await t.reg();
  const c = await t.call('POST', '/v1/admin/court', { token: m1.token, body: { targetUserId: u.id, scope: ['profile'], caseNo: '9/2026', court: 'محكمة', judge: 'القاضي ع' } });
  assert.equal((await t.db.get('SELECT hold FROM users WHERE id=?', u.id)).hold, 1);
  assert.equal((await t.call('POST', `/v1/admin/court/${c.body.id}/decision`, { token: m2.token, body: { approve: false } })).body.status, 'rejected');
  assert.equal((await t.call('GET', `/v1/admin/court/${c.body.id}/export`, { token: m1.token })).status, 403);
  await t.app.close();
});

test('البلاغات: الإدارة ترى الرسائل المرفقة فقط، والبلاغ الكاذب يُعاقب (3 = إيقاف)', async () => {
  const t = await mkApp();
  const mod = await t.admin('moderator');
  const { m, w, conv } = await t.pair();
  const s1 = await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { text: 'أنا أحتاج مبلغاً عاجلاً' } });
  await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { text: 'رسالة غير مرفقة' } });
  const rp = await t.call('POST', '/v1/reports', { token: w.token, body: { targetId: m.id, reason: 'money_request', messageIds: [s1.body.message.id] } });
  assert.equal(rp.status, 200);
  const det = await t.call('GET', `/v1/admin/reports/${rp.body.id}`, { token: mod.token });
  assert.equal(det.body.messages.length, 1);
  assert.equal(det.body.messages[0].text, 'أنا أحتاج مبلغاً عاجلاً');
  // لا يمكن إرفاق رسالة من محادثة لا تخصّك
  const o = await t.pair();
  const bad = await t.call('POST', '/v1/reports', { token: w.token, body: { targetId: m.id, reason: 'fraud', messageIds: [(await t.call('POST', `/v1/chats/${o.conv}/messages`, { token: o.m.token, body: { text: 'x' } })).body.message.id] } });
  assert.equal(bad.status, 400);
  // إيقاف المبلَّغ عنه
  await t.call('POST', `/v1/admin/reports/${rp.body.id}/decide`, { token: mod.token, body: { decision: 'upheld', note: 'ثبت الاحتيال', suspend: true } });
  assert.equal((await t.call('GET', '/v1/discover', { token: m.token })).status, 401); // أُنهيت جلساته فوراً
  assert.equal((await t.call('GET', '/v1/me', { token: m.token })).status, 401); // الجلسات أُنهيت
  // بلاغات كاذبة
  const liar = await t.reg({ gender: 'female' }), target = await t.reg({ gender: 'male' });
  for (let i = 0; i < 3; i++) {
    const r = await t.call('POST', '/v1/reports', { token: liar.token, body: { targetId: target.id, reason: 'other' } });
    await t.call('POST', `/v1/admin/reports/${r.body.id}/decide`, { token: mod.token, body: { decision: 'false_report', note: 'بلاغ كاذب' } });
  }
  assert.equal((await t.db.get('SELECT status FROM users WHERE id=?', liar.id)).status, 'suspended');
  await t.app.close();
});

test('الحساب الموقوف: يدخل ويقدّم طعناً، والقبول يعيد تفعيله', async () => {
  const t = await mkApp();
  const mod = await t.admin('moderator');
  const u = await t.reg();
  await t.call('POST', `/v1/admin/users/${u.id}/moderate`, { token: mod.token, body: { action: 'suspend', note: 'مخالفة' } });
  const l = await t.call('POST', '/v1/auth/login', { body: { identifier: u.email, password: 'Passw0rdOK' } });
  assert.equal(l.status, 200);
  assert.equal((await t.call('GET', '/v1/discover', { token: l.body.token })).body.error, 'suspended');
  const ap = await t.call('POST', '/v1/appeals', { token: l.body.token, body: { text: 'أعتقد أن الإيقاف كان بالخطأ، أرجو المراجعة' } });
  assert.equal(ap.status, 200);
  await t.call('POST', `/v1/admin/appeals/${ap.body.id}/decide`, { token: mod.token, body: { accept: true, note: 'مقبول' } });
  assert.equal((await t.call('GET', '/v1/discover', { token: l.body.token })).status, 200);
  await t.app.close();
});

test('توثيق الهوية اختياري: يرفعها المستخدم، المراجع يراها ويوافق → المستوى 2', async () => {
  const t = await mkApp();
  const ver = await t.admin('verifier');
  const u = await t.reg();
  assert.equal((await t.call('POST', '/v1/verification', { token: u.token, body: { idImage: PNG } })).status, 400);
  const r = await t.call('POST', '/v1/verification', { token: u.token, body: { idImage: PNG, selfie: PNG } });
  assert.equal(r.status, 200);
  const q = await t.call('GET', '/v1/admin/verifications', { token: ver.token });
  assert.equal(q.body.items.length, 1);
  assert.equal((await t.call('GET', `/v1/admin/verifications/${r.body.id}/id`, { token: ver.token })).status, 200);
  await t.call('POST', `/v1/admin/verifications/${r.body.id}/decide`, { token: ver.token, body: { approve: true } });
  assert.equal((await t.call('GET', '/v1/me', { token: u.token })).body.user.level, 2);
  const log = (await t.call('GET', '/v1/admin/audit', { token: (await t.admin('manager')).token })).body.entries;
  assert.ok(log.some((e) => e.action === 'verify.view.id'));
  await t.app.close();
});

test('كشف تعدد الحسابات على جهاز واحد', async () => {
  const t = await mkApp();
  const mgr = await t.admin('manager');
  for (let i = 0; i < 3; i++) await t.reg({ _h: { 'x-device-id': 'same-phone' } });
  await t.reg({ _h: { 'x-device-id': 'other-phone' } });
  const r = await t.call('GET', '/v1/admin/multi-device', { token: mgr.token });
  assert.equal(r.body.devices.length, 1); assert.equal(r.body.devices[0].accounts, 3);
  await t.app.close();
});

test('إغلاق الحساب والاحتفاظ: تُحذف البيانات والملفات بعد المدة، لا قبلها', async () => {
  const t = await mkApp();
  const u = await t.reg();
  const ph = await t.call('PUT', '/v1/me/photo', { token: u.token, body: { image: PNG } });
  const blob = (await t.db.get('SELECT photo_blob FROM users WHERE id=?', u.id)).photo_blob;
  assert.ok(t.cx.getBlob(blob));
  assert.equal((await t.call('POST', '/v1/me/close', { token: u.token, body: { password: 'خطأ' } })).status, 401);
  assert.equal((await t.call('POST', '/v1/me/close', { token: u.token, body: { password: 'Passw0rdOK' } })).status, 200);
  assert.equal((await t.call('GET', '/v1/me', { token: u.token })).status, 401);
  assert.equal((await runRetention(t.app.ctx)).purged, 0); // لم تنتهِ المدة
  assert.equal((await runRetention(t.app.ctx, Date.now() + 181 * 86400000)).purged, 1);
  assert.equal(await t.db.get('SELECT 1 x FROM users WHERE id=?', u.id), undefined);
  assert.equal(t.cx.getBlob(blob), null);
  await t.app.close();
});

test('الاحتفاظ لا يحذف حساباً عليه أمر قضائي', async () => {
  const t = await mkApp();
  const m1 = await t.admin('manager');
  const u = await t.reg();
  await t.call('POST', '/v1/admin/court', { token: m1.token, body: { targetUserId: u.id, scope: ['profile'], caseNo: '5/2026', court: 'محكمة', judge: 'القاضي ع' } });
  await t.call('POST', '/v1/me/close', { token: u.token, body: { password: 'Passw0rdOK' } });
  assert.equal((await runRetention(t.app.ctx, Date.now() + 400 * 86400000)).purged, 0);
  await t.app.close();
});
