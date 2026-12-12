import { fail, need, now, str, parseMedia } from '../util.js';
import { validateProfile, mergeSettings, settingsOf } from '../profile.js';
import { checkPassword } from '../crypto.js';

export default function (app, ctx) {
  const { db, cx, audit } = ctx;
  const P = ctx.profiles;
  const fresh = async (id) => db.get('SELECT * FROM users WHERE id=?', id);

  app.get('/v1/me', { preHandler: app.authAny }, async (req) => ({ user: await P.selfView(req.user) }));

  app.patch('/v1/me', { preHandler: app.auth }, async (req) => {
    const b = { ...(req.body || {}), maritalCurrent: req.user.marital };
    const upd = validateProfile(b, req.user.gender, { partial: true });
    if (b.username !== undefined) {
      const u = ctx.checkUsername(b.username);
      if (await db.get('SELECT 1 FROM users WHERE username=? AND id<>?', u, req.user.id)) fail(409, 'username_taken', 'اسم المستخدم محجوز');
      upd.username = u;
    }
    const keys = Object.keys(upd);
    if (keys.length) await db.run(`UPDATE users SET ${keys.map((k) => k + '=?').join(',')} WHERE id=?`, ...keys.map((k) => upd[k]), req.user.id);
    return { user: await P.selfView(await fresh(req.user.id)) };
  });

  app.patch('/v1/me/settings', { preHandler: app.auth }, async (req) => {
    const s = mergeSettings(settingsOf(req.user), req.body);
    await db.run('UPDATE users SET settings_json=? WHERE id=?', JSON.stringify(s), req.user.id);
    return { settings: s };
  });

  // الصورة الشخصية: رفع / حذف / عرض (بحسب صلاحية الخصوصية)
  app.put('/v1/me/photo', { preHandler: app.auth }, async (req) => {
    const { buf, mime } = parseMedia(req.body?.image, 'image');
    const id = cx.putBlob(buf, mime);
    cx.delBlob(req.user.photo_blob);
    await db.run('UPDATE users SET photo_blob=? WHERE id=?', id, req.user.id);
    return { user: await P.selfView(await fresh(req.user.id)) };
  });
  app.delete('/v1/me/photo', { preHandler: app.auth }, async (req) => {
    cx.delBlob(req.user.photo_blob);
    await db.run('UPDATE users SET photo_blob=NULL WHERE id=?', req.user.id);
    return { user: await P.selfView(await fresh(req.user.id)) };
  });
  app.get('/v1/users/:id/photo', { preHandler: app.auth }, async (req, reply) => {
    const u = await fresh(req.params.id);
    need(u && u.photo_blob && u.status !== 'closed', 404, 'not_found', 'غير موجود');
    if (u.id !== req.user.id && await db.get('SELECT 1 FROM blocks WHERE (user_id=? AND target_id=?) OR (user_id=? AND target_id=?)', u.id, req.user.id, req.user.id, u.id)) fail(404, 'not_found', 'غير موجود');
    need(await P.canSeePhoto(req.user.id, u, settingsOf(u)), 403, 'photo_locked', 'صاحب الحساب لم يسمح لك برؤية الصورة');
    const buf = cx.getBlob(u.photo_blob);
    need(buf, 404, 'not_found', 'غير موجود');
    reply.header('cache-control', 'private, max-age=300').header('x-content-type-options', 'nosniff');
    return reply.type(buf[0] === 0xff ? 'image/jpeg' : buf[0] === 0x89 ? 'image/png' : 'image/webp').send(buf);
  });

  // السماح لشخص معيّن برؤية صورتي
  app.put('/v1/me/photo-allow/:uid', { preHandler: app.auth }, async (req) => {
    need(await fresh(req.params.uid), 404, 'not_found', 'المستخدم غير موجود');
    await db.run('INSERT INTO photo_allow(owner_id,viewer_id) VALUES(?,?) ON CONFLICT DO NOTHING', req.user.id, req.params.uid);
    return { ok: true };
  });
  app.delete('/v1/me/photo-allow/:uid', { preHandler: app.auth }, async (req) => {
    await db.run('DELETE FROM photo_allow WHERE owner_id=? AND viewer_id=?', req.user.id, req.params.uid);
    return { ok: true };
  });
  app.get('/v1/me/photo-allow', { preHandler: app.auth }, async (req) => ({
    users: await db.all('SELECT u.id,u.username,u.name FROM photo_allow p JOIN users u ON u.id=p.viewer_id WHERE p.owner_id=?', req.user.id),
  }));

  // تجميد/تفعيل الحساب مؤقتاً
  app.post('/v1/me/pause', { preHandler: app.auth }, async (req) => {
    await db.run("UPDATE users SET status=? WHERE id=?", req.body?.paused === false ? 'active' : 'paused', req.user.id);
    return { user: await P.selfView(await fresh(req.user.id)) };
  });

  // إغلاق الحساب: تُحذف البيانات بعد مدة الاحتفاظ ما لم يوجد أمر قضائي
  app.post('/v1/me/close', { preHandler: app.authAny }, async (req) => {
    need(await checkPassword(req.user.pw_hash, String(req.body?.password || '')), 401, 'bad_credentials', 'كلمة المرور غير صحيحة');
    await db.run("UPDATE users SET status='closed', closed_at=? WHERE id=?", now(), req.user.id);
    await db.run('DELETE FROM sessions WHERE user_id=?', req.user.id);
    return { ok: true, retentionDays: ctx.cfg.retentionDays };
  });

  // كود اشتراك مستقبلي (تُولّده الإدارة)
  app.post('/v1/me/redeem', { preHandler: app.auth }, async (req) => {
    const c = await db.get('SELECT * FROM sub_codes WHERE code=?', str(req.body?.code, { min: 6, max: 30, field: 'code' }).toUpperCase());
    need(c && !c.used_by, 400, 'bad_code', 'الكود غير صالح أو مستعمل');
    await db.run('UPDATE sub_codes SET used_by=?, used_at=? WHERE code=?', req.user.id, now(), c.code);
    return { ok: true, days: c.days };
  });
}
