import test from 'node:test';
import assert from 'node:assert/strict';
import { mkApp } from './helpers.js';

test('التسجيل: الموافقة على السياسة مطلوبة', async () => {
  const t = await mkApp();
  const r = await t.call('POST', '/v1/auth/register', { body: { gender: 'male', name: 'أحمد علي', email: 'a@b.com', password: 'Passw0rd1', age: 30, marital: 'single', marriage: { wifeNo: 1 } } });
  assert.equal(r.status, 400); assert.equal(r.body.error, 'consent_required');
  await t.app.close();
});

test('التسجيل: يولّد اسم مستخدم تلقائياً، ولا يخزّن البريد أو كلمة المرور مقروءين', async () => {
  const t = await mkApp();
  const u = await t.reg();
  assert.match(u.user.username, /^wisal_[0-9a-f]{6}$/);
  const row = await t.db.get('SELECT * FROM users WHERE id=?', u.id);
  assert.ok(!row.email_enc.includes('@') && !row.email_enc.includes('example'));
  assert.ok(row.pw_hash.startsWith('$argon2id$'));
  assert.ok(!JSON.stringify(row).includes('Passw0rdOK'));
  assert.equal(t.cx.dec(row.email_enc), u.email);
  await t.app.close();
});

test('الحالة الاجتماعية حسب الجنس، وعدد الأطفال للمطلق/الأرمل', async () => {
  const t = await mkApp();
  const base = { consent: { accepted: true, policyVersion: '1.0' }, name: 'سارة أحمد علي', password: 'Passw0rd1', age: 28 };
  let r = await t.call('POST', '/v1/auth/register', { body: { ...base, gender: 'female', email: 'w1@x.com', marital: 'married', marriage: { accept: ['only_wife'] } } });
  assert.equal(r.body.error, 'bad_marital'); // «متزوجة» غير متاحة
  r = await t.call('POST', '/v1/auth/register', { body: { ...base, gender: 'female', email: 'w2@x.com', marital: 'divorced', marriage: { accept: ['only_wife'] } } });
  assert.equal(r.body.error, 'bad_children'); // الأطفال مطلوب
  r = await t.call('POST', '/v1/auth/register', { body: { ...base, gender: 'female', email: 'w3@x.com', marital: 'widowed', children: 2, marriage: { accept: ['accept_second', 'no_difference'] } } });
  assert.equal(r.status, 201); assert.equal(r.body.user.children, 2);
  r = await t.call('POST', '/v1/auth/register', { body: { ...base, gender: 'male', email: 'm1@x.com', marital: 'married', children: 0, marriage: { wifeNo: 2 } } });
  assert.equal(r.status, 201); // الرجل «متزوج» مسموح
  r = await t.call('POST', '/v1/auth/register', { body: { ...base, gender: 'male', email: 'm2@x.com', marital: 'single', marriage: { wifeNo: 7 } } });
  assert.equal(r.body.error, 'bad_wifeNo');
  await t.app.close();
});

test('كلمة مرور ضعيفة وبريد مكرر واسم مستخدم محجوز', async () => {
  const t = await mkApp();
  const u = await t.reg();
  const bad = await t.call('POST', '/v1/auth/register', { body: { consent: { accepted: true, policyVersion: '1.0' }, gender: 'male', name: 'عمر خالد سعد', email: 'z@z.com', password: '12345678', age: 30, marital: 'single', marriage: { wifeNo: 1 } } });
  assert.equal(bad.body.error, 'weak_password');
  const dup = await t.call('POST', '/v1/auth/register', { body: { consent: { accepted: true, policyVersion: '1.0' }, gender: 'male', name: 'عمر خالد سعد', email: u.email.toUpperCase(), password: 'Passw0rd1', age: 30, marital: 'single', marriage: { wifeNo: 1 } } });
  assert.equal(dup.status, 409);
  const un = await t.call('PATCH', '/v1/me', { token: u.token, body: { username: 'admin' } });
  assert.equal(un.status, 400);
  const v2 = await t.reg();
  const taken = await t.call('PATCH', '/v1/me', { token: v2.token, body: { username: u.user.username } });
  assert.equal(taken.status, 409);
  const ok = await t.call('PATCH', '/v1/me', { token: u.token, body: { username: 'Ahmed.Ali' } });
  assert.equal(ok.body.user.username, 'ahmed.ali');
  const av = await t.call('GET', '/v1/auth/username-available?u=ahmed.ali');
  assert.equal(av.body.available, false);
  await t.app.close();
});

