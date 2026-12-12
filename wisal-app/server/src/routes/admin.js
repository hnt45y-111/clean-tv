import { hashPassword, checkPassword, newToken, sha, redeemCode } from '../crypto.js';
import { fail, need, now, str, int, jparse, uuid } from '../util.js';
import { runRetention } from '../retention.js';

export default function (app, ctx) {
  const { db, cx, cfg, audit } = ctx;
  const P = ctx.profiles;
  const A = (perm) => ({ preHandler: app.admin(perm) });
  const actor = (req) => 'admin:' + req.adminUser.id;
  const user = async (id) => { const u = await db.get('SELECT * FROM users WHERE id=?', id); need(u, 404, 'not_found', 'المستخدم غير موجود'); return u; };
  const adm = '/v1/admin';

  const fails = new Map();
  app.post(adm + '/login', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    const email = str(req.body?.email, { min: 3, max: 200 }).toLowerCase();
    const f = fails.get(email);
    if (f && f.n >= 5 && now() < f.until) fail(429, 'locked', 'تم القفل مؤقتاً');
    const a = await db.get('SELECT * FROM admins WHERE email=? AND active=1', email);
    const ok = a ? await checkPassword(a.pw_hash, String(req.body?.password || '')) : (await hashPassword('x'), false);
    if (!ok) { fails.set(email, { n: (f && now() < f.until ? f.n : 0) + 1, until: now() + 15 * 60000 }); await audit.log('anon', 'admin.login.fail', email); fail(401, 'bad_credentials', 'بيانات غير صحيحة'); }
    fails.delete(email);
    const token = newToken();
    await db.run('INSERT INTO admin_sessions(id,admin_id,token_hash,created_at,expires_at) VALUES(?,?,?,?,?)', uuid(), a.id, sha(token), now(), now() + 8 * 3600000);
    await audit.log('admin:' + a.id, 'admin.login', a.id);
    return { token, admin: { id: a.id, name: a.name, role: a.role } };
  });

  app.get(adm + '/stats', A(), async () => ({
    users: (await db.get("SELECT COUNT(*) n FROM users WHERE status<>'closed'")).n,
    verifiedL1: (await db.get('SELECT COUNT(*) n FROM users WHERE level>=1')).n, verifiedL2: (await db.get('SELECT COUNT(*) n FROM users WHERE level>=2')).n,
    pendingVerifications: (await db.get("SELECT COUNT(*) n FROM verifications WHERE status='pending'")).n,
    openReports: (await db.get("SELECT COUNT(*) n FROM reports WHERE status='open'")).n,
    openAppeals: (await db.get("SELECT COUNT(*) n FROM appeals WHERE status='open'")).n,
    openTickets: (await db.get("SELECT COUNT(*) n FROM tickets WHERE status='open'")).n,
    pendingCourt: (await db.get("SELECT COUNT(*) n FROM court_requests WHERE status='pending'")).n,
  }));

  // ---- الحسابات: الإدارة ترى كل شيء، وكل فتح يُسجَّل ----
  app.get(adm + '/users', A('users.read'), async (req) => {
    const q = req.query, w = ['1=1'], p = [];
    if (q.status) { w.push('status=?'); p.push(q.status); }
    if (q.q) { const s = '%' + str(q.q, { max: 40 }).replace(/[%_]/g, '') + '%'; w.push('(name LIKE ? OR username LIKE ?)'); p.push(s, s); }
    const rows = await db.all(`SELECT * FROM users WHERE ${w.join(' AND ')} ORDER BY created_at DESC LIMIT ? OFFSET ?`, ...p, Math.min(Number(q.limit) || 50, 200), Number(q.offset) || 0);
    return { users: rows.map((u) => ({ id: u.id, username: u.username, name: u.name, gender: u.gender, level: u.level, status: u.status, createdAt: u.created_at })) };
  });
  app.get(adm + '/users/:id', A('users.read'), async (req) => {
    const u = await user(req.params.id);
    await audit.log(actor(req), 'user.open', u.id);
    return { user: await P.adminView(u) };
  });
  app.get(adm + '/users/:id/photo', A('users.read'), async (req, reply) => {
    const u = await user(req.params.id);
    const buf = u.photo_blob && cx.getBlob(u.photo_blob);
    need(buf, 404, 'not_found', 'لا توجد صورة');
    await audit.log(actor(req), 'user.photo', u.id);
    return reply.type(buf[0] === 0xff ? 'image/jpeg' : buf[0] === 0x89 ? 'image/png' : 'image/webp').send(buf);
  });

  app.post(adm + '/users/:id/moderate', A('users.moderate'), async (req) => {
    const u = await user(req.params.id), act = req.body?.action, note = str(req.body?.note, { min: 3, max: 500, field: 'note' });
    need(['warn', 'suspend', 'unsuspend'].includes(act), 400, 'bad_action', 'إجراء غير صالح');
    if (act === 'suspend') await db.run("UPDATE users SET status='suspended' WHERE id=?", u.id);
    if (act === 'unsuspend') await db.run("UPDATE users SET status='active' WHERE id=? AND status='suspended'", u.id);
    if (act !== 'unsuspend') await db.run('INSERT INTO strikes(id,user_id,kind,note,created_at) VALUES(?,?,?,?,?)', uuid(), u.id, act, note, now());
    if (act === 'suspend') await db.run('DELETE FROM sessions WHERE user_id=?', u.id);
    await audit.log(actor(req), 'user.' + act, u.id, note);
    return { ok: true };
  });

  // ---- توثيق الهوية ----
  app.get(adm + '/verifications', A('verify.review'), async (req) => ({
    items: await db.all("SELECT v.id,v.user_id,v.status,v.created_at,u.name,u.username FROM verifications v JOIN users u ON u.id=v.user_id WHERE v.status=? ORDER BY v.created_at", req.query.status || 'pending'),
  }));
  app.get(adm + '/verifications/:id/:kind', A('verify.review'), async (req, reply) => {
    const v = await db.get('SELECT * FROM verifications WHERE id=?', req.params.id);
    need(v && ['id', 'selfie'].includes(req.params.kind), 404, 'not_found', 'غير موجود');
    const buf = cx.getBlob(req.params.kind === 'id' ? v.id_blob : v.selfie_blob);
    need(buf, 404, 'not_found', 'غير موجود');
    await audit.log(actor(req), 'verify.view.' + req.params.kind, v.user_id);
    return reply.header('cache-control', 'no-store').type(buf[0] === 0xff ? 'image/jpeg' : buf[0] === 0x89 ? 'image/png' : 'image/webp').send(buf);
  });
  app.post(adm + '/verifications/:id/decide', A('verify.review'), async (req) => {
    const v = await db.get('SELECT * FROM verifications WHERE id=? AND status=?', req.params.id, 'pending');
    need(v, 404, 'not_found', 'غير موجود');
    const ok = req.body?.approve === true;
    await db.tx(async () => {
      await db.run('UPDATE verifications SET status=?,decided_by=?,note=?,decided_at=? WHERE id=?', ok ? 'approved' : 'rejected', req.adminUser.id, str(req.body?.note, { max: 300 }) || null, now(), v.id);
      if (ok) await db.run('UPDATE users SET level=2 WHERE id=?', v.user_id);
      // الصور الحساسة تُحذف بعد القرار عند الرفض؛ وتبقى عند القبول للمراجعة القضائية
      if (!ok) { cx.delBlob(v.id_blob); cx.delBlob(v.selfie_blob); }
    });
    await audit.log(actor(req), ok ? 'verify.approve' : 'verify.reject', v.user_id);
    return { ok: true };
  });

  // ---- البلاغات ----
  app.get(adm + '/reports', A('reports.review'), async (req) => ({
    reports: await db.all('SELECT id,reporter_id,target_id,reason,status,created_at FROM reports WHERE status=? ORDER BY created_at LIMIT 200', req.query.status || 'open'),
  }));
  app.get(adm + '/reports/:id', A('reports.review'), async (req) => {
    const r = await db.get('SELECT * FROM reports WHERE id=?', req.params.id);
    need(r, 404, 'not_found', 'غير موجود');
    // فقط الرسائل التي أرفقها المُبلِّغ بنفسه
    const msgs = (await Promise.all(jparse(r.message_ids, []).map((id) => db.get('SELECT * FROM messages WHERE id=?', id)))).filter(Boolean)
      .map((m) => ({ id: m.id, senderId: m.sender_id, type: m.type, text: m.body_enc ? cx.dec(m.body_enc) : null, at: m.created_at }));
    await audit.log(actor(req), 'report.open', r.id, { messages: msgs.length });
    return { report: { ...r, message_ids: undefined }, messages: msgs, target: await P.adminView(await user(r.target_id)) };
  });
  app.post(adm + '/reports/:id/decide', A('reports.review'), async (req) => {
    const r = await db.get("SELECT * FROM reports WHERE id=? AND status='open'", req.params.id);
    need(r, 404, 'not_found', 'غير موجود');
    const d = req.body?.decision, note = str(req.body?.note, { min: 3, max: 500, field: 'note' });
    need(['upheld', 'rejected', 'false_report'].includes(d), 400, 'bad_decision', 'قرار غير صالح');
    await db.tx(async () => {
      await db.run('UPDATE reports SET status=?,decided_by=?,decision_note=?,decided_at=? WHERE id=?', d, req.adminUser.id, note, now(), r.id);
      if (d === 'upheld') {
        await db.run('INSERT INTO strikes(id,user_id,kind,note,created_at) VALUES(?,?,?,?,?)', uuid(), r.target_id, 'report_upheld', note, now());
        if (req.body.suspend === true) { await db.run("UPDATE users SET status='suspended' WHERE id=?", r.target_id); await db.run('DELETE FROM sessions WHERE user_id=?', r.target_id); }
      }
      if (d === 'false_report') { // البلاغ الكاذب يُعاقَب
        await db.run('INSERT INTO strikes(id,user_id,kind,note,created_at) VALUES(?,?,?,?,?)', uuid(), r.reporter_id, 'false_report', note, now());
        if ((await db.get("SELECT COUNT(*) n FROM strikes WHERE user_id=? AND kind='false_report'", r.reporter_id)).n >= 3) {
          await db.run("UPDATE users SET status='suspended' WHERE id=?", r.reporter_id); await db.run('DELETE FROM sessions WHERE user_id=?', r.reporter_id);
        }
      }
    });
    await audit.log(actor(req), 'report.' + d, r.id, note);
    return { ok: true };
  });

  // ---- الطعون والدعم ----
  app.get(adm + '/appeals', A('appeals.review'), async (req) => ({
    appeals: await db.all('SELECT a.*,u.name,u.username FROM appeals a JOIN users u ON u.id=a.user_id WHERE a.status=? ORDER BY a.created_at', req.query.status || 'open'),
  }));
  app.post(adm + '/appeals/:id/decide', A('appeals.review'), async (req) => {
    const a = await db.get("SELECT * FROM appeals WHERE id=? AND status='open'", req.params.id);
    need(a, 404, 'not_found', 'غير موجود');
    const ok = req.body?.accept === true;
    await db.tx(async () => {
      await db.run('UPDATE appeals SET status=?,decided_by=?,note=?,decided_at=? WHERE id=?', ok ? 'accepted' : 'rejected', req.adminUser.id, str(req.body?.note, { max: 500 }) || null, now(), a.id);
      if (ok) await db.run("UPDATE users SET status='active' WHERE id=? AND status='suspended'", a.user_id);
    });
    await audit.log(actor(req), ok ? 'appeal.accept' : 'appeal.reject', a.user_id);
    return { ok: true };
  });
  app.get(adm + '/tickets', A('tickets'), async () => ({ tickets: await db.all("SELECT * FROM tickets WHERE status='open' ORDER BY created_at LIMIT 200") }));
  app.post(adm + '/tickets/:id/reply', A('tickets'), async (req) => {
    const r = await db.run("UPDATE tickets SET reply=?,status='answered',answered_at=? WHERE id=? AND status='open'", str(req.body?.reply, { min: 2, max: 2000, field: 'reply' }), now(), req.params.id);
    need(r.changes, 404, 'not_found', 'غير موجود');
    await audit.log(actor(req), 'ticket.reply', req.params.id);
    return { ok: true };
  });

  // ---- كشف تعدد الحسابات على جهاز واحد ----
  app.get(adm + '/multi-device', A('users.read'), async () => {
    const ds = await db.all('SELECT device_hash, COUNT(DISTINCT user_id) accounts FROM devices GROUP BY device_hash HAVING COUNT(DISTINCT user_id)>=3 ORDER BY accounts DESC LIMIT 100');
    return { devices: await Promise.all(ds.map(async (d) => ({ ...d, users: await db.all('SELECT u.id,u.username,u.name FROM devices x JOIN users u ON u.id=x.user_id WHERE x.device_hash=?', d.device_hash) }))) };
  });

  // ---- أكواد الاشتراك المستقبلي ----
  app.post(adm + '/codes', A('codes'), async (req) => {
    const n = int(req.body?.count ?? 1, { min: 1, max: 100, field: 'count' }), days = int(req.body?.days, { min: 1, max: 3650, field: 'days' });
    const codes = [];
    for (let i = 0; i < n; i++) { const c = redeemCode(); await db.run('INSERT INTO sub_codes(code,days,created_by,created_at) VALUES(?,?,?,?)', c, days, req.adminUser.id, now()); codes.push(c); }
    await audit.log(actor(req), 'codes.generate', null, { n, days });
    return { codes };
  });
  app.get(adm + '/codes', A('codes'), async () => ({ codes: await db.all('SELECT * FROM sub_codes ORDER BY created_at DESC LIMIT 500') }));

  // ---- حسابات الإدارة والتدقيق ----
  app.get(adm + '/admins', A('admins'), async () => ({ admins: await db.all('SELECT id,email,name,role,active FROM admins') }));
  app.post(adm + '/admins', A('admins'), async (req) => {
    const b = req.body || {};
    need(['manager', 'verifier', 'moderator'].includes(b.role), 400, 'bad_role', 'دور غير صالح');
    need(typeof b.password === 'string' && b.password.length >= 12, 400, 'weak_password', 'كلمة مرور الإدارة 12 رمزاً على الأقل');
    const id = uuid();
    await db.run('INSERT INTO admins(id,email,name,pw_hash,role,created_at) VALUES(?,?,?,?,?,?)', id, str(b.email, { min: 5, max: 200 }).toLowerCase(), str(b.name, { min: 2, max: 60 }), await hashPassword(b.password), b.role, now());
    await audit.log(actor(req), 'admin.create', id, b.role);
    return { id };
  });
  app.post(adm + '/admins/:id/active', A('admins'), async (req) => {
    need(req.params.id !== req.adminUser.id, 400, 'self', 'لا يمكنك تعطيل نفسك');
    await db.run('UPDATE admins SET active=? WHERE id=?', req.body?.active ? 1 : 0, req.params.id);
    if (!req.body?.active) await db.run('DELETE FROM admin_sessions WHERE admin_id=?', req.params.id);
    await audit.log(actor(req), 'admin.active', req.params.id, req.body?.active);
    return { ok: true };
  });
  app.get(adm + '/audit', A('audit'), async (req) => ({
    entries: await db.all('SELECT seq,ts,actor,action,target,detail FROM audit ORDER BY seq DESC LIMIT ?', Math.min(Number(req.query.limit) || 100, 500)), chain: await audit.verify(),
  }));
  app.post(adm + '/retention/run', A('audit'), async (req) => { const r = await runRetention(ctx); await audit.log(actor(req), 'retention.run', null, r); return r; });

  // ---- أمر المحكمة: لا يُفتح أرشيف المحادثات/الهوية إلا بموافقة مديرَين اثنين + نافذة 24 ساعة ----
  app.post(adm + '/court', A('court'), async (req) => {
    const b = req.body || {}, t = await user(b.targetUserId);
    const scope = Array.isArray(b.scope) ? b.scope.filter((x) => ['profile', 'chats', 'identity'].includes(x)) : [];
    need(scope.length, 400, 'bad_scope', 'حدّد نطاق البيانات المطلوبة');
    const id = uuid();
    await db.tx(async () => {
      await db.run('INSERT INTO court_requests(id,case_no,court,judge,scope,target_user,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)', id,
        str(b.caseNo, { min: 2, max: 60, field: 'caseNo' }), str(b.court, { min: 2, max: 100, field: 'court' }), str(b.judge, { min: 2, max: 100, field: 'judge' }), JSON.stringify(scope), t.id, req.adminUser.id, now());
      await db.run('UPDATE users SET hold=1 WHERE id=?', t.id); // يمنع الحذف التلقائي أثناء القضية
    });
    await audit.log(actor(req), 'court.create', id, { target: t.id, scope });
    return { id, status: 'pending', approvalsNeeded: cfg.courtApprovalsNeeded };
  });
  app.get(adm + '/court', A('court'), async () => {
    const rows = await db.all('SELECT * FROM court_requests ORDER BY created_at DESC LIMIT 100');
    return { requests: await Promise.all(rows.map(async (c) => ({ ...c, scope: jparse(c.scope, []),
      approvals: (await db.all("SELECT admin_id FROM court_approvals WHERE court_id=? AND decision='approve'", c.id)).length }))) };
  });
  app.post(adm + '/court/:id/decision', A('court'), async (req) => {
    const c = await db.get("SELECT * FROM court_requests WHERE id=? AND status='pending'", req.params.id);
    need(c, 404, 'not_found', 'الطلب غير موجود أو مغلق');
    need(c.created_by !== req.adminUser.id, 403, 'self_approval', 'لا يجوز لمقدّم الطلب أن يوافق عليه');
    const approve = req.body?.approve === true;
    await db.run('INSERT INTO court_approvals(court_id,admin_id,decision,created_at) VALUES(?,?,?,?) ON CONFLICT (court_id,admin_id) DO UPDATE SET decision=EXCLUDED.decision, created_at=EXCLUDED.created_at', c.id, req.adminUser.id, approve ? 'approve' : 'reject', now());
    let status = 'pending';
    if (!approve) { status = 'rejected'; await db.run("UPDATE court_requests SET status='rejected' WHERE id=?", c.id); }
    else if ((await db.get("SELECT COUNT(*) n FROM court_approvals WHERE court_id=? AND decision='approve'", c.id)).n >= cfg.courtApprovalsNeeded) {
      status = 'active'; await db.run("UPDATE court_requests SET status='active', window_until=? WHERE id=?", now() + cfg.courtWindowHours * 3600000, c.id);
    }
    await audit.log(actor(req), approve ? 'court.approve' : 'court.reject', c.id);
    return { status };
  });
  app.get(adm + '/court/:id/export', A('court'), async (req) => {
    const c = await db.get('SELECT * FROM court_requests WHERE id=?', req.params.id);
    need(c, 404, 'not_found', 'غير موجود');
    if (c.status === 'active' && now() > c.window_until) { await db.run("UPDATE court_requests SET status='expired' WHERE id=?", c.id); c.status = 'expired'; }
    need(c.status === 'active', 403, 'court_' + c.status, 'الطلب غير مفعّل أو انتهت نافذة الـ 24 ساعة');
    const scope = jparse(c.scope, []), u = await user(c.target_user);
    const pkg = { case: { caseNo: c.case_no, court: c.court, judge: c.judge, exportedAt: now(), windowUntil: c.window_until }, profile: await P.adminView(u) };
    if (scope.includes('chats')) {
      const cvs = await db.all('SELECT * FROM conversations WHERE user_a=? OR user_b=?', u.id, u.id);
      pkg.chats = await Promise.all(cvs.map(async (cv) => {
        const o = await db.get('SELECT id,username,name FROM users WHERE id=?', cv.user_a === u.id ? cv.user_b : cv.user_a);
        const ms = await db.all('SELECT * FROM messages WHERE conv_id=? ORDER BY created_at', cv.id);
        return { conversationId: cv.id, with: o, messages: ms.map((m) => ({ id: m.id, from: m.sender_id, type: m.type, text: m.body_enc ? cx.dec(m.body_enc) : null, at: m.created_at, hasMedia: !!m.blob_id })) };
      }));
    }
    if (scope.includes('identity')) pkg.identityDocs = await db.all("SELECT id,status,created_at FROM verifications WHERE user_id=? AND status='approved'", u.id);
    await audit.log(actor(req), 'court.export', c.id, { target: u.id, scope });
    return pkg;
  });
  app.post(adm + '/court/:id/close', A('court'), async (req) => {
    const c = await db.get('SELECT * FROM court_requests WHERE id=?', req.params.id);
    need(c, 404, 'not_found', 'غير موجود');
    await db.run("UPDATE court_requests SET status='closed' WHERE id=?", c.id);
    if (!await db.get("SELECT 1 FROM court_requests WHERE target_user=? AND status IN('pending','active')", c.target_user)) await db.run('UPDATE users SET hold=0 WHERE id=?', c.target_user);
    await audit.log(actor(req), 'court.close', c.id);
    return { ok: true };
  });
}
