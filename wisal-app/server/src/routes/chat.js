import { fail, need, now, str, uuid, parseMedia } from '../util.js';
import { settingsOf } from '../profile.js';

// كلمات توحي بطلب مال/احتيال — تُنبَّه الجهة المستقبِلة ويُسجَّل علَم (دون كشف المحتوى للإدارة)
const MONEY = /(حوال[ةه]|تحويل|ارسل(ي)?\s*(لي)?\s*(مبلغ|فلوس|رصيد)|رصيد|كارت\s*(شحن|الشحن)|بطاق[ةه]\s*(ماستر|بنك)|زين\s*كاش|ماستر\s*كارد|سوبر\s*كي|آسيا\s*حوالة|قرض|سلف[ةه]|ادفع|western\s*union|paypal|bitcoin|usdt|otp|رمز\s*التحقق)/i;

export default function (app, ctx) {
  const { db, cx } = ctx;
  const P = ctx.profiles;
  const fresh = async (id) => db.get('SELECT * FROM users WHERE id=?', id);
  const side = (c, uid) => (c.user_a === uid ? 'a' : 'b');

  async function conv(id, uid) {
    const c = await db.get('SELECT * FROM conversations WHERE id=?', id);
    need(c && (c.user_a === uid || c.user_b === uid), 404, 'not_found', 'المحادثة غير موجودة');
    return c;
  }
  const other = (c, uid) => (c.user_a === uid ? c.user_b : c.user_a);

  function view(m, c, me) {
    const s = side(c, me);
    return {
      id: m.id, mine: m.sender_id === me, type: m.type, createdAt: m.created_at,
      text: m.type === 'text' ? cx.dec(m.body_enc) : (m.body_enc ? cx.dec(m.body_enc) : null),
      media: m.blob_id ? `/v1/messages/${m.id}/media` : null, duration: m.duration, oneTime: !!m.one_time,
      opened: !!m.opened_at, replyTo: m.reply_to, read: !!m.read_at,
      // ملاحظة: علَم الاحتيال يُعرض للمستقبِل فقط ليُحذَّر
      warning: m.flag && m.sender_id !== me ? m.flag : null,
    };
  }

  app.get('/v1/chats', { preHandler: app.auth }, async (req) => {
    const me = req.user.id;
    const rows = await db.all('SELECT * FROM conversations WHERE user_a=? OR user_b=? ORDER BY created_at DESC', me, me);
    const out = [];
    for (const c of rows) {
      const o = await fresh(other(c, me));
      if (!o || o.status === 'closed' || await ctx.blockedEither(me, o.id)) continue;
      const delCol = side(c, me) === 'a' ? 'del_a' : 'del_b';
      const last = await db.get(`SELECT * FROM messages WHERE conv_id=? AND ${delCol}=0 ORDER BY created_at DESC LIMIT 1`, c.id);
      const unread = (await db.get(`SELECT COUNT(*) n FROM messages WHERE conv_id=? AND sender_id<>? AND read_at IS NULL AND ${delCol}=0`, c.id, me)).n;
      out.push({ id: c.id, user: await P.publicView(o, me), unread, last: last ? view(last, c, me) : null, matched: c.matched === 3, createdAt: c.created_at });
    }
    out.sort((x, y) => (y.last?.createdAt || y.createdAt) - (x.last?.createdAt || x.createdAt));
    return { chats: out };
  });

  app.get('/v1/chats/:id/messages', { preHandler: app.auth }, async (req) => {
    const c = await conv(req.params.id, req.user.id);
    const delCol = side(c, req.user.id) === 'a' ? 'del_a' : 'del_b';
    const before = Number(req.query.before) || now() + 1;
    const rows = (await db.all(`SELECT * FROM messages WHERE conv_id=? AND ${delCol}=0 AND created_at<? ORDER BY created_at DESC LIMIT ?`, c.id, before, Math.min(Number(req.query.limit) || 50, 100))).reverse();
    // تأكيد القراءة (علامتا الصح) إن كان القارئ يسمح بها
    if (settingsOf(req.user).readReceipts) await db.run('UPDATE messages SET read_at=? WHERE conv_id=? AND sender_id<>? AND read_at IS NULL', now(), c.id, req.user.id);
    const o = await fresh(other(c, req.user.id));
    const os = settingsOf(o);
    return {
      messages: rows.map((m) => view(m, c, req.user.id)),
      other: await P.publicView(o, req.user.id),
      locked: await lockReason(c, req.user, o),
      // لا نكشف قراءة الطرف الآخر إن كان قد أغلق «إشعارات القراءة»
      receipts: os.readReceipts,
    };
  });

  // سبب منع الإرسال (إن وُجد)
  async function lockReason(c, me, o) {
    if (o.status === 'suspended' || o.status === 'closed') return 'other_unavailable';
    if (await ctx.blockedEither(me.id, o.id)) return 'blocked';
    const woman = me.gender === 'female' ? me : o.gender === 'female' ? o : null;
    if (me.gender === 'male' && woman && settingsOf(woman).womenStartFirst && !c.woman_spoke) return 'wait_for_her';
    if (settingsOf(o).verifiedOnlyMessages && me.level < 1) return 'verified_only';
    return null;
  }

  app.post('/v1/chats/:id/messages', { preHandler: app.auth }, async (req) => {
    const me = req.user, b = req.body || {};
    const c = await conv(req.params.id, me.id);
    const o = await fresh(other(c, me.id));
    const lock = await lockReason(c, me, o);
    if (lock) fail(403, lock, { wait_for_her: 'بانتظار أن تبدأ هي المحادثة', verified_only: 'هذا الشخص يستقبل الرسائل من الموثّقين فقط', blocked: 'غير متاح', other_unavailable: 'غير متاح' }[lock]);
    if ((await db.get('SELECT COUNT(*) n FROM messages WHERE sender_id=? AND created_at>?', me.id, now() - 60000)).n >= 40) fail(429, 'slow_down', 'أرسلت رسائل كثيرة، انتظر قليلاً');
    const type = b.type || 'text';
    need(['text', 'image', 'voice'].includes(type), 400, 'bad_type', 'نوع غير مدعوم');
    let body = null, blob = null, mime = null, flag = null;
    if (type === 'text') {
      body = str(b.text, { min: 1, max: 2000, field: 'text' });
      if (MONEY.test(body)) flag = 'money';
    } else {
      const { buf, mime: mm } = parseMedia(b.data, type === 'image' ? 'image' : 'audio');
      blob = cx.putBlob(buf, mm); mime = mm;
      if (b.caption) { body = str(b.caption, { max: 300, field: 'caption' }); if (MONEY.test(body)) flag = 'money'; }
    }
    if (b.replyTo) need(await db.get('SELECT 1 FROM messages WHERE id=? AND conv_id=?', b.replyTo, c.id), 400, 'bad_reply', 'الرد غير صالح');
    const id = uuid(), ts = now();
    await db.run(`INSERT INTO messages(id,conv_id,sender_id,type,body_enc,blob_id,mime,duration,one_time,reply_to,flag,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, c.id, me.id, type, body ? cx.enc(body) : null, blob, mime, type === 'voice' ? Math.min(Number(b.duration) || 0, 300) : null,
      type === 'image' && b.oneTime ? 1 : 0, b.replyTo || null, flag, ts);
    if (me.gender === 'female' && !c.woman_spoke) await db.run('UPDATE conversations SET woman_spoke=1 WHERE id=?', c.id);
    if (flag) await ctx.audit.log('system', 'flag.money', c.id, { sender: me.id }); // لا يُسجَّل المحتوى
    return { message: view(await db.get('SELECT * FROM messages WHERE id=?', id), c, me.id) };
  });

  app.delete('/v1/messages/:id', { preHandler: app.auth }, async (req) => {
    const m = await db.get('SELECT * FROM messages WHERE id=?', req.params.id);
    need(m, 404, 'not_found', 'غير موجودة');
    const c = await conv(m.conv_id, req.user.id);
    await db.run(`UPDATE messages SET ${side(c, req.user.id) === 'a' ? 'del_a' : 'del_b'}=1 WHERE id=?`, m.id); // حذف لدي فقط
    return { ok: true };
  });

  app.get('/v1/messages/:id/media', { preHandler: app.auth }, async (req, reply) => {
    const m = await db.get('SELECT * FROM messages WHERE id=?', req.params.id);
    need(m && m.blob_id, 404, 'not_found', 'غير موجود');
    const c = await conv(m.conv_id, req.user.id);
    if (m.one_time && m.sender_id !== req.user.id) {
      if (m.opened_at) fail(410, 'gone', 'تم فتح هذه الصورة سابقاً');
      await db.run('UPDATE messages SET opened_at=? WHERE id=?', now(), m.id);
    } else if (m.one_time && m.sender_id === req.user.id) fail(403, 'forbidden', 'صورة لمرة واحدة');
    const buf = cx.getBlob(m.blob_id);
    need(buf, 404, 'not_found', 'غير موجود');
    reply.header('cache-control', 'no-store').header('x-content-type-options', 'nosniff');
    return reply.type(m.mime).send(buf);
  });

  // «تمّ الارتباط»: يؤكّده الطرفان ثم يُقيَّم التطبيق
  app.post('/v1/chats/:id/matched', { preHandler: app.auth }, async (req) => {
    const c = await conv(req.params.id, req.user.id);
    const bit = side(c, req.user.id) === 'a' ? 1 : 2;
    await db.run('UPDATE conversations SET matched=matched|? WHERE id=?', bit, c.id);
    const stars = req.body?.stars;
    if (stars != null) {
      need(Number.isInteger(stars) && stars >= 1 && stars <= 5, 400, 'bad_stars', 'التقييم من 1 إلى 5');
      await db.run('INSERT INTO ratings(conv_id,from_id,stars,created_at) VALUES(?,?,?,?) ON CONFLICT (conv_id,from_id) DO UPDATE SET stars=EXCLUDED.stars, created_at=EXCLUDED.created_at', c.id, req.user.id, stars, now());
    }
    return { matched: (await db.get('SELECT matched FROM conversations WHERE id=?', c.id)).matched === 3 };
  });
}