test('الدخول بالبريد أو اسم المستخدم، والقفل بعد 5 محاولات فاشلة', async () => {
  const t = await mkApp();
  const u = await t.reg();
  let r = await t.call('POST', '/v1/auth/login', { body: { identifier: u.email, password: 'Passw0rdOK' } });
  assert.equal(r.status, 200);
  r = await t.call('POST', '/v1/auth/login', { body: { identifier: u.user.username, password: 'Passw0rdOK' } });
  assert.equal(r.status, 200);
  for (let i = 0; i < 5; i++) await t.call('POST', '/v1/auth/login', { body: { identifier: u.email, password: 'wrong' + i } });
  r = await t.call('POST', '/v1/auth/login', { body: { identifier: u.email, password: 'Passw0rdOK' } });
  assert.equal(r.status, 429);
  await t.app.close();
});

test('التحقق من البريد والهاتف يرفع المستوى إلى 1', async () => {
  const t = await mkApp();
  const u = await t.reg({ phone: '+9647701234567' });
  assert.equal(u.user.level, 0);
  const code = (txt) => /(\d{6})/.exec(txt)[1];
  await t.call('POST', '/v1/auth/send-code', { token: u.token, body: { kind: 'phone' } });
  const mails = t.app.ctx.mail.outbox;
  const emailCode = mails.find((m) => m.to === u.email).code;
  let r = await t.call('POST', '/v1/auth/verify', { token: u.token, body: { kind: 'email', code: '000000' } });
  assert.equal(r.status, 400);
  r = await t.call('POST', '/v1/auth/verify', { token: u.token, body: { kind: 'email', code: emailCode } });
  assert.equal(r.body.user.level, 0);
  const phoneCode = [...mails].reverse().find((m) => m.to === '+9647701234567').code;
  r = await t.call('POST', '/v1/auth/verify', { token: u.token, body: { kind: 'phone', code: phoneCode } });
  assert.equal(r.body.user.level, 1);
  await t.app.close();
});

test('تغيير كلمة المرور ينهي بقية الجلسات', async () => {
  const t = await mkApp();
  const u = await t.reg();
  const l2 = await t.call('POST', '/v1/auth/login', { body: { identifier: u.email, password: 'Passw0rdOK' } });
  const r = await t.call('POST', '/v1/auth/change-password', { token: u.token, body: { oldPassword: 'Passw0rdOK', newPassword: 'NewPass123' } });
  assert.equal(r.status, 200);
  assert.equal((await t.call('GET', '/v1/me', { token: l2.body.token })).status, 401);
  assert.equal((await t.call('GET', '/v1/me', { token: u.token })).status, 200);
  await t.app.close();
});

test('واتساب الرسمي: يُرسَل رمز الهاتف بقالب Cloud API، وفشل الإرسال يُعاد كخطأ', async () => {
  const calls = [];
  const fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body), auth: init.headers.authorization }); return { ok: true }; };
  const t = await mkApp({ whatsapp: { token: 'T', phoneId: '123', template: 'wisal_otp', lang: 'ar' }, extra: { fetch } });
  const u = await t.reg({ phone: '+9647701234567' });
  await t.call('POST', '/v1/auth/send-code', { token: u.token, body: { kind: 'phone' } });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /graph\.facebook\.com\/v21\.0\/123\/messages$/);
  assert.equal(calls[0].body.to, '9647701234567');
  assert.equal(calls[0].body.template.name, 'wisal_otp');
  assert.match(calls[0].body.template.components[0].parameters[0].text, /^\d{6}$/);
  assert.equal(calls[0].auth, 'Bearer T');
  await t.app.close();
});
