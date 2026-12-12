import crypto from 'node:crypto';
import { hashPassword, checkPassword, newToken, sha, code6 } from '../crypto.js';
import { fail, need, str, now, uuid, DAY } from '../util.js';
import { validateProfile, defaultSettings, RESERVED } from '../profile.js';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const USER = /^[a-z0-9_.]{3,20}$/;
const rl = (max) => ({ config: { rateLimit: { max, timeWindow: '1 minute' } } });

export default function (app, ctx) {
  const { db, cx, cfg, audit, mail } = ctx;

  const genUsername = async () => {
    for (let i = 0; i < 20; i++) {
      const u = 'wisal_' + crypto.randomBytes(4).toString('hex').slice(0, 6);
      if (!await db.get('SELECT 1 FROM users WHERE username=?', u)) return u;
    }
    fail(500, 'username_gen', 'تعذّر توليد اسم مستخدم');
  };
  const checkUsername = (u) => {
    u = String(u || '').toLowerCase();
    if (!USER.test(u)) fail(400, 'bad_username', 'اسم المستخدم 3–20 حرفاً: إنكليزي صغير وأرقام و _ و .');
    if (RESERVED.some((r) => u.includes(r) && r !== 'wisal') || u === 'wisal') fail(400, 'reserved_username', 'هذا الاسم محجوز');
    return u;
  };
  ctx.checkUsername = checkUsername;

  async function openSession(userId, req, deviceName) {
    const token = newToken();
    const dev = req.headers['x-device-id'] ? sha('dev:' + String(req.headers['x-device-id']).slice(0, 100)) : null;
    await db.run('INSERT INTO sessions(id,user_id,token_hash,device_hash,device_name,created_at,expires_at) VALUES(?,?,?,?,?,?,?)',
      uuid(), userId, sha(token), dev, str(deviceName || req.headers['user-agent'] || '', { max: 120 }), now(), now() + cfg.sessionDays * DAY);
    if (dev) await db.run('INSERT INTO devices(user_id,device_hash,first_seen) VALUES(?,?,?) ON CONFLICT DO NOTHING', userId, dev, now());
    return token;
  }

  async function sendCode(user, kind) {
    const c = code6();
    await db.run('DELETE FROM codes WHERE user_id=? AND kind=?', user.id, kind);
    await db.run('INSERT INTO codes(id,user_id,kind,code_hash,expires_at) VALUES(?,?,?,?,?)', uuid(), user.id, kind, sha(c + user.id), now() + 15 * 60000);
    const to = kind === 'email' ? cx.dec(user.email_enc) : cx.dec(user.phone_enc);
    await mail.send(kind, to, c);
  }

  app.get('/v1/policy', async () => ({ version: cfg.policyVersion }));

  app.get('/v1/auth/username-available', rl(30), async (req) => {
    const u = String(req.query.u || '').toLowerCase();
    try { checkUsername(u); } catch (e) { return { available: false, reason: e.code }; }
    return { available: !await db.get('SELECT 1 FROM users WHERE username=?', u) };
  });

  app.post('/v1/auth/register', rl(10), async (req, reply) => {
    const b = req.body || {};
    need(b.consent && b.consent.accepted === true && b.consent.policyVersion === cfg.policyVersion, 400, 'consent_required', 'يجب الموافقة على سياسة الخصوصية أولاً');
    need(['male', 'female'].includes(b.gender), 400, 'bad_gender', 'اختر رجل أو امرأة');
    const email = str(b.email, { min: 5, max: 254, field: 'email' }).toLowerCase();
    need(EMAIL.test(email), 400, 'bad_email', 'بريد إلكتروني غير صالح');
    const pw = typeof b.password === 'string' ? b.password : '';
    need(pw.length >= 8 && pw.length <= 128, 400, 'weak_password', 'كلمة المرور 8 رموز على الأقل');
    need(/[A-Za-z؀-ۿ]/.test(pw) && /\d/.test(pw), 400, 'weak_password', 'كلمة المرور يجب أن تحوي حروفاً وأرقاماً');
    const prof = validateProfile(b, b.gender);
    const username = b.username ? checkUsername(b.username) : await genUsername();
    const phone = b.phone ? str(b.phone, { min: 7, max: 20, field: 'phone' }).replace(/[\s-]/g, '') : null;
    if (phone) need(/^\+?\d{7,15}$/.test(phone), 400, 'bad_phone', 'رقم الهاتف غير صالح');

    if (await db.get('SELECT 1 FROM users WHERE email_idx=?', cx.blind(email))) fail(409, 'email_taken', 'البريد مسجّل مسبقاً');
    if (await db.get('SELECT 1 FROM users WHERE username=?', username)) fail(409, 'username_taken', 'اسم المستخدم محجوز');
    if (phone && await db.get('SELECT 1 FROM users WHERE phone_idx=?', cx.blind(phone))) fail(409, 'phone_taken', 'الرقم مسجّل مسبقاً');

    const id = uuid();
    const pwHash = await hashPassword(pw);
    const settings = { ...defaultSettings(b.gender) };
    await db.tx(async () => {
      await db.run(`INSERT INTO users(id,username,email_enc,email_idx,phone_enc,phone_idx,pw_hash,gender,name,birth_year,marital,children,
        height,weight,income,currency,job,about,partner_about,marriage_json,religion,mahr,country,city,serious_json,settings_json,created_at,last_seen)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, username, cx.enc(email), cx.blind(email), phone ? cx.enc(phone) : null, phone ? cx.blind(phone) : null, pwHash, b.gender,
        prof.name, prof.birth_year, prof.marital, prof.children ?? null, prof.height ?? null, prof.weight ?? null, prof.income ?? null,
        prof.currency ?? null, prof.job ?? null, prof.about ?? null, prof.partner_about ?? null, prof.marriage_json ?? null,
        prof.religion ?? null, prof.mahr ?? null, prof.country ?? null, prof.city ?? null, prof.serious_json ?? null,
        JSON.stringify(settings), now(), now());
      await db.run('INSERT INTO consents(id,user_id,policy_version,ip_hash,created_at) VALUES(?,?,?,?,?)', uuid(), id, cfg.policyVersion, sha('ip:' + req.ip), now());
    });
    const user = await db.get('SELECT * FROM users WHERE id=?', id);
    await sendCode(user, 'email');
    const token = await openSession(id, req, b.deviceName);
    reply.status(201);
    return { token, user: await ctx.profiles.selfView(user) };
  });

  const fails = new Map(); // محاولات الدخول الفاشلة: قفل مؤقت
  app.post('/v1/auth/login', rl(15), async (req) => {
    const b = req.body || {};
    const idf = str(b.identifier, { min: 3, max: 254, field: 'identifier' }).toLowerCase();
    const key = idf;
    const f = fails.get(key);
    if (f && f.n >= 5 && now() < f.until) fail(429, 'locked', 'تم قفل الدخول مؤقتاً، حاول بعد 15 دقيقة');
    const u = idf.includes('@') ? await db.get('SELECT * FROM users WHERE email_idx=?', cx.blind(idf)) : await db.get('SELECT * FROM users WHERE username=?', idf);
    const ok = u ? await checkPassword(u.pw_hash, String(b.password || '')) : (await hashPassword('x'), false);
    if (!ok) {
      const n = (f && now() < f.until ? f.n : 0) + 1;
      fails.set(key, { n, until: now() + 15 * 60000 });
      fail(401, 'bad_credentials', 'بيانات الدخول غير صحيحة');
    }
    fails.delete(key);
    if (u.status === 'closed') fail(401, 'closed', 'الحساب مغلق');
    if (u.status === 'paused') await db.run("UPDATE users SET status='active' WHERE id=?", u.id); // الدخول يعيد تفعيل الحساب المجمّد
    const token = await openSession(u.id, req, b.deviceName);
    return { token, user: await ctx.profiles.selfView(await db.get('SELECT * FROM users WHERE id=?', u.id)) };
  });

  app.post('/v1/auth/logout', { preHandler: app.authAny }, async (req) => {
    await db.run('DELETE FROM sessions WHERE id=?', req.sessionId);
    return { ok: true };
  });

  app.post('/v1/auth/send-code', { preHandler: app.auth, ...rl(5) }, async (req) => {
    const kind = req.body?.kind;
    need(['email', 'phone'].includes(kind), 400, 'bad_kind', 'نوع غير صالح');
    if (kind === 'phone') need(req.user.phone_enc, 400, 'no_phone', 'لا يوجد رقم هاتف مسجّل');
    await sendCode(req.user, kind);
    return { ok: true };
  });

  app.post('/v1/auth/verify', { preHandler: app.auth, ...rl(10) }, async (req) => {
    const kind = req.body?.kind;
    need(['email', 'phone'].includes(kind), 400, 'bad_kind', 'نوع غير صالح');
    const c = await db.get('SELECT * FROM codes WHERE user_id=? AND kind=?', req.user.id, kind);
    if (!c || c.expires_at < now()) fail(400, 'code_expired', 'انتهت صلاحية الرمز، اطلب رمزاً جديداً');
    if (c.tries >= 5) fail(429, 'too_many', 'محاولات كثيرة');
    if (c.code_hash !== sha(String(req.body.code || '') + req.user.id)) {
      await db.run('UPDATE codes SET tries=tries+1 WHERE id=?', c.id);
      fail(400, 'bad_code', 'الرمز غير صحيح');
    }
    await db.run('DELETE FROM codes WHERE id=?', c.id);
    await db.run(`UPDATE users SET ${kind}_verified=1 WHERE id=?`, req.user.id);
    // المستوى 1 = البريد + الهاتف
    const u = await db.get('SELECT * FROM users WHERE id=?', req.user.id);
    if (u.email_verified && u.phone_verified && u.level < 1) await db.run('UPDATE users SET level=1 WHERE id=?', u.id);
    return { user: await ctx.profiles.selfView(await db.get('SELECT * FROM users WHERE id=?', u.id)) };
  });

  app.post('/v1/auth/change-password', { preHandler: app.auth, ...rl(5) }, async (req) => {
    const { oldPassword, newPassword } = req.body || {};
    need(await checkPassword(req.user.pw_hash, String(oldPassword || '')), 401, 'bad_credentials', 'كلمة المرور الحالية غير صحيحة');
    need(typeof newPassword === 'string' && newPassword.length >= 8 && /\d/.test(newPassword) && /[A-Za-z؀-ۿ]/.test(newPassword), 400, 'weak_password', 'كلمة المرور الجديدة ضعيفة');
    await db.run('UPDATE users SET pw_hash=? WHERE id=?', await hashPassword(newPassword), req.user.id);
    await db.run('DELETE FROM sessions WHERE user_id=? AND id<>?', req.user.id, req.sessionId); // إنهاء بقية الأجهزة
    return { ok: true };
  });

  app.get('/v1/auth/sessions', { preHandler: app.auth }, async (req) => ({
    sessions: (await db.all('SELECT id,device_name,created_at FROM sessions WHERE user_id=? ORDER BY created_at DESC', req.user.id))
      .map((s) => ({ ...s, current: s.id === req.sessionId })),
  }));
  app.delete('/v1/auth/sessions/:id', { preHandler: app.auth }, async (req) => {
    await db.run('DELETE FROM sessions WHERE id=? AND user_id=?', req.params.id, req.user.id);
    return { ok: true };
  });
}
