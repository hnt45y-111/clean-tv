import test from 'node:test';
import assert from 'node:assert/strict';
import { mkApp, PNG } from './helpers.js';

test('المحادثة: الرسائل تُخزَّن مشفّرة، وعلامات القراءة، والحذف عندي فقط', async () => {
  const t = await mkApp();
  const { m, w, conv } = await t.pair();
  const s = await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { text: 'السلام عليكم ورحمة الله' } });
  assert.equal(s.status, 200);
  const raw = (await t.db.get('SELECT body_enc FROM messages WHERE id=?', s.body.message.id)).body_enc;
  assert.ok(!raw.includes('السلام') && raw.startsWith('v1.'));
  let list = (await t.call('GET', `/v1/chats/${conv}/messages`, { token: m.token })).body;
  assert.equal(list.messages[0].read, false);
  const got = (await t.call('GET', `/v1/chats/${conv}/messages`, { token: w.token })).body;
  assert.equal(got.messages[0].text, 'السلام عليكم ورحمة الله');
  list = (await t.call('GET', `/v1/chats/${conv}/messages`, { token: m.token })).body;
  assert.equal(list.messages[0].read, true);
  // رد
  const r2 = await t.call('POST', `/v1/chats/${conv}/messages`, { token: w.token, body: { text: 'وعليكم السلام', replyTo: s.body.message.id } });
  assert.equal(r2.body.message.replyTo, s.body.message.id);
  // حذف عندي فقط
  await t.call('DELETE', `/v1/messages/${s.body.message.id}`, { token: m.token });
  assert.equal((await t.call('GET', `/v1/chats/${conv}/messages`, { token: m.token })).body.messages.length, 1);
  assert.equal((await t.call('GET', `/v1/chats/${conv}/messages`, { token: w.token })).body.messages.length, 2);
  await t.app.close();
});

test('غريب لا يقرأ محادثة غيره', async () => {
  const t = await mkApp();
  const { conv } = await t.pair();
  const x = await t.reg({ gender: 'male' });
  assert.equal((await t.call('GET', `/v1/chats/${conv}/messages`, { token: x.token })).status, 404);
  assert.equal((await t.call('POST', `/v1/chats/${conv}/messages`, { token: x.token, body: { text: 'hi' } })).status, 404);
  await t.app.close();
});

test('«المرأة تبدأ المحادثة»: الرجل ينتظر حتى تكتب هي', async () => {
  const t = await mkApp();
  const { m, w, conv } = await t.pair(true);
  const blocked = await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { text: 'مرحبا' } });
  assert.equal(blocked.status, 403); assert.equal(blocked.body.error, 'wait_for_her');
  assert.equal((await t.call('GET', `/v1/chats/${conv}/messages`, { token: m.token })).body.locked, 'wait_for_her');
  assert.equal((await t.call('POST', `/v1/chats/${conv}/messages`, { token: w.token, body: { text: 'أهلاً' } })).status, 200);
  assert.equal((await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { text: 'مرحبا' } })).status, 200);
  await t.app.close();
});

test('كشف طلب المال: تحذير للمستقبِل فقط وعلَم دون كشف المحتوى للإدارة', async () => {
  const t = await mkApp();
  const { m, w, conv } = await t.pair();
  const s = await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { text: 'ارسلي لي مبلغ عبر زين كاش' } });
  assert.equal(s.body.message.warning, null);
  const got = (await t.call('GET', `/v1/chats/${conv}/messages`, { token: w.token })).body.messages[0];
  assert.equal(got.warning, 'money');
  const adm = await t.admin();
  const log = (await t.call('GET', '/v1/admin/audit', { token: adm.token })).body;
  const e = log.entries.find((x) => x.action === 'flag.money');
  assert.ok(e); assert.ok(!JSON.stringify(e).includes('زين'));
  await t.app.close();
});

test('الصور: مشفّرة على القرص، ولمرة واحدة تُفتح مرة فقط', async () => {
  const t = await mkApp();
  const { m, w, conv } = await t.pair();
  const s = await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { type: 'image', data: PNG, oneTime: true } });
  assert.equal(s.status, 200);
  const blob = (await t.db.get('SELECT blob_id FROM messages WHERE id=?', s.body.message.id)).blob_id;
  const fs = await import('node:fs'); const path = await import('node:path');
  const onDisk = fs.readFileSync(path.join(t.cfg.dataDir, 'media', blob));
  assert.ok(!onDisk.includes(Buffer.from('PNG'))); // ليست PNG خاماً
  assert.equal((await t.call('GET', s.body.message.media, { token: m.token })).status, 403); // المُرسِل لا يعيد فتحها
  const first = await t.call('GET', s.body.message.media, { token: w.token });
  assert.equal(first.status, 200); assert.equal(first.headers['content-type'], 'image/png');
  assert.equal((await t.call('GET', s.body.message.media, { token: w.token })).status, 410);
  assert.equal((await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { type: 'image', data: 'data:text/html;base64,PGI+' } })).status, 400);
  await t.app.close();
});

test('الحظر يوقف المحادثة', async () => {
  const t = await mkApp();
  const { m, w, conv } = await t.pair();
  await t.call('PUT', `/v1/blocks/${m.id}`, { token: w.token });
  assert.equal((await t.call('POST', `/v1/chats/${conv}/messages`, { token: m.token, body: { text: 'x' } })).status, 403);
  assert.equal((await t.call('GET', '/v1/chats', { token: m.token })).body.chats.length, 0);
  await t.app.close();
});

test('«تمّ الارتباط» يلزمه تأكيد الطرفين', async () => {
  const t = await mkApp();
  const { m, w, conv } = await t.pair();
  assert.equal((await t.call('POST', `/v1/chats/${conv}/matched`, { token: m.token, body: { stars: 5 } })).body.matched, false);
  assert.equal((await t.call('POST', `/v1/chats/${conv}/matched`, { token: w.token })).body.matched, true);
  await t.app.close();
});
