import { fail, need, now, str, uuid, parseMedia, jparse } from '../util.js';

export const REPORT_REASONS = ['fraud', 'money_request', 'harassment', 'fake_profile', 'indecent', 'other'];

export default function (app, ctx) {
  const { db, cx } = ctx;

  app.post('/v1/reports', { preHandler: app.auth }, async (req) => {
    const b = req.body || {}, me = req.user;
    need(REPORT_REASONS.includes(b.reason), 400, 'bad_reason', 'سبب البلاغ غير صالح');
    const target = await db.get('SELECT id FROM users WHERE id=?', b.targetId);
    need(target && target.id !== me.id, 404, 'not_found', 'المستخدم غير موجود');
    // الرسائل المرفقة بالبلاغ يوافق المُبلِّغ على عرضها للإدارة، ولا غيرها
    let mids = [];
    if (Array.isArray(b.messageIds) && b.messageIds.length) {
      mids = b.messageIds.slice(0, 20);
      for (const m of mids) need(await db.get(`SELECT 1 FROM messages m JOIN conversations c ON c.id=m.conv_id
        WHERE m.id=? AND (c.user_a=? OR c.user_b=?) AND (c.user_a=? OR c.user_b=?)`, m, me.id, me.id, target.id, target.id), 400, 'bad_message', 'رسالة غير صالحة');
    }
    const id = uuid();
    await db.run('INSERT INTO reports(id,reporter_id,target_id,reason,details,message_ids,post_id,created_at) VALUES(?,?,?,?,?,?,?,?)',
      id, me.id, target.id, b.reason, str(b.details, { max: 1000, field: 'details' }) || null, JSON.stringify(mids), b.postId || null, now());
    return { id, notice: 'البلاغ الكاذب يعرّض صاحبه للعقوبة.' };
  });

  app.get('/v1/reports/mine', { preHandler: app.auth }, async (req) => ({
    reports: await db.all('SELECT id,reason,status,created_at FROM reports WHERE reporter_id=? ORDER BY created_at DESC', req.user.id),
  }));

  // الطعن: متاح حتى للحساب الموقوف
  app.post('/v1/appeals', { preHandler: app.authAny }, async (req) => {
    need(req.user.status === 'suspended', 400, 'not_suspended', 'الطعن للحسابات الموقوفة فقط');
    need(!await db.get("SELECT 1 FROM appeals WHERE user_id=? AND status='open'", req.user.id), 409, 'pending', 'لديك طعن قيد المراجعة');
    const id = uuid();
    await db.run('INSERT INTO appeals(id,user_id,text,created_at) VALUES(?,?,?,?)', id, req.user.id, str(req.body?.text, { min: 10, max: 2000, field: 'text' }), now());
    return { id };
  });
  app.get('/v1/appeals/mine', { preHandler: app.authAny }, async (req) => ({
    appeals: await db.all('SELECT id,status,note,created_at,decided_at FROM appeals WHERE user_id=? ORDER BY created_at DESC', req.user.id),
  }));

  app.post('/v1/tickets', { preHandler: app.authAny }, async (req) => {
    const id = uuid();
    await db.run('INSERT INTO tickets(id,user_id,subject,body,created_at) VALUES(?,?,?,?,?)', id, req.user.id,
      str(req.body?.subject, { min: 3, max: 120, field: 'subject' }), str(req.body?.body, { min: 5, max: 2000, field: 'body' }), now());
    return { id };
  });
  app.get('/v1/tickets', { preHandler: app.authAny }, async (req) => ({
    tickets: await db.all('SELECT id,subject,body,status,reply,created_at,answered_at FROM tickets WHERE user_id=? ORDER BY created_at DESC', req.user.id),
  }));

  // توثيق الهوية (اختياري): هوية + سيلفي حي، تُشفَّر وتراجعها الإدارة
  app.post('/v1/verification', { preHandler: app.auth }, async (req) => {
    need(req.user.level < 2, 409, 'already', 'حسابك موثّق بالفعل');
    need(!await db.get("SELECT 1 FROM verifications WHERE user_id=? AND status='pending'", req.user.id), 409, 'pending', 'طلبك قيد المراجعة');
    const a = parseMedia(req.body?.idImage, 'image'), s = parseMedia(req.body?.selfie, 'image');
    const id = uuid();
    await db.run('INSERT INTO verifications(id,user_id,id_blob,selfie_blob,created_at) VALUES(?,?,?,?,?)', id, req.user.id, cx.putBlob(a.buf, a.mime), cx.putBlob(s.buf, s.mime), now());
    return { id, status: 'pending' };
  });
  app.get('/v1/verification', { preHandler: app.auth }, async (req) => ({
    level: req.user.level,
    latest: await db.get('SELECT id,status,note,created_at,decided_at FROM verifications WHERE user_id=? ORDER BY created_at DESC LIMIT 1', req.user.id) || null,
  }));
}
